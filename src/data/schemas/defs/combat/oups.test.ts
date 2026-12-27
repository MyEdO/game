/** Charge par `kind` de `oups.json` (#1467 L1b V-UNION). LDB 14 l.21-34 */
import { describe, expect, it } from 'vitest';
import { schema } from './oups';
import { catalogueDeTest } from '../../catalogue/catalogueDeTest.testkit';
import { parserSousCatalogue } from '../../catalogue/references';

const SOURCE = { book: 'livre-des-oups-de-test', page: 1 };
const catalogue = catalogueDeTest({
  'books.json': [{ id: SOURCE.book, type: 'books', label: 'Livre des Oups de test', abbr: 'LOT', language: null, folder: null }],
});
const BANDE = { id: 'bande', min: 1, max: 20, kind: 'selfWound', label: 'Bande de blessure de test', source: SOURCE } as const;
const MISFIRE = { id: 'misfire', kind: 'misfire', label: 'Incident de tir de test', source: SOURCE } as const;
/** Le document mono-table qui porte `lignes`. */
const table = (...lignes: object[]) => ({ id: 'tableau-des-oups-de-test', type: 'oups', label: 'Tableau des Oups de test', die: { n: 1, sides: 100 }, source: SOURCE, incidentDeTir: { jets: 'pairs' }, entries: lignes });

const sans = <T extends object, K extends keyof T>(o: T, k: K): Omit<T, K> => {
  const { [k]: _, ...reste } = o;
  return reste;
};

/** Les messages de refus du parse. */
const refus = (data: unknown): string => {
  const r = parserSousCatalogue(schema, data, catalogue);
  expect(r.success, 'le schéma a ACCEPTÉ une entrée qu’il doit refuser').toBe(false);
  return r.success ? '' : r.error.issues.map((i) => i.message).join(' | ');
};

describe('oups.json — une ligne est une BANDE du dé ou l’Incident de Tir, jamais entre les deux', () => {
  it('accepte une bande et un Incident de Tir dans la même table', () => {
    expect(parserSousCatalogue(schema, table(BANDE, MISFIRE), catalogue).success).toBe(true);
  });

  it('C1 — `misfire` AVEC une bande : refusé, en nommant la borne hors de son cas', () => {
    expect(refus(table({ ...MISFIRE, min: 1, max: 20 }))).toMatch(/« min » n’appartient qu’au\(x\) cas kind « .*selfWound.* » — refusée sur « misfire » \(kind « misfire »\)/);
  });

  it('C2 — bande SANS `min` ni `max` : refusée, en nommant le `kind` fautif', () => {
    const message = refus(table(sans(sans(BANDE, 'min'), 'max')));
    expect(message).toContain('« bande » (kind « selfWound ») exige « min »');
    expect(message).toContain('« bande » (kind « selfWound ») exige « max »');
  });

  it('C3 — bande avec `min` SEUL : refusée (la borne haute manque)', () => {
    expect(refus(table(sans(BANDE, 'max')))).toContain('exige « max »');
  });

  it('C4 — `misfire` avec `min` SEUL : refusé (une seule borne suffit à le mettre dans la table)', () => {
    expect(refus(table({ ...MISFIRE, min: 1 }))).toContain('« min » n’appartient qu’au(x) cas kind');
  });

  it('un `kind` hors catalogue est refusé — le moteur ne sait jouer que les 8 déclarés', () => {
    expect(parserSousCatalogue(schema, table({ ...BANDE, kind: 'exploseLaTete' }), catalogue).success).toBe(false);
  });

  it('une ligne SANS `source` est refusée, et l’erreur nomme le chemin `entries.[i].source`', () => {
    const r = parserSousCatalogue(schema, table(BANDE, sans(MISFIRE, 'source')), catalogue);
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues.some((i) => i.path.join('.') === 'entries.1.source')).toBe(true);
  });

  it('le document SANS `die` est refusé : le dé de la table est une donnée (LDB 14 l.23-30)', () => {
    expect(parserSousCatalogue(schema, sans(table(BANDE), 'die'), catalogue).success).toBe(false);
  });
});
