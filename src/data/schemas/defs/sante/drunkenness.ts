import { nommerChamps, metaDesChamps } from '../../grammaire/meta';
import { META_PROSE, proseAdressable } from '../../grammaire/prose';
/** LDB 09 l.473-483 ; CRB 028 l.212-224. */
import { z } from 'zod';
import { document } from '../../grammaire/document';
import { flowSchema } from '../../grammaire/mecanique/declarationsRecursives';
import { drunkennessOutcomeSchema } from '../../grammaire/valeurs/enums';
import { plageSchema } from '../../grammaire/valeurs/plages';
import { executeesDe } from '../../grammaire/mecanique/opsPorteuses';

export const file = 'drunkenness.json';
export const famille = 'config';

/** Un palier du 1d10 : `issue` = id de l'ISSUE tirée, `ops` = la mécanique exécutable, posée sous l'effet d'Ivresse. */
export const rangee = nommerChamps(proseAdressable(z.strictObject({
  ...plageSchema.shape,
  id: z.string(),
  label: z.string(),
  issue: drunkennessOutcomeSchema,
  ops: executeesDe().optional(),
}), { type: 'drunkenness', exigeProse: false }), {
  ...metaDesChamps(plageSchema, { exigees: true }),
  id: { label: 'identifiant' },
  label: { label: 'libellé' },
  issue: { label: 'issue' },
  ...META_PROSE,
  ops: { label: 'opérations' },
});

const doc = document(
  'drunkenness',
  famille,
  { gueuleDeBois: flowSchema },
  { gueuleDeBois: { label: 'Gueule de bois', hint: 'Jouée sur le porteur à la fin de son Ivresse d’alcool' } },
  {
    edit: { niche: { categories: { drunkenness: 'entries' } } },
  },
  { rangee, deDeTirage: true, variantes: ['source', 'desc', 'descRef', 'maison', 'entries', 'gueuleDeBois'] },
);

export const schema = doc.schema;
export const meta = doc.meta;
export const VARIANT_RESOLVED_FIELDS = doc.variantes;

export const exposition = doc.exposition;
export const cles = doc.cles;
