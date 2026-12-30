import { nommerChamps, metaDesChamps, variante } from '../../grammaire/meta';
/** AA 10 l.13/116 */
import { z } from 'zod';
import { document } from '../../grammaire/document';
import { couvertureDeclareeDuDe } from '../../grammaire/couverture-table';
import { plageOuverteSchema } from '../../grammaire/valeurs/plages';

export const file = 'structure-criticals.json';
export const famille = 'config';

export const rangee = nommerChamps(z.strictObject({
  ...plageOuverteSchema.shape,
  id: z.string(),
  label: z.string(),
  /** La case Blessures du tableau. AA 10 l.116-127 */
  blessures: z.union([variante('Blessures de plus', z.int().positive()), variante('Triviale', z.literal('triviale')), variante('Structure détruite', z.literal('detruite'))]),
  note: z.string(),
}), {
  ...metaDesChamps(plageOuverteSchema, { exigees: true }),
  id: { label: 'Identifiant' },
  label: { label: 'Libellé' },
  blessures: { label: 'Blessures' },
  note: { label: 'Note' },
});

const doc = document(
  'structure-criticals',
  famille,
  {},
  {},
  {
    edit: { niche: { categories: { structureCriticals: 'entries' } } },
  },
  {
    rangee,
    deDeTirage: true,
    // AA 10 l.116-127.
    affinerEntree: couvertureDeclareeDuDe(file, () => 'ouverte'),
  },
);

export const schema = doc.schema;
export const meta = doc.meta;

export const exposition = doc.exposition;
