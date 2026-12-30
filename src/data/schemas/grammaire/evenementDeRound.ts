/** Un évènement d'une rencontre à l'ouverture d'un Round (`EncounterDef.auRound`, `defs-scenes/scene.ts`). MyEdO/game#5211 */
import { z } from 'zod';
import { sceneFlowSchema } from '../defs-scenes/effets';
import { conditionSchema } from './mecanique/conditions';
import { nommerChamps } from './meta';

/** Le Flow joué à l'ouverture du Round `round`, sous sa condition `when`. */
export const evenementDeRoundSchema = nommerChamps(z.strictObject({
  round: z.number().int().min(1),
  when: conditionSchema.optional(),
  flow: sceneFlowSchema,
}), {
  round: { label: 'Round' },
  when: { label: 'condition' },
  flow: { label: 'enchaînement', transparent: true },
});
