import { z } from 'zod';
import { nommerChamps } from './meta';

/** Le guet d'un navire sur une route de mer : la rangée des Distances d'échappement (`poursuite.escapeDistances`) où sa proie le sème, la Distance où elle
 *  part, surprise ou l'ayant repéré, et les Rounds d'une manche. MDG 65 l.5-19 ; MyEdO/game#8024 */
export const guetEnMerSchema = nommerChamps(z.strictObject({
  echappement: z.string(),
  surprise: z.number().int().min(1),
  reperee: z.number().int().min(1),
  rounds: z.number().int().min(1),
}), {
  echappement: { label: 'Distance d’échappement', hint: 'Rangée des Distances d’échappement' },
  surprise: { label: 'Distance de départ, proie surprise' },
  reperee: { label: 'Distance de départ, navire repéré' },
  rounds: { label: 'Rounds par manche' },
});
