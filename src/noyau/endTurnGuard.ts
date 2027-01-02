import type { Combatant } from '../engine/types';
import type { BattleState } from './etatDeBataille';
import type { PendingCleave } from './pendings/attaque';
import type { RaisonDuRefus } from '../engine/raisonsDuRefus';
import { groupAdvantage } from '../engine/advantagePool';
import { canTakeAction } from '../engine/porteeDUnTest';
import { focalisationRompueParLeTour, reserveAEvacuer } from '../engine/magic';
import { casesParcourues } from './mount';
import { passiveMods } from '../engine/trauma';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';

// GARDE-FOU « TOUR GÂCHÉ » (spec HUD combat §1c-bis, COIN) — module FEUILLE : finir son tour avec
// l'Action INTACTE demande DEUX gestes. La POLITIQUE est celle de l'entrée de registre `fin-de-tour`
// (`actionRegistry`), franchie par la plaque de sortie de la console COMME par la touche ; l'armement
// vit dans le combat (`battle.endTurnArmed`), donc il est répliqué et il se LIT à l'écran.
/**
 * EMPREINTE de l'économie du tour EN COURS : Round, rang du tour, cases parcourues, Action prise, Actions de plus prises.
 * Support de l'armement du garde-fou de fin de tour (ci-dessous) : tout geste qui touche à l'économie
 * (un pas, l'Action, l'annulation d'un déplacement, le passage au combattant suivant) change
 * l'empreinte — l'armement devient caduc PAR CONSTRUCTION, sans remise à zéro dispersée à chaque site.
 * Seule exception nécessaire : `annulerLeDeplacement`, INVERSE unique de l'économie, RESTAURE une empreinte
 * déjà vue et désarme donc explicitement (`combat/gestes/tour.ts`, `endTurnArmed: undefined`).
 */
export function turnEconomyStamp(b: BattleState): string {
  return `${b.round}|${b.turn}|${casesParcourues(b)}|${b.acted ? 1 : 0}|${b.actionsDePlus ?? 0}`;
}

/** L'Action est-elle PRISE pour le tour ? — `battle.acted`, sauf sous une chaîne de balayage qui porte
 *  la restitution d'une gratuite (`PendingCleave.restitution`, LDB 85 l.43, LDB 21 l.33) : la chaîne
 *  rendra `prevActed` à sa fermeture (`rendreLAction`), c'est donc l'état vrai du tour. Source UNIQUE du compteur
 *  d'Action de la console et du garde-fou ci-dessous. */
export function actionPrise(battle: BattleState, pendingCleave: PendingCleave | null): boolean {
  return pendingCleave?.restitution ? rendreLAction(battle, pendingCleave.restitution.prevActed).acted : battle.acted;
}

/** `battle`, l'Action du Tour remise à ce qu'elle était avant un coup qui ne la prend pas (`avant`) ; perdue entre-temps
 *  (`actionPerdue`), elle le reste, sans avoir été prise. LDB 85 l.43 ; LDB 21 l.33 ; LDB 41 l.76 */
export const rendreLAction = (battle: BattleState, avant: boolean): BattleState =>
  (battle.actionPerdue && !avant ? tenirLaReserve({ ...battle, acted: true }, 'actionPerdue') : { ...battle, acted: avant });

/** `battle`, l'Action du Tour perdue : prise avant pour autre chose, elle rompt encore la Focalisation, sauf quand un coup qui
 *  ne la prend pas la rend (`rendreLAction`). LDB 41 l.76 ; VDM 10 l.139 */
export const perdreLAction = (battle: BattleState): BattleState =>
  ({ ...(battle.acted ? battle : tenirLaReserve(battle, 'actionPerdue')), acted: true, actionPerdue: true });

/** `battle`, l'Action en cours ne rompant pas la Focalisation de l'actif, tenue `par` un Test de Focalisation ou l'Action
 *  perdue ; ce qu'une Action close a rompu le reste. VDM 10 l.139 ; CRB 070 l.59 */
export const tenirLaReserve = (battle: BattleState, par: 'focalisation' | 'actionPerdue'): BattleState =>
  ({ ...battle, reserveTenue: battle.reserveTenue === 'rompue' || (battle.reserveTenue && par === 'actionPerdue') ? battle.reserveTenue : par });

/** `battle`, l'Action de l'actif close et une de plus libre : prise pour autre chose, elle a rompu sa Focalisation, quoi que
 *  fasse la suivante. ADE II 21 l.236 ; VDM 10 l.139 */
export const ouvrirLActionDePlus = (active: Combatant, battle: BattleState, cat: Catalogue): BattleState => ({
  ...battle, acted: false, actionsDePlus: (battle.actionsDePlus ?? 0) + 1,
  reserveTenue: focalisationRompueParLeTour(active, battle.acted, battle.reserveTenue, cat) ? 'rompue' : reserveAEvacuer(active, cat) ? undefined : battle.reserveTenue,
});

/** L'Action de `active` prise, et non perdue, un passif lui en offre-t-il une de plus à ce Round ? ADE II 21 l.236 ; LDB 41 l.76 ; LDB 50 l.81 */
export function actionDePlusOfferte(active: Combatant, battle: BattleState, cat: Catalogue): boolean {
  const offertes = passiveMods(active, cat).filter(({ op }) => op.op === 'actionSupplementaire' && !op.quoi && !op.immediate && (op.round ?? battle.round) === battle.round).length;
  return battle.acted && !battle.actionPerdue && battle.actionsImmediates?.reprise === undefined && offertes > (battle.actionsDePlus ?? 0) - (battle.actionAchetee ? 1 : 0) && canTakeAction(active, cat);
}

/** Pourquoi `active` ne peut-il acheter une Action à la réserve d'Avantage (hors de son prix) ; `null`, il le peut : l'Action du Tour
 *  prise, une seule fois par Tour, en mode groupe. AA 84 l.37 */
export function refusDAcheterUneAction(battle: BattleState, active: Combatant, cat: Catalogue): RaisonDuRefus | null {
  if (!groupAdvantage(cat)) return { motif: 'avantageIndividuel' };
  if (battle.actionAchetee) return { motif: 'actionDejaAchetee' };
  if (!battle.acted) return { motif: 'actionIntacte' };
  return battle.actionPerdue || battle.actionsImmediates?.reprise !== undefined || !canTakeAction(active, cat) ? { motif: 'noExtraAction' } : null;
}

/** Finir le tour MAINTENANT gâcherait-il l'Action ? (elle est intacte et l'acteur peut encore agir, ou il en a une de plus à prendre) —
 *  prédicat UNIQUE du garde-fou : l'entrée de registre et la plaque de sortie de la console lisent le
 *  même, elles ne peuvent plus diverger. */
export function wastesAction(active: Combatant, battle: BattleState, pendingCleave: PendingCleave | null, cat: Catalogue): boolean {
  return (!actionPrise(battle, pendingCleave) && canTakeAction(active, cat)) || (!pendingCleave && actionDePlusOfferte(active, battle, cat));
}

/** Le 2ᵉ geste de fin de tour est-il ARMÉ pour l'économie COURANTE ? (`battle.endTurnArmed` porte
 *  l'empreinte posée par le 1er geste ; une empreinte périmée ne vaut rien). */
export function endTurnArmed(b: BattleState): boolean {
  return !!b.endTurnArmed && b.endTurnArmed === turnEconomyStamp(b);
}
