/** LDB 75 l.5 ; CRB 101 l.13 ; MyEdO/game#5222 */
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { dayIndex, semainesCompletes } from './clock';
import { fromBrass, statusBudgetBrass, type Money } from './money';
import { rule } from './policy';
import { actorStatus, type PorteurDeStatut } from './social';

/** CRB 101 l.13 */
const TRAVAUX_RAPIDES_PAR_SEMAINE = 24;

/** La semaine de gages de `c`, relue à son Statut du moment, à la part `gages-taux-pct` du barème. LDB 75 l.5 ; CRB 101 l.13 */
export function gagesHebdo(c: PorteurDeStatut): Money {
  const { tier, standing } = actorStatus(c);
  return fromBrass(Math.round(TRAVAUX_RAPIDES_PAR_SEMAINE * statusBudgetBrass(tier, standing) * rule('gages-taux-pct') / 100));
}

/** La semaine en cours à l'horloge `gameTime` (`semainesCompletes`). */
export const semaineCourante = (s: { gameTime: number; catalogue?: Catalogue }): number => semainesCompletes(dayIndex(s.gameTime), s.catalogue);
