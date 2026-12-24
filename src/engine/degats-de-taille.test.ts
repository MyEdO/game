/**
 * Les Dégâts de Taille du coup résolu, aux deux cœurs, sous le barème de fixture (`TAILLES_DU_COUP`). LDB 85 l.253, l.358-362 ;
 * CRB 115 l.218-226, l.308
 */
import { describe, it, expect } from 'vitest';
import {
  finishMelee,
  rederivePassiveAttack,
  resolveBackstabAttack,
  resolveMeleePassive,
  toucheDuTestDeDefense,
  type AttackOptions,
  type RollBreakdown,
} from './combat';
import { makeRNG, d100 } from './dice';
import { drFixe, verdictFixe } from './tests.testkit';
import { combattantDeTest } from './combattantDeTest.testkit';
import { sousLesTaillesDuCoup } from './tailles.testkit';
import { bonusDeForce } from './characteristics';
import { catalogueDuBanc } from '../noyau/banc.testkit';
import type { Combatant, Weapon } from './types';
import type { SizeCategory } from './size';

const LDB = sousLesTaillesDuCoup(catalogueDuBanc());
const CRB = sousLesTaillesDuCoup(catalogueDuBanc(), '5e');
type Coeur = typeof LDB;

const LAME: Weapon = { label: 'Lame de test', type: 'melee', damage: { plusBF: true, flat: 4 }, qualities: [], sizeless: true };
const ARC: Weapon = { label: 'Arc de test', type: 'distance', damage: { plusBF: false, flat: 8 }, range: 60, qualities: [], sizeless: true };
const TAILLES = ['petite', 'moyenne', 'grande', 'enorme', 'monstrueuse'] as const satisfies readonly SizeCategory[];
const BF = 4;
const frappeur = (size: SizeCategory, over: Partial<Combatant> = {}) => combattantDeTest({ id: 'a', size, characteristics: { force: 40, 'capacite-de-combat': 50 }, ...over } as never);
const cible = (over: Partial<Combatant> = {}) => combattantDeTest({ id: 'c', size: 'moyenne', ...over } as never);
/** Le dé des unités est 0 : ni Dévastatrice ni Percutante n'ajoutent rien. */
const jet = (success = true) => ({ roll: success ? 30 : 90, target: 50, success: verdictFixe(success), sl: drFixe(success ? 2 : -4), isDouble: false });
const tirage = (cat: Coeur) => ({ catalogue: cat, rng: makeRNG(6741) });
const coup = (cat: Coeur, a: Combatant, dmgProxy?: AttackOptions['dmgProxy'], c = cible(), arme = LAME) => resolveMeleePassive(a, c, arme, jet(), tirage(cat), 'corps', [], dmgProxy);
const parTaille = (degats: (t: SizeCategory) => number | undefined) => TAILLES.map((t) => degats(t)! - degats('moyenne')!);

describe('5e : le Bonus de Force de la Taille (CRB 115 l.218-226)', () => {
  it('s’ajoute au coup normal, selon la Taille du frappeur, sans Atout ni Frappe mortelle', () => {
    expect(bonusDeForce(frappeur('grande'), CRB)).toBe(BF);
    expect(parTaille((t) => coup(CRB, frappeur(t)).damage)).toEqual([0, 0, BF, BF, 2 * BF]);
    expect(TAILLES.map((t) => !!coup(CRB, frappeur(t)).cleave)).toEqual(TAILLES.map(() => false));
  });

  it('ne s’ajoute ni à l’attaque gratuite ou supplémentaire, ni au tir', () => {
    expect(parTaille((t) => coup(CRB, frappeur(t), { gratuite: true }).damage)).toEqual([0, 0, 0, 0, 0]);
    // Hors DR : la Taille du tireur retire des DR au tir.
    const tir = (t: SizeCategory) => rederivePassiveAttack(frappeur(t), cible(), ARC, { ...jet(), roll: 10, sl: drFixe(4) }, 'distance', { ...tirage(CRB), deFace: false }, 'corps');
    expect(parTaille((t) => tir(t).damage! - tir(t).netSL)).toEqual([0, 0, 0, 0, 0]);
  });

  it('ni à la frappe du Test de défense (riposte)', () => {
    const bd = { roll: 30, target: 50, success: verdictFixe(true), sl: drFixe(2) } as RollBreakdown;
    const riposte = (t: SizeCategory) => toucheDuTestDeDefense(frappeur(t), cible(), LAME, bd, 2, tirage(CRB));
    expect(parTaille((t) => riposte(t).damage)).toEqual([0, 0, 0, 0, 0]);
  });

  it('ni au coup dans le dos d’un fuyard, que sa re-dérivation garde gratuit', () => {
    const dos = resolveBackstabAttack(frappeur('monstrueuse'), cible(), d100(makeRNG(3)), CRB);
    expect(dos.dmgProxy).toEqual({ gratuite: true });
    const rejoue = (t: SizeCategory) => rederivePassiveAttack(frappeur(t), cible(), LAME, jet(), 'melee', tirage(CRB), 'corps', false, undefined, dos.dmgProxy).damage;
    expect(parTaille(rejoue)).toEqual([0, 0, 0, 0, 0]);
  });

  it('ni au coup d’une Nuée, ni au coup porté contre elle (CRB 115 l.308)', () => {
    expect(parTaille((t) => coup(CRB, frappeur(t, { swarm: true })).damage)).toEqual([0, 0, 0, 0, 0]);
    expect(parTaille((t) => coup(CRB, frappeur(t), undefined, cible({ swarm: true })).damage)).toEqual([0, 0, 0, 0, 0]);
  });
});

describe('un coup manqué garde ce qui change ses Dégâts, pour la re-dérivation qui le fait toucher', () => {
  it('sans opposition, à l’opposition perdue et à l’égalité', () => {
    const gratuite = { gratuite: true } as const;
    const passif = resolveMeleePassive(frappeur('grande'), cible(), LAME, jet(false), tirage(CRB), 'corps', [], gratuite);
    const oppose = (atk: ReturnType<typeof jet>, def: ReturnType<typeof jet>) =>
      finishMelee(frappeur('grande'), cible(), LAME, atk, def, 'esquive', tirage(CRB), 'corps', [], undefined, gratuite, undefined, false, undefined, undefined, undefined, CRB);
    const perdu = oppose(jet(false), jet());
    const egal = oppose(jet(), jet());
    expect([passif, perdu].map((r) => [r.hit, r.dmgProxy])).toEqual([[false, gratuite], [false, gratuite]]);
    expect(egal.dmgProxy).toEqual(gratuite);
  });
});

describe('4e : l’écart de Taille (LDB 85 l.253, l.360-362)', () => {
  it('multiplie les Dégâts et active la Frappe mortelle, coup normal ou gratuit', () => {
    for (const proxy of [undefined, { gratuite: true } as const]) {
      const base = coup(LDB, frappeur('moyenne'), proxy).damage!;
      expect(TAILLES.map((t) => coup(LDB, frappeur(t), proxy).damage)).toEqual([base, base, base, 2 * base, 3 * base]);
      expect(TAILLES.map((t) => !!coup(LDB, frappeur(t), proxy).cleave)).toEqual([false, false, true, true, true]);
    }
  });

  it('une Nuée ignore la Taille et active toujours la Frappe mortelle', () => {
    const nuee = coup(LDB, frappeur('monstrueuse', { swarm: true }));
    expect([nuee.damage, nuee.cleave]).toEqual([coup(LDB, frappeur('moyenne')).damage, true]);
  });
});
