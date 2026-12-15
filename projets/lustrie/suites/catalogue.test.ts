import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { CHEMIN_DU_CATALOGUE, catalogue } from '../catalogue';

it('CATALOGUE.md est la génération des tables du relais et des sites (npx tsx projets/lustrie/catalogue.ts)', () => {
  expect(readFileSync(CHEMIN_DU_CATALOGUE, 'utf8')).toBe(catalogue());
});
