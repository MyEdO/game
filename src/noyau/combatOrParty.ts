/**
 * Base commune des actions JOUEUR qui valent EN COMBAT comme HORS COMBAT (soin, incantation,
 * Focalisation… et les futures actions hors combat). Le seul écart entre les deux contextes est
 * « dans quel ensemble vit l'acteur » : la file de combat (`battle.combatants`) ou le groupe (`party`).
 * On l'INFÈRE de l'état (`acteursEnJeu`) plutôt que de stocker un drapeau par modale : le groupe fait foi hors combat
 * et après le report de fin de rencontre (#4860). Un seul point de vérité → moins de divergence entre actions.
 *
 * Patron d'une nouvelle action combat-ou-hors-combat :
 *   - ouverture : garder `if (battle) …` seulement si l'action est hors-combat-only ;
 *   - acteurs (lanceur/cible) : `actorIn(get(), id)` ;
 *   - re-rendu après mutation EN PLACE (Chance/Résilience) : `…touchActors(get())` dans le `set` ;
 *   - sortie : en combat → `battle.log` (+ conso de l'Action, `checkBattleOver`) ; hors combat → `journal`.
 *
 * Module-level : NON scanné par le garde-fou (qui n'inspecte que les actions du store).
 */
import { t } from '../i18n';
import { bus, EVT } from './bus';
import { campOf } from '../engine/relations';
import type { Combatant } from '../engine/types';
import type { ModLine } from '../engine/combat';
import { windsModLine } from '../engine/windsOfMagic';
import { passifsDesObjetsPortes } from '../engine/passifsDObjet';
import { porteeEnCases } from '../engine/grid';
import { sceneMetresPerTile } from '../geometry/grid';
import { castInfoIsPrayer, type SpellLike } from '../engine/magic';
import { ignoreLesVentsDefavorables } from '../engine/effetsActifs';
import type { BattleState, Jeu } from './etat';
import { cielAlentour, meteoDuLieu } from './meteoDuLieu';
import type { IncantationEnCours } from './pendings/incantation';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import type { Get, PatchDeFlux } from './flowTypes';
import { currentTargetingMode, gisantSousLeSort, type OptionsDuClic } from './targetingModes';
import { hoverTargeting } from './targeting';
import { peutPrendrePourCible } from '../engine/conditions';
import {
  apresLeReport,
  ecrireActeur,
  fichesDeLaCourse,
  inBattleId,
  possessionsDesBetesTouchees,
  acteursEnJeu,
} from './monde/combatants';
import { combatantAtTile, combatantsWithinRadius } from './monde/combatGeometry';
import { distanceDeCombat } from './monde/lineOfSight';
import { pointDeCase, type Pt } from './monde/path';
import { champAttendSaFenetre } from './targetingHolder';
import { estLeNavireDeCampagne } from './monde/coqueDeCampagne';

/** L'action d'un combattant `id` qui manque son Test se voit comme son coup manqué. */
export function montrerLEchec(etat: Jeu, id: string): void {
  if (inBattleId(etat.battle, id)) bus.emit(EVT.ANIM_FLOAT, { to: id, text: t('fx.rate'), kind: 'rate' });
}

/** Le combattant `id`, visé par l'action d'un autre, l'emporte au Test opposé : c'est sur lui qu'on le voit. */
export function montrerLaResistance(etat: Jeu, id: string): void {
  if (inBattleId(etat.battle, id)) bus.emit(EVT.ANIM_FLOAT, { to: id, text: t('fx.resists'), kind: 'defense' });
}

/** SEULE couture de re-rendu après mutation EN PLACE d'un acteur : notifie les ensembles que lit le jeu
 *  (`acteursEnJeu`) — la file de combat (`battle.combatants`) en combat, et après le report (`apresLeReport`, #4860) le
 *  groupe, les réserves des compagnies (#5252) et les détenus ; hors combat les mêmes (`ecrireActeur`,
 *  MyEdO/game#5251), la série d'attaques subies et la poursuite, hôtes de leurs combattants, les PNJ de scène hébergés (`pnjsHeberges`) ;
 *  la coque du trajet ; dans les trois cas, les bêtes lues par leur projection, qui écrit leur état de corps (`possessionsDesBetesTouchees`, #4804,
 *  #6143, #7465). `qui` borne les réserves notifiées aux compagnies d'un de ces porteurs, et les détenus à ces
 *  porteurs : ceux que l'appelant a pu muter ; sans lui, tous. MyEdO/game#7689 */
export function touchActors(state: Jeu, qui?: readonly string[]): PatchDeFlux {
  const possessions = possessionsDesBetesTouchees(state);
  const betes = possessions !== state.possessions ? { possessions } : {};
  const file = state.battle ? { battle: { ...state.battle, combatants: [...state.battle.combatants] } } : {};
  if (state.battle && !apresLeReport(state)) return { ...file, ...betes };
  const reserves = qui ? state.compagnies.filter((c) => c.reserve.some((m) => qui.includes(m.heros.id))) : state.compagnies;
  const horsDuGroupe = [...reserves.flatMap((c) => c.reserve.map((m) => m.heros.id)), ...state.detenus.flatMap((d) => (!qui || qui.includes(d.heros.id) ? [d.heros.id] : []))];
  const places = { ...ecrireActeur(state, horsDuGroupe, (h) => h), party: [...state.party], ...file };
  if (state.battle) return { ...places, ...betes };
  return { ...places, ...(state.serieSubie ? { serieSubie: { ...state.serieSubie } } : {}), ...(state.sequence && fichesDeLaCourse(state).length ? { sequence: { ...state.sequence } } : {}), ...(state.travelPlan?.vehicle ? { travelPlan: { ...state.travelPlan } } : {}), ...(state.pnjsHeberges.length ? { pnjsHeberges: state.pnjsHeberges.map((h) => ({ ...h })) } : {}), ...betes };
}

/**
 * Contexte « Magie des mers » (MDG 11 l.7-15, `DomainData.seaModifier`) pour l’étape de
 * Focalisation et `resolveCasting` : en mer = en VOYAGE maritime (`travelPlan.mode === 'mer'`) OU en COMBAT
 * d'abordage sur le NAVIRE DE CAMPAGNE (sa coque est un combattant du combat, hors d'un vol,
 * en cours — même détection que la persistance de coque en fin de combat, `combat/`
 * `finishBattle`). `wind` = le vent du lieu (`meteoDuLieu`), tel
 * qu'il souffle où se tient `lanceur` (`cielAlentour`) ; `undefined` sans vent dit (silence RAW — `domainSeaIncantationDR` neutralise déjà un vent inconnu).
 */
export function seaMagicContext(state: Jeu, lanceur?: Combatant): { atSea: boolean; wind: string | undefined } {
  const vessel = state.vessel;
  const boarding = !!state.battle?.combatants.some((c) => estLeNavireDeCampagne(c, vessel));
  const atSea = state.travelPlan?.mode === 'mer' || (boarding && !state.travelPlan?.air);
  const vent = atSea ? meteoDuLieu(state).vent : undefined;
  return { atSea, wind: lanceur ? cielAlentour(state, lanceur, 'vent', vent) : vent };
}

/** Des Vents tirés : ceux du combat (`BattleState.windsOfMagic`), ou d'un lancement (`ventsDuLancement`). */
type Vents = BattleState['windsOfMagic'];

/** Les Vents où `pc` se lance : ceux du combat, sinon ceux que ce lancement a tirés, lus de tous.
 *  LDB 46 l.182-192 ; ADE II 21 l.179 */
export function ventsDuLancement(s: Pick<Jeu, 'battle'>, pc: Pick<IncantationEnCours, 'vents'> | null): Vents {
  return s.battle?.windsOfMagic ?? (pc?.vents && { ...pc.vents, connusDe: ['groupe', 'neutre', 'ennemis'] });
}

/** `lanceur` est-il à portée d'un porteur dont l'objet attire les Vents (op `ventsSurLesSorts`), lui-même compris ; hors
 *  combat, sans plateau, chaque acteur en jeu l'est. ADE II 21 l.179 */
export function exposeAuxVents(s: Jeu, lanceur: Combatant, cat: Catalogue): boolean {
  return acteursEnJeu(s).some((w) => passifsDesObjetsPortes(w, cat).some(({ ops }) => ops.some((op) => op.op === 'ventsSurLesSorts'
    && (!s.battle || w.id === lanceur.id
      || (!!w.pos && combatantsWithinRadius(s.scene, w.pos, w.altitude, porteeEnCases(op.radiusM, sceneMetresPerTile(s.scene)), [lanceur], undefined, (_centre, c) => distanceDeCombat(s.scene, w, c, cat)).length > 0)))));
}

/** Modificateur de `vents` au Test de `lanceur`, lu par le jet naturel d'Incantation (`jetNaturelDIncantation`) et l'étape
 *  de Focalisation (`etapeDeFocalisation`) ; 0 sans Vents. LDB 46 l.182-192 */
export function windsMagicModOf(vents: Vents, lanceur: Combatant, sort: SpellLike): number {
  return ventsSubis(vents, lanceur, sort)?.mod ?? 0;
}

/** Les Vents que subit le Test de `lanceur` pour `sort` : aucun pour une Prière, ni défavorables pour qui les ignore.
 *  LDB 46 l.184 ; ADE II 21 l.449 */
function ventsSubis(vents: Vents, lanceur: Combatant, sort: SpellLike) {
  return !vents || castInfoIsPrayer(sort) || (vents.mod < 0 && ignoreLesVentsDefavorables(lanceur)) ? undefined : vents;
}

/** La ligne de `vents` qu'annonce un jet d'Incantation ou de Focalisation : avant le dé, seulement connus de son camp
 *  (Seconde vue) ; une fois le dé tombé, toujours. `null` sans Vents actifs. LDB 46 l.182-192 */
export function ventsAnnonces(vents: Vents, lanceur: Combatant, sort: SpellLike, jete: boolean): ModLine | null {
  const subis = ventsSubis(vents, lanceur, sort);
  return subis && (jete || subis.connusDe.includes(campOf(lanceur))) ? windsModLine(subis) : null;
}

/**
 * Cliquer un combattant — son TOKEN sur la carte OU son PORTRAIT dans la frise/dock — déclenche-t-il
 * une ACTION de combat ? L'inspection n'emprunte jamais ce geste : elle est le geste SECONDAIRE
 * (clic droit, appui long, touche Menu, touche `inspecter`). DÉRIVÉ du MODE de ciblage courant
 * (`targetingModes`) : « le mode courant cible des combattants ET `t` ∈ ses cibles » — un mode-CASE pur
 * (téléportation) ne cible aucun combattant ; un mode à liste (soin/Surincantation/Frappe Mortelle/2ᵉ
 * frappe) consulte ses `candidates` ; un mode à réticule (attaque/cast/bordée) consulte l'affordance
 * (≠ 'none') ; une pose de zone (commit sans affordance) agit sur la case de tout combattant cliqué.
 * Condition UNIQUE du clic d'un combattant, jouée par `jouerLeClicDuCombattant`. L'autorisation COOP
 * (`controlsCombatant`) reste gardée par l'APPELANT.
 */
export function combatantClickActs(get: Get, combatant: Pick<Combatant, 'id'>): boolean {
  const battle = get().battle;
  if (!battle || battle.over) return false;
  // Tir rapide ARMÉ (pause de début de Round, LDB 10) : cliquer un adversaire DÉCLENCHE l'interruption — même
  // prédicat partagé carte ⇄ frise, donc les DEUX surfaces l'honorent (sinon la carte serait inerte hors tour).
  // Le store (`declencherLeTirPreventif`) valide portée/Ligne de Vue/état ; ici on n'ouvre l'affordance que sur un adversaire.
  const aiming = get().preemptAiming;
  if (aiming) {
    const shooter = inBattleId(battle, aiming);
    const target = inBattleId(battle, combatant.id);
    return !!shooter && !!target && peutPrendrePourCible(shooter, target, get().catalogue);
  }
  if (champAttendSaFenetre(get())) return false;
  const active = inBattleId(battle, battle.order[battle.turn]);
  if (!active) return false;
  const mode = currentTargetingMode(get);
  if (!mode.commitCombatant) return false; // mode-CASE pur (téléportation) : aucun combattant à cibler
  const target = inBattleId(battle, combatant.id);
  if (!target) return false;
  // La porte ne filtre que le HORS-SUJET (`none`) : une cible que le mode déclare `invalid` PASSE, pour
  // que son commit prononce le refus (`refuserGeste`) au point du geste — sans quoi le clic serait muet
  // là où le survol ne montre déjà plus rien. Un refus ne consomme RIEN (contrat de `refusVisible`),
  // le laisser passer est gratuit. Les `candidates` d'un mode servent au CURSEUR (Tab), jamais à fermer
  // le clic : un mode sans affordance (pose de zone) retombe sur eux, sinon sur tout combattant cliqué.
  if (mode.affordance) return hoverTargeting(get, active, target).kind !== 'none';
  return mode.candidates ? mode.candidates(get, active).some((c) => c.id === combatant.id) : true;
}

/** Le clic du champ sur le combattant `id` : `cliquerLaCase` sur sa case, le combattant désigné, et `true` ; rien sans
 *  case au combat, `false`. Le verbe se lit dans l'état AU MOMENT du clic (chez l'invité coop, il porte l'enrobage
 *  d'intention, `reseau.ts`). */
export function cliquerSurLeCombattant(get: Get, id: string, opts?: OptionsDuClic): boolean {
  const pos = inBattleId(get().battle, id)?.pos;
  if (!pos) return false;
  get().cliquerLaCase({ ...pos }, id, opts);
  return true;
}

/**
 * LE clic d'un combattant — jeton, portrait de frise, structure frappée, occupant d'une case : s'il passe
 * `combatantClickActs`, le joue (`cliquerSurLeCombattant`) et rend `true` ; sinon rien, `false`. L'autorisation COOP
 * (`controlsCombatant`) reste gardée par l'APPELANT.
 */
export function jouerLeClicDuCombattant(get: Get, id: string, confirm: boolean): boolean {
  return combatantClickActs(get, { id }) && cliquerSurLeCombattant(get, id, { confirm });
}

/** Ce qu'un clic de case désigne en combat : un combattant (son id), une case libre. */
type IntentionDuClicDeCase = { kind: 'combattant'; id: string } | { kind: 'case'; pt: Pt };

/**
 * Ce que joue un clic sur une CASE de combat : l'occupant d'une tuile de son empreinte, à l'étage `z`, se
 * joue s'il passe `combatantClickActs` ; un occupant qui ne la passe pas ne joue rien (jamais de clic-case
 * sous un combattant) ; une case libre se joue en déplacement. `null` hors combat.
 */
export function intentionDuClicDeCase(get: Get, tuile: Pt): IntentionDuClicDeCase | null {
  const battle = get().battle;
  if (!battle || battle.over) return null;
  const { x, y } = tuile;
  const z = tuile.z ?? 0;
  const occupant = combatantAtTile(get().scene, battle.combatants, x, y, z) ?? gisantSousLeSort(get, tuile);
  if (occupant) return combatantClickActs(get, occupant) ? { kind: 'combattant', id: occupant.id } : null;
  return { kind: 'case', pt: pointDeCase(x, y, z) };
}

/**
 * LE clic d'une CASE de combat, source unique du clic-sol (`useStagePointer.performClick`) et du commit du
 * curseur clavier/manette (`commitCursor`) : l'occupant se joue par `jouerLeClicDuCombattant`, une case libre
 * par `cliquerLaCase` sans entité, lu dans l'état AU MOMENT du clic. `false` si la case ne joue
 * rien (`intentionDuClicDeCase` nulle) : le refus éventuel appartient à l'appelant.
 */
export function jouerLeClicDeCase(get: Get, tuile: Pt, confirm: boolean): boolean {
  const intention = intentionDuClicDeCase(get, tuile);
  if (!intention) return false;
  if (intention.kind === 'combattant') return jouerLeClicDuCombattant(get, intention.id, confirm);
  get().cliquerLaCase(intention.pt, undefined, { confirm });
  return true;
}
