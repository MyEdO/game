/**
 * L'espèce d'apparence (`especeDApparenceSchema`, #1897) : un id du catalogue, jamais un libellé ; une forme de corps
 * nomme une espèce d'apparence admise.
 */
import { describe, it, expect } from 'vitest';
import { especeDApparenceSchema, messageDEspeceInconnue } from './schemas/grammaire/valeurs';
import { parserSousCatalogue } from './schemas/catalogue/references';
import { idsDe } from './schemas/catalogue/ids';
import { catalogueDuProcessus } from './catalogueDuProcessus';
import { SPECIES_BODY_SHAPE } from '../engine/bodyForm';

/** Le parse de l'espèce d'apparence `id` sous le catalogue du processus. */
const espece = (id: string) => parserSousCatalogue(especeDApparenceSchema, id, catalogueDuProcessus());

describe('espèce d’apparence — un id de catalogue', () => {
  it('toute espèce à forme de corps est un id de catalogue vivant', () => {
    const catalogues = [idsDe('species', catalogueDuProcessus()), idsDe('creature', catalogueDuProcessus()), idsDe('raceAppearance', catalogueDuProcessus())];
    for (const id of Object.keys(SPECIES_BODY_SHAPE)) {
      expect(catalogues.some((ids) => ids.has(id)), id).toBe(true);
      expect(espece(id).data).toBe(id);
    }
  });

  it('refuse une espèce inconnue', () => {
    expect(espece('toString').success).toBe(false);
    expect(espece('forme-inconnue').error?.issues[0]?.message).toBe(messageDEspeceInconnue('forme-inconnue'));
  });
});
