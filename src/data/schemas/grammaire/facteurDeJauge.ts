/** Le facteur d'une jauge (`jauges.json`, `src/engine/jauges.ts`). MDG 74 l.13 */
import { z } from 'zod';
import { conditionDuPorteurSchema } from './campagne';
import { nommerChamps } from './meta';
import { effetSigneSchema } from './valeurs/des';
import { sourceRefSchema } from './valeurs/source';

/** Ce qui déplace une jauge. */
export const facteurDeJaugeSchema = nommerChamps(z.strictObject({
  id: z.string().min(1),
  label: z.string().min(1),
  effet: effetSigneSchema,
  groupe: z.string().min(1).optional(),
  /** SWC 03 l.410 ; HEPG 46 l.83 */
  aBord: nommerChamps(z.strictObject({ when: conditionDuPorteurSchema, min: z.number().int().min(1) }), {
    when: { label: 'Condition de l’occupant' },
    min: { label: 'Effectif minimal' },
  }).optional(),
  source: sourceRefSchema,
}), {
  id: { label: 'Identifiant' },
  label: { label: 'Libellé' },
  effet: { label: 'Effet' },
  groupe: { label: 'Groupe non cumulatif', texte: { regime: 'technique' } },
  aBord: { label: 'Compté tant qu’il y a, à bord' },
  source: { label: 'Source' },
});
