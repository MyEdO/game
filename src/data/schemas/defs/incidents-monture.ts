/** Incidents de monte : EDOC 07 l.150-174 */
import { z } from 'zod';
import { document } from '../grammaire/document';
import { nommerChamps } from '../grammaire/meta';
import { champsDeRangeeDeVoyage, metaDeRangeeDeVoyage, sequelleDeMonteSchema } from '../grammaire/tablesDeVoyage';

export const file = 'incidents-monture.json';
export const famille = 'config';

export const rangee = nommerChamps(z.strictObject({
  ...champsDeRangeeDeVoyage,
  mount: sequelleDeMonteSchema.optional(),
}), {
  ...metaDeRangeeDeVoyage,
  desc: { label: 'texte', texte: { regime: 'narration', horsContrat: { motif: 'catalogue', preuve: 'src/data/schemas/defs/incidents-monture.ts:schema' } } },
  mount: { label: 'monture' },
});

const doc = document(
  'incidents-monture',
  famille,
  {},
  {},
  {
    edit: { niche: { categories: { incidentsMonture: 'entries' } } },
  },
  // EDOC 07 l.157-174 ; l'espace des rangées est celui des séquelles de monte `incidentDeMonte` (`grammaire/ref.ts`).
  { rangee, deDeTirage: true, espace: {} },
);

export const schema = doc.schema;
export const meta = doc.meta;

export const exposition = doc.exposition;
