/** VDM 02 l.198, l.205-215 ; CRB 070 l.77-91 */
import { document } from '../../grammaire/document';
import { suiteDesEntrees } from '../../grammaire/cle-d-espace';
import { rangeeDeSurincantationSchema } from '../../grammaire/incantation';

export const file = 'surincantation.json';
export const famille = 'entite';
export const rangee = rangeeDeSurincantationSchema;

/** Catégorie Codex de chaque table → son id, dans l'ordre de la donnée. */
const CATEGORIES = { surincantation: 'surincantation', surincantationCrb: 'surincantation-crb' } as const;

const doc = document(
  'surincantation',
  famille,
  {},
  {},
  {
    edit: { niche: { categories: Object.fromEntries(Object.entries(CATEGORIES).map(([categorie, id]) => [categorie, suiteDesEntrees(id)])) } },
  },
  { rangee },
);

export const schema = doc.schema;
export const meta = doc.meta;
export const exposition = doc.exposition;
