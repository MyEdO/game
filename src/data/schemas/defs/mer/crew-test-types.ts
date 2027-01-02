import { nommerChamps } from '../../grammaire/meta';
/** MDG 71-77. */
import { z } from 'zod';
import { document } from '../../grammaire/document';
import { foyerDeRegleSchema } from '../../grammaire/valeurs/enjeu';
import { sourceRefSchema } from '../../grammaire/valeurs/source';
import { tirageSchema } from '../../grammaire/valeurs/des';
import { listeCle } from '../../grammaire/collection-cle';
import { ref, refs } from '../../grammaire/ref';

export const file = 'crew-test-types.json';
export const famille = 'config';

const doc = document(
  'crew-test-types',
  famille,
  {
  types: listeCle(
    nommerChamps(z.strictObject({
      id: z.string(),
      label: z.string(),
      roles: refs('crewRole'),
      essential: ref('crewRole'),
      /** MDG 71-77. */
      rule: foyerDeRegleSchema.optional(),
      /** MDG 73 l.55. */
      moraleOnNegativeDR: z.boolean().optional(),
      /** MSRC 39 l.65/135. */
      steering: z.boolean().optional(),
      /** MDG 73 l.45. */
      heuresParTest: tirageSchema.optional(),
      source: sourceRefSchema,
    }), {
      id: { label: 'identifiant' },
      label: { label: 'libellé' },
      roles: { label: 'rôles' },
      essential: { label: 'rôle essentiel' },
      rule: { label: 'règle' },
      moraleOnNegativeDR: { label: 'moral sur DR négatifs' },
      steering: { label: 'gouverne' },
      heuresParTest: { label: 'heures par Test' },
      source: { label: 'source' },
    }),
    'id',
    // L'espace des types : le `crewTestType` d'un Test de Flow (`flowTestSchema`) y résout AU PARSE ; celui d'une
    // infestation, dans la sous-liste `heuresParTest` (`testFixeDEquipageSchema`).
    { espace: { marqueurs: ['heuresParTest'] } },
  ),
  /** MDG 72 l.50. */
  manqueDeBras: nommerChamps(z.strictObject({ dr: z.number().int().nonpositive(), tranchePct: z.number().int().positive().max(100) }), {
    dr: { label: 'DR', hint: 'Ce que perd le Test d’un petit équipage, ou celui d’un grand navire à chaque tranche' },
    tranchePct: { label: 'Tranche d’un grand navire (%)', hint: 'La part de l’équipage requis qui manque' },
  }),
  },
  {
    types: {
      label: "Types de Test d'équipage",
      hint: 'Rôles contributeurs, rôle essentiel (DR double), règle associée et effets (ex. Rude épreuve, Manœuvre)',
    },
    manqueDeBras: { label: 'Manque de bras', hint: 'Ce que coûte un équipage sous son minimum' },
  },
  {
    edit: { niche: { categories: { crewTestTypes: 'types' } } },
  },
);

export const schema = doc.schema;
export const meta = doc.meta;

export const exposition = doc.exposition;
