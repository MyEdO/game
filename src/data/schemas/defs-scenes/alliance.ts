/** L'EFFET D'ALLIANCE d'une bataille à plusieurs camps, un membre de l'union `Effect` (`effets.ts`). MyEdO/game#5275 */
import { z } from 'zod';
import { nommerChamps } from '../grammaire/meta';
import { campSchema } from '../grammaire/valeurs/enums';

/** `camp` quitte ses alliés, puis s'allie au bloc de `avec`, ou se bat seul. MyEdO/game#5275 */
export const changerDeBlocSchema = nommerChamps(z.strictObject({ type: z.literal('changerDeBloc'), camp: campSchema, avec: campSchema.optional() }).superRefine((e, ctx) => {
  if (e.avec === e.camp) ctx.addIssue({ code: 'custom', path: ['avec'], message: 'un camp ne s’allie pas à lui-même' });
}), { type: { label: 'type' }, camp: { label: 'camp' }, avec: { label: 'nouvel allié', hint: 'Absent : il se bat seul' } });
