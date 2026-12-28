import { describe, expect, it } from 'vitest';
import { gabaritResolu } from './gabarit';
import { catalogueDeTest, type LivreDeTest } from '../../data/schemas/catalogue/catalogueDeTest.testkit';
import type { GabaritId } from '../../data/schemas/defs/apparence/gabarits';

const DEFAUT = 'gabarit-temoin-defaut' as GabaritId;
const REMPLACEMENT = 'gabarit-temoin-remplacement' as GabaritId;
const gabarits: NonNullable<LivreDeTest['gabarits.json']> = [
  { type: 'gabarits', id: DEFAUT, label: 'Gabarit par défaut', sl: 1.2, st: 0.7, legs: 0.85 },
  { type: 'gabarits', id: REMPLACEMENT, label: 'Gabarit de remplacement', sl: 0.8, st: 1.1, legs: 0.7, arms: 0.95, head: 1.25 },
];

const cat = catalogueDeTest({ 'gabarits.json': gabarits });
const race = { gabarit: { id: DEFAUT }, gabaritOverride: { sl: 1.32, legs: 0.9 } };

describe('gabaritResolu', () => {
  it('recouvre les facteurs du gabarit de la race par sa surcharge, avec bras et tête à 1 lorsqu’ils sont absents', () => {
    expect(gabaritResolu({ race, legsMult: 1 }, undefined, cat))
      .toEqual({ sl: 1.32, st: 0.7, legs: 0.9, arms: 1, head: 1 });
  });

  it('un gabarit explicite remplace la carrure entière', () => {
    expect(gabaritResolu({ gabarit: REMPLACEMENT, race, legsMult: 1 }, undefined, cat))
      .toEqual({ sl: 0.8, st: 1.1, legs: 0.7, arms: 0.95, head: 1.25 });
  });

  it('compose le multiplicateur de jambes après la surcharge', () => {
    expect(gabaritResolu({ race, legsMult: 0.5 }, undefined, cat).legs).toBeCloseTo(0.45);
    expect(gabaritResolu({ gabarit: REMPLACEMENT, race, legsMult: 0.5 }, undefined, cat).legs).toBeCloseTo(0.35);
  });

  it('résout le même id dans chaque catalogue et signale son absence', () => {
    const autre = catalogueDeTest({ 'gabarits.json': [{ ...gabarits[0], st: 1.6 }] });
    expect(gabaritResolu({ race, legsMult: 1 }, undefined, cat).st).toBe(0.7);
    expect(gabaritResolu({ race, legsMult: 1 }, undefined, autre).st).toBe(1.6);
    expect(gabaritResolu({ race, legsMult: 1 }, undefined, cat).st).toBe(0.7);
    expect(() => gabaritResolu({ race, legsMult: 1 }, undefined, catalogueDeTest({})))
      .toThrow(/« gabarit-temoin-defaut » n'est aucun gabarit/);
  });

  it('utilise le résolveur fourni à l’appelant du domaine des gabarits', () => {
    const trouver = (id: GabaritId) => id === DEFAUT
      ? { type: 'gabarits' as const, id, label: 'Gabarit injecté', sl: 1, st: 1.5, legs: 1 }
      : undefined;
    expect(gabaritResolu({ race, legsMult: 1 }, trouver, catalogueDeTest({})).st).toBe(1.5);
  });
});
