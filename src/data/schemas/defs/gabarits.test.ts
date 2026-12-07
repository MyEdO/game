/**
 * #2972 — ce que les SCHÉMAS tiennent au parse : une carrure de `gabarits.json` porte des facteurs
 * strictement positifs, et une race de `raceAppearance.json` nomme un gabarit EXISTANT et ne surcharge
 * que ses facteurs ; son allure est nommée et ses coiffures de race sont des coiffures de la garde-robe (#6432).
 */
import { describe, expect, it } from 'vitest';
import type { z } from 'zod';
import { schema } from './gabarits';
import { schema as schemaRaces } from './raceAppearance';
import gabaritsJson from '../../gabarits.json';
import raceAppearanceJson from '../../raceAppearance.json';
import { parserSousCatalogue } from '../catalogue/references';
import { catalogueDuProcessus } from '../../catalogueDuProcessus';

type Entree = { id: string; [k: string]: unknown };
const races = (): Entree[] => structuredClone(raceAppearanceJson);
const avecRace = (champs: Record<string, unknown>): Entree[] => {
  const doc = races();
  const humain = doc.find((r) => r.id === 'humain')!;
  delete humain.gabaritOverride;
  Object.assign(humain, champs);
  return doc;
};
const refus = (s: z.ZodType, doc: unknown): string => {
  const r = parserSousCatalogue(s, doc, catalogueDuProcessus());
  expect(r.success, 'le document a parsé alors qu’il devait être REFUSÉ').toBe(false);
  return r.success ? '' : r.error.issues.map((i) => i.message).join(' ');
};

describe('gabarits.json — facteurs de carrure (#2972)', () => {
  it('le document réel parse', () => {
    expect(parserSousCatalogue(schema, gabaritsJson, catalogueDuProcessus()).success).toBe(true);
  });

  it('un facteur requis absent ou non positif est refusé', () => {
    const [premier, ...reste] = structuredClone(gabaritsJson);
    const { legs: _legs, ...sansJambes } = premier;
    refus(schema, [sansJambes, ...reste]);
    refus(schema, [{ ...premier, st: 0 }, ...reste]);
    refus(schema, [{ ...premier, head: -1 }, ...reste]);
  });
});

describe('raceAppearance.json — gabarit par référence, surcharge fermée (#2972)', () => {
  it('le document réel parse', () => {
    expect(parserSousCatalogue(schemaRaces, raceAppearanceJson, catalogueDuProcessus()).success).toBe(true);
  });

  it('un id de gabarit inconnu est refusé, nommément', () => {
    expect(refus(schemaRaces, avecRace({ gabarit: { id: 'humain' } }))).toMatch(/« humain » est absent du catalogue des gabarits/);
  });

  it('une surcharge partielle des facteurs parse', () => {
    expect(parserSousCatalogue(schemaRaces, avecRace({ gabaritOverride: { legs: 0.9, head: 1.1 } }), catalogueDuProcessus()).success).toBe(true);
  });

  it('une clé de surcharge inconnue ou un facteur non positif est refusé', () => {
    refus(schemaRaces, avecRace({ gabaritOverride: { jambes: 0.9 } }));
    refus(schemaRaces, avecRace({ gabaritOverride: { sl: 0 } }));
  });});

describe('raceAppearance.json — allure, nudité et coiffures de race (#6432)', () => {
  it('une race prend une allure nommée et coiffe un sexe d’une coiffure de la garde-robe', () => {
    expect(parserSousCatalogue(schemaRaces, avecRace({ allure: 'voute', nu: true, coiffures: { F: { id: 'cheveux-nattes' } } }), catalogueDuProcessus()).success).toBe(true);
    refus(schemaRaces, avecRace({ allure: 'rampante' }));
  });

  it('une coiffure de race hors de la sous-liste des coiffures, ou pour un sexe inconnu, est refusée', () => {
    expect(refus(schemaRaces, avecRace({ coiffures: { M: { id: 'casque' } } }))).toMatch(/casque/);
    refus(schemaRaces, avecRace({ coiffures: { X: { id: 'barbe-courte' } } }));
  });
});
