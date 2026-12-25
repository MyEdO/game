/** LDB 75 l.5 ; CRB 101 l.13 ; AA 09 l.450-471 ; MyEdO/game#5222 */
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { regle, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { findEffectTableById } from '../data/schemas/catalogue/effectTables';
import { catalogueDu } from './catalogueDu';
import { dayIndex, semainesCompletes } from './clock';
import { fromBrass, statusBudgetBrass, toBrass, type Money, type Status } from './money';
import type { Combatant } from './types';

/** CRB 101 l.13 */
const TRAVAUX_RAPIDES_PAR_SEMAINE = 24;

/** L'id commun de la table et de la règle optionnelle de la Conscience professionnelle. AA 09 l.450-471 */
export const CONSCIENCE_PROFESSIONNELLE = 'conscience-professionnelle';

/** Ce que la Conscience professionnelle `rangee` d'un employé change à son travail ; rien sans rangée, ou règle éteinte.
 *  AA 09 l.450-471 */
export function conscienceDe(rangee: string | undefined, cat: Catalogue = catalogueDuProcessus()) {
  if (rangee === undefined || !regle(CONSCIENCE_PROFESSIONNELLE, cat)) return undefined;
  return findEffectTableById(CONSCIENCE_PROFESSIONNELLE, cat).entries.find((r) => r.id === rangee)?.conscience;
}

/** La semaine de gages d'un engagé au Statut `statut`, à la part `gages-taux-pct` du barème et à celle que demande sa
 *  Conscience professionnelle (la rangée `conscience`). LDB 75 l.5 ; CRB 101 l.13 ; AA 09 l.464, l.466 */
export function gagesHebdo({ tier, standing }: Status, cat: Catalogue = catalogueDuProcessus(), conscience?: string): Money {
  const part = (conscienceDe(conscience, cat)?.paiePct ?? 100) / 100;
  return fromBrass(Math.round(TRAVAUX_RAPIDES_PAR_SEMAINE * statusBudgetBrass(tier, standing) * part * regle('gages-taux-pct', cat) / 100));
}

/** La semaine de gages d'un engagé au Statut `statut` à qui l'on a promis `promis` sous de cuivre : la plus haute des deux.
 *  LDB 75 l.5 ; valeur maison MyEdO/game#5602 */
export const gagesConvenus = (statut: Status, promis = 0, cat: Catalogue = catalogueDuProcessus(), conscience?: string): Money =>
  fromBrass(Math.max(toBrass(gagesHebdo(statut, cat, conscience)), promis));
/** `h`, à la tête de sa compagnie, sans contrat (`Combatant.gages`) ; un détaché garde le sien. LDB 75 l.5 ; MyEdO/game#7018 */
export function sansSesGages(h: Combatant): Combatant {
  if (!h.gages || h.gages.detacheDe !== undefined) return h;
  const { gages: _fini, ...libre } = h;
  return libre;
}

/** La semaine en cours à l'horloge `gameTime` (`semainesCompletes`). */
export const semaineCourante = (s: { gameTime: number; catalogue?: Catalogue }): number => semainesCompletes(dayIndex(s.gameTime), catalogueDu(s));
