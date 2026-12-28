import { describe, expect, it } from 'vitest';
import { emblemeSchema } from './valeurs/objets';
import { entityAppearanceSchema } from './valeurs/apparence';
import { lireComposition } from '../../../noyau/apparence/composition';
import { jugerSousCatalogue, parserSousCatalogue } from '../catalogue/references';
import { catalogueDuProcessus } from '../../catalogueDuProcessus';
import { schema as factionsSchema } from '../defs/lieux/factions';
import { mapPlaceSchema } from '../defs-scenes/worldmap';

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

describe('emblème d’une faction et d’un lieu (#5638)', () => {
  const faction = (embleme: { id: string }) => [{ type: 'factions', id: 'faction-de-fixture', label: 'La faction', source: { book: 'livre-de-base', page: 1 }, embleme }];
  const lieu = (embleme: { id: string }) => ({ id: 'bourg', label: 'Bourg', pos: { x: 0, y: 0 }, scene: { id: 'place' }, embleme });
  const PORTEURS = [
    { porteur: 'factions.json › embleme', schema: factionsSchema, avec: faction, chemin: '0.embleme.id' },
    { porteur: 'worldMap.places[].embleme', schema: mapPlaceSchema, avec: lieu, chemin: 'embleme.id' },
  ];
  const chemins = (schema: Parameters<typeof parserSousCatalogue>[0], valeur: unknown): string[] => {
    const r = parserSousCatalogue(schema, valeur, catalogueDuProcessus());
    return r.success ? [] : r.error.issues.map((i) => i.path.join('.'));
  };

  it.each(PORTEURS)('$porteur : un emblème de la garde-robe parse', ({ schema, avec }) => {
    expect(chemins(schema, avec({ id: 'taureau-rouge' }))).toEqual([]);
  });

  it.each(PORTEURS)('$porteur : une référence morte ou d’une autre nature est refusée à son chemin', ({ schema, avec, chemin }) => {
    for (const id of ['embleme-inconnu', 'plastron']) expect(chemins(schema, avec({ id }))).toContain(chemin);
  });
});
