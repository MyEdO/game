/** Les profils de preset des paquets livrés passent les verrous de la partielle de créature (#2206) ; son contrat V1 :
 *  `src/data/schemas/grammaire/grammaire.test.ts`. */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { entreePartielle as creaturePartielle } from '../../../src/data/schemas/defs/creatures/creatures';
import { cheminsDesProjetsLivres } from '../../../scripts/guards/lib/projetsLivres.mjs';
import { parserSousCatalogue } from '../../../src/data/schemas/catalogue/references';
import { catalogueDuBanc } from '../../../src/noyau/banc.testkit';

const CAT = catalogueDuBanc();

type Preset = { id: string; profil?: { descRef?: unknown } };

describe('prose adressée des presets livrés (#2206)', () => {
  const profils = cheminsDesProjetsLivres()
    .flatMap((rel) => (JSON.parse(readFileSync(rel, 'utf8')) as { narratif?: { presetsPnj?: Preset[] } }).narratif?.presetsPnj ?? [])
    .filter((p) => p.profil !== undefined);

  it('les profils de preset du disque passent les verrous de la partielle de créature', () => {
    expect(profils.length).toBeGreaterThan(0);
    expect(profils.filter((p) => !parserSousCatalogue(creaturePartielle, p.profil, CAT).success).map((p) => p.id)).toEqual([]);
  });
});
