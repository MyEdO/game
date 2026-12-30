/**
 * Qui touche un Souffle, du Trait comme du Sort, et ce qu'il vaut pour l'IA : toute créature autour de la cible sauf
 * l'attaquant, son camp compris ; au 4e, celles entre l'attaquant et la cible aussi.
 * LDB 47 l.505 ; LDB 51 l.17 ; LDB 85 l.318, l.329, l.331, l.443 ; CRB 070 l.77, l.443, l.453 ; CRB 115 l.41, l.48, l.50
 */
import { describe, expect, it } from 'vitest';
import { JEU_DE_TEST_5E, SANS_DEROUTE, catalogueDuBanc, catalogueDuJeu5e, ouvrirLeBanc, type Banc } from './banc.testkit';
import { draineCascade } from './cascade.testkit';
import { aiCreatureFreeAttacks, buildAiInput } from './combat/vueIA';
import { applyCast } from './combat/resolutionDuSort';
import { castOvercastAxes } from './combat/surincantation';
import { resolveManeuver, valeurDeLaZone } from './combatManeuvers';
import { faitsDuLieu } from './faitsDuLieu';
import { voileDuLieu } from './meteoDuLieu';
import { chooseEnemyAction } from './monde/ai';
import { spellTargetHarm } from './monde/valeurDUneManoeuvre';
import { poserLesSorts, sortDeTest } from './sortDeTest.testkit';
import { poserLeDataset } from '../data/datasetDeTest.testkit';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { poserLElan } from '../engine/elan';
import { drFixe } from '../engine/tests.testkit';
import type { Coeur } from '../engine/modeleDeProgression';
import type { Combatant } from '../engine/types';
import type { SpellData } from '../data';
import { PASSE } from './laissezPasser.testkit';
import { emptyScene } from './monde/sceneNeuve';

/** Le Souffle à la forme de sa donnée. LDB 85 l.318 ; CRB 115 l.41 */
const SOUFFLE = {
  id: 'souffle', type: 'maneuvers', label: 'Souffle', kind: 'souffle', activation: 'free', coutEnAvantage: 2, stat: 'capacite-de-tir', defense: 'esquive',
  ciblage: 'zone', range: { plus: 20 }, blast: { plus: 2 }, trajet: true, magic: true, source: { book: 'livre-de-base', page: 341 }, rendu: { id: 'souffle' },
  effects: [{ trigger: 'onHit', on: 'victime', flow: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'wounds', amount: { indiceOf: true }, ignoreTB: false, ignoreAP: false }] } } }],
  variants: [{ when: { coeur: '5e' }, trajet: null, coutEnAvantage: 0 }],
};
poserLeDataset('maneuvers', (livre) => [...livre.filter((m) => m.id !== SOUFFLE.id), SOUFFLE as never]);
const CHAMPS = {
  missile: true, range: { kind: 'distance', value: 20, unite: 'm' }, target: { kind: 'count', n: 1 }, effects: { kind: 'sequence', etapes: [] }, breathAttack: { indice: 6 },
} as Partial<SpellData>;
const SORT = sortDeTest('souffle-de-fixture', CHAMPS);
/** Un Souffle qui n'est pas un Projectile magique. CRB 070 l.443 */
const SANS_PROJECTILE = sortDeTest('souffle-sans-projectile', { ...CHAMPS, missile: false });
/** Des Dégâts en plus par tranche de DR. LDB 51 l.17 */
const PAR_DR = sortDeTest('souffle-par-dr', { ...CHAMPS, damageParDR: { every: 2, amount: 2, de: 'option' }, breathAttack: { indice: 6, sansOpposition: true } });
const SANS_PAR_DR = sortDeTest('souffle-sans-par-dr', { ...CHAMPS, breathAttack: { indice: 6, sansOpposition: true } });
/** Un Souffle hors de portée d'une Incantation nue. */
const ARDU = sortDeTest('souffle-ardu', { ...CHAMPS, cn: 14 });
poserLesSorts(SORT, SANS_PROJECTILE, PAR_DR, SANS_PAR_DR, ARDU);

const COEURS: readonly Coeur[] = ['4e', '5e'];
const pion = (id: string, camp: Combatant['camp'], x: number, over: Partial<Combatant> = {}): Combatant =>
  combattantDeTest({ id, label: id, camp, pos: { x, y: 5 }, fate: 0, wounds: blessuresDeBase(60), ...over });
function combat(coeur: Coeur, tous: Combatant[]): Banc {
  const banc = ouvrirLeBanc({ catalogue: coeur === '5e' ? catalogueDuJeu5e() : catalogueDuBanc(SANS_DEROUTE), ...(coeur === '5e' ? { jeu: JEU_DE_TEST_5E } : {}), desFixes: true });
  const order = tous.map((c) => c.id);
  banc.setState({
    mode: 'battle', scene: { ...emptyScene('scene-test', 40, 11), metresPerTile: 1 }, gameTime: 720, journal: [], pendingCascade: null, party: tous.filter((c) => c.camp === 'groupe'),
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
const valeur = (banc: Banc, cible: string) => valeurDeLaZone(banc.getState().scene, banc.getState().battle!, voileDuLieu(banc.getState(), relu(banc, 'bete')), banc.getState().possessions, relu(banc, 'bete'), souffleDe(banc), 14, relu(banc, cible), banc.getState().catalogue, faitsDuLieu(banc.getState));

describe.each(COEURS)('Souffle, cœur %s', (coeur) => {
  it('touche tout camp autour de la cible, l’attaquant excepté ; entre les deux au 4e seulement', () => {
    const banc = combat(coeur, [pion('bete', 'ennemis', 9), pion('entre', 'ennemis', 11), pion('cible', 'groupe', 15), pion('ami', 'ennemis', 16), pion('loin', 'groupe', 20)]);
    resolveManeuver(banc.getState, banc.setState, PASSE, relu(banc, 'bete'), sansTest(banc), 14, null, 0, relu(banc, 'cible'));
    draineCascade(banc.getState);
    expect(blesses(banc)).toEqual(coeur === '4e' ? ['entre', 'cible', 'ami'] : ['cible', 'ami']);
  });
  it('l’attaquant dans la zone de son Souffle est épargné', () => {
    const banc = combat(coeur, [pion('bete', 'ennemis', 14), pion('cible', 'groupe', 15)]);
    resolveManeuver(banc.getState, banc.setState, PASSE, relu(banc, 'bete'), sansTest(banc), 14, null, 0, relu(banc, 'cible'));
    draineCascade(banc.getState);
    expect(blesses(banc)).toEqual(['cible']);
  });
  it('sa valeur suit les adversaires touchés, moins les siens', () => {
    const banc = combat(coeur, [pion('bete', 'ennemis', 5), pion('seul', 'groupe', 9, { pos: { x: 9, y: 0 } }), pion('a', 'groupe', 15), pion('b', 'groupe', 16), pion('melee', 'groupe', 22, { pos: { x: 22, y: 10 } }), pion('ami', 'ennemis', 23, { pos: { x: 23, y: 10 } })]);
    expect(valeur(banc, 'seul')).toBeGreaterThan(0);
    expect(valeur(banc, 'a')).toBeCloseTo(2 * valeur(banc, 'seul')!);
    expect(valeur(banc, 'melee')).toBeLessThan(0);
  });
  it('l’IA souffle du Trait sur le groupe, pas sur la cible la plus proche', () => {
    const banc = combat(coeur, [pion('bete', 'ennemis', 5, { traits: [{ id: 'souffle', value: 30 }], characteristics: { 'capacite-de-tir': 99 } as never }), pion('seul', 'groupe', 8, { ...LENT, pos: { x: 8, y: 0 } }), pion('a', 'groupe', 15, LENT), pion('b', 'groupe', 16, LENT)]);
    poserLElan(relu(banc, 'bete'), 2);
    aiCreatureFreeAttacks(banc.getState, relu(banc, 'bete'));
    draineCascade(banc.getState);
    expect(blesses(banc)).not.toContain('seul');
    expect(blesses(banc).length).toBeGreaterThan(0);
  });
  it('l’IA ne souffle pas quand les siens en souffriraient plus', () => {
    const banc = combat(coeur, [pion('bete', 'ennemis', 5, { traits: [{ id: 'souffle', value: 30 }] }), pion('cible', 'groupe', 15), pion('ami', 'ennemis', 16)]);
    poserLElan(relu(banc, 'bete'), 2);
    aiCreatureFreeAttacks(banc.getState, relu(banc, 'bete'));
    draineCascade(banc.getState);
    expect(blesses(banc)).toEqual([]);
  });
  it('l’IA lance le Souffle d’un Sort sur le groupe, et s’en abstient sur les siens', () => {
    const mage = (): Combatant => pion('bete', 'ennemis', 5, { spells: [SORT.id] as never, weapons: [], skills: [{ id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: 40 }] as never });
    const groupe = combat(coeur, [mage(), pion('seul', 'groupe', 12, { pos: { x: 12, y: 0 } }), pion('a', 'groupe', 15), pion('b', 'groupe', 16)]);
    expect(chooseEnemyAction(buildAiInput(relu(groupe, 'bete'), groupe.getState))).toMatchObject({ kind: 'incantation', spell: SORT.id, targetId: expect.stringMatching(/^[ab]$/) });
    const siens = combat(coeur, [mage(), pion('cible', 'groupe', 15), pion('ami', 'ennemis', 16)]);
    expect(chooseEnemyAction(buildAiInput(relu(siens, 'bete'), siens.getState))).not.toMatchObject({ kind: 'incantation' });
  });
  it('le rayon est le Bonus de Force de l’attaquant, ou de la cible quand la manœuvre le dit : LDB 85 l.318 ; CRB 115 l.41', () => {
    const touches = (rayonDeLaCible: true | undefined): string[] => {
      const fort = { characteristics: { force: 40 } as never }, faible = { characteristics: { force: 10 } as never };
      const banc = combat(coeur, [pion('bete', 'ennemis', 2, faible), pion('cible', 'groupe', 12, fort), pion('pres', 'groupe', 13, faible), pion('loin', 'groupe', 16, faible)]);
      resolveManeuver(banc.getState, banc.setState, PASSE, relu(banc, 'bete'), { ...sansTest(banc), blast: { bonusOf: 'force' }, rayonDeLaCible }, 14, null, 0, relu(banc, 'cible'));
      draineCascade(banc.getState);
      return blesses(banc);
    };
    expect(touches(undefined)).toEqual(['cible', 'pres']);
    expect(touches(true)).toEqual(['cible', 'pres', 'loin']);
  });
  it('la fumée couvre le trajet au 4e seulement : LDB 85 l.329 ; CRB 115 l.48', () => {
    const banc = combat(coeur, [pion('bete', 'ennemis', 5), pion('cible', 'groupe', 15)]);
    resolveManeuver(banc.getState, banc.setState, PASSE, relu(banc, 'bete'), { ...sansTest(banc), effects: [], fumee: { id: 'fumee' }, roundsDeFumee: 2 }, 0, null, 0, relu(banc, 'cible'));
    const cases = banc.getState().battle!.zones![0].tiles;
    expect([cases.some((c) => c.x === 14 && c.y === 5), cases.some((c) => c.x === 9 && c.y === 5)]).toEqual([true, coeur === '4e']);
  });
  it('la fumée et sa Suffocation valent pour l’IA, en perte sur les siens', () => {
    const banc = combat(coeur, [pion('bete', 'ennemis', 5), pion('cible', 'groupe', 15), pion('melee', 'groupe', 22, { pos: { x: 22, y: 10 } }), pion('ami', 'ennemis', 23, { pos: { x: 23, y: 10 } })]);
    const v = (cible: string, over: object) => valeurDeLaZone(banc.getState().scene, banc.getState().battle!, voileDuLieu(banc.getState(), relu(banc, 'bete')), banc.getState().possessions, relu(banc, 'bete'), { ...sansTest(banc), effects: [], ...over }, 0, relu(banc, cible), banc.getState().catalogue, faitsDuLieu(banc.getState))!;
    const fumee = { fumee: { id: 'fumee' }, roundsDeFumee: 2 };
    expect(v('cible', {})).toBe(0);
    expect(v('cible', fumee)).toBeGreaterThan(0);
    expect(v('cible', { ...fumee, roundsDeFumee: 0 })).toBe(0);
    expect(v('cible', { ...fumee, suffocation: true })).toBeGreaterThan(v('cible', fumee));
    expect(v('melee', fumee)).toBeLessThan(0);
  });
  /** Les Blessures de la cible du Sort `id`, `drDOption` DR de son Incantation versés à son option. */
  const soufflees = (id: string, drDOption: number): number => {
    const banc = combat(coeur, [pion('bete', 'ennemis', 5, { characteristics: { 'force-mentale': 40, 'capacite-de-tir': 99 } as never }), pion('cible', 'groupe', 15, { ...LENT, characteristics: { agilite: 1, endurance: 1 } as never })]);
    const cat = banc.getState().catalogue;
    applyCast(banc.getState, banc.setState, PASSE, relu(banc, 'bete'), [relu(banc, 'cible')], entreeDe('spells', id, cat)!, { cast: true, roll: 42, target: 80, sl: drFixe(drDOption), isCritical: false, isFumble: false, niRequired: 0 }, false, undefined, { drDOption });
    draineCascade(banc.getState);
    const { max, current } = relu(banc, 'cible').wounds;
    return max - current;
  };
  it('un Souffle qui n’est pas un Projectile magique n’inflige que ses Dégâts, sans axe Dégâts : CRB 070 l.77, l.443', () => {
    const cat = combat(coeur, [pion('bete', 'ennemis', 5)]).getState().catalogue;
    const axes = (id: string) => castOvercastAxes({}, entreeDe('spells', id, cat)!, cat).includes('damage');
    expect([axes(SANS_PROJECTILE.id), axes(SORT.id)]).toEqual([false, coeur === '5e']);
    expect(soufflees(SANS_PROJECTILE.id, 0)).toBeGreaterThan(0);
    expect(soufflees(SORT.id, 0) - soufflees(SANS_PROJECTILE.id, 0)).toBe(4);
  });
  it('les Dégâts de son option s’ajoutent : LDB 51 l.17', () => {
    const gain = (dr: number) => soufflees(PAR_DR.id, dr) - soufflees(SANS_PAR_DR.id, dr);
    expect([gain(0), gain(1), gain(2), gain(5)]).toEqual([0, 0, 2, 4]);
  });
  it('l’IA ne focalise pas un Sort qui ne vaut rien, et focalise celui qui vaut', () => {
    const mage = (): Combatant => pion('bete', 'ennemis', 5, { spells: [ARDU.id] as never, weapons: [], talents: [{ talentId: 'magie-des-arcanes', spec: 'feu', times: 1 }] as never, skills: [{ id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: 10 }, { id: 'focalisation', spec: 'feu', characteristic: 'force-mentale', advances: 60 }] as never });
    const choix = (...autres: Combatant[]) => { const banc = combat(coeur, [mage(), ...autres]); return chooseEnemyAction(buildAiInput(relu(banc, 'bete'), banc.getState)).kind; };
    expect(choix(pion('a', 'groupe', 15), pion('b', 'groupe', 16))).toBe('focalisation');
    expect(choix(pion('cible', 'groupe', 15), pion('ami', 'ennemis', 16))).not.toBe('focalisation');
  });
  it('le Sort Souffle ne vaut que son Souffle : son Incantation ne touche personne', () => {
    const banc = combat(coeur, [pion('bete', 'ennemis', 5, { characteristics: { 'force-mentale': 90 } as never }), pion('cible', 'groupe', 15, { characteristics: { endurance: 1 } as never })]);
    const cat = banc.getState().catalogue;
    expect(spellTargetHarm(relu(banc, 'bete'), relu(banc, 'cible'), entreeDe('spells', SORT.id, cat)!, cat)).toBe(0);
  });
});
