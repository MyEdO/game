import { describe, expect, it } from 'vitest';
import type { z } from 'zod';
import { schema } from './gabarits';
import { schema as schemaRaces } from './raceAppearance';
import { entreeDe } from '../../catalogue/catalogue';
import { catalogueDeTest, idDeFixtureSousCatalogue, LIVRE_DE_TEST, SOURCE_DE_TEST, type LivreDeTest } from '../../catalogue/catalogueDeTest.testkit';
import { parserSousCatalogue } from '../../catalogue/references';

const GABARIT = {
  id: 'gabarit-de-test', type: 'gabarits', label: 'Carrure de test', maison: 'Figure synthétique.', source: SOURCE_DE_TEST,
  sl: 1.13, st: 0.93, legs: 1.09,
} as const;
const GABARIT_DE_BASE = {
  ...GABARIT, id: idDeFixtureSousCatalogue('gabarit', 'gabarit-de-base-de-test', undefined, catalogueDeTest({})),
};
const LIVRE = {
  ...LIVRE_DE_TEST,
  'gabarits.json': [GABARIT, GABARIT_DE_BASE],
  'raceAppearance.json': [{
    id: GABARIT.id, type: 'raceAppearance', label: 'Race de contrôle', maison: 'Figure synthétique.', source: SOURCE_DE_TEST,
    gabarit: { id: GABARIT_DE_BASE.id },
  }],
  'garde-robe.json': [
    { id: 'nattes-de-test', type: 'garde-robe', label: 'Nattes', kind: 'coiffure' },
    { id: 'calotte-de-test', type: 'garde-robe', label: 'Calotte', kind: 'piece', categorie: 'vetement', rang: 10 },
  ],
} satisfies LivreDeTest;
const CATALOGUE = catalogueDeTest(LIVRE);
const SANS_GABARIT = catalogueDeTest({
  ...LIVRE, 'gabarits.json': LIVRE['gabarits.json'].filter((gabarit) => gabarit.id !== GABARIT.id),
});

const avecRace = (champs: Record<string, unknown> = {}) => [{
  id: 'race-de-test', type: 'raceAppearance', label: 'Race de test', maison: 'Figure synthétique.', source: SOURCE_DE_TEST,
  gabarit: { id: GABARIT.id },
  ...champs,
}];
const refus = (s: z.ZodType, doc: unknown): string => {
  const r = parserSousCatalogue(s, doc, CATALOGUE);
  expect(r.success, 'le document devait être refusé').toBe(false);
  return r.error?.issues.map((i) => i.message).join(' ') ?? '';
};

describe('gabarits.json — facteurs de carrure (#2972)', () => {
  it('un gabarit avec les trois facteurs requis parse', () => {
    expect(parserSousCatalogue(schema, [GABARIT], CATALOGUE).success).toBe(true);
  });

  it('un facteur requis absent ou non positif est refusé', () => {
    const { legs: _legs, ...sansJambes } = GABARIT;
    refus(schema, [sansJambes]);
    refus(schema, [{ ...GABARIT, st: 0 }]);
    refus(schema, [{ ...GABARIT, head: -1 }]);
  });
});

describe('raceAppearance.json — gabarit par référence, surcharge fermée (#2972)', () => {
  it('l’id de gabarit se résout dans le catalogue passé', () => {
    const doc = avecRace();
    expect(parserSousCatalogue(schemaRaces, doc, CATALOGUE).success).toBe(true);
    expect(entreeDe('raceAppearance', GABARIT.id, SANS_GABARIT)?.gabarit.id).toBe(GABARIT_DE_BASE.id);
    expect(parserSousCatalogue(schemaRaces, doc, SANS_GABARIT).error?.issues).toEqual([
      expect.objectContaining({
        path: [0, 'gabarit', 'id'],
        message: expect.stringContaining(`« ${GABARIT.id} » est absent du catalogue des gabarits`),
      }),
    ]);
    expect(parserSousCatalogue(schemaRaces, doc, CATALOGUE).success).toBe(true);
  });

  it('une surcharge partielle des facteurs parse', () => {
    expect(parserSousCatalogue(schemaRaces, avecRace({ gabaritOverride: { legs: 0.9, head: 1.1 } }), CATALOGUE).success).toBe(true);
  });

  it('une clé de surcharge inconnue ou un facteur non positif est refusé', () => {
    refus(schemaRaces, avecRace({ gabaritOverride: { jambes: 0.9 } }));
    refus(schemaRaces, avecRace({ gabaritOverride: { sl: 0 } }));
  });
});

describe('raceAppearance.json — allure, nudité et coiffures de race (#6432)', () => {
  it('une race prend une allure nommée et coiffe un sexe d’une coiffure de la garde-robe', () => {
    expect(parserSousCatalogue(schemaRaces, avecRace({ allure: 'voute', nu: true, coiffures: { F: { id: 'nattes-de-test' } } }), CATALOGUE).success).toBe(true);
    refus(schemaRaces, avecRace({ allure: 'rampante' }));
  });

  it('une coiffure de race hors de la sous-liste des coiffures, ou pour un sexe inconnu, est refusée', () => {
    expect(refus(schemaRaces, avecRace({ coiffures: { M: { id: 'calotte-de-test' } } }))).toMatch(/calotte-de-test/);
    refus(schemaRaces, avecRace({ coiffures: { X: { id: 'nattes-de-test' } } }));
  });
});
