/**
 * Le Trait Souffle tel que le profil le porte, aux deux cœurs : ses Dégâts, le DR du Test opposé, sa CT, son souffleur, sa
 * fumée et l'enjeu de sa défense. LDB 13 l.151-153 ; LDB 85 l.316-331 ; CRB 036 l.38-40 ; CRB 115 l.41-50 ; #6290 ; #6312
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { catalogueDuBanc, ouvrirLeBanc, SANS_DEROUTE, type Banc } from './banc.testkit';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { etapeDeManoeuvre, resolveManeuver } from './combatManeuvers';
import { draineCascade } from './cascade.testkit';
import { PASSE } from './laissezPasser.testkit';
import { franchirLeRound } from './ouvertureDuTour.testkit';
import { poserBattleRng, seedBattleRng } from './battleRng';
import { deDeLaPartie, desEnSuite } from '../engine/dice.testkit';
import { creatureAttacks } from '../engine/creatureAttacks';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { drFixe, verdictFixe } from '../engine/tests.testkit';
import { manqueDAir } from '../engine/suffocation';
import { setCadence } from '../engine/cadence';
import type { TestResult } from '../engine/tests';
import type { Combatant } from '../engine/types';
import type { TraitInstance } from '../engine/statEntry';
import { emptyScene } from './monde/sceneNeuve';

const source = { book: 'livre-de-base', page: 257 };
const rendu = { id: 'souffle' };
const au5e = { when: { coeur: '5e' } } as const;
const SOUFFLE = {
  id: 'souffle-de-test', type: 'maneuvers', label: 'Souffle', kind: 'souffle', activation: 'free', coutEnAvantage: 2, stat: 'capacite-de-tir', defense: 'esquive',
  ciblage: 'zone', range: { bonusOf: 'endurance', plus: 20 }, blast: { bonusOf: 'force' }, magic: true, source, rendu,
  stake: 'Raté : {consequence}.{fumee}', stakeForm: 'descripteur',
  effects: [{ trigger: 'onHit', on: 'victime', flow: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [
    { op: 'wounds', amount: { indiceOf: true }, ignoreTB: false, ignoreAP: false, min: 1, parDR: { every: 1, amount: 1 } },
  ] } } }],
  variants: [{ ...au5e, statParDefaut: 30 }],
};
const TYPES = [
  { id: 'feu-de-test', type: 'breath-types', label: 'Feu', source, etat: 'en-flammes', typeDeDegats: { id: 'feu' }, rendu, variants: [{ ...au5e, damage: { sum: [{ bonusOf: 'force' }, 3] } }] },
  { id: 'poison-de-test', type: 'breath-types', label: 'Poison', source, bypass: 'all', etat: 'empoisonne', rendu, variants: [{ ...au5e, damage: { sum: [{ bonusOf: 'endurance' }, 2] } }] },
  { id: 'fumee-de-test', type: 'breath-types', label: 'Fumée', source, fumee: true, suffocation: true, rendu },
];
const SOUFFLEUR = { id: 'souffleur-de-test', type: 'traits', label: 'Souffle', source, indice: { label: 'Indice' }, specsSource: 'breathTypes', grantsManeuvers: [{ id: 'souffle-de-test' }], attaque: true };
const livre = livreDe(catalogueDuBanc(SANS_DEROUTE));
type Coeur = '4e' | '5e';
const catalogueAu = (coeur: Coeur) => catalogueDeTest({
  ...livre, coeur,
  'maneuvers.json': [...(livre['maneuvers.json'] ?? []), SOUFFLE] as never,
  'breath-types.json': [...(livre['breath-types.json'] ?? []), ...TYPES] as never,
  'traits.json': [...(livre['traits.json'] ?? []), SOUFFLEUR] as never,
});
const CATALOGUES = { '4e': catalogueAu('4e'), '5e': catalogueAu('5e') };

let banc: Banc;
const get = () => banc.getState();
const relu = (id: string): Combatant => get().battle!.combatants.find((c) => c.id === id)!;
const perdues = (id: string) => 90 - relu(id).wounds.current;
const trait = (arg: string, value?: number): TraitInstance => ({ id: 'souffleur-de-test', arg, ...(value !== undefined ? { value } : {}) }) as TraitInstance;

/** Une créature sans CT, F 50, E 60, en (3, 3). */
const bete = (pose: TraitInstance, camp: Combatant['camp'] = 'ennemis'): Combatant => combattantDeTest({
  id: 'bete', camp, label: 'Bête', pos: { x: 3, y: 3 }, wounds: blessuresDeBase(90), traits: [pose],
  characteristics: { endurance: 60, force: 50, 'capacite-de-tir': 0 },
});
/** Une victime : BE 3, F 40 (Souffle de quatre cases), Ag 40. */
const victime = (id: string, camp: Combatant['camp'], x: number, over: Partial<Combatant> = {}): Combatant => combattantDeTest({
  id, camp, label: id, pos: { x, y: 3 }, wounds: blessuresDeBase(90), characteristics: { endurance: 30, force: 40, agilite: 40 }, ...over,
});
/** Le jet de l'attaquant : 6 DR. */
const JET: TestResult = { roll: 10, target: 70, success: verdictFixe(true), sl: drFixe(6), isDouble: false };

/** `souffleur` souffle sur `ancre` au milieu de tous, les dés suivants tombant sur `des`. */
function souffler(coeur: Coeur, souffleur: Combatant, victimes: Combatant[], des: number[]): void {
  banc = ouvrirLeBanc({ catalogue: CATALOGUES[coeur] });
  const tous = [souffleur, ...victimes];
  const order = tous.map((c) => c.id);
  banc.setState({
    mode: 'battle', scene: emptyScene('souffle', 14, 8), party: tous.filter((c) => c.camp === 'groupe'), pendingLogQueue: [],
    battle: { combatants: tous, order, baseOrder: order, turn: 0, round: 1, log: [], over: null, movementUsed: 0, movedPreAction: false, acted: true, reachable: new Map(), action: null, selectedSpellId: null } as never,
  });
  poserBattleRng(deDeLaPartie(desEnSuite(des, { ensuite: 50 })));
  const [a] = creatureAttacks(relu('bete').traits!, CATALOGUES[coeur]);
  resolveManeuver(get, banc.setState, PASSE, relu('bete'), a.def, a.indice, JET, 0, relu(victimes[0].id));
}

afterEach(() => seedBattleRng(1));

describe.each(['4e', '5e'] as const)('Trait Souffle au cœur %s', (coeur) => {
  describe('d’un héros sur des ennemis', () => {
    beforeEach(() => setCadence('rapide'));

    it.each([
      ['sans Indice', trait('poison-de-test'), { '4e': 0, '5e': 6 + 2 }],
      ['à Indice', trait('poison-de-test', 12), { '4e': 12, '5e': 12 }],
    ] as const)('%s : ses Dégâts, plus le DR du Test opposé à chacune (#6290)', (_nom, pose, degats) => {
      // Esquive 40 : le 65 rate à −2, le 45 à 0.
      souffler(coeur, bete(pose, 'groupe'), [victime('a', 'ennemis', 8), victime('b', 'ennemis', 9)], [65, 45]);
      expect([perdues('a'), perdues('b')]).toEqual([degats[coeur] + 8 - 3, degats[coeur] + 6 - 3]);
    });

    it('le Type donne ses Dégâts au souffleur, jamais à la victime', () => {
      souffler(coeur, bete(trait('feu-de-test'), 'groupe'), [victime('a', 'ennemis', 8, { characteristics: { ...victime('x', 'ennemis', 0).characteristics, force: 90 } })], [45]);
      expect(perdues('a')).toBe({ '4e': 0, '5e': 5 + 3 }[coeur] + 6 - 3);
    });

    it('le souffleur pris dans son Souffle n’en subit rien', () => {
      souffler(coeur, bete(trait('poison-de-test', 12), 'groupe'), [victime('a', 'ennemis', 5)], [45]);
      expect(perdues('a')).toBeGreaterThan(0);
      expect(perdues('bete')).toBe(0);
      expect(relu('bete').conditions).toEqual([]);
    });
  });

  it('une créature sans CT teste sa valeur par défaut, si le livre en donne une', () => {
    const c = bete(trait('feu-de-test'));
    const baseDe = (attaquant: Combatant) => {
      souffler(coeur, attaquant, [victime('h', 'groupe', 8)], []);
      return etapeDeManoeuvre(get, relu('bete'), { attaque: 'souffle-de-test', cible: 'h', avantage: 0, passe: PASSE }, 'essai')!.base;
    };
    expect(baseDe(c)).toBe({ '4e': 0, '5e': 30 }[coeur]);
    const tireur = { ...c, characteristics: { ...c.characteristics, 'capacite-de-tir': 45 } };
    expect(baseDe(tireur), 'la CT du profil prime').toBe(45);
  });

  it('la Fumée dure le Bonus d’Endurance de la créature et étouffe qui s’y trouve, elle exceptée', () => {
    setCadence('rapide');
    souffler(coeur, bete(trait('fumee-de-test'), 'groupe'), [victime('a', 'ennemis', 5)], [45]);
    const [fumee] = get().battle!.zones!;
    expect(fumee).toMatchObject({ duration: { scale: 'rounds', left: 6 }, blocksLoS: true });
    const cases = new Set(fumee.tiles.map((p) => `${p.x},${p.y}`));
    expect([cases.has('4,3'), cases.has('5,3')], 'témoin : les deux cases sont dans la fumée').toEqual([true, true]);
    relu('bete').pos = { x: 4, y: 3 };
    franchirLeRound(banc, ['bete', 'a']);
    draineCascade(get);
    const etouffe = (id: string) => manqueDAir(relu(id), CATALOGUES[coeur]);
    expect([etouffe('bete'), etouffe('a')]).toEqual([false, true]);
  });

  describe('l’enjeu que lit le héros visé (#6312)', () => {
    beforeEach(() => setCadence('manuel'));
    const enjeu = () => {
      const { stake } = get().pendingCascade!.participants[0];
      return 'values' in stake! ? stake.values! : undefined;
    };

    it('dit les Dégâts que la touche lui porte, son État, et suit la donnée du Type', () => {
      souffler(coeur, bete(trait('poison-de-test')), [victime('h', 'groupe', 8)], []);
      const { consequence, fumee } = enjeu()!;
      expect(consequence).toContain(`${{ '4e': 0, '5e': 8 }[coeur]}`);
      expect(consequence).toContain('Empoisonné');
      expect(consequence).toContain('ignorant les PA');
      expect(fumee).toBe('');
    });

    it('tait ce dont le héros est immunisé', () => {
      souffler(coeur, bete(trait('feu-de-test')), [victime('h', 'groupe', 8)], []);
      expect(enjeu()!.consequence).toContain('En flammes');
      souffler(coeur, bete(trait('feu-de-test')), [victime('h', 'groupe', 8, { traits: [{ id: 'immunite', arg: 'feu' }] as never })], []);
      expect(enjeu()!.consequence).not.toContain('En flammes');
    });

    it('dit la durée de la fumée et la suffocation', () => {
      souffler(coeur, bete(trait('fumee-de-test')), [victime('h', 'groupe', 8)], []);
      expect(enjeu()!.fumee).toMatch(/6 Rounds.*suffo/i);
    });
  });
});
