import { nommerChamps, metaDesChamps } from '../../grammaire/meta';
/** AA 76 l.7, AA 77 l.24 */
import { z } from 'zod';
import { document } from '../../grammaire/document';
import { coupAuxOccupantsSchema } from '../../grammaire/coupAuxOccupants';
import { enumNomme } from '../../grammaire/valeurs/enums';
import { couvertureDeclareeDuDe } from '../../grammaire/couverture-table';
import { plageOuverteSchema } from '../../grammaire/valeurs/plages';

export const file = 'structure-criticals.json';
export const famille = 'config';

export const rangee = nommerChamps(z.strictObject({
  ...plageOuverteSchema.shape,
  id: z.string(),
  label: z.string(),
  /** Blessures supplémentaires de la Structure (0 = Triviale ; null = détruite). */
  blessures: z.number().nullable(),
  trivial: z.boolean().optional(),
  destroyed: z.boolean().optional(),
  victimes: z.array(coupAuxOccupantsSchema).min(1).optional(),
  /** AA 77 l.30, l.34 */
  couvertPerdu: enumNomme({ unCran: 'Un cran', tout: 'Tout' }).optional(),
  /** La Limite d'Encombrement tombe de moitié : la pièce qui la dépasse chute, hors service. AA 77 l.33 */
  limiteReduite: z.literal(true).optional(),
  note: z.string(),
}), {
  ...metaDesChamps(plageOuverteSchema, { exigees: true }),
  id: { label: 'Identifiant' },
  label: { label: 'Libellé' },
  blessures: { label: 'Blessures' },
  trivial: { label: 'Trivial' },
  destroyed: { label: 'Détruit' },
  victimes: { label: 'Personnages atteints' },
  couvertPerdu: { label: 'Couvert perdu' },
  limiteReduite: { label: 'Limite d’Encombrement réduite de moitié' },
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
    // AA 77 l.24-35.
    affinerEntree: couvertureDeclareeDuDe(file, () => 'ouverte'),
  },
);

export const schema = doc.schema;
export const meta = doc.meta;

export const exposition = doc.exposition;
