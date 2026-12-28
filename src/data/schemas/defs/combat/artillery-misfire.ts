import { nommerChamps, metaDesChamps } from '../../grammaire/meta';
/** AA 10 l.270-277 */
import { z } from 'zod';
import { document } from '../../grammaire/document';
import { tirPerduSchema } from '../../grammaire/incidentDeTir';
import { plageSchema } from '../../grammaire/valeurs/plages';

export const file = 'artillery-misfire.json';
export const famille = 'config';

export const rangee = nommerChamps(z.strictObject({
  ...plageSchema.shape,
  id: z.string(),
  label: z.string(),
  localisation: z.enum(['brasPrincipal', 'random']),

  perSalveIndex: z.boolean(),

  destroyed: z.boolean(),

  /** AA 10 l.277 ; EW 19 l.102 */
  strayFire: tirPerduSchema.optional(),
  note: z.string(),
}), {
  ...metaDesChamps(plageSchema, { exigees: true }),
  id: { label: 'identifiant' },
  label: { label: 'libellé' },
  localisation: { label: 'localisation' },
  perSalveIndex: { label: 'indice dans la salve' },
  destroyed: { label: 'destruction' },
  strayFire: { label: 'tir errant' },
  note: { label: 'note' },
});

const doc = document(
  'artillery-misfire',
  famille,
  {},
  {},
  {
    edit: { niche: { categories: { artilleryMisfire: 'entries' } } },
  },
  { rangee, deDeTirage: true },
);

export const schema = doc.schema;
export const meta = doc.meta;

export const exposition = doc.exposition;
