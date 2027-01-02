/**
 * Ce qui ferme un lancement avant son jet, la même porte (`refusDIncanter`, `castTargetBlock`) pour la barre, l'IA, le hors
 * combat et le siège invité : le sort encore actif, sa Condition de lancement, son usage unique ; et ce qu'un lancement manqué
 * joue. LDB 46 l.122, l.159 ; LDB 40 l.16-19 ; VDM 10 l.118, VDM 12 l.33 ; CRB 065 l.17 ; LDB 43 l.91, l.115 ; LDB 42 l.86 ;
 * EDOC 103 l.109
 */
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { beforeEach, describe, expect, it } from 'vitest';
import { findSpellById, type SpellData, type TraitData } from '../data';
import { parserSousCatalogue } from '../data/schemas/catalogue/references';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { schema } from '../data/schemas/defs/magie/spells';
import { stacks } from '../engine/pionsDEtat';
import { dispellableSpellsOn, dissipateSpell } from '../engine/dispel';
import { cibleLue, type Condition, type Flow } from '../engine/flowCore';
import { evalCondition } from '../engine/conditionsDuFlux';
import type { CastResult } from '../engine/magic';
import { applyOps } from '../engine/ops';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { drFixe } from '../engine/tests.testkit';
import type { Combatant } from '../engine/types';
import { garanti } from '../lib/garanti';
import { testScene } from '../scenes/scene.testkit';
import { catalogueDuBanc, ouvrirLeBanc, SANS_DEROUTE, type Banc } from './banc.testkit';
import { seedBattleRng } from './battleRng';
import { donnerUnTourNeuf, heroFaceAUnEnnemi } from './combatDeTest.testkit';
import { fireWakeTriggers } from './clockHooks';
import { combatConditionCtx } from './combat/flowEval';
import { prisesDuRound } from './monde/zones';
import { jouerLaPriseDeZone } from './combat/testsSubis';
import { applyCast } from './combat/resolutionDuSort';
import { crochetDImparfaite } from './combat/contrecoupDuSort';
import { buildAiInput } from './combat/vueIA';
import { castTargetBlock, castZoneSpell, refusDuLancer } from './combat/incantation';
import { placedZoneValidAt } from './combat/poseDuSort';
import { jouerLeSortLance } from './combat/imparfaite';
import { gesteDIncantation } from './combat/gestes/magie';
import { gainCorruption } from './corruptionFlow';
import { humanizeCondition } from './codex/mots/conditions';
import { humanizeRefus } from './codex/refus';
import { chargerSurLeBanc, sauverLeBanc } from './persistance/save.testkit';
import { PASSE } from './laissezPasser.testkit';
import { incantationEnCours } from './etapeDIncantation';
import { poserLesBlessures } from '../engine/characteristics';
import { COND } from '../engine/etatsNommes';

const effet = (on: 'target' | 'caster', ...ops: GameOp[]): Flow => ({ kind: 'effet', effet: { type: 'ops', on, ops } }) as Flow;
const etat = (id: string, plus: object = {}): GameOp => ({ op: 'condition', id: { id }, ...plus }) as GameOp;
const { variants: _v, ...BASE } = findSpellById('alerte')! as SpellData & { variants?: unknown };
const sort = (id: string, plus: object): SpellData => ({
  ...BASE, id, label: `Sort ${id}`, range: { kind: 'distance', value: 20, unite: 'm' }, target: { kind: 'count', n: 1 }, duration: { kind: 'rounds', value: 5 },
  effects: effet('target', { op: 'testMod', amount: 10 } as GameOp), ...plus,
}) as unknown as SpellData;

const PLEIN_AIR: Condition = { kind: 'pleinAir' };
const SORTS = {
  buff: sort('essai-buff', {}),
  pions: sort('essai-pions', { duration: { kind: 'special', texte: '' }, effects: effet('target', etat(COND.empetre)) }),
  sansTrace: sort('essai-sans-trace', { duration: { kind: 'special', texte: '' }, effects: effet('target', { op: 'narrative', texte: '' } as GameOp) }),
  zone: sort('essai-zone', { range: { kind: 'self' }, target: { kind: 'self' }, effects: effet('caster', { op: 'zone', shape: 'disc', radiusM: 2, perRound: effet('target', etat(COND.empetre)) } as GameOp) }),
  invocation: sort('essai-invocation', { effects: effet('caster', { op: 'summon', creature: { id: 'loup' }, count: 1, camp: 'lanceur' } as GameOp) }),
  priere: sort('essai-priere', { famille: 'beni', cn: null }),
  pleinAir: sort('essai-plein-air', { conditionDeLancement: PLEIN_AIR }),
  blesse: sort('essai-blesse', { conditionDeLancement: { kind: 'compare', subject: { who: 'target', field: 'woundsCurrent' }, op: '<=', value: 1 } }),
  auPoint: sort('essai-au-point', { target: { kind: 'area', span: 'diameter', metres: 4 }, conditionDeLancement: { kind: 'eclairage', who: 'target', est: ['noir'] } }),
  echec: sort('essai-echec', { effects: undefined, echec: { kind: 'si', condition: { kind: 'maladresse' }, alors: { kind: 'sequence', etapes: [effet('caster', etat(COND.assourdi)), effet('target', etat(COND.aveugle))] } } }),
  critique: sort('essai-critique', { duration: { kind: 'instant' }, effects: { kind: 'si', condition: { kind: 'incantationCritique' }, alors: { kind: 'sequence', etapes: [effet('caster', etat(COND.assourdi)), effet('target', etat(COND.aveugle))] } } }),
  uneFois: sort('essai-une-fois', { duration: { kind: 'instant' }, once: 'parCible' }),
  parDomaine: sort('essai-par-domaine', { duration: { kind: 'instant' }, once: 'parDomaine' }),
} satisfies Record<string, SpellData>;
const LISTE = Object.values(SORTS) as SpellData[];
const CAT = catalogueAvec({ 'spells.json': LISTE }, catalogueDuBanc(SANS_DEROUTE).composition);
const CAT_5E = catalogueAvec({ 'spells.json': LISTE }, { regles: SANS_DEROUTE, coeur: '5e' });

const REUSSI: CastResult = { cast: true, roll: 41, target: 60, sl: drFixe(2), isCritical: false, isFumble: false };
const MALADROIT: CastResult = { cast: false, roll: 99, target: 60, sl: drFixe(-3), isCritical: false, isFumble: true };

let banc: Banc;
let H: Combatant;
let E: Combatant;
function ouvrir(catalogue = CAT): void {
  banc = ouvrirLeBanc({ catalogue });
  seedBattleRng(42);
  const duel = heroFaceAUnEnnemi(banc, testScene());
  const lu = (id: string) => garanti(banc.getState().battle!.combatants.find((c) => c.id === id), id, 'combattant');
  donnerUnTourNeuf(banc, duel.H.id);
  H = lu(duel.H.id);
  E = lu(duel.E.id);
  for (const c of [H, E]) {
    c.spells = LISTE.map((s) => s.id);
    c.talents = [...c.talents, { id: 'beni', spec: 'sigmar', times: 1 }] as never;
    c.skills = [...c.skills, { id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: 60 }, { id: 'priere', characteristic: 'sociabilite', advances: 60 }];
  }
}
beforeEach(() => ouvrir());
const s = () => banc.getState();
const lancer = (spell: SpellData, lanceur: Combatant, cible: Combatant) => { jouerLeSortLance(banc.getState, banc.setState, lanceur, cible, spell, 2); };
const enInterieur = (oui: boolean) => banc.setState({ scene: { ...s().scene!, ambiance: oui ? 'interieur' : 'jour' } as never });
const motifs = (spell: SpellData, lanceur = H, cible = E) => refusDuLancer(s(), lanceur, cible, spell)?.motif ?? null;

describe('un lanceur n’a qu’un exemplaire actif d’un sort (LDB 46 l.122)', () => {
  it.each(['buff', 'pions', 'zone', 'invocation', 'priere'] as const)('%s : relancé, il est refusé avant le jet avec son motif ; un autre lanceur le pose', (cle) => {
    const cible = cle === 'zone' ? H : E;
    expect(motifs(SORTS[cle], H, cible)).toBeNull();
    lancer(SORTS[cle], H, cible);
    const refus = refusDuLancer(s(), H, cible, SORTS[cle]);
    expect(refus).toMatchObject({ motif: 'sortDejaActif', sort: { id: SORTS[cle].id } });
    expect(humanizeRefus(refus!, CAT)).toContain(H.label);
    expect(motifs(SORTS[cle], E, H)).not.toBe('sortDejaActif');
  });

  it('la barre et le geste joué donnent le même refus, l’IA écarte le sort', () => {
    lancer(SORTS.buff, H, H);
    lancer(SORTS.buff, E, E);
    expect(gesteDIncantation(s(), H.id, SORTS.buff.id)?.refus).toMatchObject({ motif: 'sortDejaActif' });
    expect(buildAiInput(E, banc.getState).spells.map((x) => x.id)).not.toContain(SORTS.buff.id);
    expect(buildAiInput(E, banc.getState).spells.map((x) => x.id)).toContain(SORTS.sansTrace.id);
  });

  it('dissipé, il se relance ; un sort tenu par ses seuls pions s’offre à la Dissipation, pas une Prière', () => {
    lancer(SORTS.pions, H, E);
    lancer(SORTS.priere, H, H);
    expect(dispellableSpellsOn(s().battle!.combatants, [], ({ spellId }) => (spellId === SORTS.priere.id ? undefined : 1), CAT)).toMatchObject([{ spellId: SORTS.pions.id, casterId: H.id, carriers: [E.id] }]);
    dissipateSpell([E], SORTS.pions.id, H.id, [], CAT);
    expect([motifs(SORTS.pions), motifs(SORTS.priere, H, H)]).toEqual([null, 'sortDejaActif']);
  });

  it('un sort de durée spéciale qui ne pose rien ne se verrouille pas', () => {
    lancer(SORTS.sansTrace, H, E);
    expect(motifs(SORTS.sansTrace)).toBeNull();
  });

  it('en 5e, la règle ne vaut que pour les Prières (CRB 065 l.17)', () => {
    ouvrir(CAT_5E);
    lancer(SORTS.buff, H, H);
    lancer(SORTS.priere, H, H);
    expect([motifs(SORTS.buff, H, H), motifs(SORTS.priere, H, H)]).toEqual([null, 'sortDejaActif']);
  });

  it('ce que pose la zone d’un sort porte son identité', () => {
    lancer(SORTS.zone, H, H);
    const zone = garanti(s().battle!.zones?.[0], 'essai-zone', 'zone du sort');
    expect(zone.source).toMatchObject({ id: SORTS.zone.id, lancer: { parId: H.id } });
    E.pos = { ...H.pos! };
    const prise = garanti(prisesDuRound(zone, [E], s().scene, CAT, () => true)[0], 'essai-zone', 'prise au Round');
    jouerLaPriseDeZone(banc.getState, banc.setState, prise);
    expect(E.conditions).toMatchObject([{ id: COND.empetre, pionsLies: [{ source: { id: SORTS.zone.id, lancer: { parId: H.id } } }] }]);
  });
});

describe('la Condition de lancement ferme le sort avant son jet (LDB 43 l.115)', () => {
  it('à l’intérieur : grisé à la barre du joueur et au siège invité, écarté par l’IA ; dehors, ouvert', () => {
    const vus = () => {
      const hote = gesteDIncantation(s(), H.id, SORTS.pleinAir.id)?.refus?.motif ?? null;
      banc.setState({ net: { ...s().net, mode: 'invite', mySeat: 0 } });
      const invite = gesteDIncantation(s(), H.id, SORTS.pleinAir.id)?.refus?.motif ?? null;
      banc.setState({ net: { ...s().net, mode: 'local' } as never });
      return [hote, invite, buildAiInput(E, banc.getState).spells.some((x) => x.id === SORTS.pleinAir.id)];
    };
    enInterieur(true);
    expect(vus()).toEqual(['conditionDeLancement', 'conditionDeLancement', false]);
    expect(humanizeRefus(refusDuLancer(s(), H, E, SORTS.pleinAir)!, CAT)).toContain(humanizeCondition(PLEIN_AIR, [], false, CAT));
    enInterieur(false);
    expect(vus()).toEqual([null, null, true]);
  });

  it('hors combat, le même refus', () => {
    banc.setState({ battle: null, party: [H] });
    enInterieur(true);
    expect(gesteDIncantation(s(), H.id, SORTS.pleinAir.id, H.id)?.refus).toMatchObject({ motif: 'conditionDeLancement' });
    enInterieur(false);
    expect(gesteDIncantation(s(), H.id, SORTS.pleinAir.id, H.id)?.refus?.motif).not.toBe('conditionDeLancement');
  });

  it('elle se juge par cible : la barre reste ouverte, la cible seule est refusée, à l’IA aussi', () => {
    expect(gesteDIncantation(s(), H.id, SORTS.blesse.id)?.refus).toBeNull();
    expect(castTargetBlock(banc.getState, H, SORTS.blesse, E)?.refus).toMatchObject({ motif: 'conditionDeLancement' });
    const admet = () => buildAiInput(E, banc.getState).spells.find((x) => x.id === SORTS.blesse.id)!.vise!(H);
    expect(admet()).toBe(false);
    for (const c of [H, E]) poserLesBlessures(c, { ...c.wounds, current: 1 });
    expect([castTargetBlock(banc.getState, H, SORTS.blesse, E), admet()]).toEqual([null, true]);
  });

  it('un sort qui vise un point lit la case visée', () => {
    const lire = (est: 'noir' | 'plein') => placedZoneValidAt(banc.getState, { source: 'incantation', casterId: H.id, aVue: true, rangeTiles: 20, sort: { ...SORTS.auPoint, conditionDeLancement: { kind: 'eclairage', who: 'target', est: [est] } } }, { x: 12, y: 10 });
    enInterieur(false);
    expect([lire('noir'), lire('plein')]).toEqual([false, true]);
    expect(castZoneSpell(banc.getState, banc.setState, H, SORTS.auPoint.id, null) && incantationEnCours(s())?.spellId).toBe(SORTS.auPoint.id);
  });

  it('la grammaire refuse une Condition sur la cible à un sort qui vise un point', () => {
    const juger = (spell: SpellData) => parserSousCatalogue(schema, [spell], CAT).error?.issues.map((i) => i.path[1]).filter((champ) => champ === 'conditionDeLancement') ?? [];
    expect([juger(SORTS.auPoint), juger({ ...SORTS.auPoint, conditionDeLancement: SORTS.blesse.conditionDeLancement } as SpellData), juger(SORTS.blesse)]).toEqual([[], ['conditionDeLancement'], []]);
    expect(cibleLue({ kind: 'all', of: [PLEIN_AIR, { kind: 'not', of: { kind: 'effetDurable', spell: { id: 'alerte' as never } } }] })).toBe('corps');
  });
});

describe('ce que les Conditions lisent (VDM 45 l.131 ; LDB 43 l.91 ; VDM 11 l.63)', () => {
  const tient = (c: Combatant, condition: Condition) => evalCondition(condition, combatConditionCtx(c, { caster: c, now: s().gameTime, catalogue: CAT }), CAT);
  const compare = (field: string, op: string, value: number) => ({ kind: 'compare', subject: { who: 'target', field }, op, value }) as Condition;

  it('`effetDurable{sort}` : sous ce sort, de quelque lanceur que ce soit', () => {
    const sous: Condition = { kind: 'effetDurable', spell: { id: SORTS.pions.id as never } };
    expect(tient(E, sous)).toBe(false);
    lancer(SORTS.pions, H, E);
    expect([tient(E, sous), tient(H, sous)]).toEqual([true, false]);
  });

  it('la Chance, la Focalisation et la dernière Corruption, qui survit à la sauvegarde', () => {
    H.fortune = 2;
    H.focus = { spell: SORTS.buff.id, dr: 3 } as never;
    expect([tient(H, compare('chance', '==', 2)), tient(H, compare('focalisation', '==', 3)), tient(H, compare('minutesDepuisCorruption', '<=', 60))]).toEqual([true, true, false]);
    gainCorruption(banc.getState, banc.setState, H, 1);
    expect(tient(H, compare('minutesDepuisCorruption', '<=', 60))).toBe(true);
    banc.setState({ battle: null, pendingCascade: null, party: [{ ...H, focus: undefined }], gameTime: s().gameTime + 61 });
    chargerSurLeBanc(banc, sauverLeBanc(banc));
    const relu = s().party[0]!;
    expect([tient(relu, compare('minutesDepuisCorruption', '<=', 60)), tient(relu, compare('minutesDepuisCorruption', '==', 61))]).toEqual([false, true]);
  });

  it('un sort à usage unique ne vise plus la cible qui l’a subi, après sauvegarde et reprise ; par Domaine, sous le même', () => {
    for (const cle of ['uneFois', 'parDomaine'] as const) {
      applyCast(banc.getState, banc.setState, PASSE, H, [H], SORTS[cle], MALADROIT, false, undefined, {});
      donnerUnTourNeuf(banc, H.id);
      expect(motifs(SORTS[cle], H, H)).toBeNull();
      applyCast(banc.getState, banc.setState, PASSE, H, [H], SORTS[cle], REUSSI, false, undefined, {});
    }
    banc.setState({ battle: null, pendingCascade: null, party: [H] });
    chargerSurLeBanc(banc, sauverLeBanc(banc));
    const relu = s().party[0]!;
    expect(refusDuLancer(s(), relu, relu, SORTS.uneFois)).toMatchObject({ motif: 'sortDejaActif', uneFois: 'parCible' });
    expect(refusDuLancer(s(), relu, relu, SORTS.parDomaine)).toMatchObject({ motif: 'sortDejaActif', uneFois: 'parDomaine' });
    relu.sortsSubis = { [SORTS.uneFois.id]: ['feu'], [SORTS.parDomaine.id]: ['feu'] };
    expect([motifs(SORTS.uneFois, relu, relu), motifs(SORTS.parDomaine, relu, relu)]).toEqual(['sortDejaActif', null]);
  });
});

describe('ce qu’un lancement manqué joue (LDB 43 l.91 ; EDOC 104 l.128)', () => {
  const marques = () => [stacks(H, COND.assourdi), stacks(E, COND.aveugle)];
  it.each([
    ['échoué sur une Maladresse', MALADROIT, [1, 1]],
    ['échoué sans Maladresse', { ...MALADROIT, roll: 98, isFumble: false }, [0, 0]],
    ['réussi', REUSSI, [0, 0]],
    ['contré', { ...MALADROIT, dispelled: true }, [0, 0]],
  ] as const)('%s', (_cas, res, attendu) => {
    applyCast(banc.getState, banc.setState, PASSE, H, [E], SORTS.echec, res, false, undefined, {});
    expect(marques()).toEqual(attendu);
  });

  it.each([[true, [1, 1]], [false, [0, 0]]] as const)('`incantationCritique` : critique %s', (isCritical, attendu) => {
    const critique = { ...SORTS.critique, famille: 'arcane' } as SpellData;
    applyCast(banc.getState, banc.setState, PASSE, H, [E], critique, { ...REUSSI, roll: 44, isCritical }, false, 'puissance', {});
    expect(marques()).toEqual(attendu);
  });

  it('l’op `incantationImparfaite` joue la gravité qu’elle nomme', () => {
    const tables = (['mineure', 'majeure', 'colere'] as const).map((gravite) => {
      banc.setState({ pendingCascade: null });
      applyOps(H, [{ op: 'incantationImparfaite', gravite }], { idNeuf: s().forgerUnId, auteurId: H.id, catalogue: CAT, ...crochetDImparfaite(banc.getState, banc.setState) });
      return s().pendingCascade?.participants[0]?.table?.tableId;
    });
    expect(tables).toEqual(['miscast-mineure', 'miscast-majeure', 'miscast-colere']);
  });

  it('au réveil, une op qui ouvre un jet l’ouvre', () => {
    const reveil = { ...entreeDe('traits', 'desespoir', catalogueDuProcessus())!, id: 'essai-reveil', effects: [{ trigger: 'onWake', on: 'soi', flow: effet('target', { op: 'incantationImparfaite', gravite: 'mineure' }) }] } as unknown as TraitData;
    ouvrir(catalogueAvec({ 'spells.json': LISTE, 'traits.json': [reveil] }, catalogueDuBanc(SANS_DEROUTE).composition));
    H.traits = [...(H.traits ?? []), { id: 'essai-reveil' as never }];
    fireWakeTriggers(banc.getState, banc.setState, [H]);
    expect(s().pendingCascade?.participants[0]?.table?.tableId).toBe('miscast-mineure');
  });
});
