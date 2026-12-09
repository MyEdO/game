/**
 * VOYAGE MARITIME jour par jour (MDG 13 « Navigation maritime » + ch.15 « Longs voyages ») —
 * EXTENSION de la machinerie de voyage (`travelFlow`) : mêmes briques (TravelPlan, halte de nuit
 * `ouvrirLeRepos`, entretien quotidien `runDailyUpkeep`, recap), la RÉSOLUTION du jour est navale.
 *
 * Une route MARITIME (`MapRoute.sea`) se voyage sur le NAVIRE DE CAMPAGNE (`state.vessel`) ; sa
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
import { avecSigne } from '../lib/avecSigne';
import type { IdDeLieu } from '../lib/idDeLieu';
import type { IconId } from '../data/schemas/icons';
import { battleRng } from './battleRng';
import { activitiesFor } from '../engine/activities';
import { nomDuNavire } from './carriers';
import { estLeNavireDeCampagne, estUneCoqueNavale, lierLaCoqueDeCampagne, uidDeCampagnePourLaCoque } from './monde/coqueDeCampagne';
import { ouvrirLeRepos } from './restFlow';
import { preparerLEntretienQuotidien } from './horloge';
import { jouerLEntretienDesRoundsEcoules } from './outOfCombatUpkeep';
import { calculerLePasDExposition } from './expositionAMaladie';
import { bandesDeContagion } from './contagion';
import { arriverAuLieu, quitterLeLieu } from './lieuFlow';
import {
  caleSecheDuLieu,
  estBateauFluvial,
  lieuDuGroupe,
  nomDuLieu,
  placeById,
  portDuLieu,
  type CaleSecheFluviale,
  merChaudeSurLaRoute,
  type WorldMap,
  type MapPlace,
  type MapRoute,
} from './worldMap';
import type { TravelPlan, TravelRecapDay } from './travelFlow';
import { finishRecap, segmentDuVoyage } from './travelFlow';
import { noteEvent, rangerLesEvenements } from './evenementDuJour';
import { WORLD_STEP_OWNER, type BatchParticipant } from './pendings';
import {
  crewTestContributors,
  equipageImplique,
  shipMoraleScore,
  applyShipMoraleDelta,
  shipSaboteurDR,
  applyVesselCrewLoss,
  resolveShoreLeaveDesertion,
  shipboardSouls,
  shipUndercrew,
  porteursABord,
  porteursDesBetes,
  contracterABord,
} from './shipCrew';
import { buildAuthorPerilSteps, applyPerilEffectsNow } from './authorPerils';

/** Id du PROTOCOLE de reprise maritime (`authorPerils`) : la mer applique les effets d'un péril
 *  interrupteur sur-le-champ (`reprendreLeVoyage` rejoue la traversée). Exporté pour être NOMMÉ par les
 *  contrats, jamais recopié en littéral. */
export const SEA_PERIL_INTERRUPT = 'voyage-mer';
import { type Scene, type VictoryCondition } from './monde/scene';
import { sceneMetresPerTile } from '../geometry/grid';
import { rectangleDesPonts } from '../data/schemas/catalogue/poseDesPonts';
import { provenanceDesNavires } from './planDeNavire';
import { sceneEnJeu } from './lisiere';
import { freeTilesNear } from './summonFlow';
import { coeurDeLaPartie, collectionDuCatalogue, entreeDe, regle, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { stakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import { libelleOuAbsence, refLabel as refLabelDuCatalogue, testSkillLabel } from '../data/schemas/catalogue/libelles';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { catalogueDu } from '../engine/catalogueDu';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import type { Flow } from '../data/schemas/defs-scenes/effets';
import { buildScene } from './mapSpec';
import type { AuthoredEnemy } from './monde/encounterAuthoring';
import { sceneDuRegistre } from './monde/registreDesScenes';
import { vehicleCombatant } from '../engine/vehicle';
import type { StakeRef, VoyageStakeId, SteamBreakdownEntry } from '../data';
import { profilNavalDe } from '../engine/coque';
import { cargoTotalEnc, findCargoById, removeCargo, spoilCargoByEnc, spoilCargoByPct, type CargoLot } from '../engine/cargo';
import {
  installAmount,
  installCost,
  prixDeLaReparation,
  piecesDeLaReparation,
  blessuresPayeesParLesPieces,
  rollPortRepair,
  rollSteamBreakdown,
  steamBreakdownTriggered,
  shipSizeOfLength,
  propulsionDuNavire,
  milieuDuVoyage,
  STEAM_SKILL,
  type PropulsionDuNavire,
} from '../engine/shipBuild';
import { COMPETENCE_DU_MODE, estCompetenceDePropulsion, type PropulsionKind } from '../engine/propulsion';
import { deMonde, formatDice, roll as rollDice, tirer, type RNG, type Tirage } from '../engine/dice';
import { chebyshev } from '../engine/grid';
import { findTableEntry } from '../engine/tables';
import { rollTest, evaluateTest, isDoubleRoll, extendedTestStep, estJete, cibleMesuree, cibleBrute, ISSUE_AVANT_LE_JET } from '../engine/tests';
import { getTestPolicy } from '../engine/testPolicy';
import type { ModLine } from '../engine/combat';
import { RULE_REF } from '../engine/ruleRefs';
import { testValue, partyAssisted, partyBest, peutTenter, refusPersonneNePeutTenter, type SupportDetail, type TestDesigne } from '../engine/skills';
import { buildWeapon, consommerLaCapacite, encDeLaCapacite } from '../engine/items';
import { maxBy } from '../engine/pick';
import { applyOps, resolveFormula, type Formula, type GameOp, type PairedSense } from '../engine/ops';
import { damageHull, healHull } from './monde/shipDamage';
import { MINUTES_PER_DAY, minutesUntilNext, duskMinute, dayIndex, semainesCompletes, termineUneSemaine } from '../engine/clock';
import { currentSeason } from '../engine/travelStages';
import {
  rollSeaWeather, rollWindDirection, directionOpposee, VENT_DOMINANT, windAspect, tickWindForceDay, windEffect, windAdjustedM,
  seaWeatherLabel, dailyWaterLitres, temperatureDef, seaExposureTestsPerDay, affalerDe, windForces,
  axesImposes, visibilityTestDRMods, type SeaWeather, type WindDirection, type WindAspect,
} from '../engine/seaWeather';
import {
  seaMilesPerDay, orientationOutcome, rollCourseChange, deDuChangementDeCap, foulingEffects, weeklyFoulingLevel,
  lighthouseSpotDifficulty, lighthouseOrientationDR, pursuitDistanceGain,
  pursuitLowMPenalty, voileSansProfil, forcePaceDifficulty, exhaustionDifficulty, reparationMaritime, overspeedRow, overspeedDamage,
} from '../engine/seaNavigation';
import { expireOnRespite, exposureTarget, exposureCoatMods, exposureFirstFailChars, isWeatherWarded } from '../engine/exposure';
import { pursuitOutcome } from '../engine/pursuit';
import { addCondition, poserEtatAAuteur, removeCondition } from '../engine/conditions';
import { effectiveChar, blessuresPosees } from '../engine/characteristics';
import { findSeaHazard, findWhirlpool, strandingOccurs, strandingPenaltyLine, debrisEntangleFor } from '../engine/seaPerils';
import {
  evenementsDeBord, deDesEvenementsDeBord, deDesEvenementsDePort, deDuVoyageRapide, rollPortEvent, rollDaysToNextEvent, manannBase, seaBoardEventById,
  cargoOverload, resolveFastVoyage,
  meteosActives, modificateursAuCarenage, modificateursApresUnEvenement, evitementDuPeril, sommeDesModificateurs,
  type SeaEventDef, type ManannMood, type PortProfile,
} from '../engine/seaVoyage';
import {
  navalMoveMod,
  navalTraitsDe,
  navalTestTypeDR,
  navalNavTestModLines,
  shipHasNavalTrait,
  hullNavalTraits,
  vesselNavalTraits,
} from '../engine/navalTraits';
import { navigationFluviale } from '../engine/riverNavigation';
import type { RefDesignee } from '../data/schemas/grammaire/ref';
import { libelleDeValeur } from '../data/schemas/grammaire/meta';
import { signalDuPortSchema, type SignalDuPort } from '../data/schemas/defs/naval-ports';
import { groupsFor } from '../engine/groups';
import { traverseeCommandee, DEFAULT_VOYAGE_ORDERS, type VoyageOrders, type VoyageCadence } from './voyageCadence';
import {
  ajouterAuRoster,
  crewRoleValue,
  crewTestModParts,
  facteurDuVivreSeul,
  facteursDeVivreSeul,
  moraleBand,
  crewTalentDR,
  UNDERCREW_DR,
  capToSuccesMinime,
  crewTestSuccess,
  rudeEpreuveMoraleDelta,
  SUCCES_MINIME_CAP,
} from '../engine/crewMorale';
import { mangerLaCale, noterLeRepas, rationsDeCale } from '../engine/provisions';
import { toMoney, toBrass, formatMoney, fromBrass } from '../engine/money';
import { conditionCtxDe, payFromGroup, mouvementDeLaBourseDuGroupe, totalDesBourses, refusDesPorteurs } from './bourseFlow';
import {
  appliquerCritiqueDeNavire,
  avarieDeVoile,
  drDuCritiqueDeNavire,
  opsDuCritiqueDeNavire,
  propulsionAvarieeDuNavire,
  reparationDeVoile,
  rollShipCritical,
  voileImproviseeDuNavire,
  type ShipCriticalResolved,
} from '../engine/shipCritical';
import { bandeTriggeredTest } from './combat/triggeredTest';
import {
  drainPendingLog,
  jouerFlowEntier,
  nePeutPasDifferer,
  revealPurpose,
  runFlow,
  indiceDeMembreDuBord,
  comptePorteursDeSuite, MAIN_RENDUE,
  cloturer,
  confierLaSuite,
  fireScheduledEffects,
} from './combatEffects';
import { EMPTY_FLOW, evalCondition } from '../engine/flowCore';
import type { ShipCritKey } from '../data/schemas/catalogue/shipCriticals';
import {
  applyContraction,
  contractionDue,
  diseaseDefs,
  diseaseHasCapability,
  maladieDeclaree,
} from '../engine/disease';
import {
  DIFFICULTE_PAR_DEFAUT,
  libelleDeDifficulte,
  type Combatant,
  type Difficulty,
  type NavalTraitRef,
  type ContexteDeTest,
} from '../engine/types';
import type { PendingSteamSave, PendingCascade, CascadeStep, CascadeStepMeta, CascadeTableResult } from './pendings';
import type { Get, Set } from './flowTypes';
import type { CorpsDesChoix } from './choixDesFenetres';
import type { CampaignVessel, Jeu } from './etat';
import { refuserGeste } from './refusVisible';
import { refusAQuai, refusDeGesteAQuai } from './portFlow';
import {
  openWorldTest,
  composeRollLabel,
  openSequence,
  rollStep,
  monoStep,
  tableStep,
  displayStep,
  bandStep,
  buildBand,
  choiceStep,
  openChoice,
  pousseSi,
  type LigneNommee,
  type RollRequest,
} from './rollSeam';
import { designeGaranti, rollLine } from './ligneDeJet';
import { ligneDeContraction } from './contraction';
import { type BuiltCascadeStep } from './stepBrand';
import { startCascade, jouerLaJournee, pushStep, runCascadeImmediate, type CascadeApplier, type TableStepDef } from './cascade';
import { checkPartyWiped } from './partyWipe';
import { memoParIdentite } from '../lib/memoParIdentite';
import { exposureWaveBand } from './nightBands';
import { dataLabel } from '../data/schemas/dataLabel';
// Tuile de PONT d'une scène de bord : défaut de compilation (`defauts-de-compilation.json`), éditable
// au Codex — la scène d'abordage est compilée, elle n'authore pas son sol.
import { t, t as tr } from '../i18n';
 // `tr` : alias pour les portées où `t` est un identifiant local (résultat de jet)

import { stepPrecision, idDansLaSequence, dieStep } from './rollSeam';
import { coqueParId, equipageApte, inBattleId, porteurParId } from './monde/combatants';
import { touchActors } from './combatOrParty';
import { garanti } from '../lib/garanti';
import { lierLesRetoursDesMarins, referentDuNavire, scinderLeRetourDesMarins } from './navireOps';
import type { PlayerText } from '../i18n/playerText';
import type { FabriqueDuNoyau } from './machinerieDuNoyau';
import type { FragmentDeTables, GenreDEtape, PartDeTable } from './tablesPosees';
import { nomDe } from '../engine/nom';
import { ligneDeTexte, type EntreeDuJournal } from '../engine/journal';
import { type Applique } from '../engine/faits';
import { recapDe } from './recapLine';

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
  /** Effectif TOTAL du navire hostile, chef compris (MDG 15 l.150, l.171). */
  nombre: number;
  label: string;
}

/** Crise NAVALE en cours (un Test d'équipage par manche jusqu'à l'issue). */
export type SeaCrisis =
  | { kind: 'poursuite'; label: string; distance: number; escapeAt: number; foeM: number; foeSkill: number }
  | { kind: 'tourbillon'; label: string; whirlpoolId: string; need: number; progress: number };

/** État NAVAL d'un TravelPlan (route `sea`) — persiste dans la save avec le plan. Un jour de voyage
 *  (`runSeaDay`) est UNE cascade `purpose:'travelDay'` (#275 Ronde 2 cran 3), sans FSM
 *  `step` persistée : le point de reprise EST `pendingCascade`/`suspendedCascades` (noyau/cascade.ts). */
export interface SeaVoyageState {
  /** Cap dominant du trajet (fixe le vent relatif, MDG 13 l.262-270) — d'auteur (`MapRoute.seaHeading`), requis (#416). */
  heading: WindDirection;
  weather: SeaWeather;
  windFrom: WindDirection;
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
  /** Mode de propulsion (`propulsionDuNavire`) ayant mû le navire AUJOURD'HUI et servi à `effMToday` —
   *  SOURCE du référent M de conception du Test de survitesse (#524, `buildOverspeedStep`) et de la
   *  Période de travail (MDG 13 l.62, l.111). Absent = navire non mû à la voile ni aux avirons. */
  modeToday?: PropulsionKind;
  /** Dérive mineure déjà vue (Repères : « sans effet la première fois », ch.13 l.318). */
  minorDrift?: boolean;
  /** Phare aperçu aujourd'hui → bonus d'Orientation (ch.13 l.335/351). */
  lighthouseDR?: number;
  /** Voiles affalées aujourd'hui (vents trop forts) : ancre jetée ou dérive à 25 % (ch.13 l.294). */
  sailsDown?: boolean;
  /** ÉCHOUÉ sur un péril (Rocher/Bas-fonds, MDG 13 l.471-473/497/499, #444) : le navire s'arrête net,
   *  aucune Progression tant qu'un Test de Force (pénalité = `strandingPenalty`) ne l'a pas dégagé. */
  stranded?: { hazardId: string; label: string };
  /** EMPÊTRÉ dans des Débris marins (MDG 13 l.485-491, #444) : pénalité de Man/M tant que le Test
   *  étendu de Force (`hazard.freeTest`) n'a pas dégagé le navire — n'arrête PAS la Progression. */
  entangled?: { hazardId: string; label: string; need: number; progress: number; manDR: number; mMod: number; difficulty: Difficulty };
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
   *  Rude épreuve, JAMAIS la boucle jour par jour). `palierId`/`roll`/`result`/`crewDR`/`manannTens` : cran du
   *  d10 calculé (persisté pour narrer au moment RÉEL de l'application, jamais avant) ; `pendingFinalize` =
   *  le palier reste à appliquer (après un abordage ancré éventuel — `finalizeFastVoyage` est ré-entrant). */
  fast?: {
    days: number; weeks: number; palierId?: string; roll?: number; result?: number; crewDR?: number;
    manannTens?: number; pendingFinalize?: boolean;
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
  manann: number;
  waterLitres?: number;
  daysLeft: number;
}

/** Précipitations du jour de mer ACTIF (MDG 13 l.185) — la déclaration `pont` d'une ligne de jet
 *  (`ligneDeJet.rollLine`) hors combat, et la source de `Combatant.envPrecipitation` à l'ouverture d'un combat. `undefined` hors
 *  voyage maritime. */
export function activeSeaPrecipitation(get: () => Pick<Jeu, 'travelPlan'>): string | undefined {
  return get().travelPlan?.sea?.weather.precipitations;
}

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

/** Humeur de Manann du navire de campagne (défaut : registre neuf). */
export function vesselManann(vessel: CampaignVessel | null, cat: Catalogue): ManannMood {
  return vessel?.manann ?? manannBase(cat);
}

/** Facteur de Moral de disette (MDG 14 l.171). */
const FOOD_SHORTAGE_FACTOR = 'nourriture-insuffisante';

/** Le Test d'Exposition de la route de mer (Résistance). MDG 13 l.203-225 */
const SUJET_RESISTANCE = { skill: { id: 'resistance' }, characteristic: 'endurance' } as const;

/**
 * VIVRES de l'équipage PNJ sur `days` jour(s) depuis l'heure de jeu : l'effectif nominal (`shipboardSouls().crew`)
 * mange une ration par marin et par jour sur `vessel.provisions` (`mangerLaCale`). Le dernier jour fait la nourriture
 * du prochain recalcul hebdomadaire : à court, `nourriture-insuffisante` ; couvert par un seul vivre, le facteur qui
 * le déclare (`vivreSeul`, crew-morale.json) ; les deux s'excluent. Le repas de chaque jour écrit le régime de bord
 * de l'équipage collectif (`noterLeRepas`). `provisions` absent : vivres non suivis, aucune consommation.
 * MDG 14 l.143, l.156, l.166, l.171, l.230-232, l.238, l.263 ; #245 ; #1652 ; #4058 ; #4243
 */
function consumeCrewProvisions(get: Get, set: Set, days: number): EntreeDuJournal[] {
  const { vessel, gameTime: now, catalogue } = get();
  if (!vessel) return [];
  const crew = shipboardSouls(get()).crew;
  const need = crew * Math.max(0, days);
  if (vessel.provisions == null || need <= 0) return [];
  const { lots: provisions, manque, repas } = mangerLaCale(vessel.provisions, crew, days, now, catalogue);
  const left = rationsDeCale(provisions);
  const short = manque > 0;
  const vivre = repas[repas.length - 1];
  const seul = vivre ? facteurDuVivreSeul(vivre, catalogue)?.id : undefined;
  const actif = short ? FOOD_SHORTAGE_FACTOR : seul ?? null;
  const deVivreSeul = facteursDeVivreSeul(catalogue);
  const factors = [
    ...vessel.morale.factors.filter((f) => f !== FOOD_SHORTAGE_FACTOR && !deVivreSeul.includes(f)),
    ...(actif ? [actif] : []),
  ];
  set({ vessel: { ...vessel, provisions, morale: { ...vessel.morale, factors } } });
  const equipage = porteursABord(get, set).find((p) => p.id === WORLD_STEP_OWNER);
  if (equipage) {
    for (const r of repas) noterLeRepas(equipage.porteur, r, catalogue);
    equipage.ecrire();
  }
  return [ligneDeTexte(short
    ? t('sv.crewFoodOut')
    : t('sv.crewFoodLeft', { need, left, s: left > 1 ? 's' : '' }))];
}

/** RECHARGE les Blessures du Combattant-coque de trajet depuis `vessel.wounds` — SOURCE UNIQUE (#296).
 *  Réutilisée au build du plan (`voyageShip`/`riverHull`, coque de trajet REPART de l'état sauvegardé)
 *  et à la reprise d'un voyage interrompu (`reprendreLeVoyage`, ex. combat naval : le writeback de
 *  `finalizeBattle` sur `vessel.wounds` doit se propager à la coque de trajet, sinon le prochain
 *  `persistHullWounds` l'écraserait avec sa valeur PRÉ-combat périmée — c'est le bug caché du #296). */
export function syncHullWoundsFromVessel(hull: Combatant, vessel: Pick<CampaignVessel, 'wounds'>): void {
  if (vessel.wounds) hull.wounds = { ...hull.wounds, current: Math.min(vessel.wounds.current, hull.wounds.max) };
}

/** MDG 13 l.692, l.710-718 */
export function synchroniserAvariesDuNavire(hull: Combatant, vessel: Pick<CampaignVessel, 'wounds' | 'criticals'>): void {
  syncHullWoundsFromVessel(hull, vessel);
  hull.critEntriesSuffered = vessel.criticals ? [...vessel.criticals] : undefined;
}

const VOIE_D_EAU = 'voie-d-eau';

/** MDG 13 l.670-676, l.740-744 */
function indiceDesVoiesDEau(critiques: readonly string[] | undefined, cat: Catalogue): number {
  const pionsParEtat = new Map<string, number>();
  for (const critique of critiques ?? []) {
    for (const op of opsDuCritiqueDeNavire(critique, cat)) {
      if (op.op !== 'condition' || typeof op.value !== 'number') continue;
      const id = op.id.id;
      pionsParEtat.set(id, (pionsParEtat.get(id) ?? 0) + op.value);
    }
  }
  return pionsParEtat.get(VOIE_D_EAU) ?? 0;
}

export function fixerLesCritiquesDuNavire(get: Get, set: Set, vessel: CampaignVessel, criticals: string[]): void {
  const prochain = { ...vessel, criticals };
  const plan = get().travelPlan;
  const coque = coqueDuNavireDeCampagne(plan, vessel);
  if (!coque || !plan) { set({ vessel: prochain }); return; }
  const vehicle = { ...coque, conditions: coque.conditions.map((etat) => ({ ...etat })) };
  synchroniserAvariesDuNavire(vehicle, prochain);
  const { catalogue } = get();
  const voieColmatee = indiceDesVoiesDEau(vessel.criticals, catalogue) - indiceDesVoiesDEau(criticals, catalogue);
  if (voieColmatee > 0) removeCondition(vehicle, VOIE_D_EAU, voieColmatee, [], get().catalogue);
  set({ vessel: prochain, travelPlan: { ...plan, vehicle } });
}

/** Le navire de campagne, ses données de type et sa COQUE de trajet (Blessures PERSISTÉES, #30). */
export function voyageShip(get: Get<Jeu & Partial<CatalogueDeLaPartie>>): { vessel: CampaignVessel; hull: Combatant } | null {
  const s = get();
  const vessel = s.vessel;
  if (!vessel) return null;
  const cat = catalogueDu(s);
  const v = entreeDe('vehicles', vessel.vehicleId, cat);
  if (!v?.ship) return null;
  const hull = vehicleCombatant(v, vessel.uid, 'maritime');
  if (!hull) return null;
  lierLaCoqueDeCampagne(hull, vessel);
  hull.label = nomDuNavire(vessel, cat); // #230 — le rendu reste keyé par creatureId
  synchroniserAvariesDuNavire(hull, vessel);
  const voiesDEau = indiceDesVoiesDEau(vessel.criticals, cat);
  if (voiesDEau) poserEtatAAuteur(hull, VOIE_D_EAU, voiesDEau, null, {}, undefined, cat);
  hull.upgrades = vessel.upgrades ? [...vessel.upgrades] : undefined;
  hull.saboteurDR = vessel.saboteurDR;
  hull.cargoEnc = cargoTotalEnc(vessel.cargo ?? []); // #243 — surcharge (cargoOverload) sur la manœuvre de trajet
  return { vessel, hull };
}

/** La coque de trajet quand le voyage porte cette instance du navire de campagne. */
export function coqueDuNavireDeCampagne(plan: TravelPlan | null | undefined, vessel: CampaignVessel | null | undefined): Combatant | undefined {
  const coque = plan?.vehicle;
  if (estLeNavireDeCampagne(coque, vessel)) return coque;
  if (plan?.sea && vessel && vessel.uid === undefined && coque?.creatureId === vessel.vehicleId) return coque;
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

/** Fixe ABSOLUMENT les Blessures de coque du navire de campagne (effet d'auteur `adjustVessel`, #308) —
 *  écrit `vessel.wounds` PUIS resynchronise la copie de travail `travelPlan.vehicle` si un voyage est
 *  actif dessus (sinon la prochaine `persistHullWounds` l'écraserait avec la valeur pré-effet périmée,
 *  même trou que #296 côté delta). */
export function setVesselHull(get: Get, set: Set, current: number, max: number): void {
  const vessel = get().vessel;
  if (!vessel) return;
  const reste = Math.max(0, Math.min(current, max));
  set({ vessel: avecBlessuresDeCoque(vessel, reste, max) });
  const plan = get().travelPlan;
  const coque = coqueDuNavireDeCampagne(plan, vessel);
  if (plan && coque) set({ travelPlan: { ...plan, vehicle: { ...coque, wounds: blessuresPosees(coque, max, reste, get().catalogue) } } });
}

/** Inflige `amount` Dégâts à la coque de TRAJET (`hull`, `travelPlan.vehicle`) et PERSISTE aussitôt sur
 *  `vessel.wounds` (#296) — UNE écriture, jamais un `damageHull` orphelin de sa persistance (c'était le
 *  double chemin : certains sites persistaient au coup par coup, d'autres seulement en fin de jour, la
 *  fenêtre entre les deux pouvait écraser une valeur plus fraîche écrite ailleurs, ex. fin de combat naval). */
export function damageVesselHull(get: Get, set: Set, hull: Combatant, amount: number): EntreeDuJournal[] {
  const j = damageHull(hull, amount, get().forgerUnId);
  const plan = get().travelPlan;
  if (plan) set({ travelPlan: { ...plan } }); // bump de référence : la mutation en place de `hull` doit se voir
  persistHullWounds(get, set);
  return j;
}

/** Inflige `amount` Dégâts au navire de campagne hors combat : à sa coque de trajet quand un voyage la porte
 *  (`damageVesselHull`), sinon à sa coque bâtie de `vessel` (`voyageShip`), écrite par `setVesselHull`.
 *  `null` sans navire de campagne dont la donnée porte une coque. */
export function damageCampaignVessel(get: Get, set: Set, amount: number): EntreeDuJournal[] | null {
  const coque = coqueDuNavireDeCampagne(get().travelPlan, get().vessel);
  if (coque) return damageVesselHull(get, set, coque, amount);
  const ship = voyageShip(get);
  if (!ship) return null;
  const journal = damageHull(ship.hull, amount, get().forgerUnId);
  setVesselHull(get, set, ship.hull.wounds.current, ship.hull.wounds.max);
  return journal;
}

/** Restaure `amount` Blessures à la coque de TRAJET et PERSISTE aussitôt sur `vessel.wounds` — pendant
 *  de `damageVesselHull` pour les soins. */
export function healVesselHull(get: Get, set: Set, hull: Combatant, amount: number): EntreeDuJournal[] {
  const j = healHull(hull, amount, get().forgerUnId);
  const plan = get().travelPlan;
  if (plan) set({ travelPlan: { ...plan } });
  persistHullWounds(get, set);
  return j;
}

/** VOIE D'EAU (lot D #327) : une coque percée/heurtée « gâte 1d10 Enc » de cargaison (MSRC 7 l.101 /
 *  MDG, cf. `engine/cargo.ts`). Route sur la SOURCE UNIQUE `vessel.cargo` via le tronc `spoilCargoByEnc`.
 *  Renvoie le journal (vide si rien à gâter). Câblé sur les avaries de coque EXISTANTES (collision maritime,
 *  coque percée fluviale) — jamais un mécanisme neuf. */
export function spoilVesselCargoOnLeak(get: Get, set: Set): EntreeDuJournal[] {
  const vessel = get().vessel;
  if (!vessel?.cargo?.length) return [];
  const enc = rollDice(1, 10, battleRng());
  const r = spoilCargoByEnc(vessel.cargo, enc);
  if (!r.removed) return [];
  set({ vessel: { ...vessel, cargo: r.lots } });
  // MSRC 7 l.101 / MDG
  return [ligneDeTexte(t('sv.leakSpoils', { enc: r.removed }))];
}

/** `propulsionDuNavire` MARITIME de la COQUE `hull` (au `mode` du jour d'un navire mixte), que le schéma
 *  de véhicule garantit (MDG 12 l.131). PUR. */
function seaRig(hull: Combatant, mode: PropulsionKind | undefined, cat: Catalogue): PropulsionDuNavire {
  return propulsionEnMer(navireDeLaCoque(hull), mode, cat);
}

interface NavireDeMer {
  vehicleId: string | undefined;
  upgrades?: NavalTraitRef[];
  criticals?: readonly string[];
}

function navireDeLaCoque(hull: Combatant): NavireDeMer {
  return { vehicleId: hull.creatureId, upgrades: hull.upgrades, criticals: hull.critEntriesSuffered };
}

/** MDG 13 l.17-19, l.298, l.710-718 */
function propulsionEnMer({ vehicleId, upgrades, criticals }: NavireDeMer, mode: PropulsionKind | undefined, cat: Catalogue): PropulsionDuNavire {
  return garanti(propulsionAvarieeDuNavire(vehicleId, upgrades, 'maritime', criticals, mode, cat), vehicleId, 'propulsion du navire');
}

/** MDG 13 l.710-718 */
function mApresAvarie(m: number, mode: PropulsionDuNavire['mode'], critiques: readonly string[] | undefined, cat: Catalogue): number {
  if (mode !== 'voile') return m;
  const { mMod, facteur } = avarieDeVoile(critiques, cat);
  return Math.max(0, m + mMod) * facteur;
}

/** M de CROISIÈRE du navire : M du gréement + `navalMoveMod` de ses Traits et Améliorations ; à la
 *  vapeur, M du moteur. Socle du M du jour (`effectiveSeaM`), de la traversée rapide, des jours restants
 *  et de l'estimation de la carte du monde (#3059). MDG 12 l.293 ; MDG 12 l.311. PUR. */
export function mDeCroisiere(navire: NavireDeMer, cat: Catalogue = catalogueDuProcessus()): number {
  const rig = propulsionEnMer(navire, undefined, cat);
  const base = rig.mode === 'vapeur' ? rig.m : rig.m + navalMoveMod(navalTraitsDe(navire.vehicleId, navire.upgrades, cat), cat);
  return mApresAvarie(base, rig.mode, navire.criticals, cat);
}

/** Pourquoi un navire ne peut pas prendre la mer : aucun Mouvement de croisière (MDG 15 l.57-70) ou
 *  cale chargée au-delà du plafond dur (MDG 12 l.70-75). */
export type RefusDAppareiller = { motif: 'immobile' } | { motif: 'cale'; ratioPct: number };

/** Refus d'appareiller du navire (`null` : en état). Source unique du départ en mer (`buildSeaPlan`)
 *  et de l'écran de la carte du monde (#3059). PUR. */
export function refusDAppareiller(navire: NavireDeMer & { cargo?: CargoLot[] }, cat: Catalogue = catalogueDuProcessus()): RefusDAppareiller | null {
  if (mDeCroisiere(navire, cat) <= 0) return { motif: 'immobile' };
  const contenance = garanti(entreeDe('vehicles', navire.vehicleId, cat)?.ship, navire.vehicleId, 'profil naval').capacity;
  const cale = cargoOverload(cargoTotalEnc(navire.cargo ?? []), contenance, cat);
  return cale.canSail ? null : { motif: 'cale', ratioPct: cale.ratioPct };
}

/** Libellé d'un refus d'appareiller. */
export function raisonDuRefusDAppareiller(refus: RefusDAppareiller): string {
  return refus.motif === 'cale' ? t('sv.refusCale', { pct: refus.ratioPct }) : t('sv.refusImmobile');
}

/** Blessures de coque d'un navire de campagne : maximum, courantes, à restaurer. SOURCE UNIQUE du devis de
 *  chantier et des réparations. PUR. */
export function blessuresDeCoqueARestaurer(vessel: CampaignVessel, cat: Catalogue = catalogueDuProcessus()): { max: number; current: number; missing: number } {
  const max = vessel.wounds?.max ?? entreeDe('vehicles', vessel.vehicleId, cat)?.hull?.char.B ?? 0;
  const current = vessel.wounds?.current ?? max;
  return { max, current, missing: max - current };
}

/** Refus d'un départ en mer (`null` : le navire de campagne appareille) — les cas où `buildSeaPlan` rend
 *  `null`. Lu par `refusDeDepart` (`travelFlow`) et par l'estimation de la carte du monde (#3059). */
export function refusDuDepartEnMer(get: Get<Jeu & Partial<CatalogueDeLaPartie>>): string | null {
  const ship = voyageShip(get);
  if (!ship) return t('tf.sansNavire');
  const refus = refusDAppareiller(ship.vessel, catalogueDu(get()));
  return refus ? raisonDuRefusDAppareiller(refus) : null;
}

/** MDG 13 l.262-286 ; MDG 12 l.246-264/311 ; MSRC 12 l.137 */
function effectiveSeaM(get: Get): { m: number | null; sail: boolean; mode: PropulsionKind | null; affaler: boolean; avarieBloquante?: true } {
  const plan = get().travelPlan!;
  const sea = plan.sea!;
  const hull = plan.vehicle!;
  const vd = profilNavalDe(hull, get().catalogue);
  const traits = hullNavalTraits(hull, get().catalogue);
  const vessel = get().vessel;
  const propulsion = seaRig(hull, undefined, get().catalogue);
  if (propulsion.mode === 'vapeur') return { m: propulsion.m, sail: false, mode: null, affaler: false };
  const sail = propulsion.mode === 'voile';
  const avarieBloquante = sail && avarieDeVoile(hull.critEntriesSuffered, get().catalogue).bloque;
  const croisiere = propulsion.m + navalMoveMod(traits, get().catalogue);
  const fouling = foulingEffects(vessel?.fouling?.level ?? 0, get().catalogue);
  // Forcer le rythme (MDG 13 l.95-107) : le bonus de M du jour n'est acquis que si le Test de
  // Voile/Ramer du jour a été RÉUSSI ('reussite' — posé par la boucle à l'étape Progression).
  const pace = sea.paceToday === 'reussite' ? sea.forcePace ?? 0 : 0;
  // Surcharge de la cale (MDG 12 l.72-74) : −1/−2/−3 M par palier d'Encombrement supplémentaire.
  const overloadM = cargoOverload(cargoTotalEnc(vessel?.cargo ?? []), vd?.capacity ?? 0, get().catalogue).mMod;
  // Empêtré dans des Débris marins (MDG 13 l.487-489, #444) : pénalité de M tant que non dégagé.
  const entangleM = sea.entangled?.mMod ?? 0;
  // Modificateurs d'événement posés sur le navire (op `navireMod`) : MDG 15 l.184-185, l.187-188, l.228
  const modsM = sommeDesModificateurs(vessel?.modificateurs, get().gameTime, 'm');
  const baseM = croisiere + fouling.mMod + modsM + pace + overloadM + entangleM;
  const aspect = windAspect(sea.heading, sea.windFrom);
  // MSRC 12 l.137
  const rigging = shipHasNavalTrait(traits, 'greement-de-course') ? 'greement' : shipHasNavalTrait(traits, 'clinfoc') ? 'clinfoc' : 'none';
  const cell = windEffect(sea.weather.vent, aspect, rigging, get().catalogue);
  const mAuVent = windAdjustedM(Math.max(0, baseM), cell, sail);
  const m = avarieBloquante ? 0 : mAuVent === null ? null : mApresAvarie(mAuVent, propulsion.mode, hull.critEntriesSuffered, get().catalogue);
  const affaler = !!(cell.affaler && sail);
  return { m, sail, mode: propulsion.mode, affaler, ...(avarieBloquante ? { avarieBloquante: true } : {}) };
}

// ── Test d'équipage de VOYAGE (MDG 14 l.39) ────────────────────────────────

/** Étape À PARTICIPANTS (batch, seam de jet #275 Décision 4 cran 1/2) d'un Test d'équipage de VOYAGE
 *  (MDG 14 l.39) — construit les contributeurs
 *  (`crewTestContributors`) et pose Moral/sabotage/traits navals en `meta` (agrégés à la validation par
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
  const navigation = seaRig(ship, plan.sea?.modeToday, catalogue).competence;
  const contributors = crewTestContributors(ship, party, testTypeId, new Set(party.map((h) => h.id)), navigation, opts.sense, catalogue);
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
  // `bonusSlOnSuccess` = +DR de Talent baké (Commandant émérite, MDG 09 l.54).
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
      bonusSlOnSuccess: role ? crewTalentDR(a.crew, role, navigation, catalogue) : 0,
      ...(modificateurDR ? { meta: { modificateurDR } } : {}),
      result: null,
      // La Compétence RÉELLEMENT tenue par le rôle (`crewRoleValue().used`) est celle qui se décompose ;
      // le modificateur de Test d'équipage des effets actifs (chanson de marin, `MDG 09 l.224`) est
      // DÉJÀ fondu dans `rv.value` : il se déclare en `dansLaValeur` et sort en chip NOMMÉE par son
      // effet émetteur. Un membre qui ne peut pas tenter son rôle DÉCLARE son refus : la ligne naît
      // résolue (`rollStep`, LDB 09 l.30 ; #2588 Q1). Sans rôle résolu, la valeur vient d'une autre
      // formule : elle se DÉCLARE comme telle.
      ...rollStep(rv?.refus != null
        ? { actor: a.crew, test: { skill: rv.used, sense: opts.sense }, difficulty, refus: rv.refus }
        : rv?.used
          ? {
            actor: a.crew, test: { skill: rv.used, sense: opts.sense },
            valeur: rv.value, difficulty,
            ...(crewTestModParts(a.crew).length ? { dansLaValeur: crewTestModParts(a.crew) } : {}),
            ...(navDir.length && rv.used.id === navigation.id ? { surLaCible: navDir } : {}),
            pont,
          }
          : { valeur: rv?.value ?? 0, valeurEtrangere: true, difficulty, pont }, catalogue),
    };
  });
  const saboteur = shipSaboteurDR(ship); // MDG 14 l.45-47 : −1..−5 DR plats, aussi en voyage (#214)
  // #221 : Traits/Améliorations navals ciblant CE type de Test d'équipage (op `skillDRBonus` à `testType`,
  // ex. Proue-idole de Stromfels → Poursuite) — agnostique de la compétence tenue par le représentant.
  const traitDR = navalTestTypeDR(hullNavalTraits(ship, catalogue), testTypeId, catalogue);
  // Modificateurs d'événement posés sur le navire (op `navireMod`) : MDG 15 l.184-185
  const navDirDR = testType?.steering ? sommeDesModificateurs(get().vessel?.modificateurs, get().gameTime, 'manDR') : 0;
  // MANQUE DE BRAS (MDG 14 l.55) — s'applique à TOUT Test d'équipage, voyage compris : −2 DR par tranche de
  // 10 % manquante ET plafond au Succès Minime. En campagne l'attrition vient des pertes d'équipage
  // (`vessel.crewLost`, MDG 15 l.245) — MÊME couture que le combat (`shipUndercrew`).
  const undercrew = shipUndercrew(get, ship, party);
  // Le naval verse ses paramètres de formule DÉJÀ chiffrés en `meta` NEUTRE (bande de Moral + sabotage +
  // traits + Manque de bras, et son plafond) et l'ID de son prédicat de succès (`crew-test` →
  // `crewTestSuccess`, MDG 14 l.13) : l'agrégat générique ne connaît aucun seuil naval.
  const flatDR = moraleBand(shipMoraleScore(get, ship), catalogue).crewTestDR + saboteur + traitDR + navDirDR + (opts.extraDR ?? 0) + undercrew.dr;
  const modsDR = opts.distanceVueM === undefined ? [] : visibilityTestDRMods(plan.sea?.weather.visibilite, opts.distanceVueM, catalogue);
  // La POSSESSION de la bande est posée par le socle (`bandStep`) : N contributeurs ⇒ `groupOwner`, un
  // seul ⇒ son porteur. Déclarée nulle part ici — c'est ce qui laissait la fenêtre à l'hôte seul (#1268).
  return bandStep({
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
}

/** Options d'une étape de Test d'équipage (`etapeDEquipage`). */
type CrewStepOpts = { sense?: PairedSense; distanceVueM?: number; extraDR?: number; difficulty?: Difficulty; icon?: IconId; contexte?: ContexteDeTest };

/** Test d'équipage d'une étape de voyage dont le `kind` est l'id de son enjeu : ce que CE jet change, jamais
 *  la règle-cadre du remplacement par un Test d'équipage (MDG 14 l.63). */
export function buildVoyageCrewStep(get: Get, testTypeId: string, kind: Extract<GenreDEtape, VoyageStakeId>, opts: CrewStepOpts = {}): BuiltCascadeStep | undefined {
  return etapeDEquipage(get, testTypeId, kind, stakeRef('voyage', kind, undefined, get().catalogue), opts);
}

/** Étape du jour qui se joue même sans titulaire : le Test d'équipage, ou à défaut la même étape (même id,
 *  même `kind`) portée par le monde, sans jet ni issue, titrée par son enjeu ; son applier joue alors le
 *  repli sans résultat (`totalDeCrise`, applier `equipage-embuscade`). MDG 14 l.55 */
function etapeDEquipageOuDuMonde(get: Get, testTypeId: string, kind: Extract<GenreDEtape, VoyageStakeId>, opts: CrewStepOpts = {}): BuiltCascadeStep {
  return buildVoyageCrewStep(get, testTypeId, kind, opts) ?? displayStep({
    id: idDansLaSequence(get, kind), kind, worldOwner: true, icon: opts.icon ?? 'voyage/ancre',
    label: refLabelDuCatalogue('stakes', { id: kind }, undefined, get().catalogue),
  });
}

/** Refus NOMMÉ de Forcer le rythme quand personne ne peut tenter son Test (MDG 13 l.97, LDB 09 l.30) ; `null`
 *  sinon. Le geste de départ (`WorldMapView`) et l'étape du jour en dérivent. */
export function forcePaceRefus(party: Combatant[], competence: RefDesignee, cat: Catalogue = catalogueDuProcessus()): string | null {
  return partyBest(party, { skill: competence }, undefined, undefined, cat) ? null : refusPersonneNePeutTenter({ skill: competence });
}

/** Étape MONO « Forcer le rythme » (MDG 13 l.95-107, `mer-forcer-le-rythme`, applier ci-dessous) : le meilleur
 *  PJ soutenu (LDB 12) tente le Test de Voile/Ramer du jour. `undefined` = pas demandé, déjà tranché
 *  aujourd'hui, vapeur (ni voiles ni avirons à forcer), ou personne qui puisse tenter (refus nommé au
 *  journal ; MDG 13 l.97, LDB 09 l.30). */
function buildForcePaceStep(get: Get, set: Set): BuiltCascadeStep | undefined {
  const plan = get().travelPlan!;
  const sea = plan.sea!;
  if (!sea.forcePace || sea.paceToday != null) return undefined;
  const propulsion = seaRig(plan.vehicle!, undefined, get().catalogue);
  if (propulsion.mode === 'vapeur') return undefined;
  const rig = propulsion.mode;
  const diff = forcePaceDifficulty(sea.forcePace, rig, get().catalogue);
  if (!diff) return undefined;
  const refus = forcePaceRefus(get().party, propulsion.competence, get().catalogue);
  if (refus) { tell(get, set, [ligneDeTexte(t('sv.paceRefus', { refus }))]); return undefined; }
  const skill = propulsion.competence;
  const modificateurDR = drDuCritiqueDeNavire(plan.vehicle?.critEntriesSuffered, skill.id, get().catalogue);
  const best = partyAssisted(get().party, { skill }, undefined, undefined, get().catalogue)!;
  const test = { skill, label: t('sv.forcePace') };
  return monoStep({
    id: 'mer-forcer-le-rythme', kind: 'mer-forcer-le-rythme', actor: best.actor, icon: 'voyage/navire-a-voile',
    label: composeRollLabel(best.actor, t('sv.forcePace'), test, get().catalogue),
    difficulty: diff,
    // Le Soutien est un bonus AU TEST (LDB 12, fiche `soutien`) : la valeur SOUTENUE (`best.value`,
    // Soutien fondu par `partyAssisted`) donne la CIBLE — sans elle, la cible se recalculerait depuis
    // la carac NUE et les soutiens ne changeraient rien au jet (recette #1117).
    ligne: { test: { skill }, valeur: best.value, soutien: best.support, pont: activeSeaPrecipitation(get) },
    stake: stakeRef('voyage', 'mer-forcer-le-rythme', { values: { paceM: sea.forcePace ?? 0 } }, get().catalogue),
    meta: { forcePace: sea.forcePace, manieurs: manieursDe(best), ...(modificateurDR ? { modificateurDR } : {}) },
  }, get().catalogue);
}

/** Compétence des Tests de Navigation du navire du voyage (MDG 13 l.18-19, l.32). */
function helmSkill(get: Get): RefDesignee {
  return seaRig(get().travelPlan!.vehicle!, undefined, get().catalogue).competence;
}

/** Étape MONO « Test de Navigation » de PROGRESSION (MDG 13 l.18-19, l.32, l.64-66 ; `helmSkill`), DR lu par
 *  `applySeaProgress`. `undefined` = aucun PJ éligible. */
function buildNavProgressionStep(get: Get): BuiltCascadeStep | undefined {
  const skill = helmSkill(get);
  const modificateurDR = drDuCritiqueDeNavire(get().travelPlan?.vehicle?.critEntriesSuffered, skill.id, get().catalogue);
  const best = partyAssisted(get().party, { skill }, undefined, undefined, get().catalogue);
  if (!best) return undefined;
  const test = { skill, label: t('sv.navigation') };
  const diff: Difficulty = 'intermediaire';
  return monoStep({
    id: 'merProgressionNavigation', kind: 'merProgressionNavigation', actor: best.actor, icon: 'voyage/ancre',
    label: composeRollLabel(best.actor, t('sv.progression'), test, get().catalogue),
    difficulty: diff,
    ligne: { test: { skill }, valeur: best.value, soutien: best.support, pont: activeSeaPrecipitation(get) },
    stake: stakeRef('voyage', 'progression-navigation', undefined, get().catalogue),
    meta: {
      ...(estCompetenceDePropulsion(skill.id) ? { manieurs: manieursDe(best) } : {}),
      ...(modificateurDR ? { modificateurDR } : {}),
    },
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
  const cargoEnc = cargoTotalEnc(vessel?.cargo ?? []);
  const line = strandingPenaltyLine(shipEnc, cargoEnc, RULE_REF['echouer-en-mer']);
  return line ? [line] : [];
}

/** Étape MONO « Dégagement » (Test de Force, #444) — partagée par l'Échouage (`mer-degagement`,
 *  MDG 13 l.471-473) et l'empêtrement dans des Débris marins (`mer-degagement-debris`, l.491, Test
 *  étendu). `penalite` = les malus sur la cible (l.473). `undefined` = aucun PJ éligible à la Force. */
function buildStrandedOrEntangledStep(get: Get, difficulty: Difficulty, kind: Extract<GenreDEtape, VoyageStakeId>, { penalite = [], stakeValues }: { penalite?: ModLine[]; stakeValues?: Record<string, number> } = {}): BuiltCascadeStep | undefined {
  const force = partyAssisted(get().party, { characteristic: 'force' }, undefined, undefined, get().catalogue);
  if (!force) return undefined;
  const test = { characteristic: 'force' as const };
  return monoStep({
    id: kind, kind, actor: force.actor, icon: 'voyage/reparer',
    label: composeRollLabel(force.actor, t('sv.degagement'), test, get().catalogue),
    difficulty,
    ligne: { test: { characteristic: 'force' }, valeur: force.value, soutien: force.support, surLaCible: penalite, pont: activeSeaPrecipitation(get) },
    stake: stakeRef('voyage', kind, { values: stakeValues }, get().catalogue),
  }, get().catalogue);
}

/** Ligne du Test du VAISSEAU (MDG 12 l.58, MDG 13 l.125, l.148) : l'Endurance de la coque, tenue par le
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
  // Référent M = le mode PERSISTÉ du jour (`modeToday`, navire mixte, #524).
  const rig = seaRig(hull, sea.modeToday, cat);
  const baseM = mApresAvarie(rig.m, rig.mode, hull.critEntriesSuffered, cat);
  const row = overspeedRow(baseM, sea.effMToday, cat);
  if (!row) return undefined;
  return monoStep({
    id: `mer-survitesse-${index}`, kind: 'mer-survitesse', monde: true, icon: 'voyage/navire-a-voile',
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
    id: 'mer-salissures', kind: 'mer-salissures', monde: true, icon: 'voyage/navire-a-voile',
    label: composeRollLabel(hull, t('sv.foulingTest'), { characteristic: 'endurance' }, cat),
    difficulty: regle('mer-salissures-difficulte', cat),
    ligne: ligneDuVaisseau(hull, cat),
    stake: stakeRef('voyage', 'mer-salissures', undefined, cat),
    meta: { foulingDay },
  }, cat);
}

/** La coque `hull` est tenue par une réparation temporaire : marqueur du navire de campagne quand elle est la sienne,
 *  de l'état fluvial du bateau de la route sinon. MDG 13 l.651 ; MSRC 7 l.117 */
export function reparationTemporaireTient(get: Get, hull: Combatant): boolean {
  const vessel = get().vessel;
  if (vessel && estLeNavireDeCampagne(hull, vessel)) return !!vessel.reparationTemporaire;
  const plan = get().travelPlan;
  return plan?.vehicle?.id === hull.id && !!plan.river?.reparationTemporaire;
}

/** Pose le marqueur de réparation temporaire de la coque de trajet, au porteur que lit `reparationTemporaireTient`.
 *  MDG 13 l.651 ; MSRC 7 l.117 */
export function poserLaReparationTemporaire(get: Get, set: Set): void {
  const plan = get().travelPlan;
  const vessel = get().vessel;
  if (vessel && coqueDuNavireDeCampagne(plan, vessel)) set({ vessel: { ...vessel, reparationTemporaire: true } });
  else if (plan?.river) set({ travelPlan: { ...plan, river: { ...plan.river, reparationTemporaire: true } } });
}

/** Étape MONO du Test d'Endurance de la coque `hull` tenue par une réparation temporaire, tenue par le MONDE :
 *  `kind` et enjeu de même id, `id` = son adresse dans la séquence, `meta.hullId` = la coque qui le joue.
 *  `undefined` si la coque n'est pas tenue par une réparation temporaire. MDG 13 l.651 ; MSRC 7 l.117 */
export function etapeDeLaReparationTemporaire(
  get: Get, hull: Combatant, id: string, kind: 'mer-reparation-temporaire' | 'fleuve-reparation-temporaire', difficulty: Difficulty, failDamage: Tirage,
): BuiltCascadeStep | undefined {
  if (!reparationTemporaireTient(get, hull)) return undefined;
  const { catalogue: cat } = get();
  return monoStep({
    id, kind, monde: true, icon: 'voyage/reparer',
    label: composeRollLabel(hull, t('sv.reparationTemporaire'), { characteristic: 'endurance' }, cat),
    difficulty,
    ligne: ligneDuVaisseau(hull, cat),
    stake: stakeRef('voyage', kind, { values: { degats: formatDice(failDamage.dice) } }, cat),
    meta: { hullId: hull.id },
  }, cat);
}

/** Issue du Test d'Endurance d'une réparation temporaire : l'échec ouvre le dé `failDamage` des Dégâts de la
 *  coque qui a joué le Test (`reparation-temporaire-degats`). MDG 13 l.651 ; MSRC 7 l.117 */
export function appliquerLaReparationTemporaire(get: Get, set: Set, step: CascadeStep, failDamage: Tirage): ReturnType<CascadeApplier> {
  if (!step.result) return;
  const line = ligneDeTexte(t(step.result.success ? 'sv.reparationTemporaireTient' : 'sv.reparationTemporaireCede'));
  noteSeaLine(get, set, [line]);
  const degats = step.result.success ? undefined : dieStep({
    id: `${step.id}-degats`, kind: 'reparation-temporaire-degats', worldOwner: true, icon: 'voyage/reparer',
    label: t('sv.reparationTemporaireDegats'), spec: failDamage.dice, meta: { hullId: String(step.meta?.hullId) },
  });
  return { applique: [line], ...(degats ? { insert: [degats] } : {}) };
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
 *  milieu du voyage (fluvial : règle maison `fleuve-reparation-temporaire-navigation`). MDG 13 l.651 ; MSRC 7 l.117 */
export function reparationTemporaireApresLaManoeuvre(get: Get, set: Set, ship: Combatant): void {
  const { catalogue, travelPlan } = get();
  const fluvial = milieuDuVoyage(travelPlan) === 'fluvial';
  if (fluvial && !regle('fleuve-reparation-temporaire-navigation', catalogue)) return;
  pushStep(set, (index) => (fluvial ? reparationTemporaireFluviale : reparationTemporaireDuNavire)(get, ship, `manoeuvre-${ship.id}-${index}`), 'combat');
}

/** Signal (phare ou clocher) du port d'arrivée du voyage en cours ; absent, aucun. MDG 13 l.333-351 */
function signalDuPortDArrivee(get: Get): SignalDuPort | undefined {
  const plan = get().travelPlan;
  const worldMap = get().worldMap as WorldMap | undefined;
  return plan && worldMap ? placeById(worldMap, plan.toPlaceId)?.port?.signal : undefined;
}

/** Écart des coques à l'ouverture préparée de la rencontre (#212). */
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
  return Math.min(...hostiles.map(({ entite }) => chebyshev(bord.entite.pos, entite.pos))) * sceneMetresPerTile(scene);
}

const METRES_PAR_MILLE_MARIN = 1852;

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
    // Empêtré dans des Débris marins (MDG 13 l.487-489, #444) : pénalité de Man sur le Test de
    // Manœuvre tant que non dégagé.
    const aLaBarre = entreeDe('crewTestTypes', testTypeId, get().catalogue)?.steering;
    const entangleDR = aLaBarre ? (sea.entangled?.manDR ?? 0) : 0;
    // Le Test d'Évasion d'un Tourbillon (MDG 13 l.514-537) traverse des eaux dangereuses (LDB 10 l.966).
    const evasion = sea.crisis.kind === 'tourbillon' ? garanti(findWhirlpool(sea.crisis.whirlpoolId, get().catalogue), sea.crisis.whirlpoolId, 'tourbillon').evasion : undefined;
    const st = etapeDEquipageOuDuMonde(get, testTypeId, kind, {
      ...(entangleDR ? { extraDR: entangleDR } : {}),
      ...(evasion ? { contexte: 'perilDesEaux' as const, difficulty: evasion.difficulty } : {}), // MDG 13 l.531-535
    });
    out.push(st);
    // MDG 13 l.651
    if (aLaBarre) pousseSi(out, reparationTemporaireDuNavire(get, get().travelPlan?.vehicle, st.id));
  }
  // EMPÊTRÉ dans des Débris marins (MDG 13 l.491, #444) : Test étendu de Force pour se dégager —
  // n'arrête PAS la Progression (contrairement à l'Échouage, `sea.stranded`).
  if (sea.entangled) {
    const st = buildStrandedOrEntangledStep(get, sea.entangled.difficulty, 'mer-degagement-debris', { stakeValues: { drCible: sea.entangled.need } });
    pousseSi(out, st);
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
  // 5. Orientation quotidienne (« un Test par jour de voyage », ch.13 l.311), + Carte marine (+DR, MDG 15 l.290).
  const chartDR = evalCondition({ kind: 'hasItem', objet: { id: 'carte-marine' }, duTrajet: true }, conditionCtxDe(get()), get().catalogue)
    ? regle('mer-carte-orientation-dr', get().catalogue) : 0;
  const orientStep = buildVoyageCrewStep(get, 'orientation', 'equipage-orientation', {
    distanceVueM: Number.POSITIVE_INFINITY, // MDG 13 l.309-311
    extraDR: chartDR,
  });
  pousseSi(out, orientStep);
  // 7. Infestation de la cale : Test étendu d'EXTERMINATION (MDG 14 l.98-104), à la difficulté de l'op `infestation`.
  const infestation = get().vessel?.infestation;
  if (infestation) {
    const st = buildVoyageCrewStep(get, infestation.crewTestType, 'equipage-extermination', { difficulty: infestation.difficulty });
    pousseSi(out, st);
  }
  // 9a. Coque endommagée → Test d'équipage d'ENTRETIEN (remplace le Métier à −2 DR, MDG 14 l.116-124), à la Difficulté
  //     de la réparation temporaire (règle maison `mer-reparation-temporaire-reparation-difficulte`, MDG 13 l.649).
  const hull = plan.vehicle!;
  if (hull.wounds.current < hull.wounds.max) {
    const st = buildVoyageCrewStep(get, 'entretien', 'equipage-entretien', { difficulty: regle('mer-reparation-temporaire-reparation-difficulte', get().catalogue) });
    pousseSi(out, st);
  }
  return out;
}

/** En présence d'incidents, la Progression est construite sur la coque qu'ils laissent. MDG 15 l.89, l.152-153 */
function buildSeaDayCascade(get: Get, set: Set): BuiltCascadeStep[] {
  const steps: BuiltCascadeStep[] = [];
  // Périls d'AUTEUR de la route (MÊME source que le terrestre) : une étape de MONDE par péril, EN TÊTE
  // du jour — leurs dés tombent donc avant tout autre dé de la journée, comme dans la boucle qu'elles
  // remplacent. Un péril qui interrompt TRONQUE la séquence (`stopSequence`) : les suivants ne tirent pas.
  const routeDuJour = (get().worldMap as WorldMap | undefined)?.routes.find((r) => r.id === get().travelPlan!.routeId);
  const toLabel = nomDuLieu(get().worldMap, get().travelPlan!.toPlaceId);
  if (routeDuJour) steps.push(...buildAuthorPerilSteps(routeDuJour, toLabel, SEA_PERIL_INTERRUPT, get().scene?.id));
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

/** MDG 13 l.692, l.718 ; MDG 14 l.116-124 */
function proposerLaVoileImprovisee(get: Get): BuiltCascadeStep | undefined {
  const { vessel, party, catalogue } = get();
  const critiques = vessel?.criticals ?? [];
  if (voileImproviseeDuNavire(critiques, catalogue)) return undefined;
  const index = critiques.findIndex((cle) => reparationDeVoile(cle, catalogue) !== undefined);
  if (index < 0) return undefined;
  const hero = equipageApte(party)[0];
  const activite = activitiesFor('mer', catalogue).find((def) => def.resolver === 'shipMaintenance');
  if (!hero || !activite) return undefined;
  return choiceStep({
    id: idDansLaSequence(get, 'merEntretienCritique', 'travelDay'),
    kind: 'merEntretienCritique',
    label: t('sact.entretienVoileImprovisee'), icon: 'voyage/reparer', actorId: hero.id,
    options: [
      { key: 'terminer', label: t('sact.entretienTerminer') },
      { key: 'poursuivre', label: t('sact.entretienVoileImprovisee') },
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
  // ÉCHOUÉ (MDG 13 l.471-473, #444) : « il s'arrête net… ne peut plus bouger jusqu'à ce qu'il soit
  // dégagé » — AUCUNE Progression tant que le Test de Force n'a pas réussi ; le reste de la journée
  // (crise/embuscade/entretien…) continue quand même (miroir Encalminé/Affaler ci-dessous).
  const strandedSea = get().travelPlan!.sea!;
  if (strandedSea.stranded) {
    // MDG 13 l.473
    tell(get, set, [ligneDeTexte(t('sv.stranded', { hazard: strandedSea.stranded.label }))]);
    patchSea(get, set, { milesToday: 0 });
    const st = buildStrandedOrEntangledStep(get, 'intermediaire', 'mer-degagement', { penalite: seaStrandingPenalty(get) });
    pousseSi(steps, st);
    steps.push(...buildPostProgressionSteps(get));
    return steps;
  }
  const ouvrage = proposerLeTravail ? proposerLaVoileImprovisee(get) : undefined;
  if (ouvrage) return [ouvrage];
  // 2. Vents « Affaler les voiles » (ch.13 l.288) : posé AVANT le jet (le d100 ne décide QUE d'un
  // Critique au gréement, jamais du fait que les voiles soient affalées ce jour — RAW).
  const eff = effectiveSeaM(get);
  if (eff.avarieBloquante) {
    tell(get, set, [ligneDeTexte(t('sv.avariesImmobiles'))]);
    patchSea(get, set, { milesToday: 0, effMToday: 0 });
    if (eff.affaler) poserLaDeriveSousLeVent(get, set);
    return buildPostProgressionSteps(get);
  }
  if (eff.sail && eff.m === null && eff.affaler) {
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
      const drift = anchored ? 0 : Math.round(seaMilesPerDay(M_DU_COURANT, true, 0, get().catalogue));
      tell(get, set, [ligneDeTexte(t('sv.becalmedLine', { suite: anchored ? t('sv.fragAnchorDown') : t('sv.fragDrift', { drift }) }))]);
      patchSea(get, set, { milesToday: 0 });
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
    tell(get, set, applySeaProgress(get, set, capToSuccesMinime(UNDERCREW_DR), 'sv.progressOfDayPlancher'));
    steps.push(...buildPostProgressionSteps(get));
  }
  return steps;
}

/** M du courant qui tire un navire encalminé. MDG 13 l.298. */
const M_DU_COURANT = 1;
/** Sens de la dérive sous le vent le long du trajet, par vent relatif (MDG 13 l.262-270, l.294). */
const DRIFT_ALONG_ROUTE: Record<WindAspect, -1 | 0 | 1> = { arriere: 1, lateral: 0, face: -1 };
const DRIFT_EFFECT_KEY = { 1: 'sv.driftAhead', 0: 'sv.driftAbeam', [-1]: 'sv.driftBack' } as const;

/** MDG 13 l.262-270, l.294 */
function poserLaDeriveSousLeVent(get: Get, set: Set): void {
  const plan = get().travelPlan!;
  const sea = plan.sea!;
  const hull = plan.vehicle!;
  const anchored = shipHasNavalTrait(hullNavalTraits(hull, get().catalogue), 'ancre');
  const annonce = sea.sailsDown ? 'sv.sailsDownLine' : 'sv.ventSansVoiles';
  if (anchored) {
    tell(get, set, [ligneDeTexte(t(annonce, { suite: t('sv.fragAnchorWait') }))]);
    patchSea(get, set, { milesToday: 0 });
    return;
  }
  const mNormal = mDeCroisiere({ vehicleId: hull.creatureId, upgrades: hull.upgrades }, get().catalogue);
  const drift = Math.round(seaMilesPerDay(mNormal, true, 0, get().catalogue) * (affalerDe(get().catalogue).driftPctOfSpeed / 100));
  const sens = DRIFT_ALONG_ROUTE[windAspect(sea.heading, sea.windFrom)];
  const credited = Math.max(-plan.kmDone, sens * drift);
  const effet = t(DRIFT_EFFECT_KEY[sens], { miles: Math.abs(credited) });
  tell(get, set, [ligneDeTexte(t(annonce, { suite: t('sv.fragWindPush', { drift, effet }) }))]);
  patchSea(get, set, { milesToday: credited });
}

/** Journée de PURE ROUTINE, seule résolue d'un bloc sous ordres (`jouerLaJournee` commandée) : ni crise, ni
 *  infestation. #275 */
function seaDayAllRoutine(get: Get): boolean {
  const sea = get().travelPlan!.sea!;
  return !sea.crisis && !get().vessel?.infestation;
}

/** La météo du jour sur la route maritime `routeId`, plus chaude sur une mer chaude (`merChaudeSurLaRoute`).
 *  MDG 13 l.164/l.166/250-272 ; MDG 15 l.189/196-197/199/219/226-227/248/257 */
function meteoDuJour(get: Get, routeId: string, coque: Combatant, ventDeLaVeille: SeaWeather['vent'] | undefined, rng: RNG): { weather: SeaWeather; windFrom: WindDirection } {
  const { vessel, gameTime, catalogue, worldMap } = get();
  const verrous = meteosActives(vessel?.meteosImposees, gameTime);
  let weather = rollSeaWeather(currentSeason(gameTime, catalogue), rng, merChaudeSurLaRoute(worldMap, routeId), catalogue);
  if (ventDeLaVeille) weather = { ...weather, vent: tickWindForceDay(ventDeLaVeille, rng, catalogue) };
  const windFrom = rollWindDirection(rng, verrous.some((v) => v.ventInverse) ? directionOpposee(VENT_DOMINANT) : VENT_DOMINANT, catalogue);
  for (const v of verrous) {
    if (v.meteo) weather = { ...weather, ...axesImposes(v.meteo) };
    if (v.aggravation && resolveFormula(v.aggravation.de, coque, rng, undefined, undefined, undefined, undefined, undefined, undefined, catalogue) >= v.aggravation.seuil) weather = { ...weather, ...axesImposes(v.aggravation.meteo) };
  }
  return { weather, windFrom };
}

/** Construit le TravelPlan d'une TRAVERSÉE (route `sea`) sur le navire de campagne — `null` si aucun
 *  navire ; une coque à 0 Blessure navigue (MDG 13 l.656, l.674). La coque de trajet repart des Blessures PERSISTÉES (#30). */
export function buildSeaPlan(
  get: Get, routeId: string, fromPlaceId: IdDeLieu, toPlaceId: IdDeLieu,
  route: { km: number; seaHeading?: WindDirection },
  opts: { pace?: number; cadence?: VoyageCadence } = {},
): TravelPlan | null {
  const ship = voyageShip(get);
  if (!ship || refusDAppareiller(ship.vessel, get().catalogue)) return null;
  const heading = route.seaHeading;
  if (!heading) throw new Error(`buildSeaPlan: route mer sans seaHeading — cap requis, jamais de défaut silencieux (#416, pit #408)`);
  const rng = battleRng();
  // ORDRES permanents (couche `voyageCadence`) : `DEFAULT_VOYAGE_ORDERS` faute de cadence passée ;
  // l'écran de départ passe COMMANDÉE (son défaut d'affichage) hors traversée rapide.
  const orders: VoyageOrders = { cadence: opts.cadence ?? DEFAULT_VOYAGE_ORDERS.cadence };
  return {
    routeId, fromPlaceId, toPlaceId, mode: 'mer', hoursPerDay: 24, km: route.km, kmDone: 0, interrupted: false,
    orders,
    vehicle: ship.hull,
    sea: {
      heading,
      ...meteoDuJour(get, routeId, ship.hull, undefined, rng), // graine du 1ᵉʳ jour (le cran de vent quotidien s'y accroche)
      daysAtSea: 0, lines: [], milesToday: 0, hullAtDayStart: ship.hull.wounds.current,
      ...(opts.pace ? { forcePace: opts.pace } : {}), // Forcer le rythme (MDG 13 l.95-107)
    },
  };
}

// ── LONGS VOYAGES TRÈS RAPIDES (MDG 15 l.21-37) ──────────────────────────────────────────────────

/** Milles d'un jour de CROISIÈRE au M `m` (hors vent, événement et Test de Progression).
 *  MDG 15 l.57-70, l.76. Source unique de la carte du monde et du noyau (#3059). */
export function millesDeCroisiere(m: number, cat: Catalogue = catalogueDuProcessus()): number {
  return seaMilesPerDay(m, regle('mer-voguer-de-nuit', cat), 0, cat);
}

/** Jours de mer pour couvrir `milles` au M de croisière `m`. MDG 15 l.25. */
const JOURS_DE_MER_INESTIMABLES = -1;

export function joursDeMer(milles: number, m: number, cat: Catalogue = catalogueDuProcessus()): number {
  if (milles <= 0) return 0;
  if (m <= 0) return JOURS_DE_MER_INESTIMABLES;
  return Math.ceil(milles / millesDeCroisiere(m, cat));
}

/** Durée d'une traversée de `km` milles au M de croisière `m` : un jour au moins. MDG 15 l.25. */
export function dureeDeTraversee(km: number, m: number, cat: Catalogue = catalogueDuProcessus()): number {
  return Math.max(1, joursDeMer(km, m, cat));
}

/** Le Moral d'un Test d'équipage RÉSOLU : un type de Test dont le total négatif coûte du Moral (`moraleOnNegativeDR`,
 *  la Rude épreuve) le retire au navire de campagne, où que le Test se joue (traversée rapide, nœud de Flow).
 *  MDG 14 l.110 */
function moralDuTestDEquipage(get: Get, set: Set, step: CascadeStep): void {
  const ship = get().travelPlan?.vehicle;
  const type = typeof step.meta?.crewTestType === 'string' ? entreeDe('crewTestTypes', step.meta.crewTestType, get().catalogue) : undefined;
  if (!ship || !step.result || !type?.moraleOnNegativeDR) return;
  const j = applyShipMoraleDelta(get, set, ship, rudeEpreuveMoraleDelta(step.result.sl));
  if (j.length) noteSeaLine(get, set, j);
}

/** Le Test d'équipage de la traversée rapide : la Rude épreuve (MDG 15 l.27). */
const TEST_DU_VOYAGE_RAPIDE = 'rude-epreuve';

/** Appareille en TRAVERSÉE RAPIDE (l.21-37) : construit un plan `sea.fast` (jamais la boucle jour par
 *  jour), estime la durée (distance / vitesse moyenne, l.25) puis ouvre l'UNIQUE Test d'équipage de
 *  Rude épreuve (modale existante). Sans équipage apte : palier au DR 0, résolution immédiate. `false`
 *  = aucun navire en état (l'appelant journalise). */
export function startFastVoyage(
  get: Get, set: Set, routeId: string, fromPlaceId: IdDeLieu, toPlaceId: IdDeLieu,
  route: { km: number; seaHeading?: WindDirection }, opts: { pace?: number; cadence?: VoyageCadence } = {},
): boolean {
  const plan = buildSeaPlan(get, routeId, fromPlaceId, toPlaceId, route, opts);
  if (!plan) return false;
  const days = dureeDeTraversee(plan.km, mDeCroisiere(navireDeLaCoque(plan.vehicle!), get().catalogue), get().catalogue);
  const weeks = semainesCompletes(days, get().catalogue); // « par semaine passée en mer » (l.28)
  set({ travelPlan: { ...plan, sea: { ...plan.sea!, fast: { days, weeks } } }, worldMapOpen: false, travelRecap: null, ...quitterLeLieu(get()) });
  log(get, set, [ligneDeTexte(t('sv.departFast', { ship: nomDe(plan.vehicle!), to: nomDuLieu(get().worldMap, toPlaceId), days, km: plan.km }))]);
  const st = buildVoyageCrewStep(get, TEST_DU_VOYAGE_RAPIDE, 'equipage-voyage-rapide');
  if (st) { startCascade(get, set, { title: t('sv.fastTitle'), icon: 'voyage/vague', purpose: 'test', steps: [st] }); return true; }
  computeFastPalier(get, set, 0); // aucun équipage apte au Test → DR 0
  finalizeFastVoyage(get, set);
  return true;
}

/** Calcule le palier du voyage rapide (`resolveFastVoyage`) depuis le DR de Rude épreuve + l'Humeur de
 *  Manann + les semaines en mer et le PERSISTE sur `sea.fast` — jamais raconté ici : une embuscade ANCRÉE
 *  peut interrompre AVANT que le palier ne s'applique (#212), et narrer « Voyage désastreux » pendant que
 *  l'écran de combat dément les pertes ment au joueur sur le timing. La narration part avec l'application
 *  réelle, dans `finalizeFastVoyage`. */
function computeFastPalier(get: Get, set: Set, crewDR: number): void {
  const fast = get().travelPlan?.sea?.fast;
  if (!fast) return;
  const { vessel, catalogue } = get();
  const mood = vesselManann(vessel, catalogue);
  const { roll, manannTens, result, palier } = resolveFastVoyage(crewDR, mood.score, fast.weeks, battleRng(), catalogue);
  patchSea(get, set, { fast: { ...fast, palierId: palier.id, roll, result, crewDR, manannTens, pendingFinalize: true } });
}

/** Achève une traversée rapide (RÉ-ENTRANT) : une embuscade ANCRÉE (#212) non déclenchée INTERROMPT
 *  d'abord (le reste s'achève en rapide APRÈS le combat, la cascade `'equipage-voyage-rapide'` s'étant SUSPENDUE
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
    tell(get, set, [ligneDeTexte(t('sv.fastBroken'))]);
    openAuthoredSeaAmbush(get, set, route, false); // reprise post-combat → ce finalize s'exécute à nouveau (ambushFired le saute)
    return;
  }
  const { catalogue } = get();
  const palier = entreeDe('seaFastVoyage', fast.palierId, catalogue);
  if (palier) {
    const crewDR = fast.crewDR ?? 0;
    const manannTens = fast.manannTens ?? 0;
    tell(get, set, [
      ligneDeTexte(t('sv.fastResult', { die: formatDice(deDuVoyageRapide(catalogue)), roll: String(fast.roll), weeks: fast.weeks, crewDR: avecSigne(crewDR), manann: avecSigne(manannTens), result: String(fast.result), palier: palier.label })),
      ligneDeTexte(palier.desc),
    ]);
    if (palier.consequence) jouerFlowEntier(runFlow(get, set, palier.consequence, palier.label));
  }
  patchSea(get, set, { fast: { ...fast, pendingFinalize: false } });
  // Eau douce des tonneaux (MDG 14 l.242) : POPULATION EMBARQUÉE (héros + effectif PNJ, `shipboardSouls`)
  // × régime médian × jours — MÊME couture que le détaillé (`continueSeaDayAfterCascade`), le voyage
  // rapide ne tirant pas la Température jour par jour.
  const vessel = get().vessel;
  const patch: Partial<CampaignVessel> = { lastVoyageMilles: plan.km };
  if (vessel?.waterLitres != null) {
    const souls = shipboardSouls(get()).total;
    patch.waterLitres = Math.max(0, vessel.waterLitres - souls * dailyWaterLitres('mediane', get().catalogue) * fast.days);
  }
  if (vessel) set({ vessel: { ...vessel, ...patch } });
  const minutes = fast.days * MINUTES_PER_DAY;
  patchSea(get, set, { tempsEnMer: { fin: get().gameTime + minutes } });
  continuerLeTempsEnMer(get, set);
}

function accosterApresLeVoyageRapide(get: Get, set: Set, plan: TravelPlan, jours: number): void {
  const to = get().worldMap ? placeById(get().worldMap!, plan.toPlaceId) : undefined;
  accosterAuPort(get, set, plan, to, [], ligneDeTexte(t('sv.arriveFast', { to: libelleOuAbsence(to, 'lieu', plan.toPlaceId), days: jours })));
}

/** L'accostage de la traversée `plan` à `to` : le récit du segment (`finishRecap`) porte ses journées `jours`, comme
 *  une arrivée à terre ou au fleuve, puis le port s'ouvre (`openPortAt`). */
function accosterAuPort(get: Get, set: Set, plan: TravelPlan, to: MapPlace | undefined, jours: TravelRecapDay[], ligne: EntreeDuJournal): void {
  set({ travelPlan: null });
  log(get, set, [ligne]);
  finishRecap(get, set, segmentDuVoyage(plan, jours), 'arrived');
  if (to) openPortAt(get, set, to);
}

/** LDB 20 l.12-13, l.206 ; MDG 14 l.208 */
function contagionPossibleABord(porteurs: ReturnType<typeof porteursABord>, catalogue: Catalogue): boolean {
  return regle('maladie-mode', catalogue) !== 'off' && porteurs.some((source) =>
    source.porteur.diseases?.some((maladie) => diseaseHasCapability(maladie, 'contagious', catalogue)));
}

/** Minutes jusqu'au jour où le premier porteur à bord atteint un multiple de `JOURS_DU_MOIS` jours sans vivre
 *  frais (`buildScurvySteps`). MDG 14 l.230 */
function avantLeProchainMoisSansFrais(porteurs: ReturnType<typeof porteursABord>, debut: number): number {
  const jours = Math.min(...porteurs.map(({ porteur }) => JOURS_DU_MOIS - ((porteur.regimeDeBord?.joursSansVivreFrais ?? 0) % JOURS_DU_MOIS)));
  return (minutesUntilNext(debut, 0) || MINUTES_PER_DAY) + (jours - 1) * MINUTES_PER_DAY;
}

function prochaineEcheance(s: Jeu, maximum: number): number {
  return s.scheduledEffects.reduce((borne, effet) => Math.min(borne, Math.max(0, effet.executeAt - s.gameTime)), maximum + 1);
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
      maximum = Math.min(maximum, MINUTES_PER_DAY - (maladie.minutesActivesDuJour ?? 0));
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

function suspendreLePasEnMer(get: Get, set: Set, borneDuPas: number, minutes: number, apresLesRounds?: true): void {
  const temps = get().travelPlan?.sea?.tempsEnMer;
  if (!temps) return;
  patchSea(get, set, { tempsEnMer: { fin: temps.fin, repriseApresEffet: borneDuPas } });
  confierLaSuite(set, [{ verbe: 'reprendreLeTempsEnMer', borneDuPas, minutes, apresLesRounds }]);
}

/** La journée de mer en cours accoste-t-elle (ses milles achèvent la traversée) ? */
function accosteAujourdhui(plan: TravelPlan, sea: SeaVoyageState): boolean {
  return plan.km - Math.min(plan.km, plan.kmDone + sea.milesToday) < 1e-9;
}

/** Fin d'un pas d'horloge en mer : en voyage rapide, l'entretien des Rounds et du jour, et le scorbut au jour
 *  franchi ; jour par jour, au dernier pas du jour d'arrivée, l'entretien des jours franchis, joué à bord, et le
 *  scorbut de qui ce repas mène à un multiple de `JOURS_DU_MOIS`. MDG 14 l.230 ; #4453 */
function terminerLePasEnMer(get: Get, set: Set, borneDuPas: number, minutes: number, apresLesRounds?: true): boolean {
  const jourFranchi = dayIndex(borneDuPas) > dayIndex(borneDuPas - minutes);
  const plan = get().travelPlan;
  const sea = plan?.sea;
  if (sea?.fast && minutes > 0) {
    if (!apresLesRounds && jouerLEntretienDesRoundsEcoules(get, set, minutes, borneDuPas) === MAIN_RENDUE) {
      suspendreLePasEnMer(get, set, borneDuPas, minutes, true);
      return false;
    }
    const entretien = preparerLEntretienQuotidien(get, set, minutes);
    const steps = [...entretien.steps, ...(jourFranchi ? buildScurvySteps(get, set) : [])];
    if (steps.length
      && !jouerLesBandesDeSanteEnMer(get, set, steps, 'seaHealth', t('sv.fastTitle'))) return false;
  } else if (plan && sea?.tempsEnMer && borneDuPas >= sea.tempsEnMer.fin && accosteAujourdhui(plan, sea)) {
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
      const exposes = [...porteurs, ...porteursDesBetes(get, set)];
      const restantes = temps.fin - debut;
      const avantEntretien = sea.fast && (contagionPossibleABord(exposes, catalogue) || vessel?.provisions != null) ? minutesUntilNext(debut, 0) || MINUTES_PER_DAY : restantes;
      const avantEcheance = prochaineEcheance(get(), restantes);
      const avantScorbut = sea.fast ? avantLeProchainMoisSansFrais(porteurs, debut) : restantes;
      const maximum = bornerParLeCycleDeLEquipage(porteurs, debut, Math.min(restantes, avantEntretien, avantEcheance, avantScorbut), catalogue);
      const pas = calculerLePasDExposition(get, set, maximum, [exposes]);
      fin = debut + pas.minutes;
      const steps = bandesDeContagion(get, set, pas.tests);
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
    const avant = comptePorteursDeSuite(get());
    if (minutes > 0) get().avancerLHorloge(minutes);
    else fireScheduledEffects(get, set);
    if (comptePorteursDeSuite(get()) > avant) {
      suspendreLePasEnMer(get, set, fin, minutes);
      return;
    }
    if (!terminerLePasEnMer(get, set, fin, minutes)) return;
  }
}

function reprendreLeTempsEnMerApresEffet(get: Get, set: Set, borneDuPas: number, minutes: number, apresLesRounds?: true): void {
  const temps = get().travelPlan?.sea?.tempsEnMer;
  if (temps?.repriseApresEffet !== borneDuPas) return;
  patchSea(get, set, { tempsEnMer: { fin: temps.fin } });
  if (terminerLePasEnMer(get, set, borneDuPas, minutes, apresLesRounds)) continuerLeTempsEnMer(get, set);
}

// ── Boucle jour par jour (#275 Ronde 2 cran 3 — pipeline cascade) ───────────────────────────────

/** Décompte d'un jour du compteur d'événement de bord (MDG 15 l.89), seul écrivain du jour, AVANT la
 *  construction du jour, qui le lit décompté (`buildSeaBoardEventStep`). Le compteur se retire à la résolution
 *  de l'événement, par l'applier du `kind`, qui tire le délai suivant. */
function decompterLEvenementDeBord(get: Get, set: Set): void {
  const vessel = garanti(get().vessel, get().travelPlan?.routeId, 'navire de campagne');
  const daysToEvent = (vessel.daysToEvent ?? rollDaysToNextEvent(battleRng())) - 1;
  set({ vessel: { ...vessel, daysToEvent } });
}

/** L'ÉVÉNEMENT DE BORD du jour (MDG 15 l.89) quand le compteur décompté est à zéro ou en dessous — une étape à TABLE de monde,
 *  dont le `mod` est l'Humeur de Manann (elle DÉCALE le dé, l.85 : c'est bien un modificateur, pas une
 *  autre table). Événement NOMMÉ d'avance (`forcedEventId`) : la même étape, en AFFICHAGE (aucun dé n'est
 *  tombé, `displayStep`), quel que soit le compteur. `undefined` les autres jours. */
function buildSeaBoardEventStep(get: Get): BuiltCascadeStep | undefined {
  const sea = get().travelPlan?.sea;
  if (!sea) return undefined;
  const etape = { id: SEA_BOARD_EVENT_STEP_ID, kind: SEA_BOARD_EVENT_KIND, worldOwner: true, icon: 'voyage/vague', label: t('step.seaBoardEvent') } as const;
  if (sea.forcedEventId) return displayStep(etape);
  const { vessel, travelPlan, catalogue } = get();
  if (garanti(vessel?.daysToEvent, travelPlan?.routeId, 'délai du prochain événement de bord') > 0) return undefined;
  const mood = vesselManann(vessel, catalogue);
  return tableStep({
    ...etape,
    table: { tableId: SEA_BOARD_EVENT_TABLE, ...(mood.score ? { mod: mood.score } : {}) },
    stake: stakeRef('voyage', SEA_BOARD_EVENT_KIND, undefined, catalogue),
  });
}

const SEA_BOARD_EVENT_KIND = 'mer-evenement-de-bord';
const SEA_BOARD_EVENT_STEP_ID = 'mer-evenement-de-bord';
export const SEA_BOARD_EVENT_TABLE = 'evenements-de-bord';

/** MDG 15 l.89/132-234 */
const tableDesEvenementsDeBord = memoParIdentite((cat: Catalogue) => {
  const tables = new Map<string, TableStepDef>();
  if (!cat['sea-events.json']) return tables;
  const table = evenementsDeBord(cat);
  tables.set(SEA_BOARD_EVENT_TABLE, {
    label: t('step.seaBoardEvent'),
    die: deDesEvenementsDeBord(cat),
    rows: table.map((e) => ({ id: e.id, min: e.min, max: e.max })),
    lines: (die) => [t('sv.boardEventLine', { label: findTableEntry(table, die).label })],
  });
  return tables;
});

/** Séquence maritime parquée derrière une interruption, reprise par la pile des cascades. */
const sequenceDeMerParquee = (s: Jeu): boolean => s.suspendedCascades
  .some(({ purpose }) => purpose === 'travelDay' || purpose === 'seaHealth');

/**
 * Boucle maritime — appelée par `runTravelDays`/`reprendreLeVoyage` (plan `sea`) et la reprise de nuit.
 * UN JOUR = décompte du compteur d'événement de bord (`decompterLEvenementDeBord`) → la CASCADE du jour (`buildSeaDayCascade`, purpose
 * `travelDay` : périls d'auteur, événement de bord, Progression…) → `continueSeaDayAfterCascade` à sa clôture (dénouement
 * du jour + halte/arrivée). La cascade EST le point de reprise (`pendingCascade`/`suspendedCascades`,
 * noyau/cascade.ts).
 */
export function runSeaDay(get: Get, set: Set): void {
  const plan = get().travelPlan;
  // Une cascade est déjà active, ou une journée est en vol (parquée en pile derrière un combat ou une
  // séquence qu'un de ses appliers a ouverte) : l'arbitre la montre, sa clôture la reprend, rien à faire —
  // `reprendreLeVoyage` (couture d'événement) ne ré-entre dans AUCUNE FSM (#275 Ronde 2 cran 3, Décision c ; #4006).
  if (!plan?.sea || plan.interrupted || get().pendingSteamSave || get().pendingCascade || sequenceDeMerParquee(get())) return;
  const sea = plan.sea;
  if (sea.tempsEnMer) { continuerLeTempsEnMer(get, set); return; }
  // VOYAGE RAPIDE (MDG 15 l.21-37) : ce plan ne déroule JAMAIS la journée par étape — le palier
  // calculé s'applique en un bloc (`finalizeFastVoyage`, ré-entrant après un abordage ancré).
  if (sea.fast) {
    if (sea.fast.pendingFinalize) finalizeFastVoyage(get, set);
    return;
  }
  // MDG 13 l.164
  tell(get, set, [ligneDeTexte(t('sv.weatherOfDay', { weather: seaWeatherLabel(sea.weather, get().catalogue), from: sea.windFrom, heading: sea.heading }))]);
  decompterLEvenementDeBord(get, set);
  jouerLesEtapesDuJour(get, set, buildSeaDayCascade(get, set));
}

/** Joue les étapes du jour qu'un build vient de rendre (`buildSeaDayCascade`, ou le reste du jour
 *  `buildPostProgressionSteps`) — UNE décision immédiat/interactif pour les deux entrées du jour. Un jour
 *  sans étape se clôt sur place ; sinon le pilote du jour les joue. */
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

/** Acteur et soutiens d'un jet de Voile ou de Ramer (MDG 13 l.22-24, l.111). */
function manieursDe(best: { actor: Combatant; support: SupportDetail }): string[] {
  return [best.actor.id, ...best.support.ids];
}

/** Persiste les `manieurs` d'une étape jouée dans `sea.manieursToday` (MDG 13 l.111). */
function noteManieurs(get: Get, set: Set, step: CascadeStep): void {
  const ids = step.meta?.manieurs;
  if (!ids?.length) return;
  patchSea(get, set, { manieursToday: [...new Set([...(get().travelPlan?.sea?.manieursToday ?? []), ...ids])] });
}

/** Applique les MILLES du jour depuis le total du Test de Progression (±10 %/DR, ch.15 l.78). Renvoie
 *  la ligne d'annonce `cle` (le call-site décide du canal — `tell()` build-time ou `applique` d'applier). */
function applySeaProgress(get: Get, set: Set, progressionDR: number, cle: 'sv.progressOfDay' | 'sv.progressOfDayPlancher' = 'sv.progressOfDay'): EntreeDuJournal[] {
  const plan = get().travelPlan!;
  const eff = effectiveSeaM(get);
  if (eff.m == null || plan.sea!.sailsDown) { patchSea(get, set, { milesToday: 0 }); return []; }
  const cat = get().catalogue;
  const miles = Math.round(seaMilesPerDay(eff.m, regle('mer-voguer-de-nuit', cat), progressionDR, cat));
  // `effMToday` PERSISTE le M effectif qui a servi à CETTE Progression, pour que le Test de survitesse (#443)
  // le lise sans le recalculer après coup.
  patchSea(get, set, { milesToday: miles, effMToday: eff.m, modeToday: eff.mode ?? undefined });
  return [ligneDeTexte(t(cle, { miles }))];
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
      difficulty: maladies[diseaseId]?.contractDifficulty ?? DIFFICULTE_PAR_DEFAUT,
      porteurs: aBord.filter(({ porteur }) => contractionDue(porteur, diseaseId, catalogue)).map((p) => p.contraction(diseaseId)),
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

/** MDG 14 l.215/218 */
function buildSeasicknessSteps(get: Get, sea: SeaVoyageState): BuiltCascadeStep[] {
  const { party, catalogue } = get();
  const firstDay = sea.daysAtSea === 0;
  const forces = windForces(catalogue);
  const badWeather = forces.indexOf(sea.weather.vent) >= forces.indexOf('vent-violent');
  if (!firstDay && !badWeather) return [];
  const appeles = party.filter((h) => !h.dead && !isElfSpecies(h.species, catalogue) && contractionDue(h, 'mal-de-mer', catalogue));
  if (!appeles.length) return [];
  const disease = refLabelDuCatalogue('maladies', { id: 'mal-de-mer' }, undefined, catalogue);
  const bande = (id: string, label: PlayerText, difficulty: Difficulty): BuiltCascadeStep | undefined => buildBand(get, {
    id, kind: 'mer-mal-de-mer', label,
    stake: stakeRef('voyage', 'mer-mal-de-mer', { values: { disease } }, catalogue),
    difficulty,
    porteurs: appeles.map((h) => ({ actor: h, ligne: ligneDeContraction(h, 'mal-de-mer', catalogue), menace: 'maladie' })),
  });
  const out: BuiltCascadeStep[] = [];
  if (firstDay) pousseSi(out, bande('mer-mal-de-mer-premier', t('sv.seasickFirst'), 'complexe'));
  if (badWeather) pousseSi(out, bande('mer-mal-de-mer-tempete', t('sv.seasickStorm'), 'intermediaire'));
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
    return jours > 0 && jours % JOURS_DU_MOIS === 0 && avant?.get(id) !== jours && contractionDue(porteur, 'scorbut', get().catalogue);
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
  const plan = get().travelPlan;
  // Une « Fuite de vapeur » (MDG 12 l.326-328) suspend le jour depuis l'applier `equipage-progression` : sa
  // reprise est `resolveSteamSave`, quel que soit le pilote qui a clos le fragment.
  if (!plan?.sea || get().pendingSteamSave) return;
  const sea = plan.sea;

  // MDG 15 l.160-161, l.175-176
  const vesselDuSoir = get().vessel;
  const infestation = vesselDuSoir?.infestation;
  if (vesselDuSoir && infestation?.assaillie) {
    const { assaillie: _jouee, ...sansMarqueur } = infestation;
    set({ vessel: { ...vesselDuSoir, infestation: sansMarqueur } });
    if (infestation.surDRNegatif) jouerFlowEntier(runFlow(get, set, infestation.surDRNegatif, infestation.label));
  }
  if (infestation) jouerFlowEntier(runFlow(get, set, infestation.chaqueNuit, infestation.label));

  // Eau douce (ch.13 l.209-213 + ch.14 l.242) : consommation par bande de Température × POPULATION EMBARQUÉE
  // (héros + effectif PNJ nominal, `shipboardSouls` — MDG 14 l.238 : « l'équipage … a besoin de beaucoup
  // d'eau »), si le navire suit ses tonneaux (`vessel.waterLitres`). À sec, la Soif se joue à l'entretien
  // quotidien (`upkeep.ts`, `hasWater`), LDB 18 l.340.
  const vessel0 = get().vessel;
  if (vessel0?.waterLitres != null) {
    const souls = shipboardSouls(get()).total;
    const need = souls * dailyWaterLitres(sea.weather.temperature, get().catalogue);
    const left = Math.max(0, vessel0.waterLitres - need);
    set({ vessel: { ...vessel0, waterLitres: left } });
    tell(get, set, [ligneDeTexte(left > 0 ? t('sv.freshWater', { need, souls, left }) : t('sv.waterDry'))]);
  }
  // Vivres de l'équipage PNJ (MDG 14 l.238/250) : l'effectif nominal mange sur les vivres de la cale.
  tell(get, set, consumeCrewProvisions(get, set, 1));

  // Maladies embarquées (MDG 14 l.209-230) : Tonneau d'eau contaminé (l.209, `buildBarrelSteps`) + Mal de
  // mer (l.211-222, `buildSeasicknessSteps`) + Scorbut (l.230, `buildScurvySteps`). Chaque règle porte
  // son `kind` VÉRIDIQUE — la surface de la journée se dérive des étapes elles-mêmes, plus d'un `kind`
  // de convenance qui en clé trois (#1479).
  const diseaseSteps: BuiltCascadeStep[] = [...buildBarrelSteps(get, set, sea, vessel0), ...buildSeasicknessSteps(get, sea), ...buildScurvySteps(get, set)];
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

  // Horloge : à l'ARRIVÉE au port, la journée entière passe (+24 h) — l'entretien des jours franchis se joue
  // à bord, au dernier pas (`terminerLePasEnMer`). Sinon (HALTE de nuit / activités en mer) la traversée
  // s'arrête au crépuscule ; l'ENTRETIEN des jours franchis (rations/faim, maladies, convalescence), minuit
  // passé en route compris, n'est jamais roulé en route (sinon la Faim s'installe avant le repas) : il se
  // résout dans la cascade de nuit (`buildNightCascade`), APRÈS `feedFromMeal`, soins du soignant compris.
  const dayMinutes = accosteAujourdhui(plan, sea) ? MINUTES_PER_DAY : minutesUntilNext(get().gameTime, duskMinute(get().catalogue));
  patchSea(get, set, { tempsEnMer: { fin: get().gameTime + dayMinutes } });
  continuerLeTempsEnMer(get, set);
}

/** MDG 13 l.107/203-225 */
function jouerLaTemperatureDuJour(get: Get, set: Set): void {
  const { travelPlan, catalogue } = get();
  const sea = travelPlan?.sea;
  if (!sea) return;
  const tdef = temperatureDef(sea.weather.temperature, catalogue);
  const expCount = seaExposureTestsPerDay(sea.weather.temperature, catalogue);
  if (tdef.exposure && expCount > 0) {
    const expDiff = tdef.difficulty ?? DIFFICULTE_PAR_DEFAUT;
    const pont = activeSeaPrecipitation(get); // MDG 13 l.185
    const steps: BuiltCascadeStep[] = [];
    for (const h of get().party) {
      if (h.dead) continue;
      if (isWeatherWarded(h)) { // protection magique : aucun Test à jouer
        tell(get, set, [ligneDeTexte(t('sv.wardedExposure', { name: nomDe(h), what: tdef.exposure === 'froid' ? t('sv.wardCold') : t('sv.wardHeat') }))]);
        continue;
      }
      const resVal = testValue(h, SUJET_RESISTANCE, undefined, catalogue);
      // FROID : l'absence de manteau est DÉJÀ fondue dans la valeur jetée (`exposureTarget`) — elle se
      // déclare donc en `dansLaValeur` pour redevenir la chip NOMMÉE que `exposureCoatMods` produit.
      // PLANCHER : `exposureTarget` borne la valeur à 0 ; quand ce plancher MORD, la valeur ne vient
      // plus de `testValue` : elle se DÉCLARE alors comme valeur d'une autre formule.
      const froid = tdef.exposure === 'froid';
      const coat = froid ? (exposureCoatMods(h).mods ?? []) : [];
      const brut = resVal + coat.reduce((s, m) => s + m.value, 0);
      const valeur = froid ? exposureTarget(h, resVal) : Math.max(0, resVal);
      // Une VAGUE = une BANDE influençable (MDG 13 l.203-225 : la cadence de la bande donne le nombre
      // de Tests de la Période de travail) — kind PROPRE à la route de mer (`merExposition`, patron
      // `testDEquipage`), même applier d'escalade que la nuit (`EXPOSURE_BAND_KINDS`).
      // La ligne est montée ICI : sa branche PLANCHER ne nomme aucun acteur (valeur d'une autre
      // formule, rien à décomposer) — la faire remonter par le mint la décomposerait.
      const st = monoStep({
        id: `merExposition-${h.id}`, kind: 'merExposition', actor: h, icon: 'repos/froid',
        label: stepPrecision(t('step.exposition'), dataLabel(tdef.label)), rollLabel: refLabelDuCatalogue('skills', SUJET_RESISTANCE.skill, undefined, catalogue),
        difficulty: expDiff,
        teste: { skill: structuredClone(SUJET_RESISTANCE.skill) }, // #2097
        montee: rollStep(valeur === brut
          ? {
            actor: h, test: SUJET_RESISTANCE, valeur,
            ...(coat.length ? { dansLaValeur: coat } : {}),
            difficulty: expDiff, pont,
          }
          : { valeur, valeurEtrangere: true, difficulty: expDiff, pont }, catalogue),
        stake: stakeRef('voyage', 'voyage-exposition', { values: { chars: exposureFirstFailChars(tdef.exposure) } }, catalogue),
        meta: { kind: tdef.exposure },
      }, catalogue);
      pousseSi(steps, st);
    }
    // 3ᵉ producteur d'Exposition à passer par la fabrique de vagues (#1117 L3).
    const bande = exposureWaveBand(steps, tdef.exposure, expCount);
    if (bande.length) {
      const resolues = jouerLesBandesDeSanteEnMer(get, set, bande, 'seaExposure', 'Entretien — Exposition');
      if (!resolues) return; // fenêtre ouverte : clôture reprise par `dispatchCascadeDone` → `continueSeaDayAfterExposure`
      noteSeaLine(get, set, lignesResolues(resolues));
    }
  }
  continueSeaDayAfterExposure(get, set);
}

/**
 * PHASE 2b/3 (#1104b) : DISSIPATION des pénalités d'Exposition puis ÉPUISEMENT du rythme forcé
 * (ch.13 l.109-111). `doneSteps` : la cascade d'Exposition VIENT de se clôturer côté MJ
 * (`dispatchCascadeDone`) — ses lignes de résultat sont reversées dans `sea.lines` (même parité que
 * `continueSeaDayAfterScorbut`).
 */
export function continueSeaDayAfterExposure(get: Get, set: Set, doneSteps?: CascadeStep[]): void {
  const plan = get().travelPlan;
  if (!plan?.sea) return;
  if (doneSteps) noteSeaLine(get, set, lignesResolues(doneSteps));
  const sea = plan.sea;

  // DISSIPATION (purge #T3) : les pénalités d'Exposition s'échoient après `exposition-dissipation-heures`
  // (règle ÉDITABLE, défaut 24 h) — MÊME règle que le répit au camp (`restFlow`), un seul réglage
  // gouverne les deux répits. Elle tourne ICI — APRÈS l'application des échecs du jour (l'applier de
  // cascade a déjà couru, chemin immédiat comme chemin surfacé) et à CHAQUE jour de mer, y compris les
  // jours cléments : sinon une pénalité prise un jour froid resterait PERMANENTE faute d'horloge posée.
  const { catalogue, gameTime, party } = get();
  const echeance = gameTime + regle('exposition-dissipation-heures', catalogue) * 60;
  for (const h of party) {
    if (h.dead) continue;
    expireOnRespite(h, echeance);
  }
  set({ party: [...party] });

  // ÉPUISEMENT : MDG 13 l.62, l.111 ; #1595.
  const patients = sea.modeToday ? equipageImplique(get().party, sea.manieursToday ?? [], seaRig(get().travelPlan!.vehicle!, sea.modeToday, catalogue).competence, catalogue) : [];
  const bande = buildBand(get, {
    id: 'mer-epuisement', kind: 'mer-epuisement', label: t('sv.exhaustion'),
    stake: stakeRef('voyage', 'mer-epuisement', { values: { condition: refLabelDuCatalogue('etats', { id: 'extenue' }, undefined, catalogue) } }, catalogue),
    difficulty: exhaustionDifficulty(sea.paceToday != null, catalogue),
    porteurs: patients.map((h) => ({ actor: h, ligne: { test: { skill: { id: 'resistance' }, characteristic: 'endurance' }, pont: activeSeaPrecipitation(get) } })), // MDG 13 l.111, l.185, l.200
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
  const rng = battleRng();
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
  const chrome: SeaRecapChrome = {
    meteo: sea.weather, windFrom: sea.windFrom, heading: sea.heading,
    hullDelta: hull.wounds.current - sea.hullAtDayStart,
    morale: shipMoraleScore(get, hull), manann: vesselManann(get().vessel, get().catalogue).score,
    waterLitres: get().vessel?.waterLitres,
    daysLeft: joursDeMer(plan.km - kmDone, mDeCroisiere(navireDeLaCoque(hull), get().catalogue), get().catalogue),
  };
  // Météo du LENDEMAIN, sous les météos imposées au navire.
  const { weather, windFrom } = meteoDuJour(get, plan.routeId, hull, sea.weather.vent, rng);
  patchSea(get, set, {
    daysAtSea, lines: [],
    weather, windFrom,
    milesToday: 0, effMToday: undefined, modeToday: undefined, sailsDown: false, lighthouseDR: 0, paceToday: undefined, manieursToday: undefined,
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
    accosterAuPort(get, set, plan, to, [recapDay], ligneDeTexte(t('sv.arrive', { to: to.label })));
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
function affalerConsequence(get: Get, set: Set, step: CascadeStep): Applique | undefined {
  if (!step.result) return undefined;
  // MDG 13 l.292
  if (step.result.success) { const j = [ligneDeTexte(t('sv.sailsStruckInTime'))]; noteSeaLine(get, set, j); return j; }
  const rng = battleRng();
  const crit = rollShipCritical(affalerDe(get().catalogue).failCritLocation as ShipCritKey, rng, undefined, undefined, get().catalogue);
  applyVesselCritical(get, set, crit);
  return undefined;
}

/** DR net d'une manche de crise : l'issue du Test d'équipage, ou le plancher de Manque de bras quand l'étape
 *  n'a pas d'issue (aucun titulaire, `etapeDEquipageOuDuMonde`). MDG 14 l.55 */
function totalDeCrise(step: CascadeStep): number {
  return step.result?.sl ?? capToSuccesMinime(UNDERCREW_DR);
}

/**
 * Cœur d'UNE manche de CRISE (Poursuite ch.13 l.354-370 / Tourbillon ch.13 l.514-528) : dispatche sur
 * `sea.crisis.kind`, applique l'issue et journalise (recap). `total` = DR net de l'équipage —
 * `totalDeCrise` de l'étape. Peut ouvrir l'abordage (Poursuite « caught », `startChaseBoarding` →
 * `interrupted`) : appelée par les seuls appliers `poursuite`/`tourbillon`, sous le pilote du jour.
 */
function resolveSeaCrisisRound(get: Get, set: Set, total: number): EntreeDuJournal[] {
  const plan = get().travelPlan;
  const sea = plan?.sea;
  if (!sea?.crisis) return [];
  const rng = battleRng();
  if (sea.crisis.kind === 'poursuite') {
    const cat = get().catalogue;
    const c = sea.crisis;
    const eff = effectiveSeaM(get);
    const myM = eff.m ?? 1;
    const foe = rollTest({ porteur: null, teste: VOILE_DU_POURSUIVANT }, c.foeSkill, 'intermediaire', rng);
    const avance = eff.avarieBloquante ? 0 : pursuitDistanceGain(myM, total + pursuitLowMPenalty(myM, cat), cat);
    const gain = avance - pursuitDistanceGain(c.foeM, foe.sl + pursuitLowMPenalty(c.foeM, cat), cat);
    const distance = c.distance + gain;
    const j = [ligneDeTexte(t('sv.chase', { label: c.label, issue: gain >= 0 ? t('sv.chaseGain') : t('sv.chaseLoss'), gain: avecSigne(gain), distance, escapeAt: c.escapeAt }))];
    const outcome = pursuitOutcome(distance, c.escapeAt);
    if (outcome === 'escaped') {
      patchSea(get, set, { crisis: undefined, boarding: undefined });
      // MDG 13 l.362
      j.push(ligneDeTexte(t('sv.chaseEscaped')));
    } else if (outcome === 'caught') {
      patchSea(get, set, { crisis: undefined });
      // MDG 13 l.420
      j.push(ligneDeTexte(t('sv.chaseCaught')));
      startChaseBoarding(get, set);
    } else {
      patchSea(get, set, { crisis: { ...c, distance } });
    }
    noteSeaLine(get, set, j);
    return j;
  }
  const c = sea.crisis;
  const w = findWhirlpool(c.whirlpoolId, get().catalogue)!;
  const progress = c.progress + Math.max(0, total + w.manDR);
  const hull = plan!.vehicle!;
  const dmg = Math.max(0, w.ic - Math.floor(effectiveChar(hull, 'endurance', get().catalogue) / 10));
  damageVesselHull(get, set, hull, dmg);
  const j = [ligneDeTexte(t('sv.whirlpoolGrind', { label: w.label, dmg, progress, need: c.need }))];
  if (progress >= c.need) {
    patchSea(get, set, { crisis: undefined });
    // MDG 13 l.528
    j.push(ligneDeTexte(t('sv.whirlpoolEscaped')));
  } else patchSea(get, set, { crisis: { ...c, progress } });
  noteSeaLine(get, set, j);
  return j;
}

// ── PANNE DE VAPEUR (MDG 12 l.313-352) — résolution first-class au voyage ─────────────────────

/** La personne qui « s'occupe du moteur » (MDG 12 l.326 ; MDG 14 l.39) : le meilleur au Métier (Ingénieur),
 *  sinon le premier PJ en état. */
export function engineerOf(party: Combatant[], cat: Catalogue = catalogueDuProcessus()): Combatant | undefined {
  const apt = equipageApte(party);
  return partyBest(apt, { skill: STEAM_SKILL }, undefined, undefined, cat)?.actor ?? apt[0];
}

/** Exécute les Tests de REDÉMARRAGE d'une panne (MDG 12 l.329-348) via la personne au moteur — Test
 *  étendu de Force (`drCible`) puis Test(s) de Métier (Ingénieur). Retourne le DR du DERNIER Test de
 *  redémarrage (« 5 − DR Rounds » de mise en pression, l.333). Tests d'AMBIANCE de voyage (« jusqu'à ce
 *  que quelqu'un réussisse », l.331 → retry borné) — équipage abstrait, hors modale (≠ la sauvegarde
 *  d'Initiative PERSO, seul jet influençable de la panne, cf. `openSteamSave`). */
function runRestart(get: Get, set: Set, eng: Combatant, restart: NonNullable<SteamBreakdownEntry['restart']>, rng: RNG): number {
  let lastDR = 0;
  for (const step of restart) {
    const { skill, characteristic, difficulty } = step.test;
    const value = testValue(eng, { skill, characteristic }, undefined, get().catalogue);
    const label = testSkillLabel({ skill, characteristic }, get().catalogue) ?? '';
    const jet = { porteur: eng.id, teste: designeGaranti({ skill, characteristic }, label) };
    if (step.drCible != null) {
      let etape = { total: 0, done: step.drCible <= 0, echoue: false };
      for (let i = 0; !etape.done && !etape.echoue && i < 20; i++) etape = extendedTestStep(etape.total, rollTest(jet, value, difficulty, rng), step.drCible, getTestPolicy(get().catalogue).coeur);
      tell(get, set, [ligneDeTexte(t('sv.engineStep', { name: nomDe(eng), label, diff: libelleDeDifficulte(difficulty, coeurDeLaPartie(get().catalogue)), need: step.drCible, issue: etape.done ? t('sv.engineCleared') : t('sv.engineStruggling') }))]);
    } else {
      let t = rollTest(jet, value, difficulty, rng);
      for (let i = 0; !t.success && i < 20; i++) t = rollTest(jet, value, difficulty, rng);
      lastDR = Math.max(0, t.sl);
      // Aucune rangée nulle part (équipage abstrait, hors modale) — le journal PORTE le jet (#295 Lot 5, gardé nominativement).
      tell(get, set, [ligneDeTexte(tr('sv.engineRestart', { name: nomDe(eng), label, diff: libelleDeDifficulte(difficulty, coeurDeLaPartie(get().catalogue)), roll: t.roll, target: t.target, dr: lastDR }))]);
    }
  }
  return lastDR;
}

/** Applique une PANNE DE VAPEUR (MDG 12 l.313-352) au voyage — CHAQUE champ first-class consommé :
 *  « Fuite de vapeur » (`failDamage`) ouvre la sauvegarde d'Initiative INFLUENÇABLE ; l'« Explosion »
 *  (`compartmentDamage`) frappe la personne au moteur (Perforante) ; le moteur détruit (`engineDestroyed`)
 *  ôte la propulsion à vapeur du navire ; le Coup Critique à la Coque (`hullCritical`) est roulé. Les
 *  effets de VITESSE (`mSet`/`mMod`, pendant `durationRounds`/`coolMinutes` + le redémarrage `restart`)
 *  IMMOBILISENT le moteur : la journée perd la fraction de milles correspondante (durée convertie en
 *  minutes via la règle maison `combat-round-secondes`, LDB 13 l.13). */
export function applySteamBreakdown(get: Get, set: Set, b: SteamBreakdownEntry, rng: RNG): void {
  // « Fuite de vapeur » (l.326-328) : un jet de vapeur ébouillante la personne au moteur → sauvegarde
  // d'Initiative INFLUENÇABLE (modale) ; échec = dégâts ignorant l'Armure. Suspend la boucle maritime.
  if (b.failDamage) { openSteamSave(get, set, b.failDamage, rng); return; }

  const eng = engineerOf(get().party, get().catalogue);

  // « Explosion » (l.351-352) : quiconque dans le compartiment du moteur (la personne au moteur, équipage
  // abstrait) subit `compartmentDamage` Dégâts avec l'Atout Perforante.
  if (b.compartmentDamage != null && eng) {
    const boiler = buildWeapon({ label: t('sv.boilerBlast'), damage: { plusBF: false, flat: 0 }, qualities: [{ id: 'perforante' }], uid: 'chaudiere' }); // Dégâts passés directement (weaponHit) → la spec ne sert qu'aux qualités

    const lines = applyOps(eng, [{ op: 'wounds', amount: b.compartmentDamage, weaponHit: true }], { idNeuf: get().forgerUnId, rng, auteurId: null, weapon: boiler, location: 'corps', catalogue: get().catalogue });
    set({ party: [...get().party] });
    tell(get, set, [ligneDeTexte(t('sv.blastWave', { name: nomDe(eng), dmg: b.compartmentDamage })), ...lines]);
  }

  // Moteur détruit : l'Amélioration Propulsion à vapeur saute (à ré-installer au chantier) → le navire
  // retombe sur ses voiles/avirons ou dérive pour le reste de la traversée.
  if (b.engineDestroyed && get().vessel) {
    set({ vessel: { ...get().vessel!, upgrades: (get().vessel!.upgrades ?? []).filter((u) => u.id !== 'propulsion-a-vapeur') } });
  }
  if (b.hullCritical) applyVesselCritical(get, set, rollShipCritical('coque', rng, undefined, undefined, get().catalogue));

  // IMMOBILISATION du moteur : fenêtre à vitesse réduite (`mMod`) ou nulle (`mSet:0`) → fraction perdue.
  const secPerRound = regle('combat-round-secondes', get().catalogue); // LDB 13 l.13
  let windowMin = 0;
  if (b.durationRounds) windowMin += tirer(b.durationRounds, rng) * secPerRound / 60; // « les 1d10 prochains Rounds »
  if (b.coolMinutes) windowMin += tirer(b.coolMinutes, rng); // « attendre 20+1d10 minutes »
  if (b.restart && eng) windowMin += Math.max(0, 5 - runRestart(get, set, eng, b.restart, rng)) * secPerRound / 60; // « 5 − DR Rounds » de mise en pression
  if (windowMin > 0) {
    const miles0 = get().travelPlan?.sea?.milesToday ?? 0;
    const baseM = garanti(effectiveSeaM(get).m, get().travelPlan?.routeId, 'M du navire à vapeur');
    const speedFactor = b.mSet === 0 ? 0 : b.mMod ? Math.max(0, (baseM + b.mMod) / baseM) : 1; // vitesse pendant la fenêtre
    const miles = Math.max(0, Math.round(miles0 - miles0 * Math.min(1, windowMin / MINUTES_PER_DAY) * (1 - speedFactor)));
    if (miles !== miles0) {
      patchSea(get, set, { milesToday: miles });
      tell(get, set, [ligneDeTexte(t('sv.engineDown', { min: Math.round(windowMin), miles: miles0 - miles }))]);
    }
  }
}

/** Ouvre la sauvegarde d'Initiative INFLUENÇABLE d'une « Fuite de vapeur » (MDG 12 l.326-328) sur la
 *  personne au moteur — dégâts d'ébouillantage roulés d'avance (« 1d10–5 Dégâts (1 minimum) », ignorent
 *  l'Armure). Aucun équipage → rien à ébouillanter (la boucle reprend normalement). */
function openSteamSave(get: Get, set: Set, failDamage: Tirage, rng: RNG): void {
  const eng = engineerOf(get().party, get().catalogue);
  if (!eng) return;
  const dmg = Math.max(1, tirer(failDamage, rng)); // « (1 minimum) » sur les Dégâts
  const value = testValue(eng, { characteristic: 'initiative' }, undefined, get().catalogue); // Test d'INITIATIVE (Difficulté par défaut : Intermédiaire +0)
  set({
    pendingSteamSave: {
      actorId: eng.id, skillValue: value, difficulty: 'intermediaire',
      ...cibleMesuree(rollLine({ actor: eng, test: { characteristic: 'initiative' }, difficulty: 'intermediaire', valeur: value }, get().catalogue)),
      scaldOps: [{ op: 'wounds', amount: dmg, ignoreTB: false, ignoreAP: true }], // « qui ignorent l'Armure » (le BE reste déduit)
      roll: null, ...ISSUE_AVANT_LE_JET,
    } satisfies PendingSteamSave,
  });
}

/** Résout la sauvegarde d'Initiative d'une « Fuite de vapeur » (appelée par `jetValider('fuiteDeVapeur')`) : ÉCHEC →
 *  ébouillanté (`scaldOps` déjà roulés), puis le RESTE de la journée reprend (la cascade `'equipage-progression'`
 *  s'était fermée SANS insérer la suite du jour, cf. son applier — `pendingSteamSave` suspendait). */
export function resolveSteamSave(get: Get, set: Set, p: PendingSteamSave): void {
  const eng = get().party.find((h) => h.id === p.actorId);
  // Le jet est DÉJÀ affiché par la rangée de sa fenêtre (`p.roll`/`p.target`) — pas de re-print (#295 Lot 5).
  if (eng && !p.success) {
    const lines = applyOps(eng, p.scaldOps, { idNeuf: get().forgerUnId, rng: battleRng(), auteurId: null, now: get().gameTime, catalogue: get().catalogue });
    set({ party: [...get().party] });
    tell(get, set, [ligneDeTexte(t('sv.scalded', { name: nomDe(eng) })), ...lines]);
  } else if (eng) {
    tell(get, set, [ligneDeTexte(t('sv.dodgedSteam', { name: nomDe(eng) }))]);
  }
  if (get().travelPlan?.sea) continueSeaDayFromPostProgression(get, set);
}

/** Reprend le RESTE du jour (crise/embuscade/phare/orientation/extermination/entretien,
 *  `buildPostProgressionSteps`) — utilisé par `resolveSteamSave` quand la cascade `'equipage-progression'` s'est
 *  fermée SANS insérer la suite (Fuite de vapeur suspendue entre-temps). */
function continueSeaDayFromPostProgression(get: Get, set: Set): void {
  jouerLesEtapesDuJour(get, set, buildPostProgressionSteps(get));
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
  const cases = freeTilesNear(enJeu, { combatants: [], zones: [] }, { ...hostile.pos, z: hostile.z ?? 0 }, crewIds.length, {}, aBord);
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
 *  Renvoie `false` sans coque de campagne (`coqueDuPont`). */
function openGenericBoarding(get: Get, set: Set, b: SeaBoarding, noSurprise = true): boolean {
  const coque = coqueDuPont(get);
  if (!coque) return false;
  const cat = get().catalogue;
  const taille = Math.max(1, Math.round(regle('abordage-taille-de-vague', cat)));
  const marins = Math.max(0, b.nombre - (b.chefRef ? 1 : 0));
  const vague = Math.min(taille, marins);
  combattreSurLePont(get, set, buildBoardingScene(coque, b, vague, cat), 'enc-abordage', undefined, noSurprise);
  // MDG 15 l.150, l.171
  const battle = get().battle;
  const coqueHostile = inBattleId(battle, idDAbordage(0));
  if (battle && coqueHostile && marins > vague) {
    coqueHostile.reserveDAbordage = { ref: b.crewRef, restant: marins - vague, vague: taille };
    set({ battle: { ...battle } });
  }
  return true;
}

/** COMBAT EN MER (op `combatEnMer`) : `adversaire.nombre` créatures attaquent sur le pont du navire de
 *  campagne (`combattreSurLePont`) ; chacune est repoussée à `repousseAPct` % de ses Blessures de départ ou
 *  moins (objectif `woundsThreshold` sans cible), `victoire` se joue sur la victoire. Rend les lignes.
 *  MDG 15 l.136-139, l.142-143, l.165-168 */
export function combattreEnMer(get: Get, set: Set, o: Extract<GameOp, { op: 'combatEnMer' }>, label: string): EntreeDuJournal[] {
  const coque = coqueDuPont(get);
  if (!coque) return [ligneDeTexte(t('sv.combatEnMerSansPont', { label }))];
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
 *  lui-même (le navire hostile `sea.boarding` engendre la rencontre GÉNÉRIQUE bord à bord). En dernier
 *  recours SEULEMENT — coque de campagne inconnue — l'impossibilité est journalisée HONNÊTEMENT (rien
 *  d'inventé, pas de pseudo-récit). */
function startChaseBoarding(get: Get, set: Set): void {
  const plan = get().travelPlan;
  const route = (get().worldMap as WorldMap | undefined)?.routes.find((r) => r.id === plan?.routeId);
  if (openAuthoredSeaAmbush(get, set, route)) return;
  const boarding = plan?.sea?.boarding;
  if (boarding && openGenericBoarding(get, set, boarding)) return;
  tell(get, set, [ligneDeTexte(t('sv.noBoardingData'))]);
}

/** Ce que teste le navire hostile d'une course-poursuite. MDG 13 l.376 */
const VOILE_DU_POURSUIVANT: TestDesigne = { skill: { id: COMPETENCE_DU_MODE.voile } };

/** Voile du Test de Navigation du navire hostile `b` : la meilleure de son chef et de son équipage, à défaut la
 *  donnée `voileSansProfil`. MDG 13 l.376 */
function voileDuPoursuivant(b: SeaBoarding, cat: Catalogue): number {
  const scores = [b.chefRef, b.crewRef].flatMap((id) => (entreeDe('creatures', id, cat)?.skills ?? []).filter((s) => s.id === COMPETENCE_DU_MODE.voile).map((s) => s.value));
  return scores.length ? Math.max(...scores) : voileSansProfil(cat);
}

/** Fuite = COURSE-POURSUITE (ch.13 l.354) devant le navire hostile `b`, à son M de conception : le seuil
 *  d'évasion suit la visibilité du jour (l.364-370). */
function startSeaPursuit(get: Get, set: Set, b: SeaBoarding): void {
  const sea = get().travelPlan!.sea!;
  const escapeAt = sea.weather.visibilite === 'degage' ? 100 : sea.weather.visibilite === 'brume' ? 50 : 10;
  const foeM = garanti(propulsionDuNavire(b.shipRef, undefined, 'maritime', undefined, get().catalogue), b.shipRef, 'propulsion du navire hostile').m;
  patchSea(get, set, {
    crisis: { kind: 'poursuite', label: b.label, distance: Math.floor(escapeAt / 2), escapeAt, foeM, foeSkill: voileDuPoursuivant(b, get().catalogue) },
  });
  // MDG 13 l.362-370
  tell(get, set, [ligneDeTexte(t('sv.fleeChase', { start: Math.floor(escapeAt / 2), escapeAt }))]);
}

/** PORTEUR d'une décision de BORD (interpellation pirate, tribut) : celui qui mènerait la manœuvre —
 *  le meilleur à la barre (`helmSkill` soutenu), à défaut le premier vivant. La porte de choix exige un
 *  porteur : sans lui, la fenêtre échoit au siège du monde, qui trancherait pour le siège d'un autre. */
function seaDecider(get: Get): string {
  const party = get().party;
  const helm = helmSkill(get);
  return partyAssisted(party, { skill: helm }, undefined, undefined, get().catalogue)?.actor.id ?? party.find((h) => !h.dead)?.id ?? '';
}

/** NAVIRE HOSTILE en vue (op `navireHostile`) : il n'approche que s'il juge le navire de campagne vulnérable —
 *  son effectif atteint `cible-vulnerable-pct` % des âmes à bord, ou il aligne plus de grands canons (valeur
 *  maison) ; sinon il passe son chemin. Rend les lignes. MDG 15 l.150-151, l.171-173 */
export function navireHostileEnVue(get: Get, set: Set, coque: Combatant, o: Extract<GameOp, { op: 'navireHostile' }>, label: string): EntreeDuJournal[] {
  const ames = shipboardSouls(get()).total;
  const vulnerable = o.equipage.nombre * 100 >= ames * regle('cible-vulnerable-pct', get().catalogue) || (o.grandsCanons ?? 0) > (coque.postes?.length ?? 0);
  if (!vulnerable) return [ligneDeTexte(t('sv.hostilePasse', { label }))];
  openPirateHail(get, set, { shipRef: o.navire.id, crewRef: o.equipage.id, ...(o.chef ? { chefRef: o.chef.id } : {}), nombre: o.equipage.nombre, label }, o.exigence === 'fouille');
  return [];
}

/** Interpellation du navire hostile (A5.3 #327) : séquence d'une SEULE étape de CHOIX — fuir / combattre, et se
 *  soumettre quand il exige de fouiller la cale (`fouille`) ; sa fermeture rend la main à la pile (`reprendreLaPile`). Le pillage
 *  (`pirate-pillage-pct`) et le tribut à Stromfels sont RAW-mués (MDG 15 l.171-173 décrit l'extorsion sans la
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

/** MDG 13 l.664-688 ; MDG 15 l.49-51, l.152-153 */
export function applyVesselCritical(
  get: Get, set: Set, crit: ShipCriticalResolved, equipageEpargne?: true, coqueVisee?: Combatant, rng: RNG = battleRng(),
): void {
  const { vessel, travelPlan, party, forgerUnId } = get();
  if (!vessel) return;
  const coqueEnVoyage = coqueDuNavireDeCampagne(travelPlan, vessel);
  const coque = coqueVisee ?? coqueEnVoyage ?? voyageShip(get)?.hull;
  if (!coque) return;
  coque.critEntriesSuffered = vessel.criticals;
  const outcome = appliquerCritiqueDeNavire(coque, party, crit, rng, forgerUnId, null, { equipageEpargne }, get().catalogue);
  const prochain = { ...vessel, criticals: coque.critEntriesSuffered };
  set({
    vessel: prochain,
    ...(travelPlan && coqueEnVoyage === coque ? { travelPlan: { ...travelPlan } } : {}),
    ...(outcome.shrapnel.length || outcome.crewHit?.hits.length ? { party: [...party] } : {}),
  });
  tell(get, set, outcome.lines);
  const coup = outcome.crewHit;
  if (!coup?.testFlow) return;
  const victimes = coup.victims.flatMap((id) => party.find((c) => c.id === id) ?? []);
  pushStep(set, (index) => bandeTriggeredTest(
    get, set, victimes, coup.testFlow!, `mer-equipage-touche-${crit.critique.rangee.id}-${index}`, { idNeuf: forgerUnId, rng, auteurId: null, label: crit.label, hull: coque },
  ), revealPurpose('travelDay', false));
  // Voie INLINE (personne à bord sans siège) : ses lignes partent dans la file différée — la mer n'a
  // pas de `battle.log`, on les déverse dans le journal du voyage (source unique `drainPendingLog`).
  const lignes = drainPendingLog(get, set).map((e) => e.entree);
  if (lignes.length) { set({ party: [...get().party] }); tell(get, set, lignes); }
}

// ── Événements de bord (ch.15 l.132-236) — application MÉCANIQUE par `consequence` ──

/** Localisation TIRÉE d'un Coup Critique de coque (MDG 15 l.153, MDG 15 l.33-37). */
export function localisationAleatoire(rng: RNG): ShipCritKey {
  const locs: ShipCritKey[] = ['greement', 'coque', 'avirons', 'equipements', 'cargaison'];
  return locs[rng.int(0, locs.length - 1)];
}

/** Applique un événement de bord et REND la ligne qui le raconte (titre + texte verbatim de
 *  `sea-events.json`) — son écriture appartient à l'appelant : la conséquence de l'étape d'événement de
 *  bord. Les lignes MÉCANIQUES de la conséquence (dégâts, Moral, avarie) restent
 *  du ressort des sites qui les produisent (`tell`), comme ailleurs dans ce flux. */
function resolveBoardEvent(get: Get, set: Set, event: SeaEventDef, tiree: CascadeTableResult | null | undefined): string {
  // MDG 15 l.89, l.228
  const vessel = get().vessel;
  if (vessel?.modificateurs?.some((m) => m.jusqua === 'evenementDeBord')) set({ vessel: { ...vessel, modificateurs: modificateursApresUnEvenement(vessel.modificateurs) } });
  const ligne = noteEvent(get, set, { source: { table: SEA_BOARD_EVENT_TABLE, id: event.id }, title: event.label, text: event.desc, ...(tiree ? { jet: { naturel: tiree.roll, effectif: tiree.die } } : {}) });
  if (!event.consequence) return ligne;
  if (!event.infligeUsure || !vessel) {
    jouerFlowEntier(runFlow(get, set, event.consequence, event.label));
    return ligne;
  }
  // MDG 15 l.200
  const courant = blessuresDeCoqueARestaurer(vessel, get().catalogue).current;
  nePeutPasDifferer(runFlow(get, set, event.consequence, event.label), event.label);
  const apres = get().vessel;
  if (apres) {
    const perte = courant - blessuresDeCoqueARestaurer(apres, get().catalogue).current;
    if (perte > 0) set({ vessel: { ...apres, usure: (apres.usure ?? 0) + perte } });
  }
  return ligne;
}

/** Le navire HEURTE le péril `hazardId` (op `perilDeMer`) : Dégâts = Indice de Collision du péril + M du
 *  navire − BE de coque, voie d'eau, puis empêtrement ou Échouage selon la donnée du péril ; un modificateur
 *  du navire qui l'évite (`navireMod.evite`) l'écarte. Rend les lignes. MDG 13 l.446, l.471-499 ;
 *  MDG 15 l.181-183, l.229 */
export function heurterLePeril(get: Get, set: Set, coque: Combatant, hazardId: string, rng: RNG): EntreeDuJournal[] {
  const hazard = garanti(findSeaHazard(hazardId, get().catalogue), hazardId, 'péril en mer');
  const evite = evitementDuPeril(get().vessel?.modificateurs, get().gameTime, hazard.id);
  if (evite) return [ligneDeTexte(t('sv.perilEvite', { hazard: hazard.label, label: evite.label }))];
  garanti(get().travelPlan?.sea, hazardId, 'navire en mer');
  const eff = effectiveSeaM(get);
  const dmg = Math.max(0, hazard.ic + (eff.m ?? 1) - Math.floor(effectiveChar(coque, 'endurance', get().catalogue) / 10));
  damageVesselHull(get, set, coque, dmg);
  // MDG 13 l.446/475-499
  const j = [ligneDeTexte(t('sv.collision', { dmg, hazard: hazard.label, ic: hazard.ic })), ...spoilVesselCargoOnLeak(get, set)];
  // La DONNÉE du péril ouvre l'issue, jamais son id : `entangleChancePct` (l.485) côté empêtrement,
  // `strandChancePct` (l.497/499) côté Échouage — et le garde passe AVANT le dé, symétriquement,
  // pour qu'un péril sans chance n'en consomme aucun.
  if (hazard.entangleChancePct != null) {
    // Empêtrement (l.485-491) : pénalité de Man/M par Taille du bateau, Test étendu de Force pour se dégager.
    const vehiculeId = get().vessel?.vehicleId ?? '';
    const lengthM = entreeDe('vehicles', vehiculeId, get().catalogue)?.ship?.lengthM;
    // Un empêtrement se résout par la TAILLE du bateau : sans longueur, il n'y a pas de Taille —
    // anomalie NOMMÉE, jamais un 0 qui rendrait « Minuscule » au premier trois-mâts venu.
    if (lengthM == null) {
      throw new Error(
        `debrisEntangle : le navire « ${vehiculeId || '(aucun)'} » n'a pas de facette « ship » avec sa longueur — la pénalité d'empêtrement (MDG 13 l.485-491) se lit par Taille de bateau.`,
      );
    }
    const ent = debrisEntangleFor(hazard, shipSizeOfLength(lengthM, get().catalogue), deMonde(rng));
    if (ent.entangled) {
      patchSea(get, set, {
        entangled: {
          hazardId: hazard.id, label: hazard.label,
          need: hazard.freeTest?.drCible ?? 10, progress: 0,
          manDR: ent.manDR, mMod: ent.mMod,
          difficulty: hazard.freeTest?.test.difficulty ?? 'accessible',
        },
      });
      j.push(ligneDeTexte(t('sv.entangledOn', { hazard: hazard.label })));
    }
  } else if (hazard.strandChancePct != null && strandingOccurs(hazard, deMonde(rng))) {
    // Échouage (l.471-473/497/499) : la pénalité se dérive au jet (`seaStrandingPenalty`).
    patchSea(get, set, { stranded: { hazardId: hazard.id, label: hazard.label } });
    // MDG 13 l.473
    j.push(ligneDeTexte(t('sv.strandedOn', { hazard: hazard.label })));
  }
  return j;
}

/** Un TOURBILLON aspire le navire à la périphérie de sa zone (op `perilDeMer`) : la crise d'évasion s'ouvre,
 *  nommée `label`. Rend les lignes. MDG 13 l.514-537 ; MDG 15 l.140-141, l.146 */
export function entrerDansLeTourbillon(get: Get, set: Set, whirlpoolId: string, label: string): EntreeDuJournal[] {
  const w = garanti(findWhirlpool(whirlpoolId, get().catalogue), whirlpoolId, 'tourbillon');
  garanti(get().travelPlan?.sea, whirlpoolId, 'navire en mer');
  patchSea(get, set, { crisis: { kind: 'tourbillon', label, whirlpoolId: w.id, need: w.evasion.drCible, progress: 0 } });
  // MDG 13 l.528
  return [ligneDeTexte(t('sv.whirlpoolEvasion', { label: w.label, dr: w.evasion.drCible }))];
}

// ── Services PORTUAIRES (#30 — réparation, carénage, Améliorations, construction) ────────────────
// MDG 12 l.108-164 ; MDG 13 l.639-651 ; MDG 15 l.255

/** Jours d'UN travail du chantier (réparation ou pose), tirés de `f` sur le référent du navire de campagne :
 *  au moins un. MDG 15 l.255 ; MDG 12 l.230 ; MDG 12 l.293 */
function joursDuChantier(s: Jeu & Partial<CatalogueDeLaPartie>, f: Formula, rng: RNG): number {
  return Math.max(1, Math.round(resolveFormula(f, garanti(referentDuNavire(s), 'navire', 'référent du navire au chantier'), rng, undefined, undefined, undefined, undefined, undefined, undefined, catalogueDu(s))));
}

/** Devis du CHANTIER naval d'un navire contre les bourses du groupe `party` (`refusDesPorteurs`) : réparation (ch.13 l.643 ;
 *  ch.12 l.295) et carénage (ch.13 l.150-159), avec le refus de chaque geste (`null` : le geste passe).
 *  SOURCE UNIQUE de `portRepairVessel`, `reparerParLeGroupe` (son réparateur et les pièces détachées de `party`),
 *  `portCareenVessel` et de l'écran du port. PUR. */
export interface DevisDeChantier {
  max: number; current: number; missing: number; lissage: boolean; reparationGold: number; refusReparation: string | null;
  /** Refus de la réparation par le groupe lui-même (`reparerParLeGroupe`), `null` : le geste passe. MDG 13 l.641 */
  refusReparationParLeGroupe: string | null;
  foulLevel: number; carenagePct: number; carenageGold: number; refusCarenage: string | null;
}

export function devisDeChantier(
  vessel: CampaignVessel, refusDuQuai: string | null, party: Combatant[], cat: Catalogue = catalogueDuProcessus(),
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
    refusReparation: refusDuQuai ?? (missing <= 0 && !vessel.criticals?.length && !vessel.reparationTemporaire ? t('sv.hullIntact')
      : refusDesPorteurs(party, toMoney({ gold: reparationGold }))),
    // MDG 13 l.641 ; MDG 15 l.306
    refusReparationParLeGroupe: refusDuQuai ?? (missing <= 0 && !vessel.reparationTemporaire ? t('sv.aucuneBlessureARestaurer')
      : !reparateurDuGroupe(party, false, cat) ? t('sv.sansReparateur')
      : missing > 0 && plafondDeLaReparationDuGroupe(vessel, party, cat) <= 0 ? t('sv.sansPiecesDetachees', { enc: piecesDeLaReparation(1, lissage, cat) })
      : null),
    refusCarenage: refusDuQuai ?? (foulLevel <= 0 && !modificateursAuCarenage(vessel.modificateurs).length ? t('sv.hullClean')
      : refusDesPorteurs(party, toMoney({ gold: carenageGold }))),
  };
}

/** Ce que teste le constructeur naval du port, sans fiche. MDG 13 l.643 */
const METIER_DU_CONSTRUCTEUR_DE_NAVIRES: TestDesigne = { skill: { id: 'metier', spec: 'constructeur-de-navires' } };

/** RÉPARATION au port : Tests de Métier (Constructeur de navires) du constructeur local, ou du constructeur de
 *  l'escale (`vessel.constructeurDEscale`), jusqu'à la coque pleine ; le prix suit les Blessures restaurées, le temps
 *  les heures des Tests, ou la durée du constructeur de l'escale. Purge les Critiques notés en voyage. Refus si la
 *  bourse ne couvre pas le devis. MDG 13 l.641-643 ; MDG 12 l.295 ; MDG 15 l.255 */
export function portRepairVessel(get: Get, set: Set): EntreeDuJournal[] {
  const vessel = get().vessel;
  const v = vessel ? entreeDe('vehicles', vessel.vehicleId, get().catalogue) : undefined;
  if (!vessel || !v?.hull) { refuserGeste(get, set, t('sv.noVesselToRepair')); return []; }
  const devis = devisDeChantier(vessel, refusDeGesteAQuai(get()), get().party, get().catalogue);
  if (devis.refusReparation) { refuserGeste(get, set, devis.refusReparation); return []; }
  const { max, missing, lissage } = devis;
  const rng = battleRng();
  const constructeur = vessel.constructeurDEscale;
  const cat = get().catalogue;
  const reparation = reparationMaritime(cat);
  const competence = constructeur?.competence ?? reparation.constructeurLocal;
  let restaurees = 0, heures = 0, prix = 0, tests = 0, reussis = 0;
  while (restaurees < missing) {
    const passe = rollPortRepair({ porteur: null, teste: METIER_DU_CONSTRUCTEUR_DE_NAVIRES }, competence, missing - restaurees, rng, { lissage }, cat);
    tests++;
    if (passe.success) reussis++;
    restaurees += passe.wounds; heures += passe.hours; prix += passe.costGold;
  }
  const cost = Math.ceil(prix);
  payFromGroup(get, set, toMoney({ gold: cost }), { motif: 'navire' });
  const repare = avecBlessuresDeCoque(get().vessel!, max, max);
  fixerLesCritiquesDuNavire(get, set, { ...repare, reparationTemporaire: undefined }, []);
  const jours = constructeur ? joursDuChantier(get(), constructeur.duree, rng) : null;
  const duree = jours !== null ? t('sv.dureeJours', { n: jours }) : t('sv.dureeHeures', { n: Math.max(1, heures) });
  get().avancerLeTemps(jours !== null ? jours * MINUTES_PER_DAY : Math.max(1, heures) * 60);
  return [ligneDeTexte(t('sv.hullRefit', { ship: v.label, missing, cost, lissage: lissage ? t('sv.fragSmoothed', { pct: reparation.lissageRepairSurcoutPct }) : '', duree, competence, reussis, tests }))];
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

export function debiterPiecesDetachees(
  vessel: CampaignVessel, party: readonly Combatant[], enc: number, cat: Catalogue = catalogueDuProcessus(),
): { vessel: CampaignVessel; party: Combatant[] } | null {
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
  consommerLaCapacite(porteurs, 'shipParts', reste, cat);
  return { party: porteurs, vessel: reste < enc ? { ...vessel, cargo } : vessel };
}

/** Blessures que la réparation par le groupe peut restaurer à `vessel` : au plus les manquantes et ce que paient les
 *  pièces détachées du groupe (`encDePiecesDetachees`). MDG 15 l.306 ; MDG 12 l.295 */
function plafondDeLaReparationDuGroupe(vessel: CampaignVessel, party: readonly Combatant[], cat: Catalogue): number {
  const lissage = shipHasNavalTrait(vesselNavalTraits(vessel, cat), 'lissage');
  return Math.min(blessuresDeCoqueARestaurer(vessel, cat).missing, blessuresPayeesParLesPieces(encDePiecesDetachees(vessel, party, cat), lissage, cat));
}

const CONSTRUCTION_DE_BATEAUX = 'construction-de-bateaux';

/** LDB 12 l.187-200 ; MDG 13 l.641 ; MSRC 7 l.109 */
export function reparateurDuGroupe(party: Combatant[], fluvial = false, cat: Catalogue = catalogueDuProcessus()): { actor: Combatant; ligne: LigneNommee } | null {
  const voies = [
    { spec: fluvial ? CONSTRUCTION_DE_BATEAUX : 'constructeur-de-navires', malus: 0 },
    { spec: 'charpentier', malus: fluvial ? navigationFluviale(cat).permanentRepairCarpenterPenalty : reparationMaritime(cat).charpentierMalus },
  ];
  const r = maxBy(voies.flatMap((voie) => {
    const test = { skill: { id: 'metier', spec: voie.spec } };
    const a = partyAssisted(party, test, undefined, undefined, cat);
    return a ? [{ voie, test, a }] : [];
  }), (x) => x.a.value + x.voie.malus);
  if (!r) return null;
  const { voie, test, a } = r.item;
  const malus: ModLine[] = voie.malus ? [{
    label: t(fluvial ? 'fleuve.malusDuCharpentier' : 'sv.malusDuCharpentier'), famille: 'circonstance', value: voie.malus,
    ref: RULE_REF[fluvial ? 'reparer-des-bateaux' : 'reparer-les-navires'],
  }] : [];
  return { actor: a.actor, ligne: { test, valeur: a.value, soutien: a.support, ...(malus.length ? { surLaCible: malus } : {}) } };
}

type PorteurDeReparation =
  | { actor: Combatant; monde?: never; ligne: LigneNommee }
  | { monde: true; actor?: never; ligne: { test: RollRequest['test']; valeur: number } };

function ouvrirUneReparation(
  get: Get, set: Set, titre: PlayerText, kind: GenreDEtape, porteur: PorteurDeReparation,
  stake: StakeRef, meta?: CascadeStepMeta,
): void {
  const icon = 'voyage/reparer' as const;
  const st = monoStep({
    ...porteur, id: idDansLaSequence(get, kind, 'test'), kind, icon,
    label: composeRollLabel(porteur.actor, titre, porteur.ligne.test ?? {}, get().catalogue),
    difficulty: DIFFICULTE_PAR_DEFAUT, stake, meta,
  }, get().catalogue);
  if (!st) return;
  const sequence = { title: titre, icon, purpose: 'test' as const, steps: [st] };
  // Le curseur résout le Test d'un artisan IA et les dés qu'insère sa réussite reviennent au siège du monde.
  if (kind === TEST_DE_REPARATION_FLUVIALE) startCascade(get, set, sequence);
  else openSequence(get, set, sequence);
}

/** RÉPARATION par le groupe au chantier : UN Test de Métier de son réparateur (`reparateurDuGroupe`), sous le refus du
 *  devis ; l'issue se joue à l'applier `mer-reparation-du-groupe`. MDG 13 l.641-643 */
export function reparerParLeGroupe(get: Get, set: Set): void {
  const vessel = get().vessel;
  if (!vessel || !entreeDe('vehicles', vessel.vehicleId, get().catalogue)?.hull) { refuserGeste(get, set, t('sv.noVesselToRepair')); return; }
  if (estBateauFluvial(vessel, get().catalogue)) return reparerEnCaleSeche(get, set, 'groupe');
  const party = get().party;
  const devis = devisDeChantier(vessel, refusDeGesteAQuai(get()), party, get().catalogue);
  if (devis.refusReparationParLeGroupe) { refuserGeste(get, set, devis.refusReparationParLeGroupe); return; }
  const reparateur = garanti(reparateurDuGroupe(party, false, get().catalogue), 'groupe', 'réparateur du navire');
  const plafond = plafondDeLaReparationDuGroupe(vessel, party, get().catalogue);
  const stake = devis.missing > 0
    ? stakeRef('voyage', 'mer-reparation-du-groupe', { values: { plafond } }, get().catalogue)
    : stakeRef('voyage', 'mer-reparation-du-groupe-permanente', undefined, get().catalogue);
  ouvrirUneReparation(get, set, t('sv.reparationDuGroupe'), 'mer-reparation-du-groupe', reparateur, stake);
}

type DeDeReparation = { kind: GenreDEtape; tirage: Tirage };

/** MDG 13 l.643 ; MSRC 7 l.111 */
function desDeReparation(
  step: CascadeStep, duree: DeDeReparation, degats?: DeDeReparation & { label: PlayerText },
): BuiltCascadeStep[] {
  const de = ({ kind, tirage }: DeDeReparation, label: PlayerText, unite?: string) => dieStep({
    id: `${step.id}-${kind}`, kind, worldOwner: true, icon: 'voyage/reparer', label, spec: { ...tirage.dice }, unite, meta: step.meta,
  });
  return [
    ...(degats ? [de(degats, degats.label)] : []),
    de(duree, t('sv.reparationDuGroupeDuree'), 'h'),
  ].filter((x): x is BuiltCascadeStep => !!x);
}

/** Blessures `tirees` de la réparation par le groupe, au plus les manquantes et ce que paient les pièces détachées du
 *  groupe (`encDePiecesDetachees`), qu'elle consomme, la cale d'abord, puis les héros dans l'ordre du groupe ; le
 *  marqueur de réparation temporaire est levé, les Critiques restent. Rend la ligne.
 *  MDG 13 l.641-643 ; MDG 15 l.306, l.418 ; MDG 12 l.295 */
function reparerLaCoqueParLeGroupe(get: Get, set: Set, tirees: number): string {
  const vessel = garanti(get().vessel, 'navire', 'navire réparé au chantier');
  const cat = get().catalogue;
  const { max, current } = blessuresDeCoqueARestaurer(vessel, cat);
  const lissage = shipHasNavalTrait(vesselNavalTraits(vessel, cat), 'lissage');
  const party = get().party;
  const n = Math.min(tirees, plafondDeLaReparationDuGroupe(vessel, party, get().catalogue));
  const enc = piecesDeLaReparation(n, lissage, get().catalogue);
  const debit = garanti(debiterPiecesDetachees(vessel, party, enc, cat), enc, 'pièces de la réparation plafonnée');
  set({ party: debit.party, vessel: { ...debit.vessel, reparationTemporaire: undefined } });
  setVesselHull(get, set, current + n, max);
  return t('sv.reparationDuGroupeReussie', { n, enc });
}

type VoieDeReparationFluviale = 'constructeur' | 'groupe';
interface ChantierFluvial { vessel: CampaignVessel; escale: string; cale: CaleSecheFluviale }

function chantierFluvial(s: Jeu, cat: Catalogue): ChantierFluvial | undefined {
  const { vessel } = s;
  if (!vessel || !estBateauFluvial(vessel, cat) || refusAQuai(s)) return undefined;
  const lieu = lieuDuGroupe(s);
  const cale = caleSecheDuLieu(lieu);
  return lieu && cale ? { vessel, escale: lieu.id, cale } : undefined;
}

/** MSRC 7 l.109-111 */
function devisDeReparationFluviale(
  s: Jeu, { vessel, cale }: ChantierFluvial, voie: VoieDeReparationFluviale,
  accord: { plafond: number; tarif: number } | undefined, cat: Catalogue,
) {
  const { max, current, missing } = blessuresDeCoqueARestaurer(vessel, cat);
  const tarif = accord?.tarif ?? (voie === 'constructeur' ? navigationFluviale(cat).permanentRepairGoldPerDamage : 0);
  const limite = Math.max(0, Math.min(missing, accord?.plafond ?? missing));
  const plafond = tarif > 0 && limite > 0
    ? Math.min(limite, Math.floor(toBrass(totalDesBourses(s.party)) / toBrass(toMoney({ gold: tarif }))))
    : limite;
  const valeur = cale.constructeur;
  const porteur: PorteurDeReparation | null = voie === 'constructeur'
    ? valeur === undefined ? null : { monde: true, ligne: { test: { skill: { id: 'metier', spec: CONSTRUCTION_DE_BATEAUX } }, valeur } }
    : cale.materiauxPourLeGroupe ? reparateurDuGroupe(s.party, true, cat) : null;
  const refus = !porteur
    ? t(voie === 'constructeur' ? 'fleuve.sansConstructeur' : cale.materiauxPourLeGroupe ? 'fleuve.sansReparateur' : 'fleuve.sansMateriaux')
    : !accord && missing <= 0 && !vessel.reparationTemporaire ? t('sv.aucuneBlessureARestaurer')
    : !accord && limite > 0 && plafond <= 0 ? t('bourse.montantRefuse', { cost: formatMoney(toMoney({ gold: tarif })) })
    : null;
  return { max, current, missing, plafond, tarif, porteur, refus };
}

export function offresDeLaCaleSeche(s: Jeu, cat: Catalogue): { voie: VoieDeReparationFluviale; refus: string | null }[] {
  const chantier = chantierFluvial(s, cat);
  if (!chantier) return [];
  const offres: VoieDeReparationFluviale[] = [];
  if (chantier.cale.constructeur !== undefined) offres.push('constructeur');
  if (chantier.cale.materiauxPourLeGroupe) offres.push('groupe');
  return offres.map((voie) => ({ voie, refus: devisDeReparationFluviale(s, chantier, voie, undefined, cat).refus }));
}

const TEST_DE_REPARATION_FLUVIALE = 'fleuve-reparation-permanente';
const DEGATS_DE_REPARATION_FLUVIALE = 'fleuve-reparation-permanente-degats';
const DUREE_DE_REPARATION_FLUVIALE = 'fleuve-reparation-permanente-duree';

/** MSRC 7 l.109-111 */
function reparerEnCaleSeche(get: Get, set: Set, voie: VoieDeReparationFluviale): void {
  const s = get();
  const chantier = chantierFluvial(s, s.catalogue);
  if (!chantier) { refuserGeste(get, set, refusAQuai(s) ?? t('fleuve.sansCaleSeche')); return; }
  if ([s.pendingCascade, ...s.suspendedCascades].some((p) => p?.participants.slice(p.cursor).some(
    (st) => st.kind === TEST_DE_REPARATION_FLUVIALE || st.kind === DUREE_DE_REPARATION_FLUVIALE,
  ))) {
    refuserGeste(get, set, t('fleuve.reparationEnCours'));
    return;
  }
  const devis = devisDeReparationFluviale(s, chantier, voie, undefined, s.catalogue);
  if (devis.refus) { refuserGeste(get, set, devis.refus); return; }
  const porteur = garanti(devis.porteur, voie, 'réparateur à la cale sèche');
  const { vessel, escale } = chantier;
  const vesselUid = vessel.uid ?? s.forgerUnId('navire');
  if (!vessel.uid) set({ vessel: { ...vessel, uid: vesselUid } });
  const { permanentRepairWounds, permanentRepairHours } = navigationFluviale(s.catalogue);
  const valeurs = { degats: formatDice(permanentRepairWounds.dice), heures: formatDice(permanentRepairHours.dice), plafond: devis.plafond };
  const stake = devis.missing <= 0 ? stakeRef('voyage', 'fleuve-reparation-permanente', { values: { heures: valeurs.heures } }, s.catalogue)
    : voie === 'constructeur' ? stakeRef('voyage', 'fleuve-reparation-par-le-constructeur', { values: { ...valeurs, tarif: devis.tarif } }, s.catalogue)
    : stakeRef('voyage', 'fleuve-reparation-par-le-groupe', { values: valeurs }, s.catalogue);
  ouvrirUneReparation(get, set, t('fleuve.caleSeche'), TEST_DE_REPARATION_FLUVIALE, porteur, stake, {
    vesselUid, escale, plafondReparation: devis.plafond, tarifReparation: devis.tarif,
    ...(porteur.monde ? { constructeur: porteur.ligne.valeur } : {
      artisanId: porteur.actor.id, specialiteReparation: porteur.ligne.test?.skill?.spec,
    }),
  });
}

function chantierDeLaReparation(s: Jeu, step: CascadeStep, cat: Catalogue): ChantierFluvial | undefined {
  const chantier = chantierFluvial(s, cat);
  if (!chantier?.vessel.uid || chantier.vessel.uid !== step.meta?.vesselUid || chantier.escale !== step.meta.escale) return undefined;
  const { constructeur, artisanId, specialiteReparation } = step.meta;
  if (constructeur !== undefined) return chantier.cale.constructeur === constructeur ? chantier : undefined;
  if (!chantier.cale.materiauxPourLeGroupe || typeof specialiteReparation !== 'string') return undefined;
  const artisan = s.party.find((hero) => hero.id === artisanId);
  return artisan && peutTenter(artisan, { skill: { id: 'metier', spec: specialiteReparation } }, cat) ? chantier : undefined;
}

/** MSRC 7 l.109-111 */
const acheverLaReparationFluviale: CascadeApplier = (get, set, step, _hero, { steps, index }) => {
  const s = get();
  const chantier = chantierDeLaReparation(s, step, s.catalogue);
  const degats = steps[index - 1];
  const tirees = degats?.kind === DEGATS_DE_REPARATION_FLUVIALE ? degats.de?.result?.total : undefined;
  const heures = step.de?.result?.total;
  const { constructeur, plafondReparation, tarifReparation } = step.meta ?? {};
  if (!chantier || tirees === undefined || heures === undefined
      || typeof plafondReparation !== 'number' || typeof tarifReparation !== 'number') {
    return { applique: [ligneDeTexte(t('fleuve.reparationInterrompue'))] };
  }
  const voie = constructeur === undefined ? 'groupe' : 'constructeur';
  const devis = devisDeReparationFluviale(s, chantier, voie, { plafond: plafondReparation, tarif: tarifReparation }, s.catalogue);
  if (devis.refus) return { applique: [ligneDeTexte(devis.refus)] };
  const n = Math.max(0, Math.min(tirees, devis.plafond));
  const prix = toMoney({ gold: n * devis.tarif });
  if (prix.gold > 0 && !payFromGroup(get, set, prix, { motif: 'navire' })) {
    return { applique: [ligneDeTexte(t('bourse.montantRefuse', { cost: formatMoney(prix) }))] };
  }
  const permanente = n > 0 || plafondReparation === 0 || devis.tarif === 0;
  if (n > 0) setVesselHull(get, set, devis.current + n, devis.max);
  if (permanente) set({ vessel: { ...garanti(get().vessel, chantier.escale, 'bateau de la cale sèche'), reparationTemporaire: undefined } });
  get().avancerLeTemps(heures * 60);
  const ligne = permanente ? t('fleuve.reparationAchevee', { n })
    : devis.missing > 0 ? t('bourse.montantRefuse', { cost: formatMoney(toMoney({ gold: devis.tarif })) }) : t('sv.hullIntact');
  return { applique: [
ligneDeTexte(ligne),
...(prix.gold > 0 ? [ligneDeTexte(t('fleuve.reparationPayee', { prix: formatMoney(prix) }))] : []),
ligneDeTexte(t('sv.dureeHeures', { n: heures })),
] };
};

/** CARÉNAGE en cale sèche (Salissures, ch.13 l.150-159) : « pour récurer un bateau de Taille Moyenne ou
 *  plus, il doit être emmené dans une cale sèche » — coût = % du coût de base par NIVEAU (colonne
 *  Réparation du tableau). Lève aussi les modificateurs « jusqu'au carénage » (`modificateursAuCarenage`). */
export function portCareenVessel(get: Get, set: Set): EntreeDuJournal[] {
  const vessel = get().vessel;
  const v = vessel ? entreeDe('vehicles', vessel.vehicleId, get().catalogue) : undefined;
  if (!vessel || !v) { refuserGeste(get, set, t('sv.noVesselToCareen')); return []; }
  const devis = devisDeChantier(vessel, refusDeGesteAQuai(get()), get().party, get().catalogue);
  if (devis.refusCarenage) { refuserGeste(get, set, devis.refusCarenage); return []; }
  const { carenageGold: cost, carenagePct: pct } = devis;
  const costMoney = toMoney({ gold: cost });
  if (cost > 0) payFromGroup(get, set, costMoney, { motif: 'navire' });
  set({ vessel: { ...vessel, fouling: { ...vessel.fouling, level: 0 }, modificateurs: (vessel.modificateurs ?? []).filter((m) => m.jusqua !== 'carenage') } }); // MDG 15 l.185
  return [ligneDeTexte(t('sv.careened', { cost: cost ? t('sv.fragCareenCost', { cost, pct }) : '' }))];
}

/** Devis de POSE d'une Amélioration navale (MDG 12 l.195-364 ; MSRC 12 l.21-25, l.54-135) : coût et poids
 *  (`installCost`), durée en jours (`duree`, tirée à la pose), et refus (`null` : la pose passe) contre les bourses
 *  de `porteurs` (`refusDesPorteurs`) et le port `portRef` (`MapPlace.port.ref`, `naval-ports.json`). SOURCE UNIQUE de
 *  `installerLAmelioration` et de l'écran du port. PUR. MDG 15 l.255 ; MDG 12 l.230 */
export type DevisDAmelioration = { traitId: string; label: string; enc: number | null } & ({ refus: null; gold: number; duree: Formula } | { refus: string; gold: number | null; duree: Formula | null });

export function devisDAmelioration(vessel: CampaignVessel | null, traitId: string, units: number, porteurs: readonly Combatant[], refusDuQuai: string | null, portRef: string | undefined, cat: Catalogue = catalogueDuProcessus()): DevisDAmelioration {
  const v = vessel ? entreeDe('vehicles', vessel.vehicleId, cat) : undefined;
  const entry = entreeDe('navalTraits', traitId, cat);
  const label = entry?.label ?? traitId;
  if (!vessel || !v?.ship || !entry) return { traitId, label, gold: null, enc: null, duree: null, refus: t('sv.upgradeNotFound') };
  if (entry.kind !== 'amelioration') return { traitId, label, gold: null, enc: null, duree: null, refus: t('sv.upgradeIsTrait', { label }) };
  if (!entry.install) return { traitId, label, gold: null, enc: null, duree: null, refus: t('sv.upgradeNoPrice', { label }) };
  const coque = { id: v.id, ship: v.ship };
  const { gold, enc } = installCost(entry.install, coque, units, cat);
  const duree: Formula = vessel.constructeurDEscale?.duree
    ?? (entry.install.jours && installAmount(entry.install.jours, coque, 1, entry.install.milieu, cat))
    ?? reparationMaritime(cat).joursDePose;
  if (gold == null) return { traitId, label, gold, enc, duree, refus: t('sv.upgradeEmbedded', { label }) };
  if (entry.install.chantierSpecialise && !(portRef && entreeDe('navalPorts', portRef, cat)?.chantierNavalSpecialise)) return { traitId, label, gold, enc, duree, refus: t('sv.upgradeNeedsShipyard', { label }) };
  if (refusDuQuai) return { traitId, label, gold, enc, duree, refus: refusDuQuai };
  const refus = refusDesPorteurs(porteurs, toMoney({ gold }));
  return refus ? { traitId, label, gold, enc, duree, refus } : { traitId, label, gold, enc, duree, refus: null };
}

/** Améliorations proposées au chantier : celles à pose chiffrée que le navire ne porte pas encore, chacune
 *  avec son devis (une unité). */
export function ameliorationsAuChantier(vessel: CampaignVessel, porteurs: readonly Combatant[], refusDuQuai: string | null, portRef: string | undefined, cat: Catalogue = catalogueDuProcessus()): DevisDAmelioration[] {
  const owned = new Set((vessel.upgrades ?? []).map((u) => u.id));
  return collectionDuCatalogue('navalTraits', cat)
    .filter((tr) => tr.kind === 'amelioration' && tr.install && !owned.has(tr.id))
    .map((tr) => devisDAmelioration(vessel, tr.id, 1, porteurs, refusDuQuai, portRef, cat))
    .filter((d) => d.gold != null);
}

/** POSE d'une Amélioration navale : le refus de `devisDAmelioration` tombe avant tout débit ; la réf rejoint
 *  `vessel.upgrades` (recopiée sur la coque à chaque départ), et les jours de la pose passent. `units` = cabines
 *  multiples, etc. MDG 12 l.230 ; MDG 12 l.293 ; MDG 15 l.255 */
export function installerLAmelioration(get: Get, set: Set, traitId: string, units = 1): EntreeDuJournal[] {
  const s = get();
  const { vessel } = s;
  const ici = lieuDuGroupe(s);
  const port = ici && portDuLieu(ici, conditionCtxDe(s));
  const refusDuQuai = port ? refusAQuai(s) : refusDeGesteAQuai(s);
  const devis = devisDAmelioration(vessel, traitId, units, s.party, refusDuQuai, port?.ref, get().catalogue);
  if (devis.refus !== null) { refuserGeste(get, set, devis.refus); return []; }
  const navire = garanti(vessel, 'vessel', 'navire du devis d’Amélioration');
  const { gold, enc, label } = devis;
  const jours = joursDuChantier(get(), devis.duree, battleRng());
  payFromGroup(get, set, toMoney({ gold }), { motif: 'navire' });
  set({ vessel: { ...navire, upgrades: [...(navire.upgrades ?? []), { id: traitId, ...(units > 1 ? { value: units } : {}) }] } });
  get().avancerLeTemps(jours * MINUTES_PER_DAY);
  return [ligneDeTexte(t('sv.upgradeInstalled', { label, gold, enc: enc ? t('sv.fragUpgradeEnc', { enc }) : '', duree: t('sv.dureeJours', { n: jours }) }))];
}

// ── Événements de PORT (ch.15 l.127-129 + l.239-263) ─────────────────────────────────────────────

/** Permission de faire RELÂCHE À TERRE en attente de CHOIX joueur (MDG 15 l.245), posée à l'accostage
 *  AVANT le tirage de l'événement de port — `trancherLaRelache` tranche puis enchaîne `resolvePortArrival`
 *  et l'arrivée au lieu `to`. */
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

/** ÉVÉNEMENT DE PORT (2d10 ± Humeur, ch.15 l.127-129 + Tableau l.239-263). `relacheATerre` = permission de
 *  faire relâche à terre accordée par le capitaine (`fenetreChoisir('relacheATerre', 'accorder', …)`, MDG 15 l.245) : gate les
 *  rangées `relache` — les DEUX entrées de la table qui la référencent nommément, Embrigadement (l.245,
 *  « cet événement n'a pas lieu » si refusée) et Fête de Manann (l.260, le bonus d'Humeur suppose « le
 *  capitaine autorise… à faire relâche »).
 *  Les 19 autres entrées (Prêtre de Manann, Contrôle à quai, Tempête, Port désert, Gangs des quais, La
 *  tache noire, Pénuries, Pas d'événement, Constructeur itinérant, Trop beau pour être vrai, Beau temps,
 *  Passager clandestin, Rumeurs commerciales, Offre de mission, Bonne pêche, Saturation de produits…) ne
 *  mentionnent pas la relâche à terre — vérifié entrée par entrée (MDG 15 l.243-263) — donc non gatées. */
export function resolvePortArrival(get: Get, set: Set, port: PortProfile | undefined, rng: RNG, shoreLeave = true): void {
  if (!port) return; // MDG 15 l.127
  const { vessel, catalogue } = get();
  const mood = vesselManann(vessel, catalogue);
  const { roll, hours, event } = rollPortEvent(mood.score, rng, catalogue);
  log(get, set, [ligneDeTexte(t('sv.portEvent', { die: formatDice(deDesEvenementsDePort(catalogue)), roll, label: event.label, hours })), ligneDeTexte(event.desc)]);
  if (event.relache && !shoreLeave) { log(get, set, [ligneDeTexte(t('sv.relacheRefusee', { label: event.label }))]); return; }
  // MDG 15 l.249
  if (event.taillePortMax !== undefined && port.taille > event.taillePortMax) { log(get, set, [ligneDeTexte(t('sv.portTropGrand', { label: event.label, taille: event.taillePortMax }))]); return; }
  const cle = event.liaisonEquipage;
  if (!cle) { if (event.consequence) jouerFlowEntier(runFlow(get, set, event.consequence, event.label)); return; }
  const { retrait, suite } = scinderLeRetourDesMarins(event.consequence ?? EMPTY_FLOW, cle);
  const { crewLost, crew, recueillisSansSolde } = get().vessel ?? {};
  const avant = { crewLost, crew, recueillisSansSolde };
  cloturer(get, set, runFlow(get, set, retrait, event.label), [{ verbe: 'ramenerLesMarins', cle, suite, avant, label: event.label }]);
}

/** Résout le choix « Relâche à terre » (MDG 15 l.245) posé à l'accostage, AVANT le tirage de
 *  l'événement de port : `allow` accordé → Embrigadement/Fête de Manann peuvent se produire
 *  normalement ; refusé → l'Embrigadement « n'a pas lieu » et la Fête de Manann perd son bonus
 *  d'Humeur (gate porté par `resolvePortArrival`). Enchaîne le tirage puis la transition de scène. */
function trancherLaRelache(get: Get, set: Set, allow: boolean): void {
  const p = garanti(get().pendingShoreLeave, String(allow), 'relâche à terre');
  set({ pendingShoreLeave: null });
  log(get, set, [ligneDeTexte(allow
    ? t('sv.shoreLeaveGranted')
    : t('sv.shoreLeaveDenied'))]);
  // Désertion à la relâche ACCORDÉE (MDG 14 l.192-202) : dé de MONDE par `openWorldTest`, cible = le
  // seuil de la bande de Moral. Il ne décide pas des départs : l'applier `merDesertion` les tire, un
  // d100 par marin (#1508). Son verdict ne dit donc que la comparaison du dé au seuil.
  const vessel = get().vessel;
  const threshold = allow && vessel ? moraleBand(vessel.morale.score, get().catalogue).desertionRoll : 0;
  if (threshold) {
    const resolue = openWorldTest(get, set, {
      actionLabel: t('sv.desertion'),
      cible: threshold,
      verdict: { reussite: t('seuil.sousLeSeuil'), echec: t('seuil.auDessus') },
    }, 'merDesertion');
    if (resolue) { finalizePortArrivalTo(get, set, p.to, true); return; } // résolue sur place (I) : l'applier a joué la désertion → accoster maintenant
    // Fenêtre ouverte (M/V), ou pilote arrêté sur un choix : la clôture du slot finalise l'accostage
    // (`dispatchCascadeDone` → `finalizePortArrival`). Interrompu par la défaite : aucun slot, rien à enchaîner.
    const casc = get().pendingCascade;
    if (casc) set({ pendingCascade: { ...casc, portArrival: { toPlaceId: p.to.id, allow: true } } });
    return;
  }
  finalizePortArrivalTo(get, set, p.to, allow);
}

/** Finalise un ACCOSTAGE (MDG 15 l.245) : événement de port (`resolvePortArrival`, qui peut ouvrir SA
 *  propre cascade) puis arrivée au lieu (`arriverAuLieu`). SOURCE UNIQUE des deux gestes enchaînés,
 *  partagée par `trancherLaRelache` (inline) et la clôture de cascade surfacée (`dispatchCascadeDone`). */
export function finalizePortArrivalTo(get: Get, set: Set, to: MapPlace, allow: boolean): void {
  const accostage = accosterLeNavire(get, set, to.id);
  if (accostage.length) log(get, set, accostage);
  const avant = get().pendingCascade;
  resolvePortArrival(get, set, portDuLieu(to, conditionCtxDe(get())), battleRng(), allow);
  const ouverte = get().pendingCascade;
  // L'événement a SUSPENDU sur sa propre cascade (Test, choix) : l'arrivée au lieu attend sa clôture.
  if (ouverte && ouverte !== avant) { set({ pendingCascade: { ...ouverte, portArrival: { toPlaceId: to.id, allow, evenementJoue: true } } }); return; }
  arriverAuLieu(get, set, to);
}

/** À l'ACCOSTAGE au lieu `placeId` : le navire y est à quai (`escale`), les recueillis sans solde rejoignent
 *  l'équipage pour une paie normale, la perte au déchargement est levée. MDG 15 l.129, l.213-218, l.250 */
function accosterLeNavire(get: Get, set: Set, placeId: IdDeLieu): EntreeDuJournal[] {
  const vessel = get().vessel;
  if (!vessel) return [];
  const recueillis = vessel.recueillisSansSolde ?? [];
  const crew = recueillis.reduce((roster, h) => ajouterAuRoster(roster, h.roleId, h.count), vessel.crew ?? []);
  const { recueillisSansSolde: _r, perteAuDechargement: _p, commissions = [], ...reste } = vessel;
  const livrees = commissions.filter((c) => c.placeId === placeId);
  const enCours = commissions.filter((c) => c.placeId !== placeId);
  set({ vessel: { ...reste, escale: placeId, ...(recueillis.length ? { crew } : {}), ...(enCours.length ? { commissions: enCours } : {}) } });
  const n = recueillis.reduce((s, h) => s + h.count, 0);
  const port = nomDuLieu(get().worldMap, placeId);
  for (const c of livrees) mouvementDeLaBourseDuGroupe(get, set, c.brass);
  return [
    ...(n ? [ligneDeTexte(t('eff.recueillisEngages', { n }))] : []),
    ...livrees.map((c) => ligneDeTexte(t('eff.commissionLivree', { label: c.label, port, montant: formatMoney(fromBrass(c.brass)) }))),
  ];
}


/** Clôture d'une cascade `portArrival` (désertion à la relâche surfacée, #387) : résout le lieu par id
 *  puis finalise l'accostage. Appelée par `dispatchCascadeDone` — `pendingCascade` est DÉJÀ null. */
export function finalizePortArrival(get: Get, set: Set, arrival: NonNullable<PendingCascade['portArrival']>): void {
  const to = placeById(get().worldMap as WorldMap, arrival.toPlaceId);
  if (!to) return;
  if (arrival.evenementJoue) arriverAuLieu(get, set, to);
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
      if (vessel && estBateauFluvial(vessel, get().catalogue)) reparerEnCaleSeche(get, set, 'constructeur');
      else portRepairVessel(get, set).forEach((l) => get().ecrireAuJournal(l));
    },
    reparerParLeGroupe: () => reparerParLeGroupe(get, set),
    carenerLeNavire: () => portCareenVessel(get, set).forEach((l) => get().ecrireAuJournal(l)),
    installerLAmelioration: (traitId, units) => installerLAmelioration(get, set, traitId, units).forEach((l) => get().ecrireAuJournal(l)),
  } satisfies FabriqueDuNoyau;
}

/** Les genres d'étape que ce module déclare (table `appliers`). */
export const GENRES_D_ETAPE = [
  SEA_BOARD_EVENT_KIND, 'mer-forcer-le-rythme', 'mer-scorbut', 'mer-mal-de-mer',
  TEST_DE_REPARATION_FLUVIALE, DEGATS_DE_REPARATION_FLUVIALE, DUREE_DE_REPARATION_FLUVIALE,
  'mer-tonneau-expose', 'mer-tonneau-contamine', 'mer-epuisement', 'equipage-progression', 'mer-survitesse',
  'mer-salissures', 'mer-reparation-du-groupe', 'mer-reparation-du-groupe-blessures', 'mer-reparation-du-groupe-duree', 'mer-reparation-temporaire', 'reparation-temporaire-degats', 'equipage-affaler', 'testDEquipage', 'equipage-orientation', 'equipage-phare', 'equipage-embuscade',
  'merProgressionChoix', 'merProgressionNavigation', 'equipage-poursuite', 'equipage-tourbillon', 'equipage-extermination',
  'mer-degagement', 'mer-degagement-debris', 'equipage-voyage-rapide', 'equipage-entretien', 'merPiratesSommation',
  'merPiratesTribut', 'merDesertion',
] as const;
/** Les règles de succès que ce module déclare (table `reglesDeSucces`). */
export const REGLES_DE_SUCCES = [CREW_TEST_SUCCESS_RULE] as const;
/** Les interruptions de péril que ce module déclare (table `interruptionsDePeril`). */
export const INTERRUPTIONS_DE_PERIL = [SEA_PERIL_INTERRUPT] as const;

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  clotures: {
    reprendreLeTempsEnMer: (get, set, { borneDuPas, minutes, apresLesRounds }) => reprendreLeTempsEnMerApresEffet(get, set, borneDuPas, minutes, apresLesRounds),
    ramenerLesMarins: (get, set, { cle, suite, avant, label }) =>
      jouerFlowEntier(runFlow(get, set, lierLesRetoursDesMarins(suite, cle, avant, get().vessel, get().catalogue), label)),
  },
  appliers: {
    [SEA_BOARD_EVENT_KIND]: (get, set, step, _hero, { steps }) => {
      // La rangée tirée, ou à défaut l'événement nommé d'avance (étape d'affichage, `buildSeaBoardEventStep`).
      const tiree = step.table?.result;
      const id = tiree?.id ?? get().travelPlan?.sea?.forcedEventId;
      if (!id) return {};
      const event = seaBoardEventById(id, get().catalogue);
      // Avant la conséquence, qui peut ouvrir une autre séquence. Une péripétie de route peut avoir
      // remplacé le navire du jour par un navire neuf, dont le décompte commencera le jour suivant.
      const vessel = get().vessel;
      if (vessel?.daysToEvent !== undefined) set({ vessel: { ...vessel, daysToEvent: rollDaysToNextEvent(battleRng()) } });
      if (!tiree) patchSea(get, set, { forcedEventId: undefined });
      if (!event) return {};
      // UNE ligne par événement, et c'est la CONSÉQUENCE de l'étape (titre + texte VERBATIM de
      // `sea-events.json`, AGENTS.md règle 5) : `commitStep` la journalise ET la garde en `outcome`, donc
      // la rangée reste lisible dans la pile après validation (« on ne perd pas les conséquences »).
      // Même patron que la Météo d'Étape (`travelFlow`, applier `etape-meteo`), qui rend
      // sa ligne en conséquence au lieu de l'écrire à côté. La ligne de la TABLE, elle, reste l'issue de la
      // RANGÉE (`table.result.lines`) et ne se re-verse pas au journal : une seule voix par étape.
      const etapesPrepareesDavance = get().travelPlan?.sea
        && !steps.some((etape) => etape.meta?.construireLaProgression === true);
      if (etapesPrepareesDavance) patchSea(get, set, { sailsDown: false, milesToday: 0, effMToday: undefined, modeToday: undefined });
      const ligne = ligneDeTexte(resolveBoardEvent(get, set, event, tiree));
      if (etapesPrepareesDavance) pushStep(set, phaseDeProgressionDuJour(), 'travelDay');
      return { applique: [ligne], ...(etapesPrepareesDavance ? { stopSequence: true as const } : {}) };
    },
    /** Forcer le rythme (MDG 13 l.95-107) : pose `paceToday`, le +M du jour se lit ensuite par
     *  `effectiveSeaM`. Étape du TRONC de la cascade du jour (`buildForcePaceStep`, avant Progression) —
     *  `tell()` (pas `{journal}`) : la ligne rejoint le RECAP du jour (`sea.lines` → `TravelRecapDay.lines`). */
    'mer-forcer-le-rythme': (get, set, step) => {
      if (!step.result) return;
      const won = step.result.success;
      const forcePace = Number(step.meta?.forcePace ?? 0);
      patchSea(get, set, { paceToday: won ? 'reussite' : 'echec' });
      noteManieurs(get, set, step);
      // Le jet est DÉJÀ affiché par la rangée de l'étape — pas de re-print (#295 Lot 5).
      const j = [ligneDeTexte(t('sv.stepIssue', { label: String(step.label), issue: won ? t('sv.paceWon', { m: forcePace }) : t('sv.paceLost') }))];
      noteSeaLine(get, set, j);
      return { applique: j };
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
        // Le jet est DÉJÀ affiché par la rangée de l'étape — pas de re-print (#295 Lot 5).
        lignes.push(...applyContraction(porteur, 'scorbut', row.result.success, battleRng(), undefined, catalogue));
        aLui.ecrire();
      }
      return { applique: lignes };
    },
    /** Mal de mer (MDG 14 l.217-220) : échec → contracté. `applyContraction` dédoublonne si
     *  DEUX étapes ratées le même jour pour le même héros (premier voyage ET mauvais temps cumulés,
     *  `buildSeasicknessSteps`). */
    'mer-mal-de-mer': (get, set, step) => {
      const lignes: EntreeDuJournal[] = [];
      const { catalogue } = get();
      // BANDE : le verdict se lit RANGÉE PAR RANGÉE, dans l'ordre de la partie — le dé de contraction
      // d'un porteur qui échoue tombe au rang de SA rangée.
      for (const row of step.participants ?? []) {
        const hero = porteurParId(get(), row.id);
        if (!hero || !row.result || row.result.success) continue;
        lignes.push(...applyContraction(hero, 'mal-de-mer', false, battleRng(), undefined, catalogue));
      }
      touchParty(get, set);
      return { applique: lignes };
    },
    /** Tonneau d'eau — EXPOSITION (MDG 14 l.209) : BANDE, verdict lu rangée par rangée sur le porteur à bord
     *  (`contracterABord`) ; l'échec contracte la maladie qui a contaminé le tonneau. */
    'mer-tonneau-expose': (get, set, step) => {
      const diseaseId = String(step.meta?.diseaseId ?? '');
      return { applique: (step.participants ?? []).flatMap((row) => contracterABord(get, set, row, diseaseId, battleRng())) };
    },
    /** Tonneau d'eau — CONTAMINATION (MDG 14 l.209) : BANDE ; la première rangée en échec contamine le tonneau de SA
     *  maladie (`meta.diseaseId` de la rangée), effet lu dès DEMAIN par `buildBarrelSteps`. */
    'mer-tonneau-contamine': (get, set, step) => {
      const echec = (step.participants ?? []).find((row) => row.result && !row.result.success);
      if (!echec || get().travelPlan?.sea?.waterContaminated) return { applique: [] };
      const diseaseId = String(echec.meta?.diseaseId ?? '');
      const disease = refLabelDuCatalogue('maladies', { id: diseaseId }, undefined, get().catalogue);
      patchSea(get, set, { waterContaminated: { diseaseId } });
      return { applique: [ligneDeTexte(t('sv.waterContaminated', { disease }), { ton: 'echec' })] };
    },
    /** Épuisement (MDG 13 l.111) : BANDE, verdict lu rangée par rangée (patron Scorbut ci-dessus). */
    'mer-epuisement': (get, set, step) => {
      const lignes: EntreeDuJournal[] = [];
      for (const row of step.participants ?? []) {
        const hero = porteurParId(get(), row.id);
        // Le jet est DÉJÀ affiché par la rangée de l'étape — pas de re-print (#295 Lot 5).
        // Succès sans effet (rien à ajouter) → aucune conséquence.
        if (!hero || !row.result || row.result.success) continue;
        addCondition(hero, 'extenue', undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, get().catalogue);
        lignes.push(ligneDeTexte(t('sv.exhaustionGot', { name: nomDe(hero), diff: libelleDeDifficulte(garanti(row.difficulty, row.id, 'Difficulté de la rangée d’Épuisement'), coeurDeLaPartie(get().catalogue)) }), { ton: 'echec' }));
      }
      set({ party: [...get().party] });
      return { applique: lignes };
    },
    /** Progression du jour (MDG 14 l.61-65 ; ±10 %/DR ch.15 l.78) + PANNE DE VAPEUR (MDG 12 l.313) sur un
     *  navire à Propulsion à vapeur (Test de Métier lu sur les jets INDIVIDUELS des contributeurs). INSÈRE
     *  le reste de la journée (crise/embuscade/phare/orientation/extermination/entretien) une fois
     *  `sea.milesToday` connu (`buildPostProgressionSteps`, #275 Ronde 2 cran 3 Décision 2). */
    'equipage-progression': (get, set, step) => {
      if (!step.result) return;
      const total = step.result.sl;
      const j = applySeaProgress(get, set, total);
      const plan = get().travelPlan;
      const hull = plan?.vehicle;
      const rng = battleRng();
      if (hull && seaRig(hull, undefined, get().catalogue).mode === 'vapeur') {
        const triggered = (step.participants ?? []).some((x) => estJete(x.result)
          && steamBreakdownTriggered({ success: evaluateTest(x.result.roll, cibleBrute(x.result)).success, sl: x.result.sl, isDouble: isDoubleRoll(x.result.roll) }));
        if (triggered) {
          // Tirage POST-POSE de la table de panne : l'étape `equipage-progression` est déjà posée, ce dé en est la
          // conséquence — au dé de sa table, même position RNG qu'inline (MDG 12 l.313).
          const b = rollSteamBreakdown(rng, get().catalogue);
          j.push(ligneDeTexte(t('sv.steamBreakdown', { label: b.label })), ligneDeTexte(b.desc));
          applySteamBreakdown(get, set, b, rng); // « Fuite de vapeur » → `pendingSteamSave` (sauvegarde d'Initiative) suspend AVANT le reste du jour
        }
      }
      noteSeaLine(get, set, j);
      if (get().pendingSteamSave) return { applique: j }; // le reste de la journée reprendra APRÈS la sauvegarde (`resolveSteamSave` → `continueSeaDayFromPostProgression`)
      const insert = buildPostProgressionSteps(get);
      return { applique: j, insert: insert.length ? insert : undefined };
    },
    /** « Ça va lâcher, capitaine ! » (MDG 13 l.121-142, #443) : Dégâts de coque (`overspeedDamage`)
     *  routés par `damageVesselHull`. */
    'mer-survitesse': (get, set, step) => {
      if (!step.result) return;
      if (step.result.success) {
        const j = [ligneDeTexte(t('sv.holdsPace', { label: String(step.label) }))];
        noteSeaLine(get, set, j);
        return { applique: j };
      }
      const dmg = overspeedDamage(Number(step.meta?.overspeedDamage ?? 0), step.result.sl);
      const hull = get().travelPlan?.vehicle;
      const j = hull ? damageVesselHull(get, set, hull, dmg) : [];
      // MDG 13 l.142
      const line = [ligneDeTexte(t('sv.hullTakes', { label: String(step.label), n: dmg })), ...j];
      noteSeaLine(get, set, line);
      return { applique: line };
    },
    /** MDG 13 l.148 */
    'mer-salissures': (get, set, step) => {
      const vessel = get().vessel;
      if (!step.result || !vessel) return;
      const before = vessel.fouling?.level ?? 0;
      const r = weeklyFoulingLevel(before, step.result.success, get().catalogue);
      const lastTestDay = garanti(step.meta?.foulingDay, step.id, 'jour du Test de Salissures');
      set({ vessel: { ...vessel, fouling: { level: r.level, lastTestDay } } });
      const line = ligneDeTexte(step.result.success ? t('sv.foulingHolds')
        : r.gained ? t('sv.fouling', { level: r.level, desc: foulingEffects(r.level, get().catalogue).desc })
        : t('sv.foulingMax', { level: r.level }));
      noteSeaLine(get, set, [line]);
      return { applique: [line] };
    },
    /** Réparation par le groupe au chantier, navire à quai (`refusDeGesteAQuai`) : l'issue du Test ouvre ses dés, celui des
     *  Blessures si les pièces du groupe en paient (`plafondDeLaReparationDuGroupe`) ; une réussite sur une coque sans
     *  Blessure perdue lève le seul marqueur de réparation temporaire. MDG 13 l.641-643 */
    'mer-reparation-du-groupe': (get, set, step) => {
      if (!step.result) return;
      const horsQuai = refusDeGesteAQuai(get());
      if (horsQuai) return { applique: [ligneDeTexte(horsQuai)] };
      const vessel = garanti(get().vessel, 'navire', 'navire réparé au chantier');
      const cat = get().catalogue;
      const reparation = reparationMaritime(cat);
      const blessures = step.result.success && plafondDeLaReparationDuGroupe(vessel, get().party, cat) > 0;
      if (step.result.success && blessuresDeCoqueARestaurer(vessel, cat).missing <= 0) set({ vessel: { ...vessel, reparationTemporaire: undefined } });
      const line = t(step.result.success ? 'sv.reparationDuGroupeTient' : 'sv.reparationDuGroupeRatee');
      return { applique: [ligneDeTexte(line)], insert: desDeReparation(
        step, { kind: 'mer-reparation-du-groupe-duree', tirage: reparation.testHours },
        blessures ? { kind: 'mer-reparation-du-groupe-blessures', tirage: reparation.woundsPerTest, label: t('sv.reparationDuGroupeBlessures') } : undefined,
      ) };
    },
    'mer-reparation-du-groupe-blessures': (get, set, step) => {
      if (!step.de?.result) return;
      const horsQuai = refusDeGesteAQuai(get());
      return { applique: [ligneDeTexte(horsQuai ?? reparerLaCoqueParLeGroupe(get, set, step.de.result.total))] };
    },
    /** Durée d'un Test de réparation au chantier : MDG 13 l.643 pour un Test réussi ; un Test raté, valeur maison
     *  (`sea-navigation.json`, `reparation.maison`). */
    'mer-reparation-du-groupe-duree': (get, _set, step) => {
      if (!step.de?.result) return;
      const horsQuai = refusDeGesteAQuai(get());
      if (horsQuai) return { applique: [ligneDeTexte(horsQuai)] };
      const heures = step.de.result.total;
      get().avancerLeTemps(heures * 60);
      return { applique: [ligneDeTexte(t('sv.dureeHeures', { n: heures }))] };
    },
    [TEST_DE_REPARATION_FLUVIALE]: (get, _set, step) => {
      if (!step.result) return;
      const s = get();
      if (!chantierDeLaReparation(s, step, s.catalogue)) return { applique: [ligneDeTexte(t('fleuve.reparationInterrompue'))] };
      if (!step.result.success) return { applique: [ligneDeTexte(t('sv.reparationDuGroupeRatee'))] };
      const { permanentRepairWounds, permanentRepairHours } = navigationFluviale(s.catalogue);
      return { insert: desDeReparation(
        step, { kind: DUREE_DE_REPARATION_FLUVIALE, tirage: permanentRepairHours },
        { kind: DEGATS_DE_REPARATION_FLUVIALE, tirage: permanentRepairWounds, label: t('fleuve.reparationDegats') },
      ) };
    },
    [DEGATS_DE_REPARATION_FLUVIALE]: () => {},
    [DUREE_DE_REPARATION_FLUVIALE]: acheverLaReparationFluviale,
    'mer-reparation-temporaire': (get, set, step) => appliquerLaReparationTemporaire(get, set, step, reparationMaritime(get().catalogue).temporaire.failDamage),
    /** Dégâts de la réparation temporaire qui cède, à la coque qui a joué le Test, planchés à 0. MDG 13 l.651 ; MSRC 7 l.117 */
    'reparation-temporaire-degats': (get, set, step) => {
      if (!step.de?.result) return;
      const hull = coqueParId(get(), String(step.meta?.hullId));
      if (!hull) return { applique: [ligneDeTexte(t('cascade.cibleDisparue', { label: t('sv.reparationTemporaireDegats') }))] };
      const n = Math.max(0, step.de.result.total);
      const line = [ligneDeTexte(t('sv.reparationTemporaireCoque', { n })), ...(n > 0 ? damageVesselHull(get, set, hull, n) : [])];
      set(touchActors(get()));
      noteSeaLine(get, set, line);
      return { applique: line };
    },
    'equipage-affaler': (get, set, step) => ({ applique: affalerConsequence(get, set, step) }),
    /** Test d'équipage d'un nœud `test` de Flow (`navireOps.ouvrirLeTestDEquipage`) : cascade AUTONOME
     *  (`purpose:'test'`), dont la branche du verdict se joue ici, sous le libellé et le DR du Flow qui l'a
     *  ouverte ; la suite du Flow est celle confiée à l'étape. MDG 14 l.13 */
    testDEquipage: (get, set, step) => {
      if (!step.result) return;
      moralDuTestDEquipage(get, set, step);
      const branche = (step.result.success ? step.meta?.onSuccess : step.meta?.onFail) ?? EMPTY_FLOW;
      jouerFlowEntier(runFlow(get, set, branche, step.meta?.flowLabel, step.meta?.flowSl));
      return { applique: [] };
    },
    /** Orientation quotidienne (« un Test par jour de voyage », ch.13 l.311) → Repères / Changement de cap. */
    'equipage-orientation': (get, set, step) => {
      if (!step.result) return;
      const sea = get().travelPlan?.sea;
      if (!sea) return;
      const rng = battleRng();
      const total = step.result.sl;
      const dr = total + (sea.lighthouseDR ?? 0);
      const cat = get().catalogue;
      const out = orientationOutcome(dr, !!sea.minorDrift, cat);
      const signal = signalDuPortDArrivee(get);
      const j = [ligneDeTexte(`Orientation (DR ${avecSigne(dr)}${sea.lighthouseDR && signal ? `, ${libelleDeValeur(signalDuPortSchema, signal)} +${sea.lighthouseDR}` : ''}) : ${out.desc}`)];
      if (out.outcome === 'derive-mineure') patchSea(get, set, { minorDrift: true });
      if (out.rollCourseChange) {
        const cc = rollCourseChange(rng, out.courseChangeBonus, cat);
        j.push(ligneDeTexte(t('sv.courseChange', { die: formatDice(deDuChangementDeCap(cat)), roll: cc.roll, side: t(cc.side === 'tribord' ? 'sv.sideTribord' : 'sv.sideBabord'), desc: cc.desc })));
        const plan2 = get().travelPlan!;
        const remaining = plan2.km - plan2.kmDone;
        if (cc.outcome === 'retard') set({ travelPlan: { ...plan2, km: plan2.km + remaining * (cc.delayPct / 100) } });
        if (cc.outcome === 'demi-tour') set({ travelPlan: { ...plan2, kmDone: Math.max(0, plan2.kmDone - (plan2.sea?.milesToday ?? 0)) } });
        if (cc.outcome === 'quart-de-tour') {
          const turn: Record<WindDirection, WindDirection> = { nord: cc.side === 'tribord' ? 'est' : 'ouest', sud: cc.side === 'tribord' ? 'ouest' : 'est', est: cc.side === 'tribord' ? 'sud' : 'nord', ouest: cc.side === 'tribord' ? 'nord' : 'sud' };
          patchSea(get, set, { heading: turn[sea.heading] });
        }
      }
      noteSeaLine(get, set, j);
      return { applique: j };
    },
    /** Signal du port d'arrivée (ch.13 l.337, l.351) : réussite → bonus d'Orientation. */
    'equipage-phare': (get, set, step) => {
      if (!step.result) return;
      const success = step.result.success;
      const clocher = signalDuPortDArrivee(get) === 'clocher';
      const { party, catalogue } = get();
      const best = partyAssisted(party, { skill: { id: 'orientation' } }, undefined, undefined, catalogue);
      const dr = success && best ? lighthouseOrientationDR(best.actor, clocher, catalogue) : 0;
      patchSea(get, set, { lighthouseDR: dr });
      // MDG 13 l.335, l.351
      const j = [ligneDeTexte(success
        ? t(clocher ? 'sv.clocherHeard' : 'sv.lighthouseSeen', { dr })
        : t(clocher ? 'sv.clocherMissed' : 'sv.lighthouseMissed'))];
      noteSeaLine(get, set, j);
      return { applique: j };
    },
    /** Embuscade authorée à ancrage déterministe (#212) : réussite = préparés (pas de Surprise) ; une étape
     *  sans issue (aucune vigie, `etapeDEquipageOuDuMonde`) se lit comme un échec. */
    'equipage-embuscade': (get, set, step) => {
      const plan = get().travelPlan;
      const route = (get().worldMap as WorldMap | undefined)?.routes.find((r) => r.id === plan?.routeId);
      const success = step.result?.success ?? false;
      const j = [ligneDeTexte(success
        ? t('sv.lookoutOk')
        : t('sv.lookoutKo'))];
      noteSeaLine(get, set, j);
      openAuthoredSeaAmbush(get, set, route, success);
      return { applique: j };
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
      const j = applySeaProgress(get, set, step.result.sl);
      noteSeaLine(get, set, j);
      const insert = buildPostProgressionSteps(get);
      return { applique: j, insert: insert.length ? insert : undefined };
    },
    /** Manche de Poursuite (ch.13 l.354-370) — issue partagée avec la poursuite terrestre (`engine/pursuit`). */
    'equipage-poursuite': (get, set, step) => ({ applique: resolveSeaCrisisRound(get, set, totalDeCrise(step)) }),
    /** Manche d'Évasion du Tourbillon (ch.13 l.514-528) : chaque manche coûte des Dégâts de collision. */
    'equipage-tourbillon': (get, set, step) => ({ applique: resolveSeaCrisisRound(get, set, totalDeCrise(step)) }),
    /** Extermination des nuisibles : MDG 14 l.98-104 ; MDG 15 l.161, l.176 */
    'equipage-extermination': (get, set, step) => {
      if (!step.result) return;
      const vessel = get().vessel;
      const inf = vessel?.infestation;
      if (!vessel || !inf) return;
      const rng = battleRng();
      const { total, done, echoue, sl } = extendedTestStep(inf.progres, step.result, inf.drCible, getTestPolicy(get().catalogue).coeur);
      const progres = echoue ? 0 : total; // CRB 076 l.113
      const heures = rollDice(1, 10, rng);
      const { infestation: _exterminee, ...sansInfestation } = vessel;
      set({ vessel: done ? sansInfestation : { ...vessel, infestation: { ...inf, progres, ...(sl < 0 ? { assaillie: true as const } : {}) } } });
      const j = [
        ligneDeTexte(t(done ? 'sv.verminCleared' : echoue ? 'sv.verminFailed' : 'sv.verminProgress', { label: inf.label, progress: progres, need: inf.drCible })),
        ligneDeTexte(t('sv.dureeHeures', { n: heures })),
      ];
      noteSeaLine(get, set, j);
      return { applique: j };
    },
    /** Renflouage d'un ÉCHOUAGE (MDG 13 l.471-473, #444) : Test de Force UNIQUE (pas étendu — RAW muet
     *  sur une répétition formelle) ; échec → le navire reste échoué, retenté le lendemain (même construction). */
    'mer-degagement': (get, set, step) => {
      if (!step.result) return;
      const sea = get().travelPlan?.sea;
      if (!sea?.stranded) return;
      const label = sea.stranded.label;
      // MDG 13 l.473
      const j = step.result.success
        ? [ligneDeTexte(t('sv.freedFromStrand', { hazard: label }))]
        : [ligneDeTexte(t('sv.stillStranded', { hazard: label }))];
      if (step.result.success) patchSea(get, set, { stranded: undefined });
      noteSeaLine(get, set, j);
      return { applique: j };
    },
    /** Dégagement des Débris marins (MDG 13 l.491, #444) : Test ÉTENDU de Force (`hazard.freeTest`, total
     *  DR posé à la collision) — même cumul mutualisé que l'Extermination (`extendedTestStep`) ci-dessus. */
    'mer-degagement-debris': (get, set, step) => {
      if (!step.result) return;
      const sea = get().travelPlan?.sea;
      if (!sea?.entangled) return;
      const ent = sea.entangled;
      const { total: progress, done, echoue } = extendedTestStep(ent.progress, step.result, ent.need, getTestPolicy(get().catalogue).coeur);
      let j: EntreeDuJournal[];
      if (done) {
        patchSea(get, set, { entangled: undefined });
        j = [ligneDeTexte(t('sv.disentangled', { label: ent.label, progress, need: ent.need }))];
      } else if (echoue) { // CRB 076 l.113
        patchSea(get, set, { entangled: { ...ent, progress: 0 } });
        j = [{ sorte: 'etenduEchoue', etendu: 'degagement', objet: dataLabel(ent.label) }];
      } else {
        patchSea(get, set, { entangled: { ...ent, progress } });
        j = [ligneDeTexte(t('sv.disentangleProgress', { label: ent.label, progress, need: ent.need }))];
      }
      noteSeaLine(get, set, j);
      return { applique: j };
    },
    /** Voyage rapide (MDG 15 l.28) : le DR alimente le palier — calculé/persisté PUIS appliqué (embuscade
     *  ancrée éventuelle d'abord, jamais raconté avant — `finalizeFastVoyage` est RÉ-ENTRANT). */
    'equipage-voyage-rapide': (get, set, step) => {
      if (!step.result) return;
      moralDuTestDEquipage(get, set, step);
      computeFastPalier(get, set, step.result.sl);
      finalizeFastVoyage(get, set);
    },
    /** Entretien du soir (remplace le Métier à −2 DR, MDG 14 l.116-124 ; réparation TEMPORAIRE ch.13 l.647). */
    'equipage-entretien': (get, set, step) => {
      if (!step.result) return;
      const total = step.result.sl;
      const rng = battleRng();
      const reparation = reparationMaritime(get().catalogue);
      const adj = total + reparation.entretienCrewTestDR;
      let j: EntreeDuJournal[];
      if (adj >= 1) {
        const hull = get().travelPlan!.vehicle!;
        const healed = Math.min(hull.wounds.max - hull.wounds.current, tirer(reparation.temporaire.woundsPerRepair, rng));
        healVesselHull(get, set, hull, healed);
        poserLaReparationTemporaire(get, set); // MDG 13 l.651
        // MDG 14 l.122
        j = [ligneDeTexte(t('sv.juryRepairs', { n: healed, dr: avecSigne(adj) }))];
      } else j = [ligneDeTexte(t('sv.juryRepairsKo', { dr: adj }))];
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
          if (r.removed) set({ vessel: { ...get().vessel!, cargo: r.lots } });
          j.push(ligneDeTexte(t('sv.pillaged', { enc: r.removed, pct })));
        } else j.push(ligneDeTexte(t('sv.pillagedEmpty')));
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
    /** TRIBUT à Stromfels (A5.3 #327) : livrer un marin = perte réelle d'équipage (`applyVesselCrewLoss`) +
     *  déplaisir de Manann (facteur de Moral RAW −2d10, MDG 14 : sacrifier une âme à Stromfels, ennemi de
     *  Manann) ; refuser = abordage immédiat. AUCUNE perte silencieuse (tout dénoué au journal/à l'écran). */
    'merPiratesTribut': (get, set, step) => {
      const j: EntreeDuJournal[] = [];
      if (step.chosen === 'refuser') {
        j.push(ligneDeTexte(t('sv.tributeRefused')));
        startChaseBoarding(get, set);
      } else {
        j.push(...applyVesselCrewLoss(get, set, 1, (postes) => indiceDeMembreDuBord(battleRng(), postes)).lignes);
        j.push(ligneDeTexte(t('sv.sailorGiven')));
        const ship = get().travelPlan?.vehicle;
        if (ship) for (const l of applyShipMoraleDelta(get, set, ship, -rollDice(2, 10, battleRng()))) j.push(l); // déplaisir de Manann (MDG 14)
      }
      return { applique: j };
    },
    /** Désertion (MDG 14 l.192-202) : l'étape `merDesertion` est le dé de MONDE que `trancherLaRelache` ouvre par
     *  `openWorldTest` ; l'applier tire les départs par `resolveShoreLeaveDesertion` (`shipCrew.ts`, RNG `battleRng()`).
     *  L'accostage se finalise chez `trancherLaRelache` quand l'étape se résout sur place, sinon à la clôture du slot :
     *  champ `portArrival` de la cascade, `dispatchCascadeDone` → `finalizePortArrival` (#387). */
    'merDesertion': (get, set, step) => {
      if (!step.result) return;
      const journal = resolveShoreLeaveDesertion(get, set, battleRng());
      return { applique: journal };
    },
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
  reglesDeSucces: {
    [CREW_TEST_SUCCESS_RULE]: crewTestSuccess,
  } satisfies PartDeTable<'reglesDeSucces', typeof REGLES_DE_SUCCES>,
  famillesTirables: [
    tableDesEvenementsDeBord,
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
