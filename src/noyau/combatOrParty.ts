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
import { castInfoIsPrayer, type SpellLike } from '../engine/canauxDeMagie';
import { ignoreLesVentsDefavorables } from '../engine/effetsActifs';
import type { BattleState } from './etatDeBataille';
import type { Jeu } from './etat';
import { cielAlentour, meteoDuLieu } from './meteoDuLieu';
import type { IncantationEnCours } from './pendings/incantation';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import type { PatchDeFlux } from './flowTypes';
import { apresLeReport, ecrireActeur, fichesDeLaCourse, possessionsDesBetesTouchees, acteursEnJeu, inBattleId } from './monde/combatants';
import { combatantsWithinRadius } from './monde/combatGeometry';
import { distanceDeCombat } from './monde/lineOfSight';
import { estLeNavireDeCampagne } from './monde/coqueDeCampagne';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';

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
 *  #6143, #7465). `qui` borne les réserves et les détenus notifiés à ces porteurs :
 *  ceux que l'appelant a pu muter ; sans lui, tous. MyEdO/game#7689 */
export function touchActors(state: Jeu, qui?: readonly string[]): PatchDeFlux {
  const possessions = possessionsDesBetesTouchees(state);
  const betes = possessions !== state.possessions ? { possessions } : {};
  const file = state.battle ? { battle: { ...state.battle, combatants: [...state.battle.combatants] } } : {};
  if (state.battle && !apresLeReport(state)) return { ...file, ...betes };
  const horsDuGroupe = [...state.compagnies.flatMap((c) => c.reserve), ...state.detenus].map(({ heros }) => heros.id).filter((id) => !qui || qui.includes(id));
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
      || (!!w.pos && combatantsWithinRadius(s.scene, w.pos, w.altitude, porteeEnCases(op.radiusM, sceneMetresPerTile(s.scene)), [lanceur], undefined, (_centre, c) => distanceDeCombat(s.scene, w, c, cat), cat).length > 0)))));
}

/** Les Vents que subit le Test de `lanceur` pour `sort` : aucun pour une Prière, ni défavorables pour qui les ignore.
 *  LDB 46 l.184 ; ADE II 21 l.449
 * @internal
 */
export function ventsSubis(vents: Vents, lanceur: Combatant, sort: SpellLike) {
  return !vents || castInfoIsPrayer(sort) || (vents.mod < 0 && ignoreLesVentsDefavorables(lanceur)) ? undefined : vents;
}

/** La ligne de `vents` qu'annonce un jet d'Incantation ou de Focalisation : avant le dé, seulement connus de son camp
 *  (Seconde vue) ; une fois le dé tombé, toujours. `null` sans Vents actifs. LDB 46 l.182-192 */
export function ventsAnnonces(vents: Vents, lanceur: Combatant, sort: SpellLike, jete: boolean, cat: Catalogue = catalogueDuProcessus()): ModLine | null {
  const subis = ventsSubis(vents, lanceur, sort);
  return subis && (jete || subis.connusDe.includes(campOf(lanceur))) ? windsModLine(subis, cat) : null;
}
