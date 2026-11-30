import { describe, it, expect } from 'vitest';
import { catalogueDeTest } from './schemas/catalogue/catalogueDeTest.testkit';
import { parseQuality, parseQualityInstance, splitIndice } from './schemas/catalogue/refFormatLivre';

const cat = catalogueDeTest({});
const qualites = new Map([
  ['Précise', 'precise'], ['Solide', 'solide'], ['Taillade', 'taillade'], ['Recharge', 'recharge'],
]);
const lireQualite: Parameters<typeof parseQuality>[1] = (label, courant) => {
  expect(courant).toBe(cat);
  return qualites.get(label);
};

describe('saisie de qualité — parseQuality', () => {
  it('transmet le libellé sans son Indice au lecteur', () => {
    expect(parseQuality('Précise', lireQualite, cat)).toEqual({ id: 'precise' });
    expect(parseQuality('Solide 3', lireQualite, cat)).toEqual({ id: 'solide', indice: 3 });
    expect(parseQuality('Solide (2)', lireQualite, cat)).toEqual({ id: 'solide', indice: 2 });
    expect(parseQuality('Bidon 9', lireQualite, cat)).toBeNull();
  });
});

describe('saisie de qualité — parseQualityInstance', () => {
  it('rend la valeur de l’Indice avec ou sans unité', () => {
    expect(parseQualityInstance('Taillade (1A)', lireQualite, cat)).toEqual({ id: 'taillade', value: 1 });
    expect(parseQualityInstance('Recharge 2', lireQualite, cat)).toEqual({ id: 'recharge', value: 2 });
  });
});

describe('saisie de qualité — splitIndice', () => {
  it('sépare l’Indice de fin (« X N » / « X (N) ») et conserve les labels sans Indice', () => {
    expect(splitIndice('Solide 3')).toEqual({ label: 'Solide', indice: 3 });
    expect(splitIndice('Recharge (2)')).toEqual({ label: 'Recharge', indice: 2 });
    expect(splitIndice('Précise')).toEqual({ label: 'Précise' });
    expect(splitIndice('  À Enroulement ')).toEqual({ label: 'À Enroulement' });
  });
});

describe('qualité majorée d’une munition — « +N » (#4346)', () => {
  it('n’est pas un Indice à la saisie : « Recharge +2 » ne se lit pas « Recharge 2 »', () => {
    expect(splitIndice('Recharge +2')).toEqual({ label: 'Recharge +2' });
    expect(parseQuality('Recharge +2', lireQualite, cat)).toBeNull();
  });
});
