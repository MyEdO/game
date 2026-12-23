/** LDB 75 l.5 ; CRB 101 l.13 ; MyEdO/game#5222 */
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { regle, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDu } from './catalogueDu';
import { dayIndex, semainesCompletes } from './clock';
import { fromBrass, statusBudgetBrass, toBrass, type Money, type Status } from './money';

/** CRB 101 l.13 */
const TRAVAUX_RAPIDES_PAR_SEMAINE = 24;

/** La semaine de gages d'un engagé au Statut `statut`, à la part `gages-taux-pct` du barème. LDB 75 l.5 ; CRB 101 l.13 */
export function gagesHebdo({ tier, standing }: Status, cat: Catalogue = catalogueDuProcessus()): Money {
  return fromBrass(Math.round(TRAVAUX_RAPIDES_PAR_SEMAINE * statusBudgetBrass(tier, standing) * regle('gages-taux-pct', cat) / 100));
}

/** La semaine de gages d'un engagé au Statut `statut` à qui l'on a promis `promis` sous de cuivre : la plus haute des deux.
 *  LDB 75 l.5 ; valeur maison MyEdO/game#5602 */
export const gagesConvenus = (statut: Status, promis = 0, cat: Catalogue = catalogueDuProcessus()): Money =>
  fromBrass(Math.max(toBrass(gagesHebdo(statut, cat)), promis));

/** La semaine en cours à l'horloge `gameTime` (`semainesCompletes`). */
export const semaineCourante = (s: { gameTime: number; catalogue?: Catalogue }): number => semainesCompletes(dayIndex(s.gameTime), catalogueDu(s));
