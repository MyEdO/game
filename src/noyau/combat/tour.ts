import type { Jeu } from '../etat';
import type { BattleState } from '../etatDeBataille';
import { pointeurDeplace } from '../etatDeBataille';
import type { Get, Set as SetFn } from '../flowTypes';
import type { Combatant, ActiveEffect } from '../../engine/types';
import { evLines, prolonger } from '../combatLog';
import { strikesLast } from '../../engine/qualities/dispatch';
import { inBattleId } from '../monde/combatants';
import { garanti } from '../../lib/garanti';
import { isOutOfAction, retirerLEtat } from '../../engine/poseDesEtats';
import { stacks } from '../../engine/pionsDEtat';
import { ecoulerLeTourDe } from '../../engine/conditions';
import { defaireLeDeces } from '../../engine/fortune';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import type { CatalogueDeLaPartie } from '../machinerieDuNoyau';
import { catalogueDu } from '../../engine/catalogueDu';
import { aiDriven } from '../netOwnership';
import { agitEnHeros } from '../sieges';
import { refusDeDepenserLaDetermination } from '../determinationDuJet';
import { regleActive } from '../../data/schemas/catalogue/catalogue';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { isMerScene } from '../monde/scene';
import { insertByInitiative } from '../combatSetup';
import { estMeneeParSonPilote } from '../altitudeDuVol';
import { estUnAeronef } from '../../engine/airNavigation';
import { tomberDuCiel } from './vol';
import { refermer } from '../stateFields';
import { jouerLesFinsDEffet } from './testsSubis';
import { COND } from '../../engine/etatsNommes';

/** Fin des TÉLÉGRAPHES d'intention (`actorAim`, `actorMove`, `actorAoe`) — chacun appartient au GESTE de son
 *  AUTEUR : posé quand l'IA déclare son geste, effacé au SEAM où naît la ligne de journal de ce geste
 *  (`applyAttackResult`, entonnoir UNIQUE de résolution d'attaque — c'est cette ligne que le bandeau prend ensuite),
 *  à l'exécution du geste ou à son AVORTEMENT, et par son seul auteur (#1143, #3058). Tant
 *  qu'une fenêtre suspend le tour sans rien résoudre, il TIENT. Idempotents. */
export function clearActorAim(get: Get, set: SetFn, auteurId: string): void {
  if (get().actorAim?.fromId === auteurId) set(refermer('actorAim'));
}
export function clearActorMove(get: Get, set: SetFn, auteurId: string): void {
  if (get().actorMove?.id === auteurId) set(refermer('actorMove'));
}
export function clearActorAoe(get: Get, set: SetFn, auteurId: string): void {
  if (get().actorAoe?.casterId === auteurId) set(refermer('actorAoe'));
}
export function effacerLesTelegraphes(get: Get, set: SetFn, auteurId: string): void {
  clearActorAim(get, set, auteurId);
  clearActorMove(get, set, auteurId);
  clearActorAoe(get, set, auteurId);
}

/** L'état de TOUR de la bataille remis à neuf : SOURCE UNIQUE de tout début de Tour — le Tour suivant
 *  (`advanceTurn`), la pause de début de Round (`enterRoundStartPause`), le premier Tour du Round après les
 *  tirs d'interruption (`ouvrirLeRound`) et le `turn` de recette. Le site y ajoute ce qui
 *  lui est propre (index du Tour, Mouvement/Action déjà perdus, état de Round). Une valeur neuve par appel (`reachable`). */
export function etatDeTourNeuf(): Pick<BattleState, 'action' | 'teleportes' | 'selectedAttack' | 'selectedSpellId' | 'selectedSupportUid' | 'sortLibre' | 'magieDuTour' | 'movementUsed' | 'movedPreAction' | 'trajetDuTour' | 'acted' | 'balayagesDuTour'
  | 'reserveTenue' | 'actionPerdue' | 'engageAuDebutDuTour' | 'partiEnVol' | 'actionsDePlus' | 'actionAchetee' | 'loadoutSwapped' | 'stances' | 'reachable' | 'preview' | 'runBudget' | 'reserveDeMouvement' | 'moveDeFuite' | 'quittes' | 'fearGate' | 'moveSnapshot' | 'rupture'> {
  return {
    action: null, teleportes: undefined, selectedAttack: undefined, selectedSpellId: null, selectedSupportUid: undefined, sortLibre: undefined, magieDuTour: undefined, movementUsed: 0, movedPreAction: false, trajetDuTour: undefined, acted: false, balayagesDuTour: undefined,
    reserveTenue: undefined, actionPerdue: undefined, engageAuDebutDuTour: undefined, partiEnVol: undefined, actionsDePlus: undefined, actionAchetee: undefined,
    loadoutSwapped: false, stances: {}, reachable: new Map(), preview: null, runBudget: null, reserveDeMouvement: null, moveDeFuite: null, quittes: undefined, fearGate: null, moveSnapshot: null, rupture: undefined,
  };
}

/** L'ordre d'un Round tiré de l'ordre `base` : qui agit en dernier (Maladresse Oups! 21-40, arme Lente) rejeté en fin.
 *  LDB 62 l.329. */
export function ordreDuRound(base: string[], combatants: Combatant[], cat: Catalogue): string[] {
  const lastIds = combatants.filter((c) => c.actLastNextRound || strikesLast(c, cat)).map((c) => c.id);
  return [...base.filter((id) => !lastIds.includes(id)), ...base.filter((id) => lastIds.includes(id))];
}

/** L'ordre que le Round suivant jouera, tiré de l'ordre canonique (`baseOrder`) : un réordonnancement du Round courant
 *  (pré-emption, Maladresse) n'y survit pas (LDB 17 l.22-25). `null` sous la règle optionnelle
 *  `combat-relancer-initiative` (LDB 13 l.43) : il n'est pas encore tiré. */
export function ordreDuRoundSuivant(battle: Pick<BattleState, 'baseOrder' | 'order' | 'combatants'>, cat: Catalogue = catalogueDuProcessus()): string[] | null {
  return regleActive('combat-relancer-initiative', cat) ? null : ordreDuRound(battle.baseOrder ?? battle.order, battle.combatants, cat);
}

/** Le début ou la fin d'un Turn de `parId`, ou sa sortie de l'ordre du Round (`sortie`) : les effets comptés à ce moment
 *  en passent un, ou tous (`ecoulerLeTourDe`), leurs fins jouées et dites au journal. CRB 021 l.63 ; CRB 071 l.219 */
export function ecoulerLeTour(get: Get, set: SetFn, parId: string, moment: 'debut' | 'fin' | 'sortie'): void {
  const { battle, catalogue } = get();
  if (!battle) return;
  for (const c of battle.combatants) {
    const { journal, echus } = ecoulerLeTourDe(c, parId, moment, catalogue);
    const fins = jouerLesFinsDEffet(get, set, c, echus);
    const b = get().battle;
    if (b) b.log = prolonger(get(), b.log, evLines([...journal, ...fins], 'etat', c.id));
  }
}

/** Le tour de `c` s'ouvre-t-il à son rang : `c` est en action, ou c'est un héros qu'un joueur mène, que le seul Inconscient met
 *  hors de combat et dont la dépense de Détermination contre cet État est ouverte. LDB 16 l.113, l.117 ; CRB 042 l.131, l.137 */
export function sonTourSOuvre(s: Jeu & Partial<CatalogueDeLaPartie>, c: Combatant): boolean {
  const cat = catalogueDu(s);
  return !isOutOfAction(c, cat) || (agitEnHeros(s, c) && !aiDriven(s, c)
    && !isOutOfAction({ ...c, conditions: c.conditions.filter(({ id }) => id !== COND.inconscient) }, cat)
    && !refusDeDepenserLaDetermination(s, c, 'retirerUnEtat', COND.inconscient));
}

/** Un Turn de `parId` sauté : son début, où tombe qui ne peut plus voler (`tomberDuCiel`), puis sa fin (`ecoulerLeTour`).
 *  CRB 021 l.63 ; LDB 85 l.435 */
export function sauterLeTour(get: Get, set: SetFn, parId: string): void {
  ecoulerLeTour(get, set, parId, 'debut');
  const saute = inBattleId(get().battle, parId);
  if (saute) tomberDuCiel(get, set, saute);
  ecoulerLeTour(get, set, parId, 'fin');
}

/** Retire `ids` de l'ordre du Round de `battle` (`order`, `baseOrder`), le pointeur gardé sur l'actif restant ; leurs
 *  effets « jusqu'à la fin de son prochain Turn » échoient (`ecoulerLeTour`). CRB 021 l.63 */
export function sortirDeLOrdre(get: Get, set: SetFn, battle: BattleState, ids: ReadonlySet<string>): void {
  const actif = battle.order[battle.turn];
  const { actionsImmediates: immediates } = battle;
  if (immediates?.reprise && ids.has(immediates.reprise))
    battle.actionsImmediates = { ...immediates, reprise: battle.order.slice(0, battle.order.indexOf(immediates.reprise)).filter((id) => !ids.has(id)).pop() ?? null };
  battle.order = battle.order.filter((id) => !ids.has(id));
  if (battle.baseOrder) battle.baseOrder = battle.baseOrder.filter((id) => !ids.has(id));
  if (actif !== undefined && !ids.has(actif)) Object.assign(battle, pointeurDeplace(battle, actif, battle.order.indexOf(actif)));
  for (const id of ids) ecoulerLeTour(get, set, id, 'sortie');
}

/** `id` entre dans l'ordre du Round de `battle` à son rang d'Initiative (`insertByInitiative`), le pointeur gardé sur l'actif ;
 *  sans effet s'il y est déjà. LDB 14 l.180 ; AA 69 l.11 */
export function rentrerDansLOrdre(battle: BattleState, id: string, cat: Catalogue): void {
  if (battle.order.includes(id)) return;
  const actif = battle.order[battle.turn];
  const base = battle.baseOrder ?? battle.order;
  battle.order = insertByInitiative(battle.order, battle.combatants, id, cat);
  battle.baseOrder = insertByInitiative(base, battle.combatants, id, cat);
  if (actif !== undefined) Object.assign(battle, pointeurDeplace(battle, actif, battle.order.indexOf(actif)));
}

/** L'effet `e` donne-t-il une Action jouée hors du tour, celle d'un mourant si `avantDeMourir` ? VDM 27 l.98 ; VDM 57 l.264 */
export const donneUneActionImmediate = (avantDeMourir: boolean) => (e: ActiveEffect): boolean =>
  !!e.passive?.some((o) => o.op === 'actionSupplementaire' && !!o.immediate && !!o.avantDeMourir === avantDeMourir);

/** La mort de `c` attend-elle l'Action qu'un effet lui offre avant elle : il entre dans la file (`BattleState.actionsImmediates`)
 *  avec la cause et l'auteur de cette mort, et l'Inconscient ne l'en prive pas. Hors combat, il meurt. VDM 57 l.264 */
export function retarderLaMort(battle: BattleState | null, c: Combatant, cat: Catalogue): boolean {
  if (!battle || battle.over || !inBattleId(battle, c.id)) return false;
  const attente = battle.actionsImmediates?.file ?? [];
  const enSursis = attente.some((e) => e.id === c.id && e.mort);
  if (!c.dead || c.mortNotifiee) return enSursis;
  if (!enSursis) {
    const don = (c.activeEffects ?? []).find(donneUneActionImmediate(true));
    if (!don || !battle.order.includes(c.id)) return false;
    c.activeEffects = c.activeEffects!.filter((e) => e !== don);
    battle.actionsImmediates = { ...battle.actionsImmediates, file: [...attente, { id: c.id, mort: { cause: garanti(c.deces, c.id, 'cause du décès'), auteur: c.misHorsDeCombatPar ?? null } }] };
  }
  defaireLeDeces(c);
  retirerLEtat(c, COND.inconscient, stacks(c, COND.inconscient, cat), cat);
  return true;
}

/** Chaque aéronef de la bataille, l'actif excepté, sort de l'ordre du Round quand un pilote apte le mène
 *  (`estMeneeParSonPilote`), y rentre quand il n'en reste aucun. Rend `true` si l'ordre a changé. DPG 29 l.52 ; LDB 14 l.180 */
export function accorderLOrdreDesAppareils(get: Get, set: SetFn): boolean {
  const { battle, scene, catalogue: cat } = get();
  if (!battle?.order.length) return false;
  const avant = battle.order;
  for (const c of battle.combatants) {
    if (c.id === battle.order[battle.turn] || !estUnAeronef(c.creatureId, cat) || isOutOfAction(c, cat)) continue;
    if (!estMeneeParSonPilote(battle.combatants, c, isMerScene(scene), cat)) rentrerDansLOrdre(battle, c.id, cat);
    else if (battle.order.includes(c.id)) sortirDeLOrdre(get, set, battle, new Set([c.id]));
  }
  return battle.order !== avant;
}

export function suspendreLaLimiteDuRound(set: SetFn, limiteDuRound: NonNullable<BattleState['limiteDuRound']>): void {
  set((s: Jeu) => ({ battle: s.battle && { ...s.battle, limiteDuRound } }));
}
