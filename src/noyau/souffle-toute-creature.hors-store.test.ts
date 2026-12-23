/**
 * Qui touche un Souffle, du Trait comme du Sort, et ce qu'il vaut pour l'IA : toute créature autour de la cible sauf
 * l'attaquant, son camp compris ; au 4e, celles entre l'attaquant et la cible aussi.
 * LDB 47 l.509 ; LDB 85 l.318, l.331 ; CRB 070 l.443 ; CRB 115 l.41, l.50
 */
import { describe, expect, it } from 'vitest';
import { JEU_DE_TEST_5E, SANS_DEROUTE, catalogueDuBanc, catalogueDuJeu5e, ouvrirLeBanc, type Banc } from './banc.testkit';
import { draineCascade } from './cascade.testkit';
import { aiCreatureFreeAttacks, buildAiInput } from './combatFlow';
import { resolveManeuver, valeurDeLaManoeuvre } from './combatManeuvers';
import { chooseEnemyAction } from './monde/ai';
import { spellTargetHarm } from './monde/aiSpellValue';
import { emptyScene } from './monde/scene';
import { poserLesSorts, sortDeTest } from './sortDeTest.testkit';
import { poserLeDataset } from '../data/datasetDeTest.testkit';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { poserLElan } from '../engine/elan';
import type { Coeur } from '../engine/modeleDeProgression';
import type { Combatant } from '../engine/types';
import type { SpellData } from '../data';

/** Le Souffle à la forme de sa donnée. LDB 85 l.318 ; CRB 115 l.41 */
const SOUFFLE = {
  id: 'souffle', type: 'maneuvers', label: 'Souffle', kind: 'souffle', activation: 'free', coutEnAvantage: 2, stat: 'capacite-de-tir', defense: 'esquive',
  ciblage: 'zone', range: { plus: 20 }, blast: { plus: 2 }, touteCreature: true, trajet: true, magic: true, source: { book: 'livre-de-base', page: 341 }, rendu: { id: 'souffle' },
  effects: [{ trigger: 'onHit', on: 'victime', flow: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'wounds', amount: { indiceOf: true }, ignoreTB: false, ignoreAP: false }] } } }],
  variants: [{ when: { coeur: '5e' }, trajet: null, coutEnAvantage: 0 }],
};
poserLeDataset('maneuvers', (livre) => [...livre.filter((m) => m.id !== SOUFFLE.id), SOUFFLE as never]);
const SORT = sortDeTest('souffle-de-fixture', {
  missile: true, range: { kind: 'distance', value: 20, unit: 'm' }, target: { kind: 'count', n: 1 }, effects: { kind: 'sequence', etapes: [] }, breathAttack: { indice: 6 },
} as Partial<SpellData>);
poserLesSorts(SORT);

const COEURS: readonly Coeur[] = ['4e', '5e'];
const pion = (id: string, kind: Combatant['kind'], x: number, over: Partial<Combatant> = {}): Combatant =>
  combattantDeTest({ id, label: id, kind, pos: { x, y: 5 }, fate: 0, wounds: blessuresDeBase(60), ...over });
function combat(coeur: Coeur, tous: Combatant[]): Banc {
  const banc = ouvrirLeBanc({ catalogue: coeur === '5e' ? catalogueDuJeu5e() : catalogueDuBanc(SANS_DEROUTE), ...(coeur === '5e' ? { jeu: JEU_DE_TEST_5E } : {}), desFixes: true });
  const order = tous.map((c) => c.id);
  banc.setState({
    mode: 'battle', scene: { ...emptyScene('scene-test', 40, 11), metresPerTile: 1 }, gameTime: 720, journal: [], pendingCascade: null, party: tous.filter((c) => c.kind === 'heros'),
    battle: { combatants: tous, order, baseOrder: order, turn: 0, round: 1, action: null, selectedSpellId: null, reachable: new Map(), movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null } as never,
  });
  return banc;
}
const relu = (banc: Banc, id: string): Combatant => banc.getState().battle!.combatants.find((c) => c.id === id)!;
const blesses = (banc: Banc): string[] => banc.getState().battle!.combatants.filter((c) => c.wounds.current < c.wounds.max).map((c) => c.id);
const souffleDe = (banc: Banc) => entreeDe('maneuvers', 'souffle', banc.getState().catalogue)!;
/** Le Souffle sans son Test opposé : chacun de ceux qu'il atteint est touché. */
const sansTest = (banc: Banc) => ({ ...souffleDe(banc), defense: undefined });
const LENT = { characteristics: { agilite: 1 }, skills: [] } as unknown as Partial<Combatant>;
const valeur = (banc: Banc, cible: string) => valeurDeLaManoeuvre(banc.getState().scene, banc.getState().battle!, relu(banc, 'bete'), souffleDe(banc), 14, relu(banc, cible), banc.getState().catalogue);

describe.each(COEURS)('Souffle, cœur %s', (coeur) => {
  it('touche tout camp autour de la cible, l’attaquant excepté ; entre les deux au 4e seulement', () => {
    const banc = combat(coeur, [pion('bete', 'ennemi', 9), pion('entre', 'ennemi', 11), pion('cible', 'heros', 15), pion('ami', 'ennemi', 16), pion('loin', 'heros', 20)]);
    resolveManeuver(banc.getState, banc.setState, relu(banc, 'bete'), sansTest(banc), 14, null, 0, relu(banc, 'cible'));
    draineCascade(banc.getState);
    expect(blesses(banc)).toEqual(coeur === '4e' ? ['entre', 'cible', 'ami'] : ['cible', 'ami']);
  });
  it('l’attaquant dans la zone de son Souffle est épargné', () => {
    const banc = combat(coeur, [pion('bete', 'ennemi', 14), pion('cible', 'heros', 15)]);
    resolveManeuver(banc.getState, banc.setState, relu(banc, 'bete'), sansTest(banc), 14, null, 0, relu(banc, 'cible'));
    draineCascade(banc.getState);
    expect(blesses(banc)).toEqual(['cible']);
  });
  it('sa valeur suit les adversaires touchés, moins les siens', () => {
    const banc = combat(coeur, [pion('bete', 'ennemi', 5), pion('seul', 'heros', 9, { pos: { x: 9, y: 0 } }), pion('a', 'heros', 15), pion('b', 'heros', 16), pion('melee', 'heros', 22, { pos: { x: 22, y: 10 } }), pion('ami', 'ennemi', 23, { pos: { x: 23, y: 10 } })]);
    expect(valeur(banc, 'seul')).toBeGreaterThan(0);
    expect(valeur(banc, 'a')).toBeCloseTo(2 * valeur(banc, 'seul')!);
    expect(valeur(banc, 'melee')).toBeLessThan(0);
  });
  it('l’IA souffle du Trait sur le groupe, pas sur la cible la plus proche', () => {
    const banc = combat(coeur, [pion('bete', 'ennemi', 5, { traits: [{ id: 'souffle', value: 30 }], characteristics: { 'capacite-de-tir': 99 } as never }), pion('seul', 'heros', 8, { ...LENT, pos: { x: 8, y: 0 } }), pion('a', 'heros', 15, LENT), pion('b', 'heros', 16, LENT)]);
    poserLElan(relu(banc, 'bete'), 2);
    aiCreatureFreeAttacks(banc.getState, relu(banc, 'bete'));
    draineCascade(banc.getState);
    expect(blesses(banc)).not.toContain('seul');
    expect(blesses(banc).length).toBeGreaterThan(0);
  });
  it('l’IA ne souffle pas quand les siens en souffriraient plus', () => {
    const banc = combat(coeur, [pion('bete', 'ennemi', 5, { traits: [{ id: 'souffle', value: 30 }] }), pion('cible', 'heros', 15), pion('ami', 'ennemi', 16)]);
    poserLElan(relu(banc, 'bete'), 2);
    aiCreatureFreeAttacks(banc.getState, relu(banc, 'bete'));
    draineCascade(banc.getState);
    expect(blesses(banc)).toEqual([]);
  });
  it('l’IA lance le Souffle d’un Sort sur le groupe, et s’en abstient sur les siens', () => {
    const mage = (): Combatant => pion('bete', 'ennemi', 5, { spells: [SORT.id] as never, weapons: [], skills: [{ id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: 40 }] as never });
    const groupe = combat(coeur, [mage(), pion('seul', 'heros', 12, { pos: { x: 12, y: 0 } }), pion('a', 'heros', 15), pion('b', 'heros', 16)]);
    expect(chooseEnemyAction(buildAiInput(relu(groupe, 'bete'), groupe.getState))).toMatchObject({ kind: 'incantation', spell: SORT.id, targetId: expect.stringMatching(/^[ab]$/) });
    const siens = combat(coeur, [mage(), pion('cible', 'heros', 15), pion('ami', 'ennemi', 16)]);
    expect(chooseEnemyAction(buildAiInput(relu(siens, 'bete'), siens.getState))).not.toMatchObject({ kind: 'incantation' });
  });
  it('le Sort Souffle ne vaut que son Souffle : son Incantation ne touche personne', () => {
    const banc = combat(coeur, [pion('bete', 'ennemi', 5, { characteristics: { 'force-mentale': 90 } as never }), pion('cible', 'heros', 15, { characteristics: { endurance: 1 } as never })]);
    const cat = banc.getState().catalogue;
    expect(spellTargetHarm(relu(banc, 'bete'), relu(banc, 'cible'), entreeDe('spells', SORT.id, cat)!, cat)).toBe(0);
  });
});
