/**
 * #2968 L08 — le lieu parent se désigne par `ref('location')` (`{ id }` refiné au parse contre l'index des
 * ids) ; un lieu racine porte `null`. Fixtures : référence connue, inconnue, écrite en id nu, racine.
 */
import { describe, expect, it } from 'vitest';
import { schema } from './locations';
import type locationsDoc from '../../../locations.json';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parserSousCatalogue } from '../../catalogue/references';
import { catalogueDuProcessus } from '../../../catalogueDuProcessus';

/** Le document tel qu'il est écrit : l'import JSON est hydraté au chargement des données (`descRef`). */
const locationsJson: typeof locationsDoc = JSON.parse(readFileSync(join(process.cwd(), 'src/data/locations.json'), 'utf8'));

/** Le document réel, son premier lieu portant `parent` à `valeur`. */
const avecParent = (valeur: unknown): unknown[] => {
  const copie: Record<string, unknown>[] = structuredClone(locationsJson);
  copie[0] = { ...copie[0], parent: valeur };
  return copie;
};

describe('#2968 L08 — hiérarchie des lieux par `ref(\'location\')`', () => {
  it('locations.json › parent : le document réel, une référence connue et une racine parsent', () => {
    expect(parserSousCatalogue(schema, locationsJson, catalogueDuProcessus()).success).toBe(true);
    expect(parserSousCatalogue(schema, avecParent({ id: 'hagercrybs' }), catalogueDuProcessus()).success).toBe(true);
    expect(parserSousCatalogue(schema, avecParent(null), catalogueDuProcessus()).success).toBe(true);
  });

  it('locations.json › parent : une référence inconnue est refusée, son catalogue nommé', () => {
    const r = parserSousCatalogue(schema, avecParent({ id: 'cible-inexistante' }), catalogueDuProcessus());
    expect(r.success).toBe(false);
    expect(r.success ? '' : r.error.issues.map((i) => i.message).join(' ')).toContain('« cible-inexistante » est absent du catalogue des lieux');
  });

  it('locations.json › parent : une référence écrite en id nu est refusée', () => {
    expect(parserSousCatalogue(schema, avecParent('hagercrybs'), catalogueDuProcessus()).success).toBe(false);
  });
});
