import { nommerChamps } from '../grammaire/meta';
/** LDB 05 l.596-787 ; NADJ 15 l.57, l.80, l.112 ; ADE II 02 l.278, l.315, l.327 */
import { z } from 'zod';
import { document } from '../grammaire/document';
import { raceKeySchema } from '../grammaire/valeurs';

export const file = 'details.json';
export const famille = 'config';

const detailTextSchema = nommerChamps(z.strictObject({
  all: z.string(),
  /** Surcharges PAR ESPÈCE, colonne `raceKeySchema` (id stable, #313) — partiel : un texte d'aide
   *  ne couvre que les races qu'il nomme (7 pour les noms, 6 pour l'âge, 2 pour la taille, 0 pour
   *  les Ambitions). */
  bySpecies: z.partialRecord(raceKeySchema, z.string()),
}), { all: { label: 'toutes les espèces' }, bySpecies: { label: 'par espèce' } });

const doc = document(
  'details',
  famille,
  {
    texts: nommerChamps(z.strictObject({
      nom: detailTextSchema,
      age: detailTextSchema,
      taille: detailTextSchema,
      ambitionShort: detailTextSchema,
      ambitionLong: detailTextSchema,
    }), {
      nom: { label: 'nom' },
      age: { label: 'âge' },
      taille: { label: 'taille' },
      ambitionShort: { label: 'ambition à court terme' },
      ambitionLong: { label: 'ambition à long terme' },
    }),
  },
  {
    texts: { label: 'Textes d’aide', hint: 'Aides affichées à la création : Nom, Âge, Taille, Ambitions' },
  },
  { codex: { keys: ['details'] }, edit: { object: 'unique' } },
);

export const schema = doc.schema;
export const meta = doc.meta;

export const exposition = doc.exposition;
