/**
 * LA SEULE GUÉRISON d'un porteur : l'attaque qui lui rend ses Blessures, et les Traits qui les lui rendent aussi. Lue par
 * `guerisonReservee` (`engine/healing.ts`). LDB 85 l.421 ; CRB 115 l.366 ; CRB 108 l.395, l.403
 */
import { z } from 'zod';
import { nommerChamps } from './meta';
import { ref, refs } from './ref';
import { structureDuDomaine } from './interne/domaine';

export const seuleGuerisonSchema = structureDuDomaine(nommerChamps(z.strictObject({
  manoeuvre: ref('maneuver'),
  saufDe: refs('trait').optional(),
}), {
  manoeuvre: { label: 'par l’attaque' },
  saufDe: { label: 'et par les Traits' },
}), { raison: 'la seule guérison d’un porteur, que seul un Trait compose', ticket: 7378 });
