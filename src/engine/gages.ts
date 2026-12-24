/** LDB 75 l.5 ; CRB 101 l.13 ; MyEdO/game#5222 */
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe, regle, type Catalogue } from '../data/schemas/catalogue/catalogue';
import type { FrancTireur } from '../data/schemas/grammaire/reference';
import { BOURSE_TRAPPING_ID } from './bourse';
import { catalogueDu } from './catalogueDu';
import { dayIndex, semainesCompletes } from './clock';
import { fromBrass, statusBudgetBrass, toBrass, type Money, type Status } from './money';
import type { Combatant, ItemInstance } from './types';

/** CRB 101 l.13 */
const TRAVAUX_RAPIDES_PAR_SEMAINE = 24;

/** La semaine de gages d'un engagé au Statut `statut`, à la part `gages-taux-pct` du barème. LDB 75 l.5 ; CRB 101 l.13 */
export function gagesHebdo({ tier, standing }: Status, cat: Catalogue = catalogueDuProcessus()): Money {
  return fromBrass(Math.round(TRAVAUX_RAPIDES_PAR_SEMAINE * statusBudgetBrass(tier, standing) * regle('gages-taux-pct', cat) / 100));
}

/** La semaine en cours à l'horloge `gameTime` (`semainesCompletes`). */
export const semaineCourante = (s: { gameTime: number; catalogue?: Catalogue }): number => semainesCompletes(dayIndex(s.gameTime), catalogueDu(s));

/** Le franc-tireur qu'est `h` : l'embauche de la créature dont il est né (`Combatant.creatureId`) ; `undefined` : il n'en
 *  est pas un. Seul lecteur de ce statut. MyEdO/game#5215 */
export function francTireur(h: Pick<Combatant, 'creatureId'>, cat: Catalogue): FrancTireur | undefined {
  const embauche = entreeDe('creatures', h.creatureId, cat)?.embauche;
  return embauche && 'refuse' in embauche ? embauche : undefined;
}

/** Ce que coûte l'engagé `h` au Statut `statut` : sa semaine, celle que fixe sa fiche de franc-tireur ou celle de son Statut
 *  (`gagesHebdo`), et la prime d'un franc-tireur, en semaines de ces gages, due une fois, à l'engagement. LDB 75 l.5 ; MyEdO/game#5215 */
export function contratDe(h: Pick<Combatant, 'creatureId'>, statut: Status, cat: Catalogue): { semaine: Money; prime?: Money } {
  const franc = francTireur(h, cat);
  const semaine = franc?.weekly ?? gagesHebdo(statut, cat);
  return { semaine, ...(franc?.semaines && { prime: fromBrass(toBrass(semaine) * franc.semaines) }) };
}

/** L'objet `item` est-il au franc-tireur `h` qui le porte, et ne le quitte pas : son équipement propre
 *  (`ItemInstance.propreAuFranc`) ou sa Bourse ; faux pour ce qu'on lui a confié ou qu'il a ramassé, et pour tout autre
 *  porteur. MyEdO/game#5215 */
export const estIncessible = (h: Combatant, item: Pick<ItemInstance, 'trappingId' | 'propreAuFranc'>, cat: Catalogue): boolean =>
  !!francTireur(h, cat) && (!!item.propreAuFranc || item.trappingId === BOURSE_TRAPPING_ID);
