import type { z } from 'zod';
import type { partyWhoSchema } from '../data/schemas/grammaire/mecanique/conditions';

/** Le quantificateur d'une liste de membres (`partyWhoSchema`). */
export type Quantificateur = z.output<typeof partyWhoSchema>;

/** Les `membres` satisfont-ils `pred` au quantificateur `who` : l'un d'eux (`any`), plus de la moitié (`majorite`), ou tous
 *  (`all`) ; faux sans membre. DPG 22 l.7, l.59 */
export function auQuantificateur<T>(who: Quantificateur, membres: readonly T[], pred: (m: T) => boolean): boolean {
  if (who === 'any') return membres.some(pred);
  if (who === 'all') return membres.length > 0 && membres.every(pred);
  return 2 * membres.filter(pred).length > membres.length;
}
