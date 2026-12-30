import { nommerChamps } from '../../grammaire/meta';
/** LDB 06 l.280-469 ; NADJ 51 l.57, l.80, l.112 ; ADE II 08 l.177, l.214, l.226 */
import { z } from 'zod';
import { document } from '../../grammaire/document';
import { recordDIds } from '../../grammaire/ref';

export const file = 'details.json';
export const famille = 'config';

const detailTextSchema = nommerChamps(z.strictObject({
  all: z.string(),
  /** Surcharges par race, partielles : un texte d'aide ne couvre que les races qu'il nomme. */
  bySpecies: recordDIds('race', z.string()),
}), { all: { label: 'toutes les espèces' }, bySpecies: { label: 'par espèce' } });

const doc = document(
  'details',
  famille,
  {
    texts: nommerChamps(z.strictObject({
      nom: detailTextSchema,
      age: detailTextSchema,
      taille: detailTextSchema,
    }), {
      nom: { label: 'nom' },
      age: { label: 'âge' },
      taille: { label: 'taille' },
    }),
  },
  {
    texts: { label: 'Textes d’aide', hint: 'Aides affichées à la création : Nom, Âge, Taille' },
  },
  { codex: { keys: ['details'] }, edit: { object: 'unique' } },
);

export const schema = doc.schema;
export const meta = doc.meta;

export const exposition = doc.exposition;
