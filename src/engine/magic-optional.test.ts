import { describe, it, expect } from 'vitest';
import { malevolentInfluenceSeverity, sorceryMandatoryMiscast } from './magic';
import { domainEnvironmentBonus, isSorceryDomain } from './domainAttributes';
import { catalogueDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { LIVRE_D_INCANTATION } from './catalogueIncantation.testkit';

const CATALOGUE = catalogueDeTest({
  ...LIVRE_D_INCANTATION,
  'domains.json': [
    { id: 'vie-temoin', label: 'Vie', type: 'domains', environmentBonus: { environments: ['rural', 'sauvage'], mod: 10 } },
    { id: 'sorcellerie-temoin', label: 'Sorcellerie', type: 'domains', sorcery: true },
  ],
});

describe('Règle du 8 — Influences malfaisantes (LDB 46 l.89)', () => {
  it('dé des unités = 8 près d’une Corruption → Imparfaite Mineure', () => {
    expect(malevolentInfluenceSeverity(8, false, true, false, CATALOGUE)).toBe('mineure');
    expect(malevolentInfluenceSeverity(18, false, true, false, CATALOGUE)).toBe('mineure');
    expect(malevolentInfluenceSeverity(98, false, true, false, CATALOGUE)).toBe('mineure');
  });
  it('escalade en Majeure si une Mineure a déjà été obtenue au Test (« 88 »)', () => {
    expect(malevolentInfluenceSeverity(88, false, true, true, CATALOGUE)).toBe('majeure');
  });
  it('rien si pas de Corruption à proximité, ou dé des unités ≠ 8', () => {
    expect(malevolentInfluenceSeverity(8, false, false, false, CATALOGUE)).toBeNull(); // pas de Corruption
    expect(malevolentInfluenceSeverity(7, false, true, false, CATALOGUE)).toBeNull(); // unités ≠ 8
    expect(malevolentInfluenceSeverity(80, false, true, false, CATALOGUE)).toBeNull(); // unités = 0
  });
  it('un Test RÉUSSI dont le dé des unités vaut 8 déclenche quand même (LDB : le lancer, pas l’issue)', () => {
    expect(malevolentInfluenceSeverity(8, true, true, false, CATALOGUE)).toBe('mineure');
  });
});

describe('Sorcellerie — composant obligatoire (LDB 49)', () => {
  it('Sort de Sorcellerie sans composant → Imparfaite Mineure systématique', () => {
    expect(sorceryMandatoryMiscast(true, false)).toBe(true);
  });
  it('avec composant : pas de lancer systématique', () => {
    expect(sorceryMandatoryMiscast(true, true)).toBe(false);
  });
  it('hors Sorcellerie : jamais de lancer systématique', () => {
    expect(sorceryMandatoryMiscast(false, false)).toBe(false);
  });
});

describe('Attributs de Domaine data-driven (LDB 48/49)', () => {
  it('Vie/Ghyran : +10 en environnement rural ou sauvage (LDB 48 l.690)', () => {
    expect(domainEnvironmentBonus({ domainId: { id: 'vie-temoin' } }, 'rural', CATALOGUE)).toBe(10);
    expect(domainEnvironmentBonus({ domainId: { id: 'vie-temoin' } }, 'sauvage', CATALOGUE)).toBe(10);
    expect(domainEnvironmentBonus({ domainId: { id: 'vie-temoin' } }, 'urbain', CATALOGUE)).toBe(0);
    expect(domainEnvironmentBonus({ domainId: { id: 'vie-temoin' } }, undefined, CATALOGUE)).toBe(0);
  });
  it('un Domaine sans attribut d’environnement → 0', () => {
    expect(domainEnvironmentBonus({ domainId: { id: 'feu' } }, 'rural', CATALOGUE)).toBe(0);
    expect(domainEnvironmentBonus({}, 'rural', CATALOGUE)).toBe(0);
  });
  it('Sorcellerie : marqueur DONNÉE reconnu (LDB 49)', () => {
    expect(isSorceryDomain({ domainId: { id: 'sorcellerie-temoin' } }, CATALOGUE)).toBe(true);
    expect(isSorceryDomain({ domainId: { id: 'feu' } }, CATALOGUE)).toBe(false);
    expect(isSorceryDomain({}, CATALOGUE)).toBe(false);
  });
});
