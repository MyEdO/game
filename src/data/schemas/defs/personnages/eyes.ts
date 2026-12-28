/** LDB 05 l.744 */
import { document, sousTirage } from '../../grammaire/document';

export const file = 'eyes.json';
export const famille = 'config';

const doc = document(
  'eyes',
  famille,
  { tirage: sousTirage },
  { tirage: { label: 'Tirage', hint: 'Dé du tableau de couleur des yeux, commun aux races ; les rangées vivent dans le document de chaque race' } },
  { codex: { keys: ['eyes'] }, edit: { object: 'unique' } },
);

export const schema = doc.schema;
export const meta = doc.meta;

export const exposition = doc.exposition;
