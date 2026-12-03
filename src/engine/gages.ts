/** LDB 75 l.5 ; CRB 101 l.13 ; MyEdO/game#5222 */
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { regle, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDu } from './catalogueDu';
import { dayIndex, semainesCompletes } from './clock';
import { fromBrass, statusBudgetBrass, type Money } from './money';
import { actorStatus, type PorteurDeStatut } from './social';

/** CRB 101 l.13 */
const TRAVAUX_RAPIDES_PAR_SEMAINE = 24;

/** La semaine de gages de `c`, relue à son Statut du moment, à la part `gages-taux-pct` du barème. LDB 75 l.5 ; CRB 101 l.13 */
export function gagesHebdo(c: PorteurDeStatut, cat: Catalogue = catalogueDuProcessus()): Money {
  const { tier, standing } = actorStatus(c, cat);
  return fromBrass(Math.round(TRAVAUX_RAPIDES_PAR_SEMAINE * statusBudgetBrass(tier, standing) * regle('gages-taux-pct', cat) / 100));
}

/** La semaine en cours à l'horloge `gameTime` (`semainesCompletes`). */
export const semaineCourante = (s: { gameTime: number; catalogue?: Catalogue }): number => semainesCompletes(dayIndex(s.gameTime), catalogueDu(s));
