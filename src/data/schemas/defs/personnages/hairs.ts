/** LDB 06 l.442 */
import { document, sousTirage } from '../../grammaire/document';

export const file = 'hairs.json';
export const famille = 'config';

const doc = document(
  'hairs',
  famille,
  { tirage: sousTirage },
  { tirage: { label: 'Tirage', hint: 'Dé du tableau de couleur des cheveux, commun aux races ; les rangées vivent dans le document de chaque race' } },
  { codex: { keys: ['hairs'] }, edit: { object: 'unique' } },
);

export const schema = doc.schema;
export const meta = doc.meta;

export const exposition = doc.exposition;
