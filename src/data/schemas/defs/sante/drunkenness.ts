import { nommerChamps, metaDesChamps } from '../../grammaire/meta';
import { META_PROSE, proseAdressable } from '../../grammaire/prose';
/** LDB 09 l.473-483 ; CRB 028 l.212-224. */
import { z } from 'zod';
import { document } from '../../grammaire/document';
import { executeesDe, flowSchema } from '../../grammaire/mecanique/opsRecursives';
import { drunkennessOutcomeSchema } from '../../grammaire/valeurs/enums';
import { charKeySchema } from '../../grammaire/valeurs/profil';
import { plageSchema } from '../../grammaire/valeurs/plages';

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
  {
    gueuleDeBois: flowSchema,
    characteristics: z.array(charKeySchema).min(1),
    malusParEchec: z.number().int().negative(),
    echecsComptes: z.number().int().min(1),
    /** CRB 028 l.212 */
    echecQuiEnivre: z.number().int().negative().optional(),
    /** CRB 028 l.214 */
    heuresApresBoire: z.number().int().positive().optional(),
  },
  {
    characteristics: { label: 'Caractéristiques', hint: 'Celles que pénalise un Test de Résistance à l’alcool échoué' },
    malusParEchec: { label: 'Malus par échec' },
    echecsComptes: { label: 'Échecs comptés', hint: 'Au-delà, le malus ne croît plus' },
    echecQuiEnivre: { label: 'Échec qui enivre (DR)', hint: 'Le DR où un seul verre raté suffit' },
    heuresApresBoire: { label: 'Durée après le dernier verre (heures)' },
    gueuleDeBois: { label: 'Gueule de bois', hint: 'Jouée sur le porteur à la fin de son Ivresse d’alcool' },
  },
  {
    edit: { niche: { categories: { drunkenness: 'entries' } } },
  },
  { rangee, deDeTirage: true, variantes: ['source', 'desc', 'descRef', 'maison', 'entries', 'gueuleDeBois', 'echecQuiEnivre', 'heuresApresBoire'] },
);

export const schema = doc.schema;
export const meta = doc.meta;
export const VARIANT_RESOLVED_FIELDS = doc.variantes;

export const exposition = doc.exposition;
export const cles = doc.cles;
