/**
 * VOYAGE MARITIME jour par jour (MDG 13 « Navigation maritime » + ch.15 « Longs voyages ») —
 * EXTENSION de la machinerie de voyage (`travelFlow`) : mêmes briques (TravelPlan, halte de nuit
 * `ouvrirLeRepos`, entretien quotidien `runDailyUpkeep`, recap), la RÉSOLUTION du jour est navale.
 *
 * Une route MARITIME (`MapRoute.voie`) se voyage sur le NAVIRE DE CAMPAGNE (`state.vessel`) ; sa
 * distance `km` est en MILLES (les tables RAW sont en milles — ch.15 l.57-78). La journée en mer :
 *  1. MÉTÉO du jour (ch.13 l.164) + direction du vent (rose, l.250) — témoin, au recap ;
 *  2. vent « Affaler les voiles » (l.288) → Test d'équipage d'AFFALER (modale, #65) — échec :
 *     Critique au Gréement ; tant que ça souffle, ancre ou dérive à 25 % ;
 *  3. Test d'équipage de PROGRESSION (modale, #65) : milles du jour = 18 × M effectif (vent ch.13
 *     l.276, Salissures l.152, Clinfoc ch.12 l.256), ±10 %/DR (ch.15 l.78) ;
 *  4. arrivée à portée du SIGNAL du port (`MapPlace.port.signal`, phare ou clocher) → Test d'équipage de
 *     PERCEPTION (modale, #65 — « voir la lumière d'un phare », l.337 ; clocher, l.351) : réussite → bonus
 *     d'Orientation (l.335, l.351) ;
 *  5. Test d'équipage d'ORIENTATION quotidien (modale, #65 — « un Test par jour de voyage », l.311)
 *     → Repères / Changement de cap (retard %, quart de tour, demi-tour) ;
 *  6. CRISE en cours (Poursuite ch.13 l.354 / Tourbillon l.514) : un Test d'équipage par manche
 *     (modales POURSUITE / MANŒUVRE, #65) jusqu'à l'issue ;
 *  7. INFESTATION de la cale (`vessel.infestation`, op `infestation`) : Test d'équipage étendu
 *     d'EXTERMINATION DES NUISIBLES (modale, #65 — 1d10 h par Test, MDG 14 l.98-104) + son Flow de nuit ;
 *  8. ÉVÉNEMENT DE BORD tous les 1d10 jours (ch.15 l.89, d100 + Humeur de Manann) ;
 *  9. nuit : coque endommagée → Test d'équipage d'ENTRETIEN (modale, #65 — remplace le Test de
 *     Métier à −2 DR, MDG 14 l.116-124, réparation TEMPORAIRE ch.13 l.647) ; Salissures
 *     hebdomadaires (l.148) ; eau/scorbut (ch.14 l.224-242) ; halte de repos (machinerie existante).
 *  À l'accostage : ÉVÉNEMENT DE PORT (2d10 ± Humeur, ch.15 l.127).
 *
 * ÉQUIPAGE hors combat : ABSTRAIT, tenu par les PJ (MDG 14 l.39) ; aucun PJ apte à un poste = sous
 * l'effectif minimal → Manque de bras (MDG 14 l.55). En combat, l'équipage est réel
 * (`battle.combatants`) et le Manque de bras s'applique aussi (`shipCrew.ts`).
 */
import { meteoDuLieu } from './meteoDuLieu';
import { bandeDeLaMinuterie } from './bandesDeJoueurs';
import { journaliser } from './combatLog';
import type { IdDeLieu } from '../lib/idDeLieu';
import type { IconId } from '../data/schemas/icons';
import { avecLesDus } from './maladiesALaPorte';
import { activitiesFor } from '../engine/activities';
import { chargeDuNavireDeCampagne, occupantsDuNavire, faitsDeCargaison, nomDuNavire } from './carriers';
import { estLeNavireDeCampagne, estUneCoqueNavale, lierLaCoqueDeCampagne, uidDeCampagnePourLaCoque } from './monde/coqueDeCampagne';
import { ouvrirLeRepos } from './restFlow';
import { preparerLEntretienQuotidien } from './horloge';
import { jouerLEntretienDesRoundsEcoules } from './outOfCombatUpkeep';
import { calculerLePasDExposition, groupeAuMemeLieu, type GroupeExpose } from './expositionAMaladie';
import { etapesDeContagion } from './contagion';
import { avecLaRouteFinie, decalageDeMeteoDesVoyageurs } from './compagnies';
import { arriverAuLieu, quitterLeLieu } from './lieuFlow';
import {
  caleSecheDuLieu,
  estBateauFluvial,
  lieuDuGroupe,
  designeLeLieu,
  nomDuLieu,
  placeById,
  portDuLieu,
  type InstallationsDuLieu,
  accosteEnToutLieu,
  villeQuiCommerce,
  merChaudeSurLaRoute,
  type WorldMap,
  type MapPlace,
  type MapRoute,
} from './worldMap';
import type { TravelPlan, TravelRecapDay } from './travelFlow';
import { finishRecap, segmentDuVoyage } from './travelFlow';
import { noteEvent, rangerLesEvenements } from './evenementDuJour';
import { WORLD_STEP_OWNER, type BatchParticipant, type EvenementDePort } from './pendings';
import {
  crewTestContributors,
  equipageImplique,
  shipMoraleScore,
  varierLaJaugeDuNavire,
  drPlatsDEquipage,
  constatDeLaRelache,
  noterLeConstat,
  applyVesselCrewLoss,
  deDesPostesPerdus,
  postesPerdus,
  desDeLaDesertion,
  deserter,
  shipboardSouls,
  shipUndercrew,
  engagerLesRecueillis,
  porteursABord,
  contracterABord,
  propulsionEnJeu,
  navigationDuNavire,
  effetDuVentDuJour,
} from './shipCrew';
import { buildAuthorPerilSteps, applyPerilEffectsNow } from './authorPerils';

/** Id du PROTOCOLE de reprise maritime (`authorPerils`) : la mer applique les effets d'un péril
 *  interrupteur sur-le-champ (`reprendreLeVoyage` rejoue la traversée). Exporté pour être NOMMÉ par les
 *  contrats, jamais recopié en littéral. */
export const SEA_PERIL_INTERRUPT = 'voyage-mer';
import { type Scene, type SceneEntity, type VictoryCondition } from './monde/scene';
import { coteDeLEmpreinte, distanceAuSol } from './monde/footprint';
import { sceneMetresPerTile } from '../geometry/grid';
import { rectangleDesPonts } from '../data/schemas/catalogue/poseDesPonts';
import { provenanceDesNavires } from './planDeNavire';
import { sceneEnJeu } from './lisiere';
import { freeTilesNear } from './summonFlow';
import { collectionDuCatalogue, entreeDe, regle, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { momentDeLaRecuperation } from '../engine/regimeDesBlessures';
import { stakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import { refLabel as refLabelDuCatalogue } from '../data/schemas/catalogue/libelles';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { catalogueDu } from '../engine/catalogueDu';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import type { Flow } from '../data/schemas/defs-scenes/effets';
import { buildScene } from './mapSpec';
import type { AuthoredEnemy } from './monde/encounterAuthoring';
import { sceneDuRegistre } from './monde/registreDesScenes';
import { vehicleCombatant } from '../engine/vehicle';
import type { StakeRef, VoyageStakeId, SteamBreakdownEntry } from '../data';
import {
  hullShipSize,
  metresParPoint,
  premiereVoie,
  procedureDeLaVoie,
  voieEnVigueur,
} from '../engine/coque';
import { cargoTotalEnc, findCargoById, removeCargo, spoilCargoByPct, type CargoLot } from '../engine/cargo';
import {
  installAmount,
  installCost,
  prixDeLaReparation,
  piecesDeLaReparation,
  blessuresPayeesParLesPieces,
  pannesDeVapeur,
  steamBreakdownFor,
  steamBreakdownTriggered,
  propulsionsDuNavire,
  STEAM_SKILL,
  tableDeLaCoque,
} from '../engine/shipBuild';
import { estUnAeronef } from '../engine/airNavigation';
import {
  formatDice,
  type DiceSpec,
  type Tirage,
} from '../engine/dice';
import { deDeLaTableTiree, findTableEntry } from '../engine/tables';
import { evaluateTest, isDoubleRoll, extendedTestStep, estJete, cibleBrute } from '../engine/tests';
import { getTestPolicy } from '../engine/testPolicy';
import type { ModLine } from '../engine/combat';
import { RULE_REF } from '../engine/ruleRefs';
import { peutTenter, refusPersonneNePeutTenter, type TestDesigne, type VoieDuTest } from '../engine/skills';
import { diviseurDeReparation } from '../engine/repair';
import { buildWeapon, consommerLaCapacite, encDeLaCapacite } from '../engine/items';
import { valeurLiee } from '../engine/formule';
import { applyOps, entreeSansObjet, type Formula, type GameOp, type OpsCtx, type PairedSense } from '../engine/ops';
import { damageHull, healHull, type LotDeCoque } from './monde/shipDamage';
import { reparerEnRoute } from './reparationEnRoute';
import { MINUTES_PER_DAY, minutesUntilNext, duskMinute, dayIndex, semainesCompletes, termineUneSemaine } from '../engine/clock';
import { currentSeason, temperatureDef } from '../engine/travelStages';
import { distanceDeRoute } from '../engine/travel';
import {
  meteoDeMer, seaWeatherLabel, directionOpposee, VENT_DOMINANT, windAspect, windAdjustedM,
  dailyWaterLitres, seaExposureTestsPerDay, affalerDe, windForces,
  axesImposes, visibilityTestDRMods, type SeaWeather, type WindDirection, type WindAspect,
} from '../engine/seaWeather';
import { vapeursPercees } from '../engine/perception';
import {
  seaMilesPerDay, orientationOutcome, coteDeLaDerive, deDuChangementDeCap, rangeesDuChangementDeCap, foulingEffects, weeklyFoulingLevel,
  lighthouseSpotDifficulty, lighthouseOrientationDR, pursuitDistanceGain, zoneDeMer, zoneDeLaTraversee, repereDeLaZone,
  pursuitLowMPenalty, voileSansProfil, forcePaceDifficulty, exhaustionDifficulty, reparationMaritime, overspeedRow, overspeedDamage,
} from '../engine/seaNavigation';
import { exposureFirstFailChars } from '../engine/exposure';
import { pursuitOutcome } from '../engine/pursuit';
import { hasCondition, poserLEtat, projeterLesEtats, retirerLEtat, sourceDeLEtat } from '../engine/conditions';
import { effectiveChar, blessuresPosees } from '../engine/characteristics';
import {
  findSeaHazard,
  findStrait,
  findWhirlpool,
  type StraitDef,
  strandingPenaltyLine,
  penaliteDEmpetrement,
  type SeaHazardDef,
} from '../engine/seaPerils';
import {
  evenementsDeBord, deDesEvenementsDeBord, evenementsDePort, deDesEvenementsDePort, modDeLEvenementDePort,
  HEURES_AVANT_L_EVENEMENT_DE_PORT, JOURS_ENTRE_EVENEMENTS_DE_BORD, paliersDeVoyageRapide, deDuVoyageRapide, modDuVoyageRapide,
  scoreDHumeur, seaBoardEventById, cargoOverload,
  modificateursAuCarenage, modificateursApresUnEvenement, evitementDuPeril, sommeDesModificateurs,
  type SeaEventDef,
} from '../engine/seaVoyage';
import { figerLeCielDuJour, meteosDuJourDeMer } from './meteoDuLieu';
import {
  navalMoveMod,
  navalTraitsDe,
  navalNavTestModLines,
  shipHasNavalTrait,
  hullNavalTraits,
  vesselNavalTraits,
  contenanceDuNavire,
} from '../engine/navalTraits';
import { faitDuDeplacement } from '../engine/faitsDeJauge';
import {
  decompterLeFacteur,
  dejaCompte,
  etatDeLaJauge,
  facteurDeLaJauge,
  type FacteurDeJauge,
  type Jauge,
  jaugeDuCatalogue,
  jaugesDuPorteur,
  noterLeFacteur,
  oublierLesFacteurs,
} from '../engine/jauges';
import { navigationFluviale } from '../engine/riverNavigation';
import { refCouvre, type RefDesignee } from '../data/schemas/grammaire/ref';
import type { SignalDuPort } from '../data/schemas/defs/naval-ports';
import { groupsFor } from '../engine/groups';
import { traverseeCommandee, DEFAULT_VOYAGE_ORDERS, type VoyageOrders, type VoyageCadence } from './voyageCadence';
import {
  crewRoleValue,
  crewTestModParts,
  estCompetenceDePropulsion,
  UNDERCREW_DR,
  capToSuccesMinime,
  crewTestSuccess,
  rudeEpreuveMoraleDelta,
  SUCCES_MINIME_CAP,
  facteursDuConstat,
  jaugeDuMoral,
} from '../engine/crewMorale';
import { boireLEauDuBord, mangerLaCale, noterLeRepas } from '../engine/provisions';
import { toMoney, toBrass } from '../engine/money';
import {
  ccDuTesteur,
  conditionCtxDe,
  faitsDuMouvement,
  payFromGroup,
  mouvementDeLaBourseDuGroupe,
  refusDesPorteurs,
  porteursDeLaCotisation,
  bourseDeLaCotisation,
} from './bourseFlow';
import {
  drDuCritiqueAuTestDEquipage,
  mApresAvarie,
  drDuCritiqueDeNavire,
  opsDuCritiqueDeNavire,
  propulsionAvarieeDuNavire,
  type PropulsionEnVigueur,
  reparationDeVoile,
  voileImproviseeDuNavire,
  marquerLaVoileImprovisee,
  navigationSousSesEtats,
} from '../engine/shipCritical';
import { issueDeLEtape } from './combat/triggeredTest';
import {
  jouerFlowEntier,
  jouerLaBranche,
  runFlow,
  comptePorteursDeSuite, lierLaSuite, MAIN_RENDUE,
  cloturer,
  confierLaSuite,
  fireScheduledEffects,
} from './combatEffects';
import { EMPTY_FLOW, evalCondition, walkConditionLeaves, type EffectOp } from '../engine/flowCore';
import type { DemandeDe } from '../engine/faitsDOp';
import {
  applyContraction,
  expositionDue,
  cadenceDeContagion,
  diseaseDefs,
  diseaseHasCapability,
  maladieDeclaree,
  difficulteDeContraction,
} from '../engine/disease';
import {
  DIFFICULTE_PAR_DEFAUT,
  type Combatant,
  type Difficulty,
  type LigneDeDR,
  type NavalTraitRef,
  type ContexteDeTest,
} from '../engine/types';
import type { Cloture, PendingCascade, CascadeStep, CascadeStepMeta, CascadeTableResult } from './pendings';
import type { Get, Set } from './flowTypes';
import type { CorpsDesChoix } from './choixDesFenetres';
import type { CampaignVessel, EtatDeJeu, Jeu } from './etat';
import { refuserGeste } from './refusVisible';
import { refusAQuai, refusDeGesteAQuai } from './portFlow';
import {
  worldStep,
  composeRollLabel,
  openSequence,
  ouvrirLEtape,
  rollStep,
  monoStep,
  tableStep,
  coutureStep,
  displayStep,
  bandStep,
  buildBand,
  choiceStep,
  openChoice,
  pousseSi,
  testeurDOffice,
  type GroupeDuTest,
  type RollRequest,
} from './rollSeam';
import { designeGaranti } from './ligneDeJet';
import { secondeLecture } from './testCombine';
import { progresDeLEtape } from './progresEtendu';
import { ligneDeContraction } from './contraction';
import { type BuiltCascadeStep } from './stepBrand';
import { ouvrirLesCritiques } from './critiqueDeNavire';
import { etapeDuVentVariable, forceDuJour } from './ventVariable';
import { accueilDuMonde, startCascade, issueEntiere, jouerLaJournee, pushStep, runCascadeImmediate, type CascadeApplier, type TableStepDef } from './cascade';
import { checkPartyWiped } from './partyWipe';
import { memoParIdentite } from '../lib/memoParIdentite';
import { exposureWaveBand } from './nightBands';
import { dataLabel } from '../data/schemas/dataLabel';
// Tuile de PONT d'une scène de bord : défaut de compilation (`defauts-de-compilation.json`), éditable
// au Codex — la scène d'abordage est compilée, elle n'authore pas son sol.
import { t } from '../i18n';

import { idDansLaSequence, dieStep, participantsDuJet, stepDetail } from './rollSeam';
import { coqueParId, equipageApte, inBattleId, porteurParId } from './monde/combatants';
import { touchActors } from './combatOrParty';
import { garanti } from '../lib/garanti';
import { appliquerAuNavire, faitsDesVivres, lierLesRetoursDesMarins, navireVise, referentDuNavire, scinderLeRetourDesMarins } from './navireOps';
import type { PlayerText } from '../i18n/playerText';
import type { FabriqueDuNoyau } from './machinerieDuNoyau';
import { tablesPosees, type FragmentDeTables, type GenreDEtape, type PartDeTable } from './tablesPosees';
import { refusDuLancer } from './combatFlow';
import { nomDe } from '../engine/nom';
import { sortsDisponibles } from '../engine/sortsDuPnj';
import { talentQuiDispense } from '../engine/talentsPossedes';
import { conditionsTenues } from './soldeDuJet';
import {
  entreeDeCompte,
  entreeDeConsequencePerdue,
  entreeDeDonnee,
  entreeDeGeste,
  entreeDeJalon,
  entreeDeRefus,
  entreeDeSansObjet,
  type EntreeDuJournal,
  type SourceDuFait,
  type RaisonDuRefus,
  type RefusNonTentable,
} from '../engine/journal';
import { entreeDeFait, faitDAmelioration, faitDeChargement, faitDeJauge, type Applique } from '../engine/faits';
import { campOf } from '../engine/relations';
import { recapDe } from './recapLine';
import { crochetsDeBlessure } from './combat/perteHorsCoup';

/** Id du prédicat de succès des Tests d'équipage résolus PAR CASCADE (MDG 14 l.13) — le flux naval
 *  injecte `crewTestSuccess` (socle unique, règle optionnelle `equipage-zero-dr-succes` comprise) dans
 *  la machinerie générique, qui reste ignorante du domaine (quarantaine d'import #328 intacte). */
export const CREW_TEST_SUCCESS_RULE = 'crew-test';

/** Navire hostile de l'événement en cours (MDG 15 « Cogue pirate » / « Langskip skaeling ») — porté
 *  sur l'état NAVAL le temps de la confrontation, il DÉRIVE l'abordage GÉNÉRIQUE (`startChaseBoarding`)
 *  quel que soit le chemin (combat direct, poursuite rattrapée, tribut refusé) et quelle que soit la
 *  route : `shipRef`/`crewRef`/`chefRef` = ids de `vehicles.json`/`creatures.json` de l'événement. */
export interface SeaBoarding {
  shipRef: string;
  crewRef: string;
  chefRef?: string;
  /** Effectif TOTAL du navire hostile, chef compris (MDG 15 l.142, l.148). */
  nombre: number;
  label: string;
  /** Ce que joue le tribut livré (`navireHostile.tributLivre`). MDG 14 l.170 */
  tributLivre?: Extract<GameOp, { op: 'navireHostile' }>['tributLivre'];
}

/** Crise NAVALE en cours (un Test d'équipage par manche jusqu'à l'issue). */
export type SeaCrisis =
  | { kind: 'poursuite'; label: string; distance: number; escapeAt: number; foeM: number; foeTest: RefDesignee; foeSkill: number }
  | { kind: 'tourbillon'; label: string; whirlpoolId: string; need: number; progress: number };

/** État NAVAL d'un TravelPlan (route `sea`) — persiste dans la save avec le plan. Un jour de voyage
 *  (`runSeaDay`) est UNE cascade `purpose:'travelDay'` (#275 Ronde 2 cran 3), sans FSM
 *  `step` persistée : le point de reprise EST `pendingCascade`/`suspendedCascades` (noyau/cascade.ts). */
export interface SeaVoyageState {
  /** Cap dominant du trajet (fixe le vent relatif, MDG 13 l.262-270) — d'auteur (`MapRoute.seaHeading`), requis (#416). */
  heading: WindDirection;
  /** La météo du jour et l'origine de son vent, tirées à l'aube (`etapesDeLaMeteo`) : absentes avant la première, et de
   *  toute la traversée rapide, qui n'en tire pas (MDG 15 l.25-28). MDG 13 l.164 */
  weather?: SeaWeather;
  windFrom?: WindDirection;
  /** La journée de `weather` est close : la prochaine aube tire la sienne. */
  meteoDue?: true;
  /** Minute où la journée de mer a commencé (`runSeaDay`). */
  debutDuJour: number;
  /** Jours passés en mer (scorbut : Test par mois sans nourriture correcte, MDG 14 l.230). */
  daysAtSea: number;
  /** TONNEAU D'EAU CONTAMINÉ (MDG 14 l.209) : un porteur de peste noire/flux sanglant/courante galopante/
   *  vérole urticante a raté son Test de Résistance en buvant au tonneau — devient une SOURCE DE
   *  CONTAGION pour quiconque y boit ENSUITE (jamais le jour même). Ne concerne QUE `vessel.waterLitres` —
   *  la petite bière (`tonneau-de-petite-biere`) y échappe (MDG 14 l.209), jamais lue ici. */
  waterContaminated?: { diseaseId: string };
  /** Entrées du jour (recap de la halte de nuit). */
  lines: EntreeDuJournal[];
  /** Milles parcourus AUJOURD'HUI le long du trajet : Progression, ou dérive SIGNÉE (MDG 13 l.294). */
  milesToday: number;
  /** Blessures de coque AU LEVER du jour — sert au DELTA du jour clos (`SeaRecapChrome.hullDelta`) :
   *  la chronique d'un jour PASSÉ raconte ce que la journée a coûté à la coque, l'état COURANT restant
   *  lu sur la source vivante `vessel.wounds` (#296). */
  hullAtDayStart: number;
  /** M EFFECTIF du jour ayant servi à la Progression (`effectiveSeaM`) — SOURCE du Test de survitesse (#443,
   *  `buildOverspeedStep`) : un recalcul APRÈS coup lirait les modificateurs du navire levés depuis. */
  effMToday?: number;
  /** Id de la propulsion (`propulsionEnJeu`) ayant mû le navire AUJOURD'HUI et servi à `effMToday` — SOURCE du
   *  référent M de conception du Test de survitesse (#524, `buildOverspeedStep`) et de la Période de travail
   *  (MDG 13 l.62, l.111). Absent = Progression du jour à résoudre. */
  modeToday?: string;
  /** Dérive mineure déjà vue (Repères : « sans effet la première fois », ch.13 l.318). */
  minorDrift?: boolean;
  /** La zone de mer devant le navire, ses bornes en milles du trajet, et ce que le jour y a déjà joué : ses heures
   *  d'attente, les milles de sa Progression, l'issue de ses Tests préalables par modificateur. SWC 02 l.35-67 */
  zone?: { id: string; de: number; a: number; jour?: { heures: number; milles: number; prealables: Record<string, boolean> } };
  /** Retard de cap déjà compté dans la distance de la traversée, en %. MDG 13 l.328-329 */
  retardDeCap?: number;
  /** Phare aperçu aujourd'hui → bonus d'Orientation (ch.13 l.335/351). */
  lighthouseDR?: number;
  /** Voiles affalées aujourd'hui (vents trop forts) : ancre jetée ou dérive à 25 % (ch.13 l.294). */
  sailsDown?: boolean;
  /** Ce que le Détroit de la route a fait aujourd'hui : le navire déjà entraîné, ou son courant apaisé. MDG 13 l.501-511 ;
   *  MDG 10 l.238-242 */
  detroitDuJour?: 'entraine' | 'apaise';
  /** Ce qui a fait la Progression du jour (`SeaRecapChrome.progression`), vidé au jour suivant. */
  causeDuJour?: CauseDuJourEnMer;
  /** Panne de machine du jour (`SeaRecapChrome.panne`), vidée au jour suivant. MDG 12 l.315 */
  panneDuJour?: { minutes: number; perdus: number };
  /** DR cumulés du Test étendu de dégagement des Débris marins. MDG 13 l.491 */
  degagement?: number;
  crisis?: SeaCrisis;
  /** Navire hostile en présence (op `navireHostile`) — source de l'abordage dérivé. */
  boarding?: SeaBoarding;
  /** Embuscade authorée déjà ouverte sur CETTE traversée (#212) — anti-double-feu entre l'ancrage
   *  déterministe (`MapRoute.ambush.at`) et l'abordage de fin de Poursuite (`startChaseBoarding`). */
  ambushFired?: boolean;
  /** FORCER LE RYTHME (MDG 13 l.95-107) : bonus de M demandé au départ (+1 voile/avirons, +2 avirons). */
  forcePace?: number;
  /** Issue du Test de Voile/Ramer du JOUR (l.97) : 'reussite' → le +M s'applique aux milles du jour. Présent
   *  (reussite OU echec) = le rythme a été forcé (l.111). */
  paceToday?: 'reussite' | 'echec';
  /** Acteurs et soutiens des jets de Voile ou de Ramer du JOUR (`mer-forcer-le-rythme`, `merProgressionNavigation`),
   *  en ids — MDG 13 l.111, `equipageImplique`. */
  manieursToday?: string[];
  /** LONGS VOYAGES TRÈS RAPIDES (MDG 15 l.21-37) : présent = traversée RAPIDE (résolue en UN Test de
   *  Rude épreuve, JAMAIS la boucle jour par jour). `palierId` : palier du
   *  tableau tiré, raconté au moment RÉEL de l'application ; `pendingFinalize` =
   *  le palier reste à appliquer (après un abordage ancré éventuel — `finalizeFastVoyage` est ré-entrant). */
  fast?: {
    days: number; weeks: number; palierId?: string; pendingFinalize?: boolean;
  };
  /** Temps de navigation restant après l'entretien du bord. */
  tempsEnMer?: { fin: number; finDuPas?: number; repriseApresEffet?: number };
  /** RECETTE (#332) : événement de bord NOMMÉ d'avance (`__wfrp.forceEncounter`) — le prochain jour bâti pose
   *  l'étape d'événement quel que soit le compteur (`buildSeaBoardEventStep`), sans tirage ; son applier le
   *  joue et le consomme. */
  forcedEventId?: string;
}

/** Instantané d'un jour de mer clos (#4574) : sa météo par axe (`SeaWeather`), le vent et le cap, l'état du bord et les
 *  jours de mer estimés qui restent (`joursDeMer`, à la vitesse de croisière). Self-contained (le plan est parfois déjà
 *  annulé au moment de le lire). */
export interface SeaRecapChrome {
  meteo: SeaWeather;
  windFrom: WindDirection;
  heading: WindDirection;
  /** DELTA de Blessures de coque du jour clos (négatif = coque endommagée, positif = réparée). L'état
   *  COURANT n'est PAS recopié ici : il se lit sur `vessel.wounds` (source unique, #296) — un absolu
   *  gelé sous le libellé « Coque » divergerait de la jauge vive dès la première réparation. */
  hullDelta: number;
  morale: number;
  /** L'Humeur de Manann du navire. MDG 15 l.85 */
  humeur: number;
  waterLitres?: number;
  daysLeft: number;
  /** Absente : le jour s'est clos avant sa Progression (péril d'auteur, scène ou combat qui le tronque). */
  progression?: CauseDuJourEnMer;
  panne?: { minutes: number; perdus: number };
}

/** Ce qui a fait la Progression d'un jour de mer : `derive` en milles, `vent` le sens de la dérive le long du trajet.
 *  MDG 13 l.288-298, l.473 ; MDG 14 l.55, l.61-65 */
type CauseDuJourEnMer =
  | { cause: 'test' | 'manqueDeBras' | 'avaries' | 'echoue' }
  | { cause: 'encalmine'; ancre: true } | { cause: 'encalmine'; derive: number }
  | { cause: 'affale'; ancre: true } | { cause: 'affale'; derive: number; vent: 1 | 0 | -1 };

/** Précipitations du jour de mer ACTIF (MDG 13 l.185) — la déclaration `pont` d'une ligne de jet
 *  (`ligneDeJet.rollLine`) hors combat, et la source de `Combatant.envPrecipitation` à l'ouverture d'un combat. `undefined` hors
 *  voyage maritime. */
export function activeSeaPrecipitation(get: () => Pick<Jeu, 'travelPlan'>): string | undefined {
  return get().travelPlan?.sea?.weather?.precipitations;
}

/** La météo du jour de mer `sea`, que son aube a tirée. MDG 13 l.164 */
const meteoDuJour = (sea: SeaVoyageState): { weather: SeaWeather; windFrom: WindDirection } =>
  ({ weather: garanti(sea.weather, 'weather', 'météo du jour de mer'), windFrom: garanti(sea.windFrom, 'windFrom', 'vent du jour de mer') });

const log = (get: Get, _set: Set, lines: EntreeDuJournal[]) => {
  if (lines.length) get().ecrireAuJournal(lines);
};

/** Écrit au journal ET au recap du jour (mêmes lignes — patron travelFlow). */
function tell(get: Get, set: Set, lines: EntreeDuJournal[]): void {
  if (!lines.length) return;
  log(get, set, lines);
  const plan = get().travelPlan;
  if (plan?.sea) set({ travelPlan: { ...plan, sea: { ...plan.sea, lines: [...plan.sea.lines, ...lines] } } });
}

/** Écrit SEULEMENT au recap du jour (`sea.lines`) — le JOURNAL d'un applier de cascade est écrit par
 *  `commitStep` depuis l'`applique` retournée, pas par un second canal direct (#295
 *  Lot 1). `tell()` est le canal des sites HORS applier (narration d'événement de jour, entretien-survie). */
export function noteSeaLine(get: Get, set: Set, lines: EntreeDuJournal[]): void {
  if (!lines.length) return;
  const plan = get().travelPlan;
  if (plan?.sea) set({ travelPlan: { ...plan, sea: { ...plan.sea, lines: [...plan.sea.lines, ...lines] } } });
}

export function patchSea(get: Get, set: Set, patch: Partial<SeaVoyageState>): void {
  const plan = get().travelPlan!;
  set({ travelPlan: { ...plan, sea: { ...plan.sea!, ...patch } } });
}

/** Notifie les abonnés d'une mutation IN-PLACE d'un membre de `party` (héros/`diseases`) — les
 *  appliers de maladie de mer (Scorbut, Mal de mer, Tonneau d'eau) mutent `hero` par référence
 *  puis appellent CECI pour faire recopier l'array (`set-scan-guard.test.ts` : SOURCE UNIQUE au
 *  lieu d'un `set({ party: [...get().party] })` littéral dupliqué à chaque applier). */
export function touchParty(get: Get, set: Set): void {
  set({ party: [...get().party] });
}

/**
 * VIVRES de l'équipage PNJ sur `days` jour(s) depuis l'heure de jeu, sur `vessel.provisions` (`mangerLaCale`), leurs
 * faits dits sur la coque. Le facteur de Moral du dernier jour (constats `disette`, `famine` et `vivreSeul` de
 * `crew-morale.json`) se note au prochain recalcul, à la place de celui d'un jour précédent ; le repas
 * de chaque jour écrit le régime de bord de l'équipage collectif (`noterLeRepas`). `provisions` absent : aucune
 * consommation. MDG 14 l.143, l.156, l.166, l.171, l.179, l.230-232, l.238, l.263 ; #245 ; #1652 ; #4058 ; #4243
 */
function consumeCrewProvisions(get: Get, set: Set, days: number): EntreeDuJournal[] {
  const { vessel, gameTime: now, catalogue } = get();
  if (!vessel) return [];
  const { crew, troupe } = shipboardSouls(get());
  const bouches = crew + troupe;
  const need = bouches * Math.max(0, days);
  if (vessel.provisions == null || need <= 0) return [];
  const { lots: provisions, manque, aJeun, repas } = mangerLaCale(vessel.provisions, bouches, days, now, catalogue);
  const vivre = repas[repas.length - 1];
  const constat = facteursDuConstat((fait) => (manque > 0 ? fait === (aJeun ? 'famine' : 'disette') : typeof fait === 'object' && fait.vivreSeul.id === vivre), catalogue);
  const deNourriture = facteursDuConstat((fait) => fait === 'disette' || fait === 'famine' || typeof fait === 'object', catalogue);
  const jauge = jaugeDuMoral(catalogue);
  const moral = constat.reduce((e, id) => noterLeFacteur(e, jauge, facteurDeLaJauge(jauge, id)), oublierLesFacteurs(etatDeLaJauge(vessel.jauges, jauge), deNourriture));
  set({ vessel: { ...vessel, provisions, jauges: { ...vessel.jauges, [jauge.id]: moral } } });
  const equipage = porteursABord(get, set).find((p) => p.id === WORLD_STEP_OWNER);
  if (equipage) {
    for (const r of repas) noterLeRepas(equipage.porteur, r, catalogue);
    equipage.ecrire();
  }
  const coque = navireVise(get())?.coque;
  return coque ? faitsDesVivres(coque, vessel.provisions, provisions, { libelle: t('sv.sourceRepasDeLEquipage') }, catalogue) : [];
}

/** RECHARGE les Blessures du Combattant-coque de trajet depuis `vessel.wounds` — SOURCE UNIQUE (#296).
 *  Réutilisée au build du plan (`voyageShip`/`riverHull`, coque de trajet REPART de l'état sauvegardé)
 *  et à la reprise d'un voyage interrompu (`reprendreLeVoyage`, ex. combat naval : le writeback de
 *  `finalizeBattle` sur `vessel.wounds` doit se propager à la coque de trajet, sinon le prochain
 *  `persistHullWounds` l'écraserait avec sa valeur PRÉ-combat périmée — c'est le bug caché du #296). */
export function syncHullWoundsFromVessel(hull: Combatant, vessel: Pick<CampaignVessel, 'wounds'>, cat: Catalogue): void {
  if (vessel.wounds) hull.wounds = blessuresPosees(hull, vessel.wounds.max, Math.min(vessel.wounds.current, vessel.wounds.max), cat);
}

/** MDG 13 l.651, l.692, l.710-718 ; MSRC 7 l.117 ; SYL 09 l.137 */
export function synchroniserAvariesDuNavire(hull: Combatant, vessel: Pick<CampaignVessel, 'wounds' | 'criticals' | 'reparationTemporaire' | 'etatsJusquAuNettoyage'>, cat: Catalogue): void {
  syncHullWoundsFromVessel(hull, vessel, cat);
  hull.critEntriesSuffered = vessel.criticals ? [...vessel.criticals] : undefined;
  const portee = hasCondition(hull, REPARATION_TEMPORAIRE, cat);
  if (!vessel.reparationTemporaire && portee) retirerLEtat(hull, REPARATION_TEMPORAIRE, 'tous', cat);
  else if (vessel.reparationTemporaire && !portee) poserLEtat(hull, REPARATION_TEMPORAIRE, 1, cat);
  for (const etat of vessel.etatsJusquAuNettoyage ?? []) if (!hasCondition(hull, etat, cat)) poserLEtat(hull, etat, 1, cat, { auteur: null });
}

const REPARATION_TEMPORAIRE = 'reparation-temporaire';

export const VOIE_D_EAU = 'voie-d-eau';

/** Les États que posent les rangées des Critiques `critiques`, cumulés. MDG 13 l.670-676, l.740-744 ; MSRC 07 l.72-94 */
function etatsDesCritiques(critiques: readonly string[] | undefined, cat: Catalogue): Map<string, number> {
  const pionsParEtat = new Map<string, number>();
  for (const critique of critiques ?? []) {
    for (const op of opsDuCritiqueDeNavire(critique, cat)) {
      if (op.op !== 'condition' || typeof op.value !== 'number') continue;
      const id = op.id.id;
      pionsParEtat.set(id, (pionsParEtat.get(id) ?? 0) + op.value);
    }
  }
  return pionsParEtat;
}

/** RECHARGE sur la coque neuve `hull` les avaries du navire `vessel`, les États que ses Critiques non réparés posent et les
 *  effets qu'il porte.
 *  MDG 13 l.670-676, l.740-744 ; MSRC 07 l.72-94 */
export function rechargerLesAvariesDuNavire(hull: Combatant, vessel: CampaignVessel, cat: Catalogue): void {
  synchroniserAvariesDuNavire(hull, vessel, cat);
  if (vessel.effets) hull.activeEffects = structuredClone(vessel.effets);
  projeterLesEtats(hull, [...hull.conditions, ...[...etatsDesCritiques(vessel.criticals, cat)].map(([id, value]) => ({ id, value }))]);
}

/** Les Blessures critiques `criticals` du navire `vessel`, et sur sa coque de trajet la Voie d'eau qu'une réparation
 *  colmate : rend ce retrait. MDG 13 l.670-676, l.740-744 ; MDG 15 l.306 */
export function fixerLesCritiquesDuNavire(get: Get, set: Set, vessel: CampaignVessel, criticals: string[]): Applique {
  const prochain = { ...vessel, criticals };
  const plan = get().travelPlan;
  const coque = coqueDuNavireDeCampagne(plan, vessel);
  if (!coque || !plan) { set({ vessel: prochain }); return []; }
  const vehicle = { ...coque, conditions: coque.conditions.map((etat) => ({ ...etat })) };
  const { catalogue } = get();
  synchroniserAvariesDuNavire(vehicle, prochain, catalogue);
  const voiesDEau = (cles: readonly string[] | undefined) => etatsDesCritiques(cles, catalogue).get(VOIE_D_EAU) ?? 0;
  const voieColmatee = voiesDEau(vessel.criticals) - voiesDEau(criticals);
  const colmatage = voieColmatee > 0 ? retirerLEtat(vehicle, VOIE_D_EAU, voieColmatee, catalogue) : [];
  set({ vessel: prochain, travelPlan: { ...plan, vehicle } });
  return colmatage;
}

/** Le navire de campagne, ses données de type et sa COQUE de trajet sur la voie `voie` (Blessures PERSISTÉES, #30). */
export function voyageShip(get: Get<EtatDeJeu & Partial<CatalogueDeLaPartie>>, voie?: string): { vessel: CampaignVessel; hull: Combatant } | null {
  const s = get();
  const vessel = s.vessel;
  if (!vessel) return null;
  const cat = catalogueDu(s);
  const v = entreeDe('vehicles', vessel.vehicleId, cat);
  if (!v?.ship) return null;
  const hull = vehicleCombatant(v, vessel.uid, voie);
  if (!hull) return null;
  hull.kind = 'heros';
  lierLaCoqueDeCampagne(hull, vessel);
  hull.label = nomDuNavire(vessel, cat); // #230 — le rendu reste keyé par creatureId
  rechargerLesAvariesDuNavire(hull, vessel, cat);
  hull.upgrades = vessel.upgrades ? [...vessel.upgrades] : undefined;
  hull.saboteurDR = vessel.saboteurDR;
  hull.cargoEnc = chargeDuNavireDeCampagne(s, cat); // #243 — surcharge (cargoOverload) sur la manœuvre de trajet
  return { vessel, hull };
}

/** La coque de trajet quand le voyage porte cette instance du navire de campagne. */
export function coqueDuNavireDeCampagne(plan: TravelPlan | null | undefined, vessel: CampaignVessel | null | undefined): Combatant | undefined {
  const coque = plan?.vehicle;
  if (estLeNavireDeCampagne(coque, vessel)) return coque;
}

/** Repèse la charge du navire de campagne sur ses coques de trajet et de bataille. MDG 12 l.70-79 */
export function peserLaCoque(get: Get): void {
  const s = get();
  for (const coque of [s.travelPlan?.vehicle, ...(s.battle?.combatants ?? [])])
    if (coque && estLeNavireDeCampagne(coque, s.vessel)) coque.cargoEnc = chargeDuNavireDeCampagne(s, s.catalogue);
}

function avecBlessuresDeCoque(vessel: CampaignVessel, current: number, max: number): CampaignVessel {
  const usure = Math.min(vessel.usure ?? 0, Math.max(0, max - current));
  return { ...vessel, wounds: { current, max }, ...(vessel.usure === undefined ? {} : { usure: usure || undefined }) };
}

/** PERSISTE les Blessures de la coque de trajet sur le navire de campagne (#30) — l'UNIQUE écriture
 *  `vessel.wounds` (#296). No-op si la coque de trajet n'est pas le navire de campagne (bateau de route
 *  fluviale sans navire de campagne). */
export function persistHullWounds(get: Get, set: Set): void {
  const vessel = get().vessel;
  const coque = coqueDuNavireDeCampagne(get().travelPlan, vessel);
  if (!vessel || !coque) return;
  set({ vessel: avecBlessuresDeCoque(vessel, coque.wounds.current, coque.wounds.max) });
}

/** Écrit au navire de campagne, et à sa coque de trajet, les effets à l'horloge que porte la coque `coque`. HEPG 46 l.137 */
export function ecrireLesEffetsDuNavire(get: Get, set: Set, coque: Combatant): void {
  const { vessel, travelPlan: plan } = get();
  if (!vessel) return;
  const { effets: anciens, ...navire } = vessel;
  const effets = structuredClone((coque.activeEffects ?? []).filter((e) => e.duration.scale === 'clock'));
  if (!effets.length && !anciens) return;
  const trajet = coqueDuNavireDeCampagne(plan, vessel);
  set({
    vessel: { ...navire, ...(effets.length ? { effets } : {}) },
    ...(plan && trajet && trajet !== coque ? { travelPlan: { ...plan, vehicle: { ...trajet, activeEffects: structuredClone(effets) } } } : {}),
  });
}

/** Fixe ABSOLUMENT les Blessures de coque du navire de campagne (effet d'auteur `adjustVessel`, #308) —
 *  écrit `vessel.wounds` PUIS resynchronise la copie de travail `travelPlan.vehicle` si un voyage est
 *  actif dessus (sinon la prochaine `persistHullWounds` l'écraserait avec la valeur pré-effet périmée,
 *  même trou que #296 côté delta). */
export function setVesselHull(get: Get, set: Set, current: number, max: number): void {
  const vessel = get().vessel;
  if (!vessel) return;
  const reste = Math.max(0, Math.min(current, max));
  const plan = get().travelPlan;
  const coque = coqueDuNavireDeCampagne(plan, vessel);
  set({
    vessel: avecBlessuresDeCoque(vessel, reste, max),
    ...(plan && coque ? { travelPlan: { ...plan, vehicle: { ...coque, wounds: blessuresPosees(coque, max, reste, get().catalogue) } } } : {}),
  });
}

/** Inflige `amount` Dégâts à la coque de TRAJET (`hull`, `travelPlan.vehicle`) et PERSISTE aussitôt sur
 *  `vessel.wounds` (#296) — UNE écriture, jamais un `damageHull` orphelin de sa persistance (c'était le
 *  double chemin : certains sites persistaient au coup par coup, d'autres seulement en fin de jour, la
 *  fenêtre entre les deux pouvait écraser une valeur plus fraîche écrite ailleurs, ex. fin de combat naval). */
export function damageVesselHull(get: Get, set: Set, hull: Combatant, amount: number, lot: LotDeCoque): EntreeDuJournal[] {
  const j = damageHull(hull, amount, { ...lot, idNeuf: get().forgerUnId });
  const plan = get().travelPlan;
  if (plan) set({ travelPlan: { ...plan } }); // bump de référence : la mutation en place de `hull` doit se voir
  persistHullWounds(get, set);
  return j;
}

/** Restaure `amount` Blessures à la coque de TRAJET et PERSISTE aussitôt sur `vessel.wounds` — pendant
 *  de `damageVesselHull` pour les soins. */
export function healVesselHull(get: Get, set: Set, hull: Combatant, amount: number, lot: Pick<OpsCtx, 'label' | 'source'>): EntreeDuJournal[] {
  const j = healHull(hull, amount, { ...lot, idNeuf: get().forgerUnId });
  const plan = get().travelPlan;
  if (plan) set({ travelPlan: { ...plan } });
  persistHullWounds(get, set);
  return j;
}

interface NavireEnRoute {
  vehicleId: string | undefined;
  upgrades?: NavalTraitRef[];
  criticals?: readonly string[];
}

function navireDeLaCoque(hull: Combatant): NavireEnRoute {
  return { vehicleId: hull.creatureId, upgrades: hull.upgrades, criticals: hull.critEntriesSuffered };
}

/** M de CROISIÈRE du navire sur la voie `voie` (sans elle, la première du navire) : M de sa propulsion + `navalMoveMod` de
 *  ses Traits et Améliorations, après avarie. Socle du M du jour (`effectiveSeaM`), de la traversée rapide, des jours
 *  restants et de l'estimation de la carte du monde (#3059). MDG 12 l.72-77, l.295 ; MDG 13 l.17-19, l.710-718, l.751-756. PUR. */
export function mDeCroisiere({ vehicleId, upgrades, criticals }: NavireEnRoute, voie?: string, cat: Catalogue = catalogueDuProcessus()): number {
  const { m, avarie } = garanti(propulsionAvarieeDuNavire(vehicleId, upgrades, voie ?? premiereVoie(vehicleId, cat), criticals, undefined, cat), vehicleId, 'propulsion du navire');
  return mApresAvarie(m + navalMoveMod(navalTraitsDe(vehicleId, upgrades, cat), cat), avarie);
}

/** Refus d'appareiller du navire sous sa `charge`, sur la voie `voie` (`null` : en état) : aucun Mouvement de croisière (MDG 15 l.57-70), ou
 *  cale chargée au-delà du plafond dur (MDG 12 l.72-77). Source unique du départ en mer (`buildSeaPlan`)
 *  et de l'écran de la carte du monde (#3059). PUR. */
export function refusDAppareiller(navire: NavireEnRoute, charge: number, voie?: string, cat: Catalogue = catalogueDuProcessus()): RaisonDuRefus | null {
  if (mDeCroisiere(navire, voie, cat) <= 0) return { motif: 'immobile' };
  const cale = cargoOverload(charge, contenanceDuNavire(navire.vehicleId, navire.upgrades, cat), procedureDeLaVoie(voie ?? premiereVoie(navire.vehicleId, cat), cat), cat);
  return cale.canSail ? null : { motif: 'caleSurchargee', pct: cale.ratioPct };
}

/** Blessures de coque d'un navire de campagne : maximum, courantes, à restaurer. SOURCE UNIQUE du devis de
 *  chantier et des réparations. PUR. */
export function blessuresDeCoqueARestaurer(vessel: CampaignVessel, cat: Catalogue = catalogueDuProcessus()): { max: number; current: number; missing: number } {
  const max = vessel.wounds?.max ?? entreeDe('vehicles', vessel.vehicleId, cat)?.hull?.char.B ?? 0;
  const current = vessel.wounds?.current ?? max;
  return { max, current, missing: max - current };
}

/** Refus d'un départ en mer sur la voie `voie` (`null` : le navire de campagne appareille) — les cas où `buildSeaPlan` rend
 *  `null`. Lu par `refusDeDepart` (`travelFlow`) et par l'estimation de la carte du monde (#3059). */
export function refusDuDepartEnMer(get: Get<Jeu & Partial<CatalogueDeLaPartie>>, voie?: string): RaisonDuRefus | null {
  const ship = voyageShip(get, voie);
  const cat = catalogueDu(get());
  if (!ship || estUnAeronef(ship.vessel.vehicleId, cat)) return { motif: 'aucunNavireEnEtat' };
  return refusDAppareiller(ship.vessel, chargeDuNavireDeCampagne(get(), cat), voie, cat);
}

/** Le nom de l'avarie qui immobilise la coque `hull`, aucune propulsion ne la mouvant ; `null` : elle avance.
 *  MDG 13 l.715-718, l.751-756 */
export const avarieImmobilisante = (get: () => Pick<Jeu, 'travelPlan' | 'vessel'> & CatalogueDeLaPartie, hull: Combatant): string | null =>
  propulsionEnJeu(get, hull).avarie.arret;

/** Le M du jour de la propulsion en vigueur (`propulsionEnJeu`), au vent et aux modificateurs du navire ; `null` : elle ne
 *  meut pas sous ce vent. MDG 13 l.262-298, l.710-718, l.751-756 ; MDG 12 l.72-77, l.248-266, l.295 */
function effectiveSeaM(get: Get): { m: number | null; propulsion: PropulsionEnVigueur; affaler: boolean } {
  const { travelPlan, vessel, catalogue: cat, gameTime } = get();
  const plan = travelPlan!;
  const sea = plan.sea!;
  const hull = plan.vehicle!;
  const propulsion = propulsionEnJeu(get, hull);
  const { propulsion: { vent }, avarie } = propulsion;
  const croisiere = propulsion.m + navalMoveMod(hull, cat);
  const fouling = foulingEffects(vessel?.fouling?.level ?? 0, cat);
  // Forcer le rythme (MDG 13 l.95-107) : le bonus de M du jour n'est acquis que si le Test du jour a été RÉUSSI
  // ('reussite' — posé par la boucle à l'étape Progression).
  const pace = sea.paceToday === 'reussite' ? sea.forcePace ?? 0 : 0;
  // Surcharge de la cale (MDG 12 l.74-76) : −1/−2/−3 M par palier d'Encombrement supplémentaire.
  const overloadM = cargoOverload(chargeDuNavireDeCampagne(get(), cat), contenanceDuNavire(hull.creatureId, hull.upgrades, cat), procedureDeLaVoie(voieEnVigueur(hull, plan, cat), cat), cat).mMod;
  // MDG 13 l.487-489
  const entangleM = empetrementDuNavire(hull, cat)?.penalite.mMod ?? 0;
  // Modificateurs d'événement posés sur le navire (op `navireMod`) : MDG 15 l.152, l.154, l.171
  const modsM = sommeDesModificateurs(vessel?.modificateurs, gameTime, 'm');
  const baseM = croisiere + fouling.mMod + modsM + pace + overloadM + entangleM + navigationSousSesEtats(hull, cat).mMod;
  const cell = effetDuVentDuJour(hull, { heading: sea.heading, ...meteoDuJour(sea) }, cat);
  const mAuVent = windAdjustedM(Math.max(0, baseM), cell, vent);
  return {
    m: avarie.bloque ? 0 : mAuVent === null ? null : mApresAvarie(mAuVent, avarie),
    propulsion,
    affaler: !!cell.affaler && vent === 'voiles',
  };
}

// ── Test d'équipage de VOYAGE (MDG 14 l.39) ────────────────────────────────

/** Étape À PARTICIPANTS (batch, seam de jet #275 Décision 4 cran 1/2) d'un Test d'équipage de VOYAGE
 *  (MDG 14 l.39) — construit les contributeurs
 *  (`crewTestContributors`) et pose les DR plats du navire (`drPlatsDEquipage`) en `meta` (agrégés à la validation par
 *  `cascade.aggregateBatchStep`, MÊME formule que `maneuverCrewTotal`). `null` = aucun PJ n'a de rôle
 *  utile (aucun jet à jouer ce Test-là, l'appelant applique son chemin sans-jet). `kind` = la clé du
 *  table `appliers` (#275 Ronde 2 cran 2/3) — les 10 Tests canoniques partagent leur
 *  `testTypeId`, un ÉVÉNEMENT peut réutiliser un `testTypeId` sous un AUTRE `kind` (le `test` d'équipage
 *  d'un Flow → `testDEquipage`) pour ne jamais retomber dans la routine auto-résolue (`KINDS_SOUS_ORDRES`
 *  est indexée par `kind`, pas `testTypeId`). L'enjeu est celui que le `kind` nomme (`buildVoyageCrewStep`),
 *  ou celui que le Test de Flow porte. */
export function etapeDEquipage(get: Get, testTypeId: string, kind: GenreDEtape, stake: StakeRef, opts: CrewStepOpts = {}): BuiltCascadeStep | undefined {
  const { travelPlan: plan, party: membres, catalogue } = get();
  const ship = plan?.vehicle;
  if (!ship) return undefined;
  const party = equipageApte(membres);
  if (!party.length) return undefined;
  ship.crewIds = party.map((h) => h.id); // MDG 14 l.39
  const navigation = navigationDuNavire(get, ship);
  const contributors = titulairesDuTest(get, testTypeId, opts.sense);
  if (!contributors.length) return undefined;
  const testType = entreeDe('crewTestTypes', testTypeId, catalogue);
  const essentialRoleId = testType?.essential.id;
  const pont = activeSeaPrecipitation(get); // MDG 13 l.185
  const difficulty = opts.difficulty ?? DIFFICULTE_PAR_DEFAUT; // MDG 14 l.13
  // « Bouteur »/« Gréement de course » : MSRC 12 l.66/140 ; Test de Navigation = Compétence de propulsion, MDG 13 l.17-19, l.119.
  const navDir = testType?.steering ? navalNavTestModLines(hullNavalTraits(ship, catalogue), catalogue) : [];
  // Le flux propriétaire (naval) RÉSOUT la présentation (rôle tenu) et DÉCLARE le jet de chaque
  // contributeur au MONTEUR CANONIQUE (`rollStep`) — le séquenceur/modale génériques n'y liront QUE
  // des champs neutres (`BatchParticipant`), base NUE et composantes NOMMÉES comprises.
  const participants: BatchParticipant[] = contributors.map((a) => {
    const role = entreeDe('crewRoles', a.roleId, catalogue);
    const rv = role ? crewRoleValue(a.crew, role, navigation, opts.sense, catalogue) : undefined;
    const modificateurDR = rv?.used ? drDuCritiqueDeNavire(ship.critEntriesSuffered, rv.used.id, catalogue) : 0;
    return {
      id: a.crew.id,
      label: role?.label ?? a.roleId, // PROVENANCE affichée (rôle tenu) — jamais le libellé de LIGNE
      roleId: a.roleId,
      teste: { skill: structuredClone(garanti(rv?.used, a.roleId, 'Compétence du rôle')) }, // #2097
      interactive: true,
      essential: a.roleId === essentialRoleId,
      difficulty,
      contexte: 'equipage', // MDG 09 l.54
      ...(modificateurDR ? { meta: { modificateurDR } } : {}),
      result: null,
      // La Compétence RÉELLEMENT tenue par le rôle (`crewRoleValue().used`) est celle qui se décompose ;
      // le modificateur de Test d'équipage des effets actifs (chanson de marin, `MDG 09 l.224`) est
      // DÉJÀ fondu dans `rv.value` : il se déclare en `dansLaValeur` et sort en chip NOMMÉE par son
      // effet émetteur. Un membre qui ne peut pas tenter son rôle DÉCLARE son refus : la ligne naît
      // résolue (`rollStep`, LDB 09 l.30 ; #2588 Q1). Sans rôle résolu, la valeur vient d'une autre
      // formule : elle se DÉCLARE comme telle.
      ...rollStep(rv?.refus != null
        ? { actor: a.crew, test: { skill: rv.used, sense: opts.sense, contexte: 'equipage' }, difficulty, refus: rv.refus }
        : rv?.used
          ? {
            actor: a.crew, test: { skill: rv.used, sense: opts.sense, contexte: 'equipage' },
            valeur: rv.value, difficulty,
            ...(crewTestModParts(a.crew).length ? { dansLaValeur: crewTestModParts(a.crew) } : {}),
            ...(navDir.length && rv.used.id === navigation.id ? { surLaCible: navDir } : {}),
            pont, whenHolds: conditionsTenues(get()),
          }
          : { valeur: rv?.value ?? 0, valeurEtrangere: true, difficulty, pont }, catalogue),
    };
  });
  const drPlats = drPlatsDEquipage(get, ship, testTypeId)
    + drDuCritiqueAuTestDEquipage(ship.critEntriesSuffered, testTypeId, catalogue); // MDG 13 l.754
  // Modificateurs d'événement posés sur le navire (op `navireMod`) : MDG 15 l.152
  const navDirDR = testType?.steering ? sommeDesModificateurs(get().vessel?.modificateurs, get().gameTime, 'manDR') : 0;
  // MDG 14 l.55
  const undercrew = shipUndercrew(get, ship, party);
  // Le naval verse ses paramètres de formule DÉJÀ chiffrés en `meta` NEUTRE (DR plats du navire
  // + Manque de bras, et son plafond) et l'ID de son prédicat de succès (`crew-test` →
  // `crewTestSuccess`, MDG 14 l.13) : l'agrégat générique ne connaît aucun seuil naval.
  const flatDR = drPlats + navDirDR + undercrew.dr;
  const modsDR = [...(opts.surLeDR ?? []), ...(participants.some((p) => p.teste?.skill?.id === navigation.id) ? [...navigationSousSesEtats(ship, catalogue).surLeDR, ...drDuDetroit(get)] : []), ...(opts.distanceVueM === undefined || contributors.every((a) => vapeursPercees(a.crew, catalogue)) ? [] : visibilityTestDRMods(plan.sea?.weather?.visibilite, opts.distanceVueM, catalogue))];
  // La POSSESSION de la bande est posée par le socle (`bandStep`) : N contributeurs ⇒ `groupOwner`, un
  // seul ⇒ son porteur. Déclarée nulle part ici — c'est ce qui laissait la fenêtre à l'hôte seul (#1268).
  const st = bandStep({
    id: idDansLaSequence(get, kind), kind, label: dataLabel(testType?.label, testTypeId), icon: opts.icon ?? 'voyage/ancre', // id = ADRESSE : le `kind` seul collisionne dès qu'un jour en pousse deux (#1852)
    aggregate: 'summed-dr',
    stake,
    ...(opts.contexte ? { contexte: opts.contexte } : {}),
    meta: {
      crewTestType: testTypeId,
      aggregateSuccessRule: CREW_TEST_SUCCESS_RULE,
      ...(flatDR ? { aggregateFlatDR: flatDR } : {}),
      ...(modsDR.length ? { aggregateDRMods: modsDR } : {}),
      ...(undercrew.capSuccesMinime ? { aggregateCapTo: SUCCES_MINIME_CAP } : {}), // l.55
    },
  }, participants);
  return st && opts.extendedDrTarget != null ? { ...st, extendedDrTarget: opts.extendedDrTarget } : st;
}

/** Qui tient les rôles du Test d'équipage `testTypeId` à bord du navire du trajet. MDG 14 l.9, l.39-41 */
function titulairesDuTest(get: Get, testTypeId: string, sense?: PairedSense) {
  const { travelPlan: plan, party: membres, catalogue } = get();
  const party = equipageApte(membres);
  if (!plan?.vehicle || !party.length) return [];
  return crewTestContributors(plan.vehicle, party, testTypeId, new Set(party.map((h) => h.id)), navigationDuNavire(get, plan.vehicle), sense, catalogue);
}

/** Options d'une étape de Test d'équipage (`etapeDEquipage`). */
type CrewStepOpts = { sense?: PairedSense; distanceVueM?: number; surLeDR?: readonly LigneDeDR[]; difficulty?: Difficulty; icon?: IconId; contexte?: ContexteDeTest; extendedDrTarget?: number };

/** Test d'équipage d'une étape de voyage dont le `kind` est l'id de son enjeu : ce que CE jet change, jamais
 *  la règle-cadre du remplacement par un Test d'équipage (MDG 14 l.63). */
export function buildVoyageCrewStep(get: Get, testTypeId: string, kind: Extract<GenreDEtape, VoyageStakeId>, opts: CrewStepOpts = {}): BuiltCascadeStep | undefined {
  return etapeDEquipage(get, testTypeId, kind, stakeRef('voyage', kind, undefined, get().catalogue), opts);
}

/** Étape du jour qui se joue même sans titulaire : le Test d'équipage, ou à défaut la même étape (même id,
 *  même `kind`) portée par le monde, sans jet ni issue, titrée par son enjeu ; son applier joue alors le
 *  repli sans résultat (`issueDeCrise`, applier `equipage-embuscade`). MDG 14 l.55 */
function etapeDEquipageOuDuMonde(get: Get, testTypeId: string, kind: Extract<GenreDEtape, VoyageStakeId>, opts: CrewStepOpts = {}): BuiltCascadeStep {
  return buildVoyageCrewStep(get, testTypeId, kind, opts) ?? displayStep({
    id: idDansLaSequence(get, kind), kind, worldOwner: true, icon: opts.icon ?? 'voyage/ancre',
    label: refLabelDuCatalogue('stakes', { id: kind }, undefined, get().catalogue),
  });
}

/** Refus NOMMÉ de Forcer le rythme quand personne ne peut tenter son Test (MDG 13 l.97, LDB 09 l.30) ; `null`
 *  sinon. */
function forcePaceRefus(party: Combatant[], competence: RefDesignee, cat: Catalogue = catalogueDuProcessus()): RefusNonTentable | null {
  return party.some((h) => peutTenter(h, { skill: competence }, cat)) ? null : refusPersonneNePeutTenter({ skill: competence });
}

/** Étape MONO « Forcer le rythme » (MDG 13 l.95-107, `mer-forcer-le-rythme`, applier ci-dessous) : le meilleur
 *  PJ soutenu (LDB 12) tente le Test de Voile/Ramer du jour. `undefined` = pas demandé, déjà tranché
 *  aujourd'hui, propulsion que rien ne force, ou personne qui puisse tenter (refus nommé au
 *  journal ; MDG 13 l.97, LDB 09 l.30). */
function buildForcePaceStep(get: Get, set: Set): BuiltCascadeStep | undefined {
  const plan = get().travelPlan!;
  const sea = plan.sea!;
  if (!sea.forcePace || sea.paceToday != null) return undefined;
  const propulsion = propulsionEnJeu(get, plan.vehicle!);
  const diff = forcePaceDifficulty(sea.forcePace, propulsion.propulsion);
  if (!diff) return undefined;
  const refus = forcePaceRefus(get().party, propulsion.competence, get().catalogue);
  if (refus) { tell(get, set, [entreeDeRefus(refus)]); return undefined; }
  const skill = propulsion.competence;
  const modificateurDR = drDuCritiqueDeNavire(plan.vehicle?.critEntriesSuffered, skill.id, get().catalogue);
  return monoStep({
    id: 'mer-forcer-le-rythme', kind: 'mer-forcer-le-rythme', icon: 'voyage/navire-a-voile',
    label: composeRollLabel(undefined, t('sv.forcePace'), { skill }, get().catalogue),
    difficulty: diff,
    // LDB 12 l.187-200
    groupe: { membres: get().party }, test: { skill }, ligne: { pont: activeSeaPrecipitation(get), surLeDR: () => drDuDetroit(get) },
    stake: stakeRef('voyage', 'mer-forcer-le-rythme', { values: { paceM: sea.forcePace ?? 0 } }, get().catalogue),
    ...(modificateurDR ? { meta: { modificateurDR } } : {}),
  }, get().catalogue);
}

/** Le Détroit de la route de `trajet`, à défaut celui en cours, que nul n'a apaisé aujourd'hui, et le sens de son courant le long du trajet. MDG 13 l.501-511 */
function detroitTraverse(get: Get, trajet?: TravelPlan): { def: StraitDef; sens: -1 | 0 | 1 } | undefined {
  const { travelPlan, worldMap, catalogue } = get();
  const plan = trajet ?? travelPlan;
  const { detroit, courantDuDetroit } = worldMap?.routes.find((r) => r.id === plan?.routeId) ?? {};
  if (!detroit || !courantDuDetroit || !plan?.sea || plan.sea.detroitDuJour === 'apaise') return undefined;
  return { def: garanti(findStrait(detroit.id, catalogue), detroit.id, 'Détroit'), sens: DRIFT_ALONG_ROUTE[windAspect(plan.sea.heading, directionOpposee(courantDuDetroit))] };
}

/** Les milles qu'un jour de courant du Détroit donne (> 0) ou prend au trajet. MDG 13 l.507 */
const millesDuCourant = (get: Get, trajet?: TravelPlan): number => {
  const detroit = detroitTraverse(get, trajet);
  return detroit ? detroit.sens * Math.round(seaMilesPerDay(detroit.def.m, true, 0, get().catalogue)) : 0;
};

/** Le courant du Détroit entraîne le navire au M du Détroit, une fois par jour, avant sa Progression. MDG 13 l.507 */
function entrainerDansLeDetroit(get: Get, set: Set): void {
  const { travelPlan: plan } = get();
  const detroit = detroitTraverse(get);
  if (!detroit || !plan?.sea || plan.sea.detroitDuJour) return;
  const { def } = detroit;
  const kmDone = Math.min(plan.km, Math.max(0, plan.kmDone + millesDuCourant(get)));
  set({ travelPlan: { ...plan, kmDone } });
  patchSea(get, set, { detroitDuJour: 'entraine' });
  tell(get, set, [entreeDeJalon({ flux: 'detroit', moment: 'courant', detroit: { id: def.id, nom: def.label }, milles: Math.round(kmDone - plan.kmDone) })]);
}

/** Ce que le Détroit traversé retire à un Test de Navigation. MDG 13 l.509-511 */
const drDuDetroit = (get: Get): LigneDeDR[] => {
  const def = detroitTraverse(get)?.def;
  return def ? [{ label: dataLabel(def.label), famille: 'jet', dr: def.navDR, ref: RULE_REF['echouer-en-mer'] }] : [];
};

/** Compétence des Tests de Navigation du navire du voyage (MDG 13 l.18-19, l.32). */
function helmSkill(get: Get): RefDesignee {
  return navigationDuNavire(get, get().travelPlan!.vehicle!);
}

/** Étape MONO « Test de Navigation » de PROGRESSION (MDG 13 l.18-19, l.32, l.64-66 ; `helmSkill`), DR lu par
 *  `applySeaProgress`. `undefined` = aucun PJ éligible. */
function buildNavProgressionStep(get: Get): BuiltCascadeStep | undefined {
  const skill = helmSkill(get);
  const modificateurDR = drDuCritiqueDeNavire(get().travelPlan?.vehicle?.critEntriesSuffered, skill.id, get().catalogue);
  return monoStep({
    id: 'merProgressionNavigation', kind: 'merProgressionNavigation', icon: 'voyage/ancre',
    label: composeRollLabel(undefined, t('sv.progression'), { skill }, get().catalogue),
    difficulty: 'intermediaire',
    groupe: { membres: get().party }, test: { skill }, ligne: { pont: activeSeaPrecipitation(get), surLeDR: () => drDuDetroit(get) },
    stake: stakeRef('voyage', 'progression-navigation', undefined, get().catalogue),
    ...(modificateurDR ? { meta: { modificateurDR } } : {}),
  }, get().catalogue);
}

/** La Progression du jour laisse au joueur le choix ouvert par MDG 14 l.63 (« vous POUVEZ effectuer un
 *  Test d'équipage AU LIEU d'un Test de Navigation ») : aucune des deux voies ne se prend en silence.
 *  La voie Navigation que personne ne peut tenter reste OFFERTE, fermée avec son refus (LDB 09 l.30).
 *  `defaultChoice` = l'équipage, la voie du grand vaisseau — c'est elle qui s'applique en cadence
 *  COMMANDÉE (`jouerLaJournee` commandée), où le joueur n'est pas à la manœuvre. Le PORTEUR est le barreur
 *  (`seaDecider`) : c'est lui que la décision engage. */
function buildProgressionChoiceStep(get: Get): BuiltCascadeStep | undefined {
  if (!buildVoyageCrewStep(get, 'progression', 'equipage-progression')) return undefined;
  const helm = helmSkill(get);
  const navRefus = buildNavProgressionStep(get) ? undefined : refusPersonneNePeutTenter({ skill: helm });
  return choiceStep({
    id: 'merProgressionChoix', kind: 'merProgressionChoix', icon: 'voyage/ancre',
    actorId: seaDecider(get),
    label: t('step.seaProgression'),
    options: [
      { key: 'crew', label: t('opt.testEquipage'), detail: t('sv.detailCrew') },
      { key: 'nav', label: t('opt.testNavigation'), detail: t('sv.detailNav'), ...(navRefus ? { refus: navRefus } : {}) },
    ],
    defaultChoice: 'crew',
    stakeRule: { category: 'regles', id: 'test-equipage-progression' },
  });
}

/** Pénalité du Test de Force de dégagement d'un ÉCHOUAGE (MDG 13 l.473), dérivée au jet de
 *  `strandingPenalty` : Encombrement du navire + de sa cargaison. */
function seaStrandingPenalty(get: Get): ModLine[] {
  const { vessel, catalogue } = get();
  const shipEnc = entreeDe('vehicles', vessel?.vehicleId, catalogue)?.enc ?? 0;
  const cargoEnc = chargeDuNavireDeCampagne(get(), catalogue);
  const line = strandingPenaltyLine(shipEnc, cargoEnc, RULE_REF['echouer-en-mer']);
  return line ? [line] : [];
}

/** Étape MONO « Dégagement » (Test de Force, #444) — partagée par l'Échouage (`mer-degagement`,
 *  MDG 13 l.471-473) et l'empêtrement dans des Débris marins (`mer-degagement-debris`, l.491, Test
 *  étendu). `penalite` = les malus sur la cible (l.473). `undefined` = aucun PJ éligible à la Force. */
function buildStrandedOrEntangledStep(get: Get, difficulty: Difficulty, kind: Extract<GenreDEtape, VoyageStakeId>, { penalite = [], extendedDrTarget }: { penalite?: ModLine[]; extendedDrTarget?: number } = {}): BuiltCascadeStep | undefined {
  const test = { characteristic: 'force' as const };
  return monoStep({
    id: kind, kind, icon: 'voyage/reparer',
    label: composeRollLabel(undefined, t('sv.degagement'), test, get().catalogue),
    difficulty,
    groupe: { membres: get().party }, test, ligne: { surLaCible: penalite, pont: activeSeaPrecipitation(get) },
    stake: stakeRef('voyage', kind, extendedDrTarget != null ? { values: { drCible: extendedDrTarget } } : undefined, get().catalogue),
    ...(extendedDrTarget != null ? { extendedDrTarget } : {}),
  }, get().catalogue);
}

/** Ligne du Test du VAISSEAU (MDG 12 l.60, MDG 13 l.125, l.148) : l'Endurance de la coque, tenue par le
 *  porteur MONDE de `monoStep`. */
function ligneDuVaisseau(hull: Combatant, cat: Catalogue) {
  return { test: { characteristic: 'endurance' as const }, valeur: effectiveChar(hull, 'endurance', cat) };
}

/** Étape MONO « Ça va lâcher, capitaine ! » (MDG 13 l.121-142, `mer-survitesse`, applier ci-dessous),
 *  Test du vaisseau. `undefined` = pas de survitesse ce jour. */
function buildOverspeedStep(get: Get, index: number): BuiltCascadeStep | undefined {
  const { catalogue: cat } = get();
  const plan = get().travelPlan!;
  const sea = plan.sea!;
  if (!sea.milesToday || sea.effMToday == null) return undefined; // aucune Progression ce jour → rien à sanctionner (Encalminé/Affalé/Échoué)
  const hull = garanti(plan.vehicle, plan.routeId, 'navire du voyage');
  // Référent M = la propulsion PERSISTÉE du jour (`modeToday`, #524).
  const { m, avarie } = propulsionEnJeu(get, hull);
  const baseM = mApresAvarie(m, avarie);
  const row = overspeedRow(baseM, sea.effMToday, cat);
  if (!row) return undefined;
  return monoStep({
    id: `mer-survitesse-${index}`, kind: 'mer-survitesse', monde: nomDe(hull), icon: 'voyage/navire-a-voile',
    label: composeRollLabel(hull, t('sv.overspeed'), { characteristic: 'endurance' }, cat),
    difficulty: row.difficulty,
    ligne: ligneDuVaisseau(hull, cat),
    // SURPLUS de M du jour (`effMToday − M de conception`) : c'est ce qui choisit la bande du tableau
    // (l.121-142). Il se LIT sur l'étape par sa NOTE d'enjeu (`stake`, zone d'accueil de ce que le jet
    // met en jeu) — le libellé d'action reste le NOM de l'action (docs/ajouter-un-flux-de-jet.md).
    stake: stakeRef('voyage', 'mer-survitesse', { values: { overM: sea.effMToday - baseM, damage: row.damage } }, cat),
    meta: { overspeedDamage: row.damage },
  }, cat);
}

/** Cadence infra-journalière du tableau (1 Test par heure/minute/Round selon la bande, l.129-140) mappée
 *  sur le grain JOUR de la boucle de voyage (règle maison éditable `mer-survitesse-tests-par-jour`, #443,
 *  même patron que `exposition-tests-nuit-*`). `n − 1` Tests supplémentaires réutilisent le MÊME meneur
 *  (composition figée au début du jour, comme les autres étapes de tronc). Exportée pour test direct
 *  (#524) : le référent M lit `sea.modeToday`, jamais recalculable depuis le seul `apply('equipage-progression')`
 *  qui écrase ce champ à sa propre politique. */
export function buildOverspeedSteps(get: Get): BuiltCascadeStep[] {
  const n = Math.max(1, Math.round(regle('mer-survitesse-tests-par-jour', get().catalogue)));
  const out: BuiltCascadeStep[] = [];
  for (let i = 0; i < n; i++) {
    const st = buildOverspeedStep(get, i);
    if (!st) break;
    out.push(st);
  }
  return out;
}

/** MDG 13 l.144-159 */
function buildFoulingStep(get: Get): BuiltCascadeStep | undefined {
  const { catalogue: cat } = get();
  const vessel = get().vessel;
  const sea = get().travelPlan?.sea;
  if (!vessel || !sea) return undefined;
  const foulingDay = dayIndex(get().gameTime);
  if (!termineUneSemaine(sea.daysAtSea + 1, cat) || foulingDay === vessel.fouling?.lastTestDay) return undefined;
  const plan = get().travelPlan!;
  const hull = garanti(plan.vehicle, plan.routeId, 'navire du voyage');
  return monoStep({
    id: 'mer-salissures', kind: 'mer-salissures', monde: nomDe(hull), icon: 'voyage/navire-a-voile',
    label: composeRollLabel(hull, t('sv.foulingTest'), { characteristic: 'endurance' }, cat),
    difficulty: regle('mer-salissures-difficulte', cat),
    ligne: ligneDuVaisseau(hull, cat),
    stake: stakeRef('voyage', 'mer-salissures', undefined, cat),
    meta: { foulingDay },
  }, cat);
}

/** La coque `hull` est tenue par une réparation temporaire. MDG 13 l.651 ; MSRC 7 l.117 */
export function reparationTemporaireTient(hull: Combatant, cat: Catalogue): boolean {
  return hasCondition(hull, REPARATION_TEMPORAIRE, cat);
}

/** Pose la réparation temporaire sur la coque de trajet sous la `source`, et sur le navire de campagne qu'elle porte.
 *  MDG 13 l.651 ; MSRC 7 l.117 */
export function poserLaReparationTemporaire(get: Get, set: Set, source: SourceDuFait): Applique {
  return ecrireLaReparationTemporaire(get, set, true, (coque, cat) => poserLEtat(coque, REPARATION_TEMPORAIRE, 1, cat, { source }));
}

/** Lève la réparation temporaire de la coque de trajet, ou de la coque bâtie du navire de campagne hors voyage, sous la
 *  `source` ; rien si elle n'en porte pas. MDG 13 l.641-651 ; MSRC 7 l.109-117 */
export function leverLaReparationTemporaire(get: Get, set: Set, source: SourceDuFait): Applique {
  return ecrireLaReparationTemporaire(get, set, undefined, (coque, cat) =>
    (reparationTemporaireTient(coque, cat) ? retirerLEtat(coque, REPARATION_TEMPORAIRE, 'tous', cat, source) : []));
}

/** Le `geste` sur la réparation temporaire de la coque tenue : celle du trajet, sinon la coque bâtie du navire de
 *  campagne ; le navire de campagne garde le `marqueur` hors voyage. MDG 13 l.651 ; MSRC 7 l.117 */
function ecrireLaReparationTemporaire(get: Get, set: Set, marqueur: true | undefined, geste: (coque: Combatant, cat: Catalogue) => Applique): Applique {
  const { travelPlan: plan, vessel, catalogue } = get();
  const deCampagne = coqueDuNavireDeCampagne(plan, vessel);
  const deRoute = plan?.river ? plan.vehicle : undefined;
  const enVoyage = deCampagne ?? deRoute;
  let faits: Applique;
  if (plan && enVoyage) {
    const vehicle = { ...enVoyage, conditions: enVoyage.conditions.map((etat) => ({ ...etat })) };
    faits = geste(vehicle, catalogue);
    set({ travelPlan: { ...plan, vehicle } });
  } else {
    const bati = voyageShip(get);
    faits = bati ? geste(bati.hull, catalogue) : [];
  }
  if (vessel && (deCampagne || !enVoyage)) set({ vessel: { ...get().vessel!, reparationTemporaire: marqueur } });
  return faits;
}

/** Étape MONO du Test d'Endurance de la coque `hull` tenue par une réparation temporaire, tenue par le MONDE :
 *  `kind` et enjeu de même id, `id` = son adresse dans la séquence, `meta.hullId` = la coque qui le joue.
 *  `undefined` si la coque n'est pas tenue par une réparation temporaire. MDG 13 l.651 ; MSRC 7 l.117 */
export function etapeDeLaReparationTemporaire(
  get: Get, hull: Combatant, id: string, kind: 'mer-reparation-temporaire' | 'fleuve-reparation-temporaire', difficulty: Difficulty, failDamage: Tirage,
): BuiltCascadeStep | undefined {
  const { catalogue: cat } = get();
  if (!reparationTemporaireTient(hull, cat)) return undefined;
  return monoStep({
    id, kind, monde: nomDe(hull), icon: 'voyage/reparer',
    label: composeRollLabel(hull, t('sv.reparationTemporaire'), { characteristic: 'endurance' }, cat),
    difficulty,
    ligne: ligneDuVaisseau(hull, cat),
    stake: stakeRef('voyage', kind, { values: { degats: formatDice(failDamage.dice) } }, cat),
    meta: { hullId: hull.id },
  }, cat);
}

/** Issue du Test d'Endurance d'une réparation temporaire : l'échec ouvre le dé `failDamage` des Dégâts de la
 *  coque qui a joué le Test (`reparation-temporaire-degats`). MDG 13 l.651 ; MSRC 7 l.117 */
export function appliquerLaReparationTemporaire(step: CascadeStep, failDamage: Tirage): ReturnType<CascadeApplier> {
  if (!step.result || step.result.success) return;
  const degats = dieStep({
    id: `${step.id}-degats`, kind: 'reparation-temporaire-degats', worldOwner: true, icon: 'voyage/reparer',
    label: t('sv.reparationTemporaireDegats'), spec: failDamage.dice, meta: { hullId: String(step.meta?.hullId) },
  });
  return degats && { insert: [degats] };
}

/** Le Test d'Endurance de la coque `hull` tenue par une réparation temporaire, après le Test `apres` du jour ou de
 *  Manœuvre ; Difficulté : règle maison `mer-reparation-temporaire-difficulte`. MDG 13 l.651 */
export function reparationTemporaireDuNavire(get: Get, hull: Combatant | undefined, apres: string): BuiltCascadeStep | undefined {
  return hull && etapeDeLaReparationTemporaire(get, hull, `${apres}-reparation-temporaire`, 'mer-reparation-temporaire',
    regle('mer-reparation-temporaire-difficulte', get().catalogue), reparationMaritime(get().catalogue).temporaire.failDamage);
}

/** Le Test d'Endurance Accessible (+20) de la coque `hull` tenue par une réparation temporaire, après le Test `apres`
 *  du barreur ou les Dégâts du fleuve. MSRC 7 l.117 */
export function reparationTemporaireFluviale(get: Get, hull: Combatant, apres: string): BuiltCascadeStep | undefined {
  const { enduranceDifficulty, failDamage } = navigationFluviale(get().catalogue).temporaryRepair;
  return etapeDeLaReparationTemporaire(get, hull, `${apres}-reparation-temporaire`, 'fleuve-reparation-temporaire',
    enduranceDifficulty, failDamage);
}

/** Le Test d'Endurance de la coque `ship` après sa Manœuvre de combat, appendu à la séquence de combat, au régime du
 *  sa voie en vigueur (fluvial : règle maison `fleuve-reparation-temporaire-navigation`). MDG 13 l.651 ; MSRC 7 l.117 */
export function reparationTemporaireApresLaManoeuvre(get: Get, set: Set, ship: Combatant): void {
  const { catalogue, travelPlan } = get();
  const fluvial = procedureDeLaVoie(voieEnVigueur(ship, travelPlan, catalogue), catalogue) === 'fleuve';
  if (fluvial && !regle('fleuve-reparation-temporaire-navigation', catalogue)) return;
  pushStep(set, (index) => (fluvial ? reparationTemporaireFluviale : reparationTemporaireDuNavire)(get, ship, `manoeuvre-${ship.id}-${index}`), 'combat');
}

/** Signal (phare ou clocher) du port d'arrivée du voyage en cours ; absent, aucun. MDG 13 l.333-351 */
function signalDuPortDArrivee(get: Get): SignalDuPort | undefined {
  const plan = get().travelPlan;
  const worldMap = get().worldMap as WorldMap | undefined;
  return plan && worldMap ? placeById(worldMap, plan.toPlaceId)?.port?.signal : undefined;
}

/** Écart des coques, de bord à bord, à l'ouverture préparée de la rencontre (#212). LDB 15 l.12 */
function distanceDeReperageDeLEmbuscade(get: Get, ambush: NonNullable<MapRoute['ambush']>): number | undefined {
  const scene = sceneDuRegistre(ambush.scene.id);
  const encounter = scene?.encounters.find((e) => e.id === ambush.encounter);
  if (!scene || !encounter) return undefined;
  const membres = (encounter.members ?? []).flatMap((membre) => {
    const entite = scene.entities.find((e) => e.id === membre.entityId.id);
    return entite ? [{ membre, entite }] : [];
  });
  const { vessel, travelPlan, catalogue } = get();
  const coques = membres.filter(({ entite }) => estUneCoqueNavale(entite, catalogue));
  const designees = membres.filter(({ membre }) => membre.navireDeCampagne);
  const designee = designees.length === 1 ? designees[0] : undefined;
  const campagne = designee?.membre.side === 'allie'
    && estUneCoqueNavale(designee.entite, catalogue)
    && estLeNavireDeCampagne(travelPlan?.vehicle, vessel)
    && uidDeCampagnePourLaCoque(designee.entite.vehicule?.id, vessel) !== undefined
    ? designee : undefined;
  const bord = campagne ?? coques.find(({ membre }) => membre.side === 'allie');
  if (!bord) return undefined;
  const hostiles = coques.filter(({ membre }) => membre.side !== 'allie');
  if (!hostiles.length) return undefined;
  const corps = (e: SceneEntity) => ({ pos: e.pos, footprint: coteDeLEmpreinte(e, catalogue) });
  return Math.min(...hostiles.map(({ entite }) => distanceAuSol(scene, corps(bord.entite), corps(entite), catalogue))) * sceneMetresPerTile(scene);
}

const METRES_PAR_MILLE_MARIN = 1852;

/** L'Orientation du jour. MDG 13 l.309-311 ; MDG 15 l.290 */
function etapesDOrientation(get: Get): BuiltCascadeStep[] {
  const carte = { id: 'carte-marine' } as const;
  const aLaCarte = evalCondition({ kind: 'hasItem', objet: carte, duTrajet: true }, conditionCtxDe(get()), get().catalogue);
  const etape = buildVoyageCrewStep(get, 'orientation', 'equipage-orientation', {
    distanceVueM: Number.POSITIVE_INFINITY, // MDG 13 l.309-311
    ...(aLaCarte ? { surLeDR: [{ label: refLabelDuCatalogue('trappings', carte, undefined, get().catalogue), famille: 'jet', dr: regle('mer-carte-orientation-dr', get().catalogue), ref: { category: 'trappings', id: carte.id } }] } : {}),
  });
  return etape ? [etape] : [];
}

const TEST_DE_LA_ZONE = 'equipage-zone-de-mer';
const PREALABLE_DE_LA_ZONE = 'mer-zone-prealable';
const ATTENTE_DANS_LA_ZONE = 'mer-zone-attente';
const ECART_DE_LA_ZONE = 'mer-zone-derive';

/** Le navire est dans la zone de mer de son trajet, ou y entre aujourd'hui. SWC 02 l.49 */
const dansLaZoneDeMer = ({ kmDone, sea }: TravelPlan): boolean =>
  sea?.zone !== undefined && kmDone < sea.zone.a && kmDone + sea.milesToday > sea.zone.de;

/** Le Test du jour dans la zone de mer, aux modificateurs que remplit son navigateur ; d'abord, un Test préalable qui
 *  reste à jouer. SWC 02 l.43-55 */
function etapeDeLaZoneDeMer(get: Get): BuiltCascadeStep {
  const { travelPlan: plan, catalogue: cat } = get();
  const { id, jour } = garanti(plan?.sea?.zone, plan?.routeId, 'zone de mer du trajet');
  const zone = zoneDeMer(id, cat);
  const postes = titulairesDuTest(get, 'orientation');
  const navigateur = (postes.find((p) => p.roleId === entreeDe('crewTestTypes', 'orientation', cat)?.essential.id) ?? postes[0])?.crew;
  const ctx = conditionCtxDe(get());
  const remplis = navigateur
    ? zone.modificateurs.filter((m) => evalCondition(m.si, { ...ctx, party: ctx.party?.filter((h) => h.id === navigateur.id) }, cat))
    : [];
  const aJouer = remplis.find((m) => m.prealable && jour?.prealables[m.id] === undefined && peutTenter(navigateur!, { skill: m.prealable.test.skill }, cat));
  if (aJouer?.prealable && navigateur) {
    const { test: { skill, difficulty }, second } = aJouer.prealable;
    return garanti(monoStep({
      id: idDansLaSequence(get, PREALABLE_DE_LA_ZONE), kind: PREALABLE_DE_LA_ZONE, icon: 'voyage/boussole',
      label: dataLabel(aJouer.label), actor: navigateur, difficulty, ligne: { test: { skill } },
      second: secondeLecture(navigateur, { skill: second }, difficulty, cat),
      stake: stakeRef('voyage', PREALABLE_DE_LA_ZONE, { values: { dr: aJouer.dr } }, cat),
      meta: { modificateurDeZone: aJouer.id },
    }, cat), aJouer.id, 'Test préalable de la zone');
  }
  const surLeDR = remplis.filter((m) => !m.prealable || jour?.prealables[m.id])
    .map((m): LigneDeDR => ({ label: dataLabel(m.label), famille: 'jet', dr: m.dr, ref: RULE_REF['navigation-maritime'] }));
  return etapeDEquipageOuDuMonde(get, 'orientation', TEST_DE_LA_ZONE, { icon: 'voyage/boussole', surLeDR });
}

/** Le dé d'une issue de la zone de mer. SWC 02 l.65-66 */
const deDeLaZone = (get: Get, kind: typeof ATTENTE_DANS_LA_ZONE | typeof ECART_DE_LA_ZONE, spec: DiceSpec, repere: string): BuiltCascadeStep =>
  garanti(dieStep({ id: idDansLaSequence(get, kind), kind, worldOwner: true, icon: 'voyage/boussole', label: dataLabel(repere), spec }), kind, 'dé de la zone de mer');

/** Écrit `jour` sur la zone du trajet, ses milles pris à la Progression du jour s'ils ne le sont pas. */
function noterDansLaZone(get: Get, set: Set, jour: { heures?: number; prealable?: [string, boolean] }): { heures: number; milles: number } {
  const sea = garanti(get().travelPlan?.sea, TEST_DE_LA_ZONE, 'trajet en mer');
  const zone = garanti(sea.zone, TEST_DE_LA_ZONE, 'zone de mer du trajet');
  const avant = zone.jour ?? { heures: 0, milles: sea.milesToday, prealables: {} };
  const apres = {
    heures: avant.heures + (jour.heures ?? 0), milles: avant.milles,
    prealables: jour.prealable ? { ...avant.prealables, [jour.prealable[0]]: jour.prealable[1] } : avant.prealables,
  };
  patchSea(get, set, { zone: { ...zone, jour: apres } });
  return apres;
}

/**
 * Étapes POST-PROGRESSION du jour (crise → embuscade ancrée → signal du port → orientation → extermination →
 * entretien), calculées APRÈS que `applySeaProgress` ait posé `sea.milesToday` du jour (dépendance de
 * l'embuscade/du phare, #275 Ronde 2 cran 3 Décision 2) — appelée par l'applier `'equipage-progression'`
 * (`insert`) ET par `buildSeaDayCascade` quand AUCUN Test de Progression n'a pu s'ouvrir. Fonction de
 * construction : elle rend des étapes et n'ouvre rien. La crise et l'embuscade sans titulaire sont des
 * étapes du monde (`etapeDEquipageOuDuMonde`), que leur applier joue à leur rang, sous le pilote du jour.
 */
function buildPostProgressionSteps(get: Get): BuiltCascadeStep[] {
  const plan = get().travelPlan!;
  const sea = plan.sea!;
  const worldMap = get().worldMap as WorldMap;
  const route = worldMap?.routes.find((r) => r.id === plan.routeId);
  const out: BuiltCascadeStep[] = [];
  // 6. CRISE en cours (Poursuite ch.13 l.354 / Tourbillon l.514 ; MDG 14 l.55) : une étape par JOUR, avec ou
  // sans titulaire, sinon la crise reste posée sans jamais resurgir (soft-lock #383).
  if (sea.crisis) {
    const kind = sea.crisis.kind === 'poursuite' ? 'equipage-poursuite' : 'equipage-tourbillon';
    const testTypeId = sea.crisis.kind === 'poursuite' ? 'progression-poursuite' : 'manoeuvre';
    // MDG 13 l.487-489
    const aLaBarre = entreeDe('crewTestTypes', testTypeId, get().catalogue)?.steering;
    const empetre = aLaBarre ? empetrementDuNavire(plan.vehicle!, get().catalogue) : undefined;
    // Le Test d'Évasion d'un Tourbillon (MDG 13 l.514-537) traverse des eaux dangereuses (LDB 10 l.966).
    const evasion = sea.crisis.kind === 'tourbillon' ? garanti(findWhirlpool(sea.crisis.whirlpoolId, get().catalogue), sea.crisis.whirlpoolId, 'tourbillon').evasion : undefined;
    const st = etapeDEquipageOuDuMonde(get, testTypeId, kind, {
      ...(empetre?.penalite.manDR ? { surLeDR: [{ label: empetre.peril.label, famille: 'jet', dr: empetre.penalite.manDR, ref: RULE_REF['echouer-en-mer'] }] } : {}),
      ...(evasion ? { contexte: 'perilDesEaux' as const, difficulty: evasion.difficulty } : {}), // MDG 13 l.531-535
    });
    out.push(st);
    // MDG 13 l.651
    if (aLaBarre) pousseSi(out, reparationTemporaireDuNavire(get, get().travelPlan?.vehicle, st.id));
  }
  // MDG 13 l.491
  const empetrement = empetrementDuNavire(plan.vehicle!, get().catalogue);
  if (empetrement) {
    const { freeTest } = empetrement.peril;
    pousseSi(out, buildStrandedOrEntangledStep(get, freeTest?.test.difficulty ?? 'accessible', 'mer-degagement-debris', { extendedDrTarget: freeTest?.drCible ?? 10 }));
  }
  // « ÇA VA LÂCHER, CAPITAINE ! » (MDG 13 l.121-142, #443) : la Progression du jour a dépassé M+4
  // (M de conception) → `mer-survitesse`.
  out.push(...buildOverspeedSteps(get));
  // SALISSURES (MDG 13 l.148, #1105) : le Test de la semaine.
  pousseSi(out, buildFoulingStep(get));
  // MDG 13 l.651
  pousseSi(out, reparationTemporaireDuNavire(get, get().travelPlan?.vehicle, `jour-${sea.daysAtSea}`));
  // #212. Embuscade AUTHORÉE à ancrage déterministe : franchissement de l'ancrage ce jour → Test de
  // Perception PUIS abordage (applier `equipage-embuscade`, table `appliers`).
  if (route?.ambush?.scene.id && route.ambush.encounter && !sea.ambushFired) {
    const anchor = Math.max(0, Math.min(1, route.ambush.at ?? 0.5)) * plan.km;
    if (plan.kmDone + sea.milesToday >= anchor) {
      const distanceVueM = distanceDeReperageDeLEmbuscade(get, route.ambush);
      const opts: CrewStepOpts = distanceVueM === undefined ? {} : { sense: 'vue', distanceVueM };
      out.push(etapeDEquipageOuDuMonde(get, 'perception', 'equipage-embuscade', opts));
    }
  }
  // MDG 13 l.311
  if (faitRoute(sea)) {
    // 4. Signal du port d'arrivée à portée (dernier jour de mer) → Test de Perception : lumière du phare
    //    (MDG 13 l.337), son du clocher (MDG 13 l.351).
    const signal = signalDuPortDArrivee(get);
    const milesLeft = Math.max(1, plan.km - plan.kmDone - sea.milesToday);
    const clocher = signal === 'clocher';
    const spot = signal ? lighthouseSpotDifficulty(milesLeft, clocher, get().catalogue) : null;
    if (spot) {
      const st = buildVoyageCrewStep(get, 'perception', 'equipage-phare', {
        difficulty: spot,
        ...(clocher ? { sense: 'ouie' } : { sense: 'vue', distanceVueM: milesLeft * METRES_PAR_MILLE_MARIN }),
      }); // MDG 13 l.337-351
      pousseSi(out, st);
    }
    // 5. Orientation quotidienne (MDG 13 l.311), + Carte marine (+DR, MDG 15 l.290), ou le Test de la zone de mer où se
    //    trouve le navire (SWC 02 l.49).
    out.push(...(dansLaZoneDeMer(plan) ? [etapeDeLaZoneDeMer(get)] : etapesDOrientation(get)));
  }
  // 7. Infestation de la cale : Test étendu d'EXTERMINATION (MDG 14 l.98-104), à la difficulté de l'op `infestation`.
  const infestation = get().vessel?.infestation;
  if (infestation) {
    const st = buildVoyageCrewStep(get, infestation.crewTestType, 'equipage-extermination', { difficulty: infestation.difficulty, extendedDrTarget: infestation.drCible });
    pousseSi(out, st);
  }
  // 9a. Coque endommagée → Test d'équipage d'ENTRETIEN (remplace le Métier à −2 DR, MDG 14 l.116-124), à la Difficulté
  //     de la réparation temporaire (règle maison `mer-reparation-temporaire-reparation-difficulte`, MDG 13 l.649).
  const hull = plan.vehicle!;
  if (hull.wounds.current < hull.wounds.max) {
    const { catalogue } = get();
    const st = buildVoyageCrewStep(get, 'entretien', 'equipage-entretien', {
      difficulty: regle('mer-reparation-temporaire-reparation-difficulte', catalogue),
      surLeDR: [{ label: t('sv.entretienSansMetier'), famille: 'jet', dr: reparationMaritime(catalogue).entretienCrewTestDR, ref: { category: 'regles', id: 'test-equipage-entretien' } }],
    });
    pousseSi(out, st);
  }
  return out;
}

/** En présence d'incidents, la Progression est construite sur la coque qu'ils laissent. MDG 15 l.89, l.143 */
function buildSeaDayCascade(get: Get, set: Set): BuiltCascadeStep[] {
  const steps: BuiltCascadeStep[] = [];
  // Périls d'AUTEUR de la route (MÊME source que le terrestre) : une étape de MONDE par péril, EN TÊTE
  // du jour — leurs dés tombent donc avant tout autre dé de la journée, comme dans la boucle qu'elles
  // remplacent. Un péril qui interrompt TRONQUE la séquence (`stopSequence`) : les suivants ne tirent pas.
  const routeDuJour = (get().worldMap as WorldMap | undefined)?.routes.find((r) => r.id === get().travelPlan!.routeId);
  if (routeDuJour) steps.push(...buildAuthorPerilSteps(routeDuJour, SEA_PERIL_INTERRUPT, get().scene?.id));
  // Événement de bord (l.89) : APRÈS les périls d'auteur — les dés d'auteur du jour tombent devant lui.
  pousseSi(steps, buildSeaBoardEventStep(get));
  if (!steps.length) return construireLaProgressionDuJour(get, set);
  steps.push(phaseDeProgressionDuJour());
  return steps;
}

function phaseDeProgressionDuJour(): BuiltCascadeStep {
  return displayStep({
    id: 'merProgressionApresLesEvenements', kind: 'merProgressionChoix',
    label: t('sv.progression'), icon: 'voyage/ancre', worldOwner: true,
    meta: { construireLaProgression: true },
  });
}

/** Le navire a-t-il voyagé ce jour : ni échoué, ni immobilisé par une avarie, ni à l'ancre. MDG 13 l.311 */
const faitRoute = ({ causeDuJour }: SeaVoyageState): boolean =>
  !causeDuJour || !(causeDuJour.cause === 'echoue' || causeDuJour.cause === 'avaries' || ('ancre' in causeDuJour && causeDuJour.ancre));

/** MDG 13 l.692, l.718 ; MDG 14 l.116-124 */
function proposerLaVoileImprovisee(get: Get): BuiltCascadeStep | undefined {
  const { vessel, party, travelPlan, catalogue } = get();
  const critiques = vessel?.criticals ?? [];
  if (voileImproviseeDuNavire(critiques, catalogue)) return undefined;
  const index = critiques.findIndex((cle) => reparationDeVoile(cle, catalogue) !== undefined);
  if (index < 0) return undefined;
  const voilure = garanti(reparationDeVoile(critiques[index], catalogue), critiques[index], 'voile improvisée de l’avarie');
  const encoreArrete = propulsionAvarieeDuNavire(vessel?.vehicleId, vessel?.upgrades, voieEnVigueur(garanti(travelPlan?.vehicle, 'merEntretienCritique', 'coque de trajet'), travelPlan, catalogue),
    critiques.map((cle) => (reparationDeVoile(cle, catalogue) ? marquerLaVoileImprovisee(cle) : cle)), undefined, catalogue)?.avarie.arret;
  const hero = equipageApte(party)[0];
  const activite = activitiesFor('mer', catalogue).find((def) => def.resolver === 'shipMaintenance');
  if (!hero || !activite) return undefined;
  return choiceStep({
    id: idDansLaSequence(get, 'merEntretienCritique', 'travelDay'),
    kind: 'merEntretienCritique',
    label: t('sact.entretienVoileImprovisee'), icon: 'voyage/reparer', actorId: hero.id,
    options: [
      { key: 'terminer', label: t('sv.resterSurPlace'), detail: t('sv.detailResterSurPlace') },
      { key: 'poursuivre', label: t('sact.entretienVoileImprovisee'), detail: encoreArrete ? t('sv.detailVoileSansEffet', { cible: voilure.dr, avarie: encoreArrete }) : t('sv.detailVoileImprovisee', { cible: voilure.dr, pct: voilure.facteur * 100 }) },
    ],
    meta: {
      activityId: activite.id, equipageVoileImprovisee: true, repriseProgression: true, herosEntretien: hero.id,
      indexCritique: index, critiques: [...critiques], ouvrageDR: 0,
    },
  });
}

export function reprendreLaProgressionApresLaVoile(get: Get, set: Set): BuiltCascadeStep[] {
  return construireLaProgressionDuJour(get, set, false);
}

function construireLaProgressionDuJour(get: Get, set: Set, proposerLeTravail = true): BuiltCascadeStep[] {
  const steps: BuiltCascadeStep[] = [];
  // MDG 13 l.471-473 ; #444
  const echouage = perilDeLEtat(get().travelPlan!.vehicle!, ECHOUE, get().catalogue);
  if (echouage) {
    patchSea(get, set, { milesToday: 0, causeDuJour: { cause: 'echoue' } });
    const st = buildStrandedOrEntangledStep(get, 'intermediaire', 'mer-degagement', { penalite: seaStrandingPenalty(get) });
    pousseSi(steps, st);
    steps.push(...buildPostProgressionSteps(get));
    return steps;
  }
  const ouvrage = proposerLeTravail ? proposerLaVoileImprovisee(get) : undefined;
  if (ouvrage) return [ouvrage];
  entrainerDansLeDetroit(get, set);
  // 2. Vents « Affaler les voiles » (ch.13 l.288) : posé AVANT le jet (le d100 ne décide QUE d'un
  // Critique au gréement, jamais du fait que les voiles soient affalées ce jour — RAW).
  const eff = effectiveSeaM(get);
  if (eff.propulsion.avarie.bloque) {
    patchSea(get, set, { milesToday: 0, effMToday: 0, causeDuJour: { cause: 'avaries' } });
    if (eff.affaler) poserLaDeriveSousLeVent(get, set);
    return buildPostProgressionSteps(get);
  }
  if (eff.affaler) {
    patchSea(get, set, { sailsDown: true });
    const st = buildVoyageCrewStep(get, 'affaler', 'equipage-affaler', { difficulty: affalerDe(get().catalogue).difficulty }); // MDG 13 l.292
    pousseSi(steps, st);
  }
  // 3. Progression du jour : MDG 14 l.61-65 ; MDG 15 l.78. Encalminé : MDG 13 l.296-298. Voiles
  // affalées : MDG 13 l.294.
  const plan = get().travelPlan!;
  const sea = plan.sea!;
  const effAfterAffaler = effectiveSeaM(get);
  if (sea.sailsDown || effAfterAffaler.m === null) {
    const anchored = shipHasNavalTrait(hullNavalTraits(plan.vehicle!, get().catalogue), 'ancre');
    if (!sea.sailsDown) {
      // MDG 13 l.298 ; sea-weather.json `encalmine.maison`
      const cat = get().catalogue;
      patchSea(get, set, {
        milesToday: 0,
        causeDuJour: anchored ? { cause: 'encalmine', ancre: true } : { cause: 'encalmine', derive: Math.round(seaMilesPerDay(cat['sea-weather.json'].encalmine.currentM, true, 0, cat)) },
      });
    } else {
      poserLaDeriveSousLeVent(get, set);
    }
    steps.push(...buildPostProgressionSteps(get));
    return steps;
  }
  // FORCER LE RYTHME (MDG 13 l.95-107) : AVANT la Progression — « pour bénéficier du bonus de
  // Mouvement, un Test de Voile ou de Ramer doit être réussi ».
  const paceStep = buildForcePaceStep(get, set);
  if (paceStep) steps.push(paceStep);
  // L'applier `'equipage-progression'` insère le reste de la journée une fois la Progression posée.
  const choiceStep = buildProgressionChoiceStep(get);
  const progStep = choiceStep ?? buildVoyageCrewStep(get, 'progression', 'equipage-progression');
  if (progStep) steps.push(progStep);
  else {
    // Aucun membre apte (LDB 16, État Inconscient) au rôle du Test (`shipCrew`, rôles épinglés compris) :
    // Progression au plancher de Manque de bras (MDG 14 l.55).
    applySeaProgress(get, set, capToSuccesMinime(UNDERCREW_DR), 'manqueDeBras');
    steps.push(...buildPostProgressionSteps(get));
  }
  return steps;
}

/** Sens de la dérive sous le vent le long du trajet, par vent relatif (MDG 13 l.262-270, l.294). */
const DRIFT_ALONG_ROUTE: Record<WindAspect, -1 | 0 | 1> = { arriere: 1, lateral: 0, face: -1 };

/** Pose aussi la cause `affale` du jour, qui l'emporte sur `avaries` quand les deux tombent le même jour : la dérive fait
 *  les milles du jour. MDG 13 l.262-270, l.294 */
function poserLaDeriveSousLeVent(get: Get, set: Set): void {
  const plan = get().travelPlan!;
  const sea = plan.sea!;
  const hull = plan.vehicle!;
  const anchored = shipHasNavalTrait(hullNavalTraits(hull, get().catalogue), 'ancre');
  if (anchored) {
    patchSea(get, set, { milesToday: 0, causeDuJour: { cause: 'affale', ancre: true } });
    return;
  }
  const mNormal = mDeCroisiere({ vehicleId: hull.creatureId, upgrades: hull.upgrades }, plan.vehicle!.voie, get().catalogue);
  const drift = Math.round(seaMilesPerDay(mNormal, true, 0, get().catalogue) * (affalerDe(get().catalogue).driftPctOfSpeed / 100));
  const sens = DRIFT_ALONG_ROUTE[windAspect(sea.heading, meteoDuJour(sea).windFrom)];
  const credited = Math.max(-plan.kmDone, sens * drift);
  patchSea(get, set, { milesToday: credited, causeDuJour: { cause: 'affale', derive: drift, vent: sens } });
}

/** Journée de PURE ROUTINE, seule résolue d'un bloc sous ordres (`jouerLaJournee` commandée) : ni crise, ni
 *  infestation. #275 */
function seaDayAllRoutine(get: Get): boolean {
  const sea = get().travelPlan!.sea!;
  return !sea.crisis && !get().vessel?.infestation;
}

/** Les axes de la météo du jour, un dé chacun, et ceux qu'une mer chaude décale. MDG 13 l.164-182 */
const AXES_DE_LA_METEO = ['precipitations', 'temperature', 'visibilite', 'vent'] as const satisfies readonly (keyof SeaWeather)[];
const AXES_D_UNE_MER_CHAUDE: ReadonlySet<keyof SeaWeather> = new Set(['temperature', 'visibilite']);
const tableDeLAxe = (axe: keyof SeaWeather) => `${METEO_EN_MER}-${axe}`;

/** Les étapes de l'aube : un dé par axe qu'aucune météo imposée ne fixe, la mise à jour de la force du vent dès le deuxième
 *  jour, le dé de chaque météo qui peut empirer, puis la direction du vent, qui ouvre la journée.
 *  MDG 13 l.164-182, l.250-272 ; MDG 15 l.153, l.156, l.158, l.166, l.170, l.248, l.256 */
function etapesDeLaMeteo(get: Get): BuiltCascadeStep[] {
  const { travelPlan, gameTime, catalogue, worldMap } = get();
  const plan = garanti(travelPlan, METEO_EN_MER, 'traversée en cours');
  const imposees = meteosDuJourDeMer(get());
  const { seasonMod, warmSeaMod, windTickThreshold, windTicksPerDay } = meteoDeMer(catalogue);
  const saison = seasonMod.saisons[currentSeason(gameTime, catalogue)];
  const merChaude = merChaudeSurLaRoute(worldMap, plan.routeId) ? warmSeaMod : 0;
  const duBord = decalageDeMeteoDesVoyageurs(get(), 'groupe');
  const stake = stakeRef('voyage', METEO_EN_MER, undefined, catalogue);
  const commun = { worldOwner: true, icon: 'voyage/vague' } as const;
  const steps: BuiltCascadeStep[] = [];
  for (const axe of AXES_DE_LA_METEO) {
    if (imposees.some((v) => v.meteo?.[axe])) continue;
    if (axe === 'vent' && plan.sea?.weather) { steps.push(etapeDuVentVariable(windTickThreshold, windTicksPerDay)); continue; }
    pousseSi(steps, tableStep({
      ...commun, id: tableDeLAxe(axe), kind: METEO_EN_MER, label: t(`step.seaWeather.${axe}`), stake,
      table: { tableId: tableDeLAxe(axe), mod: saison + duBord + (AXES_D_UNE_MER_CHAUDE.has(axe) ? merChaude : 0), clamp: 'plage' },
    }));
  }
  imposees.forEach(({ aggravation }, rang) => aggravation && pousseSi(steps, dieStep({
    ...commun, id: `${METEO_QUI_EMPIRE}-${rang}`, kind: METEO_QUI_EMPIRE, label: t('step.seaWeatherWorsens', { seuil: aggravation.seuil }),
    spec: { ...aggravation.de.dice }, stake, meta: { rang },
  })));
  pousseSi(steps, tableStep({ ...commun, id: DIRECTION_DU_VENT, kind: DIRECTION_DU_VENT, icon: 'voyage/boussole', label: t('step.windDirection'), stake, table: { tableId: DIRECTION_DU_VENT } }));
  return steps;
}

/** La météo que les dés de l'aube `steps` et les météos imposées au navire donnent à la journée. */
function meteoTiree(get: Get, steps: readonly CascadeStep[]): { weather: SeaWeather; windFrom: WindDirection } {
  const { travelPlan, catalogue } = get();
  const { table, roseDesVents } = meteoDeMer(catalogue);
  const imposees = meteosDuJourDeMer(get());
  const de = (tableId: string) => steps.find((s) => s.table?.tableId === tableId)?.table?.result?.die;
  const rangee = (axe: keyof SeaWeather) => {
    const die = de(tableDeLAxe(axe));
    return die === undefined ? undefined : findTableEntry(table.entries, die);
  };
  const veille = travelPlan?.sea?.weather?.vent;
  const axes: Partial<SeaWeather> = {
    precipitations: rangee('precipitations')?.precipitations.id, temperature: rangee('temperature')?.temperature.id, visibilite: rangee('visibilite')?.visibilite.id,
    vent: rangee('vent')?.vent.id ?? (veille && !imposees.some((v) => v.meteo?.vent) ? forceDuJour(windForces(catalogue), veille, steps) : undefined),
  };
  imposees.forEach(({ meteo, aggravation }, rang) => {
    if (meteo) Object.assign(axes, axesImposes(meteo));
    const empire = steps.find((s) => s.kind === METEO_QUI_EMPIRE && s.meta?.rang === rang)?.de?.result?.total ?? 0;
    if (aggravation && empire >= aggravation.seuil) Object.assign(axes, axesImposes(aggravation.meteo));
  });
  const { direction } = findTableEntry(roseDesVents.entries, garanti(de(DIRECTION_DU_VENT), DIRECTION_DU_VENT, 'direction du vent tirée'));
  return {
    weather: {
      precipitations: garanti(axes.precipitations, 'precipitations', 'Précipitations du jour'), temperature: garanti(axes.temperature, 'temperature', 'Température du jour'),
      visibilite: garanti(axes.visibilite, 'visibilite', 'Visibilité du jour'), vent: garanti(axes.vent, 'vent', 'force du vent du jour'),
    },
    windFrom: direction !== 'dominant' ? direction : imposees.some((v) => v.ventInverse) ? directionOpposee(VENT_DOMINANT) : VENT_DOMINANT,
  };
}

/** La feuille qui compte le facteur `facteur` de la jauge `jauge` au navire, et sa base. */
const feuilleDuFacteur = (jauge: Jauge['id'], facteur: string): EffectOp => ({ type: 'ops', on: 'navire', ops: [{ op: 'jauge', jauge: { id: jauge }, facteur: { id: facteur } }] });
const baseDuFacteur = (get: Get, f: FacteurDeJauge): Parameters<typeof appliquerAuNavire>[3] => ({ idNeuf: get().forgerUnId, auteurId: null, label: dataLabel(f.label) });

/** Combien d'occupants du navire de campagne (`occupantsDuNavire`) remplissent `quand`, chacun jugé seul. SWC 03 l.418 ; HEPG 46 l.83 */
function occupantsQui(get: Get, quand: NonNullable<FacteurDeJauge['aBord']>['quand']): number {
  const { catalogue: cat } = get();
  const cc = conditionCtxDe(get());
  return occupantsDuNavire(get(), cat).filter((c) => {
    const sien = ccDuTesteur(cc, c, cat);
    return evalCondition(quand, { ...sien, caster: sien.target }, cat);
  }).length;
}

/** Règle les facteurs des jauges du navire sur ses occupants : compte celui qu'ils remplissent, retire celui qu'ils ne
 *  remplissent plus ; rend le premier dé qu'un compte attend, à la porte. SWC 03 l.418 ; HEPG 46 l.83 */
function reglerLesFacteursDuBord(get: Get, set: Set): BuiltCascadeStep | undefined {
  const { catalogue: cat } = get();
  for (const jauge of jaugesDuPorteur('navire', cat)) for (const f of jauge.facteurs) {
    const { vessel } = get();
    if (!f.aBord || !vessel) continue;
    const avant = etatDeLaJauge(vessel.jauges, jauge);
    const compte = dejaCompte(avant, jauge, f.id);
    if (compte === occupantsQui(get, f.aBord.quand) >= f.aBord.min) continue;
    if (compte) {
      const { etat, delta } = decompterLeFacteur(avant, jauge, f);
      set({ vessel: { ...vessel, jauges: { ...vessel.jauges, [jauge.id]: etat } } });
      const visee = navireVise(get());
      if (visee) noteSeaLine(get, set, faitDuDeplacement(visee.coque, jauge, delta, avant.score, etat.score, { facteur: { id: f.id, nom: f.label } }));
      continue;
    }
    const attendus: DemandeDe[] = [];
    appliquerAuNavire(get, set, feuilleDuFacteur(jauge.id, f.id), baseDuFacteur(get, f), { des: new Map(), ouvrir: (demande) => { attendus.push(demande); } });
    if (!attendus.length) continue;
    const [{ cle, spec }] = attendus;
    return dieStep({
      id: `${FACTEUR_DU_BORD}-${f.id}`, kind: FACTEUR_DU_BORD, worldOwner: true, icon: 'voyage/ancre', label: dataLabel(f.label), spec,
      meta: { jaugeRecalculee: jauge.id, facteurDeJauge: f.id, opsDeCle: cle },
    });
  }
  return undefined;
}

/** La zone de mer que passe une traversée de `milles` entre deux lieux, au port de chacun. SWC 02 l.37-43 */
export function zoneDuTrajet(get: Get<Jeu & Partial<CatalogueDeLaPartie>>, depart: IdDeLieu, arrivee: IdDeLieu, milles: number) {
  const { worldMap } = get();
  const port = (lieu: IdDeLieu) => (worldMap ? placeById(worldMap, lieu)?.port?.ref : undefined);
  return zoneDeLaTraversee(port(depart), port(arrivee), milles, catalogueDu(get()));
}

/** Construit le TravelPlan d'une TRAVERSÉE (voie de procédure `mer`) sur le navire de campagne — `null` si aucun
 *  navire ; une coque à 0 Blessure navigue (MDG 13 l.656, l.674). La coque de trajet repart des Blessures PERSISTÉES (#30). */
export function buildSeaPlan(
  get: Get, routeId: string, fromPlaceId: IdDeLieu, toPlaceId: IdDeLieu,
  route: Pick<MapRoute, 'km' | 'seaHeading' | 'voie'>,
  opts: { pace?: number; cadence?: VoyageCadence } = {},
): TravelPlan | null {
  const ship = voyageShip(get, route.voie?.id);
  if (!ship || refusDAppareiller(ship.vessel, chargeDuNavireDeCampagne(get(), get().catalogue), route.voie?.id, get().catalogue)) return null;
  const heading = route.seaHeading;
  if (!heading) throw new Error(`buildSeaPlan: route mer sans seaHeading — cap requis, jamais de défaut silencieux (#416, pit #408)`);
  // ORDRES permanents (couche `voyageCadence`) : `DEFAULT_VOYAGE_ORDERS` faute de cadence passée ;
  // l'écran de départ passe COMMANDÉE (son défaut d'affichage) hors traversée rapide.
  const orders: VoyageOrders = { cadence: opts.cadence ?? DEFAULT_VOYAGE_ORDERS.cadence };
  const zone = zoneDuTrajet(get, fromPlaceId, toPlaceId, route.km);
  return {
    routeId, fromPlaceId, toPlaceId, mode: 'mer', hoursPerDay: 24, km: route.km, kmDone: 0, interrupted: false,
    orders,
    vehicle: ship.hull,
    sea: {
      heading,
      debutDuJour: get().gameTime, daysAtSea: 0, lines: [], milesToday: 0, hullAtDayStart: ship.hull.wounds.current,
      ...(opts.pace ? { forcePace: opts.pace } : {}), // Forcer le rythme (MDG 13 l.95-107)
      ...(zone ? { zone } : {}),
    },
  };
}

// ── LONGS VOYAGES TRÈS RAPIDES (MDG 15 l.21-37) ──────────────────────────────────────────────────

/** Milles d'un jour de CROISIÈRE au M `m` (hors vent, événement et Test de Progression).
 *  MDG 15 l.57-70, l.76. Source unique de la carte du monde et du noyau (#3059). */
export function millesDeCroisiere(m: number, cat: Catalogue = catalogueDuProcessus()): number {
  return seaMilesPerDay(m, regle('mer-voguer-de-nuit', cat), 0, cat);
}

const JOURS_DE_MER_INESTIMABLES = -1;

/** Jours de mer pour couvrir `milles` au M de croisière `m`, sous les milles par jour du `courant` ;
 *  `JOURS_DE_MER_INESTIMABLES` : le navire n'avance pas. MDG 13 l.507 ; MDG 15 l.25. */
export function joursDeMer(milles: number, m: number, cat: Catalogue = catalogueDuProcessus(), courant = 0): number {
  if (milles <= 0) return 0;
  const parJour = m <= 0 ? 0 : millesDeCroisiere(m, cat) + courant;
  return parJour <= 0 ? JOURS_DE_MER_INESTIMABLES : Math.ceil(milles / parJour);
}

/** Durée d'une traversée de `km` milles au M de croisière `m`, un jour au moins, sinon comme `joursDeMer`. MDG 15 l.25. */
export function dureeDeTraversee(km: number, m: number, cat: Catalogue = catalogueDuProcessus(), courant = 0): number {
  const jours = joursDeMer(km, m, cat, courant);
  return jours === JOURS_DE_MER_INESTIMABLES ? jours : Math.max(1, jours);
}

/** Le Moral d'un Test d'équipage RÉSOLU : un type de Test dont le total négatif coûte du Moral (`moraleOnNegativeDR`,
 *  la Rude épreuve) le retire au navire de campagne, où que le Test se joue (traversée rapide, nœud de Flow).
 *  MDG 14 l.110 */
function moralDuTestDEquipage(get: Get, set: Set, step: CascadeStep): void {
  const ship = get().travelPlan?.vehicle;
  const type = typeof step.meta?.crewTestType === 'string' ? entreeDe('crewTestTypes', step.meta.crewTestType, get().catalogue) : undefined;
  if (!ship || !step.result || !type?.moraleOnNegativeDR) return;
  const j = varierLaJaugeDuNavire(get, set, ship, jaugeDuMoral(get().catalogue), rudeEpreuveMoraleDelta(step.result.sl));
  if (j.length) noteSeaLine(get, set, j);
}

/** Le Test d'équipage de la traversée rapide : la Rude épreuve (MDG 15 l.27). */
const TEST_DU_VOYAGE_RAPIDE = 'rude-epreuve';

/** Appareille en TRAVERSÉE RAPIDE (l.21-37) : construit un plan `sea.fast` (jamais la boucle jour par
 *  jour), estime la durée (distance / vitesse moyenne, l.25) puis ouvre l'UNIQUE Test d'équipage de
 *  Rude épreuve (modale existante). Sans équipage apte : palier au DR 0, résolution immédiate. `false`
 *  = aucun navire en état, ou un Détroit qu'il ne remonte pas (`JOURS_DE_MER_INESTIMABLES`) : l'appelant le joue au jour le jour. */
export function startFastVoyage(
  get: Get, set: Set, routeId: string, fromPlaceId: IdDeLieu, toPlaceId: IdDeLieu,
  route: Pick<MapRoute, 'km' | 'seaHeading' | 'voie'>, opts: { pace?: number; cadence?: VoyageCadence } = {},
): boolean {
  const plan = buildSeaPlan(get, routeId, fromPlaceId, toPlaceId, route, opts);
  if (!plan) return false;
  const cat = get().catalogue;
  const days = dureeDeTraversee(plan.km, mDeCroisiere(navireDeLaCoque(plan.vehicle!), plan.vehicle!.voie, cat), cat, millesDuCourant(get, plan));
  if (days === JOURS_DE_MER_INESTIMABLES) return false;
  const weeks = semainesCompletes(days, get().catalogue); // « par semaine passée en mer » (l.28)
  set({ travelPlan: { ...plan, sea: { ...plan.sea!, fast: { days, weeks } } }, worldMapOpen: false, travelRecap: null, ...quitterLeLieu(get()) });
  log(get, set, [entreeDeJalon({
    flux: 'voyage', moment: 'depart', vers: designeLeLieu(get().worldMap, toPlaceId), distance: distanceDeRoute(plan.km, plan.mode === 'mer'),
    moyen: { navire: { id: plan.vehicle!.id, nom: nomDe(plan.vehicle!) }, eaux: 'mer', jours: days },
  })]);
  const faveur = reglerLesFacteursDuBord(get, set);
  const st = buildVoyageCrewStep(get, TEST_DU_VOYAGE_RAPIDE, 'equipage-voyage-rapide');
  // Sans équipage apte au Test, le palier se tire sans DR.
  startCascade(get, set, { title: t('sv.fastTitle'), icon: 'voyage/vague', purpose: 'test', steps: [...(faveur ? [faveur] : []), st ?? calculDeLHumeur(get, PALIER_RAPIDE)] });
  return true;
}

/** Le tirage du palier de la traversée rapide, aux DR `crewDR` de la Rude épreuve. MDG 15 l.28-37 */
function etapeDuPalierRapide(get: Get, crewDR: number): BuiltCascadeStep {
  const { vessel, catalogue, travelPlan } = get();
  const { weeks } = garanti(travelPlan?.sea?.fast, PALIER_RAPIDE, 'traversée rapide');
  return garanti(tableStep({
    id: PALIER_RAPIDE, kind: PALIER_RAPIDE, worldOwner: true, icon: 'voyage/vague', label: t('step.seaFastPalier'),
    table: { tableId: PALIER_RAPIDE, mod: modDuVoyageRapide(crewDR, scoreDHumeur(vessel?.jauges, catalogue), weeks) },
    stake: stakeRef('voyage', 'equipage-voyage-rapide', undefined, catalogue),
  }), PALIER_RAPIDE, 'tirage du voyage rapide');
}

/** Achève une traversée rapide (RÉ-ENTRANT) : une embuscade ANCRÉE (#212) non déclenchée INTERROMPT
 *  d'abord (le reste s'achève en rapide APRÈS le combat, la cascade du tirage s'étant SUSPENDUE
 *  — resumée au teardown de combat, `resumeSuspendedCascade`) ; sinon
 *  raconte puis applique le palier, consomme l'eau des tonneaux (comme le détaillé) et ouvre le
 *  temps de traversée qui s'achève à l'accostage. */
function finalizeFastVoyage(get: Get, set: Set): void {
  const plan = get().travelPlan;
  const fast = plan?.sea?.fast;
  if (!plan?.sea || !fast?.pendingFinalize) return;
  // Embuscade ANCRÉE non déclenchée : le rythme forcé du voyage rapide court-circuite la vigie —
  // l'abordage surgit à son ancrage et SURPREND le navire (pas de Test de Perception jour par jour).
  const route = (get().worldMap as WorldMap | undefined)?.routes.find((r) => r.id === plan.routeId);
  if (!plan.sea.ambushFired && route?.ambush?.scene.id && route.ambush.encounter) {
    tell(get, set, [entreeDeJalon({ flux: 'voyage', moment: 'interruption', vers: designeLeLieu(get().worldMap, plan.toPlaceId), rapide: true })]);
    openAuthoredSeaAmbush(get, set, route, false); // reprise post-combat → ce finalize s'exécute à nouveau (ambushFired le saute)
    return;
  }
  patchSea(get, set, { fast: { ...fast, pendingFinalize: false } });
  const palier = entreeDe('seaFastVoyage', fast.palierId, get().catalogue);
  if (palier) tell(get, set, [entreeDeDonnee({ category: 'seaFastVoyage', id: palier.id }, { nature: 'prose' })]);
  cloturer(get, set, palier?.consequence ? runFlow(get, set, palier.consequence, palier.label) : undefined, [{ verbe: 'acheverLeVoyageRapide' }]);
}

/** Le palier de la traversée rapide appliqué : l'eau des tonneaux, puis le temps de mer jusqu'à l'accostage. MDG 15 l.21-37 */
function acheverLeVoyageRapide(get: Get, set: Set): void {
  const plan = garanti(get().travelPlan, 'acheverLeVoyageRapide', 'traversée rapide');
  const fast = garanti(plan.sea?.fast, plan.routeId, 'traversée rapide');
  // Eau douce des tonneaux (MDG 14 l.242) : POPULATION EMBARQUÉE (héros + effectif PNJ, `shipboardSouls`)
  // × régime médian × jours — MÊME couture que le détaillé (`continueSeaDayAfterCascade`), le voyage
  // rapide ne tirant pas la Température jour par jour.
  const vessel = get().vessel;
  const patch: Partial<CampaignVessel> = { lastVoyageMilles: plan.km };
  if (vessel?.waterLitres != null) {
    const souls = shipboardSouls(get()).total;
    Object.assign(patch, boireLEauDuBord({ ...vessel, waterLitres: vessel.waterLitres }, souls * dailyWaterLitres('mediane', get().catalogue) * fast.days));
  }
  if (vessel) set({ vessel: { ...vessel, ...patch } });
  const minutes = fast.days * MINUTES_PER_DAY;
  patchSea(get, set, { tempsEnMer: { fin: get().gameTime + minutes } });
  continuerLeTempsEnMer(get, set);
}

function accosterApresLeVoyageRapide(get: Get, set: Set, plan: TravelPlan, jours: number): void {
  const to = get().worldMap ? placeById(get().worldMap!, plan.toPlaceId) : undefined;
  accosterAuPort(get, set, plan, to, [], entreeDeJalon({ flux: 'voyage', moment: 'arrivee', lieu: designeLeLieu(get().worldMap, plan.toPlaceId), eaux: 'mer', jours }));
}

/** L'accostage de la traversée `plan` à `to` : le récit du segment (`finishRecap`) porte ses journées `jours`, comme
 *  une arrivée à terre ou au fleuve, puis le port s'ouvre (`openPortAt`). */
function accosterAuPort(get: Get, set: Set, plan: TravelPlan, to: MapPlace | undefined, jours: TravelRecapDay[], ligne: EntreeDuJournal): void {
  set({ travelPlan: null, ...avecLaRouteFinie(get(), get().compagnieDuGroupe, plan.routeId, get().gameTime) });
  log(get, set, [ligne]);
  finishRecap(get, set, segmentDuVoyage(plan, jours), 'arrived');
  if (to) openPortAt(get, set, to);
}

/** LDB 20 l.12-13, l.206 ; MDG 14 l.208 */
function contagionPossibleABord(porteurs: GroupeExpose, catalogue: Catalogue): boolean {
  return regle('maladie-mode', catalogue) !== 'off' && porteurs.some((source) =>
    source.porteur.diseases?.some((maladie) => cadenceDeContagion(maladie, catalogue) !== undefined));
}

/** Minutes jusqu'au jour où le premier porteur à bord atteint un multiple de `JOURS_DU_MOIS` jours sans vivre
 *  frais (`buildScurvySteps`). MDG 14 l.230 */
function avantLeProchainMoisSansFrais(porteurs: ReturnType<typeof porteursABord>, debut: number): number {
  const jours = Math.min(...porteurs.map(({ porteur }) => JOURS_DU_MOIS - ((porteur.regimeDeBord?.joursSansVivreFrais ?? 0) % JOURS_DU_MOIS)));
  return (minutesUntilNext(debut, 0) || MINUTES_PER_DAY) + (jours - 1) * MINUTES_PER_DAY;
}

function prochaineEcheance(s: Jeu, maximum: number): number {
  return s.scheduledEffects.filter((effet) => bandeDeLaMinuterie(s, effet)).reduce((borne, effet) => Math.min(borne, Math.max(0, effet.executeAt - s.gameTime)), maximum + 1);
}

/** LDB 20 l.12-13 ; EDOC 08 l.122 */
function bornerParLeCycleDeLEquipage(porteurs: ReturnType<typeof porteursABord>, debut: number, maximum: number, catalogue: Catalogue): number {
  const equipage = porteurs.find(({ id }) => id === WORLD_STEP_OWNER)?.porteur;
  for (const maladie of equipage?.diseases ?? []) {
    if (!diseaseHasCapability(maladie, 'contagious', catalogue)) continue;
    const def = diseaseDefs(catalogue)[maladie.id];
    if (maladie.minutesLeft > 0 && (!maladieDeclaree(maladie) || !def?.dureeAuFrais)) {
      const reste = debut + maladie.minutesLeft === debut ? 1 : maladie.minutesLeft;
      maximum = Math.min(maximum, reste);
    }
    if (maladieDeclaree(maladie) && def?.mutation) {
      maximum = Math.min(maximum, minutesUntilNext(debut, 0) || MINUTES_PER_DAY);
    }
  }
  return maximum;
}

function jouerLesBandesDeSanteEnMer(
  get: Get,
  set: Set,
  steps: BuiltCascadeStep[],
  purpose: 'seaExposure' | 'seaHealth',
  title: string,
): CascadeStep[] | undefined {
  const sequence = { title, purpose };
  return traverseeCommandee(get())
    ? runCascadeImmediate(get, set, steps, sequence)
    : openSequence(get, set, { ...sequence, icon: purpose === 'seaExposure' ? 'repos/froid' : 'medical/infection', steps });
}

function suspendreLePasEnMer(get: Get, set: Set, borneDuPas: number, minutes: number, reste: 'horloge' | 'entretien'): void {
  const temps = get().travelPlan?.sea?.tempsEnMer;
  if (!temps) return;
  patchSea(get, set, { tempsEnMer: { fin: temps.fin, repriseApresEffet: borneDuPas } });
  confierLaSuite(set, [{ verbe: 'reprendreLeTempsEnMer', borneDuPas, minutes, reste }]);
}

/** La journée de mer en cours accoste-t-elle (ses milles achèvent la traversée) ? */
function accosteAujourdhui(plan: TravelPlan, sea: SeaVoyageState): boolean {
  return plan.km - Math.min(plan.km, plan.kmDone + sea.milesToday) < 1e-9;
}

/** Un pas d'horloge en mer jusqu'à `borneDuPas`, de ses Rounds (LDB 16 l.76, l.105 ; #4855) à son entretien, ou du `reste`
 *  d'un pas suspendu ; rend `false` si le temps en mer ne continue pas d'ici. */
function jouerLePasEnMer(get: Get, set: Set, borneDuPas: number, minutes: number, reste?: 'horloge' | 'entretien'): boolean {
  if (!reste && jouerLEntretienDesRoundsEcoules(get, set, minutes, borneDuPas) === MAIN_RENDUE) {
    suspendreLePasEnMer(get, set, borneDuPas, minutes, 'horloge');
    return false;
  }
  if (reste !== 'entretien') {
    const avant = comptePorteursDeSuite(get());
    if (minutes > 0) get().avancerLHorloge(minutes);
    else fireScheduledEffects(get, set);
    if (comptePorteursDeSuite(get()) > avant) {
      suspendreLePasEnMer(get, set, borneDuPas, minutes, 'entretien');
      return false;
    }
  }
  return terminerLePasEnMer(get, set, borneDuPas, minutes);
}

/** Fin d'un pas d'horloge en mer : en rapide le jour et le scorbut au jour franchi. En détaillé, l’entretien
 *  à bord se joue à minuit sous la récupération en fin de jour, à l’arrivée sinon, avec le scorbut de qui ce repas mène à un multiple de `JOURS_DU_MOIS`. MDG 14 l.230 ; #4453 */
function terminerLePasEnMer(get: Get, set: Set, borneDuPas: number, minutes: number): boolean {
  const jourFranchi = dayIndex(borneDuPas) > dayIndex(borneDuPas - minutes);
  const plan = get().travelPlan;
  const sea = plan?.sea;
  const finDuJour = momentDeLaRecuperation(get().catalogue) === 'finDuJour';
  if (sea?.fast && minutes > 0) {
    const entretien = preparerLEntretienQuotidien(get, set, minutes);
    const steps = [...entretien.steps, ...(jourFranchi ? buildScurvySteps(get, set) : [])];
    if (steps.length
      && !jouerLesBandesDeSanteEnMer(get, set, steps, 'seaHealth', t('sv.fastTitle'))) return false;
  } else if (plan && sea?.tempsEnMer && (finDuJour
    ? jourFranchi
    : borneDuPas >= sea.tempsEnMer.fin && accosteAujourdhui(plan, sea))) {
    const avant = joursSansFraisABord(get, set);
    const entretien = preparerLEntretienQuotidien(get, set, minutes);
    noteSeaLine(get, set, entretien.log);
    const steps = [...entretien.steps, ...buildScurvySteps(get, set, avant)];
    if (steps.length
      && !jouerLesBandesDeSanteEnMer(get, set, steps, 'seaHealth', 'Entretien quotidien')) return false;
  }
  return !checkPartyWiped(get, set);
}

/** LDB 20 l.12-13, l.206 ; MDG 14 l.208, l.230 ; MDG 15 l.25 */
export function continuerLeTempsEnMer(get: Get, set: Set, doneSteps?: CascadeStep[]): void {
  if (doneSteps && !get().travelPlan?.sea?.fast) noteSeaLine(get, set, lignesResolues(doneSteps));
  for (;;) {
    const plan = get().travelPlan;
    const sea = plan?.sea;
    const temps = sea?.tempsEnMer;
    if (!plan || !sea || !temps || temps.repriseApresEffet !== undefined || (sea.fast && plan.interrupted) || get().battle) return;
    const debut = get().gameTime;
    if (debut >= temps.fin) {
      patchSea(get, set, { tempsEnMer: undefined });
      if (sea.fast) accosterApresLeVoyageRapide(get, set, plan, sea.fast.days);
      else jouerLaTemperatureDuJour(get, set);
      return;
    }

    let fin = temps.finDuPas;
    if (fin === undefined) {
      const { catalogue, vessel } = get();
      const porteurs = porteursABord(get, set);
      const exposes = groupeAuMemeLieu(get, set);
      const restantes = temps.fin - debut;
      // CRB 038 l.13+31. La récupération se joue à minuit, même sans maladies ni vivres suivis.
      const bornerAuJour = momentDeLaRecuperation(catalogue) === 'finDuJour' || (sea.fast && (contagionPossibleABord(exposes, catalogue) || vessel?.provisions != null));
      const avantEntretien = bornerAuJour ? minutesUntilNext(debut, 0) || MINUTES_PER_DAY : restantes;
      const avantEcheance = prochaineEcheance(get(), restantes);
      const avantScorbut = sea.fast ? avantLeProchainMoisSansFrais(porteurs, debut) : restantes;
      const maximum = bornerParLeCycleDeLEquipage(porteurs, debut, Math.min(restantes, avantEntretien, avantEcheance, avantScorbut), catalogue);
      const pas = calculerLePasDExposition(get, set, maximum, [exposes]);
      fin = debut + pas.minutes;
      const steps = etapesDeContagion(get, set, pas.tests);
      if (steps.length) {
        patchSea(get, set, { tempsEnMer: { ...temps, finDuPas: fin } });
        const resolues = jouerLesBandesDeSanteEnMer(get, set, steps, 'seaHealth', t('step.contagion'));
        if (!resolues) return;
        if (!sea.fast) noteSeaLine(get, set, lignesResolues(resolues));
      }
    }

    if (get().travelPlan?.sea?.tempsEnMer?.finDuPas !== undefined) {
      patchSea(get, set, { tempsEnMer: { fin: temps.fin } });
    }
    const minutes = fin - debut;
    if (sea.fast) log(get, set, consumeCrewProvisions(get, set, dayIndex(fin) - dayIndex(debut)));
    if (!jouerLePasEnMer(get, set, fin, minutes)) return;
  }
}

function reprendreLeTempsEnMerApresEffet(get: Get, set: Set, borneDuPas: number, minutes: number, reste: 'horloge' | 'entretien'): void {
  const temps = get().travelPlan?.sea?.tempsEnMer;
  if (temps?.repriseApresEffet !== borneDuPas) return;
  patchSea(get, set, { tempsEnMer: { fin: temps.fin } });
  if (jouerLePasEnMer(get, set, borneDuPas, minutes, reste)) continuerLeTempsEnMer(get, set);
}

// ── Boucle jour par jour (#275 Ronde 2 cran 3 — pipeline cascade) ───────────────────────────────

/** Décompte d'un jour du délai d'événement de bord, quand il est tiré, AVANT la construction du jour, qui le lit
 *  décompté (`buildSeaBoardEventStep`). MDG 15 l.89 */
function decompterLEvenementDeBord(get: Get, set: Set): void {
  const { vessel } = get();
  if (vessel?.daysToEvent !== undefined) set({ vessel: { ...vessel, daysToEvent: vessel.daysToEvent - 1 } });
}

/** Le tirage de l'événement de bord : l'Humeur de Manann décale son dé. MDG 15 l.85, l.89 */
function tirageDeLEvenementDeBord(get: Get): BuiltCascadeStep {
  const { vessel, catalogue } = get();
  const humeur = scoreDHumeur(vessel?.jauges, catalogue);
  return garanti(tableStep({
    ...ETAPE_D_EVENEMENT_DE_BORD(),
    table: { tableId: SEA_BOARD_EVENT_TABLE, ...(humeur ? { mod: humeur } : {}) },
    stake: stakeRef('voyage', SEA_BOARD_EVENT_KIND, undefined, catalogue),
  }), SEA_BOARD_EVENT_KIND, 'tirage de l’événement de bord');
}

/** L'ÉVÉNEMENT DE BORD du jour : son tirage quand le délai est écoulé, le dé du délai suivant quand aucun n'est tiré.
 *  Événement NOMMÉ d'avance (`forcedEventId`) : la même étape, en AFFICHAGE, quel que soit le délai. `undefined` les
 *  autres jours. MDG 15 l.89 */
function buildSeaBoardEventStep(get: Get): BuiltCascadeStep | undefined {
  const { travelPlan, vessel } = get();
  if (!travelPlan?.sea) return undefined;
  if (travelPlan.sea.forcedEventId) return displayStep(ETAPE_D_EVENEMENT_DE_BORD());
  if (vessel?.daysToEvent === undefined) {
    return dieStep({
      id: PROCHAIN_EVENEMENT, kind: PROCHAIN_EVENEMENT, worldOwner: true, icon: 'voyage/vague', label: t('step.seaNextEvent'),
      spec: { ...JOURS_ENTRE_EVENEMENTS_DE_BORD }, unite: 'jour(s)',
    });
  }
  return vessel.daysToEvent > 0 ? undefined : calculDeLHumeur(get, SEA_BOARD_EVENT_KIND);
}

/** Le tirage `tirage`, ou d'abord l'offre faite au premier héros hors de `sollicites` qui sait un Miracle du calcul de l'Humeur
 *  (Condition `calculDHumeur`) et que rien n'empêche. MDG 10 l.284 */
function calculDeLHumeur(get: Get, tirage: keyof typeof TIRAGES_SOUS_HUMEUR, meta: CascadeStepMeta = {}, sollicites: string[] = []): BuiltCascadeStep {
  const s = get();
  const { catalogue, party, vessel } = s;
  const coque = vessel && navireVise(s)?.coque;
  for (const hero of coque ? party : []) {
    if (sollicites.includes(hero.id) || !peutTenter(hero, {}, catalogue)) continue;
    const miracles = sortsDisponibles(hero, catalogue).flatMap((id) => {
      const spell = entreeDe('spells', id, catalogue);
      let duCalcul = false;
      if (spell?.conditionDeLancement) walkConditionLeaves(spell.conditionDeLancement, (c) => { duCalcul ||= c.kind === 'calculDHumeur'; });
      if (!spell || !duCalcul) return [];
      const refus = refusDuLancer({ ...s, vessel: { ...vessel!, humeurACalculer: true } }, hero, coque!, spell);
      return [{ key: spell.id, label: dataLabel(spell.label), ...(refus ? { refus } : {}) }];
    });
    if (miracles.every((m) => m.refus)) continue;
    return garanti(choiceStep({
      id: `${CALCUL_DE_L_HUMEUR}-${hero.id}`, kind: CALCUL_DE_L_HUMEUR, icon: 'voyage/vague', actorId: hero.id, label: t('step.seaHumeur'),
      options: [...miracles, { key: RENONCER, label: t('opt.renoncer') }], defaultChoice: RENONCER,
      meta: { ...meta, tirage, sollicites: [...sollicites, hero.id] },
    }), CALCUL_DE_L_HUMEUR, 'offre d’un Miracle avant le calcul de l’Humeur');
  }
  return TIRAGES_SOUS_HUMEUR[tirage](get, meta);
}

const METEO_EN_MER = 'mer-meteo';
const METEO_QUI_EMPIRE = 'mer-meteo-imposee';
const DIRECTION_DU_VENT = 'mer-vent-direction';
const PROCHAIN_EVENEMENT = 'mer-evenement-prochain';
const CALCUL_DE_L_HUMEUR = 'mer-calcul-de-l-humeur';
const RENONCER = 'renoncer';
const FACTEUR_DU_BORD = 'mer-facteur-du-bord';
const PALIER_RAPIDE = 'mer-voyage-rapide';
const EVENEMENT_DE_PORT = 'mer-evenement-de-port';
const DUREE_AVANT_L_EVENEMENT_DE_PORT = 'mer-evenement-de-port-duree';
const CHANGEMENT_DE_CAP = 'mer-derive';
const DIRECTION_DE_LA_DERIVE = 'mer-derive-direction';
const CHANCE_D_EMPETREMENT = 'mer-peril-empetrer';
const CHANCE_D_ECHOUAGE = 'mer-peril-echouage';
const BLESSURES_DE_L_ENTRETIEN = 'equipage-entretien-blessures';
const SEA_BOARD_EVENT_KIND = 'mer-evenement-de-bord';
const ETAPE_D_EVENEMENT_DE_BORD = () => ({ id: SEA_BOARD_EVENT_KIND, kind: SEA_BOARD_EVENT_KIND, worldOwner: true, icon: 'voyage/vague', label: t('step.seaBoardEvent') } as const);
export const SEA_BOARD_EVENT_TABLE = 'evenements-de-bord';

/** Les tirages que décale l'Humeur de Manann, lue à leur ouverture. MDG 15 l.28, l.89, l.129 */
const TIRAGES_SOUS_HUMEUR = {
  [SEA_BOARD_EVENT_KIND]: tirageDeLEvenementDeBord,
  [PALIER_RAPIDE]: (get, meta) => etapeDuPalierRapide(get, Number(meta.crewDR ?? 0)),
  [EVENEMENT_DE_PORT]: (get, meta) => tirageDeLEvenementDePort(get, meta.relache === true),
} satisfies Record<string, (get: Get, meta: CascadeStepMeta) => BuiltCascadeStep>;

/** Les tables du voyage en mer. MDG 13 l.324-331 ; MDG 15 l.30-37, l.89, l.129, l.132-262 */
const tablesDuVoyageEnMer = memoParIdentite((cat: Catalogue) => {
  const tables = new Map<string, TableStepDef>();
  if (cat['sea-events.json']) {
    const bord = evenementsDeBord(cat);
    tables.set(SEA_BOARD_EVENT_TABLE, {
      label: t('step.seaBoardEvent'),
      die: deDesEvenementsDeBord(cat),
      rows: bord.map(({ id, min, max }) => ({ id, min, max })),
      lines: (die) => [t('sv.boardEventLine', { label: findTableEntry(bord, die).label })],
    });
    const port = evenementsDePort(cat);
    tables.set(EVENEMENT_DE_PORT, {
      label: t('step.seaPortEvent'),
      die: deDesEvenementsDePort(cat),
      rows: port.map(({ id, min, max }) => ({ id, min, max })),
      lines: (die) => [dataLabel(findTableEntry(port, die).label)],
    });
    const rapide = paliersDeVoyageRapide(cat);
    tables.set(PALIER_RAPIDE, {
      label: t('step.seaFastPalier'),
      die: deDuVoyageRapide(cat),
      rows: rapide.map(({ id, min, max }) => ({ id, min, max })),
      lines: (die) => [dataLabel(findTableEntry(rapide, die).label)],
    });
  }
  if (cat['sea-weather.json']) {
    const { table, roseDesVents } = meteoDeMer(cat);
    for (const axe of AXES_DE_LA_METEO) {
      tables.set(tableDeLAxe(axe), {
        label: t(`step.seaWeather.${axe}`),
        die: deDeLaTableTiree(table),
        rows: table.entries.map(({ min, max }) => ({ id: String(min), min, max })),
        lines: (die) => [dataLabel(seaWeatherLabel({ [axe]: findTableEntry(table.entries, die)[axe].id }, cat))],
      });
    }
    tables.set(DIRECTION_DU_VENT, {
      label: t('step.windDirection'),
      die: deDeLaTableTiree(roseDesVents),
      rows: roseDesVents.entries.map(({ min, max }) => ({ id: String(min), min, max })),
      lines: (die) => [t(`sv.vent.${findTableEntry(roseDesVents.entries, die).direction}`)],
    });
  }
  if (cat['sea-navigation.json']) {
    const cap = rangeesDuChangementDeCap(cat);
    tables.set(CHANGEMENT_DE_CAP, {
      label: t('step.seaCourseChange'),
      die: deDuChangementDeCap(cat),
      rows: cap.map(({ min, max }) => ({ id: String(min), min, max })),
      lines: (die) => [dataLabel(findTableEntry(cap, die).desc)],
    });
  }
  return tables;
});

/** Séquence maritime parquée derrière une interruption, reprise par la pile des cascades. */
const sequenceDeMerParquee = (s: Jeu): boolean => s.suspendedCascades
  .some(({ purpose }) => purpose === 'travelDay' || purpose === 'seaHealth');

/**
 * Boucle maritime — appelée par `runTravelDays`/`reprendreLeVoyage` (plan `sea`) et la reprise de nuit.
 * UN JOUR = la météo de l'aube (`etapesDeLaMeteo`) → décompte du compteur d'événement de bord (`decompterLEvenementDeBord`) → la CASCADE du jour (`buildSeaDayCascade`, purpose
 * `travelDay` : périls d'auteur, événement de bord, Progression…) → `continueSeaDayAfterCascade` à sa clôture (dénouement
 * du jour + halte/arrivée). La cascade EST le point de reprise (`pendingCascade`/`suspendedCascades`,
 * noyau/cascade.ts).
 */
export function runSeaDay(get: Get, set: Set): void {
  const plan = get().travelPlan;
  // Une cascade est déjà active, ou une journée est en vol (parquée en pile derrière un combat ou une
  // séquence qu'un de ses appliers a ouverte) : l'arbitre la montre, sa clôture la reprend, rien à faire —
  // `reprendreLeVoyage` (couture d'événement) ne ré-entre dans AUCUNE FSM (#275 Ronde 2 cran 3, Décision c ; #4006).
  if (!plan?.sea || plan.interrupted || get().pendingCascade || sequenceDeMerParquee(get())) return;
  const sea = plan.sea;
  if (sea.tempsEnMer) { continuerLeTempsEnMer(get, set); return; }
  // VOYAGE RAPIDE (MDG 15 l.21-37) : ce plan ne déroule JAMAIS la journée par étape — le palier
  // calculé s'applique en un bloc (`finalizeFastVoyage`, ré-entrant après un abordage ancré).
  if (sea.fast) {
    if (sea.fast.pendingFinalize) finalizeFastVoyage(get, set);
    return;
  }
  jouerLesEtapesDuJour(get, set, !sea.weather || sea.meteoDue ? etapesDeLaMeteo(get) : ouvrirLaJournee(get, set));
}

/** La journée s'ouvre sous sa météo : rend les étapes de son bord. MDG 13 l.164 */
function ouvrirLaJournee(get: Get, set: Set): BuiltCascadeStep[] {
  const sea = garanti(get().travelPlan?.sea, METEO_EN_MER, 'traversée en cours');
  const { weather, windFrom } = meteoDuJour(sea);
  log(get, set, [entreeDeDonnee({ category: 'seaWeather', id: 'seaWeather' }, { nature: 'meteoEnMer', meteo: weather, ventDe: windFrom, cap: sea.heading })]);
  patchSea(get, set, { debutDuJour: get().gameTime });
  decompterLEvenementDeBord(get, set);
  return etapesDuBord(get, set);
}

/** Les étapes du bord : le dé d'un facteur que ses occupants remplissent, sinon la journée. SWC 03 l.418 ; HEPG 46 l.83 */
function etapesDuBord(get: Get, set: Set): BuiltCascadeStep[] {
  const faveur = reglerLesFacteursDuBord(get, set);
  return faveur ? [faveur] : buildSeaDayCascade(get, set);
}

/** Joue les étapes du jour, à partir de sa météo quand elle reste à tirer. Un jour sans étape se clôt sur place ; sinon le
 *  pilote du jour les joue. */
function jouerLesEtapesDuJour(get: Get, set: Set, steps: BuiltCascadeStep[]): void {
  // Journée sans jet : finalisée comme la cascade le ferait à sa clôture, défaite hors combat comprise.
  if (!steps.length) { if (!checkPartyWiped(get, set)) continueSeaDayAfterCascade(get, set); return; }
  // Traversée sous ordres (`voyageCadence.traverseeCommandee`) d'une journée de PURE routine (#275 Ronde 2
  // cran 3) : aucun arrêt. Un combat ouvert EN PLEIN VOL (embuscade ancrée) parque la journée derrière lui :
  // sa reprise et son dénouement (`dispatchCascadeDone`) jouent la clôture. `rowSurface: 'pv'` : les rangées
  // des bandes du jour se montrent au PROCÈS-VERBAL (`TravelPlan.procesVerbal`, écrit au commit de chaque
  // bande) — le journal ne redit pas leurs dés (#1291). Les monos du tableau y gardent leur ligne.
  const commandee = traverseeCommandee(get()) && seaDayAllRoutine(get);
  jouerLaJournee(get, set, steps, { title: t('sv.dayTitle'), purpose: 'travelDay', ...(commandee ? { rowSurface: 'pv' as const } : {}) }, commandee);
}

// ── Seam de jet (#275 Ronde 1) — appliers des sites de jet ouverts par `openRoll` ────────────────

/** Persiste dans `sea.manieursToday` qui a testé la Compétence d'une propulsion à l'étape jouée : ses participants (`participantsDuJet`).
 *  MDG 13 l.22-24, l.111 */
function noteManieurs(get: Get, set: Set, step: CascadeStep): void {
  if (!step.actorId || !step.teste?.skill || !estCompetenceDePropulsion(step.teste.skill, get().catalogue)) return;
  const ids = participantsDuJet(step);
  patchSea(get, set, { manieursToday: [...new Set([...(get().travelPlan?.sea?.manieursToday ?? []), ...ids])] });
}

/** Applique les MILLES du jour depuis le total du Test de Progression (±10 %/DR, ch.15 l.78), et sa cause. */
function applySeaProgress(get: Get, set: Set, progressionDR: number, cause: 'test' | 'manqueDeBras' = 'test'): void {
  const plan = get().travelPlan!;
  const eff = effectiveSeaM(get);
  if (eff.m == null || plan.sea!.sailsDown) { patchSea(get, set, { milesToday: 0 }); return; }
  const cat = get().catalogue;
  const miles = Math.round(seaMilesPerDay(eff.m, regle('mer-voguer-de-nuit', cat), progressionDR, cat));
  // `effMToday` PERSISTE le M effectif qui a servi à CETTE Progression, pour que le Test de survitesse (#443)
  // le lise sans le recalculer après coup.
  patchSea(get, set, { milesToday: miles, effMToday: eff.m, modeToday: eff.propulsion.propulsion.id, causeDuJour: { cause } });
}

/** Tonneau d'eau contaminé (MDG 14 l.209) — DEUX volets INDÉPENDANTS, chacun UNE bande dont les porteurs à bord
 *  (`porteursABord` : PJ et équipage collectif) sont les RANGÉES : (a) EXPOSITION de qui boit AUJOURD'HUI au tonneau
 *  contaminé la veille (`sea.waterContaminated`) ; (b) sinon, Test de Résistance de chaque porteur d'une maladie
 *  DÉCLARÉE qui `contaminatesWaterBarrel` (`maladies.json`). Ne lit QUE `vessel.waterLitres`. MDG 14 l.209 */
function buildBarrelSteps(get: Get, set: Set, sea: SeaVoyageState, vessel: CampaignVessel | null): BuiltCascadeStep[] {
  if (vessel?.waterLitres == null) return [];
  const { catalogue } = get();
  const maladies = diseaseDefs(catalogue);
  const aBord = porteursABord(get, set);
  if (sea.waterContaminated) {
    const diseaseId = sea.waterContaminated.diseaseId;
    const disease = refLabelDuCatalogue('maladies', { id: diseaseId }, undefined, catalogue);
    const bande = buildBand(get, {
      id: 'mer-tonneau-expose', kind: 'mer-tonneau-expose', label: t('sv.waterBarrelTainted'),
      stake: stakeRef('voyage', 'mer-tonneau-expose', { values: { disease } }, catalogue), meta: { diseaseId },
      difficulty: 'intermediaire',
      porteurs: aBord.filter(({ porteur }) => expositionDue(porteur, diseaseId, dayIndex(get().gameTime), catalogue))
        .map((p) => ({ ...p.contraction(diseaseId), difficulty: difficulteDeContraction(diseaseId, p.porteur, catalogue) })),
    });
    return bande ? [bande] : [];
  }
  const porteurs = aBord.flatMap(({ porteur, rangee }) => {
    const dz = (porteur.diseases ?? []).find((d) => maladieDeclaree(d) && maladies[d.id]?.contaminatesWaterBarrel);
    return dz ? [{ ...rangee, meta: { diseaseId: dz.id } }] : [];
  });
  const disease = [...new Set(porteurs.map((r) =>
    refLabelDuCatalogue('maladies', { id: r.meta.diseaseId }, undefined, catalogue)))].join(', ');
  const bande = buildBand(get, {
    id: 'mer-tonneau-contamine', kind: 'mer-tonneau-contamine', label: t('sv.waterBarrel'),
    stake: stakeRef('voyage', 'mer-tonneau-contamine', { values: { disease } }, catalogue),
    difficulty: 'intermediaire', porteurs,
  });
  return bande ? [bande] : [];
}

/** Immunité elfe au mal de mer (MDG 14 l.215) : groupe `elfe` de l'espèce (`grantGroups`). */
const isElfSpecies = (species: string | undefined, cat: Catalogue): boolean => groupsFor({ speciesId: species }, cat).includes('elfe');

/** Une bande par forme du mal de mer, chacune de sa maladie (`meta.diseaseId`) : le premier voyage contracte
 *  `mal-de-mer`, le mauvais temps `mal-de-mer-temporaire`. Le héros qu'un Talent dispense n'y a pas de rangée, et le
 *  journal le dit. MDG 14 l.215-220 ; CRB 021 l.562 */
function buildSeasicknessSteps(get: Get, set: Set, sea: SeaVoyageState): BuiltCascadeStep[] {
  const { party, catalogue } = get();
  const forces = windForces(catalogue);
  const badWeather = forces.indexOf(meteoDuJour(sea).weather.vent) >= forces.indexOf('vent-violent');
  const contexte = badWeather ? 'tempeteEnMer' as const : 'premierJourEnMer' as const;
  const bande = (id: string, label: PlayerText, diseaseId: string): BuiltCascadeStep | undefined => {
    const porteurs = party.filter((h) => !h.dead && !isElfSpecies(h.species, catalogue) && expositionDue(h, diseaseId, dayIndex(get().gameTime), catalogue)).flatMap((h) => {
      const ligne = ligneDeContraction(h, diseaseId, meteoDuLieu(get()).subi, catalogue);
      const difficulty = difficulteDeContraction(diseaseId, h, catalogue);
      const test = { ...ligne.test, contexte, menace: 'maladie' as const };
      const talent = talentQuiDispense(h, test, difficulty, conditionsTenues(get()), catalogue);
      if (!talent) return [{ actor: h, ligne: { ...ligne, test }, menace: test.menace, difficulty }];
      tell(get, set, [entreeDeSansObjet(nomDe(h), { motif: 'dispenseDuTest', talent })]);
      return [];
    });
    return buildBand(get, {
      id, kind: 'mer-mal-de-mer', label,
      stake: stakeRef('voyage', 'mer-mal-de-mer', { values: { disease: refLabelDuCatalogue('maladies', { id: diseaseId }, undefined, catalogue) } }, catalogue),
      difficulty: 'intermediaire', meta: { diseaseId }, porteurs,
    });
  };
  const out: BuiltCascadeStep[] = [];
  if (sea.daysAtSea === 0) pousseSi(out, bande('mer-mal-de-mer-premier', t('sv.seasickFirst'), 'mal-de-mer'));
  if (badWeather) pousseSi(out, bande('mer-mal-de-mer-tempete', t('sv.seasickStorm'), 'mal-de-mer-temporaire'));
  return out;
}

/** Jours du mois de MDG 14 l.230 ; « régulièrement » : au moins la moitié de ses jours. #4243 */
const JOURS_DU_MOIS = 30;
const JOURS_DE_SOUPE_REGULIERS = 15;

/**
 * SCORBUT — UNE bande dont les porteurs à bord appelés sont les RANGÉES (`porteursABord` : PJ et équipage
 * collectif), comme le Mal de mer ci-dessus. Appelé : le porteur dont les jours sans vivre frais
 * (`regimeDeBord`) atteignent un multiple de `JOURS_DU_MOIS`. Difficulté de RANGÉE : Facile pour qui a mangé
 * `JOURS_DE_SOUPE_REGULIERS` jours de soupe de chou fermenté, Intermédiaire sinon. `avant` : les comptes d'avant un
 * repas, seul appelé qui l'a vu changer. MDG 14 l.230-232
 */
function buildScurvySteps(get: Get, set: Set, avant?: ReadonlyMap<string, number>): BuiltCascadeStep[] {
  const appeles = porteursABord(get, set).filter(({ id, porteur }) => {
    const jours = porteur.regimeDeBord?.joursSansVivreFrais ?? 0;
    return jours > 0 && jours % JOURS_DU_MOIS === 0 && avant?.get(id) !== jours && expositionDue(porteur, 'scorbut', dayIndex(get().gameTime), get().catalogue);
  });
  if (!appeles.length) return [];
  const { catalogue } = get();
  const disease = refLabelDuCatalogue('maladies', { id: 'scorbut' }, undefined, catalogue);
  const bande = buildBand(get, {
    id: 'mer-scorbut', kind: 'mer-scorbut', label: t('sv.scurvy'),
    stake: stakeRef('voyage', 'mer-scorbut', { values: { disease } }, catalogue),
    difficulty: 'intermediaire',
    porteurs: appeles.map(({ porteur, contraction }) => {
      const soup = (porteur.regimeDeBord?.joursDeSoupe ?? 0) >= JOURS_DE_SOUPE_REGULIERS;
      return { ...contraction('scorbut'), ...(soup ? { difficulty: 'facile' as Difficulty } : {}), meta: { soup } };
    }),
  });
  return bande ? [bande] : [];
}

/** Les jours sans vivre frais de chaque porteur à bord, par id de rangée (`buildScurvySteps`). */
function joursSansFraisABord(get: Get, set: Set): Map<string, number> {
  return new Map(porteursABord(get, set).map(({ id, porteur }) => [id, porteur.regimeDeBord?.joursSansVivreFrais ?? 0]));
}

/** Lignes de conclusion d'une séquence RÉSOLUE D'OFFICE (aucune fenêtre ne les a montrées) : celles des
 *  étapes MONO et celles des RANGÉES de bandes — un seul dériveur pour les trois phases du jour. */
function lignesResolues(steps: readonly CascadeStep[]): EntreeDuJournal[] {
  return steps.flatMap((s) => [
    ...(s.outcome ?? []).map((l) => l.entree),
    ...(s.participants ?? []).flatMap((p) => (p.outcome ?? []).map((l) => l.entree)),
  ]);
}

/**
 * Clôture de la CASCADE du jour (#275 Ronde 2 cran 3, appelée par le store — `dispatchCascadeDone`
 * `purpose:'travelDay'`) — PHASE 1/3 de l'entretien-survie (#272 résiduel) : eau & rats, puis les
 * maladies embarquées (MDG 14 l.209-230 — Tonneau d'eau contaminé, Mal de mer, Scorbut).
 * Les Tests des maladies sont POUSSÉS INCONDITIONNELLEMENT par la porte (`openSequence`, #1479) : c'est
 * le socle qui dérive leur surface des PORTEURS déclarés (les héros qui les subissent) — fenêtre quand
 * un siège humain en tient un, résolution d'office sinon (ordres commandés, personne à la barre). Toute
 * ligne générée ICI passe par `tell()` (journal + `sea.lines`, durable) plutôt qu'un tableau local — une
 * cascade surfacée PAUSE l'exécution (reprise asynchrone par un clic), un accumulateur JS ne survivrait
 * pas la pause.
 */
export function continueSeaDayAfterCascade(get: Get, set: Set): void {
  if (!get().travelPlan?.sea) return;

  // MDG 15 l.145, l.149
  const avant = comptePorteursDeSuite(get());
  const vesselDuSoir = get().vessel;
  const infestation = vesselDuSoir?.infestation;
  if (vesselDuSoir && infestation?.assaillie) {
    const { assaillie: _jouee, ...sansMarqueur } = infestation;
    set({ vessel: { ...vesselDuSoir, infestation: sansMarqueur } });
    if (infestation.surDRNegatif) jouerFlowEntier(runFlow(get, set, infestation.surDRNegatif, infestation.label));
  }
  if (infestation) jouerFlowEntier(runFlow(get, set, infestation.chaqueNuit, infestation.label));
  cloturer(get, set, comptePorteursDeSuite(get()) > avant ? MAIN_RENDUE : undefined, [{ verbe: 'passerLaNuitEnMer' }]);
}

/** La nuit en mer, une fois l'infestation repue : l'eau et les vivres du bord, puis les maladies embarquées. MDG 14 l.209-250 */
function passerLaNuitEnMer(get: Get, set: Set): void {
  const sea = get().travelPlan?.sea;
  if (!sea) return;

  // MDG 13 l.209-213 ; MDG 14 l.238, l.242 ; LDB 18 l.340
  const vessel0 = get().vessel;
  if (vessel0?.waterLitres != null) {
    const souls = shipboardSouls(get()).total;
    const need = souls * dailyWaterLitres(meteoDuJour(sea).weather.temperature, get().catalogue);
    const bord = boireLEauDuBord({ ...vessel0, waterLitres: vessel0.waterLitres }, need), left = bord.waterLitres;
    set({ vessel: { ...vessel0, ...bord } });
    const coque = navireVise(get())?.coque;
    if (coque && left !== vessel0.waterLitres) tell(get, set, [entreeDeFait(coque, faitDeChargement(coque, 'eauDouce', left - vessel0.waterLitres, left), { libelle: t('sv.sourceEauBue') })]);
  }
  // Vivres de l'équipage PNJ (MDG 14 l.238/250) : les inscrits et la troupe du groupe mangent sur les vivres de la cale.
  tell(get, set, consumeCrewProvisions(get, set, 1));

  // Maladies embarquées (MDG 14 l.209-230) : Tonneau d'eau contaminé (l.209, `buildBarrelSteps`) + Mal de
  // mer (l.211-222, `buildSeasicknessSteps`) + Scorbut (l.230, `buildScurvySteps`). Chaque règle porte
  // son `kind` VÉRIDIQUE — la surface de la journée se dérive des étapes elles-mêmes, plus d'un `kind`
  // de convenance qui en clé trois (#1479).
  const diseaseSteps: BuiltCascadeStep[] = [...buildBarrelSteps(get, set, sea, vessel0), ...buildSeasicknessSteps(get, set, sea), ...buildScurvySteps(get, set)];
  if (diseaseSteps.length) {
    const resolues = openSequence(get, set, { title: 'Entretien — Maladies', icon: 'medical/infection', purpose: 'seaScorbut', steps: diseaseSteps });
    if (!resolues) return; // fenêtre ouverte : clôture reprise par `dispatchCascadeDone` (`combatSlice.ts`) → `continueSeaDayAfterScorbut`
    noteSeaLine(get, set, lignesResolues(resolues));
  }
  continueSeaDayAfterScorbut(get, set);
}

/**
 * PHASE 2/3 (#272 résiduel) : horloge +24 h, Exposition (ch.13 l.203-225), puis Épuisement (ch.13 l.109-111) — même patron MJ-surfaçable que Scorbut (Phase 1). `doneSteps` : la
 * cascade Scorbut VIENT de se clôturer côté MJ (`dispatchCascadeDone`) → ses lignes de résultat (déjà
 * journalisées par `commitStep`) sont reversées dans `sea.lines` pour que le recap de la halte les porte
 * (parité avec le chemin inline, qui les `tell()` lui-même avant d'enchaîner). Absent en chaînage direct
 * (Scorbut résolu I) : déjà `tell()`'ées par `continueSeaDayAfterCascade`.
 */
export function continueSeaDayAfterScorbut(get: Get, set: Set, doneSteps?: CascadeStep[]): void {
  const plan = get().travelPlan;
  if (!plan?.sea) return;
  if (doneSteps) noteSeaLine(get, set, lignesResolues(doneSteps));
  const sea = plan.sea;

  // Arrivée après une journée complète, sinon halte au crépuscule. La nuit de halte garde
  // son repas avant l’entretien. Un minuit déjà franchi en navigation se joue à bord en 5e.
  const { debutDuJour } = sea;
  const dayMinutes = accosteAujourdhui(plan, sea) ? MINUTES_PER_DAY : minutesUntilNext(debutDuJour, duskMinute(get().catalogue));
  patchSea(get, set, { tempsEnMer: { fin: debutDuJour + dayMinutes } });
  continuerLeTempsEnMer(get, set);
}

/** MDG 13 l.107/203-225 */
function jouerLaTemperatureDuJour(get: Get, set: Set): void {
  const { travelPlan, catalogue } = get();
  const sea = travelPlan?.sea;
  if (!sea) return;
  const { temperature } = meteoDuJour(sea).weather;
  const tdef = temperatureDef(temperature, catalogue);
  const expCount = seaExposureTestsPerDay(temperature, catalogue);
  if (tdef.exposure && expCount > 0) {
    const { bande, applique } = exposureWaveBand(get().party.filter((h) => !h.dead), {
      route: 'merExposition', volet: tdef.exposure, difficulte: tdef.difficulty ?? DIFFICULTE_PAR_DEFAUT, vagues: expCount,
      stake: stakeRef('voyage', 'voyage-exposition', { values: { chars: exposureFirstFailChars(tdef.exposure) } }, catalogue),
      pont: activeSeaPrecipitation(get), // MDG 13 l.185
      temperature, etape: null,
    }, catalogue);
    if (applique.length) tell(get, set, applique);
    if (bande.length) {
      const resolues = jouerLesBandesDeSanteEnMer(get, set, bande, 'seaExposure', 'Entretien — Exposition');
      if (!resolues) return; // fenêtre ouverte : clôture reprise par `dispatchCascadeDone` → `continueSeaDayAfterExposure`
      noteSeaLine(get, set, lignesResolues(resolues));
    }
  }
  continueSeaDayAfterExposure(get, set);
}

/**
 * PHASE 2b/3 (#1104b) : ÉPUISEMENT du rythme forcé
 * (ch.13 l.109-111). `doneSteps` : la cascade d'Exposition VIENT de se clôturer côté MJ
 * (`dispatchCascadeDone`) — ses lignes de résultat sont reversées dans `sea.lines` (même parité que
 * `continueSeaDayAfterScorbut`).
 */
export function continueSeaDayAfterExposure(get: Get, set: Set, doneSteps?: CascadeStep[]): void {
  const plan = get().travelPlan;
  if (!plan?.sea) return;
  if (doneSteps) noteSeaLine(get, set, lignesResolues(doneSteps));
  const sea = plan.sea;

  const { catalogue } = get();

  // ÉPUISEMENT : MDG 13 l.62, l.111 ; #1595.
  const duJour = propulsionEnJeu(get, plan.vehicle!);
  const patients = sea.modeToday && duJour.propulsion.periodeDeTravail ? equipageImplique(get().party, sea.manieursToday ?? [], duJour.competence, catalogue) : [];
  const bande = buildBand(get, {
    id: 'mer-epuisement', kind: 'mer-epuisement', label: t('sv.exhaustion'),
    stake: stakeRef('voyage', 'mer-epuisement', { values: { condition: refLabelDuCatalogue('etats', { id: 'extenue' }, undefined, catalogue) } }, catalogue),
    difficulty: exhaustionDifficulty(sea.paceToday != null, catalogue),
    porteurs: patients.map((h) => ({ actor: h, ligne: { test: { skill: { id: 'resistance' }, characteristic: 'endurance', contexte: 'etat' }, pont: activeSeaPrecipitation(get) } })), // MDG 13 l.111, l.185, l.200
  });
  if (bande) {
    const resolues = openSequence(get, set, { title: t('sv.exhaustionTitle'), icon: 'medical/infection', purpose: 'seaExhaustion', steps: [bande] });
    if (!resolues) return; // fenêtre ouverte : clôture reprise par `dispatchCascadeDone` (`combatSlice.ts`) → `continueSeaDayAfterExhaustion`
    noteSeaLine(get, set, lignesResolues(resolues));
  }
  continueSeaDayAfterExhaustion(get, set);
}

export function poserLesActivitesDuNavire(set: Set, pendingSeaActivities: Jeu['pendingSeaActivities']): void {
  set({ pendingSeaActivities });
}

/**
 * PHASE 3/3 (#272 résiduel) : recap du jour, arrivée (port) ou halte de nuit — même fin qu'avant la
 * scission. Lit `sea.lines` FRAIS (les phases 1/2 ont `tell()` toute leur journalisation, inline OU
 * surfacée MJ) au lieu d'un tableau local reconstitué — la SEULE source, plus de double comptage par
 * chemin. `doneSteps` : mêmes rôle/parité que `continueSeaDayAfterScorbut` ci-dessus, pour l'Épuisement.
 */
export function continueSeaDayAfterExhaustion(get: Get, set: Set, doneSteps?: CascadeStep[]): void {
  const plan = get().travelPlan;
  if (!plan?.sea) return;
  if (doneSteps) noteSeaLine(get, set, lignesResolues(doneSteps));
  // RELU APRÈS la reprise ci-dessus : `plan` a été capturé AVANT, et son `sea.lines` n'aurait pas
  // porté les conclusions de la fenêtre qui vient de se clore — le recap du jour les perdait.
  const sea = get().travelPlan!.sea!;
  const daysAtSea = sea.daysAtSea + 1;
  const todayLines = sea.lines;

  const miles = sea.milesToday;
  const kmDone = Math.min(plan.km, plan.kmDone + miles);
  // Compte rendu du jour (`TravelPlan.procesVerbal`, couche `voyageCadence`) : le jour clos l'emporte et le
  // trajet repart sans.
  const dayEntries = get().travelPlan!.procesVerbal ?? [];
  const hull = plan.vehicle!;
  const { weather, windFrom } = meteoDuJour(sea);
  const chrome: SeaRecapChrome = {
    meteo: weather, windFrom, heading: sea.heading,
    hullDelta: hull.wounds.current - sea.hullAtDayStart,
    morale: shipMoraleScore(get, hull), humeur: scoreDHumeur(get().vessel?.jauges, get().catalogue),
    waterLitres: get().vessel?.waterLitres,
    daysLeft: joursDeMer(plan.km - kmDone, mDeCroisiere(navireDeLaCoque(hull), plan.vehicle!.voie, get().catalogue), get().catalogue, millesDuCourant(get)),
    ...(sea.causeDuJour ? { progression: sea.causeDuJour } : {}),
    ...(sea.panneDuJour ? { panne: sea.panneDuJour } : {}),
  };
  patchSea(get, set, {
    daysAtSea, lines: [],
    meteoDue: true,
    milesToday: 0, effMToday: undefined, modeToday: undefined, sailsDown: false, lighthouseDR: 0, paceToday: undefined, manieursToday: undefined, detroitDuJour: undefined,
    causeDuJour: undefined, panneDuJour: undefined,
    ...(sea.zone ? { zone: { ...sea.zone, jour: undefined } } : {}),
    hullAtDayStart: hull.wounds.current,
  });
  set({ travelPlan: { ...get().travelPlan!, kmDone, procesVerbal: undefined } });

  const worldMap = get().worldMap as WorldMap;
  const to = placeById(worldMap, plan.toPlaceId);
  const recapDay: TravelRecapDay = { kmFrom: plan.kmDone, kmTo: kmDone, hours: 24, lines: recapDe(todayLines), entries: dayEntries, sea: chrome };
  rangerLesEvenements(get, set, recapDay);

  if (plan.km - kmDone < 1e-9 && to) {
    // ARRIVÉE : la distance de la traversée est NOTÉE sur le navire (vente à un port producteur :
    // « plus de 100 milles », l.366). Le CHOIX « relâche à terre » (MDG 15 l.245) se tranche AVANT
    // le tirage de l'événement de port (`trancherLaRelache` enchaîne `resolvePortArrival`).
    if (get().vessel) set({ vessel: { ...get().vessel!, lastVoyageMilles: plan.km } });
    accosterAuPort(get, set, plan, to, [recapDay], entreeDeJalon({ flux: 'voyage', moment: 'arrivee', lieu: designeLeLieu(worldMap, to.id), eaux: 'mer' }));
    return;
  }
  // MDG 15 l.266-272
  if (termineUneSemaine(daysAtSea, get().catalogue)) {
    poserLesActivitesDuNavire(set, { picks: {}, day: recapDay });
    return;
  }
  openSeaHalt(get, set, recapDay);
}

/** Halte de nuit EN MER (machinerie de repos, patron travelFlow) : on dort À BORD (hamacs,
 *  MDG 03 l.71), couchage unique et abrité — pas de tente sur l'eau. `travelDay` = le jour qu'elle clôt. */
export function openSeaHalt(get: Get, set: Set, travelDay: TravelRecapDay): void {
  const vessel = garanti(get().vessel, get().travelPlan?.routeId, 'navire de campagne');
  ouvrirLeRepos(get, set, { places: { bord: true }, lieu: { nom: nomDuNavire(vessel, get().catalogue) }, travelHalt: true, travelDay });
}

// ── Appliers des Tests d'équipage de VOYAGE (#275 Ronde 2 cran 3 — PILOTE RÉEL,
//    câblé par `buildSeaDayCascade`/`buildPostProgressionSteps`/`runSeaDay`) ────────────────────

/** MDG 13 l.288-294 ; MDG 14 l.13/92-96 */
function affalerConsequence(get: Get, set: Set, step: CascadeStep): { applique: Applique } | undefined {
  if (!step.result || step.result.success) return;
  return { applique: ouvrirLesCritiques(get, set, { file: [affalerDe(get().catalogue).failCritLocation] }) };
}

/** L'issue d'une manche de crise : celle du Test d'équipage, ou un échec au plancher de Manque de bras quand l'étape
 *  n'a pas d'issue (aucun titulaire, `etapeDEquipageOuDuMonde`). MDG 14 l.55 */
function issueDeCrise(step: CascadeStep): { success: boolean; sl: number; isDouble: boolean } {
  return { success: step.result?.success ?? false, sl: step.result?.sl ?? capToSuccesMinime(UNDERCREW_DR), isDouble: estJete(step.result) && isDoubleRoll(step.result.roll) };
}

/** L'étape du Test de Navigation du navire hostile d'une course-poursuite. MDG 13 l.376 */
const VOILE_ADVERSE = 'mer-voile-du-poursuivant';

/** Le Test de Navigation du navire hostile d'une manche de Poursuite, après celui de l'équipage au DR `drDeLEquipage`.
 *  MDG 13 l.376 */
function voileDuPoursuivantDeLaManche(get: Get, drDeLEquipage: number): BuiltCascadeStep | undefined {
  const crise = get().travelPlan?.sea?.crisis;
  if (crise?.kind !== 'poursuite') return undefined;
  const cat = get().catalogue;
  const test: TestDesigne = { skill: crise.foeTest };
  return monoStep({
    id: idDansLaSequence(get, VOILE_ADVERSE), kind: VOILE_ADVERSE, monde: dataLabel(crise.label), icon: 'voyage/navire-a-voile',
    label: composeRollLabel(undefined, crise.label, test, cat), difficulty: 'intermediaire',
    ligne: { valeur: crise.foeSkill, test },
    stake: stakeRef('voyage', VOILE_ADVERSE, undefined, cat),
    meta: { drDeLEquipage },
  }, cat);
}

/** Une manche de POURSUITE (MDG 13 l.354-370) : le DR net de l'équipage et celui du navire hostile actualisent la
 *  Distance. Peut ouvrir l'abordage (« caught », `startChaseBoarding` → `interrupted`), sous le pilote du jour. */
function jouerLaMancheDePoursuite(get: Get, set: Set, dr: { equipage: number; poursuivant: number }): EntreeDuJournal[] {
  const c = get().travelPlan?.sea?.crisis;
  if (c?.kind !== 'poursuite') return [];
  const cat = get().catalogue;
  const eff = effectiveSeaM(get);
  const myM = eff.m ?? 1;
  const plan = get().travelPlan!;
  const parPoint = metresParPoint(voieEnVigueur(plan.vehicle!, plan, cat), cat);
  const avance = eff.propulsion.avarie.bloque ? 0 : pursuitDistanceGain(myM, dr.equipage + pursuitLowMPenalty(myM, cat), parPoint, cat);
  const gain = avance - pursuitDistanceGain(c.foeM, dr.poursuivant + pursuitLowMPenalty(c.foeM, cat), parPoint, cat);
  const distance = c.distance + gain;
  const j: EntreeDuJournal[] = [entreeDeCompte({ flux: 'poursuite', quoi: 'manche', enMer: true, ecart: gain })];
  const outcome = pursuitOutcome(distance, c.escapeAt);
  if (outcome === 'escaped') {
    patchSea(get, set, { crisis: undefined, boarding: undefined });
    // MDG 13 l.362
    j.push(entreeDeJalon({ flux: 'poursuite', moment: 'cloture', enMer: true, issue: 'escaped' }));
  } else if (outcome === 'caught') {
    patchSea(get, set, { crisis: undefined });
    // MDG 13 l.420
    j.push(entreeDeJalon({ flux: 'poursuite', moment: 'cloture', enMer: true, issue: 'caught' }));
    startChaseBoarding(get, set);
  } else {
    patchSea(get, set, { crisis: { ...c, distance } });
  }
  noteSeaLine(get, set, j);
  return j;
}

/** Une manche de TOURBILLON (MDG 13 l.514-528) à l'issue `issue` (`issueDeCrise`) : la coque encaisse, l'évasion
 *  progresse. */
function jouerLaMancheDeTourbillon(get: Get, set: Set, issue: { success: boolean; sl: number; isDouble: boolean }): EntreeDuJournal[] {
  const plan = get().travelPlan;
  const c = plan?.sea?.crisis;
  if (c?.kind !== 'tourbillon') return [];
  const w = findWhirlpool(c.whirlpoolId, get().catalogue)!;
  // LDB 12 l.174 ; MDG 13 l.528, l.533-537 ; CRB 076 l.113 ; #6162 (maison)
  const { total, done, echoue } = extendedTestStep(c.progress, { success: issue.success, sl: issue.sl + w.manDR, isDouble: issue.isDouble }, c.need, getTestPolicy(get().catalogue));
  const progress = echoue ? 0 : total;
  const faits = damageVesselHull(get, set, plan!.vehicle!, w.ic, { label: w.label });
  const evasion = { sorte: 'etendu', test: 'evasion', objet: dataLabel(w.label), cible: c.need } as const;
  const j: EntreeDuJournal[] = [echoue ? { ...evasion, cumul: 0, echoue: true } : { ...evasion, cumul: progress }, ...faits];
  if (done) patchSea(get, set, { crisis: undefined });
  else patchSea(get, set, { crisis: { ...c, progress } });
  noteSeaLine(get, set, j);
  return j;
}

// ── PANNE DE VAPEUR (MDG 12 l.315-354) — résolution first-class au voyage ─────────────────────

/** La personne qui « s'occupe du moteur » (MDG 12 l.328 ; MDG 14 l.39) : le meilleur au Métier (Ingénieur),
 *  sinon le premier PJ en état. */
export function engineerOf(party: Combatant[], cat: Catalogue = catalogueDuProcessus()): Combatant | undefined {
  const apt = equipageApte(party);
  return testeurDOffice({ membres: apt, sansSoutien: true }, { skill: STEAM_SKILL }, 'role', cat)?.actor ?? apt[0];
}

const PANNE_DE_VAPEUR = 'mer-panne-de-vapeur';
const DUREE_DE_LA_PANNE = 'mer-panne-de-vapeur-duree';
const REDEMARRAGE = 'mer-redemarrage';
const TABLE_DES_PANNES_DE_VAPEUR = 'pannes-de-vapeur';

/** MDG 12 l.315-354 */
const tableDesPannesDeVapeur = memoParIdentite((cat: Catalogue) => {
  const tables = new Map<string, TableStepDef>();
  if (!cat['steam-breakdown.json']) return tables;
  const pannes = pannesDeVapeur(cat);
  tables.set(TABLE_DES_PANNES_DE_VAPEUR, {
    label: t('sv.panneDeVapeur'),
    die: deDeLaTableTiree(pannes),
    rows: pannes.entries.map((p) => ({ id: p.id, min: p.min, max: p.max })),
    lines: (die) => [steamBreakdownFor(die, cat).label],
  });
  return tables;
});

/** Le tirage de la Panne de Vapeur du jour. MDG 12 l.315 */
function etapeDeLaPanne(get: Get): BuiltCascadeStep | undefined {
  return tableStep({
    id: PANNE_DE_VAPEUR, kind: PANNE_DE_VAPEUR, worldOwner: true, icon: 'voyage/navire-a-voile', label: t('sv.panneDeVapeur'),
    table: { tableId: TABLE_DES_PANNES_DE_VAPEUR },
    stake: stakeRef('voyage', PANNE_DE_VAPEUR, undefined, get().catalogue),
  });
}

/** La panne que porte l'étape `step` de sa résolution. */
const panneDeLEtape = (step: CascadeStep, cat: Catalogue): SteamBreakdownEntry =>
  garanti(entreeDe('steamBreakdowns', String(step.meta?.panneId), cat), step.id, 'panne de vapeur');

/** La panne `panne` frappe : l'explosion blesse la personne au moteur, détruit la propulsion à vapeur et inflige un
 *  Critique à la Coque. Rend ses faits et ouvre ses étapes : la sauvegarde d'Initiative, les dés de durée, les Tests de
 *  redémarrage ; sans étape, la suite du jour. MDG 12 l.315-354 */
function subirLaPanne(get: Get, set: Set, panne: SteamBreakdownEntry): Applique {
  const { catalogue: cat } = get();
  const applique: Applique = [];
  const insert: BuiltCascadeStep[] = [];
  const meta = { panneId: panne.id };
  const auMoteur = engineerOf(get().party, cat);
  const avant = comptePorteursDeSuite(get());
  // MDG 12 l.351-354
  if (panne.compartmentDamage != null && auMoteur) {
    const boiler = buildWeapon({ label: t('sv.boilerBlast'), damage: { plusBF: false, flat: 0 }, qualities: [{ id: 'perforante' }], uid: 'chaudiere' }); // Dégâts passés directement (weaponHit) → la spec ne sert qu'aux qualités
    applique.push(...applyOps(auMoteur, [{ op: 'wounds', amount: panne.compartmentDamage, weaponHit: true }], { idNeuf: get().forgerUnId, auteurId: null, weapon: boiler, location: 'corps', label: t('sv.boilerBlast'), catalogue: cat, ...crochetsDeBlessure(get, set) }));
    set({ party: [...get().party] });
  }
  if (panne.engineDestroyed && get().vessel) {
    const enPanne = get().travelPlan?.vehicle && propulsionEnJeu(get, get().travelPlan!.vehicle!).propulsion.id;
    set({ vessel: { ...get().vessel!, upgrades: (get().vessel!.upgrades ?? []).filter((u) => entreeDe('navalTraits', u.id, get().catalogue)?.apporte?.propulsion.id !== enPanne) } });
  }
  if (panne.hullCritical) applique.push(...ouvrirLesCritiques(get, set, { file: ['parDefaut'] }));
  const signal = comptePorteursDeSuite(get()) > avant ? MAIN_RENDUE : undefined;
  // MDG 12 l.328-330
  if (panne.failDamage && auMoteur) {
    pousseSi(insert, monoStep({
      id: 'mer-fuite-de-vapeur', kind: 'mer-fuite-de-vapeur', actor: auMoteur, icon: 'voyage/navire-a-voile',
      label: t('sv.fuiteDeVapeur'), difficulty: 'intermediaire',
      ligne: { test: { characteristic: 'initiative' } },
      stake: stakeRef('voyage', 'mer-fuite-de-vapeur', undefined, cat), meta,
    }, cat));
  }
  const duree = (tirage: Tirage, unite: 'Round' | 'min') => pousseSi(insert, dieStep({
    id: `${DUREE_DE_LA_PANNE}-${unite}`, kind: DUREE_DE_LA_PANNE, worldOwner: true, icon: 'voyage/navire-a-voile', label: t('sv.dureeDeLaPanne'), spec: { ...tirage.dice }, unite, meta,
  }));
  if (panne.durationRounds) duree(panne.durationRounds, 'Round');
  if (panne.coolMinutes) duree(panne.coolMinutes, 'min');
  if (panne.restart) {
    const essai = etapeDuRedemarrage(get, panne, 0, 0, 0);
    if (essai) insert.push(essai);
    else applique.push(...redemarrageImpossible(panne, 0));
  }
  // Poussées derrière le Critique, dont chaque étape s'insère à la sienne.
  if (insert.length) for (const etape of insert) pushStep(set, etape, accueilDuMonde);
  else cloturer(get, set, signal, [{ verbe: 'cloreLaPanne', panneId: panne.id }]);
  return applique;
}

/** Le refus du Test de redémarrage de rang `rang` que personne ne peut tenter. LDB 09 l.30 */
function redemarrageImpossible(panne: SteamBreakdownEntry, rang: number): Applique {
  return [entreeDeRefus(refusPersonneNePeutTenter(designeGaranti(garanti(panne.restart?.[rang], panne.id, 'Test de redémarrage').test, panne.id)))];
}

/** Le Test de redémarrage de rang `rang` de la panne, le `essai`-ième tenté, sur `cumul` DR acquis d'un Test étendu ;
 *  `undefined` si personne ne peut le tenter. MDG 12 l.331-350 */
function etapeDuRedemarrage(get: Get, panne: SteamBreakdownEntry, rang: number, essai: number, cumul: number): BuiltCascadeStep | undefined {
  const { catalogue: cat, party } = get();
  const { test: declare, drCible } = garanti(panne.restart?.[rang], panne.id, 'Test de redémarrage');
  const test = designeGaranti(declare, panne.id);
  return monoStep({
    id: `${REDEMARRAGE}-${essai}`, kind: REDEMARRAGE, icon: 'voyage/reparer',
    label: composeRollLabel(undefined, t('sv.redemarrage'), test, cat), difficulty: declare.difficulty,
    groupe: { membres: party, ...(drCible === undefined ? {} : { etendu: true as const }) }, test,
    stake: drCible === undefined
      ? stakeRef('voyage', REDEMARRAGE, undefined, cat)
      : stakeRef('voyage', 'mer-redemarrage-etendu', { values: { drCible } }, cat),
    ...(drCible === undefined ? {} : { extendedDrTarget: drCible }),
    meta: { panneId: panne.id, rangDuTest: rang, cumulDR: cumul },
  }, cat);
}

/** Les Tests de redémarrage déjà joués parmi les `etapes` d'une panne. */
const testsDeRedemarrage = (etapes: readonly CascadeStep[]): CascadeStep[] => etapes.filter((e) => e.kind === REDEMARRAGE && e.result);

/** La panne est finie, ses `etapes` jouées : le moteur a tourné au M de la panne pendant leurs durées, un Round par Test
 *  de redémarrage et « 5 – DR » Rounds de mise en pression, ou jusqu'au soir s'il n'a pas redémarré ; la journée perd
 *  les milles de cette fenêtre. Rend la suite du jour. MDG 12 l.315-354 ; LDB 13 l.13 */
function cloreLaPanne(get: Get, set: Set, panne: SteamBreakdownEntry, etapes: readonly CascadeStep[]): BuiltCascadeStep[] {
  const { catalogue: cat } = get();
  const tires = (unite: 'Round' | 'min') => etapes.reduce((n, e) => n + (e.kind === DUREE_DE_LA_PANNE && e.de?.unite === unite ? e.de.result?.total ?? 0 : 0), 0);
  const tests = testsDeRedemarrage(etapes);
  const dernier: CascadeStep | undefined = tests[tests.length - 1];
  const redemarre = dernier?.result?.success === true && dernier.meta?.rangDuTest === (panne.restart?.length ?? 0) - 1;
  const rounds = tires('Round') + tests.length + (dernier?.result && redemarre ? Math.max(0, 5 - Math.max(0, dernier.result.sl)) : 0);
  const minutes = panne.restart && !redemarre
    ? MINUTES_PER_DAY
    : Math.min(MINUTES_PER_DAY, tires('min') + rounds * regle('combat-round-secondes', cat) / 60);
  if (minutes > 0) {
    const prevus = get().travelPlan?.sea?.milesToday ?? 0;
    const m = garanti(effectiveSeaM(get).m, get().travelPlan?.routeId, 'M du navire à vapeur');
    const allure = panne.mSet === 0 ? 0 : panne.mMod ? Math.max(0, (m + panne.mMod) / m) : 1;
    const miles = Math.max(0, Math.round(prevus - prevus * minutes / MINUTES_PER_DAY * (1 - allure)));
    if (miles !== prevus) patchSea(get, set, { milesToday: miles, panneDuJour: { minutes: Math.round(minutes), perdus: prevus - miles } });
  }
  return buildPostProgressionSteps(get);
}

/** La suite de l'étape `index` de la panne : rien tant qu'une autre de ses étapes attend, sinon la fin de la panne. */
function apresLEtapeDeLaPanne(get: Get, set: Set, steps: readonly CascadeStep[], index: number): { insert?: BuiltCascadeStep[] } {
  const panne = panneDeLEtape(steps[index], get().catalogue);
  const deLaPanne = (e: CascadeStep) => e.meta?.panneId === panne.id;
  if (steps.slice(index + 1).some(deLaPanne)) return {};
  const insert = cloreLaPanne(get, set, panne, steps.slice(0, index + 1).filter(deLaPanne));
  return insert.length ? { insert } : {};
}

/** Ouvre l'embuscade AUTHORÉE d'une route de mer (couture UNIQUE, #212) — même pipeline que l'embuscade
 *  terrestre (« Attaqués ! », travelFlow) : interruption + scène + rencontre AUTHORÉES. `noSurprise` :
 *  la Poursuite (`startChaseBoarding`) a prévenu (défaut `true`) ; l'ancrage déterministe le fait dépendre
 *  du Test de Perception. Anti-double-feu par `sea.ambushFired`. Retourne `false` si rien à ouvrir. */
function openAuthoredSeaAmbush(get: Get, set: Set, route: MapRoute | undefined, noSurprise = true): boolean {
  const plan = get().travelPlan;
  if (plan?.sea?.ambushFired || !(route?.ambush?.scene.id && route.ambush.encounter)) return false;
  set({ travelPlan: { ...plan!, interrupted: true, sea: { ...plan!.sea!, ambushFired: true } } });
  get().quitterLaScene(route.ambush.scene.id, route.ambush.entry);
  get().lancerLeCombat(route.ambush.encounter, undefined, { noSurprise });
  return true;
}

/** Id de la Scène d'abordage GÉNÉRIQUE (construite à la volée, re-enregistrée à chaque abordage dérivé). */
const BOARDING_SCENE_ID = 'abordage-generique';

/** Id du combattant d'index `i` de la rencontre d'abordage générique (`buildEncounter`) : 0 est la coque
 *  hostile, son équipage exposé suit. */
const idDAbordage = (i: number): string => `enemy-enc-abordage-${i}`;

interface CoqueDuPont { ref: string; nom: string; navireDeCampagne: boolean }

/** La coque du trajet qui porte un combat sur le pont. */
function coqueDuPont(get: Get): CoqueDuPont | null {
  const { travelPlan: plan, vessel } = get();
  if (!plan?.sea) return null;
  const coque = plan.vehicle;
  if (!coque?.creatureId) return null;
  const navireDeCampagne = estLeNavireDeCampagne(coque, vessel);
  return {
    ref: coque.creatureId,
    nom: vessel && navireDeCampagne ? nomDuNavire(vessel, get().catalogue) : nomDe(coque),
    navireDeCampagne,
  };
}

/** La Scène GÉNÉRIQUE du PONT, construite à la volée : la coque de campagne au camp allié (le groupe y
 *  EMBARQUE au `lancerLeCombat`), `ennemis` en face — MÊME machinerie navale que les scènes authorées
 *  (`buildScene` + `enemies` terse, cf. `16-embuscade-fluviale`/`ls-abordage-cogue`). */
function sceneDuPont(coque: CoqueDuPont, label: string, debut: string, rencontre: { id: string; ennemis: AuthoredEnemy[]; victoryCondition?: VictoryCondition }, cat: Catalogue): Scene {
  const metresPerTile = sceneMetresPerTile(undefined);
  const allie: AuthoredEnemy = {
    vehicule: { id: coque.ref }, pos: { x: 3, y: 6 }, side: 'allie', label: coque.nom, navireDeCampagne: coque.navireDeCampagne,
  };
  const apparitions = [...rencontre.ennemis, allie].map((entite) => ({
    entite, ponts: rectangleDesPonts({ metresPerTile }, entite, cat),
  }));
  // Le cadre englobe les ponts sans changer les distances entre les apparitions.
  const ponts = apparitions.flatMap((a) => a.ponts ?? []);
  const x0 = Math.min(0, ...ponts.map((p) => p.x));
  const y0 = Math.min(0, ...ponts.map((p) => p.y));
  const x1 = Math.max(18, ...ponts.map((p) => p.x + p.w));
  const y1 = Math.max(12, ...ponts.map((p) => p.y + p.h));
  return buildScene({
    id: BOARDING_SCENE_ID,
    label,
    size: [x1 - x0, y1 - y0],
    metresPerTile,
    terrain: cat['defauts-de-compilation.json'].pont.id,
    ambiance: 'exterieur',
    heroStart: [3 - x0, 7 - y0],
    startMessage: { texte: debut },
    encounters: [{
      id: rencontre.id,
      enemies: apparitions.map(({ entite, ponts }) => ({
        ...entite, pos: { x: entite.pos.x - x0, y: entite.pos.y - y0 },
        ...(ponts ? { facing: ponts.cap } : {}),
      })),
      ...(rencontre.victoryCondition ? { victoryCondition: rencontre.victoryCondition } : {}),
    }],
  }, cat);
}

/** Lance le combat `encounterId` de la Scène du pont : INTERROMPT la traversée, puis y entre et lance le combat
 *  (`entrerDansLaScene`) — MÊME couture de suspension/reprise que l'embuscade authorée (`openAuthoredSeaAmbush` :
 *  `interrupted` + `lancerLeCombat` suspend la cascade en cours, le teardown de combat la reprend).
 *  `onVictory` : la suite jouée sur la victoire (`finishVictory`). */
function combattreSurLePont(get: Get, set: Set, scene: Scene, encounterId: string, onVictory?: Flow, noSurprise = true): void {
  const plan = garanti(get().travelPlan?.sea && get().travelPlan, encounterId, 'traversée en mer');
  set({ travelPlan: { ...plan, interrupted: true, sea: { ...plan.sea!, boarding: undefined } } });
  get().entrerDansLaScene(scene, [encounterId, onVictory, { noSurprise }]);
}

/** L'abordage du navire hostile `b` sur le pont : sa coque porte sa première vague d'abordage
 *  et son chef comme équipage exposé (MDG 14), posés sur les cases libres de ses ponts quand elle en a (`freeTilesNear`). */
function buildBoardingScene(coque: CoqueDuPont, b: SeaBoarding, wave: number, cat: Catalogue): Scene {
  const chef = b.chefRef ? 1 : 0;
  // Équipage EXPOSÉ de la coque ennemie = la vague (crew + chef).
  const crewIds = Array.from({ length: wave + chef }, (_, i) => idDAbordage(i + 1));
  const ennemis: AuthoredEnemy[] = [
    { vehicule: { id: b.shipRef }, pos: { x: 14, y: 6 }, label: b.label, crewIds },
    ...Array.from({ length: wave }, (_, i) => ({ creature: { id: b.crewRef }, pos: { x: 12, y: 3 + (i % 6) } })),
    ...(b.chefRef ? [{ creature: { id: b.chefRef }, pos: { x: 16, y: 6 } }] : []),
  ];
  const scene = sceneDuPont(coque, `Abordage — ${b.label}`, t('sv.boardingStart', { ship: b.label }), { id: 'enc-abordage', ennemis }, cat);
  const enJeu = sceneEnJeu(scene, cat);
  const hostile = garanti(enJeu.entities.find((e) => e.id === idDAbordage(0)), b.shipRef, 'coque d’abordage');
  const aBord = new Set([...provenanceDesNavires(enJeu, cat).cases].filter(([, id]) => id === hostile.id).map(([cle]) => cle));
  if (!aBord.size) return scene;
  const cases = freeTilesNear(enJeu, { combatants: [], zones: [] }, { ...hostile.pos, z: hostile.z ?? 0 }, crewIds.length, {}, cat, aBord);
  const places = new Map(crewIds.map((id, i) => [id, cases[i]]));
  return {
    ...scene,
    entities: scene.entities.map((e) => {
      const p = places.get(e.id);
      return p ? { ...e, pos: { x: p.x, y: p.y }, ...(p.z ? { z: p.z } : {}) } : e;
    }),
  };
}

/** Ouvre l'abordage GÉNÉRIQUE dérivé de l'événement (`SeaBoarding`) sur le pont (`combattreSurLePont`).
 */
function openGenericBoarding(get: Get, set: Set, b: SeaBoarding): void {
  const coque = garanti(coqueDuPont(get), b.shipRef, 'coque du trajet abordée');
  const cat = get().catalogue;
  const taille = Math.max(1, Math.round(regle('abordage-taille-de-vague', cat)));
  const marins = Math.max(0, b.nombre - (b.chefRef ? 1 : 0));
  const vague = Math.min(taille, marins);
  combattreSurLePont(get, set, buildBoardingScene(coque, b, vague, cat), 'enc-abordage');
  // MDG 15 l.142, l.148
  const battle = get().battle;
  const coqueHostile = inBattleId(battle, idDAbordage(0));
  if (battle && coqueHostile && marins > vague) {
    coqueHostile.reserveDAbordage = { ref: b.crewRef, restant: marins - vague, vague: taille };
    set({ battle: { ...battle } });
  }
}

/** COMBAT EN MER (op `combatEnMer`) : `adversaire.nombre` créatures attaquent sur le pont du navire de
 *  campagne (`combattreSurLePont`) ; chacune est repoussée à `repousseAPct` % de ses Blessures de départ ou
 *  moins (objectif `woundsThreshold` sans cible), `victoire` se joue sur la victoire. Rend les lignes.
 *  MDG 15 l.136, l.138, l.146 */
export function combattreEnMer(get: Get, set: Set, o: Extract<GameOp, { op: 'combatEnMer' }>, label: string): EntreeDuJournal[] {
  const coque = coqueDuPont(get);
  if (!coque) return [entreeDeConsequencePerdue({ libelle: dataLabel(label) }, 'navire')];
  const { id, nombre, optionals } = o.adversaire;
  const ennemis: AuthoredEnemy[] = Array.from({ length: nombre }, (_, i) => ({
    creature: { id }, pos: { x: 12 - 2 * Math.floor(i / 3), y: 2 + 4 * (i % 3) }, ...(optionals ? { optionals: structuredClone(optionals) } : {}), // #2097
  }));
  const cat = get().catalogue;
  const adversaire = `${nombre} × ${refLabelDuCatalogue('creatures', { id }, undefined, cat)}`;
  const scene = sceneDuPont(coque, `${label} — ${adversaire}`, t('sv.combatEnMerStart', { label, adversaire }), {
    id: 'enc-en-mer', ennemis,
    ...(o.repousseAPct !== undefined ? { victoryCondition: { type: 'woundsThreshold' as const, atOrBelowPercent: o.repousseAPct } } : {}),
  }, cat);
  combattreSurLePont(get, set, scene, 'enc-en-mer', o.victoire && structuredClone(o.victoire)); // #2097
  return [];
}

/** Rattrapé par un navire hostile → ABORDAGE (MDG 13 l.420). Priorité : embuscade AUTHORÉE de la route
 *  (SURCHARGE d'auteur, jamais une condition d'existence) ; à défaut, l'abordage se DÉRIVE de l'événement
 *  lui-même (le navire hostile `sea.boarding` engendre la rencontre GÉNÉRIQUE bord à bord). */
function startChaseBoarding(get: Get, set: Set): void {
  const plan = get().travelPlan;
  const route = (get().worldMap as WorldMap | undefined)?.routes.find((r) => r.id === plan?.routeId);
  if (openAuthoredSeaAmbush(get, set, route)) return;
  openGenericBoarding(get, set, garanti(plan?.sea?.boarding, 'abordage', 'navire hostile en vue'));
}

/** Valeur du Test de Navigation du navire hostile `b` à la `competence` de sa propulsion : la meilleure de son chef et de
 *  son équipage, à défaut la donnée `voileSansProfil`. MDG 13 l.17-19, l.376 */
function navigationDuPoursuivant(b: SeaBoarding, competence: RefDesignee, cat: Catalogue): number {
  const scores = [b.chefRef, b.crewRef].flatMap((id) => (entreeDe('creatures', id, cat)?.skills ?? []).filter((s) => s.id === competence.id).map((s) => s.value));
  return scores.length ? Math.max(...scores) : voileSansProfil(cat);
}

/** Fuite = COURSE-POURSUITE (ch.13 l.354) devant le navire hostile `b`, à son M de conception : le seuil
 *  d'évasion suit la visibilité du jour (l.364-370). */
function startSeaPursuit(get: Get, set: Set, b: SeaBoarding): void {
  const sea = get().travelPlan!.sea!;
  const { visibilite } = meteoDuJour(sea).weather;
  const escapeAt = visibilite === 'degage' ? 100 : visibilite === 'brume' ? 50 : 10;
  const { m: foeM, competence } = garanti(propulsionsDuNavire(b.shipRef, undefined, get().travelPlan!.vehicle!.voie, get().catalogue)[0], b.shipRef, 'propulsion du navire hostile');
  patchSea(get, set, {
    crisis: { kind: 'poursuite', label: b.label, distance: Math.floor(escapeAt / 2), escapeAt, foeM, foeTest: competence, foeSkill: navigationDuPoursuivant(b, competence, get().catalogue) },
  });
  // MDG 13 l.362-370
  tell(get, set, [entreeDeJalon({ flux: 'poursuite', moment: 'ouverture', enMer: true, distance: Math.floor(escapeAt / 2), evasion: escapeAt })]);
}

/** PORTEUR d'une décision de BORD (interpellation pirate, tribut) : celui qui mènerait la manœuvre —
 *  le testeur d'office de la barre (`helmSkill`), à défaut le premier vivant. La porte de choix exige un
 *  porteur : sans lui, aucun siège ne la tient et elle se résout sur place à son `defaultChoice` (`openChoice`). */
function seaDecider(get: Get): string {
  const party = get().party;
  const helm = helmSkill(get);
  return testeurDOffice({ membres: party, sansSoutien: true }, { skill: helm }, 'decideur', get().catalogue)?.actor.id ?? party.find((h) => !h.dead)?.id ?? '';
}

/** NAVIRE HOSTILE en vue (op `navireHostile`) : il n'approche que s'il juge le navire de campagne vulnérable —
 *  son effectif atteint `cible-vulnerable-pct` % des âmes à bord, ou il aligne plus de grands canons (valeur
 *  maison) ; sinon il passe son chemin. Rend les lignes. MDG 15 l.142, l.148 */
export function navireHostileEnVue(get: Get, set: Set, coque: Combatant, o: Extract<GameOp, { op: 'navireHostile' }>, label: string): EntreeDuJournal[] {
  const ames = shipboardSouls(get()).total;
  const vulnerable = o.equipage.nombre * 100 >= ames * regle('cible-vulnerable-pct', get().catalogue) || (o.grandsCanons ?? 0) > (coque.postes?.length ?? 0);
  if (!vulnerable) return [entreeDeSansObjet(dataLabel(label), { op: 'navireHostile' })];
  openPirateHail(get, set, { shipRef: o.navire.id, crewRef: o.equipage.id, ...(o.chef ? { chefRef: o.chef.id } : {}), nombre: o.equipage.nombre, label, ...(o.tributLivre ? { tributLivre: o.tributLivre } : {}) }, o.exigence === 'fouille');
  return [];
}

/** Interpellation du navire hostile (A5.3 #327) : séquence d'une SEULE étape de CHOIX — fuir / combattre, et se
 *  soumettre quand il exige de fouiller la cale (`fouille`) ; sa fermeture rend la main à la pile (`reprendreLaPile`). Le pillage
 *  (`pirate-pillage-pct`) et le tribut à Stromfels sont RAW-mués (MDG 15 l.148 décrit l'extorsion sans la
 *  chiffrer) → paramètre maison + choix joueur. */
function openPirateHail(get: Get, set: Set, b: SeaBoarding, fouille: boolean): void {
  patchSea(get, set, { boarding: b });
  openChoice(get, set, {
    title: b.label, icon: 'nautique/vent', purpose: 'test',
    id: 'merPiratesSommation', kind: 'merPiratesSommation', actorId: seaDecider(get), label: dataLabel(b.label),
    defaultChoice: 'fuir',
    options: [
      // MDG 13 l.362-370
      { key: 'fuir', label: t('opt.fuir'), detail: t('sv.detailFuir') },
      { key: 'combattre', label: t('opt.combattre'), detail: t('sv.detailCombattre') },
      ...(fouille ? [{ key: 'soumettre', label: t('opt.soumettre'), detail: t('sv.detailSoumettre', { pct: regle('pirate-pillage-pct', get().catalogue) }) }] : []),
    ],
  });
}

// ── Événements de bord (ch.15 l.132-236) — application MÉCANIQUE par `consequence` ──

/** Applique l'événement de bord `event` : le pose au jour (`noteEvent`), puis joue sa conséquence. MDG 15 l.134 */
function resolveBoardEvent(get: Get, set: Set, event: SeaEventDef, tiree: CascadeTableResult | null | undefined): void {
  // MDG 15 l.89, l.171
  const vessel = get().vessel;
  if (vessel?.modificateurs?.some((m) => m.jusqua === 'evenementDeBord')) set({ vessel: { ...vessel, modificateurs: modificateursApresUnEvenement(vessel.modificateurs) } });
  noteEvent(get, set, { source: { table: SEA_BOARD_EVENT_TABLE, id: event.id }, title: event.label, text: event.desc, ...(tiree ? { jet: { naturel: tiree.roll, effectif: tiree.die } } : {}) });
  if (!event.consequence) return;
  if (!event.infligeUsure || !vessel) {
    jouerFlowEntier(runFlow(get, set, event.consequence, event.label));
    return;
  }
  const avant = blessuresDeCoqueARestaurer(vessel, get().catalogue).current;
  cloturer(get, set, runFlow(get, set, event.consequence, event.label), [{ verbe: 'compterLUsure', avant }]);
}

/** Les Blessures que la coque du navire de campagne a perdues depuis `avant` comptent comme Usure. MDG 15 l.159 */
function compterLUsure(get: Get, set: Set, avant: number): void {
  const vessel = get().vessel;
  if (!vessel) return;
  const perte = avant - blessuresDeCoqueARestaurer(vessel, get().catalogue).current;
  if (perte > 0) set({ vessel: { ...vessel, usure: (vessel.usure ?? 0) + perte } });
}

/** Le navire HEURTE le péril `hazardId` (op `perilDeMer`) : Dégâts = Indice de Collision du péril + M du
 *  navire, puis la chance d'empêtrement ou d'Échouage que la donnée du péril porte, au dé du monde ; un
 *  modificateur du navire qui l'évite (`navireMod.evite`) l'écarte. Rend les lignes. MDG 13 l.446, l.471-499 ;
 *  MDG 15 l.151, l.172 */
export function heurterLePeril(get: Get, set: Set, coque: Combatant, hazardId: string): EntreeDuJournal[] {
  const hazard = garanti(findSeaHazard(hazardId, get().catalogue), hazardId, 'péril en mer');
  const evite = evitementDuPeril(get().vessel?.modificateurs, get().gameTime, hazard.id);
  if (evite) return [entreeSansObjet(coque, { op: 'perilDeMer', peril: hazard.id, evitePar: dataLabel(evite.label) })];
  garanti(get().travelPlan?.sea, hazardId, 'navire en mer');
  const eff = effectiveSeaM(get);
  // MDG 13 l.446/475-499
  const j = damageVesselHull(get, set, coque, hazard.ic + (eff.m ?? 1), { label: hazard.label });
  const [kind, cible, risque] = hazard.entangleChancePct != null
    ? [CHANCE_D_EMPETREMENT, hazard.entangleChancePct, t('step.empetrement')] as const // MDG 13 l.485
    : [CHANCE_D_ECHOUAGE, hazard.strandChancePct, t('step.echouage')] as const; // MDG 13 l.497, l.499
  if (cible != null) {
    pushStep(set, (rang) => worldStep({
      id: `${kind}-${rang}`, kind, worldOwner: true, icon: 'voyage/vague', label: stepDetail(dataLabel(hazard.label), risque), cible,
      verdict: { reussite: t('seuil.survient'), echec: t('seuil.evite') }, meta: { perilId: hazard.id, hullId: coque.id },
    }), accueilDuMonde);
  }
  return j;
}

/** La chance de l'étape `step` est tombée : son péril pose l'État `id` sur la coque heurtée. MDG 13 l.471-499 */
function subirLePeril(get: Get, set: Set, step: CascadeStep, id: typeof ECHOUE | typeof EMPETRE_NAVIRE): { applique: Applique } | undefined {
  const coque = coqueParId(get(), String(step.meta?.hullId));
  if (!step.result?.success || !coque || !get().travelPlan?.sea) return undefined;
  const perilId = String(step.meta?.perilId);
  const applique = poserLePerilSurLaCoque(get, set, coque, id, garanti(findSeaHazard(perilId, get().catalogue), perilId, 'péril en mer'));
  noteSeaLine(get, set, applique);
  return { applique };
}

const ECHOUE = 'echoue';
const EMPETRE_NAVIRE = 'empetre-navire';

/** Pose sur la coque de trajet `coque` l'État `id` du péril `peril`, qui en garde la source. MDG 13 l.473, l.485-491 */
function poserLePerilSurLaCoque(get: Get, set: Set, coque: Combatant, id: typeof ECHOUE | typeof EMPETRE_NAVIRE, peril: SeaHazardDef): Applique {
  const a = poserLEtat<string>(coque, id, 1, get().catalogue, { auteur: peril.id, source: { libelle: dataLabel(peril.label) } });
  set({ travelPlan: { ...get().travelPlan! } });
  return a;
}

/** Le péril que l'État `id` de la coque `coque` désigne ; `undefined` sans cet État. MDG 13 l.473, l.485-491 */
function perilDeLEtat(coque: Combatant, id: typeof ECHOUE | typeof EMPETRE_NAVIRE, cat: Catalogue): SeaHazardDef | undefined {
  const perilId = hasCondition(coque, id, cat) ? sourceDeLEtat(coque, id) : null;
  return perilId === null ? undefined : garanti(findSeaHazard(perilId, cat), perilId, 'péril de l’État du navire');
}

/** Le péril où la coque `coque` est empêtrée et les pénalités de sa Taille ; `undefined` si elle ne l'est pas.
 *  MDG 13 l.487-489 */
function empetrementDuNavire(coque: Combatant, cat: Catalogue): { peril: SeaHazardDef; penalite: { manDR: number; mMod: number } } | undefined {
  const peril = perilDeLEtat(coque, EMPETRE_NAVIRE, cat);
  return peril && { peril, penalite: penaliteDEmpetrement(peril, garanti(hullShipSize(coque, cat), coque.creatureId, 'Taille du navire empêtré')) };
}

/** Lève l'État `id` du péril de la coque de trajet. MDG 13 l.473, l.491 */
function leverLePerilDeLaCoque(get: Get, set: Set, id: typeof ECHOUE | typeof EMPETRE_NAVIRE, source: SourceDuFait): Applique {
  const a = retirerLEtat(get().travelPlan!.vehicle!, id, 'tous', get().catalogue, source);
  set({ travelPlan: { ...get().travelPlan! } });
  return a;
}

/** Un TOURBILLON aspire le navire à la périphérie de sa zone (op `perilDeMer`) : la crise d'évasion s'ouvre,
 *  nommée `label`. Rend les lignes. MDG 13 l.514-537 ; MDG 15 l.137, l.140 */
export function entrerDansLeTourbillon(get: Get, set: Set, whirlpoolId: string, label: string): EntreeDuJournal[] {
  const w = garanti(findWhirlpool(whirlpoolId, get().catalogue), whirlpoolId, 'tourbillon');
  garanti(get().travelPlan?.sea, whirlpoolId, 'navire en mer');
  patchSea(get, set, { crisis: { kind: 'tourbillon', label, whirlpoolId: w.id, need: w.evasion.drCible, progress: 0 } });
  // MDG 13 l.528
  return [entreeDeJalon({ flux: 'tourbillon', moment: 'ouverture', tourbillon: { id: w.id, nom: w.label }, cible: w.evasion.drCible })];
}

/** Le M du Tourbillon qui tient le navire, ou du Détroit qu'il traverse, tombe à 0 : l'un le lâche, l'autre ne pèse plus du
 *  jour ; `false` sans l'un ni l'autre. MDG 10 l.238-242 */
export function apaiserLeCourant(get: Get, set: Set): boolean {
  const tenu = get().travelPlan?.sea?.crisis?.kind === 'tourbillon';
  if (!tenu && !detroitTraverse(get)) return false;
  patchSea(get, set, tenu ? { crisis: undefined } : { detroitDuJour: 'apaise' });
  return true;
}

// ── Services PORTUAIRES (#30 — réparation, carénage, Améliorations, construction) ────────────────
// MDG 12 l.110-166 ; MDG 13 l.639-651 ; MDG 15 l.254

/** `minutes` de travaux passent au chantier, et le journal les compte. */
function passerLesTravaux(get: Get, minutes: number): EntreeDuJournal {
  get().avancerLeTemps(minutes);
  return entreeDeCompte({ flux: 'voyage', quoi: 'travaux', minutes });
}

/** Les jours `jours` du travail `label` du chantier, réparation ou pose : leurs dés tirés à la porte, ils passent
 *  (`passerLesTravaux`). MDG 15 l.254 ; MDG 12 l.232, l.295 */
function ouvrirLesTravaux(get: Get, set: Set, jours: Formula, label: PlayerText): void {
  const lie = lierLaSuite(get, set, { verbe: 'passerLesTravaux', duree: { tire: 'duree-des-travaux', de: jours }, label });
  if (lie !== MAIN_RENDUE) cloreLesTravaux(get, set, lie);
}

/** Les travaux d'une durée liée passent, au moins un jour. MDG 15 l.254 ; MDG 12 l.232, l.295 */
function cloreLesTravaux(get: Get, _set: Set, { duree }: Extract<Cloture, { verbe: 'passerLesTravaux' }>): void {
  const jours = Math.max(1, Math.round(valeurLiee(duree, garanti(referentDuNavire(get()), 'navire', 'référent du navire au chantier'))));
  get().ecrireAuJournal(passerLesTravaux(get, jours * MINUTES_PER_DAY));
}

/** Devis du CHANTIER naval d'un navire contre les bourses du groupe `party` (`refusDesPorteurs`) : réparation (ch.13 l.643 ;
 *  ch.12 l.295) et carénage (ch.13 l.150-159), avec le refus de chaque geste (`null` : le geste passe).
 *  SOURCE UNIQUE de `reparerAuPort`, `reparerParLeGroupe` (son réparateur et les pièces détachées de `party`),
 *  `portCareenVessel` et de l'écran du port. PUR. */
export interface DevisDeChantier {
  max: number; current: number; missing: number; lissage: boolean; reparationGold: number; refusReparation: RaisonDuRefus | null;
  /** Refus de la réparation par le groupe lui-même (`reparerParLeGroupe`), `null` : le geste passe. MDG 13 l.641 */
  refusReparationParLeGroupe: RaisonDuRefus | null;
  foulLevel: number; carenagePct: number; carenageGold: number; refusCarenage: RaisonDuRefus | null;
}

export function devisDeChantier(
  vessel: CampaignVessel, refusDuQuai: RaisonDuRefus | null, party: readonly Combatant[], porteurs: readonly Combatant[], cat: Catalogue = catalogueDuProcessus(),
): DevisDeChantier {
  const v = entreeDe('vehicles', vessel.vehicleId, cat);
  const { max, current, missing } = blessuresDeCoqueARestaurer(vessel, cat);
  const lissage = shipHasNavalTrait(vesselNavalTraits(vessel, cat), 'lissage');
  const reparationGold = Math.ceil(prixDeLaReparation(missing, lissage, cat));
  const foulLevel = vessel.fouling?.level ?? 0;
  const carenagePct = foulingEffects(foulLevel, cat).repairPctOfBase;
  const carenageGold = Math.ceil((v?.purchase?.price?.gold ?? 0) * (carenagePct / 100));
  return {
    max, current, missing, lissage, reparationGold, foulLevel, carenagePct, carenageGold,
    refusReparation: refusDuQuai ?? (missing <= 0 && !vessel.criticals?.length && !vessel.reparationTemporaire ? { motif: 'hullIntact' }
      : refusDesPorteurs(porteurs, toMoney({ gold: reparationGold }))),
    // MDG 13 l.641 ; MDG 15 l.306
    refusReparationParLeGroupe: refusDuQuai ?? (missing <= 0 && !vessel.reparationTemporaire ? { motif: 'aucuneBlessureARestaurer' }
      : !reparateurDuGroupe(party, cat) ? { motif: 'sansReparateurEnMer' }
      : missing > 0 && plafondDeLaReparationDuGroupe(vessel, party, cat) <= 0 ? { motif: 'sansPiecesDetachees', enc: piecesDeLaReparation(1, lissage, cat) }
      : null),
    refusCarenage: refusDuQuai ?? (foulLevel <= 0 && !modificateursAuCarenage(vessel.modificateurs).length ? { motif: 'hullClean' }
      : refusDesPorteurs(porteurs, toMoney({ gold: carenageGold }))),
  };
}

/** Ce que teste le constructeur naval du port, sans fiche. MDG 13 l.643 */
const METIER_DU_CONSTRUCTEUR_DE_NAVIRES: TestDesigne = { skill: { id: 'metier', spec: 'constructeur-de-navires' } };

const REPARATION_AU_PORT = 'mer-reparation-au-port';
const BLESSURES_REPAREES_AU_PORT = 'mer-reparation-au-port-blessures';
const DUREE_DE_LA_REPARATION_AU_PORT = 'mer-reparation-au-port-duree';

/** RÉPARATION au port : le constructeur local, ou celui de l'escale (`vessel.constructeurDEscale`), enchaîne les Tests de
 *  Métier (Constructeur de navires) jusqu'à la coque pleine (`poursuivreLaReparationAuPort`), sous le refus du devis ; sans
 *  Blessure perdue, le travail se conclut sans Test. MDG 13 l.641-643 ; MDG 12 l.297 ; MDG 15 l.254 */
export function reparerAuPort(get: Get, set: Set): void {
  const { vessel, catalogue: cat, party, pendingCascade, suspendedCascades } = get();
  if (!vessel) { refuserGeste(get, set, { motif: 'sansNavire' }); return; }
  if (!garanti(entreeDe('vehicles', vessel.vehicleId, cat), vessel.vehicleId, 'navire à réparer').hull) { refuserGeste(get, set, { motif: 'navireSansCoque' }); return; }
  if ([pendingCascade, ...suspendedCascades].some((p) => p?.participants.slice(p.cursor).some(
    (st) => st.kind === REPARATION_AU_PORT || st.kind === BLESSURES_REPAREES_AU_PORT || st.kind === DUREE_DE_LA_REPARATION_AU_PORT,
  ))) {
    refuserGeste(get, set, { motif: 'reparationEnCours' });
    return;
  }
  const devis = devisDeChantier(vessel, refusDeGesteAQuai(get()), party, porteursDeLaCotisation(get()), cat);
  if (devis.refusReparation) { refuserGeste(get, set, devis.refusReparation); return; }
  if (devis.missing <= 0) {
    const { applique, payee } = conclureLaReparationAuPort(get, set);
    get().ecrireAuJournal([...applique, ...(payee ? [passerLesTravaux(get, 60)] : [])]);
    return;
  }
  ouvrirUneReparation(get, set, REPARATIONS_AU_PORT(), REPARATION_AU_PORT, constructeurDuPort(vessel, cat), enjeuDeLaReparationAuPort(vessel, cat));
}

const REPARATIONS_AU_PORT = (): PlayerText => t('codex.fiche.reparationsAuPort');

/** Le constructeur naval qui répare `vessel` au port. MDG 13 l.643 ; MDG 15 l.254 */
const constructeurDuPort = (vessel: CampaignVessel, cat: Catalogue): Extract<PorteurDeReparation, { monde: string }> => ({
  monde: t('ecran.commerce.constructeur'), ligne: { test: METIER_DU_CONSTRUCTEUR_DE_NAVIRES, valeur: vessel.constructeurDEscale?.competence ?? reparationMaritime(cat).constructeurLocal },
});

/** MDG 13 l.643 ; MDG 15 l.254 */
const enjeuDeLaReparationAuPort = (vessel: CampaignVessel, cat: Catalogue): StakeRef => {
  const { woundsPerTest, testHours } = reparationMaritime(cat);
  const degats = formatDice(woundsPerTest.dice);
  return vessel.constructeurDEscale
    ? stakeRef('voyage', 'mer-reparation-par-le-constructeur-d-escale', { values: { degats } }, cat)
    : stakeRef('voyage', REPARATION_AU_PORT, { values: { degats, heures: formatDice(testHours.dice) } }, cat);
};

/** La suite de la réparation au port après l'étape `index` : un Test de plus tant que les dés de Blessures laissent la
 *  coque entamée, sinon le dé des heures de tous les Tests, ou la conclusion sur les jours du constructeur de l'escale.
 *  MDG 13 l.643 ; MDG 15 l.254 */
function poursuivreLaReparationAuPort(get: Get, set: Set, steps: readonly CascadeStep[], index: number): { applique?: Applique; insert?: BuiltCascadeStep[] } {
  const { catalogue: cat } = get();
  const vessel = garanti(get().vessel, 'navire', 'navire réparé au port');
  const faites = steps.slice(0, index + 1);
  const tests = faites.filter((s) => s.kind === REPARATION_AU_PORT && s.result);
  const restaurees = faites.reduce((n, s) => n + (s.kind === BLESSURES_REPAREES_AU_PORT ? s.de?.result?.total ?? 0 : 0), 0);
  if (restaurees < blessuresDeCoqueARestaurer(vessel, cat).missing) {
    return { insert: [garanti(etapeDeReparation(get, `${tests[0].id}-${tests.length}`, REPARATIONS_AU_PORT(), REPARATION_AU_PORT, constructeurDuPort(vessel, cat), enjeuDeLaReparationAuPort(vessel, cat)), REPARATION_AU_PORT, 'Test du constructeur du port')] };
  }
  const { constructeurDEscale } = vessel;
  if (constructeurDEscale) {
    const { applique, payee } = conclureLaReparationAuPort(get, set);
    if (payee) ouvrirLesTravaux(get, set, constructeurDEscale.duree, REPARATIONS_AU_PORT());
    return { applique };
  }
  const { dice } = reparationMaritime(cat).testHours;
  return { insert: [garanti(dieStep({
    id: `${tests[0].id}-duree`, kind: DUREE_DE_LA_REPARATION_AU_PORT, worldOwner: true, icon: 'voyage/reparer',
    label: t('sv.reparationDuGroupeDuree'), spec: { ...dice, n: dice.n * tests.length }, unite: 'h',
  }), DUREE_DE_LA_REPARATION_AU_PORT, 'dé des heures de la réparation au port')] };
}

/** La réparation au port se conclut : elle se paie, la coque est pleine, les Critiques notés en voyage et la réparation
 *  temporaire partent ; `payee` dit si les bourses la couvrent. MDG 13 l.641-643 ; MDG 12 l.297 */
function conclureLaReparationAuPort(get: Get, set: Set): { applique: Applique; payee: boolean } {
  const vessel = garanti(get().vessel, 'navire', 'navire réparé au port');
  const source = { libelle: REPARATIONS_AU_PORT() };
  const { missing, reparationGold } = devisDeChantier(vessel, null, get().party, porteursDeLaCotisation(get()), get().catalogue);
  const prix = toMoney({ gold: reparationGold });
  const debits = reparationGold > 0 ? payFromGroup(get, set, prix, { motif: 'navire' }) : {};
  if (!debits) return { applique: [entreeDeRefus({ motif: 'bourseInsuffisante', cout: prix })], payee: false };
  const soin = missing > 0 ? appliquerAuNavire(get, set, { type: 'ops', on: 'navire', ops: [{ op: 'heal', amount: missing }] }, {
    idNeuf: get().forgerUnId, auteurId: null, label: source.libelle,
  }) : [];
  const levees = [...fixerLesCritiquesDuNavire(get, set, garanti(get().vessel, 'navire', 'navire réparé au port'), []), ...leverLaReparationTemporaire(get, set, source)];
  return { applique: [...soin, ...levees, ...faitsDuMouvement(get(), debits, -1, source)], payee: true };
}

/** Le lot de cale `l` est-il des pièces détachées de navire : sa marchandise déclare `shipParts`.
 *  MDG 15 l.418, l.434 ; MDG 14 l.283 */
const lotDePieces = (lot: CargoLot, cat: Catalogue): boolean => findCargoById(lot.cargoId, cat)?.shipParts === true;

/** Enc de pièces détachées de navire du groupe : en cale (`CargoLot.enc`) et sur les héros (`shipParts`).
 *  MDG 14 l.283 ; MDG 15 l.418, l.434 */
export function encDePiecesDetachees(
  vessel: Pick<CampaignVessel, 'cargo'>, party: readonly Combatant[], cat: Catalogue = catalogueDuProcessus(),
): number {
  return (vessel.cargo ?? []).filter((lot) => lotDePieces(lot, cat)).reduce((s, l) => s + l.enc, 0) + encDeLaCapacite(party, 'shipParts');
}

/** Débite `enc` Enc de pièces détachées, la cale d'abord, puis les héros (`consommerLaCapacite`) ; rend le navire, le groupe
 *  et le fait de ce que chaque héros perd, sous `source`, ou `null` si le groupe ne les a pas. MDG 15 l.306 */
export function debiterPiecesDetachees(
  vessel: CampaignVessel, party: readonly Combatant[], enc: number, source: SourceDuFait, cat: Catalogue = catalogueDuProcessus(),
): { vessel: CampaignVessel; party: Combatant[]; faits: Applique } | null {
  if (enc > encDePiecesDetachees(vessel, party, cat)) return null;
  let cargo = vessel.cargo ?? [];
  let reste = enc;
  for (const id of new Set(cargo.filter((lot) => lotDePieces(lot, cat)).map((l) => l.cargoId))) {
    if (reste <= 0) break;
    const retrait = removeCargo(cargo, id, reste);
    cargo = retrait.lots;
    reste -= retrait.removed;
  }
  const porteurs = reste > 0 ? structuredClone([...party]) : [...party];
  const faits: Applique = [];
  consommerLaCapacite(porteurs, 'shipParts', reste, faits, source, cat);
  return { party: porteurs, vessel: reste < enc ? { ...vessel, cargo } : vessel, faits };
}

/** Blessures que la réparation par le groupe peut restaurer à `vessel` : au plus les manquantes et ce que paient les
 *  pièces détachées du groupe (`encDePiecesDetachees`). MDG 15 l.306 ; MDG 12 l.297 */
function plafondDeLaReparationDuGroupe(vessel: CampaignVessel, party: readonly Combatant[], cat: Catalogue): number {
  const lissage = shipHasNavalTrait(vesselNavalTraits(vessel, cat), 'lissage');
  return Math.min(blessuresDeCoqueARestaurer(vessel, cat).missing, blessuresPayeesParLesPieces(encDePiecesDetachees(vessel, party, cat), lissage, cat));
}

const CONSTRUCTION_DE_BATEAUX = 'construction-de-bateaux';

/** Les Tests de Métier au choix de qui répare un bateau, de fleuve ou de mer. LDB 12 l.187-200 ; MDG 13 l.641 ; MSRC 7 l.109 */
function voiesDuConstructeur(fluvial: boolean, cat: Catalogue): VoieDuTest[] {
  const malus = fluvial ? navigationFluviale(cat).permanentRepairCarpenterPenalty : reparationMaritime(cat).charpentierMalus;
  return [
    { test: { skill: { id: 'metier', spec: fluvial ? CONSTRUCTION_DE_BATEAUX : 'constructeur-de-navires' } } },
    { test: { skill: { id: 'metier', spec: 'charpentier' } }, ...(malus ? { surLaCible: [{
      label: t(fluvial ? 'fleuve.malusDuCharpentier' : 'sv.malusDuCharpentier'), famille: 'circonstance', value: malus,
      ref: RULE_REF[fluvial ? 'reparer-des-bateaux' : 'reparer-les-navires'],
    }] } : {}) },
  ];
}

/** Le groupe qui répare par l'un des Tests `voies` ; `null` : personne ne peut le tenter. */
const reparateurParmi = (party: readonly Combatant[], voies: VoieDuTest[], cat: Catalogue): ReparationDuGroupe | null =>
  (party.some((h) => voies.some((v) => peutTenter(h, { ...v.test, contexte: 'reparation' }, cat))) ? { groupe: { membres: party }, test: voies } : null);

/** Le groupe qui répare un navire de mer. MDG 13 l.641 */
const reparateurDuGroupe = (party: readonly Combatant[], cat: Catalogue = catalogueDuProcessus()): ReparationDuGroupe | null =>
  reparateurParmi(party, voiesDuConstructeur(false, cat), cat);

/** La réparation par le groupe : ses membres, et les Tests de Métier au choix. */
type ReparationDuGroupe = { groupe: GroupeDuTest; test: VoieDuTest[]; monde?: never };

type PorteurDeReparation =
  | ReparationDuGroupe
  | { monde: string; groupe?: never; ligne: { test: RollRequest['test']; valeur: number } };

/** Le Test de réparation `id`, de genre `kind`, tenu par `porteur`, sous le titre `titre` de son chantier. */
function etapeDeReparation(
  get: Get, id: string, titre: PlayerText, kind: GenreDEtape, porteur: PorteurDeReparation, stake: StakeRef, meta?: CascadeStepMeta,
): BuiltCascadeStep | undefined {
  return monoStep({
    ...porteur, id, kind, icon: 'voyage/reparer', contexte: 'reparation',
    label: composeRollLabel(undefined, titre, porteur.monde ? porteur.ligne.test : {}, get().catalogue),
    difficulty: DIFFICULTE_PAR_DEFAUT, stake, meta,
  }, get().catalogue);
}

function ouvrirUneReparation(
  get: Get, set: Set, titre: PlayerText, kind: GenreDEtape, porteur: PorteurDeReparation,
  stake: StakeRef, meta?: CascadeStepMeta,
): void {
  const st = etapeDeReparation(get, idDansLaSequence(get, kind, 'test'), titre, kind, porteur, stake, meta);
  if (!st) return;
  const sequence = { title: titre, icon: 'voyage/reparer' as const, purpose: 'test' as const, steps: [st] };
  // Le curseur résout le Test d'un artisan IA et les dés qu'insère sa réussite reviennent au siège du monde.
  if (kind === TEST_DE_REPARATION_PERMANENTE) startCascade(get, set, sequence);
  else openSequence(get, set, sequence);
}

/** RÉPARATION par le groupe au chantier : UN Test de Métier de son réparateur (`reparateurDuGroupe`), sous le refus du
 *  devis ; l'issue se joue à l'applier `mer-reparation-du-groupe`. MDG 13 l.641-643 */
export function reparerParLeGroupe(get: Get, set: Set): void {
  const vessel = get().vessel;
  if (!vessel) { refuserGeste(get, set, { motif: 'sansNavire' }); return; }
  if (!garanti(entreeDe('vehicles', vessel.vehicleId, get().catalogue), vessel.vehicleId, 'navire à réparer').hull) { refuserGeste(get, set, { motif: 'navireSansCoque' }); return; }
  if (accosteEnToutLieu(vessel, get().catalogue)) return reparerPourDeBon(get, set, 'groupe');
  const party = get().party;
  const devis = devisDeChantier(vessel, refusDeGesteAQuai(get()), party, porteursDeLaCotisation(get()), get().catalogue);
  if (devis.refusReparationParLeGroupe) { refuserGeste(get, set, devis.refusReparationParLeGroupe); return; }
  const reparateur = garanti(reparateurDuGroupe(party, get().catalogue), 'groupe', 'réparateur du navire');
  const plafond = plafondDeLaReparationDuGroupe(vessel, party, get().catalogue);
  const stake = devis.missing > 0
    ? stakeRef('voyage', 'mer-reparation-du-groupe', { values: { plafond } }, get().catalogue)
    : stakeRef('voyage', 'mer-reparation-du-groupe-permanente', undefined, get().catalogue);
  ouvrirUneReparation(get, set, t('sv.reparationDuGroupe'), 'mer-reparation-du-groupe', reparateur, stake);
}

type DeDeReparation = { kind: GenreDEtape; tirage: Tirage; mod?: number };

/** MDG 13 l.643 ; MSRC 7 l.111 ; EDOC 07 l.353 */
function desDeReparation(
  step: CascadeStep, duree?: DeDeReparation, degats?: DeDeReparation & { label: PlayerText },
): BuiltCascadeStep[] {
  const de = ({ kind, tirage, mod }: DeDeReparation, label: PlayerText, unite?: string) => dieStep({
    id: `${step.id}-${kind}`, kind, worldOwner: true, icon: 'voyage/reparer', label, spec: { ...tirage.dice }, mod, unite, meta: step.meta,
  });
  return [
    ...(degats ? [de(degats, degats.label)] : []),
    ...(duree ? [de(duree, t('sv.reparationDuGroupeDuree'), 'h')] : []),
  ].filter((x): x is BuiltCascadeStep => !!x);
}

/** Blessures `tirees` de la réparation par le groupe, au plus les manquantes et ce que paient les pièces détachées du
 *  groupe (`encDePiecesDetachees`), qu'elle consomme, la cale d'abord, puis les héros dans l'ordre du groupe ; la
 *  réparation temporaire est levée, les Critiques restent. Rend les faits des pièces prises aux héros, des Blessures
 *  restaurées et de la levée.
 *  MDG 13 l.641-643 ; MDG 15 l.306, l.418 ; MDG 12 l.297 */
function reparerLaCoqueParLeGroupe(get: Get, set: Set, tirees: number): Applique {
  const vessel = garanti(get().vessel, 'navire', 'navire réparé au chantier');
  const cat = get().catalogue;
  const lissage = shipHasNavalTrait(vesselNavalTraits(vessel, cat), 'lissage');
  const party = get().party;
  const n = Math.min(tirees, plafondDeLaReparationDuGroupe(vessel, party, get().catalogue));
  const enc = piecesDeLaReparation(n, lissage, get().catalogue);
  const libelle = t('sv.reparationDuGroupeBlessures');
  const debit = garanti(debiterPiecesDetachees(vessel, party, enc, { libelle }, cat), enc, 'pièces de la réparation plafonnée');
  set({ party: debit.party, vessel: debit.vessel });
  const soin = n > 0 ? appliquerAuNavire(get, set, { type: 'ops', on: 'navire', ops: [{ op: 'heal', amount: n }] }, {
    idNeuf: get().forgerUnId, auteurId: null, label: libelle,
  }) : [];
  return [...debit.faits, ...soin, ...leverLaReparationTemporaire(get, set, { libelle })];
}

type VoieDeReparation = 'constructeur' | 'groupe';

/** Ce que le chantier d'un lieu répare pour de bon et à quel prix : la cale sèche du fleuve, l'atelier d'un appareil. MSRC 7 l.109-111 ;
 *  EDOC 07 l.351-355 */
interface BaremeDeReparation {
  nom: PlayerText;
  confier: PlayerText;
  nomDeLArtisan: PlayerText;
  installations: InstallationsDuLieu;
  artisan: TestDesigne;
  voiesDuGroupe: VoieDuTest[];
  personneDuGroupe: RaisonDuRefus;
  tarif: number;
  degats: Tirage;
  plusLesDR: boolean;
  /** Le dé des heures d'une réussite, ou les minutes de chaque essai. */
  duree: Tirage | { minutes: number };
  repareLesCritiques: boolean;
  enjeux: Record<VoieDeReparation | 'permanente', string>;
}
interface ChantierDuLieu { vessel: CampaignVessel; escale: string; bareme: BaremeDeReparation }

/** Le barème du navire `vessel` au lieu `lieu` : celui de sa table de coque (`reparations.chantier`), sinon la cale sèche du fleuve ;
 *  `undefined` où rien ne le répare. PUR. MSRC 7 l.109-111 ; EDOC 07 l.351-355 */
function baremeDeReparation(s: Jeu, vessel: CampaignVessel, lieu: MapPlace, cat: Catalogue): BaremeDeReparation | undefined {
  const appareil = tableDeLaCoque({ creatureId: vessel.vehicleId, voie: undefined }, cat)?.reparations?.chantier;
  if (appareil) {
    const { minutes, blessures, artisan, tarif, ...sujet } = appareil;
    const test = designeGaranti(sujet, vessel.vehicleId);
    return villeQuiCommerce(lieu, conditionCtxDe(s), cat) ? {
      nom: t('sv.reparationDuGroupe'), confier: t('chantier.confierALArtisan'), nomDeLArtisan: t('chantier.artisan'), installations: { constructeur: artisan, materiauxPourLeGroupe: true },
      artisan: test, voiesDuGroupe: [{ test }], personneDuGroupe: refusPersonneNePeutTenter(test),
      tarif, degats: blessures, plusLesDR: true, duree: { minutes }, repareLesCritiques: true,
      enjeux: { constructeur: 'appareil-reparation-par-l-artisan', groupe: 'appareil-reparation-par-le-groupe', permanente: 'appareil-reparation-permanente' },
    } : undefined;
  }
  const installations = caleSecheDuLieu(lieu);
  if (!installations || !estBateauFluvial(vessel, cat)) return undefined;
  const { permanentRepairGoldPerDamage, permanentRepairWounds, permanentRepairHours } = navigationFluviale(cat);
  return {
    nom: t('fleuve.caleSeche'), confier: t('fleuve.reparerParLeConstructeur'), nomDeLArtisan: t('ecran.commerce.constructeur'), installations,
    artisan: { skill: { id: 'metier', spec: CONSTRUCTION_DE_BATEAUX } }, voiesDuGroupe: voiesDuConstructeur(true, cat), personneDuGroupe: { motif: 'sansReparateur' },
    tarif: permanentRepairGoldPerDamage, degats: permanentRepairWounds, plusLesDR: false, duree: permanentRepairHours, repareLesCritiques: false,
    enjeux: { constructeur: 'fleuve-reparation-par-le-constructeur', groupe: 'fleuve-reparation-par-le-groupe', permanente: 'fleuve-reparation-permanente' },
  };
}

/** Le chantier où le navire de campagne est posé, au lieu du groupe. PUR. */
function chantierDuLieu(s: Jeu, cat: Catalogue): ChantierDuLieu | undefined {
  const { vessel } = s;
  const lieu = lieuDuGroupe(s);
  if (!vessel || !lieu || refusAQuai(s)) return undefined;
  const bareme = baremeDeReparation(s, vessel, lieu, cat);
  return bareme && { vessel, escale: lieu.id, bareme };
}

/** Le devis d'une réparation permanente : des Blessures rafistolées comptent comme perdues. MSRC 7 l.109-111 ; EDOC 07 l.351-355 ;
 *  DPG 28 l.25 */
function devisDeReparationPermanente(
  s: Jeu, { vessel, bareme }: ChantierDuLieu, voie: VoieDeReparation,
  accord: { plafond: number; tarif: number } | undefined, cat: Catalogue,
) {
  const { current, missing: perdues } = blessuresDeCoqueARestaurer(vessel, cat);
  const rafistolees = Math.min(vessel.blessuresRafistolees ?? 0, current);
  const missing = perdues + rafistolees;
  const tarif = accord?.tarif ?? (voie === 'constructeur' ? bareme.tarif : 0);
  const limite = Math.max(0, Math.min(missing, accord?.plafond ?? missing));
  const plafond = tarif > 0 && limite > 0
    ? Math.min(limite, Math.floor(toBrass(bourseDeLaCotisation(s)) / toBrass(toMoney({ gold: tarif }))))
    : limite;
  const { constructeur: valeur, materiauxPourLeGroupe } = bareme.installations;
  const porteur: PorteurDeReparation | null = voie === 'constructeur'
    ? valeur === undefined ? null : { monde: bareme.nomDeLArtisan, ligne: { test: bareme.artisan, valeur } }
    : materiauxPourLeGroupe ? reparateurParmi(s.party, bareme.voiesDuGroupe, cat) : null;
  const refus: RaisonDuRefus | null = !porteur
    ? voie === 'constructeur' ? { motif: 'sansConstructeur' } : materiauxPourLeGroupe ? bareme.personneDuGroupe : { motif: 'sansMateriaux' }
    : !accord && missing <= 0 && !vessel.reparationTemporaire && !(bareme.repareLesCritiques && vessel.criticals?.length) ? { motif: 'aucuneBlessureARestaurer' }
    : !accord && limite > 0 && plafond <= 0 ? { motif: 'bourseInsuffisante', cout: toMoney({ gold: tarif }) }
    : null;
  return { perdues, rafistolees, missing, plafond, tarif, porteur, refus };
}

/** Ce que le chantier du lieu offre au navire de campagne ; `null` : il n'y en a pas. PUR. MSRC 7 l.109-111 ; EDOC 07 l.351-355 */
export function chantierEnVue(s: Jeu, cat: Catalogue): { nom: PlayerText; offres: { voie: VoieDeReparation; libelle: PlayerText; refus: RaisonDuRefus | null }[] } | null {
  const chantier = chantierDuLieu(s, cat);
  if (!chantier) return null;
  const { nom, confier, installations } = chantier.bareme;
  const voies: { voie: VoieDeReparation; libelle: PlayerText }[] = [
    ...(installations.constructeur !== undefined ? [{ voie: 'constructeur' as const, libelle: confier }] : []),
    ...(installations.materiauxPourLeGroupe ? [{ voie: 'groupe' as const, libelle: t('chantier.reparerParLeGroupe') }] : []),
  ];
  return { nom, offres: voies.map((v) => ({ ...v, refus: devisDeReparationPermanente(s, chantier, v.voie, undefined, cat).refus })) };
}

const TEST_DE_REPARATION_PERMANENTE = 'reparation-permanente';
const DEGATS_DE_REPARATION_PERMANENTE = 'reparation-permanente-degats';
const DUREE_DE_REPARATION_PERMANENTE = 'reparation-permanente-duree';
const REPARATION_PERMANENTE: readonly string[] = [TEST_DE_REPARATION_PERMANENTE, DEGATS_DE_REPARATION_PERMANENTE, DUREE_DE_REPARATION_PERMANENTE];

/** MSRC 7 l.109-111 ; EDOC 07 l.351-355 */
function reparerPourDeBon(get: Get, set: Set, voie: VoieDeReparation): void {
  const s = get();
  const chantier = chantierDuLieu(s, s.catalogue);
  if (!chantier) {
    refuserGeste(get, set, refusAQuai(s) ?? { motif: s.vessel && estUnAeronef(s.vessel.vehicleId, s.catalogue) ? 'sansAtelierDAppareil' : 'sansCaleSeche' });
    return;
  }
  if ([s.pendingCascade, ...s.suspendedCascades].some((p) => p?.participants.slice(p.cursor).some((st) => REPARATION_PERMANENTE.includes(st.kind)))) {
    refuserGeste(get, set, { motif: 'reparationEnCours' });
    return;
  }
  const devis = devisDeReparationPermanente(s, chantier, voie, undefined, s.catalogue);
  if (devis.refus) { refuserGeste(get, set, devis.refus); return; }
  const { vessel, escale, bareme } = chantier;
  const porteur = garanti(devis.porteur, voie, 'réparateur au chantier');
  const stake = stakeRef('voyage', bareme.enjeux[devis.missing <= 0 ? 'permanente' : voie], { values: {
    degats: formatDice(bareme.degats.dice), plafond: devis.plafond, tarif: devis.tarif,
    ...('minutes' in bareme.duree ? { minutes: bareme.duree.minutes } : { heures: formatDice(bareme.duree.dice) }),
  } }, s.catalogue);
  ouvrirUneReparation(get, set, bareme.nom, TEST_DE_REPARATION_PERMANENTE, porteur, stake, {
    vesselUid: vessel.uid, escale, plafondReparation: devis.plafond, tarifReparation: devis.tarif,
    ...(porteur.monde ? { constructeur: porteur.ligne.valeur } : {}),
  });
}

function chantierDeLaReparation(s: Jeu, step: CascadeStep, cat: Catalogue): ChantierDuLieu | undefined {
  const chantier = chantierDuLieu(s, cat);
  if (!chantier || chantier.vessel.uid !== step.meta?.vesselUid || chantier.escale !== step.meta.escale) return undefined;
  const { constructeur, artisanId, specialiteReparation } = step.meta;
  const { installations, voiesDuGroupe } = chantier.bareme;
  if (constructeur !== undefined) return installations.constructeur === constructeur ? chantier : undefined;
  const artisan = installations.materiauxPourLeGroupe && s.party.find((hero) => hero.id === artisanId);
  return artisan && voiesDuGroupe.some(({ test }) => test.skill?.spec === specialiteReparation && peutTenter(artisan, { ...test, contexte: 'reparation' }, cat)) ? chantier : undefined;
}

/** L'artisan de l'étape `step` et sa Spécialisation, tels que ses dés les portent (`minutesDeLaReparation`). */
const artisanDe = (step: CascadeStep): CascadeStepMeta => ({ artisanId: step.actorId, specialiteReparation: step.teste?.skill?.spec });

/** Les minutes que prennent les `minutes` nominales de la réparation que porte `step`, à l'allure de son artisan
 *  (`diviseurDeReparation`). CRB 021 l.688 */
function minutesDeLaReparation(s: Jeu, step: CascadeStep, minutes: number, cat: Catalogue): number {
  const { artisanId, specialiteReparation } = step.meta ?? {};
  const artisan = s.party.find((h) => h.id === artisanId);
  const allure = artisan && typeof specialiteReparation === 'string' ? diviseurDeReparation(artisan, { id: 'metier', spec: specialiteReparation }, cat) : 1;
  return minutes / allure;
}

/** La réparation permanente se conclut : elle rend les Blessures perdues, puis les rafistolées, pour de bon, et se paie. MSRC 7 l.109-111 ;
 *  EDOC 07 l.351-355 ; DPG 28 l.25 */
const acheverLaReparationPermanente: CascadeApplier = (get, set, step, _hero, { steps, index }) => {
  const s = get();
  const chantier = chantierDeLaReparation(s, step, s.catalogue);
  const degats = step.kind === DEGATS_DE_REPARATION_PERMANENTE ? step : steps[index - 1];
  const tirees = degats?.kind === DEGATS_DE_REPARATION_PERMANENTE ? degats.de?.result?.total : undefined;
  const { constructeur, plafondReparation, tarifReparation } = step.meta ?? {};
  if (!chantier || tirees === undefined || typeof plafondReparation !== 'number' || typeof tarifReparation !== 'number') {
    return { applique: [entreeDeRefus({ motif: 'chantierInterrompu' })] };
  }
  const { nom, duree, repareLesCritiques } = chantier.bareme;
  const source = { libelle: nom };
  const voie = constructeur === undefined ? 'groupe' : 'constructeur';
  const devis = devisDeReparationPermanente(s, chantier, voie, { plafond: plafondReparation, tarif: tarifReparation }, s.catalogue);
  if (devis.refus) return { applique: [entreeDeRefus(devis.refus)] };
  const n = Math.max(0, Math.min(tirees, devis.plafond));
  const rendues = Math.min(n, devis.perdues);
  const prix = toMoney({ gold: n * devis.tarif });
  const debits = prix.gold > 0 ? payFromGroup(get, set, prix, { motif: 'navire' }) : {};
  if (!debits) return { applique: [entreeDeRefus({ motif: 'bourseInsuffisante', cout: prix })] };
  const permanente = n > 0 || plafondReparation === 0 || devis.tarif === 0;
  const soin = rendues > 0 ? appliquerAuNavire(get, set, { type: 'ops', on: 'navire', ops: [{ op: 'heal', amount: rendues }] }, {
    idNeuf: get().forgerUnId, auteurId: null, label: nom,
  }) : [];
  const critiques = permanente && repareLesCritiques ? fixerLesCritiquesDuNavire(get, set, {
    ...garanti(get().vessel, 'navire', 'navire réparé au chantier'), blessuresRafistolees: devis.rafistolees - (n - rendues) || undefined,
  }, []) : [];
  const levee = permanente ? leverLaReparationTemporaire(get, set, source) : [];
  const travaux = 'minutes' in duree ? [passerLesTravaux(get, minutesDeLaReparation(s, step, duree.minutes, s.catalogue))] : [];
  if (step.kind === DUREE_DE_REPARATION_PERMANENTE) get().avancerLeTemps(minutesDeLaReparation(s, step, garanti(step.de?.result, step.id, 'dé des heures').total * 60, s.catalogue));
  const refus = permanente ? [] : [entreeDeRefus(devis.missing > 0
    ? { motif: 'bourseInsuffisante', cout: toMoney({ gold: devis.tarif }) } : { motif: 'aucuneBlessureARestaurer' })];
  return { applique: [...refus, ...soin, ...critiques, ...levee, ...faitsDuMouvement(get(), debits, -1, source), ...travaux] };
};

/** CARÉNAGE en cale sèche (Salissures, ch.13 l.150-159) : « pour récurer un bateau de Taille Moyenne ou
 *  plus, il doit être emmené dans une cale sèche » — coût = % du coût de base par NIVEAU (colonne
 *  Réparation du tableau). Lève aussi les modificateurs « jusqu'au carénage » (`modificateursAuCarenage`). */
export function portCareenVessel(get: Get, set: Set): EntreeDuJournal[] {
  const vessel = get().vessel;
  if (!vessel) { refuserGeste(get, set, { motif: 'sansNavire' }); return []; }
  const devis = devisDeChantier(vessel, refusDeGesteAQuai(get()), get().party, porteursDeLaCotisation(get()), get().catalogue);
  if (devis.refusCarenage) { refuserGeste(get, set, devis.refusCarenage); return []; }
  const cost = toMoney({ gold: devis.carenageGold });
  const debits = devis.carenageGold > 0 ? garanti(payFromGroup(get, set, cost, { motif: 'navire' }), vessel.vehicleId, 'débit du carénage que le devis couvre') : {};
  set({ vessel: { ...vessel, fouling: { ...vessel.fouling, level: 0 }, modificateurs: (vessel.modificateurs ?? []).filter((m) => m.jusqua !== 'carenage') } }); // MDG 15 l.152
  const coque = garanti(navireVise(get())?.coque, vessel.vehicleId, 'coque du navire caréné');
  const source = { libelle: t('fleuve.caleSeche') };
  return [
    ...(devis.foulLevel > 0 ? [entreeDeFait(coque, faitDeJauge(coque, 'salissures', -devis.foulLevel, 0), source)] : []),
    ...faitsDuMouvement(get(), debits, -1, source),
  ];
}

/** Devis de POSE d'une Amélioration navale (MDG 12 l.197-366 ; MSRC 12 l.21-25, l.54-135) : coût et poids
 *  (`installCost`), durée en jours (`duree`, tirée à la porte), et refus (`null` : la pose passe) contre les bourses
 *  de `porteurs` (`refusDesPorteurs`) et le port `portRef` (`MapPlace.port.ref`, `naval-ports.json`). SOURCE UNIQUE de
 *  `installerLAmelioration` et de l'écran du port. PUR. MDG 15 l.254 ; MDG 12 l.232 */
export type DevisDAmelioration = { traitId: string; label: string; enc: number | null } & ({ refus: null; gold: number; duree: Formula } | { refus: RaisonDuRefus; gold: number | null; duree: Formula | null });

export function devisDAmelioration(vessel: CampaignVessel | null, traitId: string, units: number, porteurs: readonly Combatant[], refusDuQuai: RaisonDuRefus | null, portRef: string | undefined, cat: Catalogue = catalogueDuProcessus()): DevisDAmelioration {
  const v = vessel ? entreeDe('vehicles', vessel.vehicleId, cat) : undefined;
  const entry = entreeDe('navalTraits', traitId, cat);
  const label = entry?.label ?? traitId;
  if (!vessel || !v?.ship || !entry) return { traitId, label, gold: null, enc: null, duree: null, refus: { motif: 'upgradeNotFound' } };
  if (entry.kind !== 'amelioration') return { traitId, label, gold: null, enc: null, duree: null, refus: { motif: 'upgradeIsTrait', amelioration: { id: traitId } } };
  if (!entry.install) return { traitId, label, gold: null, enc: null, duree: null, refus: { motif: 'upgradeNoPrice', amelioration: { id: traitId } } };
  const coque = { id: v.id, voies: v.voies, ship: v.ship };
  const { gold, enc } = installCost(entry.install, coque, units, cat);
  const duree: Formula = vessel.constructeurDEscale?.duree
    ?? (entry.install.jours && installAmount(entry.install.jours, coque, 1, entry.install.voie?.id, cat))
    ?? reparationMaritime(cat).joursDePose;
  if (gold == null) return { traitId, label, gold, enc, duree, refus: { motif: 'upgradeEmbedded', amelioration: { id: traitId } } };
  if (entry.install.chantierSpecialise && !(portRef && entreeDe('navalPorts', portRef, cat)?.chantierNavalSpecialise)) return { traitId, label, gold, enc, duree, refus: { motif: 'upgradeNeedsShipyard', amelioration: { id: traitId } } };
  if (refusDuQuai) return { traitId, label, gold, enc, duree, refus: refusDuQuai };
  const refus = refusDesPorteurs(porteurs, toMoney({ gold }));
  return refus ? { traitId, label, gold, enc, duree, refus } : { traitId, label, gold, enc, duree, refus: null };
}

/** Améliorations proposées au chantier : celles à pose chiffrée que le navire ne porte pas encore, chacune
 *  avec son devis (une unité). */
export function ameliorationsAuChantier(vessel: CampaignVessel, porteurs: readonly Combatant[], refusDuQuai: RaisonDuRefus | null, portRef: string | undefined, cat: Catalogue = catalogueDuProcessus()): DevisDAmelioration[] {
  const owned = new Set((vessel.upgrades ?? []).map((u) => u.id));
  return collectionDuCatalogue('navalTraits', cat)
    .filter((tr) => tr.kind === 'amelioration' && tr.install && !owned.has(tr.id))
    .map((tr) => devisDAmelioration(vessel, tr.id, 1, porteurs, refusDuQuai, portRef, cat))
    .filter((d) => d.gold != null);
}

/** POSE d'une Amélioration navale : le refus de `devisDAmelioration` tombe avant tout débit ; la réf rejoint
 *  `vessel.upgrades` (recopiée sur la coque à chaque départ), et les jours de la pose passent. `units` = cabines
 *  multiples, etc. Les jours se tirent à la porte (`ouvrirLesTravaux`). MDG 12 l.232 ; MDG 12 l.295 ; MDG 15 l.254 */
export function installerLAmelioration(get: Get, set: Set, traitId: string, units = 1): void {
  const s = get();
  const { vessel } = s;
  const ici = lieuDuGroupe(s);
  const port = ici && portDuLieu(ici, conditionCtxDe(s));
  const refusDuQuai = port ? refusAQuai(s) : refusDeGesteAQuai(s);
  const devis = devisDAmelioration(vessel, traitId, units, porteursDeLaCotisation(s), refusDuQuai, port?.ref, get().catalogue);
  if (devis.refus !== null) { refuserGeste(get, set, devis.refus); return; }
  const navire = garanti(vessel, 'vessel', 'navire du devis d’Amélioration');
  const { gold, label } = devis;
  const debits = garanti(payFromGroup(get, set, toMoney({ gold }), { motif: 'navire' }), traitId, 'débit de l’Amélioration que le devis couvre');
  set({ vessel: { ...navire, upgrades: [...(navire.upgrades ?? []), { id: traitId, ...(units > 1 ? { value: units } : {}) }] } });
  const coque = garanti(navireVise(get())?.coque, navire.vehicleId, 'coque du navire amélioré');
  get().ecrireAuJournal([
    entreeDeFait(coque, faitDAmelioration(coque, { id: traitId, nom: label }, units)),
    ...faitsDuMouvement(get(), debits, -1, { libelle: dataLabel(label) }),
  ]);
  ouvrirLesTravaux(get, set, devis.duree, dataLabel(label));
}

// ── Événements de PORT (ch.15 l.127-129 + l.239-263) ─────────────────────────────────────────────

/** Permission de faire RELÂCHE À TERRE en attente de CHOIX joueur (MDG 15 l.245), posée à l'accostage
 *  AVANT le tirage de l'événement de port — `trancherLaRelache` tranche puis enchaîne l'accostage
 *  (`finalizePortArrivalTo`) au lieu `to`. */
export interface PendingShoreLeave {
  to: MapPlace;
}

/** Ouvre le PORT d'un lieu (arrivée en mer OU Effet scripté `openPort`) — SOURCE UNIQUE : avec un Port en fonction
 *  (`portDuLieu`) → relâche à terre en attente de décision (`pendingShoreLeave`, MDG 15 l.245) ; sans lui → résout
 *  directement (rien à jouer) et le groupe arrive au lieu (`arriverAuLieu`). Lustria 86 l.30
 *  Appelée par `continueSeaDayAfterCascade` (accostage) et le handler `openPort` (noyau/combatEffects) —
 *  jamais un doublon de cette décision. */
export function openPortAt(get: Get, set: Set, to: MapPlace): void {
  if (portDuLieu(to, conditionCtxDe(get()))) {
    set({ pendingShoreLeave: { to: structuredClone(to) } }); // #2097
    return;
  }
  finalizePortArrivalTo(get, set, to, true);
}

/** ÉVÉNEMENT DE PORT de l'escale, à son heure : sans objet si le navire a quitté le port. `relache` = permission de
 *  faire relâche à terre accordée par le capitaine (`fenetreChoisir('relacheATerre', 'accorder', …)`) : elle gate les
 *  rangées `relache`, Embrigadement (l.245) et Fête de Manann (l.260). MDG 15 l.129, l.239-262 */
function jouerLEvenementDePort(get: Get, set: Set, { id, placeId, relache }: EvenementDePort): void {
  const { vessel, worldMap, catalogue } = get();
  const lieu = worldMap ? placeById(worldMap, placeId) : undefined;
  const port = lieu && portDuLieu(lieu, conditionCtxDe(get()));
  if (vessel?.escale !== placeId || !port) return;
  const event = garanti(entreeDe('seaPortEvents', id, catalogue), id, 'événement de port');
  log(get, set, [entreeDeDonnee({ category: 'seaPortEvents', id: event.id }, { nature: 'prose' })]);
  if (event.relache && !relache) { log(get, set, [entreeDeSansObjet(dataLabel(event.label), { motif: 'evenementDePortEcarte', cause: 'relacheRefusee' })]); return; }
  // MDG 15 l.249
  if (event.taillePortMax !== undefined && port.taille > event.taillePortMax) { log(get, set, [entreeDeSansObjet(dataLabel(event.label), { motif: 'evenementDePortEcarte', cause: 'portTropGrand', tailleMax: event.taillePortMax })]); return; }
  const cle = event.liaisonEquipage;
  if (!cle) { if (event.consequence) jouerFlowEntier(runFlow(get, set, event.consequence, event.label)); return; }
  const { retrait, suite } = scinderLeRetourDesMarins(event.consequence ?? EMPTY_FLOW, cle);
  const { crew, recueillisSansSolde } = get().vessel ?? {};
  const avant = { crew, recueillisSansSolde };
  cloturer(get, set, runFlow(get, set, retrait, event.label), [{ verbe: 'ramenerLesMarins', cle, suite, avant, label: event.label }]);
}

/** Résout le choix « Relâche à terre » (MDG 15 l.245) posé à l'accostage, AVANT le tirage de
 *  l'événement de port : `allow` accordé → Embrigadement/Fête de Manann peuvent se produire
 *  normalement ; refusé → l'Embrigadement « n'a pas lieu » et la Fête de Manann perd son bonus
 *  d'Humeur (gate porté par `jouerLEvenementDePort`). Enchaîne le tirage puis la transition de scène. */
function trancherLaRelache(get: Get, set: Set, allow: boolean): void {
  const p = garanti(get().pendingShoreLeave, String(allow), 'relâche à terre');
  set({ pendingShoreLeave: null });
  log(get, set, [entreeDeGeste(null, { verbe: 'accorderLaRelache', accordee: allow })]);
  const vessel = get().vessel;
  if (vessel) set({ vessel: noterLeConstat(vessel, constatDeLaRelache(allow), get().catalogue) });
  // MDG 14 l.187-202
  const des = allow ? desDeLaDesertion(get) : undefined;
  if (des) {
    const resolue = ouvrirLEtape(get, set, garanti(dieStep({
      id: 'merDesertion', kind: 'merDesertion', worldOwner: true, label: t('sv.desertionSous', { seuil: des.chacunSous }), unite: t('sv.deserteurs'), ...des,
    }), 'merDesertion', 'dés de la désertion'), t('sv.desertion'));
    if (resolue) { finalizePortArrivalTo(get, set, p.to, true); return; } // résolue sur place (I) : l'applier a joué la désertion → accoster maintenant
    // Fenêtre ouverte (M/V), ou pilote arrêté sur un choix : la clôture du slot finalise l'accostage
    // (`dispatchCascadeDone` → `finalizePortArrival`). Interrompu par la défaite : aucun slot, rien à enchaîner.
    const casc = get().pendingCascade;
    if (casc) set({ pendingCascade: { ...casc, portArrival: { toPlaceId: p.to.id, allow: true } } });
    return;
  }
  finalizePortArrivalTo(get, set, p.to, allow);
}

/** Le tirage de l'événement de port : l'Humeur de Manann décale ses dés. MDG 15 l.129 */
function tirageDeLEvenementDePort(get: Get, relache: boolean): BuiltCascadeStep {
  const { vessel, catalogue } = get();
  return garanti(tableStep({
    id: EVENEMENT_DE_PORT, kind: EVENEMENT_DE_PORT, worldOwner: true, icon: 'voyage/ancre', label: t('step.seaPortEvent'),
    table: { tableId: EVENEMENT_DE_PORT, mod: modDeLEvenementDePort(scoreDHumeur(vessel?.jauges, catalogue), catalogue) },
    stake: stakeRef('voyage', EVENEMENT_DE_PORT, undefined, catalogue), meta: { relache },
  }), EVENEMENT_DE_PORT, 'tirage de l’événement de port');
}

/** Finalise un ACCOSTAGE : l'événement de port se tire (`EVENEMENT_DE_PORT`), puis le groupe arrive au lieu
 *  (`arriverAuLieu`). SOURCE UNIQUE des deux gestes enchaînés, partagée par `trancherLaRelache` (inline) et la clôture
 *  de cascade surfacée (`dispatchCascadeDone`). MDG 15 l.129, l.245 */
export function finalizePortArrivalTo(get: Get, set: Set, to: MapPlace, allow: boolean): void {
  const accostage = accosterLeNavire(get, set, to.id);
  if (accostage.length) log(get, set, accostage);
  if (get().vessel && portDuLieu(to, conditionCtxDe(get()))) {
    const resolue = ouvrirLEtape(get, set, calculDeLHumeur(get, EVENEMENT_DE_PORT, { relache: allow }), t('step.seaPortEvent'));
    const casc = get().pendingCascade;
    if (!resolue && casc) { set({ pendingCascade: { ...casc, portArrival: { toPlaceId: to.id, allow, evenementTire: true } } }); return; }
  }
  arriverAuLieu(get, set, to);
}

/** À l'ACCOSTAGE au lieu `placeId` : le navire y est à quai (`escale`), les recueillis sans solde jusqu'au prochain port
 *  rejoignent l'équipage pour une paie normale (`engagerLesRecueillis`), la perte au déchargement est levée.
 *  MDG 15 l.129, l.165, l.250 */
function accosterLeNavire(get: Get, set: Set, placeId: IdDeLieu): EntreeDuJournal[] {
  const vessel = get().vessel;
  if (!vessel) return [];
  const { perteAuDechargement: _p, commissions = [], ...reste } = vessel;
  const livrees = commissions.filter((c) => c.placeId === placeId);
  const enCours = commissions.filter((c) => c.placeId !== placeId);
  set({ vessel: { ...reste, escale: placeId, ...(enCours.length ? { commissions: enCours } : {}) } });
  const engages = engagerLesRecueillis(get, set, (jusqua) => jusqua === undefined);
  const port = nomDuLieu(get().worldMap, placeId);
  const coque = livrees.length ? garanti(navireVise(get())?.coque, vessel.vehicleId, 'coque du navire à quai') : undefined;
  const lieu = { id: placeId, nom: port };
  return [
    ...engages,
    ...(coque ? livrees.flatMap((c) => {
      const source = { libelle: dataLabel(c.label) };
      return [
        entreeDeFait(coque, { genre: 'effet', cible: coque.id, camp: campOf(coque), op: { op: 'commission', montant: { brass: c.brass } }, valeur: -1, lieu }, source),
        ...faitsDuMouvement(get(), mouvementDeLaBourseDuGroupe(get, set, c.brass), 1, source),
      ];
    }) : []),
  ];
}


/** Clôture d'une cascade `portArrival` (désertion à la relâche surfacée, #387) : résout le lieu par id
 *  puis finalise l'accostage. Appelée par `dispatchCascadeDone` — `pendingCascade` est DÉJÀ null. */
export function finalizePortArrival(get: Get, set: Set, arrival: NonNullable<PendingCascade['portArrival']>): void {
  const to = placeById(get().worldMap as WorldMap, arrival.toPlaceId);
  if (!to) return;
  if (arrival.evenementTire) arriverAuLieu(get, set, to);
  else finalizePortArrivalTo(get, set, to, arrival.allow);
}

/** Les choix du port (`CorpsDesChoix`, MDG 15 l.245) : la relâche à terre. */
export function choixDuVoyageEnMer(get: Get, set: Set) {
  return {
    relacheATerre: { accorder: (accorder) => trancherLaRelache(get, set, accorder) },
  } satisfies Partial<CorpsDesChoix>;
}

export function creerActionsDuVoyageEnMer(get: Get, set: Set) {
  return {
    reparerLeNavire: () => {
      const vessel = get().vessel;
      if (vessel && accosteEnToutLieu(vessel, get().catalogue)) reparerPourDeBon(get, set, 'constructeur');
      else reparerAuPort(get, set);
    },
    reparerParLeGroupe: () => reparerParLeGroupe(get, set),
    reparerEnRoute: () => reparerEnRoute(get, set),
    carenerLeNavire: () => portCareenVessel(get, set).forEach((l) => get().ecrireAuJournal(l)),
    installerLAmelioration: (traitId, units) => installerLAmelioration(get, set, traitId, units),
  } satisfies FabriqueDuNoyau;
}

/** Livre au navire hostile le marin que désigne la `face` (`postesPerdus`), puis joue ce que joue le tribut livré
 *  (`SeaBoarding.tributLivre`). A5.3 #327 */
function livrerLeTribut(get: Get, set: Set, face: number | undefined): Applique {
  const { applique } = applyVesselCrewLoss(get, set, 1, { postes: postesPerdus(get(), 1, face) }, 'tribut');
  const tribut = get().travelPlan?.sea?.boarding;
  if (tribut?.tributLivre) jouerFlowEntier(runFlow(get, set, tribut.tributLivre, tribut.label));
  return applique;
}

/** Les genres d'étape que ce module déclare (table `appliers`). */
export const GENRES_D_ETAPE = [
  METEO_EN_MER, METEO_QUI_EMPIRE, DIRECTION_DU_VENT, FACTEUR_DU_BORD, CALCUL_DE_L_HUMEUR, SEA_BOARD_EVENT_KIND, PROCHAIN_EVENEMENT, PALIER_RAPIDE, EVENEMENT_DE_PORT, DUREE_AVANT_L_EVENEMENT_DE_PORT, CHANGEMENT_DE_CAP,
  DIRECTION_DE_LA_DERIVE, CHANCE_D_EMPETREMENT, CHANCE_D_ECHOUAGE, BLESSURES_DE_L_ENTRETIEN, 'equipage-extermination-duree', 'mer-forcer-le-rythme', 'mer-scorbut', 'mer-mal-de-mer',
  TEST_DE_REPARATION_PERMANENTE, DEGATS_DE_REPARATION_PERMANENTE, DUREE_DE_REPARATION_PERMANENTE,
  'mer-tonneau-expose', 'mer-tonneau-contamine', 'mer-epuisement', 'equipage-progression', PANNE_DE_VAPEUR, DUREE_DE_LA_PANNE, REDEMARRAGE, 'mer-fuite-de-vapeur', 'mer-fuite-de-vapeur-degats', 'mer-survitesse',
  'mer-salissures', REPARATION_AU_PORT, BLESSURES_REPAREES_AU_PORT, DUREE_DE_LA_REPARATION_AU_PORT, 'mer-reparation-du-groupe', 'mer-reparation-du-groupe-blessures', 'mer-reparation-du-groupe-duree', 'mer-reparation-temporaire', 'reparation-temporaire-degats', 'equipage-affaler', 'testDEquipage', 'equipage-orientation', TEST_DE_LA_ZONE, PREALABLE_DE_LA_ZONE, ATTENTE_DANS_LA_ZONE, ECART_DE_LA_ZONE, 'equipage-phare', 'equipage-embuscade',
  'merProgressionChoix', 'merProgressionNavigation', 'equipage-poursuite', VOILE_ADVERSE, 'equipage-tourbillon', 'equipage-extermination',
  'mer-degagement', 'mer-degagement-debris', 'equipage-voyage-rapide', 'equipage-entretien', 'merPiratesSommation',
  'merPiratesTribut', 'merPiratesMarin', 'merDesertion',
] as const;
/** Les règles de succès que ce module déclare (table `reglesDeSucces`). */
export const REGLES_DE_SUCCES = [CREW_TEST_SUCCESS_RULE] as const;
/** Les interruptions de péril que ce module déclare (table `interruptionsDePeril`). */
export const INTERRUPTIONS_DE_PERIL = [SEA_PERIL_INTERRUPT] as const;

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  clotures: {
    passerLesTravaux: cloreLesTravaux,
    compterLUsure: (get, set, { avant }) => compterLUsure(get, set, avant),
    evenementDePort: (get, set, { verbe: _verbe, ...evenement }) => jouerLEvenementDePort(get, set, evenement),
    acheverLeVoyageRapide: (get, set) => acheverLeVoyageRapide(get, set),
    passerLaNuitEnMer,
    cloreLaPanne: (get, set, { panneId }) => {
      const panne = garanti(entreeDe('steamBreakdowns', panneId, get().catalogue), panneId, 'panne de vapeur');
      for (const etape of cloreLaPanne(get, set, panne, [])) pushStep(set, etape, accueilDuMonde);
    },
    reprendreLeTempsEnMer: (get, set, { borneDuPas, minutes, reste }) => reprendreLeTempsEnMerApresEffet(get, set, borneDuPas, minutes, reste),
    ramenerLesMarins: (get, set, { cle, suite, avant, label }) =>
      jouerFlowEntier(runFlow(get, set, lierLesRetoursDesMarins(suite, cle, avant, get().vessel, get().gameTime, get().catalogue), label)),
  },
  appliers: {
    [SEA_BOARD_EVENT_KIND]: (get, set, step, _hero, { steps }) => {
      // La rangée tirée, ou à défaut l'événement nommé d'avance (étape d'affichage, `buildSeaBoardEventStep`).
      const tiree = step.table?.result;
      const id = tiree?.id ?? get().travelPlan?.sea?.forcedEventId;
      if (!id) return {};
      const event = seaBoardEventById(id, get().catalogue);
      // Avant la conséquence, qui peut ouvrir une autre séquence : le délai suivant se tire au jour suivant.
      const { daysToEvent: _ecoule, ...navire } = get().vessel ?? {};
      if (get().vessel) set({ vessel: navire as CampaignVessel });
      if (!tiree) patchSea(get, set, { forcedEventId: undefined });
      if (!event) return {};
      // MDG 15 l.134
      const etapesPrepareesDavance = get().travelPlan?.sea
        && !steps.some((etape) => etape.meta?.construireLaProgression === true);
      if (etapesPrepareesDavance) patchSea(get, set, { sailsDown: false, milesToday: 0, effMToday: undefined, modeToday: undefined, causeDuJour: undefined });
      const entree = entreeDeDonnee({ category: 'seaBoardEvents', id: event.id }, { nature: 'prose' });
      journaliser(get, set, [entree], 'information');
      resolveBoardEvent(get, set, event, tiree);
      if (etapesPrepareesDavance) pushStep(set, phaseDeProgressionDuJour(), 'travelDay');
      return { applique: [entree], dejaDites: true, ...(etapesPrepareesDavance ? { stopSequence: true as const } : {}) };
    },
    [METEO_EN_MER]: () => {},
    [METEO_QUI_EMPIRE]: () => {},
    /** Le dernier dé de l'aube : la météo du jour se pose, la journée s'ouvre. MDG 13 l.164, l.250-272 */
    [DIRECTION_DU_VENT]: (get, set, _step, _hero, ctx) => {
      patchSea(get, set, { ...meteoTiree(get, ctx.steps), meteoDue: undefined });
      figerLeCielDuJour(get, set);
      return { insert: ouvrirLaJournee(get, set) };
    },
    /** Le dé d'un facteur que remplissent les occupants du bord ; la journée s'ouvre après lui, ou la traversée rapide poursuit. SWC 03 l.418 ; HEPG 46 l.83 */
    [FACTEUR_DU_BORD]: (get, set, step) => {
      const { jaugeRecalculee, facteurDeJauge, opsDeCle } = step.meta ?? {};
      if (!step.de?.result || jaugeRecalculee === undefined || facteurDeJauge === undefined || typeof opsDeCle !== 'string') return;
      const jauge = jaugeDuCatalogue(jaugeRecalculee, get().catalogue);
      const f = facteurDeLaJauge(jauge, facteurDeJauge);
      const applique = appliquerAuNavire(get, set, feuilleDuFacteur(jauge.id, facteurDeJauge), baseDuFacteur(get, f), {
        des: new Map<string, number>([[opsDeCle, step.de.result.total]]),
        ouvrir: ({ cle }) => { throw new Error(`[${FACTEUR_DU_BORD}] « ${facteurDeJauge} » attend encore le dé « ${cle} »`); },
      });
      return get().travelPlan?.sea?.fast ? { applique } : { applique, insert: etapesDuBord(get, set) };
    },
    /** Le Miracle retenu s'incante, puis le calcul reprend : au héros suivant, ou au dé. MDG 10 l.284 */
    [CALCUL_DE_L_HUMEUR]: (get, set, step) => {
      const { tirage, sollicites, ...meta } = step.meta ?? {};
      const lanceur = step.chosen === RENONCER ? undefined : get().party.find((h) => h.id === step.actorId);
      const { vessel } = get();
      const coque = navireVise(get())?.coque;
      if (step.chosen !== undefined && lanceur && vessel && coque) {
        set({ vessel: { ...vessel, humeurACalculer: true } });
        tablesPosees().lancerLeSort(get, set, lanceur, coque, step.chosen);
        return { insert: [coutureStep({ id: `${step.id}-suite`, kind: CALCUL_DE_L_HUMEUR, icon: 'voyage/vague', label: t('step.seaHumeur'), meta: step.meta })] };
      }
      if (vessel?.humeurACalculer) { const { humeurACalculer: _faite, ...reste } = vessel; set({ vessel: reste }); }
      return { insert: [calculDeLHumeur(get, tirage as keyof typeof TIRAGES_SOUS_HUMEUR, meta, sollicites as string[])] };
    },
    /** Le délai du prochain événement de bord, ce jour compté. MDG 15 l.89 */
    [PROCHAIN_EVENEMENT]: (get, set, step) => {
      const { vessel } = get();
      if (!step.de?.result || !vessel) return;
      const daysToEvent = step.de.result.total - 1;
      set({ vessel: { ...vessel, daysToEvent } });
      return daysToEvent > 0 ? undefined : { insert: [calculDeLHumeur(get, SEA_BOARD_EVENT_KIND)] };
    },
    /** Le palier de la traversée rapide, appliqué après une embuscade ancrée éventuelle (`finalizeFastVoyage`,
     *  RÉ-ENTRANT). MDG 15 l.28-37 */
    [PALIER_RAPIDE]: (get, set, step) => {
      const fast = get().travelPlan?.sea?.fast;
      if (!step.table?.result || !fast) return;
      patchSea(get, set, { fast: { ...fast, palierId: step.table.result.id, pendingFinalize: true } });
      finalizeFastVoyage(get, set);
    },
    [EVENEMENT_DE_PORT]: (_get, _set, step) => {
      if (!step.table?.result) return;
      return { insert: [garanti(dieStep({
        id: DUREE_AVANT_L_EVENEMENT_DE_PORT, kind: DUREE_AVANT_L_EVENEMENT_DE_PORT, worldOwner: true, icon: 'voyage/ancre', label: t('step.seaPortEventDelay'),
        spec: { ...HEURES_AVANT_L_EVENEMENT_DE_PORT }, unite: 'h', meta: { ...step.meta, evenementId: step.table.result.id },
      }), step.id, 'dé des heures avant l’événement de port')] };
    },
    /** L'événement de port attend son heure ; une escale n'en a qu'un. MDG 15 l.129 */
    [DUREE_AVANT_L_EVENEMENT_DE_PORT]: (get, set, step) => {
      const { vessel, scheduledEffects, gameTime } = get();
      if (!step.de?.result || !vessel?.escale) return;
      const evenementDePort = { id: String(step.meta?.evenementId), placeId: vessel.escale, relache: step.meta?.relache === true };
      set({ scheduledEffects: [...scheduledEffects.filter((e) => !e.evenementDePort), { executeAt: gameTime + step.de.result.total * 60, evenementDePort }] });
    },
    [CHANCE_D_EMPETREMENT]: (get, set, step) => {
      const empetre = subirLePeril(get, set, step, EMPETRE_NAVIRE);
      if (empetre) patchSea(get, set, { degagement: 0 });
      return empetre;
    },
    [CHANCE_D_ECHOUAGE]: (get, set, step) => subirLePeril(get, set, step, ECHOUE),
    /** Forcer le rythme (MDG 13 l.95-107) : pose `paceToday`, le +M du jour se lit ensuite par
     *  `effectiveSeaM`. Étape du TRONC de la cascade du jour (`buildForcePaceStep`, avant Progression) —
     *  `tell()` (pas `{journal}`) : la ligne rejoint le RECAP du jour (`sea.lines` → `TravelRecapDay.lines`). */
    'mer-forcer-le-rythme': (get, set, step) => {
      if (!step.result) return;
      patchSea(get, set, { paceToday: step.result.success ? 'reussite' : 'echec' });
      noteManieurs(get, set, step);
      if (!step.result.success) return;
      const applique = [entreeDeCompte({ flux: 'voyage', quoi: 'rythmeForce', m: garanti(get().travelPlan?.sea?.forcePace, step.id, 'rythme forcé') })];
      noteSeaLine(get, set, applique);
      return { applique };
    },
    /** Scorbut (MDG 14 l.230) : BANDE — le verdict se lit RANGÉE PAR RANGÉE (patron Mal de mer ci-dessous) ;
     *  chaque rangée retrouve son porteur à bord (`porteursABord`), dont le mois de soupe repart à zéro. */
    'mer-scorbut': (get, set, step) => {
      const lignes: EntreeDuJournal[] = [];
      const { catalogue } = get();
      const aBord = porteursABord(get, set);
      for (const row of step.participants ?? []) {
        const aLui = aBord.find((p) => p.id === row.id);
        if (!aLui || !row.result) continue;
        const { porteur } = aLui;
        if (porteur.regimeDeBord) porteur.regimeDeBord = { ...porteur.regimeDeBord, joursDeSoupe: 0 };
        const { success } = row.result;
        avecLesDus(get, set, (ouvrir) => {
          lignes.push(...applyContraction(porteur, 'scorbut', success, ouvrir, dayIndex(get().gameTime), undefined, catalogue));
          aLui.ecrire();
        });
      }
      return { applique: lignes };
    },
    /** Mal de mer : le Test de Contraction de la maladie de la bande (`meta.diseaseId`). MDG 14 l.217-220 */
    'mer-mal-de-mer': (get, set, step) => {
      const lignes: EntreeDuJournal[] = [];
      const { catalogue } = get();
      const diseaseId = String(step.meta?.diseaseId ?? '');
      // BANDE : le verdict se lit RANGÉE PAR RANGÉE, dans l'ordre de la partie — le dé de contraction
      // d'un porteur qui échoue tombe au rang de SA rangée.
      for (const row of step.participants ?? []) {
        const hero = porteurParId(get(), row.id);
        if (!hero || !row.result) continue;
        const { success } = row.result;
        lignes.push(...avecLesDus(get, set, (ouvrir) => applyContraction(hero, diseaseId, success, ouvrir, dayIndex(get().gameTime), undefined, catalogue)));
      }
      touchParty(get, set);
      return { applique: lignes };
    },
    /** Tonneau d'eau — EXPOSITION (MDG 14 l.209) : BANDE, verdict lu rangée par rangée sur le porteur à bord
     *  (`contracterABord`) ; l'échec contracte la maladie qui a contaminé le tonneau. */
    'mer-tonneau-expose': (get, set, step) => {
      const diseaseId = String(step.meta?.diseaseId ?? '');
      return { applique: (step.participants ?? []).flatMap((row) => contracterABord(get, set, row, diseaseId, dayIndex(get().gameTime))) };
    },
    /** Tonneau d'eau — CONTAMINATION (MDG 14 l.209) : BANDE ; la première rangée en échec contamine le tonneau de SA
     *  maladie (`meta.diseaseId` de la rangée), effet lu dès DEMAIN par `buildBarrelSteps`. */
    'mer-tonneau-contamine': (get, set, step) => {
      const echec = (step.participants ?? []).find((row) => row.result && !row.result.success);
      if (!echec || get().travelPlan?.sea?.waterContaminated) return { applique: [] };
      patchSea(get, set, { waterContaminated: { diseaseId: String(echec.meta?.diseaseId ?? '') } });
      return { applique: [] };
    },
    /** Épuisement (MDG 13 l.111) : BANDE, verdict lu rangée par rangée (patron Scorbut ci-dessus). */
    'mer-epuisement': (get, set, step) => {
      const lignes: EntreeDuJournal[] = [];
      for (const row of step.participants ?? []) {
        const hero = porteurParId(get(), row.id);
        // Succès sans effet (rien à ajouter) → aucune conséquence.
        if (!hero || !row.result || row.result.success) continue;
        lignes.push(...poserLEtat(hero, 'extenue', 1, get().catalogue));
      }
      set({ party: [...get().party] });
      return { applique: lignes };
    },
    /** Progression du jour (MDG 14 l.61-65 ; ±10 %/DR ch.15 l.78) + PANNE DE VAPEUR (MDG 12 l.315) sur un
     *  navire à Propulsion à vapeur (Test de Métier lu sur les jets INDIVIDUELS des contributeurs). INSÈRE
     *  le reste de la journée (crise/embuscade/phare/orientation/extermination/entretien) une fois
     *  `sea.milesToday` connu (`buildPostProgressionSteps`, #275 Ronde 2 cran 3 Décision 2). */
    'equipage-progression': (get, set, step) => {
      if (!step.result) return;
      const total = step.result.sl;
      applySeaProgress(get, set, total);
      const plan = get().travelPlan;
      const hull = plan?.vehicle;
      const navigation = hull && navigationDuNavire(get, hull);
      if (navigation && refCouvre(STEAM_SKILL, navigation)) { // MDG 12 l.315
        const { catalogue } = get();
        const triggered = (step.participants ?? []).some((x) => estJete(x.result) && x.teste?.skill && refCouvre(navigation, x.teste.skill)
          && steamBreakdownTriggered({
            success: evaluateTest(x.result.roll, cibleBrute(x.result), undefined, undefined, catalogue).success, sl: x.result.sl, isDouble: isDoubleRoll(x.result.roll),
          }, catalogue));
        // La panne passe avant le reste du jour, que sa dernière étape insère.
        if (triggered) return { insert: [garanti(etapeDeLaPanne(get), PANNE_DE_VAPEUR, 'tirage de la panne de vapeur')] };
      }
      const insert = buildPostProgressionSteps(get);
      return { insert: insert.length ? insert : undefined };
    },
    /** La Panne de Vapeur tirée. MDG 12 l.315-354 */
    [PANNE_DE_VAPEUR]: (get, set, step) => {
      if (!step.table?.result) return;
      const panne = garanti(entreeDe('steamBreakdowns', step.table.result.id, get().catalogue), step.id, 'panne de vapeur');
      const j = [entreeDeDonnee({ category: 'steamBreakdowns', id: panne.id }, { nature: 'prose' }), ...subirLaPanne(get, set, panne)];
      noteSeaLine(get, set, j);
      return { applique: j };
    },
    [DUREE_DE_LA_PANNE]: (get, set, _step, _hero, { steps, index }) => apresLEtapeDeLaPanne(get, set, steps, index),
    /** Un Test de redémarrage du moteur : manqué, il se retente ; réussi, le suivant s'ouvre, puis la panne se clôt. MDG 12 l.331-350 */
    [REDEMARRAGE]: (get, set, step, _hero, { steps, index }) => {
      if (!step.result) return;
      const { catalogue: cat } = get();
      const panne = panneDeLEtape(step, cat);
      const rang = Number(step.meta?.rangDuTest);
      const { drCible } = garanti(panne.restart?.[rang], panne.id, 'Test de redémarrage');
      const j: EntreeDuJournal[] = [];
      let acquis: boolean = step.result.success;
      let cumul = 0;
      if (drCible !== undefined) {
        const pas = progresDeLEtape(step.result, Number(step.meta?.cumulDR ?? 0), drCible, cat);
        acquis = pas.done;
        cumul = pas.echoue ? 0 : pas.total; // CRB 076 l.113
        const foyer = { sorte: 'etendu', test: 'foyer', objet: dataLabel(panne.label), cumul, cible: drCible } as const;
        j.push(pas.echoue ? { ...foyer, echoue: true } : foyer);
      }
      const prochain = acquis ? rang + 1 : rang;
      const joues = testsDeRedemarrage(steps.slice(0, index + 1).filter((e) => e.meta?.panneId === panne.id)).length;
      if (prochain < panne.restart!.length && joues < pannesDeVapeur(cat).roundsDeRedemarrageMax) {
        const essai = etapeDuRedemarrage(get, panne, prochain, joues, acquis ? 0 : cumul);
        noteSeaLine(get, set, j);
        if (essai) return { applique: j, insert: [essai] };
        j.push(...redemarrageImpossible(panne, prochain));
      }
      noteSeaLine(get, set, j);
      return { applique: j, ...apresLEtapeDeLaPanne(get, set, steps, index) };
    },
    /** Test d'Initiative d'une « Fuite de vapeur ». MDG 12 l.328-330 */
    'mer-fuite-de-vapeur': (get, set, step, _hero, { steps, index }) => {
      if (!step.result) return;
      if (step.result.success) return apresLEtapeDeLaPanne(get, set, steps, index);
      const { dice } = garanti(panneDeLEtape(step, get().catalogue).failDamage, step.id, 'Dégâts de la fuite de vapeur');
      return { insert: [garanti(dieStep({
        id: 'mer-fuite-de-vapeur-degats', kind: 'mer-fuite-de-vapeur-degats', actorId: step.actorId, icon: 'voyage/navire-a-voile', label: t('sv.fuiteDeVapeurDegats'), spec: { ...dice }, meta: step.meta,
      }), step.id, 'dé des Dégâts de la fuite de vapeur')] };
    },
    /** Les Dégâts de la fuite, au moins 1, qui ignorent l'Armure. MDG 12 l.328-330 */
    'mer-fuite-de-vapeur-degats': (get, set, step, hero, { steps, index }) => {
      if (!step.de?.result) return;
      const j = hero ? applyOps(hero, [{ op: 'wounds', amount: Math.max(1, step.de.result.total), ignoreTB: false, ignoreAP: true }], { idNeuf: get().forgerUnId, auteurId: null, now: get().gameTime, label: t('sv.fuiteDeVapeur'), catalogue: get().catalogue, ...crochetsDeBlessure(get, set) }) : [];
      set({ party: [...get().party] });
      noteSeaLine(get, set, j);
      return { applique: j, ...apresLEtapeDeLaPanne(get, set, steps, index) };
    },
    /** « Ça va lâcher, capitaine ! » (MDG 13 l.121-142, #443) : Dégâts de coque (`overspeedDamage`)
     *  routés par `damageVesselHull`. */
    'mer-survitesse': (get, set, step) => {
      if (!step.result || step.result.success) return;
      const dmg = overspeedDamage(Number(step.meta?.overspeedDamage ?? 0), step.result.sl);
      const hull = get().travelPlan?.vehicle;
      // MDG 13 l.142
      const j = hull ? damageVesselHull(get, set, hull, dmg, { label: String(step.label) }) : [];
      noteSeaLine(get, set, j);
      return { applique: j };
    },
    /** MDG 13 l.148 */
    'mer-salissures': (get, set, step) => {
      const vessel = get().vessel;
      if (!step.result || !vessel) return;
      const before = vessel.fouling?.level ?? 0;
      const r = weeklyFoulingLevel(before, step.result.success, get().catalogue);
      const lastTestDay = garanti(step.meta?.foulingDay, step.id, 'jour du Test de Salissures');
      set({ vessel: { ...vessel, fouling: { level: r.level, lastTestDay } } });
      if (step.result.success) return { applique: [] };
      const coque = garanti(navireVise(get())?.coque, step.id, 'coque du navire aux Salissures');
      const j = [r.gained ? entreeDeFait(coque, faitDeJauge(coque, 'salissures', r.level - before, r.level)) : entreeSansObjet(coque, { motif: 'salissuresAuPire', niveau: r.level })];
      noteSeaLine(get, set, j);
      return { applique: j };
    },
    /** Un Test du constructeur naval du port : réussi, il ouvre le dé de ses Blessures. MDG 13 l.643 */
    [REPARATION_AU_PORT]: (get, set, step, _hero, { steps, index }) => {
      if (!step.result) return;
      const horsQuai = refusDeGesteAQuai(get());
      if (horsQuai) return { applique: [entreeDeRefus(horsQuai)] };
      if (!step.result.success) return poursuivreLaReparationAuPort(get, set, steps, index);
      const { woundsPerTest } = reparationMaritime(get().catalogue);
      return { insert: [garanti(dieStep({
        id: `${step.id}-blessures`, kind: BLESSURES_REPAREES_AU_PORT, worldOwner: true, icon: 'voyage/reparer', label: t('sv.reparationDuGroupeBlessures'), spec: { ...woundsPerTest.dice },
      }), step.id, 'dé des Blessures réparées au port')] };
    },
    [BLESSURES_REPAREES_AU_PORT]: (get, set, _step, _hero, { steps, index }) => poursuivreLaReparationAuPort(get, set, steps, index),
    [DUREE_DE_LA_REPARATION_AU_PORT]: (get, set, step) => {
      if (!step.de?.result) return;
      const horsQuai = refusDeGesteAQuai(get());
      if (horsQuai) return { applique: [entreeDeRefus(horsQuai)] };
      const { applique, payee } = conclureLaReparationAuPort(get, set);
      if (payee) get().avancerLeTemps(step.de.result.total * 60);
      return { applique };
    },
    /** Réparation par le groupe au chantier, navire à quai (`refusDeGesteAQuai`) : l'issue du Test ouvre ses dés, celui des
     *  Blessures si les pièces du groupe en paient (`plafondDeLaReparationDuGroupe`) ; une réussite sur une coque sans
     *  Blessure perdue lève le seul marqueur de réparation temporaire. MDG 13 l.641-643 */
    'mer-reparation-du-groupe': (get, set, step) => {
      if (!step.result) return;
      const horsQuai = refusDeGesteAQuai(get());
      if (horsQuai) return { applique: [entreeDeRefus(horsQuai)] };
      const vessel = garanti(get().vessel, 'navire', 'navire réparé au chantier');
      const cat = get().catalogue;
      const reparation = reparationMaritime(cat);
      const blessures = step.result.success && plafondDeLaReparationDuGroupe(vessel, get().party, cat) > 0;
      const levee = step.result.success && blessuresDeCoqueARestaurer(vessel, cat).missing <= 0
        ? leverLaReparationTemporaire(get, set, { libelle: t('sv.reparationDuGroupe') }) : [];
      return { applique: levee, insert: desDeReparation(
        { ...step, meta: { ...step.meta, ...artisanDe(step) } }, { kind: 'mer-reparation-du-groupe-duree', tirage: reparation.testHours },
        blessures ? { kind: 'mer-reparation-du-groupe-blessures', tirage: reparation.woundsPerTest, label: t('sv.reparationDuGroupeBlessures') } : undefined,
      ) };
    },
    'mer-reparation-du-groupe-blessures': (get, set, step) => {
      if (!step.de?.result) return;
      const horsQuai = refusDeGesteAQuai(get());
      if (horsQuai) return { applique: [entreeDeRefus(horsQuai)] };
      return { applique: reparerLaCoqueParLeGroupe(get, set, step.de.result.total) };
    },
    /** Durée d'un Test de réparation au chantier : MDG 13 l.643 pour un Test réussi ; un Test raté, valeur maison
     *  (`sea-navigation.json`, `reparation.maison`). */
    'mer-reparation-du-groupe-duree': (get, _set, step) => {
      if (!step.de?.result) return;
      const horsQuai = refusDeGesteAQuai(get());
      if (horsQuai) return { applique: [entreeDeRefus(horsQuai)] };
      get().avancerLeTemps(minutesDeLaReparation(get(), step, step.de.result.total * 60, get().catalogue));
      return { applique: [] };
    },
    [TEST_DE_REPARATION_PERMANENTE]: (get, _set, step) => {
      if (!step.result) return;
      const s = get();
      // L'artisan est le testeur désigné, et sa spécialité le Test qu'il a pris : les dés de la réparation les portent.
      const artisan = step.meta?.constructeur === undefined ? artisanDe(step) : {};
      const jete = { ...step, meta: { ...step.meta, ...artisan } };
      const chantier = chantierDeLaReparation(s, jete, s.catalogue);
      if (!chantier) return { applique: [entreeDeRefus({ motif: 'chantierInterrompu' })] };
      const { degats, plusLesDR, duree } = chantier.bareme;
      if (!step.result.success) return 'minutes' in duree ? { applique: [passerLesTravaux(get, minutesDeLaReparation(s, jete, duree.minutes, s.catalogue))] } : {};
      return { insert: desDeReparation(
        jete, 'minutes' in duree ? undefined : { kind: DUREE_DE_REPARATION_PERMANENTE, tirage: duree },
        { kind: DEGATS_DE_REPARATION_PERMANENTE, tirage: degats, label: t('chantier.degats'), ...(plusLesDR ? { mod: step.result.sl } : {}) },
      ) };
    },
    [DEGATS_DE_REPARATION_PERMANENTE]: (get, set, step, hero, ctx) =>
      (ctx.steps[ctx.index + 1]?.kind === DUREE_DE_REPARATION_PERMANENTE ? undefined : acheverLaReparationPermanente(get, set, step, hero, ctx)),
    [DUREE_DE_REPARATION_PERMANENTE]: acheverLaReparationPermanente,
    'mer-reparation-temporaire': (get, _set, step) => appliquerLaReparationTemporaire(step, reparationMaritime(get().catalogue).temporaire.failDamage),
    /** Dégâts de la réparation temporaire qui cède, à la coque qui a joué le Test, planchés à 0. MDG 13 l.651 ; MSRC 7 l.117 */
    'reparation-temporaire-degats': (get, set, step) => {
      if (!step.de?.result) return;
      const hull = coqueParId(get(), String(step.meta?.hullId));
      if (!hull) return { applique: [entreeDeConsequencePerdue({ libelle: t('sv.reparationTemporaireDegats') }, 'cible')] };
      const n = Math.max(0, step.de.result.total);
      const faits = damageVesselHull(get, set, hull, n, { label: String(step.label), sansDeduction: true });
      set(touchActors(get()));
      noteSeaLine(get, set, faits);
      return { applique: faits };
    },
    'equipage-affaler': affalerConsequence,
    /** Test d'équipage d'un nœud `test` de Flow (`navireOps.ouvrirLeTestDEquipage`) : cascade AUTONOME
     *  (`purpose:'test'`), dont la branche du verdict se joue ici ; la suite du Flow est celle confiée à l'étape. MDG 14 l.13 */
    testDEquipage: (get, set, step) => {
      if (!step.result) return;
      moralDuTestDEquipage(get, set, step);
      jouerLaBranche(get, set, step.meta, issueDeLEtape(step, step.result, get().catalogue));
      return { applique: [] };
    },
    /** Orientation quotidienne (« un Test par jour de voyage », ch.13 l.311) → Repères / Changement de cap. */
    'equipage-orientation': (get, set, step) => {
      if (!step.result) return;
      const sea = get().travelPlan?.sea;
      if (!sea) return;
      const total = step.result.sl;
      const dr = total + (sea.lighthouseDR ?? 0);
      const cat = get().catalogue;
      const out = orientationOutcome(dr, !!sea.minorDrift, cat);
      const signal = signalDuPortDArrivee(get);
      const navigation = { category: 'seaNavigation', id: 'seaNavigation' } as const;
      const j = [entreeDeDonnee(navigation, { nature: 'reperes', dr, ...(sea.lighthouseDR && signal ? { phare: { signal, dr: sea.lighthouseDR } } : {}), repere: dataLabel(out.desc) })];
      if (out.outcome === 'derive-mineure') patchSea(get, set, { minorDrift: true });
      noteSeaLine(get, set, j);
      if (!out.changeDeCap) return { applique: j };
      return { applique: j, insert: [garanti(tableStep({
        id: CHANGEMENT_DE_CAP, kind: CHANGEMENT_DE_CAP, worldOwner: true, icon: 'voyage/boussole', label: t('step.seaCourseChange'),
        table: { tableId: CHANGEMENT_DE_CAP, mod: out.courseChangeBonus }, stake: stakeRef('voyage', 'equipage-orientation', undefined, cat),
      }), step.id, 'tirage du changement de cap')] };
    },
    /** Le Test préalable d'un modificateur de la zone de mer, puis son Test du jour. SWC 02 l.43, l.54 */
    [PREALABLE_DE_LA_ZONE]: (get, set, step) => {
      const issue = issueEntiere(step);
      if (!issue) return;
      noterDansLaZone(get, set, { prealable: [garanti(step.meta?.modificateurDeZone as string | undefined, step.id, 'modificateur de la zone'), issue.success] });
      return { insert: [etapeDeLaZoneDeMer(get)] };
    },
    /** Le Test du jour dans la zone de mer, lu à sa table. SWC 02 l.49, l.63-67 */
    [TEST_DE_LA_ZONE]: (get, set, step) => {
      const plan = get().travelPlan;
      if (!plan?.sea?.zone) return;
      const { sea, sea: { zone: bande } } = plan;
      const zone = zoneDeMer(bande.id, get().catalogue);
      const issue = issueDeCrise(step);
      const repere = repereDeLaZone(zone, issue);
      const j = [entreeDeDonnee({ category: 'seaNavigation', id: 'seaNavigation' }, { nature: 'zoneDeMer', dr: issue.sl, zone: dataLabel(zone.label), repere: dataLabel(repere.label) })];
      noteSeaLine(get, set, j);
      switch (repere.issue.outcome) {
        case 'avance': {
          const reste = Math.max(0, plan.km - plan.kmDone - sea.milesToday);
          patchSea(get, set, { milesToday: sea.milesToday + Math.round(reste * (1 - 1 / repere.issue.diviseur)), zone: undefined });
          return { applique: j };
        }
        case 'demi-tour': patchSea(get, set, { milesToday: bande.de - plan.kmDone }); return { applique: j };
        case 'attente': return { applique: j, insert: [deDeLaZone(get, ATTENTE_DANS_LA_ZONE, repere.issue.heures.dice, repere.label)] };
        case 'derive': return { applique: j, insert: [deDeLaZone(get, ECART_DE_LA_ZONE, repere.issue.milles.dice, repere.label)] };
        case 'traverse': return { applique: j };
      }
    },
    /** L'attente rogne la Progression du jour ; ce qu'il en reste se joue à un nouveau Test. SWC 02 l.65 */
    [ATTENTE_DANS_LA_ZONE]: (get, set, step) => {
      if (!step.de?.result) return;
      const { heures, milles } = noterDansLaZone(get, set, { heures: step.de.result.total });
      const reste = Math.max(0, 1 - heures / 24);
      patchSea(get, set, { milesToday: Math.round(milles * reste) });
      return reste > 0 ? { insert: [etapeDeLaZoneDeMer(get)] } : { applique: [] };
    },
    /** Le navire sort de la zone, sa route allongée de l'écart. SWC 02 l.66 */
    [ECART_DE_LA_ZONE]: (get, set, step) => {
      const plan = get().travelPlan;
      if (!step.de?.result || !plan?.sea?.zone) return;
      const { total } = step.de.result;
      const { sea, sea: { zone } } = plan;
      set({ travelPlan: { ...plan, km: plan.km + total, sea: { ...sea, milesToday: zone.de - plan.kmDone, zone: { ...zone, de: zone.de + total, a: zone.a + total } } } });
      return { applique: [] };
    },
    /** Changement de cap : un quart de tour tire encore son bord. MDG 13 l.322-331 */
    [CHANGEMENT_DE_CAP]: (get, set, step) => {
      const plan = get().travelPlan;
      if (!step.table?.result || !plan?.sea) return;
      const { outcome, delayPct, desc } = findTableEntry(rangeesDuChangementDeCap(get().catalogue), step.table.result.die);
      if (outcome === 'quart-de-tour') {
        return { insert: [garanti(dieStep({
          id: DIRECTION_DE_LA_DERIVE, kind: DIRECTION_DE_LA_DERIVE, worldOwner: true, icon: 'voyage/boussole', label: t('step.seaDriftSide'),
          spec: { n: 1, sides: 10 }, meta: { rangee: desc },
        }), step.id, 'dé du bord de la dérive')] };
      }
      let dejaCompte = false;
      if (outcome === 'retard') {
        const tire = garanti(delayPct, step.id, 'retard du changement de cap');
        const compte = regle('mer-retards-de-cap-cumules', get().catalogue) ? 0 : plan.sea.retardDeCap ?? 0; // MDG 13 l.328-329
        dejaCompte = tire <= compte;
        if (!dejaCompte) {
          const allonge = (borne: number) => (borne <= plan.kmDone ? borne : plan.kmDone + (borne - plan.kmDone) * (100 + tire) / (100 + compte));
          const { zone } = plan.sea;
          set({ travelPlan: { ...plan, km: allonge(plan.km), sea: { ...plan.sea, retardDeCap: tire, ...(zone ? { zone: { ...zone, de: allonge(zone.de), a: allonge(zone.a) } } : {}) } } });
        }
      }
      if (outcome === 'demi-tour' && (plan.sea.causeDuJour?.cause === 'test' || plan.sea.causeDuJour?.cause === 'manqueDeBras')) patchSea(get, set, { milesToday: Math.max(-plan.kmDone, -plan.sea.milesToday) }); // MDG 13 l.294, l.331
      const j = [entreeDeDonnee({ category: 'seaNavigation', id: 'seaNavigation' }, { nature: 'changementDeCap', ...(dejaCompte ? { dejaCompte: true as const } : {}), rangee: dataLabel(desc) })];
      noteSeaLine(get, set, j);
      return { applique: j };
    },
    [DIRECTION_DE_LA_DERIVE]: (get, set, step) => {
      const sea = get().travelPlan?.sea;
      if (!step.de?.result || !sea) return;
      const cote = coteDeLaDerive(step.de.result.total, get().catalogue);
      const turn: Record<WindDirection, WindDirection> = { nord: cote === 'tribord' ? 'est' : 'ouest', sud: cote === 'tribord' ? 'ouest' : 'est', est: cote === 'tribord' ? 'sud' : 'nord', ouest: cote === 'tribord' ? 'nord' : 'sud' };
      patchSea(get, set, { heading: turn[sea.heading] });
      const j = [entreeDeDonnee({ category: 'seaNavigation', id: 'seaNavigation' }, { nature: 'changementDeCap', cote, rangee: dataLabel(String(step.meta?.rangee)) })];
      noteSeaLine(get, set, j);
      return { applique: j };
    },
    /** Signal du port d'arrivée (ch.13 l.337, l.351) : réussite → bonus d'Orientation. */
    'equipage-phare': (get, set, step) => {
      if (!step.result) return;
      const clocher = signalDuPortDArrivee(get) === 'clocher';
      const { party, catalogue } = get();
      const best = testeurDOffice({ membres: party, sansSoutien: true }, { skill: { id: 'orientation' } }, 'role', catalogue);
      // MDG 13 l.335, l.351
      patchSea(get, set, { lighthouseDR: step.result.success && best ? lighthouseOrientationDR(best.actor, clocher, catalogue) : 0 });
    },
    /** Embuscade authorée à ancrage déterministe (#212) : réussite = préparés (pas de Surprise) ; une étape
     *  sans issue (aucune vigie, `etapeDEquipageOuDuMonde`) se lit comme un échec. */
    'equipage-embuscade': (get, set, step) => {
      const plan = get().travelPlan;
      const route = (get().worldMap as WorldMap | undefined)?.routes.find((r) => r.id === plan?.routeId);
      openAuthoredSeaAmbush(get, set, route, step.result?.success ?? false);
    },
    /** Le choix de Progression (MDG 14 l.63) n'a pas d'issue propre : il INSÈRE la voie retenue. */
    'merProgressionChoix': (get, set, step) => {
      if (step.meta?.construireLaProgression === true) return { insert: construireLaProgressionDuJour(get, set) };
      const nav = step.chosen === 'nav';
      const next = nav ? buildNavProgressionStep(get) : buildVoyageCrewStep(get, 'progression', 'equipage-progression');
      return next ? { insert: [next] } : undefined;
    },
    /** Voie NAVIGATION de la Progression (MDG 13 l.66) : le DR se lit au MÊME tableau que la voie
     *  d'équipage — même `applySeaProgress`, même suite de journée. */
    'merProgressionNavigation': (get, set, step) => {
      if (!step.result) return;
      noteManieurs(get, set, step);
      applySeaProgress(get, set, step.result.sl);
      const insert = buildPostProgressionSteps(get);
      return insert.length ? { insert } : undefined;
    },
    /** Manche de Poursuite (ch.13 l.354-370) : l'équipage, puis le navire hostile. */
    'equipage-poursuite': (get, _set, step) => {
      const voile = voileDuPoursuivantDeLaManche(get, issueDeCrise(step).sl);
      return voile && { insert: [voile] };
    },
    [VOILE_ADVERSE]: (get, set, step) => (step.result
      ? { applique: jouerLaMancheDePoursuite(get, set, { equipage: Number(step.meta?.drDeLEquipage), poursuivant: step.result.sl }) } : undefined),
    /** Manche d'Évasion du Tourbillon (ch.13 l.514-528) : chaque manche coûte des Dégâts de collision. */
    'equipage-tourbillon': (get, set, step) => ({ applique: jouerLaMancheDeTourbillon(get, set, issueDeCrise(step)) }),
    /** Extermination des nuisibles : MDG 14 l.98-104 ; MDG 15 l.145, l.149 */
    'equipage-extermination': (get, set, step) => {
      if (!step.result) return;
      const vessel = get().vessel;
      const inf = vessel?.infestation;
      if (!vessel || !inf) return;
      const need = garanti(step.extendedDrTarget, step.id, 'total DR de l\'extermination');
      const { heuresParTest } = garanti(entreeDe('crewTestTypes', inf.crewTestType, get().catalogue), inf.crewTestType, 'type de Test d’extermination');
      const { total, done, echoue, sl } = progresDeLEtape(step.result, inf.progres, need, get().catalogue);
      const progres = echoue ? 0 : total; // CRB 076 l.113
      const { infestation: _exterminee, ...sansInfestation } = vessel;
      set({ vessel: done ? sansInfestation : { ...vessel, infestation: { ...inf, progres, ...(sl < 0 ? { assaillie: true as const } : {}) } } });
      const extermination = { sorte: 'etendu', test: 'extermination', objet: dataLabel(inf.label), cumul: progres, cible: need } as const;
      const j: EntreeDuJournal[] = [echoue ? { ...extermination, echoue: true } : extermination];
      noteSeaLine(get, set, j);
      const duree = garanti(heuresParTest, inf.crewTestType, 'heures par Test d’extermination');
      return { applique: j, insert: [garanti(dieStep({
        id: `${step.id}-duree`, kind: 'equipage-extermination-duree', worldOwner: true, label: t('sv.exterminationDuree'), spec: { ...duree.dice }, unite: 'h', meta: step.meta,
      }), step.id, 'dé des heures d’extermination')] };
    },
    /** Les heures que l'équipage consacre à purger la vermine. MDG 14 l.100 */
    'equipage-extermination-duree': (get, _set, step) => {
      if (step.de?.result) get().avancerLeTemps(step.de.result.total * 60);
    },
    /** Renflouage d'un ÉCHOUAGE (#444). MDG 13 l.471-473 */
    'mer-degagement': (get, set, step) => {
      const coque = get().travelPlan?.vehicle;
      // MDG 13 l.473
      if (!step.result?.success || !coque || !hasCondition(coque, ECHOUE, get().catalogue)) return;
      const j = leverLePerilDeLaCoque(get, set, ECHOUE, { libelle: t('sv.degagement') });
      noteSeaLine(get, set, j);
      return { applique: j };
    },
    /** Dégagement des Débris marins (`hazard.freeTest`, cible posée à la collision). MDG 13 l.491 ; #444 */
    'mer-degagement-debris': (get, set, step) => {
      const plan = get().travelPlan;
      const peril = plan?.vehicle && perilDeLEtat(plan.vehicle, EMPETRE_NAVIRE, get().catalogue);
      if (!step.result || !peril) return;
      const need = garanti(step.extendedDrTarget, step.id, 'total DR du dégagement');
      const { total: progress, done, echoue } = progresDeLEtape(step.result, plan.sea?.degagement ?? 0, need, get().catalogue);
      const degagement = { sorte: 'etendu', test: 'degagement', objet: dataLabel(peril.label), cible: need } as const;
      let j: EntreeDuJournal[];
      if (done) {
        patchSea(get, set, { degagement: undefined });
        j = leverLePerilDeLaCoque(get, set, EMPETRE_NAVIRE, { libelle: t('sv.degagement') });
      } else if (echoue) { // CRB 076 l.113
        patchSea(get, set, { degagement: 0 });
        j = [{ ...degagement, cumul: 0, echoue: true }];
      } else {
        patchSea(get, set, { degagement: progress });
        j = [{ ...degagement, cumul: progress }];
      }
      noteSeaLine(get, set, j);
      return { applique: j };
    },
    /** Voyage rapide : les DR vont au tirage du palier. MDG 15 l.28 */
    'equipage-voyage-rapide': (get, set, step) => {
      if (!step.result) return;
      moralDuTestDEquipage(get, set, step);
      return { insert: [calculDeLHumeur(get, PALIER_RAPIDE, { crewDR: step.result.sl })] };
    },
    /** Entretien du soir (remplace le Métier à −2 DR, MDG 14 l.116-124 ; réparation TEMPORAIRE ch.13 l.647). */
    'equipage-entretien': (get, set, step) => {
      if (!step.result) return;
      if (!step.result.success) return;
      const { wounds } = get().travelPlan!.vehicle!;
      // MDG 13 l.651 ; MDG 14 l.122
      const j = poserLaReparationTemporaire(get, set, { libelle: t('sv.juryRepairsSource') });
      noteSeaLine(get, set, j);
      if (wounds.current >= wounds.max) return { applique: j };
      return { applique: j, insert: [garanti(dieStep({
        id: `${step.id}-blessures`, kind: BLESSURES_DE_L_ENTRETIEN, worldOwner: true, icon: 'voyage/reparer', label: t('sv.juryRepairsSource'),
        spec: { ...reparationMaritime(get().catalogue).temporaire.woundsPerRepair.dice }, unite: 'Blessure(s)',
      }), step.id, 'dé des Blessures réparées à bord')] };
    },
    [BLESSURES_DE_L_ENTRETIEN]: (get, set, step) => {
      const hull = get().travelPlan?.vehicle;
      if (!step.de?.result || !hull) return;
      const j = healVesselHull(get, set, hull, Math.min(hull.wounds.max - hull.wounds.current, step.de.result.total), { label: t('sv.juryRepairsSource') });
      noteSeaLine(get, set, j);
      return { applique: j };
    },
    /** CHOIX face au navire hostile (A5.3 #327). fuir → Poursuite ; combattre → abordage immédiat ;
     *  se soumettre → pillage `pirate-pillage-pct` de la cale + CHOIX du tribut (étape insérée). */
    'merPiratesSommation': (get, set, step) => {
      const j: EntreeDuJournal[] = [];
      if (step.chosen === 'combattre') {
        startChaseBoarding(get, set); // abordage immédiat (rencontre AUTHORÉE de la route)
      } else if (step.chosen === 'soumettre') {
        const pct = regle('pirate-pillage-pct', get().catalogue);
        const vessel = get().vessel;
        if (vessel?.cargo?.length) {
          const r = spoilCargoByPct(vessel.cargo, pct);
          if (r.pertes.length) set({ vessel: { ...get().vessel!, cargo: r.lots } });
          j.push(...faitsDeCargaison(get(), vessel.uid, r.pertes.map((p) => ({ ...p, enc: -p.enc })), cargoTotalEnc(r.lots), { libelle: t('sv.sourcePillage') }));
        } else j.push(entreeDeSansObjet(dataLabel(garanti(get().travelPlan?.sea?.boarding, 'merPiratesSommation', 'navire hostile en vue').label), { motif: 'pillageSansCargaison' }));
        const tribut = choiceStep({
          id: 'merPiratesTribut', kind: 'merPiratesTribut', icon: 'nautique/vent', actorId: seaDecider(get),
          label: t('step.seaTribut'), defaultChoice: 'livrer',
          options: [
            { key: 'livrer', label: t('opt.livrerEquipage'), detail: t('sv.detailLivrer') },
            { key: 'refuser', label: t('opt.refuser'), detail: t('sv.detailRefuser') },
          ],
        });
        return { applique: j, ...(tribut ? { insert: [tribut] } : {}) };
      } else {
        startSeaPursuit(get, set, garanti(get().travelPlan?.sea?.boarding, 'merPiratesSommation', 'navire hostile en vue'));
      }
      // La reprise du jour à la fermeture de cette séquence : la pile (`reprendreLaPile`).
      return { applique: j };
    },
    /** TRIBUT à Stromfels (A5.3 #327) : livrer un marin (`livrerLeTribut`) que désigne un dé (`merPiratesMarin`) ; refuser = abordage immédiat. MDG 14 l.143, l.170 */
    'merPiratesTribut': (get, set, step) => {
      const j: EntreeDuJournal[] = [];
      if (step.chosen === 'refuser') {
        j.push(entreeDeGeste(null, { verbe: 'refuserLeTribut' }));
        startChaseBoarding(get, set);
      } else {
        const spec = deDesPostesPerdus(get(), 1);
        const de = spec && dieStep({ id: 'merPiratesMarin', kind: 'merPiratesMarin', worldOwner: true, icon: 'nautique/vent', label: t('step.seaPiratesMarin'), spec });
        if (de) return { insert: [de] };
        j.push(...livrerLeTribut(get, set, undefined));
      }
      return { applique: j };
    },
    // MDG 14 l.143, l.170
    'merPiratesMarin': (get, set, step) => {
      if (step.de?.result) return { applique: livrerLeTribut(get, set, step.de.result.total) };
    },
    /** Désertion (MDG 14 l.192-202) : l'étape `merDesertion` porte un d100 par membre d'équipage (`desDeLaDesertion`,
     *  `shipCrew.ts`), que `trancherLaRelache` ouvre ; ceux qui tombent sous le nombre désertent.
     *  L'accostage se finalise chez `trancherLaRelache` quand l'étape se résout sur place, sinon à la clôture du slot :
     *  champ `portArrival` de la cascade, `dispatchCascadeDone` → `finalizePortArrival` (#387). */
    'merDesertion': (get, set, step) => {
      if (step.de?.result?.rangs) return { applique: deserter(get, set, step.de.result.rangs) };
    },
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
  reglesDeSucces: {
    [CREW_TEST_SUCCESS_RULE]: crewTestSuccess,
  } satisfies PartDeTable<'reglesDeSucces', typeof REGLES_DE_SUCCES>,
  famillesTirables: [
    tablesDuVoyageEnMer, tableDesPannesDeVapeur,
  ],
  interruptionsDePeril: {
    /** Périls d'AUTEUR de la route (`route.perils`) lus JOUR PAR JOUR — MÊME patron que le terrestre
     *  (travelFlow) : tirage à `chancePct` %, effets appliqués (butin attribué hors combat) ; un effet
     *  `startCombat`/`transition` INTERROMPT la traversée (reprise via `reprendreLeVoyage`). Renvoie `true` si
     *  la traversée s'est arrêtée là (combat/transition d'auteur). */
    // PROTOCOLE DE REPRISE MARITIME : les effets d'un péril interrompant s'appliquent SUR-LE-CHAMP —
    // `reprendreLeVoyage` rejoue la traversée après le combat/la transition. Déclaré au flux ; la chance de
    // chaque péril, elle, est une étape de MONDE construite par la source unique (`authorPerils.ts`).
    [SEA_PERIL_INTERRUPT]: applyPerilEffectsNow,
  } satisfies PartDeTable<'interruptionsDePeril', typeof INTERRUPTIONS_DE_PERIL>,
} satisfies FragmentDeTables;
