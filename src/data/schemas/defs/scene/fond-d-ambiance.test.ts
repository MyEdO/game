/**
 * #2968 L17, concept « fond » (#2968 P-art) — la bande d'ambiance se désigne par `ref('fond')` (`{ id }` refiné au
 * parse contre l'espace `vocabulaire:fonds`, projection du registre `src/data/schemas/fonds/defs`). Fixtures : référence
 * connue, inconnue, d'une autre portée, et écrite en id nu, sur chaque porteur.
 */
import { describe, expect, it } from 'vitest';
import type { z } from 'zod';
import { schema as schemaServices } from '../lieux/lieux-services';
import { landMarketProfileSchema, mapPlaceSchema } from '../../defs-scenes/worldmap';
import lieuxServicesJson from '../../../lieux-services.json';
import paquetDeTest from '../../../../scenes/fixtures/paquet-de-test.json';
import { parserSousCatalogue } from '../../catalogue/references';
import { catalogueDuProcessus } from '../../../catalogueDuProcessus';
import { versDisque } from '../../grammaire/prose';

const PLACE = paquetDeTest.worldMap.places[0];
const MARCHE = { produits: [] };

const messages = (schema: z.ZodType, doc: unknown): string => {
  const r = parserSousCatalogue(schema, doc, catalogueDuProcessus());
  expect(r.success, 'le document a parsé alors qu’il devait être REFUSÉ').toBe(false);
  return r.success ? '' : r.error.issues.map((i) => i.message).join(' ');
};

const PORTEURS: readonly { porteur: string; schema: z.ZodType; avec: (fond: unknown) => unknown }[] = [
  { porteur: 'lieux-services.json › backdrop', schema: schemaServices, avec: (fond) => [{ ...structuredClone(lieuxServicesJson[0]), backdrop: fond }] },
  { porteur: 'MapPlace.backdrop', schema: mapPlaceSchema, avec: (fond) => ({ ...structuredClone(PLACE), backdrop: fond }) },
  { porteur: 'LandMarketProfile.backdrop', schema: landMarketProfileSchema, avec: (fond) => ({ ...MARCHE, backdrop: fond }) },
];

describe('#2968 L17 — la bande d’ambiance désignée par `ref(\'fond\')`', () => {
  it('les porteurs réels parsent', () => {
    expect(parserSousCatalogue(schemaServices, versDisque(lieuxServicesJson), catalogueDuProcessus()).success).toBe(true);
    expect(mapPlaceSchema.safeParse(PLACE).success).toBe(true);
  });

  it.each(PORTEURS)('$porteur : une référence connue parse', ({ schema, avec }) => {
    expect(parserSousCatalogue(schema, avec({ id: 'halle-marchande' }), catalogueDuProcessus()).success).toBe(true);
  });

  it.each(PORTEURS)('$porteur : une référence inconnue est refusée, son catalogue et son registre nommés', ({ schema, avec }) => {
    expect(messages(schema, avec({ id: 'fond-inexistant' }))).toContain(
      '« fond-inexistant » est absent du catalogue des bandes d’ambiance (vocabulaire:fonds, registre src/data/schemas/fonds/defs)',
    );
  });

  it.each(PORTEURS)('$porteur : un id d’une autre portée (un service de lieu) est refusé', ({ schema, avec }) => {
    expect(messages(schema, avec({ id: 'auberge' }))).toContain('« auberge » est absent du catalogue des bandes d’ambiance');
  });

  it.each(PORTEURS)('$porteur : une référence écrite en id nu est refusée', ({ schema, avec }) => {
    expect(parserSousCatalogue(schema, avec('port'), catalogueDuProcessus()).success).toBe(false);
  });
});
