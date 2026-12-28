/**
 * LE NŒUD `choix` HORS COMBAT (#1463 β2) : le lanceur du groupe tranche chaque choix d'un Sort, une fois
 * par lancer ; un choix qui coûte des Avantages n'est pas offert hors combat. LDB 14 l.219.
 */
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect } from 'vitest';
import { ouvrirLeBanc } from './banc.testkit';
import { draineEtapes } from './cascade.testkit';
import { groupeDeScenario } from '../scenes/test-scenarios/_heros';
import { runCombatFlow } from './combat/triggeredTest';
import { refusDeLaBranche } from './effets/branches';
import { runFlow } from './effets/effets';
import { gesteDeDetermination } from './combat/determination';
import { poserLeDataset } from '../data/datasetDeTest.testkit';
import { idDeFixture } from '../data/idDeFixture.testkit';
import { findSpellById, type SpellData } from '../data';
import type { EntreeVivante } from '../data/schemas/datasets';
import type { Flow } from '../data/schemas/defs-scenes/effets';
import { drFixe } from '../engine/tests.testkit';
import { incantationEnCours, reglerLIncantation } from './etapeDIncantation';
import { jeterLIncantation } from './incantation.testkit';

const poser = (id: string): Flow => ({ kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'condition', id: { id }, value: 1 }] } });

/** Un Sort de fixture dont le nœud `choix` suit une première étape, hors de la branche d'un Test ; le `choix` racine se
 *  règle à la fenêtre d'incantation (`effetAuChoix`). */
const SORT_A_CHOIX = {
  id: idDeFixture('spell', 'sort-a-choix'), type: 'spells', label: 'Sort à choix', ecole: 'sort', subType: null, famille: 'arcane',
  cn: 0, range: { kind: 'touch' }, target: { kind: 'count', n: 1 }, duration: { kind: 'instant' }, desc: '',
  source: { book: 'livre-de-base', page: 1 },
  effects: { kind: 'sequence', etapes: [poser('aveugle'), { kind: 'choix', invite: 'Assommer', options: [{ id: 'oui', label: 'Oui', flow: poser('sonne') }, { id: 'non', label: 'Non', flow: poser('a-terre') }] }] },
} as EntreeVivante<SpellData>;
poserLeDataset('spells', (livre) => [...livre, SORT_A_CHOIX]);

describe('choix d’un Sort lancé hors combat', () => {
  it('le lanceur tranche, chaque étape une seule fois', () => {
    const [w, s] = groupeDeScenario(idsDeTest, 'sorcier', 'soldat');
    w.spells = [SORT_A_CHOIX.id];
    const banc = ouvrirLeBanc({ graine: 7, etat: { party: [w, s] } });
    banc.getState().incanterLeSort(w.id, SORT_A_CHOIX.id, s.id);
    jeterLIncantation(banc.getState());
    const pc = incantationEnCours(banc.getState())!;
    reglerLIncantation(banc.setState, { result: { ...pc.result!, cast: true, sl: drFixe(10), isCritical: false, isFumble: false } });
    banc.getState().jetValider('cascade');
    const vues = draineEtapes(banc.getState, 30);
    expect(banc.getState().pendingCascade, 'la cascade se clôt').toBeNull();
    const choix = vues.filter((v) => v.kind === 'choixDeclenche');
    expect(choix.length, 'le choix est offert une fois').toBe(1);
    expect(choix.every((v) => v.actorId === w.id), 'au lanceur').toBe(true);
    expect(new Set(vues.map((v) => v.id)).size, 'aucune étape jouée deux fois').toBe(vues.length);
  });
});

describe('choix à coût d’Avantage hors combat (LDB 14 l.219)', () => {
  const flux: Flow = { kind: 'sequence', etapes: [
    { kind: 'choix', invite: 'Dépenser un Avantage', options: [{ id: 'oui', label: 'Oui', cout: { en: 'avantage', points: 1 }, flow: poser('a-terre') }, { id: 'non', label: 'Non', flow: poser('sonne') }] },
    poser('aveugle'),
  ] };

  it('n’est pas offert : la branche « non » puis la suite se jouent', () => {
    const banc = ouvrirLeBanc({ graine: 7, etat: { party: groupeDeScenario(idsDeTest, 'soldat') } });
    const H = banc.getState().party[0];
    const avantages = H.advantage;
    runCombatFlow({ get: banc.getState, set: banc.setState, target: H, caster: H, label: 'Fixture' }, flux);
    expect(banc.getState().pendingCascade).toBeNull();
    const heros = banc.getState().party[0];
    expect(heros.conditions.map((c) => c.id).sort()).toEqual(['aveugle', 'sonne']);
    expect(heros.advantage).toBe(avantages);
  });
});

describe('choix dû : une branche se paie, sans renoncer (VDM 02 l.612, l.505)', () => {
  const perdre = (resource: 'fortune' | 'determination' | 'fate', on: 'caster' | 'heros'): Flow => ({ kind: 'effet', effet: { type: 'ops', on, ops: [{ op: 'gainResource', resource, amount: -1 }] } });
  const du = (on: 'caster' | 'heros'): Flow => ({ kind: 'choix', invite: 'Sacrifice', options: (['fortune', 'determination', 'fate'] as const).map((id) => ({ id, label: id, flow: perdre(id, on) })) });
  const ouvrir = (reserves: { fortune: number; resolve: number; fate: number }, scene: boolean) => {
    const [h] = groupeDeScenario(idsDeTest, 'soldat');
    const banc = ouvrirLeBanc({ graine: 7, etat: { party: [Object.assign(h, reserves)] } });
    const H = banc.getState().party[0];
    if (scene) runFlow(banc.getState, banc.setState, du('heros'), 'Fixture', { heroId: H.id });
    else runCombatFlow({ get: banc.getState, set: banc.setState, target: H, caster: H, label: 'Fixture' }, du('caster'));
    return banc;
  };

  it.each([false, true])('les trois options s’offrent ensemble, chacune son refus, la première payable d’avance (Flow de scène : %s)', (scene) => {
    const banc = ouvrir({ fortune: 0, resolve: 1, fate: 2 }, scene);
    const etape = banc.getState().pendingCascade!.participants[0]!;
    expect(etape.options?.map((o) => [o.key, o.refus?.motif])).toEqual([['fortune', 'reserveInsuffisante'], ['determination', undefined], ['fate', undefined]]);
    expect(etape.defaultChoice).toBe('determination');
    draineEtapes(banc.getState, 5, undefined, () => 'fate');
    const h = banc.getState().party[0];
    expect([h.fortune, h.resolve, h.fate]).toEqual([0, 1, 1]);
  });

  it.each([false, true])('une réserve dépensée fenêtre ouverte : la branche impayable ne se joue pas, le choix se repose (Flow de scène : %s)', (scene) => {
    const banc = ouvrir({ fortune: 1, resolve: 1, fate: 2 }, scene);
    const premiere = banc.getState().pendingCascade!.participants[0]!;
    banc.getState().jetRegler('cascade', 'choix', 'determination', premiere.id);
    banc.setState({ party: banc.getState().party.map((h) => ({ ...h, resolve: 0 })) });
    banc.getState().jetValider('cascade');
    const p = banc.getState().pendingCascade!;
    const reposee = p.participants[p.cursor]!;
    expect(reposee.id).not.toBe(premiere.id);
    expect(reposee.options?.map((o) => [o.key, o.refus?.motif])).toEqual([['fortune', undefined], ['determination', 'reserveInsuffisante'], ['fate', undefined]]);
    draineEtapes(banc.getState, 5, undefined, () => 'fortune');
    const h = banc.getState().party[0];
    expect([h.fortune, h.resolve, h.fate]).toEqual([0, 0, 2]);
  });

  it.each([false, true])('après le « non » d’un choix ordinaire, un choix dû s’ouvre à son tour (Flow de scène : %s)', (scene) => {
    const [h] = groupeDeScenario(idsDeTest, 'soldat');
    const banc = ouvrirLeBanc({ graine: 7, etat: { party: [Object.assign(h, { fortune: 1, resolve: 1, fate: 1 })] } });
    const H = banc.getState().party[0];
    const flux: Flow = { kind: 'choix', invite: 'Prendre', options: [{ id: 'oui', label: 'Oui', flow: poser('sonne') }, { id: 'non', label: 'Non', flow: du(scene ? 'heros' : 'caster') }] };
    if (scene) runFlow(banc.getState, banc.setState, flux, 'Fixture', { heroId: H.id });
    else runCombatFlow({ get: banc.getState, set: banc.setState, target: H, caster: H, label: 'Fixture' }, flux);
    const vues = draineEtapes(banc.getState, 5, undefined, (e) => (e.options!.length === 2 ? 'non' : 'determination'));
    expect(vues.map((v) => v.options?.map((o) => o.key))).toEqual([['oui', 'non'], ['fortune', 'determination', 'fate']]);
    const apres = banc.getState().party[0];
    expect([apres.fortune, apres.resolve, apres.fate]).toEqual([1, 0, 1]);
  });

  it('la Détermination ne se dépense pas ailleurs tant que le choix attend', () => {
    const banc = ouvrir({ fortune: 0, resolve: 1, fate: 0 }, true);
    const h = banc.getState().party[0];
    const refus = () => gesteDeDetermination(banc.getState(), h.id, 'retirerUnEtat', 'sonne')!.refus;
    expect(refus()).toEqual({ motif: 'mainTenue' });
    banc.getState().depenserLaDetermination(h.id, 'retirerUnEtat', 'sonne');
    expect(banc.getState().party[0].resolve).toBe(1);
    draineEtapes(banc.getState, 5, undefined, () => 'determination');
    expect(banc.getState().party[0].resolve).toBe(0);
    expect(refus()).not.toEqual({ motif: 'mainTenue' });
  });

  it('se refuse d’avance quand aucune branche ne se paie', () => {
    const banc = ouvrir({ fortune: 1, resolve: 1, fate: 1 }, false);
    const h = banc.getState().party[0];
    const cat = banc.getState().catalogue;
    expect(refusDeLaBranche(du('caster'), h, [], cat)).toBeNull();
    expect(refusDeLaBranche(du('caster'), { ...h, fortune: 0, resolve: 0, fate: 0 }, [], cat)).toMatchObject({ motif: 'reserveInsuffisante', reserve: 'fortune', n: 1, stock: 0 });
  });
});

describe('le choix de scène que personne ne tranche', () => {
  const blesser = (amount: number): Flow => ({ kind: 'effet', effet: { type: 'ops', on: 'heros', ops: [{ op: 'wounds', amount, ignoreTB: true, ignoreAP: true }] } });
  const perdre: Flow = { kind: 'effet', effet: { type: 'ops', on: 'heros', ops: [{ op: 'objetPerdu', tirage: 'plusPrecieux' }] } };
  /** L'option que prend d'office un héros à cinq Blessures, `avecUnBien` de prix ou sans, devant `oui` ou `non`. */
  const prise = (oui: Flow, non: Flow, avecUnBien = true) => {
    const [h] = groupeDeScenario(idsDeTest, 'soldat');
    const banc = ouvrirLeBanc({ graine: 7, etat: { party: [{ ...h, wounds: { ...h.wounds, current: 5 }, ...(avecUnBien ? {} : { items: [], weapons: [] }) }] } });
    runFlow(banc.getState, banc.setState, { kind: 'choix', invite: 'Choisir', options: [{ id: 'oui', label: 'Oui', flow: oui }, { id: 'non', label: 'Non', flow: non }] }, 'Fixture', { heroId: h.id });
    const c = banc.getState().pendingCascade!;
    return c.participants[c.cursor].defaultChoice;
  };

  it.each<[string, Flow, Flow, boolean, 'oui' | 'non']>([
    ['encaisse ce qui le laisse debout', blesser(4), perdre, true, 'oui'],
    ['laisse son bien plutôt que ses dernières Blessures', blesser(5), perdre, true, 'non'],
    ['encaisse, faute d’un bien à laisser', blesser(5), perdre, false, 'oui'],
    ['encaisse quand l’autre voie l’abat aussi', blesser(5), blesser(6), true, 'oui'],
  ])('%s', (_, oui, non, avecUnBien, attendue) => {
    expect(prise(oui, non, avecUnBien)).toBe(attendue);
  });
});

describe('le choix qu’un Sort impose n’offre pas « Renoncer »', () => {
  const premierChoix = (f: Flow): Flow | undefined => (f.kind === 'choix' ? f
    : f.kind === 'sequence' ? f.etapes.map(premierChoix).find(Boolean) : f.kind === 'si' ? premierChoix(f.alors) : undefined);
  /** Les options de chaque fenêtre de choix du Sort `sort`, la dernière voie prise à chacune. */
  const fenetres = (sort: string) => {
    const banc = ouvrirLeBanc({ graine: 7, etat: { party: groupeDeScenario(idsDeTest, 'sorcier') } });
    const H = banc.getState().party[0];
    runCombatFlow({ get: banc.getState, set: banc.setState, target: H, caster: H, label: 'Fixture' }, premierChoix(findSpellById(sort)!.effects!)!);
    return draineEtapes(banc.getState, 5, undefined, (e) => e.options!.slice(-1)[0].key).filter((v) => v.kind === 'choixDeclenche').map((v) => v.options!);
  };

  it.each([
    ['malediction-de-douleur-paralysante', 6], // LDB 49 l.43-48
    ['menace-rampante', 3], // LDB 49 l.85
    ['chut', 3], // VDM 08 l.299
  ] as const)('%s : ses %i voies dans une seule fenêtre, chacune nommée', (sort, n) => {
    const vues = fenetres(sort);
    expect(vues.map((o) => o.length)).toEqual([n]);
    expect(vues[0].map((o) => o.key)).not.toContain('non');
    expect(new Set(vues[0].map((o) => o.label)).size).toBe(n);
    expect(vues[0].every((o) => o.label.length > 0)).toBe(true);
  });

  it('Destruction de Démon Mineur : « vous pouvez » se refuse à côté des dix Caractéristiques (LDB 50 l.21)', () => {
    const [voies, ...reste] = fenetres('destruction-de-demon-mineur');
    expect([voies.length, voies.slice(-1)[0].key, reste]).toEqual([11, 'aucune', []]);
  });
});
