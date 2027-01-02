import { nommerChamps } from '../../grammaire/meta';
/** LDB 06 l.408 */
import { z } from 'zod';
import { document } from '../../grammaire/document';

export const file = 'details.json';
export const famille = 'config';

const doc = document(
  'details',
  famille,
  {
    texts: nommerChamps(z.strictObject({ taille: z.string().min(1) }), { taille: { label: 'taille' } }),
  },
  {
    texts: { label: 'Textes d’aide', hint: 'Aides affichées à la création pour toute race qui n’a pas les siennes' },
  },
  { codex: { keys: ['details'] }, edit: { object: 'unique' } },
);

export const schema = doc.schema;
export const meta = doc.meta;

export const exposition = doc.exposition;
