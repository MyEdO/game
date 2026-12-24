import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { totalDuDe } from './dice';
import { echeanceTombee, traumaAvecConvalescence, type SequelleNeuve } from './trauma';
import type { HitLocation } from './types';

/** Le Bonus d'Endurance du blessé et le 1d10 tombé de sa fracture. */
export interface Convalescence { be: number; d10?: number }

/** La séquelle de fiche `id`, son échéance tombée. LDB 18 l.202, l.222 */
export function traumaAuxDes(id: string, { be, d10 = 5 }: Convalescence, location?: HitLocation, cat?: Catalogue): SequelleNeuve {
  const t = traumaAvecConvalescence(id, be, location, cat);
  if (t.joursDus) echeanceTombee(t, totalDuDe(t.joursDus.de, d10));
  return t;
}
