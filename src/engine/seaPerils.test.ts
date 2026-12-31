import { describe, it, expect } from 'vitest';
import { catalogueDeTest, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { findSeaHazard, findWhirlpool, strandingPenalty, chancesDeReperage } from './seaPerils';

const DANGER = 'danger-de-test';
const DEBRIS = 'debris-de-test';
const TOURBILLON = 'tourbillon-de-test';
const source = { book: 'mer-des-griffes', page: 1 } as const;
const danger = { id: DANGER, label: 'Obstacle de test', ic: 5, strandChancePct: 20, desc: 'Témoin', source };
const tourbillon = {
  id: TOURBILLON, label: 'Remous de test', m: 3, zoneRadiusM: 12, zoneSpiralM: 21, manDR: 0, ic: 4,
  evasion: { difficulty: 'accessible', drCible: 6 }, source,
} as const;
const documentA = {
  id: 'sea-perils',
  type: 'sea-perils',
  label: 'Périls du témoin A',
  maison: 'Témoin du catalogue A',
  echouer: { desc: 'Témoin', source },
  hazards: [
    danger,
    {
      id: DEBRIS, label: 'Débris de test', ic: 2, desc: 'Témoin', source, entangleChancePct: 20,
      entanglePenalties: [
        { maxSize: 'petite', manDR: -2, mMod: -1 },
        { minSize: 'moyenne', maxSize: 'grande', manDR: -1, mMod: 0 },
      ],
    },
  ],
  detroits: [],
  tourbillons: [tourbillon],
  tourbillonSwim: { test: { skill: { id: 'natation' }, difficulty: 'complexe' }, source },
  gestionDesPerils: [
    { distanceM: 50, spot: 'difficile', avoid: 'complexe', source },
    { distanceM: 100, spot: 'tresDifficile', avoid: 'facile', source },
    { distanceM: 10, spot: 'accessible', avoid: 'difficile', source },
  ],
} satisfies NonNullable<LivreDeTest['sea-perils.json']>;

const catA = catalogueDeTest({ 'sea-perils.json': documentA });
const catB = catalogueDeTest({
  'sea-perils.json': {
    ...documentA,
    label: 'Périls du témoin B',
    hazards: [{ ...danger, ic: 11, strandChancePct: 40 }],
    tourbillons: [{ ...tourbillon, ic: 9 }],
    gestionDesPerils: [{ distanceM: 50, spot: 'facile', avoid: 'intermediaire', source }],
  },
});

describe('lectures de périls sous catalogue', () => {
  it('les mêmes ids se relisent dans A, puis B, puis A', () => {
    const lire = (cat: Catalogue) => ({
      danger: findSeaHazard(DANGER, cat)?.ic,
      tourbillon: findWhirlpool(TOURBILLON, cat)?.ic,
      gestion: chancesDeReperage(cat).slice(-1)[0]?.avoid,
    });
    const attenduA = { danger: 5, tourbillon: 4, gestion: 'difficile' };
    expect(lire(catA)).toEqual(attenduA);
    expect(lire(catB)).toEqual({ danger: 11, tourbillon: 9, gestion: 'intermediaire' });
    expect(lire(catA)).toEqual(attenduA);
  });

  it('un document ou un id absent ne résout ni danger ni tourbillon', () => {
    const absent = catalogueDeTest({});
    const sansEntrees = catalogueDeTest({ 'sea-perils.json': { ...documentA, hazards: [], tourbillons: [] } });
    for (const cat of [absent, sansEntrees]) {
      expect(findSeaHazard(DANGER, cat)).toBeUndefined();
      expect(findWhirlpool(TOURBILLON, cat)).toBeUndefined();
    }
  });
});

describe('strandingPenalty', () => {
  it('calcule une pénalité jamais positive', () => {
    expect(strandingPenalty(20, 10)).toBe(-30);
    expect(strandingPenalty(0, 0)).toBe(-0);
    expect(strandingPenalty(-5, 10)).toBe(-10);
  });
});

describe('chancesDeReperage', () => {
  // MDG 66 l.7-17
  it('va de la plus lointaine à la plus proche, sans réordonner le document', () => {
    expect(chancesDeReperage(catA).map((c) => [c.distanceM, c.spot, c.avoid])).toEqual([[100, 'tresDifficile', 'facile'], [50, 'difficile', 'complexe'], [10, 'accessible', 'difficile']]);
    expect(catA['sea-perils.json'].gestionDesPerils.map((r) => r.distanceM)).toEqual([50, 100, 10]);
  });
});
