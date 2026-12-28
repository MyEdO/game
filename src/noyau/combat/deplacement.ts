import { nomDe } from '../../engine/nom';
import type { FabriqueDId } from '../../engine/fabriqueDId';
import type { IdDIntention } from '../designations';
import type { Jeu, BattleState, AllureDeLIA } from '../etat';
import type { Get, Set as SetFn } from '../flowTypes';
import type { FreeAttackFreeze, FileDeFrappes, IssueOpposee } from '../pendings';
import type { Combatant } from '../../engine/types';
import { hitLocationByShape } from '../../engine/localisationDuCoup';
import { evDuGeste, journaliser, prolonger } from '../combatLog';
import { t as tr } from '../../i18n';
import { entreeDeFait } from '../../engine/faits';
import type { Applique, FaitDAvantage } from '../../engine/faits';
import { issuesSelonLaTaille, GRAPPLE_TEST_CTX, baseTestModLines } from '../../engine/combat';
import { effectiveTalents } from '../../engine/talentsPossedes';
import { testDeRegle } from '../../engine/reglesChiffrees';
import { meleeReachTiles } from '../../engine/engagement';
import type { IssueDEmpoignade } from '../../engine/grapple';
import { elanDe } from '../../engine/elan';
import { parUnBienDeLaCible } from '../../engine/magic';
import { entreeDe } from '../../data/schemas/catalogue/catalogue';
import { groupAdvantage } from '../../engine/advantagePool';
import { campSpend } from './advantagePool';
import { sizeGap } from '../../engine/size';
import { cibleImposee, refusHorsDeLaCibleImposee, courseGratuite, refusDeCharge, refusDeCourse, doitFuir, refusDeLaMontureEmportee } from '../refusDuTour';
import type { mouvementImpose } from '../refusDuTour';
import {
  acrobatiesOffertes,
  adversaireDeReference,
  voieDeDepartLibre,
  adversairesCouverts,
  peutFuir,
  peutSacrifierLAvantage,
  refusDEsquiveDeDesengagement,
} from './desengagement';
import { adversairesEngages } from './surnombre';
import { distanceDeContact, auContact, distanceAuSol } from '../monde/footprint';
import type { LaissezPasser } from '../../engine/actesReconnus';
import { retreatAdvantageCost, keptAdvantageOnDisengage } from '../../engine/combatFeatures/dispatch';
import { runMultiplier } from '../../engine/traits/dispatch';
import { yeuxDe, eclairagePourLePorteur, zonesVues } from '../visionState';
import { flowPorteUneOp } from '../../engine/flowCore';
import { ouiOuNon } from '../noeudDeChoix';
import { applyOps } from '../../engine/ops';
import type { GameOp, OpsCtx } from '../../engine/ops';
import { reverseRoll } from '../../engine/tests';
import type { VainqueurOppose, TestResult } from '../../engine/tests';
import { effectiveChar } from '../../engine/characteristics';
import type { TestDesigne } from '../../engine/skills';
import { inBattleId } from '../monde/combatants';
import { garanti } from '../../lib/garanti';
import { apercoit } from '../../engine/perception';
import { campOf } from '../../engine/relations';
import { unarmedWeapon } from '../../engine/items';
import { mouvementDeVol } from '../../engine/encumbrance';
import { isOutOfAction, peutPrendrePourCible, COND, isActionLocked, poserLEtat } from '../../engine/conditions';
import type { EtatTestCtx } from '../../engine/conditions';
import { casesContiennent, casesCouvrent, zoneTraversee, zonesEnJeu, milieuDeLaZone } from '../monde/zones';
import type { BattleZone } from '../monde/zones';
import type { IssueDeTest } from '../../engine/issueDeTest';
import { opsDuPorteur, passiveMods } from '../../engine/trauma';
import { lancerDe } from '../../engine/dispel';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { catalogueDu } from '../../engine/catalogueDu';
import type { CatalogueDeLaPartie } from '../machinerieDuNoyau';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { derivedStake, stakeRef } from '../../data/schemas/catalogue/enjeuDeCascade';
import { reglesDEmpoignade } from '../../data/schemas/catalogue/documentsDeCombat';
import type { Scene } from '../monde/scene';
import { echelleDe } from '../../geometry/grid';
import type { Echelle } from '../../geometry/grid';
import { positionPosee } from '../monde/spawn';
import {
  corpsQuiForce,
  mouvementDeMarche,
  budgetDuTourDeCourse,
  mountOf,
  metresDeFuite,
  reserveDeCourse,
  movementRemaining,
  sansTourPropre,
  resteDuBudget,
  refusDuMouvement,
  desengagerLeCouple,
  fuitSonAdversaire,
  moveDeFuiteDe,
} from '../mount';
import { distanceDeCombat, cibleDegagee, losClear, trajetDroit, tileSeenByFoe, makeLosMemo, pointDeVueDe } from '../monde/lineOfSight';
import type { PointVu } from '../monde/lineOfSight';
import { sourcePsyAuCombat, sourcesPsyEnVue } from '../monde/porteurs';
import { vehiculeDeBord, pieceInvisible, motifDeSeparation } from '../monde/shipPostes';
import { idDeSource, isPsychImmune, isFrenzied, PSY } from '../../engine/psychology';
import { voileDuLieu } from '../meteoDuLieu';
import { moveReachFor, enCourant, fleeReachable, nApprochePas, pathTo, tileKey, tileFromKey, porteeFiltree } from '../monde/path';
import type { MoveEnv, Pt } from '../monde/path';
import { casesDansLaPortee, distanceEntre, porteeEnCases } from '../../engine/grid';
import { adversairesDe, chooseEnemyAction, nouveauMemoDeLaDecision } from '../monde/ai';
import type { EnemyAction, EnemyTurnInput } from '../monde/ai';
import { opIsDamage } from '../../engine/polariteDesOps';
import { chargeReach } from '../../engine/movement';
import { refusDeSaut, sautsDuTour } from '../saut';
import type { SautDuTour } from '../saut';
import { moveEnv, combatantsWithinRadius } from '../monde/combatGeometry';
import { objetDuNarratif } from '../monde/resolveursDuNarratif';
import { controlsCombatant } from '../netOwnership';
import { runCombatFlow, rollFrozenOpposedAttacker } from './triggeredTest';
import { refusDuPrixDeLEmpoignade, testDeCombatBrut } from '../combatManeuvers';
import type { Flow } from '../../data/schemas/defs-scenes/effets';
import { refuserGeste, refuserGesteDuSiege } from '../refusVisible';
import { monoStep, hostStep, idDansLaSequence, openSequence, choiceStep, ouvrirLEtape } from '../rollSeam';
import type { BuiltCascadeStep } from '../stepBrand';
import type { RaisonDuRefus } from '../../engine/journal';
import { effetAgissant, suspendSource } from '../../engine/suspension';
import { conditionsTenues } from '../soldeDuJet';
import { activeCombatant, refusDuDetourne } from './arme';
import type { JeuAvecCatalogue } from './arme';
import { payerLesActions, APPROCHE_KIND } from './etapes';
import { peursDe, groupesDesSources } from './psychologie';

/** L'actif s'il est un héros-ATTAQUANT (arme à brandir + position) — précondition PARTAGÉE des calculs
 *  d'éligibilité de cible. Un navire-coque (sans arme) renvoie null : il agit en UNITÉ (Tests d'équipage), il
 *  n'attaque pas au fusil/à l'épée → `previewAttack` n'est pas appelé sur lui (et planterait faute d'arme). */
export function activeHeroAttacker(get: Get): Combatant | null {
  const battle = get().battle;
  if (!battle) return null;
  const active = activeCombatant(battle);
  return active && controlsCombatant(get(), active) && !!active.pos && active.weapons.length > 0 ? active : null;
}

/** Ligne de Vue d'un SORT (LDB 46 l.121 : « sauf indication contraire, vous devez toujours être
 *  capable de voir – par exemple, avoir en Ligne de vue – votre cible ») : BINAIRE — un Sort n'est
 *  pas un tir, aucune règle ne lui applique de malus de couvert → seul `.blocked` compte.
 *  Occupants ignorés (une créature ne bloque pas la vue, elle ne donne que du couvert — hors sorts). */
export function castSightBlocked(get: Get<JeuAvecCatalogue>, from: Combatant, to: PointVu): boolean {
  const { scene, battle } = get();
  if (!scene || !from.pos) return false;
  const cat = catalogueDu(get());
  return !zonesVues(get(), from, true).some((z) => casesContiennent(z.tiles, to, scene, cat)) && yeuxDe({ battle }, from, cat).every((x) => !losClear(scene, pointDeVueDe(x, x.pos!), to, voileDuLieu(get(), x), cat));
}

/** Rien de `cible` n'est-il dans la Ligne de Vue du corps de `from` (`pointVise`) ? */
function cibleMasquee(get: Get<JeuAvecCatalogue>, from: Combatant, cible: Combatant): boolean {
  const { scene } = get(), cat = catalogueDu(get());
  if (!scene || !from.pos) return false;
  return !cibleDegagee(scene, pointDeVueDe(from, from.pos), cible, makeLosMemo(scene, voileDuLieu(get(), from), cat).clear, cat);
}

/** `cible` est-elle dans une zone où les Sorts de `from` visent sans Ligne de Vue (`zonesVues`) ? HEPG 45 l.155 */
const viseParUneZone = (s: JeuAvecCatalogue, from: Combatant, cible: Combatant): boolean =>
  zonesVues(s, from, true).some((z) => casesCouvrent(z.tiles, cible, s.scene, catalogueDu(s)));

/** `castSightBlocked` vers le point que `from` vise sur `cible`, par tous ses yeux (`yeuxDe`), bord fermé compris (`bordQuiSepare`), l'arme
 *  `arme` en main, ou vers une pièce que sa rune cache à ses ennemis (`pieceInvisible`). LDB 46 l.121 ; DPG 34 l.425 */
export function castTargetSightBlocked(get: Get<JeuAvecCatalogue>, from: Combatant, cible: Combatant, arme?: string): boolean {
  const { battle } = get(), cat = catalogueDu(get());
  if (battle && motifDeSeparation(battle.combatants, from, cible, cat, arme)) return true;
  return (campOf(cible) !== campOf(from) && pieceInvisible(cible, cat)) || (!viseParUneZone(get(), from, cible) && yeuxDe(get(), from, cat).every((x) => cibleMasquee(get, x, cible)));
}

/** Ce que `lanceur` ne voit pas de `cible`, sa Ligne de Vue mise à part : il ne l'aperçoit pas (`apercoit`), ou sa case est au
 *  noir pour lui (`eclairagePourLePorteur`). LDB 46 l.121 */
export function sortSansVoirSaCible(s: JeuAvecCatalogue, lanceur: Combatant, cible: Combatant): boolean {
  const cat = catalogueDu(s);
  return yeuxDe(s, lanceur, cat).every((x) => !apercoit(x, cible, cat)
    || (!!s.battle && !!s.scene && !viseParUneZone(s, lanceur, cible) && lanceur.id !== cible.id && !!x.pos && !!cible.pos && eclairagePourLePorteur(s, x, pointDeVueDe(x, x.pos), cible.pos, cat) === 'noir'));
}

/** Raisons pour lesquelles `resolveMovement` refuse une case. `course-non-armee` et `frenesie-eloigne`
 *  ne se jugent que si l'appelant fournit l'intention de Course (`resolveMovement(…, { courseArmee })`). */
export type MovementBlockReason =
  | 'horsCombat'
  | 'sansScene'
  | 'combatFini'
  | 'designation'
  | 'sansActeur'
  | 'nonControle'
  | 'engage'
  | 'montureEnFuite'
  | 'mouvementEpuise'
  | 'mouvementEntrelace'
  | 'piedATerreRequis'
  | 'surLaParoi'
  | 'horsDePortee'
  | 'sansChemin'
  | 'courseNonArmee'
  | 'cibleImposee';

export type MovementResolution =
  | { status: 'possible'; kind: 'deplacement' | 'course'; path: Pt[]; cost: number }
  | { status: 'bloque'; reason: MovementBlockReason };

/** Les refus du PRÉFIXE commun à tout déplacement de combat (`mobileDuTour`). */
export type RefusDuTour = Extract<MovementBlockReason, 'combatFini' | 'designation' | 'sansActeur' | 'nonControle' | 'montureEnFuite' | 'engage' | 'mouvementEpuise' | 'mouvementEntrelace' | 'piedATerreRequis' | 'surLaParoi'>;

/** Les refus du préfixe de tout déplacement de combat (`mobileDuTour`) qui nomment son mobile. */
const REFUS_DU_MOBILE = {
  nonControle: 'pasLaMain',
  montureEnFuite: 'montureEmportee',
  engage: 'doitSeDesengager',
  mouvementEpuise: 'mouvementEpuise',
  mouvementEntrelace: 'mouvementEntrelace',
  surLaParoi: 'surLaParoi',
} as const satisfies Record<Exclude<RefusDuTour, 'combatFini' | 'designation' | 'sansActeur' | 'piedATerreRequis'>, RaisonDuRefus['motif']>;

/** Le refus du tour (`actifDuTour`, `mobileDuTour`), dit au joueur. */
export function refusDuTour({ refus, mobile }: { refus: RefusDuTour; mobile?: Combatant }): RaisonDuRefus {
  switch (refus) {
    case 'combatFini': return { motif: 'combatTermine' };
    case 'designation': return { motif: 'actionArmee' };
    case 'sansActeur': return { motif: 'aucunActif' };
    case 'piedATerreRequis': return { motif: 'piedATerreRequis', action: { id: 'pied-a-terre' } };
    default: return { motif: REFUS_DU_MOBILE[refus], qui: nomDe(garanti(mobile, refus, 'mobile du tour refusé')) };
  }
}

/** Le combattant actif, piloté à la main par ce siège : le porteur de tout geste du tour, action gratuite comprise. */
export function actifDuTour(s: Jeu, battle: BattleState):
  | { mobile: Combatant; case: Pt }
  | { refus: Extract<RefusDuTour, 'combatFini' | 'sansActeur' | 'nonControle'>; mobile?: Combatant } {
  if (battle.over) return { refus: 'combatFini' };
  const active = activeCombatant(battle);
  if (!active?.pos) return { refus: 'sansActeur' };
  return controlsCombatant(s, active) ? { mobile: active, case: active.pos } : { refus: 'nonControle', mobile: active };
}

/**
 * PRÉFIXE de tout déplacement de combat : le combattant actif, piloté à la main par ce siège, peut-il
 * quitter sa case maintenant ? Partagé par le clic-sol (`resolveMovement`) et les gestes d'arête
 * (`noyau/gesteDArete.ts`). Engagé : LDB 15 l.43-49. `mobile` accompagne le refus dès qu'il existe.
 * `enGrimpant` : l'Action y supplée le Mouvement (LDB 15 l.57), et la paroi tient hors du contact.
 */
export function mobileDuTour(s: Jeu & Partial<CatalogueDeLaPartie>, battle: BattleState, enGrimpant = false):
  | { mobile: Combatant; case: Pt }
  | { refus: RefusDuTour; mobile?: Combatant } {
  const tour = actifDuTour(s, battle);
  if ('refus' in tour) return tour;
  if (battle.action !== null) return { refus: 'designation' };
  const { mobile: active } = tour;
  if (refusDeLaMontureEmportee(battle, active, catalogueDu(s))) return { refus: 'montureEnFuite', mobile: active };
  if (vehiculeDeBord(battle.combatants, active, catalogueDu(s))) return { refus: 'piedATerreRequis', mobile: active };
  if (!(enGrimpant && active.escalade) && adversairesEngages({ active, battle }, catalogueDu(s)).length) return { refus: 'engage', mobile: active };
  const mouvement = enGrimpant && !battle.acted ? null : refusDuMouvement(battle, active, echelleDe(s.scene), catalogueDu(s), enGrimpant);
  if (mouvement) return { refus: mouvement, mobile: active };
  return tour;
}

/**
 * Résolution du DÉPLACEMENT vers `pt` (Marche ou Course) — verdict UNIQUE du clic-sol (aperçu tap-1 et
 * commit) et de l'aperçu au survol (`displayedReach`/`computeRunReach`/`pathTo`, géométrie de la monture
 * incluse). `armement.courseArmee` = la Course armée par l'intention du clic (`localIntent.courseArmee`, jamais relue ici) ;
 * fournie, elle fait juger la Course non armée (spec HUD § 2026-08-19, exemption Frénésie et effet) et la case qui
 * éloigne de la cible imposée (LDB 21 l.33). Absente : ni l'un ni l'autre. La Peur reste une porte de
 * Test au commit (LDB 21 l.27).
 */
export function resolveMovement(get: Get, pt: Pt, armement?: { courseArmee: boolean }): MovementResolution {
  const resolution = resoudreLaCase(get, pt);
  if (resolution.status !== 'possible' || !armement) return resolution;
  const active = activeCombatant(get().battle!)!;
  if (resolution.kind === 'course' && !armement.courseArmee && !isFrenzied(active) && !cibleImposee(get(), () => voileDuLieu(get(), active), active, catalogueDu(get()))) return { status: 'bloque', reason: 'courseNonArmee' };
  return eloigneDeSaCibleImposee(get, active, pt) ? { status: 'bloque', reason: 'cibleImposee' } : resolution;
}

/** La case `pt` ne rapproche-t-elle pas `c` de la cible que son tour lui impose (`cibleImposee`) ? LDB 21 l.33 */
export function eloigneDeSaCibleImposee(get: Get<JeuAvecCatalogue>, c: Combatant, pt: Pt): boolean {
  return resteAussiLoinDe(get().scene, c, pt, cibleImposee(get(), () => voileDuLieu(get(), c), c, catalogueDu(get())));
}

/** Le pas de `c` vers `vers` le laisse-t-il aussi loin de `cible`, en ligne droite : la porte de la cible imposée
 *  (`cibleImposee`), au geste du joueur comme à la décision de l'IA. LDB 21 l.33 */
export const resteAussiLoinDe = (scene: Scene | null, c: Combatant, vers: Pt, cible: Combatant | null): boolean =>
  !!c.pos && !!cible?.pos && nApprochePas(echelleDe(scene), c.pos, vers, cible.pos);

/** Le chemin de `c`, monture comprise, de `depart` à `vers` : la ligne droite en Vol, sinon la route sous `env` (`moveEnv` par défaut) ; `null` sans route.
 *  LDB 85 l.433 */
export function cheminDuDeplacement(scene: Scene, battle: BattleState, c: Combatant, depart: Pt, vers: Pt, cat: Catalogue, { env, enCourse }: { env?: MoveEnv; enCourse?: boolean } = {}): Pt[] | null {
  const geom = mountOf(battle, c) ?? c;
  if (mouvementDeVol(geom) != null) return trajetDroit(scene, depart, vers);
  const milieu = env ?? moveEnv(scene, battle, geom, cat);
  return pathTo(scene, depart, vers, enCourse ? enCourant(milieu) : milieu, cat);
}

function resoudreLaCase(get: Get, pt: Pt): MovementResolution {
  const battle = get().battle;
  const scene = get().scene;
  if (!battle) return { status: 'bloque', reason: 'horsCombat' };
  if (!scene) return { status: 'bloque', reason: 'sansScene' };
  const tour = mobileDuTour(get(), battle);
  // Marche épuisée ou close par l'Action : la zone de Course reste résoluble (LDB 15 l.41 ; CRB 036 l.239).
  const courseSeule = 'refus' in tour && (tour.refus === 'mouvementEpuise' || tour.refus === 'mouvementEntrelace') && tour.mobile && computeRunReach(get).size > 0;
  if ('refus' in tour && !courseSeule) return { status: 'bloque', reason: tour.refus };
  const active = tour.mobile!;
  const depart = 'case' in tour ? tour.case : active.pos!;
  const k = tileKey(pt.x, pt.y, pt.z ?? 0); // z-aware : une case de rempart (z1) ne matche plus la clé « x,y » du sol
  const reach = displayedReach(get);
  const inWalk = reach.has(k);
  const runReach = inWalk ? null : computeRunReach(get);
  if (!inWalk && !runReach?.has(k)) return { status: 'bloque', reason: 'horsDePortee' };
  const preview = battle.preview;
  if ((preview?.kind === 'deplacement' || preview?.kind === 'course')
    && preview.tile.x === pt.x && preview.tile.y === pt.y && (preview.tile.z ?? 0) === (pt.z ?? 0)) {
    return { status: 'possible', kind: preview.kind, path: preview.path, cost: preview.cost };
  }
  const path = cheminDuDeplacement(scene, battle, active, depart, pt, get().catalogue, { enCourse: !inWalk });
  if (!path || path.length < 2) return { status: 'bloque', reason: 'sansChemin' };
  return { status: 'possible', kind: inWalk ? 'deplacement' : 'course', path, cost: (inWalk ? reach.get(k) : runReach!.get(k)) ?? 0 };
}

/** Ennemis SANS Ligne de Vue depuis le héros actif pour un SORT (LDB 46 l.121) — même grisage
 *  que le tir, mais indépendant de l'arme portée (mode incantation). */
export function castOutOfSightTargetIds(get: Get): Set<string> {
  const battle = get().battle;
  const ids = new Set<string>();
  if (!battle) return ids;
  const active = activeCombatant(battle);
  if (!active || !controlsCombatant(get(), active) || !active.pos) return ids;
  const sort = battle.selectedSpellId ? entreeDe('spells', battle.selectedSpellId, get().catalogue) : undefined;
  for (const c of battle.combatants) {
    if (campOf(c) === campOf(active) || isOutOfAction(c, get().catalogue) || !c.pos) continue; // camp RELATIF
    if (!(sort && parUnBienDeLaCible(sort, active, c.id)) && (sortSansVoirSaCible(get(), active, c) || castTargetSightBlocked(get, active, c))) ids.add(c.id);
  }
  return ids;
}

/** Issue du Test opposé d'Esquive du Désengagement : le mover est l'« attaquant » du test ;
 *  une égalité parfaite (`egalite`) = statu quo (ni fuite, ni avantage à l'adversaire — LDB Tests). */
export function disengageOutcome(winner: VainqueurOppose): IssueOpposee {
  return winner === 'attaquant' ? 'reussite' : winner === 'egalite' ? 'egalite' : 'echec';
}

/** Lève l'Engagement de `mover` par le sacrifice de l'Avantage, dépensé par `campSpend` : la réserve du camp en mode
 *  « Avantage de groupe » (AA 11 l.37 ; AA 13 l.74), sinon l'Avantage ramené à 0, ou gardé par Impitoyable (LDB 10 l.591).
 *  LDB 15 l.47 ; CRB 035 l.47 */
export function sacrifierLAvantagePourPartir(get: Get, mover: Combatant): FaitDAvantage | null {
  const foes = adversairesEngages({ active: mover, battle: get().battle! });
  const fait = campSpend(get, mover, groupAdvantage(get().catalogue) ? retreatAdvantageCost(mover, get().catalogue) : Math.max(0, elanDe(mover) - keptAdvantageOnDisengage(mover, get().catalogue)));
  seDesengagerDe(get().battle!, mover, foes);
  return fait;
}

/** `mover` se Désengage de `foes` : chaque Engagement levé, chaque adversaire retenu parmi les quittés du Tour
 *  (`BattleState.quittes`). CRB 021 l.510 */
export function seDesengagerDe(battle: BattleState, mover: Combatant, foes: readonly Combatant[]): void {
  for (const f of foes) desengagerLeCouple(battle, mover, f);
  battle.quittes = [...(battle.quittes ?? []), ...foes.map((f) => f.id)];
}

/** Le déplacement rouvert à `mover` parti du contact : son Move de plus loin de `quitte`, l'adversaire dont il s'est
 *  Désengagé (`moveDeFuiteDe`), que l'annulation du déplacement ne reprend pas, et ses cases. LDB 15 l.47-49 ; CRB 035 l.47,
 *  l.51 ; CRB 021 l.278 */
export function rouvrirLeMouvement(get: Get, battle: BattleState, mover: Combatant, quitte: Combatant | undefined): Pick<BattleState, 'action' | 'reachable' | 'moveDeFuite' | 'moveSnapshot'> {
  const { scene, catalogue: cat } = get();
  const moveDeFuite = moveDeFuiteDe(battle, mover, quitte, echelleDe(scene), cat);
  const verse = moveDeFuite ? { moveDeFuite, moveSnapshot: null } : {};
  return { action: null, ...verse, reachable: casesDuMouvement(garanti(scene, mover.id, 'scène du Désengagement'), { ...battle, ...verse }, mover, cat) };
}

/** Les cases que `c` gagne de sa case avec le Mouvement qui lui reste, celles du Move de fuite réservées aux pas qui
 *  n'approchent pas l'adversaire quitté (`fuitSonAdversaire`). Vide sans case, ou quand `refusDuMouvement` le retient. */
export function casesDuMouvement(scene: Scene, battle: BattleState, c: Combatant, cat: Catalogue): Map<string, number> {
  const echelle = echelleDe(scene);
  if (!c.pos || refusDuMouvement(battle, c, echelle, cat)) return new Map();
  const geom = mountOf(battle, c) ?? c;
  const libre = movementRemaining(battle, c, echelle, cat);
  const enFuyant = movementRemaining(battle, c, echelle, cat, true);
  const reach = moveReachFor(geom, scene, c.pos, enFuyant, moveEnv(scene, battle, geom, cat), cat);
  return enFuyant > libre ? porteeFiltree(reach, (k) => reach.get(k)! <= libre || fuitSonAdversaire(battle, c, tileFromKey(k), echelle)) : reach;
}

/** Lance le Désengagement d'un combattant Engagé (LDB 15 l.43-49) : départ libre (LDB 85 l.253,
 *  l.373-374) résolu direct ; sinon il quitte d'abord les adversaires dont un allié couvre la retraite (CRB 021 l.228),
 *  puis ouvre contre les restants le MENU de ses options ouvertes — Avantage, Esquive opposée au foe le
 *  plus dangereux. Rouvre le mouvement si plus aucun foe vivant. Options : `noyau/combat/desengagement.ts`. */
export function startDisengage(get: Get, set: SetFn, mover: Combatant): void {
  const battle = get().battle!;
  const ctx = { active: mover, battle, scene: get().scene };
  const libre = voieDeDepartLibre(ctx, get().catalogue);
  const quitte = libre === 'sans-desengagement' ? undefined : adversaireDeReference(ctx, get().catalogue);
  const couverts = libre === 'sans-desengagement' ? [] : adversairesCouverts(ctx, get().catalogue);
  seDesengagerDe(battle, mover, couverts);
  if (libre || couverts.length) battle.log = prolonger(get(), battle.log, [evDuGeste('deplacement', { id: mover.id, nom: nomDe(mover) }, { verbe: 'seDesengager', voie: libre === 'sans-desengagement' ? 'plusPetits' : 'couvert' })]);
  const foes = adversairesEngages(ctx);
  if (!foes.length || libre) {
    if (libre) for (const f of foes) desengagerLeCouple(battle, mover, f);
    // Lien d'Engagement périmé (foe mort/parti) OU départ libre : rouvrir le déplacement normal.
    set({ battle: { ...battle, ...rouvrirLeMouvement(get, battle, mover, quitte) } });
    return;
  }
  // Les options du MENU (`noyau/combat/desengagement.ts`) : l'Avantage (LDB 15 l.47 ; AA 11 l.37), l'Esquive
  // (LDB 15 l.49) et la Fuite (LDB 15 l.61). Aucune ouverte → rien à offrir (pas de menu vide).
  const canSacrifice = peutSacrifierLAvantage(ctx, get().catalogue);
  const refusEsquive = refusDEsquiveDeDesengagement(ctx, get().catalogue);
  const canFuir = peutFuir(ctx);
  if (!canSacrifice && refusEsquive && !canFuir) return void refuserGesteDuSiege(get, set, refusEsquive);
  // Ouvre le MENU de choix contre l'adversaire de référence (`adversaireDeReference`).
  const foe = garanti(adversaireDeReference(ctx, get().catalogue), mover.id, 'adversaire du Désengagement');
  set({
    pendingDisengage: {
      moverId: mover.id,
      foeId: foe.id,
      canSacrifice,
      ...(refusEsquive ? { refusEsquive } : {}), // LDB 15 l.49
      canFuir, // LDB 15 l.61
      ...(acrobatiesOffertes(mover, get().catalogue) ? { acrobaties: true } : {}), // CRB 035 l.49
      phase: 'choix',
      atk: null,
      def: null,
      result: null,
    },
  });
  // « Une situation = une modale » : le Désengagement est hôté dans la cascade (rendu par sa fenêtre
  // via l'étape `jet:'desengagement'`). `pendingDisengage` reste le porteur de données/phases ; les
  // résolveurs ferment LES DEUX. La ligne d'attaque figée du foe et les portraits restent inchangés.
  const step = hostStep(get, { id: 'disengage', kind: 'desengagement', jet: 'desengagement', actorId: mover.id });
  if (step) openSequence(get, set, { title: tr('step.seDesengager'), icon: 'action/se-desengager', purpose: 'combat', steps: [step] });
}

/** Les cases où la Fuite mène `mover` loin de `foe` (`metresDeFuite`). LDB 15 l.68 ; LDB 14 l.179 ; CRB 035 l.55 */
export function casesDeLaFuite(scene: Scene, battle: BattleState, mover: Combatant, foe: Combatant, cat: Catalogue): Map<string, number> {
  const geom = mountOf(battle, mover) ?? mover;
  return geom.pos && foe.pos
    ? fleeReachable(scene, geom.pos, foe.pos, casesDansLaPortee(metresDeFuite(battle, mover, cat), echelleDe(scene)), enCourant(moveEnv(scene, battle, geom, cat)), cat)
    : new Map<string, number>();
}

/** Le créneau d'un adversaire Engagé du fuyard : un choix, dont le oui accorde `grantFreeAttack` au prix de
 *  `coutEnAvantage: 1` (`acheterUneAttaque`). CRB 035 l.57 ; CRB 037 l.21 */
export const creneauDeFuite = (): Flow => ({
  kind: 'choix', invite: tr('cs.fuiteCreneau'), icon: 'action/attaque-gratuite',
  options: ouiOuNon({ kind: 'effet', effet: { type: 'ops', on: 'caster', ops: [{ op: 'grantFreeAttack', weapon: 'held', when: 'immediate', coutEnAvantage: 1 }] } }),
});

/** L'op `grantFreeAttack` que porte `flow`. */
export function opDeLaFrappe(flow: Flow): Extract<GameOp, { op: 'grantFreeAttack' }> | undefined {
  let op: Extract<GameOp, { op: 'grantFreeAttack' }> | undefined;
  flowPorteUneOp(flow, (o) => o.op === 'grantFreeAttack' && !!(op = o));
  return op;
}

export const DONS_TUS = 'dons-tus';

/** Les Traits et les Talents de `c` se taisent le temps de ses frappes nues ; la clôture `rendreLesDons` les lui rend. TOS 28 l.73 */
export function taireLesDons(c: Combatant, label: string, cat: Catalogue): void {
  const dons = [...(c.traits ?? []).map(({ id }) => ({ category: 'traits' as const, id })), ...effectiveTalents(c, cat).map(({ talentId }) => ({ category: 'talents' as const, id: talentId }))];
  for (const don of dons) suspendSource(c, don, { scale: 'rounds', left: 1 }, label, `${DONS_TUS}-${don.category}-${don.id}`);
}
/** Le genre d'étape où un frappeur choisit le corps qu'il frappe, ou renonce à la frappe qui prendrait son Action. SWC 05 l.141 */
export const CORPS_A_FRAPPER_KIND = 'corpsAFrapper';
export const RENONCER_A_LA_FRAPPE = 'renoncer';

/** Ce que gèle la frappe `f` de `frappeur` sur `cibleId`, au rang de sa clé (`freeAttacksThisRound`). */
export const gelDeLaFrappe = (frappeur: Combatant, f: FileDeFrappes['frappes'][number], cibleId: string): FreeAttackFreeze =>
  ({ targetId: cibleId, cap: (frappeur.freeAttacksThisRound?.[f.cle] ?? 0) + 1, key: f.cle, ...(f.designee ? { designee: true } : {}), ...(f.apresLeCoup ? { apresLeCoup: f.apresLeCoup } : {}) });

/** `frappeur` porte la frappe accordée `f` à `cibleId`, son Action payée quand elle la prend (`prendLAction`). SWC 05 l.141 */
export function porterLaFrappe(get: Get, set: SetFn, frappeur: Combatant, f: FileDeFrappes['frappes'][number], cibleId: string): void {
  if (f.prendLAction) journaliser(get, set, payerLesActions(get, set, [frappeur.id], f.prendLAction), 'information', { actorId: frappeur.id });
  runCombatFlow({ get, set, target: frappeur, caster: frappeur, label: f.label, freeAttack: gelDeLaFrappe(frappeur, f, cibleId), ...(f.jetDeLAuteur || f.source ? { opsCtx: { ...(f.jetDeLAuteur ? { jetDeLAuteur: f.jetDeLAuteur } : {}), ...(f.source ? { source: f.source } : {}) } } : {}) }, f.flow);
}

/** `c` a-t-il quitté la rencontre, mort ou sorti ? Un Inconscient y reste. LDB 21 l.39 */
export const disparuDeLaRencontre = (c: Combatant): boolean => c.dead === true || c.outOfRencontre === true;
/** L'attaque accordée `op` peut-elle viser `c` ? Celle qui va au vivant le plus proche frappe aussi qui gît hors de combat. TOS 21 l.25 */
export const aPorteeDeFrappe = (c: Combatant, op: ReturnType<typeof opDeLaFrappe>, cat: Catalogue): boolean => (op?.versLePlusProche ? !disparuDeLaRencontre(c) : !isOutOfAction(c, cat));

/** `c` fuit-il sans rien donner à ses adversaires (op `fuiteSansRiposte`) ? AA 06 l.507 */
export const fuitSansRiposte = (c: Combatant, cat: Catalogue): boolean => opsDuPorteur(c, 'fuiteSansRiposte', cat).length > 0;

/** Qui tient l'objet que désigne l'effet posé par le lancer de `impose` (`ActiveEffect.objetUid`) ; `undefined` sans lui. PDTC 27 l.15 */
export function tenantDeLObjetDuSort({ combatants }: Pick<BattleState, 'combatants'>, { lanceurId, sort }: NonNullable<ReturnType<typeof mouvementImpose>>): Combatant | undefined {
  const uid = combatants.flatMap((k) => (k.activeEffects ?? []).filter((e) => {
    const lancer = lancerDe(e);
    return e.objetUid !== undefined && lancer?.spellId === sort && lancer?.casterId === lanceurId;
  }))[0]?.objetUid;
  return uid === undefined ? undefined : combatants.find((k) => k.items?.some((i) => i.uid === uid && !i.destroyed && !i.horsDuMonde));
}

/** Le milieu de la zone qu'a posée le lancer de `impose`, point qui se rejoint comme un corps ; `undefined` sans zone. PDTC 27 l.267 */
export function milieuDuSort(battle: BattleState, { lanceurId, sort }: NonNullable<ReturnType<typeof mouvementImpose>>): { pos: Pt } | undefined {
  const zone = zonesEnJeu({ battle }).find((z) => z.casterId === lanceurId && z.source?.kind === 'sort' && z.source.id === sort);
  const pos = zone && milieuDeLaZone(zone);
  return pos && { pos };
}

/** La Fuite de `moverId` devant `foeId` sur l'état `s`, que `completeFlee` complète : sa bataille, sa scène, le fuyard et
 *  son adversaire ; aucune s'il en manque un. Lue par `completeFlee` et par l'annonce de l'étape de reprise
 *  (`mouvementDeFuite`). */
export function laFuite(s: Pick<Jeu, 'battle' | 'scene'>, moverId: string, foeId: string) {
  const { battle, scene } = s;
  const mover = battle && inBattleId(battle, moverId);
  const foe = battle && inBattleId(battle, foeId);
  return battle && scene && mover && foe ? { battle, scene, mover, foe } : null;
}

/** Les États Brisés d'une Fuite ratée sur le fuyard (LDB 15 l.66), et leur pose. Partagé par `completeFlee` et
 *  l'annonce de son étape de reprise (`mouvementDeFuite`), qui le joue sur une copie. */
export function poserLeBrise(fuyard: Combatant, broken: number, cat: Catalogue): Applique {
  return broken > 0 ? poserLEtat(fuyard, COND.brise, broken, cat) : [];
}

/** Le Corps à corps « brut » (`testDeCombatBrut`) de `foe`, figé pour le Test opposé d'un Désengagement ou d'Au contact.
 *  LDB 15 l.49 ; LDB 62 l.176 */
export function corpsACorpsFige(s: Parameters<typeof conditionsTenues>[0] & CatalogueDeLaPartie, foe: Combatant): { test: TestDesigne; aT: TestResult } {
  const { teste, ligne } = testDeCombatBrut(foe, 'melee', foe.weapons[0], s.catalogue);
  return { test: teste, aT: rollFrozenOpposedAttacker(foe, teste, 'intermediaire', conditionsTenues(s), s.catalogue, ligne) };
}

/** L'étape du Test opposé de Corps à corps d'Au contact de `mover` contre `foe` : le jet de `foe` figé à la construction
 *  (`corpsACorpsFige`), que `mover` doit remporter. LDB 62 l.176 ; LDB 12 l.160 ; LDB 14 l.215 */
function etapeDAuContact(get: Get, passe: LaissezPasser, mover: Combatant, foe: Combatant): BuiltCascadeStep | undefined {
  const cat = get().catalogue;
  return monoStep({
    id: idDansLaSequence(get, 'auContact'), kind: 'auContact', label: tr('fenetre.auContact'), actor: mover,
    ...testDeCombatBrut(mover, 'melee', mover.weapons[0], cat), difficulty: 'intermediaire',
    stake: stakeRef('flux', 'au-contact-test', undefined, cat),
    meta: { passe, source: { kind: 'regle', id: 'au-contact' }, opposed: { ...corpsACorpsFige(get(), foe), attackerId: foe.id, attackerName: nomDe(foe), difficulty: 'intermediaire', defenderMustWin: true, issueDuFige: true } },
    annulable: {},
  }, cat);
}

/** Ouvre l'étape d'Au contact de `mover` contre `foe` (`etapeDAuContact`). LDB 62 l.176 */
export function startAuContact(get: Get, set: SetFn, passe: LaissezPasser, mover: Combatant, foe: Combatant): void {
  const step = etapeDAuContact(get, passe, mover, foe);
  if (step) ouvrirLEtape(get, set, step, tr('fenetre.auContact'));
}

/** Ancrage de regle des effets d'Empoignade (LDB 14 l.159-161) — entree `empoignade` de `regles.json`. */
export const GRAPPLE_SOURCE = { kind: 'regle', id: 'empoignade' } as const;

/** La Force « brute » de `c` au Test opposé d'Empoignade, à la valeur de sa Caractéristique. LDB 14 l.161 ; LDB 16 l.64 */
const ligneDeForceBrute = (c: Combatant, etat: EtatTestCtx, cat: Catalogue) =>
  ({ valeur: effectiveChar(c, 'force', cat), valeurEtrangere: true as const, surLaCible: baseTestModLines(c, 'force', etat, cat) });

/** L'étape du Test opposé de Force d'Empoignade de `actor` contre `foe` : le jet de `foe` figé à la construction
 *  (`rollFrozenOpposedAttacker`), que `actor` doit remporter ; `membre`, la gratuite de Tentacule qui le paie. LDB 14 l.161 ;
 *  LDB 12 l.160 ; LDB 16 l.64 ; LDB 85 l.405 */
export function etapeDEmpoignade(get: Get, passe: LaissezPasser, actor: Combatant, foe: Combatant, membre: string | undefined): BuiltCascadeStep | undefined {
  const cat = get().catalogue;
  const aT = rollFrozenOpposedAttacker(foe, { characteristic: 'force' }, 'intermediaire', conditionsTenues(get()), cat, ligneDeForceBrute(foe, GRAPPLE_TEST_CTX, cat));
  const selonLaTaille = issuesSelonLaTaille(corpsQuiForce(get().battle, foe), corpsQuiForce(get().battle, actor), cat);
  return monoStep({
    id: idDansLaSequence(get, 'empoignade'), kind: 'empoignade', label: tr('fenetre.empoignade'), actor,
    ligne: { test: { characteristic: 'force', contexte: 'etat' }, ...ligneDeForceBrute(actor, { ...GRAPPLE_TEST_CTX, contexte: 'etat' }, cat) },
    difficulty: 'intermediaire', stake: derivedStake(GRAPPLE_SOURCE, cat),
    meta: { passe, source: GRAPPLE_SOURCE, opposed: { aT, attackerId: foe.id, attackerName: nomDe(foe), test: { characteristic: 'force' }, difficulty: 'intermediaire', defenderMustWin: true, issueDuFige: true, ...(selonLaTaille ? { selonLaTaille } : {}) }, ...(membre ? { membre } : {}) },
    annulable: {},
  }, cat);
}

/** Le choix d'ouverture de `actor` qui peut briser l'Empoignade avec `foe` (`voie`) : le Test, refusé faute de son prix
 *  (`refusDuPrixDeLEmpoignade`), ou briser ; par défaut la voie, briser quand le Test est refusé. LDB 14 l.161 ; LDB 85 l.405 */
export function ouvertureDEmpoignade(get: Get, passe: LaissezPasser, actor: Combatant, foe: Combatant, membre: string | undefined, voie: 'briser' | 'tester'): BuiltCascadeStep | undefined {
  const refus = refusDuPrixDeLEmpoignade(get().scene, get().battle!, actor, foe, membre, get().catalogue);
  return choiceStep({
    id: idDansLaSequence(get, 'ouvertureDEmpoignade'), kind: 'ouvertureDEmpoignade', label: tr('fenetre.empoignade'), actorId: actor.id,
    options: (['tester', 'briser'] as const).map((key) => ({ key, label: tr(`valeur.${key}`), ...(key === 'tester' && refus ? { refus } : {}) })),
    defaultChoice: refus ? 'briser' : voie,
    stakeRule: { category: 'regles', id: GRAPPLE_SOURCE.id }, meta: { passe, source: GRAPPLE_SOURCE, adversaire: foe.id, ...(membre ? { membre } : {}) },
    annulable: {},
  });
}

/** Une victoire d'Empoignade (LDB 14 l.161) : applique `win[mode]` (DONNÉE) — `liberer` se libère SOI-MÊME,
 *  `degats`/`empetrer` frappent l'adversaire — et rend ses faits, la Localisation des `degats` en tête. `issue` = celle du Test gagné (→ `ctx.issue`) ;
 *  `forceRoll` = jet de Force du VAINQUEUR (Localisation au lancer de Force, l.161). MUTE actor/foe ; ne touche NI
 *  `battle` NI `pending`, que son appelant pose. */
export function resolveGrappleWin(actor: Combatant, foe: Combatant, mode: IssueDEmpoignade, issue: IssueDeTest, forceRoll: number, idNeuf: FabriqueDId, cat: Catalogue = catalogueDuProcessus(), crochets: Pick<OpsCtx, 'onPerteHorsCoup' | 'onLacher' | 'martyrDe'> = {}): Applique {
  const lieu = hitLocationByShape(reverseRoll(forceRoll), foe.bodyShape, cat); // LDB 14 l.163
  const faits = applyOps(mode === 'liberer' ? actor : foe, reglesDEmpoignade(cat).win[mode], {
    ...crochets, idNeuf, caster: actor, auteurId: actor.id, issue, source: GRAPPLE_SOURCE, catalogue: cat,
    location: lieu, weapon: { ...unarmedWeapon(undefined, cat), bypass: 'all' }, jet: { roll: forceRoll, critical: false },
  });
  if (mode !== 'degats') return faits;
  return [entreeDeFait(foe, { genre: 'localisation', cible: foe.id, camp: campOf(foe), valeur: lieu }, { entite: GRAPPLE_SOURCE }), ...faits];
}

/** Case ATTEIGNABLE d'où `mover`, posé là (`positionPosee`), est au contact de `target` (`auContact`) sans la recouvrir et
 *  qui coûte le moins de Mouvement (point d'arrivée d'une Charge). */
export function bestAdjacentReachable(reach: Map<string, number>, scene: Scene | null, mover: Combatant, target: Combatant, cat: Catalogue = catalogueDuProcessus()): Pt | null {
  let best: Pt | null = null;
  let bestD = Infinity;
  for (const k of reach.keys()) {
    const t = tileFromKey(k);
    const pose = { ...mover, pos: positionPosee(scene, t, cat) };
    if (!auContact(scene, pose, target, cat) || distanceAuSol(scene, pose, { ...target, pos: target.pos! }, cat) === 0) continue;
    const d = reach.get(k)!;
    if (d < bestD) {
      bestD = d;
      best = t;
    }
  }
  return best;
}

/** Cases de Mouvement LIBRE cliquables MAINTENANT (préfixe `mobileDuTour`) : Marche restante
 *  (mouvement décomposable), géométrie de la monture, règle M-A-M, filtre Brisé. Vide si Engagé
 *  (le déplacement passe par le Désengagement — LDB 15 l.45). Source unique pour l'affichage ET la
 *  validation des clics de déplacement. */
export function computeMoveReach(get: Get<JeuAvecCatalogue>): Map<string, number> {
  const { battle, scene } = get();
  if (!battle || !scene) return new Map();
  const tour = mobileDuTour(get(), battle);
  if ('refus' in tour) return new Map();
  const active = tour.mobile;
  return briseFleeFilter(get, scene, battle, active, casesDuMouvement(scene, battle, active, catalogueDu(get())), catalogueDu(get()));
}

/** État qui verrouille l'Action et le Mouvement (`doitFuir`) : LDB 16 l.52. Cases hors de vue de tout
 *  adversaire (`tileSeenByFoe` faux) s'il y en a, sinon celles qui ne rapprochent pas. */
function briseFleeFilter(get: Get<JeuAvecCatalogue>, scene: Scene, battle: BattleState, active: Combatant, reach: Map<string, number>, cat: Catalogue): Map<string, number> {
  if (!doitFuir(battle, active, cat)) return reach;
  const foes = battle.combatants.filter((c) => campOf(c) !== campOf(active) && !isOutOfAction(c, cat) && c.pos);
  if (!foes.length) return reach;
  const yeux = foes.filter((f) => apercoit(f, active, cat));
  const voiles = new Map(yeux.map((f) => [f, voileDuLieu(get(), f)]));
  const hiddenTiles = porteeFiltree(reach, (k) => !tileSeenByFoe(scene, yeux, pointDeVueDe(active, tileFromKey(k)), (f) => voiles.get(f), cat));
  if (hiddenTiles.size) return hiddenTiles; // une cachette atteignable → s'y mettre à l'abri (RAW)
  const distNow = Math.min(...foes.map((e) => distanceEntre(echelleDe(scene), active.pos!, e.pos!)));
  return porteeFiltree(reach, (k) => {
    const t = tileFromKey(k);
    return Math.min(...foes.map((e) => distanceEntre(echelleDe(scene), t, e.pos!))) >= distNow;
  });
}

/** Où la monture Brisée de `cavalier`, qui partage son tour (`sansTourPropre`), l'emporte avec le Mouvement qui lui reste : hors de vue de
 *  l'adversaire si elle le peut, sinon au plus loin de lui, Engagée ou non ; aucune case quand rien ne vaut mieux que la sienne. AA 09 l.63 */
export function caseDeLaMontureEmportee(get: Get<JeuAvecCatalogue>, cavalier: Combatant): Pt | undefined {
  const { battle, scene } = get(), cat = catalogueDu(get());
  const monture = battle && mountOf(battle, cavalier);
  if (!battle || !scene || !cavalier.pos || !monture || !sansTourPropre(battle.combatants, monture, cat) || !isActionLocked(monture, cat)) return undefined;
  const foes = battle.combatants.filter((c) => campOf(c) !== campOf(cavalier) && !isOutOfAction(c, cat) && c.pos);
  const yeux = foes.filter((f) => apercoit(f, cavalier, cat));
  const voiles = new Map(yeux.map((f) => [f, voileDuLieu(get(), f)]));
  const vue = (p: Pt): boolean => tileSeenByFoe(scene, yeux, pointDeVueDe(monture, p), (f) => voiles.get(f), cat);
  const distance = (p: Pt): number => Math.min(...foes.map((e) => distanceEntre(echelleDe(scene), p, e.pos!)));
  if (!foes.length || !vue(cavalier.pos)) return undefined;
  const cases = [...briseFleeFilter(get, scene, battle, cavalier, casesDuMouvement(scene, battle, cavalier, cat), cat).keys()].map(tileFromKey);
  const loin = cases.reduce<Pt | undefined>((m, p) => (m && distance(m) >= distance(p) ? m : p), undefined);
  return loin && (distance(loin) > distance(cavalier.pos) || !vue(loin)) ? loin : undefined;
}

/** Zone NOMINALE de Course (LDB 15 l.41) : le budget `budgetDeCourse` depuis la case courante — affichée dans une autre couleur ; un clic dedans demande le Test de
 *  la fiche `course`, le déplacement réel dépendant du jet. Verdict : `refusDeCourse`. */
export function computeRunReach(get: Get<JeuAvecCatalogue>): Map<string, number> {
  const { battle, scene } = get();
  if (!battle || !scene || battle.over) return new Map();
  // Mode-CASE (#198, résidus) : Pousser/Téléportation/pose de zone posent LEUR PROPRE ensemble dans
  // `battle.reachable` (déjà priorisé par `displayedReach` ci-dessous) — la zone de Course NOMINALE
  // (Marche+Course normales) n'a pas de sens pendant ces modes et ne doit pas s'y superposer (sinon la
  // grille 'course', qui porte `data-tile`, ratisse toute la carte au lieu du seul ensemble du mode).
  if (battle.reachable.size > 0) return new Map();
  const active = activeCombatant(battle);
  if (!active || !controlsCombatant(get(), active) || !active.pos) return new Map();
  if (refusDeCourse(scene, battle, active, catalogueDu(get()))) return new Map();
  const geom = mountOf(battle, active) ?? active;
  const reach = moveReachFor(geom, scene, active.pos, budgetDeCourse(battle, active, echelleDe(scene), catalogueDu(get())), enCourant(moveEnv(scene, battle, geom, catalogueDu(get()))), catalogueDu(get()));
  return briseFleeFilter(get, scene, battle, active, reach, catalogueDu(get()));
}

/** Les sauts ouverts à `c` depuis sa case, chacun jugé (`sautsDuTour`) puis tenu à la fuite qu'un État lui impose
 *  (`briseFleeFilter`) et à la cible que son tour lui impose (`eloigneDeSaCibleImposee`). SOURCE UNIQUE de la zone du joueur, de
 *  son clic (`sautVersLaCase`) et de l'IA (`buildAiInput`). LDB 15 l.76 ; CRB 032 l.39 ; LDB 16 l.52 ; LDB 21 l.33 */
export function sautsOuverts(get: Get<JeuAvecCatalogue>, c: Combatant): SautDuTour[] {
  const { battle, scene } = get();
  const cat = catalogueDu(get());
  if (!battle || !scene || refusDeSaut(scene, battle, c, cat)) return [];
  const ouverts = sautsDuTour(scene, battle, c, cat).filter((s) => !s.refus && !eloigneDeSaCibleImposee(get, c, s.arrivee));
  const cle = ({ arrivee: a }: SautDuTour) => tileKey(a.x, a.y, a.z ?? 0);
  const permises = briseFleeFilter(get, scene, battle, c, new Map(ouverts.map((s) => [cle(s), s.cases])), cat);
  return ouverts.filter((s) => permises.has(cle(s)));
}

/** La zone de saut de l'actif que ce siège mène : la case d'arrivée de chaque saut ouvert (`sautsOuverts`) → ses cases. */
export function computeLeapReach(get: Get<JeuAvecCatalogue>): Map<string, number> {
  const { battle } = get();
  const active = battle && !battle.over && battle.action === null ? activeCombatant(battle) : undefined;
  if (!active || !controlsCombatant(get(), active)) return new Map();
  return new Map(sautsOuverts(get, active).map(({ arrivee: a, cases }) => [tileKey(a.x, a.y, a.z ?? 0), cases]));
}

/** Le saut ouvert de l'actif `c` vers la case `pt`, ou la raison qui le refuse. */
export function sautVersLaCase(get: Get<JeuAvecCatalogue>, c: Combatant, pt: Pt): { saut: SautDuTour } | { refus: RaisonDuRefus } {
  const { battle, scene } = get();
  const cat = catalogueDu(get());
  const memeCase = ({ arrivee: a }: SautDuTour) => a.x === pt.x && a.y === pt.y && (a.z ?? 0) === (pt.z ?? 0);
  const ouvert = sautsOuverts(get, c).find(memeCase);
  if (ouvert) return { saut: ouvert };
  const saut = battle ? sautsDuTour(scene, battle, c, cat).find(memeCase) : undefined;
  if (!saut) return { refus: { motif: 'aucunSautVersLaCase' } };
  const cible = eloigneDeSaCibleImposee(get, c, pt) ? cibleImposee(get(), () => voileDuLieu(get(), c), c, cat) : null;
  return { refus: saut.refus ?? (cible ? refusHorsDeLaCibleImposee(c, cible, 'frenesieDoitCharger', cat) : { motif: 'caseHorsDAtteinte' }) };
}

/** Budget NOMINAL de la zone de Course depuis la case courante, avant DR : le Mouvement restant et la réserve qu'une Course
 *  gratuite verserait (`reserveDeCourse`), sinon le budget du Tour de Course (`budgetDuTourDeCourse`) moins le parcouru.
 *  LDB 15 l.41 ; CRB 036 l.239. SOURCE UNIQUE de la zone du joueur (`computeRunReach`) et
 *  de la décision de l'IA (`aiApproachPlan`). */
export function budgetDeCourse(battle: BattleState, active: Combatant, echelle: Echelle, cat: Catalogue = catalogueDuProcessus()): number {
  if (courseGratuite(active, cat)) return movementRemaining({ ...battle, reserveDeMouvement: reserveDeCourse(battle, active, 0, echelle, cat) }, active, echelle, cat);
  return resteDuBudget(battle, budgetDuTourDeCourse(battle, active, 0, echelle, cat), echelle);
}

/** Budget d'une CHARGE (LDB 15 l.35-37) : la portée de Course du Mouvement du Tour (`chargeReach`), réduite de ce que la
 *  `cible` Engagée ôte à qui l'assaille (op `ralentitLAssaut`), la Marche au moins (DPG 34 l.325) ; `null`, sans cible
 *  élue. SOURCE UNIQUE de la zone du joueur (`computeChargeReach`) et de la décision de l'IA (`aiApproachPlan`). */
export function budgetDeCharge(battle: BattleState, active: Combatant, cible: Combatant | null, echelle: Echelle, cat: Catalogue = catalogueDuProcessus()): number {
  const marche = mouvementDeMarche(battle, active, cat);
  const runMult = runMultiplier((mountOf(battle, active) ?? active).traits, cat);
  const perdus = cible ? passiveMods(cible, cat).reduce((m, { op }) => m + (op.op === 'ralentitLAssaut' ? op.metres : 0), 0) : 0;
  return chargeReach(marche, runMult, echelle, perdus);
}

/** Zone d'arrivée d'une CHARGE (LDB 15 l.35-37) : les cases atteignables avec le budget `chargeReach`
 *  (`engine/movement`). Verdict : `refusDeCharge`, celui de la case `charge-possible`. Vide quand la Charge
 *  n'est pas offerte. */
export function computeChargeReach(get: Get<JeuAvecCatalogue>): Map<string, number> {
  const { battle, scene } = get();
  if (!battle || !scene || battle.over) return new Map();
  const active = activeCombatant(battle);
  if (!active || !controlsCombatant(get(), active) || !active.pos) return new Map();
  if (refusDeCharge(scene, battle, active, catalogueDu(get()))) return new Map();
  const geom = mountOf(battle, active) ?? active;
  return moveReachFor(geom, scene, active.pos, budgetDeCharge(battle, active, null, echelleDe(scene), catalogueDu(get())), enCourant(moveEnv(scene, battle, geom, catalogueDu(get()))), catalogueDu(get()));
}

/** Cases cliquables affichées/validées : budget SPÉCIAL stocké (Course, post-Désengagement)
 *  prioritaire, sinon Marche restante dérivée. */
export function displayedReach(get: Get<JeuAvecCatalogue>): Map<string, number> {
  const battle = get().battle;
  if (!battle) return new Map();
  return battle.reachable.size > 0 ? battle.reachable : computeMoveReach(get);
}

/**
 * L'ALLURE de l'approche de l'IA (LDB 15 l.35-41), sa DÉCISION seule : la Marche si elle amène au contact ; sinon une
 * CHARGE dans la zone du joueur (`budgets.charge`) qui y amène ; sinon une COURSE dans sa zone nominale
 * (`budgets.course`), dont l'étape se joue au geste (`ouvrirLaCourse`), plus loin que la Marche. Un budget `null` :
 * l'allure que la porte du joueur refuse (`budgetsDAllure`) ; `chargeVers`, celui de la Charge vers une cible élue. Une marche au but
 * (`versLeBut`) ne charge pas. `auContact` : le plan finit au contact de sa cible. Pure.
 */
export function aiApproachPlan(
  input: EnemyTurnInput,
  action: EnemyAction,
  budgets: { charge: number | null; course: number | null }, chargeVers: (cible: Combatant) => number, cat: Catalogue = catalogueDuProcessus(),
): { plan: EnemyAction; allure: AllureDeLIA; auContact: boolean } {
  const enemy = input.enemy;
  const adversaires = adversairesDe(input);
  const atContact = (a: EnemyAction): a is Extract<EnemyAction, { kind: 'deplacement' }> =>
    a.kind === 'deplacement' && distanceDeContact(input.scene, { ...enemy, pos: positionPosee(input.scene, a.to) }, adversaires.find((h) => h.id === a.thenTargetId) ?? adversaires[0], cat) <= meleeReachTiles(enemy.weapons, echelleDe(input.scene));
  const none = { plan: action, allure: 'marche' as const, auContact: atContact(action) };
  if (action.kind !== 'deplacement' || input.movement <= 0) return none;
  if (!enemy.weapons.some((w) => w.type === 'melee')) return none;
  if (none.auContact && !action.versLeBut) return none; // la Marche suffit déjà
  // Les deux ré-énumérations ci-dessous rejouent l'approche à un budget de mouvement SUPÉRIEUR sur la
  // MÊME géométrie : elles partagent les mémos de la décision, Ligne de Vue, distances à fermer et Blessures espérées (posés par
  // `buildAiInput` ; un appel PUR sans mémo en reçoit ici) — une case ou une cible n'est évaluée qu'une fois.
  const inp: EnemyTurnInput = { ...input, losMemo: input.losMemo ?? makeLosMemo(input.scene, input.voile, cat), memoDeLaDecision: input.memoDeLaDecision ?? nouveauMemoDeLaDecision() };
  const cibleDuPas = (a: Extract<EnemyAction, { kind: 'deplacement' }>) => adversaires.find((h) => h.id === a.thenTargetId);
  const vite: EnemyTurnInput = { ...inp, env: enCourant(inp.env), dUnTrait: true };
  const chargeA = (movement: number) => (movement > input.movement ? chooseEnemyAction({ ...vite, movement }) : null);
  let charge = budgets.charge != null && !action.versLeBut ? chargeA(budgets.charge) : null;
  const elue = charge && atContact(charge) ? cibleDuPas(charge) : undefined;
  if (elue && chargeVers(elue) < budgets.charge!) charge = chargeA(chargeVers(elue)); // DPG 34 l.325
  if (charge?.kind === 'deplacement' && !charge.versLeBut && atContact(charge)) return { plan: charge, allure: 'charge', auContact: true };
  const run = budgets.course != null && budgets.course > input.movement ? chooseEnemyAction({ ...vite, movement: budgets.course }) : action;
  if (run.kind === 'deplacement' && tileKey(run.to.x, run.to.y, run.to.z ?? 0) !== tileKey(action.to.x, action.to.y, action.to.z ?? 0))
    return { plan: run, allure: 'course', auContact: atContact(run) };
  // La Course ne porte pas plus loin que le plan de Marche : marcher normalement (pas d'Action gâchée).
  return none;
}

/** Les sources de PEUR actives dont `dest` RAPPROCHE l'acteur (LDB 21 l.27) — aucune s'il est immunisé à la
 *  Psychologie. « Sous l'emprise » : `sousPeur`. Pure. */
export function fearedSourcesTowards(get: Get, battle: BattleState, active: Combatant, dest: Pt) {
  const { pos } = active;
  if (!pos || isPsychImmune(active, undefined, get().catalogue)) return [];
  const { scene, campaignNarratif, catalogue: cat } = get();
  return peursDe(battle, active, cat).flatMap((p) => {
    if (p.sourceId === undefined) return [];
    const src = sourcePsyAuCombat(battle, p.sourceId, cat);
    const { ancre } = src;
    if ((ancre && isOutOfAction(ancre, cat)) || !src.pos.some((p) => distanceEntre(echelleDe(scene), dest, p) < distanceEntre(echelleDe(scene), pos, p))) return [];
    if (src.genre === 'objet' && (!scene || !sourcesPsyEnVue(battle, scene, voileDuLieu(get(), active), active, (c) => c.id === ancre?.id, objetDuNarratif(campaignNarratif, cat), cat)
      .some((enVue) => idDeSource(enVue) === src.id))) return [];
    return [src];
  });
}

/** L'allégeance de `c` lui laisse-t-elle refuser un ordre ? VDM 08 l.548 ; DSLF 022 l.13 */
export const estPrudent = (c: Combatant): boolean => !!effetAgissant(c, 'allegeance')?.allegeance?.prudent;

/** Le refus de `c`, dont l'allégeance est `prudente`, de sauter, de suivre un `chemin` que coupe une zone qui blesse, ou, devant tout
 *  `danger`, d'attaquer une `cible` plus grande que lui de deux crans ; `null` : il obéit. VDM 08 l.548 ; DSLF 022 l.13 */
export function refusDuPrudent(get: Get<JeuAvecCatalogue>, c: Combatant, ordre: { saut: true } | { chemin: readonly Pt[] } | { cible: Combatant }): RaisonDuRefus | null {
  if (!estPrudent(c)) return null;
  const s = get(), cat = catalogueDu(s);
  const blesse = (z: BattleZone): boolean => [z.onCross, z.perRound].some((flow) => flow && flowPorteUneOp(flow, opIsDamage));
  const perilleux = 'saut' in ordre || ('cible' in ordre ? effetAgissant(c, 'allegeance')?.allegeance?.prudent === 'danger' && sizeGap(ordre.cible.size, c.size, cat) >= 2
    : zonesEnJeu(s).some((z) => blesse(z) && zoneTraversee(z, c, ordre.chemin, s.scene, cat)));
  return perilleux ? { motif: 'ordreTropDangereux', qui: nomDe(c) } : null;
}

/** Le geste de `active` vers `dest` est-il retenu par sa Peur : refusé au `battle.fearGate` raté, ou différé derrière
 *  l'étape `etapeDApproche`, qui rejoue `intent` sur une réussite ? Lu par le clic-sol, la Charge et le
 *  déplacement-attaque. LDB 21 l.27 */
export function retenuParLaPeur(
  get: Get, set: SetFn, active: Combatant, dest: Pt,
  intent: { kind: 'tile'; pt: Pt; intentionId?: IdDIntention } | { kind: 'entity'; id: string; intentionId?: IdDIntention },
): boolean {
  const battle = get().battle;
  if (!battle || battle.fearGate === 'passed') return false;
  const craintes = fearedSourcesTowards(get, battle, active, dest);
  const [feared] = craintes;
  if (!feared) return false;
  if (battle.fearGate === 'failed') return refuserGeste(get, set, { motif: 'fearNoApproach', qui: nomDe(active), source: feared.nom });
  const { scene, campaignNarratif, catalogue: cat } = get();
  const test = testDeRegle('calme-d-approche', 'se-rapprocher', cat);
  const geste = intent.kind === 'tile' ? { x: intent.pt.x, y: intent.pt.y, ...(intent.pt.z != null ? { z: intent.pt.z } : {}) } : { adversaire: intent.id };
  const sources = scene ? sourcesPsyEnVue(battle, scene, voileDuLieu(get(), active), active, (c) => !isOutOfAction(c, cat), objetDuNarratif(campaignNarratif, cat), cat) : [];
  const step = monoStep({
    id: idDansLaSequence(get, APPROCHE_KIND), kind: APPROCHE_KIND, label: tr('fenetre.approche'), actor: active,
    ligne: { test: { ...test, contexte: 'psych', psych: PSY.peur, psychGroups: groupesDesSources({ battle, sources }, craintes.map((s) => s.id), cat) } }, difficulty: test.difficulty,
    contexte: 'psych', // ADE II 09 l.33
    stake: stakeRef('flux', 'approche-test', undefined, cat),
    meta: { source: { kind: 'psychologie', id: PSY.peur }, sourcePsy: feared.id, ...geste, ...(intent.intentionId ? { intentionId: intent.intentionId } : {}) },
    annulable: {},
  }, cat);
  set({ battle: { ...battle, preview: null } });
  if (step) ouvrirLEtape(get, set, step, tr('fenetre.approche'));
  return true;
}

export type AttackPlan =
  | { kind: 'attaque' }
  | { kind: 'charge'; dest: Pt; path: Pt[]; adv: 0 | 1 }
  | { kind: 'deplacementEtAttaque'; dest: Pt; path: Pt[]; cost: number }
  | { kind: 'bloque'; reason: RaisonDuRefus };

/** Les cibles qu'un projectile de la volée peut toucher, la principale d'abord : elle, puis les adversaires du tireur à
 *  `rayonMeters` d'elle et dans sa Ligne de vue. ADE II 04 l.287 */
export function ciblesDeLaVolee(get: Get, attacker: Combatant, principale: Combatant, rayonMeters: number): Combatant[] {
  const { battle, scene, catalogue: cat } = get();
  if (!battle || !attacker.pos || !principale.pos) return [];
  return combatantsWithinRadius(
    scene, principale.pos, principale.altitude, porteeEnCases(rayonMeters, echelleDe(scene)), battle.combatants,
    (c) => (c === principale ? !isOutOfAction(c, cat) : peutPrendrePourCible(attacker, c, cat)) && !refusDuDetourne(get, attacker, c) && !cibleMasquee(get, attacker, c)
      && !motifDeSeparation(get().battle?.combatants ?? [], attacker, c, cat, attacker.mannedPoste?.item.uid),
    (_centre, c) => distanceDeCombat(scene, principale, c, cat),
  );
}
