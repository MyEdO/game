/**
 * Les mécanismes que la Haute Magie apporte aux Sorts : option sous un Test, dissipation, aura qui se renforce, zone qui se
 * déplace, quantité tirée une fois, errance, relance gardée d'un Domaine. HEPG 40 ; HEPG 42 ; VDM 02 l.70-97 ; #7492
 */
import { describe, expect, it } from 'vitest';
import type { SpellData } from '../data';
import { consommerLaRelance, relanceGratuite } from '../engine/activeFlags';
import { combattantDeTest, type SurchargeDeCombattant } from '../engine/combattantDeTest.testkit';
import { stacks } from '../engine/conditions';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { applyOps } from '../engine/ops';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import type { Combatant } from '../engine/types';
import { garanti } from '../lib/garanti';
import type { Banc } from './banc.testkit';
import { draineEtapes } from './cascade.testkit';
import { risquerLeSurmenage } from './surmenage';
import { placeCombatant } from './monde/spawn';
import { enSequence, feuilleDOps, incanterEnCombat, ouvrirLeCombatDeSorts, sortEnCombat } from './incantationEnCombat.testkit';
import { poserLesSorts } from './sortDeTest.testkit';

const AVEUGLE = { op: 'condition', id: { id: 'aveugle' }, value: 1 };
const HAUTE = 'haute-magie';
const affaiblir = { op: 'charMod', characteristic: 'force', mod: -10 };
const FM_INTERMEDIAIRE = { characteristic: 'force-mentale', difficulty: 'intermediaire' };

const EPROUVE = sortEnCombat('eprouve', feuilleDOps('target', affaiblir), { surincantation: [{ options: [
  { id: 'durer', label: 'Durer', dr: 2, epreuve: { test: FM_INTERMEDIAIRE, valeursDuSort: { duration: { kind: 'rounds', value: 9 } } } }] }] });
const MALEFICE = sortEnCombat('malefice', feuilleDOps('target', affaiblir));
const FAVEUR = sortEnCombat('faveur', feuilleDOps('target', { ...affaiblir, mod: 10 }));
const PRIERE = sortEnCombat('priere', feuilleDOps('target', { ...affaiblir, characteristic: 'agilite', mod: 10 }), { famille: 'invocation', cn: null });
const DISSIPE_LES_SORTS = sortEnCombat('dissipe-les-sorts', feuilleDOps('target', { op: 'dissiper', spells: 'tous' }), { duration: { kind: 'instant' } });
const DISSIPE_LES_PRIERES = sortEnCombat('dissipe-les-prieres', feuilleDOps('target', { op: 'dissiper', prieres: true }), { duration: { kind: 'instant' } });
const DISSIPE_LA_RESERVE = sortEnCombat('dissipe-la-reserve', feuilleDOps('target', { op: 'interruptFocus', sansContrecoup: true }), { duration: { kind: 'instant' } });
const AURA = sortEnCombat('aura', enSequence(feuilleDOps('target', { op: 'grantTrait', trait: { id: 'protection', value: 9 } }),
  feuilleDOps('caster', { op: 'effetsDeclenches', effects: [{ trigger: 'onCastResolved', on: 'porteurs', domains: [HAUTE], flow: feuilleDOps('target', { op: 'indiceMod', trait: { id: 'protection' }, amount: -1 }) }] })), { domain: { id: HAUTE } });
const HAUT = sortEnCombat('haut', feuilleDOps('target', AVEUGLE), { domain: { id: HAUTE } });
const TEMPETE = sortEnCombat('tempete', enSequence(feuilleDOps('target', AVEUGLE),
  feuilleDOps('caster', { op: 'zone', shape: 'disc', vortex: { mouvements: { id: 'vdm-mouvements-du-vortex' }, auPoint: true } })), { target: { kind: 'area', span: 'radius', metres: 2 } });
const PARTAGE = sortEnCombat('partage', feuilleDOps('target', { ...affaiblir, mod: { tire: 'gain', de: { dice: { n: 3, sides: 10 } } } }, { ...affaiblir, characteristic: 'agilite', mod: { tire: 'gain' } }));
const pousser = (direction: string) => ({ op: 'rollTable', die: { n: 1, sides: 10 }, entries: [{ min: 1, max: 10, ops: [{ op: 'push', metres: 4, direction }] }] });
const errer = (nom: string, direction: string) => sortEnCombat(nom, feuilleDOps('target', { op: 'effetsDeclenches', effects: [{ trigger: 'onTurnStart', on: 'soi', flow: feuilleDOps('target', pousser(direction), { op: 'loseTurn', what: 'movement' }) }] }));
const ERRE_A_L_EST = errer('erre-a-l-est', 'E');
const SORTS = [EPROUVE, MALEFICE, FAVEUR, PRIERE, DISSIPE_LES_SORTS, DISSIPE_LES_PRIERES, DISSIPE_LA_RESERVE, AURA, HAUT, TEMPETE, PARTAGE, ERRE_A_L_EST];

const ouvrirLeCombat = (cible: SurchargeDeCombattant = {}, autres: Combatant[] = []) => ouvrirLeCombatDeSorts(SORTS, cible, autres);
const portes = (c: Combatant) => (c.activeEffects ?? []).map((e) => e.sourceSpellId);

describe('Mécanismes de la Haute Magie', () => {
  poserLesSorts(...SORTS);

  it.each([[1, 9], [99, 3]])('l’option sous un Test : au dé %i, le Sort dure %i Rounds, ses DR dépensés (HEPG 42 l.247)', (de, rounds) => {
    const { banc, acteur } = ouvrirLeCombat();
    const vues = incanterEnCombat(banc, EPROUVE, { options: ['durer'], poser: (e) => (e.kind === 'epreuveDOption' ? de : undefined) });
    expect(vues.filter((v) => v.kind === 'epreuveDOption').map((v) => v.actorId ?? v.participants?.[0]?.id)).toHaveLength(1);
    expect(acteur('cible').activeEffects?.map((e) => e.duration)).toEqual([{ scale: 'rounds', left: rounds }]);
  });

  it('dissiper : les Sorts sans les Prières, les Prières sans les Sorts, la réserve de Focalisation (HEPG 42 l.93-95)', () => {
    const { banc, acteur } = ouvrirLeCombat();
    for (const s of [MALEFICE, FAVEUR, PRIERE]) incanterEnCombat(banc, s);
    expect(portes(acteur('cible'))).toEqual([MALEFICE.id, FAVEUR.id, PRIERE.id]);
    incanterEnCombat(banc, DISSIPE_LES_SORTS);
    expect(portes(acteur('cible'))).toEqual([PRIERE.id]);
    incanterEnCombat(banc, MALEFICE);
    incanterEnCombat(banc, DISSIPE_LES_PRIERES);
    expect(portes(acteur('cible'))).toEqual([MALEFICE.id]);
    acteur('cible').focus = { spell: MALEFICE.id, dr: 5 };
    const vues = incanterEnCombat(banc, DISSIPE_LA_RESERVE).map((e) => e.kind);
    expect([acteur('cible').focus, vues]).toEqual([undefined, []]);
  });

  it('l’aura se renforce à chaque autre Sort du Domaine, jamais à elle-même ni à un Sort d’ailleurs (HEPG 42 l.197)', () => {
    const { banc, acteur } = ouvrirLeCombat();
    const indice = () => acteur('cible').traits?.find((t) => t.id === 'protection')?.value;
    incanterEnCombat(banc, AURA);
    expect(indice()).toBe(9);
    incanterEnCombat(banc, MALEFICE);
    expect(indice()).toBe(9);
    incanterEnCombat(banc, HAUT);
    expect(indice()).toBe(8);
    incanterEnCombat(banc, HAUT);
    expect(indice()).toBe(7);
  });

  it('une quantité tirée une fois vaut pour chaque Caractéristique qui la lit (HEPG 42 l.165)', () => {
    const { banc, acteur } = ouvrirLeCombat();
    incanterEnCombat(banc, PARTAGE, { poser: (e) => (e.de ? 17 : undefined) });
    expect(acteur('cible').activeEffects?.map((e) => [e.characteristic, e.bonus])).toEqual([['force', 17], ['agilite', 17]]);
  });
});

describe('Zone posée où le Sort est lancé, puis déplacée comme un vortex (HEPG 42 l.225)', () => {
  poserLesSorts(...SORTS);
  const vortex = (banc: Banc) => garanti(banc.getState().battle?.zones?.[0]?.vortex, TEMPETE.id, 'vortex');

  it('sans Test ni touche à la pose, elle part à la direction tirée dès la fin du tour de son lanceur', () => {
    const { banc, acteur } = ouvrirLeCombat();
    const vues = incanterEnCombat(banc, TEMPETE);
    expect([vues.filter((v) => v.kind.startsWith('vortex')), stacks(acteur('cible'), 'aveugle')]).toEqual([[], 0]);
    const depart = { ...vortex(banc).centre };
    expect(depart).toMatchObject({ x: 9, y: 6 });
    banc.getState().terminerLeTour();
    draineEtapes(banc.getState, 40, (e) => ({ vortexDirection: 4, vortexDistance: 10 })[e.kind as string]);
    expect([vortex(banc).centre.x > depart.x, stacks(acteur('cible'), 'aveugle')]).toEqual([true, 1]);
  });
});

describe('Errance (HEPG 42 l.137 ; VDM 08 l.111)', () => {
  poserLesSorts(...SORTS);
  /** La cible erre à l'est au début de son Tour ; rend sa case. */
  function errance(cible: SurchargeDeCombattant, autre: SurchargeDeCombattant = { pos: { x: 1, y: 1 } }) {
    const { banc, acteur } = ouvrirLeCombat(cible, [combattantDeTest({ id: 'autre', label: 'Autre', camp: 'ennemis', ...autre })]);
    incanterEnCombat(banc, ERRE_A_L_EST);
    banc.getState().terminerLeTour();
    draineEtapes(banc.getState, 40);
    const { x, y } = acteur('cible').pos!;
    return [x, y];
  }

  it.each([['un héros', { camp: 'groupe' }], ['un PNJ', { camp: 'neutre' }], ['une créature', { camp: 'ennemis' }]] as [string, SurchargeDeCombattant][])('%s part de quatre mètres', (_nom, cible) => {
    expect(errance(cible)).toEqual([11, 6]);
  });

  it('sans case libre, elle ne bouge pas', () => {
    expect(errance({}, { pos: { x: 10, y: 6 } })).toEqual([9, 6]);
  });
});

describe('Relances gardées pour un Domaine (HEPG 40)', () => {
  poserLesSorts(...SORTS);
  const RUNE = { op: 'freeReroll', domains: [HAUTE], max: { bonusOf: 'force-mentale' }, aPorteeDeBras: true } as GameOp;
  const tracer = (c: Combatant, n: number) => { for (let k = 0; k < n; k++) applyOps(c, [RUNE], { auteurId: c.id, idNeuf: idsDeTest, source: { kind: 'domaine', id: HAUTE } }); };
  const runes = (c: Combatant) => (c.activeEffects ?? []).filter((e) => e.freeReroll).length;

  it('au plus le Bonus de Force Mentale, au seul jet d’un Sort du Domaine', () => {
    const { acteur } = ouvrirLeCombat();
    const lanceur = acteur('lanceur');
    tracer(lanceur, 6);
    expect(runes(lanceur)).toBe(4);
    expect([relanceGratuite(lanceur, 'langue', true, { domaine: 'feu' }), relanceGratuite(lanceur, 'langue', true)]).toEqual([undefined, undefined]);
    expect([consommerLaRelance(lanceur, relanceGratuite(lanceur, 'langue', true, { domaine: HAUTE })!), runes(lanceur)]).toEqual([true, 3]);
  });

  it('perdues hors de portée de bras, gardées à un pas', () => {
    const { banc, acteur } = ouvrirLeCombat();
    const lanceur = acteur('lanceur');
    tracer(lanceur, 2);
    const { scene } = banc.getState();
    placeCombatant(lanceur, scene, { x: 7, y: 6 });
    expect(runes(lanceur)).toBe(2);
    placeCombatant(lanceur, scene, { x: 9, y: 6 });
    expect(runes(lanceur)).toBe(0);
  });

  it.each([['relancer', 0, 0], ['garder', 1, 1]])('un surmenage à %s', (choix, contrecoups, restantes) => {
    const { banc, acteur } = ouvrirLeCombat();
    Object.assign(acteur('lanceur'), { groups: ['elfe'] });
    tracer(acteur('lanceur'), 1);
    risquerLeSurmenage(banc.setState, acteur('lanceur'), HAUT as SpellData, 9, banc.getState().catalogue);
    let n = 0;
    draineEtapes(banc.getState, 20, (e) => (e.kind === 'surmenage' ? (n++ ? 99 : 2) : undefined), (e) => (e.kind === 'surmenageARelancer' ? choix : 'non'));
    expect([acteur('lanceur').castPenalties?.length ?? 0, runes(acteur('lanceur'))]).toEqual([contrecoups, restantes]);
  });

  it('la manœuvre se trace avec un nécessaire d’écriture et Lire/Écrire, sur un Test de Savoir (Magie) réussi', () => {
    const tenter = (champs: SurchargeDeCombattant, de: number) => {
      const { banc, acteur } = ouvrirLeCombat();
      Object.assign(acteur('lanceur'), { talents: [{ talentId: HAUTE, times: 1 }, { talentId: 'lire-ecrire', times: 1 }], items: [itemFromTrappingById('necessaire-d-ecriture', idsDeTest)!], ...champs });
      banc.getState().manoeuvrerSurSoi('runes-des-cadai');
      const etapes = draineEtapes(banc.getState, 20, (e) => (e.kind === 'testDeclenche' ? de : undefined));
      return [etapes.length > 0, runes(acteur('lanceur'))];
    };
    expect([tenter({}, 1), tenter({}, 99), tenter({ items: [] }, 1), tenter({ talents: [{ talentId: HAUTE, times: 1 }] }, 1)]).toEqual([[true, 1], [true, 0], [false, 0], [false, 0]]);
  });
});
