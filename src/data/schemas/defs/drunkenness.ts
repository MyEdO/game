import { nommerChamps, metaDesChamps } from '../grammaire/meta';
import { META_PROSE, proseAdressable } from '../grammaire/prose';
/** LDB 09 l.475-485 ; CRB 028 l.212-224. */
import { z } from 'zod';
import { document } from '../grammaire/document';
import { executeesDe, flowSchema } from '../grammaire/mecanique';
import { enumNomme, plageSchema } from '../grammaire/valeurs';

/** Les 5 issues du Tableau d'Ivresse, affichées par la fiche de la rangée. */
export const drunkennessOutcomeSchema = enumNomme({
  bravoure: 'Bravoure du Marienburgher',
  ami: 'Meilleur ami',
  staggering: 'La pièce tourne',
  belligerent: 'Tous, un par un',
  blackout: 'Trou noir (gueule de bois)',
});

export const file = 'drunkenness.json';
export const famille = 'config';

/** Un palier du 1d10 : `outcome` = id de l'ISSUE tirée, `ops` = la mécanique exécutable, posée sous l'effet d'Ivresse. */
export const rangee = nommerChamps(proseAdressable(z.strictObject({
  ...plageSchema.shape,
  id: z.string(),
  label: z.string(),
  outcome: drunkennessOutcomeSchema,
  ops: executeesDe().optional(),
}), { type: 'drunkenness', exigeProse: false }), {
  ...metaDesChamps(plageSchema, { exigees: true }),
  id: { label: 'identifiant' },
  label: { label: 'libellé' },
  outcome: { label: 'issue' },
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
