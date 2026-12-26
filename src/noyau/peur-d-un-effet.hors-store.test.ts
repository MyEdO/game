/**
 * La Peur qu'un effet provoque : sa source, celui qui l'éprouve, son Indice qui monte, son Test à la fin du Round, sa fin avec
 * le combat. Les Sorts et la manœuvre sont des fixtures à la forme de leur donnée.
 * LDB 21 l.25, l.41, l.54-56 ; CRB 041 l.45 ; VDM 08 l.374 ; VDM 09 l.303 ; #6289
 */
import { describe, expect, it } from 'vitest';
import { catalogueDuBanc, ouvrirLeBanc, SANS_DEROUTE, type Banc } from './banc.testkit';
import { draineCascade } from './cascade.testkit';
import { jouerLesFinsDEffet } from './combat/triggeredTest';
import { advanceTurn, applyCast, checkBattleOver, collectRoundEndPsych, crochetDeLaFrayeur, effectiveSpellOf, fearedSourcesTowards } from './combatFlow';
import { PASSE } from './laissezPasser.testkit';
import { emptyScene } from './monde/scene';
import { sourcePsyAuCombat } from './monde/porteurs';
import { sortDeTest } from './sortDeTest.testkit';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { sceneEntitySchema } from '../data/schemas/defs-scenes/scene';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { dissipateSpell } from '../engine/dispel';
import { applyOps } from '../engine/ops';
import { opIsHostileControl } from '../engine/polariteDesOps';
import { opPsy } from '../engine/psych/opsPsy';
import { drFixe } from '../engine/tests.testkit';
import { garanti } from '../lib/garanti';
import { idDEtiquetteDeSort } from '../lib/entityId';
import type { Coeur } from '../engine/modeleDeProgression';
import type { Combatant, EffectSource } from '../engine/types';

const peur = (indice: number) => ({ kind: 'effet', effet: { type: 'ops', on: 'target', ops: [opPsy.pose('peur', { indice })] } });
/** VDM 08 l.374 */
const OMBRE = sortDeTest('ombre-de-test', {
  label: 'Ombre', effects: { kind: 'si', condition: { kind: 'slThreshold', op: '>=', value: 4, de: 'option' }, alors: peur(3), sinon: peur(1) }, range: { kind: 'distance', value: 30, unit: 'm' }, target: { kind: 'area', span: 'diameter', meters: 6 },
  duration: { kind: 'rounds', value: 2 },
} as never);

const livre = livreDe(catalogueDuBanc(SANS_DEROUTE));
const catalogue = (coeur: Coeur) => catalogueDeTest({ ...livre, coeur, 'spells.json': [...(livre['spells.json'] ?? []), OMBRE] as never });

const COEURS: readonly Coeur[] = ['4e', '5e'];
const ETIQUETTE = idDEtiquetteDeSort('auteur', OMBRE.id);
let banc: Banc;
const g = () => banc.getState();
const relu = (id: string): Combatant => garanti(g().battle?.combatants.find((c) => c.id === id), id, 'combattant');
const peurs = (id = 'cible') => (relu(id).psychState ?? []).map((p) => [p.type, p.sourceId, p.indice, p.calmeDR]);
const dues = (id = 'cible') => collectRoundEndPsych(banc.getState, relu(id), g().battle!.round).map((d) => [d.kind, d.sourceId, d.sourceName, d.indice, d.prevDR]);

function combat(coeur: Coeur, cible: Partial<Combatant> = {}, auteur: Partial<Combatant> = {}): void {
  banc = ouvrirLeBanc({ catalogue: catalogue(coeur), desFixes: true });
  const a = combattantDeTest({ id: 'auteur', label: 'Auteur', kind: 'ennemi', pos: { x: 1, y: 1 }, wounds: blessuresDeBase(30), ...auteur });
  const c = combattantDeTest({ id: 'cible', label: 'Cible', kind: 'heros', pos: { x: 4, y: 1 }, wounds: blessuresDeBase(30), characteristics: { 'force-mentale': 30 }, ...cible });
  const order = [a.id, c.id];
  banc.setState({
    mode: 'battle', scene: { ...emptyScene('scene-test', 12, 3), metresPerTile: 1 }, party: [structuredClone(c)], pendingCascade: null,
    battle: { combatants: [a, c], order, baseOrder: order, turn: 1, round: 1, log: [], zones: [], over: null, movementUsed: 0, movedPreAction: false, acted: false } as never,
  });
}

/** L'auteur lance l'Ombre sur `cibles`, `drDOption` DR à son option ; rend les sortes des étapes jouées, chaque dé à 1. */
const lancer = (cibles: string[], drDOption = 0): string[] => {
  const sort = effectiveSpellOf({ spellId: OMBRE.id }, relu('auteur'), g().catalogue);
  applyCast(banc.getState, banc.setState, PASSE, relu('auteur'), cibles.map(relu), garanti(sort, OMBRE.id, 'sort'),
    { cast: true, roll: 10, target: 90, sl: drFixe(4), isCritical: false, isFumble: false }, false, undefined, { drDOption });
  return draineCascade(banc.getState, 60, () => 1);
};
/** Un effet de `source` pose la Peur `indice` à `cible`, du lot de `auteurId`. */
const poser = (indice: number, source: EffectSource, auteurId: string | null = 'auteur', cible = 'cible'): void => {
  applyOps(relu(cible), [opPsy.pose('peur', { indice })], { ...crochetDeLaFrayeur(banc.getState, banc.setState), idNeuf: g().forgerUnId, catalogue: g().catalogue, auteurId, source });
};
const MANOEUVRE: EffectSource = { kind: 'manoeuvre', id: 'souffle' };
const SORT: EffectSource = { kind: 'sort', id: OMBRE.id };

describe('un Sort qui provoque la Peur en est la source, pas son lanceur (VDM 08 l.374 ; VDM 09 l.303)', () => {
  it.each(COEURS)('%s : la Peur nomme le Sort, se teste à la fin du Round et n’interdit aucune approche', (coeur) => {
    combat(coeur);
    lancer(['cible']);
    expect(peurs()).toEqual([['peur', ETIQUETTE, 1, 0]]);
    expect(dues()).toEqual([['peur', ETIQUETTE, OMBRE.label, 1, 0]]);
    expect(sourcePsyAuCombat(g().battle!, ETIQUETTE, g().catalogue)).toEqual({ id: ETIQUETTE, genre: 'sort', nom: OMBRE.label });
    expect(fearedSourcesTowards(banc.getState, g().battle!, relu('cible'), { x: 2, y: 1 })).toEqual([]);
  });

  it('l’option prise au même lancer porte la même Peur à son Indice', () => {
    combat('4e');
    lancer(['cible'], 4);
    expect(peurs()).toEqual([['peur', ETIQUETTE, 3, 0]]);
  });

  it.each([[0, 1], [4, 3]])('Sans Peur, %i DR à l’option : un seul Test, à l’Indice %i (LDB 10 l.1051)', (drDOption, indice) => {
    combat('4e', { talents: [{ talentId: 'sans-peur', times: 1 }] });
    expect(lancer(['cible'], drDOption)).toEqual(['psychologieDeCombat']);
    expect(peurs().map(([, source, i]) => [source, i])).toEqual([[ETIQUETTE, indice]]);
  });

  it('la Peur finit avec le Sort, au terme de sa Durée ou dissipé ; la Peur du lanceur demeure (VDM 08 l.372-374 ; LDB 46 l.160)', () => {
    const duLanceur = { type: 'peur' as const, sourceId: 'auteur', indice: 9, calmeDR: 0 };
    const autres = () => peurs().filter(([, source]) => source !== 'auteur').length;
    combat('4e', { psychState: [duLanceur] });
    lancer(['cible']);
    const parRound: [number, number][] = [[g().battle!.round, autres()]];
    while (g().battle!.round < 4) {
      advanceTurn(banc.getState, banc.setState);
      if (g().pendingRoundStart) g().fenetreValider('debutDuRound');
      draineCascade(banc.getState, 60, () => 99);
      if (g().battle!.round !== parRound[parRound.length - 1][0]) parRound.push([g().battle!.round, autres()]);
    }
    expect(parRound).toEqual([[1, 1], [2, 1], [3, 0], [4, 0]]);
    expect(peurs().map(([, source]) => source)).toEqual(['auteur']);
    combat('4e', { psychState: [duLanceur] });
    lancer(['cible']);
    const retraits = dissipateSpell(g().battle!.combatants, OMBRE.id, 'auteur', [], g().catalogue);
    for (const { porteur, echus } of retraits) jouerLesFinsDEffet(banc.getState, banc.setState, porteur, echus);
    expect(retraits).toHaveLength(1);
    expect(peurs().map(([, source]) => source)).toEqual(['auteur']);
  });

  it('le lanceur pris dans sa zone l’éprouve ; la Peur naturelle de la cible envers lui reste entière', () => {
    combat('4e', { psychState: [{ type: 'peur', sourceId: 'auteur', indice: 3, calmeDR: 2 }] });
    lancer(['auteur', 'cible']);
    expect(peurs('auteur')).toEqual([['peur', ETIQUETTE, 1, 0]]);
    expect(peurs()).toEqual([['peur', 'auteur', 3, 2], ['peur', ETIQUETTE, 1, 0]]);
  });

  it('la Peur d’un Sort s’éteint avec le combat', () => {
    combat('4e');
    lancer(['cible']);
    expect(peurs(), 'prémisse : sous la Peur').toHaveLength(1);
    relu('auteur').dead = true;
    checkBattleOver(banc.getState, banc.setState);
    draineCascade(banc.getState, 60, () => 1);
    expect([g().battle!.over, g().party[0].psychState ?? []]).toEqual(['victoire', []]);
  });

  it('aucune entité de scène ne prend l’id d’une étiquette de Sort', () => {
    const entite = { id: 'e', kind: 'heroStart', pos: { x: 0, y: 0 } };
    expect([entite, { ...entite, id: ETIQUETTE }].map((e) => sceneEntitySchema.safeParse(e).success)).toEqual([true, false]);
  });
});

describe('l’Indice d’une Peur portée monte, ne baisse jamais, et garde le cumul du Test étendu (LDB 21 l.25)', () => {
  it.each([
    ['plus haut', { indice: 2, calmeDR: 1 }, 4, [['peur', ETIQUETTE, 4, 1]], true],
    ['égal', { indice: 2, calmeDR: 1 }, 2, [['peur', ETIQUETTE, 2, 1]], true],
    ['plus bas', { indice: 3, calmeDR: 1 }, 2, [['peur', ETIQUETTE, 3, 1]], true],
    ['surmontée, au-dessus du cumul', { indice: 2, calmeDR: 3, surmontee: true }, 4, [['peur', ETIQUETTE, 4, 3]], true],
    ['surmontée, sous le cumul', { indice: 2, calmeDR: 3, surmontee: true }, 3, [['peur', ETIQUETTE, 2, 3]], false],
  ] as const)('%s', (_nom, portee, indice, attendue, due) => {
    combat('4e', { psychState: [{ type: 'peur', sourceId: ETIQUETTE, ...portee }] });
    poser(indice, SORT);
    expect(peurs()).toEqual(attendue);
    expect(dues()).toHaveLength(due ? 1 : 0);
  });
});

describe('qui l’éprouve (LDB 21 l.41, l.56)', () => {
  it.each(COEURS)('%s : hors d’un Sort, la source est l’auteur', (coeur) => {
    combat(coeur);
    poser(2, MANOEUVRE);
    expect(peurs()).toEqual([['peur', 'auteur', 2, 0]]);
    expect(dues()).toEqual([['peur', 'auteur', 'Auteur', 2, 0]]);
  });

  it.each([
    ['auteur absent', {}, MANOEUVRE, null], ['auteur absent, d’un Sort', {}, SORT, null], ['auteur hors du combat', {}, MANOEUVRE, 'parti'],
    ['l’auteur lui-même', {}, MANOEUVRE, 'cible'], ['cible immunisée', { psychImmune: true }, MANOEUVRE, 'auteur'], ['cible immunisée, d’un Sort', { psychImmune: true }, SORT, 'auteur'],
  ] as const)('%s : rien ne se pose', (_nom, cible, source, auteurId) => {
    combat('4e', cible);
    poser(2, source, auteurId);
    expect([peurs(), dues()]).toEqual([[], []]);
  });
});

describe('la pose est hostile, comme celle d’une Terreur (LDB 21 l.25-27)', () => {
  it.each([['peur', true], ['terreur', true], ['frenesie', false]] as const)('%s : %s', (type, hostile) => {
    expect(opIsHostileControl(opPsy.pose(type, { indice: 1 }), catalogue('4e'))).toBe(hostile);
  });
});
