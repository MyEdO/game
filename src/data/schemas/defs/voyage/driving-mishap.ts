import { nommerChamps, metaDesChamps } from '../../grammaire/meta';
import { META_PROSE, proseAdressable } from '../../grammaire/prose';
/** LDB 09 l.140-149. */
import { z } from 'zod';
import { document } from '../../grammaire/document';
import { enumNomme } from '../../grammaire/valeurs/enums';
import { plageSchema } from '../../grammaire/valeurs/plages';

/** Les 4 issues du tableau. */
export const drivingMishapOutcomeSchema = enumNomme({
  harness: 'Harnais cassé',
  jolt: 'Cahots de la route',
  wheel: 'Roue brisée',
  crash: 'Essieu cassé (Accidenté)',
});

export const file = 'driving-mishap.json';
export const famille = 'config';

/** Une rangée du 1d10 : `outcome` = identifiant de l'ISSUE tirée. */
export const rangee = nommerChamps(proseAdressable(z.strictObject({
  ...plageSchema.shape,
  id: z.string(),
  label: z.string(),
  outcome: drivingMishapOutcomeSchema,
}), { type: 'driving-mishap', exigeProse: true }), {
  ...metaDesChamps(plageSchema, { exigees: true }),
  id: { label: 'identifiant' },
  label: { label: 'libellé' },
  outcome: { label: 'issue' },
  ...META_PROSE,
});

const doc = document(
  'driving-mishap',
  famille,
  {},
  {},
  {
    edit: { niche: { categories: { drivingMishap: 'entries' } } },
  },
  { rangee, deDeTirage: true },
);

export const schema = doc.schema;
export const meta = doc.meta;

export const exposition = doc.exposition;
