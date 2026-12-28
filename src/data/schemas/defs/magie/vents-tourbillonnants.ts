import { nommerChamps, metaDesChamps } from '../../grammaire/meta';
/** LDB 46 l.183-190 */
import { z } from 'zod';
import { document } from '../../grammaire/document';
import { plageSchema } from '../../grammaire/valeurs/plages';
import { listeSansCle } from '../../grammaire/liste-sans-cle';
import { effetsSurLesPorteursSchema } from '../../grammaire/porteursDUnTrait';

export const file = 'vents-tourbillonnants.json';
export const famille = 'config';

/** Une rangée du 1d10 : `mod` = modificateur d'Incantation. */
export const rangee = nommerChamps(z.strictObject({
  ...plageSchema.shape,
  id: z.string(),
  mod: z.number(),
  label: z.string(),
  /** SWC 06 l.69-79 */
  effects: listeSansCle(z.array(effetsSurLesPorteursSchema)).optional(),
}), {
  ...metaDesChamps(plageSchema, { exigees: true }),
  id: { label: 'Identifiant' },
  mod: { label: 'Modificateur' },
  label: { label: 'Libellé' },
  effects: { label: 'Effets sur les porteurs d’un Trait', hint: 'Joués à chaque tirage, à la place de ceux du tirage précédent' },
});

const doc = document(
  'vents-tourbillonnants',
  famille,
  {},
  {},
  {
    edit: { niche: { categories: { ventsTourbillonnants: 'entries' } } },
  },
  { rangee, deDeTirage: true },
);

export const schema = doc.schema;
export const meta = doc.meta;

export const exposition = doc.exposition;
