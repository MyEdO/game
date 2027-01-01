import { nommerChamps, metaDesChamps } from '../../grammaire/meta';
/** LDB 14 l.140-149. */
import { z } from 'zod';
import { document } from '../../grammaire/document';
import { couvertureDuDeDuDocument, plageSchema } from '../../grammaire/valeurs/plages';
import { deDeTirageSchema } from '../../grammaire/valeurs/des';
import { enumNomme } from '../../grammaire/valeurs/enums';
import type { DiceSpec } from '../../../../engine/dice';

export const file = 'dispersion.json';
export const famille = 'config';

/** L'origine du décalage d'une rangée. */
export const depuisSchema = enumNomme({
  lanceur: 'Lanceur',
  cible: 'Cible',
});

const decalage = z.union([z.literal(-1), z.literal(0), z.literal(1)]);

export const rangee = nommerChamps(z.strictObject({
  ...plageSchema.shape,
  id: z.string(),
  depuis: depuisSchema,
  dx: decalage,
  dy: decalage,
}), {
  ...metaDesChamps(plageSchema, { exigees: true }),
  id: { label: 'identifiant' },
  depuis: { label: 'depuis' },
  dx: { label: 'décalage en x' },
  dy: { label: 'décalage en y' },
});

const doc = document(
  'dispersion',
  famille,
  {
    /** LDB 14 l.149 */
    distance: deDeTirageSchema,
  },
  { distance: { label: 'Distance (m)', hint: 'Jusqu’où ce qui se disperse tombe de sa cible' } },
  {
    edit: { niche: { categories: { dispersion: 'entries' } } },
  },
  {
    rangee,
    deDeTirage: true,
    affinerDataset: couvertureDuDeDuDocument<{ id: string; die: DiceSpec; entries: z.output<typeof rangee>[] }>(file, (r) => `la rangée « ${r.id} » (${r.min}-${r.max})`),
  },
);

export const schema = doc.schema;
export const meta = doc.meta;

export const exposition = doc.exposition;
