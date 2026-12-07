/**
 * L'espèce d'apparence (`especeDApparenceSchema`, #1897) : un id du catalogue, jamais un libellé.
 */
import { describe, it, expect } from 'vitest';
import { especeDApparenceSchema, messageDEspeceInconnue } from './schemas/grammaire/valeurs';
import { parserSousCatalogue } from './schemas/catalogue/references';
import { catalogueDuProcessus } from './catalogueDuProcessus';

/** Le parse de l'espèce d'apparence `id` sous le catalogue du processus. */
const espece = (id: string) => parserSousCatalogue(especeDApparenceSchema, id, catalogueDuProcessus());

describe('espèce d’apparence — un id de catalogue', () => {
  it('refuse une espèce inconnue', () => {
    expect(espece('toString').success).toBe(false);
    expect(espece('forme-inconnue').error?.issues[0]?.message).toBe(messageDEspeceInconnue('forme-inconnue'));
  });
});
