import { describe, expect, it } from 'vitest';
import { emblemeSchema, entityAppearanceSchema } from './valeurs';
import { lireComposition } from '../../../noyau/apparence/composition';
import { jugerSousCatalogue, parserSousCatalogue } from '../catalogue/references';
import { catalogueDuProcessus } from '../../catalogueDuProcessus';

const composition = { race: { id: 'humain' }, sex: 'M', tete: { id: 'humain' } };

describe('référence d’emblème du porteur', () => {
  it('compose la même référence dans une apparence et une composition', () => {
    const embleme = { id: 'taureau-rouge' };
    expect(jugerSousCatalogue(catalogueDuProcessus(), () => entityAppearanceSchema.parse({ embleme })).embleme).toEqual(embleme);
    expect(lireComposition({ ...composition, embleme }).ok).toBe(true);
  });

  it.each(['embleme-inconnu', 'plastron'])('refuse %s au parse, y compris dans chaque porteur', (id) => {
    expect(parserSousCatalogue(emblemeSchema, { id }, catalogueDuProcessus()).success).toBe(false);
    expect(parserSousCatalogue(entityAppearanceSchema, { embleme: { id } }, catalogueDuProcessus()).success).toBe(false);
    expect(lireComposition({ ...composition, embleme: { id } }).ok).toBe(false);
  });
});
