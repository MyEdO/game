import { describe, it, expect } from 'vitest';
import { catalogueDeTest, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { findSeaHazard, findWhirlpool, strandingPenalty, strandingOccurs, debrisEntangleFor, perilManagement } from './seaPerils';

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
  it('les mêmes ids et la même distance se relisent dans A, puis B, puis A', () => {
    const lire = (cat: Catalogue) => ({
      danger: findSeaHazard(DANGER, cat)?.ic,
      tourbillon: findWhirlpool(TOURBILLON, cat)?.ic,
      gestion: perilManagement(50, cat),
    });
    const attenduA = { danger: 5, tourbillon: 4, gestion: { spot: 'difficile', avoid: 'complexe' } };
    expect(lire(catA)).toEqual(attenduA);
    expect(lire(catB)).toEqual({ danger: 11, tourbillon: 9, gestion: { spot: 'facile', avoid: 'intermediaire' } });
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

describe('strandingPenalty et strandingOccurs', () => {
  it('calcule une pénalité jamais positive', () => {
    expect(strandingPenalty(20, 10)).toBe(-30);
    expect(strandingPenalty(0, 0)).toBe(-0);
    expect(strandingPenalty(-5, 10)).toBe(-10);
  });

  it('un péril sans chance d’échouage ne provoque aucun échouage', () => {
    const debris = findSeaHazard(DEBRIS, catA)!;
    for (let roll = 1; roll <= 20; roll++) expect(strandingOccurs(debris, roll)).toBe(false);
  });

  it('inclut la borne de la chance d’échouage', () => {
    const dangerA = findSeaHazard(DANGER, catA)!;
    const dangerB = findSeaHazard(DANGER, catB)!;
    expect(strandingOccurs(dangerA, 20)).toBe(true);
    expect(strandingOccurs(dangerA, 21)).toBe(false);
    expect(strandingOccurs(dangerB, 40)).toBe(true);
    expect(strandingOccurs(dangerB, 41)).toBe(false);
  });
});

describe('debrisEntangleFor', () => {
  // MDG 13 l.485-491 ; #5338
  it('inclut les bornes de Taille ; au-delà de Grande, le navire reste empêtré sans pénalité', () => {
    const debris = findSeaHazard(DEBRIS, catA)!;
    expect(debrisEntangleFor(debris, 'minuscule', 1)).toEqual({ entangled: true, manDR: -2, mMod: -1 });
    expect(debrisEntangleFor(debris, 'petite', 1)).toEqual({ entangled: true, manDR: -2, mMod: -1 });
    expect(debrisEntangleFor(debris, 'moyenne', 1)).toEqual({ entangled: true, manDR: -1, mMod: 0 });
    expect(debrisEntangleFor(debris, 'grande', 1)).toEqual({ entangled: true, manDR: -1, mMod: 0 });
    expect(debrisEntangleFor(debris, 'enorme', 1)).toEqual({ entangled: true, manDR: 0, mMod: 0 });
    expect(debrisEntangleFor(debris, 'monstrueuse', 1)).toEqual({ entangled: true, manDR: 0, mMod: 0 });
  });

  it('inclut la borne de la chance d’empêtrement', () => {
    const debris = findSeaHazard(DEBRIS, catA)!;
    expect(debrisEntangleFor(debris, 'petite', 20).entangled).toBe(true);
    expect(debrisEntangleFor(debris, 'petite', 21).entangled).toBe(false);
  });
});

describe('perilManagement', () => {
  it('choisit la première borne suffisante ou la dernière, sans réordonner le document', () => {
    expect(perilManagement(5, catA)).toEqual({ spot: 'accessible', avoid: 'difficile' });
    expect(perilManagement(10, catA)).toEqual({ spot: 'accessible', avoid: 'difficile' });
    expect(perilManagement(11, catA)).toEqual({ spot: 'difficile', avoid: 'complexe' });
    expect(perilManagement(50, catA)).toEqual({ spot: 'difficile', avoid: 'complexe' });
    expect(perilManagement(100, catA)).toEqual({ spot: 'tresDifficile', avoid: 'facile' });
    expect(perilManagement(101, catA)).toEqual({ spot: 'tresDifficile', avoid: 'facile' });
    expect(catA['sea-perils.json'].gestionDesPerils.map((r) => r.distanceM)).toEqual([50, 100, 10]);
  });

  it('nomme la table quand le document est absent ou que la table est vide', () => {
    const absent = catalogueDeTest({});
    const vide = catalogueDeTest({ 'sea-perils.json': { ...documentA, gestionDesPerils: [] } });
    const refus = 'sea-perils.json › gestionDesPerils';
    expect(() => perilManagement(50, absent)).toThrow(refus);
    expect(() => perilManagement(50, vide)).toThrow(refus);
  });
});
