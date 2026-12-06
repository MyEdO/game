/** Problèmes de véhicule : EDOC 07 l.259-264 */
import { z } from 'zod';
import { document } from '../grammaire/document';
import { nommerChamps } from '../grammaire/meta';
import { executeesDe } from '../grammaire/mecanique';
import { champsDeRangeeDeVoyage, metaDeRangeeDeVoyage } from '../grammaire/tablesDeVoyage';
import { tirageSchema } from '../grammaire/valeurs';

export const file = 'problemes-vehicule.json';
export const famille = 'config';

export const rangee = nommerChamps(z.strictObject({
  ...champsDeRangeeDeVoyage,
  vehicleWounds: tirageSchema.nullable().optional(),
  occupantOps: executeesDe().optional(),
}), {
  ...metaDeRangeeDeVoyage,
  desc: { label: 'texte', texte: { regime: 'narration', horsContrat: { motif: 'catalogue', preuve: 'src/data/schemas/defs/problemes-vehicule.ts:schema' } } },
  vehicleWounds: { label: 'Blessures du véhicule', texte: { regime: 'technique' } },
  occupantOps: { label: 'opérations des occupants' },
});

const doc = document(
  'problemes-vehicule',
  famille,
  {},
  {},
  {
    edit: { niche: { categories: { problemesVehicule: 'entries' } } },
  },
  { rangee, deDeTirage: true },
);

export const schema = doc.schema;
export const meta = doc.meta;

export const exposition = doc.exposition;
