/**
 * Flux de VOYAGE (#T2) — résolution jour par jour d'un trajet sur la carte du monde.
 *
 * RAW (section « Voyage » du LDB, fichier source `51 - Magie du Chaos.md`) :
 *  - vitesse = Déplacement en km/h, le plus lent du groupe à pied (LDB 51 l.193) ; diligence M6 / barge M8
 *    (LDB 51 l.180-189, prix par km par passager — débités AVANT le départ) ;
 *  - 6 h de voyage par jour sans Test ; au-delà (marche forcée), Test de Résistance ou Exténué,
 *    +1 si Encombré (LDB 51 l.195) — à pied seulement (les passagers d'un transport ne marchent pas) ;
 *  - fatigue d'Encombrement par journée de voyage (LDB 61 l.46-48, `travelFatigue`) — à pied ;
 *  - péripéties (LDB 51 l.208, table l.210-221) : dé quotidien (`tirageQuotidien` de `peripeties.json`), événement sur `perilDie` (défaut 8, paramétrable, 0 = off)
 *    → tirage sur la table VERBATIM (`data/peripeties.ts`) ; en PLUS, péripéties d'AUTEUR par route
 *    (probabilité par jour + Effects d'éditeur).
 *
 * Chaque nuit en route : HALTE — le repos s'ouvre (campement, ou auberge de relais si la route en a —
 * `MapRoute.inns`) et le voyage se SUSPEND ; la sortie du bilan reprend la route au matin
 * (`continueTravelAfterNight`). Chaque jour clos (km, jets, péripéties) va à `travelPlan.log`, lu en route
 * (`voyageEnVue.journees`) ; le récit (`TravelRecap`) ne couvre que le DERNIER segment.
 *
 * Une péripétie qui déclenche un combat/une transition INTERROMPT le voyage : `travelPlan` mémorise
 * la progression (`kmDone`) et la carte propose « Reprendre le voyage » (`reprendreLeVoyage`).
 */
import type { IdDeLieu } from '../lib/idDeLieu';
import { battleRng } from './battleRng';
import { garanti } from '../lib/garanti';
import { buildAuthorPerilSteps } from './authorPerils';
import { bandesDeContagion } from './contagion';
import { calculerLesTestsDExposition, cleDeMaladieDeVoyage, incubationPendantLeVoyage } from './expositionAMaladie';
import { porteursABord, porteursDesBetes } from './shipCrew';

/** Id du protocole de reprise TERRESTRE (effets DIFFÉRÉS dans `travelPlan.land.interrupt`). */
const LAND_PERIL_INTERRUPT = 'travel-land';
import { ouvrirLeRepos, placesOfKind, sceneLieu, routeLieu } from './restFlow';
import type { Jeu } from './etat';
import type { IdDeClasseDePassage, IdDeCompagnie } from './designations';
import { arriverAuLieu, quitterLeLieu } from './lieuFlow';
import { estLeNavireDeCampagne } from './monde/coqueDeCampagne';
import { betesHorsRencontre } from './monde/combatants';
import { touchActors } from './combatOrParty';
import {
  estBateauFluvial,
  lieuDuGroupe,
  modeDesservi,
  placeById,
  otherEnd,
  refusDAcces,
  type MapPlace,
  type MapRoute,
  type WorldMap,
  decalageMeteoDeLaRoute,
  profilDeVoyageDeLaRoute,
} from './worldMap';
import { billetApresDepart, offreDePassage, type OffreDePassage } from './billetFlow';
import {
  TravelMode, TRAVEL_DEFAULTS, travelModeLabels, travelSpeed, transportCost, classeRetenue, forcedMarchTest, applyTravelFatigue,
  vehicleTravel, travelPlanCalc, type TravelPlanCalc,
} from '../engine/travel';
import {
  type Allure, ALLURE_KMH_PER_M, allureLabel as allureName, mountProfileById, partyMounts, partyFullyMounted, resolveMountedDay,
  type MountInjury,
} from '../engine/mountTravel';
import { possessionLabel, type Possession } from '../engine/possession';
import {
  vehicleCombatant, applyVehicleProblem, forcedPaceCheck, DIFFICULTE_DE_L_ALLURE_FORCEE, DIFFICULTE_DE_LA_BETE, forcedPaceBeastCheck, ligneAllureForcee, RESISTANCE_DE_LA_BETE,
  type ForcedPaceAnimal, type ForcedPaceAnimalOutcome,
} from '../engine/vehicle';
import { bonus } from '../engine/characteristics';
import { rollVehicleProblem, mountIncidentEffects, vehicleProblemDie } from '../engine/travelTables';
import { applyOps } from '../engine/ops';
import { ouvrirChute, jouerFlowEntier, applyEffectsLoot } from './combatEffects';
import { applyHealWounds } from '../engine/healing';
import { declareDisease } from '../engine/disease';
import { stakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import { memoParIdentite } from '../lib/memoParIdentite';
import { coeurDeLaPartie, collectionDuCatalogue, entreeDe, regle, type Catalogue, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import { rollTest, seuilsDesPaliers, testDetail, type TestResult } from '../engine/tests';
import { partyAssisted, supportSplit, type SupportDetail, type TestDesigne } from '../engine/skills';
import { addCondition, removeCondition, stacks } from '../engine/conditions';
import { entreeDeFait, type Applique } from '../engine/faits';
import { formatMoney, type Money } from '../engine/money';
import { condCtx, payFromGroup, refusDuMontant } from './bourseFlow';
import { refusEnCombat, refuseSi } from './verrousDeFiche';
import { rollDice } from '../engine/dice';
import { deDeLaTableTiree, facesDuDe, tableOuverte, type BandeOuverte, type PorteurDeDe } from '../engine/tables';
import { isTravelDaylight, dawnMinute, minutesUntilNext, dayIndex, MINUTES_PER_DAY } from '../engine/clock';
import { currentSeason, weatherDie, weatherFromRoll, weatherCondition, weatherRef, type Season, type Weather } from '../engine/travelStages';
import { stageAssignmentFromRoles, type StagePosting } from '../engine/activities';
import {
  buildExposureSteps, buildStageSteps, buildWeatherResistanceSteps, dispenseParLePleinAir, etapesDuTrajet, groupeAuxAguets,
  suffixeDEtape, type StageContext,
} from './travelPostes';
import { rangerLesEvenements } from './evenementDuJour';
import { jouerLaJournee, type TableStepDef, type TableStepRow } from './cascade';
import { rollSansPilote, monoStep, displayStep, surfaceOf, tableStep, pousseSi } from './rollSeam';
import { t } from '../i18n';
import { effectifDeLaCompagnie, membresDebout, positionDuGroupe } from './compagnies';
import { WORLD_STEP_OWNER, type CascadeStep, type PendingCascade } from './pendings';
import { type RecapLine, recapDe } from './recapLine';
import { phaseOfKind } from './recapLine';
import {
  buildSeaPlan,
  refusDuDepartEnMer,
  runSeaDay,
  startFastVoyage,
  syncHullWoundsFromVessel,
  synchroniserAvariesDuNavire,
  coqueDuNavireDeCampagne,
} from './seaVoyageFlow';
import { aAugmente, buildRiverPlan, coqueDeDescente, competencesDuPilote, runRiverDays, vitesseDeDescente } from './riverVoyageFlow';
import type { BuiltCascadeStep } from './stepBrand';
import type { Combatant, Difficulty } from '../engine/types';

import type { Get, Set } from './flowTypes';
import { refLabel } from '../data/schemas/catalogue/libelles';
import { DEFAULT_VOYAGE_ORDERS, traverseeCommandee } from './voyageCadence';
import type { CatalogueDeLaPartie, FabriqueDuNoyau } from './machinerieDuNoyau';
import { catalogueDu } from '../engine/catalogueDu';
import type { SortiesDeFenetre } from './sortieDeFenetre';
import type { ValidationsDeFenetre } from './validationDeFenetre';
import type { FragmentDeTables, PartDeTable } from './tablesPosees';
import { nomDe } from '../engine/nom';
import {
  entreeDeDonnee,
  ligneDeTexte,
  type EntreeDuJournal,
  campDuJet,
} from '../engine/journal';

/** Une journée du récapitulatif de voyage (audit M4) : progression + ce qui s'y est passé. */
export interface TravelRecapDay {
  kmFrom: number;
  kmTo: number;
  hours: number;
  /** Fatigue, péripéties narratives, entretien… Ligne STRUCTURÉE (#349). */
  lines: RecapLine[];
  /** Les JETS du jour (marche forcée, Survie, Perception…) en lignes de jet structurées, comme le bilan de nuit. */
  entries?: import('./restFlow').NightEntry[];
  /** Événements RACONTÉS du jour clos (#371, #4005), rangés depuis `TravelPlan.evenements` à la sortie du jour
   *  (`rangerLesEvenements`) : un événement porte un récit, distinct des `lines` de routine. */
  events?: import('./recapLine').RecapEvent[];
  /** MER (route COMMANDÉE) : l'instantané du jour clos. */
  sea?: import('./seaVoyageFlow').SeaRecapChrome;
  /** FLEUVE : l'instantané du jour clos. */
  river?: import('./riverVoyageFlow').RiverRecapChrome;
  /** MÉTÉO d'Étape (EDOC 8 l.50) = CONTEXTE DU JOUR (arbitrage user 2026-07-11 : « elle doit juste
   *  s'afficher dans un écart lié à la journée », plus de pas de cascade). `id` = la météo de l'Étape en cours, publiée
   *  (`journeeEnVue`) ; `roll` = d100 INTERNE, jamais publié (« y'a que le MJ qui voit le jet de météo »). */
  weather?: { id: import('../engine/travelStages').Weather; roll: number };
  /** « Plein air » réussi à l'Étape en cours ce jour (EDOC 08 l.141). */
  pleinAir?: true;
}

/** Suite DIFFÉRÉE derrière le récit du voyage (embuscade d'auteur ou « Attaqués ! » de la table
 *  d10) : elle se joue à l'acquittement de la fenêtre `recitDeVoyage` (`sortiesDuVoyage`). */
export type TravelThen =
  | { kind: 'effects'; effects: import('../data/schemas/defs-scenes/effets').Effect[] }
  | { kind: 'ambush'; scene: string; entry?: string; encounter: string; noSurprise: boolean | 'groupe' };

/** Récapitulatif d'un segment de voyage (audit M4), que la fenêtre `recitDeVoyage` tient à l'arrivée, à
 *  l'interruption (péripétie) et à l'arrêt (surcharge). */
export interface TravelRecap {
  /** Les lieux de départ et d'arrivée et la route du trajet, par leur id. */
  depart: IdDeLieu;
  arrivee: IdDeLieu;
  route: string;
  mode: TravelMode;
  status: 'arrived' | 'interrupted' | 'stalled';
  km: number;
  kmDone: number;
  days: TravelRecapDay[];
  /** Embuscade en attente : déclenchée par la sortie du récit (`recitDeVoyage`, qui passe AVANT le combat). */
  then?: TravelThen;
  /** Durée RÉELLE du voyage en minutes de jeu (arrivée seulement) : heure d'arrivée moins
   *  `TravelPlan.departAt` — nuits et attente de l'aube comprises. Capturée AVANT que `travelPlan` ne
   *  soit remis à `null`. */
  dureeMin?: number;
}

/** Voyage en cours / interrompu (persiste pour « Reprendre le voyage »). La classe du transport payant
 *  (`interieur`/`exterieur`, `cabine`/`pont`) n'entre QUE dans le prix du passage, débité à l'ouverture
 *  par `transportCost` : le plan n'en porte pas trace, aucune reprise ne la relit. */
export interface TravelPlan {
  routeId: string;
  fromPlaceId: IdDeLieu;
  toPlaceId: IdDeLieu;
  mode: TravelMode;
  /** Heure de jeu (`gameTime`) au DÉPART d'un voyage TERRESTRE — la durée de son récapitulatif en part. */
  departAt?: number;
  /** Allure choisie (heures de route par jour ; > heures RAW = marche forcée). */
  hoursPerDay: number;
  /** Allure EDOC (règle `voyage-allures`) : en selle = pas/trot/galop (EDOC 07 l.140-144) ; sur un
   *  attelage, `'galop'` = allure forcée (EDOC 07 l.229). Absent = cadence de base. */
  allure?: Allure;
  /** Attelage « Endommagé » (Problème de véhicule) : au pas jusqu'à réparation (EDOC 07 l.278-280). */
  vehicleLame?: boolean;
  km: number;
  kmDone: number;
  /** Interrompu par une péripétie (combat/transition) — reprise via `reprendreLeVoyage`. */
  interrupted: boolean;
  /** ORDRES permanents du trajet (couche `voyageCadence`), à terre, en mer et au fleuve : cadence COMMANDÉE (le
   *  pilote du jour joue tout jet d'office) ou JOUR-PAR-JOUR (une fenêtre par jet), lue par `traverseeCommandee` ;
   *  absents, jour par jour. */
  orders?: import('./voyageCadence').VoyageOrders;
  /** Postes d'Activité de l'Étape : un héros → ≤1 Activité (EDOC 8). Initialisé depuis les rôles
   *  PERSISTANTS (`travelRole`) au départ, réutilisé chaque Étape (0 ré-assignation par jour). */
  postes?: Record<string, StagePosting>;
  /** Le nombre d'Étapes du trajet (`etapesDuTrajet`), fixé au départ sous la règle `voyage-etapes`, jamais recalculé en
   *  route. EDOC 08 l.9, l.23, l.25 */
  etapes?: number;
  /** Combien d'Étapes du trajet sont ouvertes (`etapesDuJour`). EDOC 08 l.9 */
  etapesOuvertes?: number;
  /** Cumul du Test ÉTENDU de cartographie (Établir des cartes, EDOC 8 l.161) — cf. `extendedTestStep`. */
  extendedProgress?: number;
  /** Le modificateur du PROCHAIN jet de Météo d'Étape, posé par l'op du groupe `meteoDuProchainJet` (`noyau/opsDuMonde.ts`),
   *  versé au `mod` de l'étape `etape-meteo` de la prochaine Étape ouverte (`etapesDuJour`) et effacé par son applier : servi
   *  une fois, perdu avec le trajet. EDOC 08 l.230 */
  prochaineMeteo?: { mod: number };
  /** La bête en selle qui s'est enfuie (`Possession.uid`), posée par l'op du groupe `montureEnFuite` et effacée quand elle
   *  est retrouvée (`montureRetrouvee`) ou perdue (`monturePerdue`, `noyau/opsDuMonde.ts`). EDOC 08 l.233 */
  montureEnFuite?: { possessionUid: string };
  /** Coque transitoire du véhicule du trajet (`Combatant`, depuis `vehicles.json` hull) — encaisse les
   *  incidents (`vehicleWounds`). Présente seulement si le trajet utilise un véhicule à coque.
   *  Route MARITIME : la coque du NAVIRE DE CAMPAGNE (Blessures persistées sur `vessel.wounds`, #30). */
  vehicle?: import('./monde/coqueDeCampagne').CombattantDeRencontreOuTrajet;
  /** État NAVAL du trajet (route `sea` — MDG 13/15) : météo/vent, événements, crises, étape du jour.
   *  Présent = la résolution du jour est déléguée à `seaVoyageFlow.runSeaDay` (cascade-jour). */
  sea?: import('./seaVoyageFlow').SeaVoyageState;
  /** État FLUVIAL du trajet (route `river` — MSRC 7) : vent, dérive/chavirage, jours à flot.
   *  Présent = la résolution du jour est déléguée à `riverVoyageFlow.runRiverDays`. */
  river?: import('./riverVoyageFlow').RiverVoyageState;
  /** L'Étape EDOC en cours (météo/saison/postes accumulés) — posée par `buildStageSteps` à son ouverture, lue par les
   *  appliers de poste/exposition et par chaque jour de l'Étape, remplacée par l'Étape suivante. EDOC 08 l.9, l.90 */
  stage?: StageContext;
  /** CONTEXTE TRANSITOIRE du JOUR terrestre EN COURS (posé par `buildTravelDayCascade`, lu et effacé par
   *  `continueTravelDayAfterCascade`) : ce que la clôture de la cascade `travelDay` relit pour enchaîner
   *  la halte de nuit / l'arrivée. Recopie de variables du jour, aucune règle neuve. Jamais persisté. */
  land?: LandDayContext;
  /** Récapitulatif du SEGMENT en cours (audit M4), stocké sur le plan quand la journée SUSPEND sur la
   *  cascade `travelDay` : `continueTravelDayAfterCascade` le relit et le finalise (le `recap` local du
   *  `while` de `runTravelDays` ne survit pas à la suspension). Transitoire — effacé à la finalisation. */
  recap?: TravelRecap;
  /** Maladies PORTÉES AU DÉPART, clés `<idHéros>|<idMaladie>` — posées une seule fois à la première
   *  journée du trajet (conservées à la reprise d'un voyage interrompu). Le complément de cet ensemble
   *  à l'arrivée = les maladies contractées sur la route, celles que la Phase d'arrivée déclare
   *  (EDOC 09 l.21, `declareArrivalDiseases`). */
  diseasesAtStart?: string[];
  /** CHRONIQUE du voyage (#333) : les journées/Étapes DÉJÀ closes, accumulées à leur halte de nuit
   *  (`ouvrirLeRepos` porte le `travelDay` finalisé). Alimente le journal de voyage de l'écran-hub
   *  (`VoyageScreen`) — une carte par jour passé. Vidé avec le plan à l'arrivée. */
  log?: TravelRecapDay[];
  /** Événements RACONTÉS du jour EN COURS, tous milieux (#4005) : seul écrivain `noteEvent`, rangés dans le
   *  `TravelRecapDay` clos à chaque sortie de jour (`rangerLesEvenements`). Absent : aucun événement. */
  evenements?: import('./recapLine').RecapEvent[];
  /** COMPTE RENDU du jour EN COURS : les rangées des bandes jouées sous `rowSurface: 'pv'`, seul écrivain
   *  `voyageCadence.noterAuProcesVerbal`, rangées dans le `TravelRecapDay` clos à la sortie du jour. Absent : rien
   *  n'y est écrit. */
  procesVerbal?: import('./restFlow').NightEntry[];
}

/** Entrées de la cascade `travelDay` : destination, héros en marche forcée et éventuelle interruption.
 *  Le récapitulatif du jour vit dans `plan.recap.days`. */
export interface LandDayContext {
  toLabel: string;
  destLabel: string;
  marchHeroes: string[];
  /** La SUITE différée d'une péripétie qui interrompt (`travelPlan.interrupted`) : le combat ou l'embuscade qui attend le récit. */
  interrupt?: TravelThen;
  /** Progression et état de l'attelage surfacé, relus à la clôture pour poser `kmDone` et l'allure (#270). */
  forcedPaceResult?: { km: number; hours: number; vehicleOut: boolean; vehicleLame: boolean };
}

const log = (get: Get, _set: Set, lines: EntreeDuJournal[]) => {
  if (lines.length) get().ecrireAuJournal(lines);
};

/** Heures de voyage/jour SANS Test (RAW LDB 51 l.195, défaut 6) — paramétrable au niveau carte. */
export function baseHoursPerDay(map: WorldMap | null): number {
  return map?.params?.hoursPerDay ?? TRAVEL_DEFAULTS.hoursPerDay;
}

/** Vitesse terrestre (km/h) du groupe sur `route` : `travelSpeed` (LDB 51 l.193), multipliée hors-piste par le facteur de la
 *  carte (`offRoadSpeedFactor`, défaut maison `TRAVEL_DEFAULTS`). MyEdO/game#5702 */
function vitesseSurLaRoute(
  map: WorldMap | null, route: MapRoute, party: Combatant[], possessions: Possession[], mode: TravelMode, allure: Allure | undefined, cat: Catalogue,
): number {
  const kmh = travelSpeed(party, possessions, mode, route.speed?.[mode], allure, cat);
  return route.horsPiste ? kmh * (map?.params?.offRoadSpeedFactor ?? TRAVEL_DEFAULTS.offRoadSpeedFactor) : kmh;
}

/** Plafond de marche forcée (heures/jour) — LDB 51 l.195 : silence, valeur maison (défaut 10),
 *  paramétrable au niveau carte. */
export function maxHoursPerDay(map: WorldMap | null): number {
  return map?.params?.forcedMaxHours ?? TRAVEL_DEFAULTS.forcedMaxHours;
}

/** Plafond dur d'une journée EN SELLE (heures) — endurance maximale d'une bête au pas (EDOC 07 l.142,
 *  12 h) : au-delà, le groupe DOIT haltE (les allures plus rapides s'épuisent plus tôt, gérées par
 *  `resolveMountedDay`). Plafonne l'allure en selle choisie au départ (`partirEnVoyage`, estimation de la carte). */
export const MOUNT_MAX_HOURS = 12;

/** Les heures de voyage déjà faites un jour, à pied et en selle, et s'il a marché. */
export interface MarcheDuJour { foot: number; mount: number; marched: boolean }

/** La marche d'un jour sans voyage : aucune heure à pied ni à cheval. */
const AUCUNE_MARCHE: MarcheDuJour = { foot: 0, mount: 0, marched: false };

/** Heures de voyage DÉJÀ parcourues le jour calendaire COURANT (accumulateur unique, `store.travelDayHours`)
 *  — le budget RAW de 6 h se compte PAR JOUR, jamais par trajet (#340). Un franchissement de jour remet à
 *  zéro (la clé `day` ne correspond plus). Lu par le flux ET par l'estimation d'avant départ (`WorldMapView`). */
export function hoursTravelledToday(st: Pick<Jeu, 'gameTime' | 'travelDayHours'>): MarcheDuJour {
  const today = dayIndex(st.gameTime);
  const acc = st.travelDayHours;
  return acc && acc.day === today ? { foot: acc.foot, mount: acc.mount, marched: acc.marched }
    : AUCUNE_MARCHE;
}

/** Heures de route qu'il RESTE au jour courant (LDB 51 l.195) : l'allure choisie `hoursPerDay` moins les
 *  heures déjà parcourues aujourd'hui dans ce mode. Lu par le flux (`runTravelDays`, `partirEnVoyage`) ET
 *  par l'estimation de la carte. Transport payé : `hoursPerDay` entier, valeur maison. */
export function travelDayBudget(mode: TravelMode, hoursPerDay: number, prior: { foot: number; mount: number }): number {
  if (mode === 'pied') return Math.max(0, hoursPerDay - prior.foot);
  if (mode === 'monture') return Math.max(0, hoursPerDay - prior.mount);
  return hoursPerDay;
}

/** La route du jour est FAITE : plus une heure de budget (LDB 51 l.195) — le départ attend l'aube.
 *  Lu par la porte de `partirEnVoyage` ET par le panneau de départ de la carte, avant le clic. */
export function routeDuJourFaite(mode: TravelMode, hoursPerDay: number, prior: { foot: number; mount: number }): boolean {
  return travelDayBudget(mode, hoursPerDay, prior) < 1e-9;
}

/** Ajoute `hours` (mode À PIED ou EN SELLE) au budget du jour calendaire `dayKey` — clé stable pour que la
 *  progression compte sur le jour de l'EFFORT même si le bloc enjambe minuit (#340). */
function addTravelHoursToday(get: Get, set: Set, dayKey: number, mode: 'pied' | 'monture', hours: number): void {
  const acc = get().travelDayHours;
  const prior = acc && acc.day === dayKey ? acc : { day: dayKey, foot: 0, mount: 0, marched: false };
  set({ travelDayHours: {
    day: dayKey,
    foot: prior.foot + (mode === 'pied' ? hours : 0),
    mount: prior.mount + (mode === 'monture' ? hours : 0),
    marched: prior.marched,
  } });
}

/** Marque la marche forcée du jour `dayKey` comme TESTÉE (un seul Test de Résistance/jour, LDB 51 l.195). */
function markMarchedToday(get: Get, set: Set, dayKey: number): void {
  const acc = get().travelDayHours;
  const prior = acc && acc.day === dayKey ? acc : { day: dayKey, foot: 0, mount: 0, marched: false };
  set({ travelDayHours: { ...prior, day: dayKey, marched: true } });
}

/** Un départ terrestre/fluvial est-il BLOQUÉ par la porte d'heure maison (#340) ? Vrai si la règle est
 *  active ET l'heure courante n'est pas dans le créneau aube→crépuscule. La mer est exemptée en amont. */
function departureGated(get: Get): boolean {
  const { catalogue, gameTime } = get();
  return regle('voyage-heure-de-depart', catalogue) === true && !isTravelDaylight(gameTime, catalogue);
}

/** « Attendre l'aube » (porte de départ, #340) : joue une nuit de sommeil (repos) — le groupe repart au
 *  matin par la carte. Efface la porte. */
function attendreLAube(get: Get, set: Set): void {
  const pd = get().pendingDeparture;
  set({ pendingDeparture: null });
  if (!pd) return;
  ouvrirLeRepos(get, set, { places: placesOfKind('camp'), lieu: sceneLieu(get) });
}

/** Halte de NUIT sur la route (fenêtre `repos`, voyage suspendu jusqu'au matin). `travelDay` = le
 *  jour qu'elle clôt. */
function openRouteHalt(get: Get, set: Set, route: MapRoute, travelMarch: string[], travelDay?: TravelRecapDay): void {
  ouvrirLeRepos(get, set, {
    places: placesOfKind(route.inns ? 'auberge' : 'camp'), lieu: routeLieu(get().travelPlan!),
    travelHalt: true, travelMarch, travelDay,
  });
}

/** Diffère un départ à l'aube (porte de départ) : la carte propose « Attendre l'aube » (`fenetreValider('depart')`). */
function differerALAube(get: Get, set: Set, depart: Omit<NonNullable<Jeu['pendingDeparture']>, 'dawnAt'>): void {
  set({ pendingDeparture: { ...depart, dawnAt: get().gameTime + minutesUntilNext(get().gameTime, dawnMinute(get().catalogue)) } });
}

/** Réglages d'un départ choisis à la carte du monde : classe du billet, heures de route par jour, allure,
 *  rythme forcé en mer, cadence du trajet, traversée rapide. */
export interface OptionsDeDepart {
  classeId?: IdDeClasseDePassage; hoursPerDay?: number; allure?: Allure; seaPace?: number; fast?: boolean;
  cadence?: import('./voyageCadence').VoyageCadence;
}

/** Le devis d'un départ, que rend `devisDeTrajet`. */
export interface DevisDeTrajet {
  /** Heures de route par jour (LDB 51 l.195 ; en selle, EDOC 07 l.142). */
  hours: number;
  /** Allure retenue (EDOC 07 l.140, l.229). */
  allure: Allure | undefined;
  /** Vitesse du premier jour (LDB 51 l.193) ; 0 en mer (milles/jour, `seaVoyageFlow`). */
  kmh: number;
  /** Coque de la descente jouée (MSRC 07 l.11-17). */
  coqueFluviale: Combatant | null;
  /** Budget d'heures qu'il reste aujourd'hui (LDB 51 l.195), et sa route déjà faite. */
  premierJour: number;
  aLAube: boolean;
  plan: TravelPlanCalc | null;
  /** Héros qui voyagent (vivants, dans la rencontre). */
  voyageurs: number;
  /** Passage payant (EDO 01 l.142 ; LDB 51 l.178) : l'offre (`null` : aucun tarif pour ce mode) et, hors
   *  billet en main, la classe, le prix du groupe et sa couverture par les bourses. `null` : pas de passage. */
  passage: { offre: OffreDePassage | null; classeId: string; cost: Money | null; abordable: boolean } | null;
}

/** Les voyageurs d'un trajet : le groupe, ou une compagnie du tour de campagne. */
export type VoyageursDuTrajet = 'groupe' | { compagnie: IdDeCompagnie };

/** Ceux qui marchent du trajet des `voyageurs` : le groupe (`party`), ou les membres debout d'une compagnie
 *  (`membresDebout`), qui portent ceux qui sont hors de combat (MyEdO/game#6081). */
const marcheursDe = (s: Jeu, voyageurs: VoyageursDuTrajet): Combatant[] =>
  voyageurs === 'groupe' ? s.party : membresDebout(s, voyageurs.compagnie);

/** La part de place, en pour cent, que paie chaque passager de `passagers` d'un passage en `mode` : sur un bateau
 *  fluvial (fiche à `ship`, passage au milieu `fluvial`), sous la règle `passage-contre-travail`, la part
 *  `passage-contre-travail-part` pour qui a augmenté une Compétence de pilote du bateau (`competencesDuPilote`,
 *  `aAugmente`) ; 100 pour les autres. LDB 51 l.172 ; PUR. */
function partsDuPassage(passagers: readonly Combatant[], mode: TravelMode, cat: Catalogue): number[] {
  const fiche = entreeDe('vehicles', mode, cat);
  const pilotes = fiche?.ship && fiche.travel?.medium === 'fluvial' && regle('passage-contre-travail', cat) ? competencesDuPilote(mode, undefined, cat) : [];
  const part = regle('passage-contre-travail-part', cat);
  return passagers.map((h) => (pilotes.some((c) => aAugmente(h, c, cat)) ? part : 100));
}

/** Devis d'un départ des `voyageurs` sur `route` depuis `fromId` en `mode`. Le groupe : son effectif `party`, la marche
 *  déjà faite du jour (`hoursTravelledToday`), sa coque de descente (`coqueDeDescente`), son billet en main et ses
 *  marchandages, ses bourses. Une compagnie du tour de campagne : ses membres debout (`marcheursDe`), partie au début de
 *  son jour, sans coque, sans billet ni marchandage, les vivants de son effectif pour passagers et pour payeurs sa
 *  cotisation (plan `docs/plans/2026-12-03-tour-de-campagne.md` § 3.18). Le passage se paie par passager, à sa part
 *  (`partsDuPassage`). SOURCE UNIQUE de `refusDuTrajet`, de `partirEnVoyage`, de l'estimation de la carte du monde (#3059)
 *  et du départ d'une compagnie au tour de campagne (`tourDeCampagne.ts`, MyEdO/game#5753, #5585, #5894). PUR. */
export function devisDeTrajet(s: Jeu & Partial<CatalogueDeLaPartie>, voyageurs: VoyageursDuTrajet, route: MapRoute, fromId: IdDeLieu, mode: TravelMode, opts: OptionsDeDepart = {}): DevisDeTrajet {
  const groupe = voyageurs === 'groupe';
  const marcheurs = marcheursDe(s, voyageurs);
  const prior = groupe ? hoursTravelledToday(s) : AUCUNE_MARCHE;
  const map = garanti(s.worldMap, route.id, 'carte du monde du trajet');
  const base = baseHoursPerDay(map);
  const hours = mode === 'pied'
    ? Math.min(Math.max(opts.hoursPerDay ?? base, 1), maxHoursPerDay(map))
    : mode === 'monture'
      ? Math.min(Math.max(opts.hoursPerDay ?? base, 1), MOUNT_MAX_HOURS)
      : base; // transport : cadence quotidienne du véhicule — LDB 51 silence, valeur maison (heures de route standard)
  const cat = catalogueDu(s);
  const allure: Allure | undefined = mode === 'monture'
    ? (opts.allure ?? 'pas')
    : opts.allure === 'galop' && regle('voyage-allures', cat) && vehicleTravel(mode, cat)?.draft ? 'galop' : undefined;
  const coqueFluviale = groupe ? coqueDeDescente(s, route, mode, cat) : null;
  const kmh = coqueFluviale ? vitesseDeDescente(route, mode, coqueFluviale, cat)
    : vitesseSurLaRoute(map, route, marcheurs, s.possessions, mode, allure, cat);
  const premierJour = travelDayBudget(mode, hours, prior);
  const plan = travelPlanCalc(route.km, kmh, hours, premierJour);
  const passagers = (groupe ? s.party : effectifDeLaCompagnie(s, voyageurs.compagnie)).filter((h) => !h.dead && !h.outOfRencontre);
  const passagePayant = mode !== 'pied' && mode !== 'monture' && mode !== 'mer' && !coqueFluviale;
  const offre = !passagePayant ? undefined
    : groupe ? offreDePassage(map, route, mode, fromId, s.billetEnMain, s.marchandagesDeBillet) : offreDePassage(map, route, mode, fromId, null, {});
  const achat = offre && !offre.couvert ? offre : null;
  const classeId = achat ? classeRetenue(achat.tarif, opts.classeId ?? '') : '';
  const cost = achat ? transportCost(achat.tarif, classeId, partsDuPassage(passagers, mode, cat), achat.issue) : null;
  const cotisation = groupe ? undefined : { compagnie: voyageurs.compagnie };
  return {
    hours, allure, kmh, coqueFluviale, premierJour, aLAube: routeDuJourFaite(mode, hours, prior), plan, voyageurs: passagers.length,
    passage: offre === undefined ? null : { offre, classeId, cost, abordable: !cost || refusDuMontant(s, cost, cotisation) === null },
  };
}

/** Verdict UNIQUE d'un trajet des `voyageurs` sur `route` depuis `fromId` en `mode` : la selle sans la règle des allures
 *  (EDOC 07 l.140) ou avec un marcheur sans monture (`partyFullyMounted`), un mode que la route ne dessert pas
 *  (`modeDesservi`), la mer hors d'une route de mer ou l'inverse ; hors mer, un devis (`devisDeTrajet`) sans vitesse, un
 *  passage sans tarif, ou que la cotisation des voyageurs ne paie pas, montant nommé ; `null` : le trajet est admis. Lu par
 *  le départ du groupe (`refusDeDepart`) et par l'offre, l'ordre et la résolution du tour de campagne. PUR. */
export function refusDuTrajet(s: Jeu & Partial<CatalogueDeLaPartie>, voyageurs: VoyageursDuTrajet, route: MapRoute, fromId: IdDeLieu, mode: TravelMode, opts: OptionsDeDepart = {}): string | null {
  const cat = catalogueDu(s);
  if (mode === 'monture' && !regle('voyage-allures', cat)) return t('tf.refusMode');
  if (mode === 'monture' && !partyFullyMounted(marcheursDe(s, voyageurs), s.possessions, cat)) return t('tf.refusMonture');
  if (!modeDesservi(route, mode) || (mode === 'mer') !== !!route.sea) return t('tf.refusMode');
  if (mode === 'mer') return null;
  const devis = devisDeTrajet(s, voyageurs, route, fromId, mode, opts);
  if (!devis.coqueFluviale && devis.kmh <= 0) return t(marcheursDe(s, voyageurs).length ? 'wm.refusSurcharge' : 'tour.refus.sansMembreDebout');
  if (devis.passage && !devis.passage.offre) return t('tf.refusSansTarif');
  if (devis.passage?.cost && !devis.passage.abordable) return t('bourse.montantRefuse', { cost: formatMoney(devis.passage.cost) });
  return null;
}

/** Le trajet `routeId` au départ du lieu courant, ou la raison de son absence. */
function trajetDIci(s: Jeu, routeId: string): { from: MapPlace; route: MapRoute; to: MapPlace } | string {
  const { worldMap } = s;
  const from = lieuDuGroupe(s);
  if (!worldMap || !from) return t('wm.horsCarte');
  const route = worldMap.routes.find((r) => r.id === routeId);
  const to = route && (route.a.id === from.id || route.b.id === from.id) ? placeById(worldMap, otherEnd(route, from.id)) : undefined;
  if (!route || !to) return t('tf.refusRouteAbsente');
  return { from, route, to };
}

/** Refus de partir sur `routeId` en `mode` (`null` : `partirEnVoyage` part, ou diffère à l'aube). Lu en tête
 *  par `partirEnVoyage` et par le bouton de départ de la carte du monde (#3059). La nuit (`departureGated`)
 *  et la route du jour faite (`routeDuJourFaite`) DIFFÈRENT le départ, ils ne le refusent pas. */
export function refusDeDepart(s: Jeu & Partial<CatalogueDeLaPartie>, routeId: string, mode: TravelMode, opts: OptionsDeDepart = {}): string | null {
  if (s.battle) return t('tf.refusEnCombat');
  if (s.tourDeCampagne) return t('tour.refus.voyage');
  const trajet = trajetDIci(s, routeId);
  if (typeof trajet === 'string') return trajet;
  const { from, route } = trajet;
  if (route.from != null && route.from.id !== from.id) return t('tf.refusSensUnique');
  // #684
  const ferme = refusDAcces(route, condCtx(() => s));
  if (ferme !== null) return ferme;
  const refus = refusDuTrajet(s, 'groupe', route, from.id, mode, opts);
  if (refus !== null || mode !== 'mer') return refus;
  // Lustria 87 l.75
  if (s.blocus[from.id]) return t('tf.refusBlocus');
  const { vessel } = s;
  if (vessel?.escale !== undefined && vessel.escale !== from.id && estBateauFluvial(vessel, catalogueDu(s))) return t('port.pasAQuai');
  return refusDuDepartEnMer(() => s);
}

/** Démarre un voyage depuis le lieu courant le long d'une route de la carte. */
export function partirEnVoyage(get: Get, set: Set, routeId: string, mode: TravelMode, opts: OptionsDeDepart = {}): void {
  if (refuseSi(get, set, (s) => refusDeDepart(s, routeId, mode, opts))) return;
  const { from, route, to } = trajetDIci(get(), routeId) as Exclude<ReturnType<typeof trajetDIci>, string>;
  const { party, catalogue } = get();
  const devis = devisDeTrajet(get(), 'groupe', route, from.id, mode, opts);

  // Porte d'heure de départ (maison `voyage-heure-de-depart`, #340) : terre (pied/monture) et fleuve
  // JOUÉ ne s'ébranlent que de l'aube au crépuscule. La MER est exemptée (voguer de nuit = équipage +
  // installations, MDG 15 l.76). De nuit → on mémorise le trajet et on propose « Attendre l'aube ».
  if (mode !== 'mer' && (mode === 'pied' || mode === 'monture' || devis.coqueFluviale) && departureGated(get)) {
    differerALAube(get, set, { mode, cause: 'nuit' });
    return;
  }

  const { hours, allure } = devis;
  // Budget du jour déjà épuisé par un tronçon précédent (LDB 51 l.195) : la nuit se passe SUR PLACE et le
  // trajet attend l'aube (porte de départ), sans ouvrir de jour de 0 h.
  if (devis.aLAube) {
    differerALAube(get, set, { mode, cause: 'budget' });
    return;
  }

  // Route MARITIME (MDG 13-15) : se voyage sur le NAVIRE DE CAMPAGNE — mode 'mer', distance en
  // MILLES, résolution du jour déléguée à `seaVoyageFlow` (météo/vent, Tests d'équipage, événements).
  if (mode === 'mer') {
    const seaOpts = { pace: opts.seaPace, cadence: opts.cadence };
    const billetEnMain = billetApresDepart(get().billetEnMain, routeId, mode);
    // Le navire appareille : il n'est plus à quai (`escale`, posé à l'accostage), le constructeur de navires, les
    // rations et les altérations du marché de l'escale sont levés. MDG 15 l.253, l.255, l.256, l.262, l.263
    const vessel = get().vessel;
    if (vessel?.escale !== undefined) {
      const { escale: _quai, constructeurDEscale: _c, rationsDEscale: _r, ...enMer } = vessel;
      set({ vessel: enMer, alterationsDuMarche: get().alterationsDuMarche.filter((a) => a.jusqua !== 'escale') });
    }
    // Traversée RAPIDE (MDG 15 l.21-37) : un seul Test de Rude épreuve résout tout le trajet.
    if (opts.fast) {
      startFastVoyage(get, set, routeId, from.id, to.id, route, seaOpts);
      set({ billetEnMain });
      return;
    }
    const seaPlan = garanti(buildSeaPlan(get, routeId, from.id, to.id, route, seaOpts), routeId, 'plan de traversée (`refusDuDepartEnMer`)');
    set({ travelPlan: seaPlan, worldMapOpen: false, travelRecap: null, billetEnMain, ...quitterLeLieu(get()) });
    log(get, set, [ligneDeTexte(t('tf.departEnMer', { ship: nomDe(seaPlan.vehicle!), to: to.label, km: route.km }))]);
    runSeaDay(get, set);
    return;
  }

  // Route FLUVIALE JOUÉE (MSRC 7 « Navigation fluviale ») : sur une embarcation (barge…), la descente
  // se JOUE jour par jour (Test de Navigation, table des vents, périls, chavirage) au lieu d'un transport
  // payant. Repli sur le transport payant (« on paie un passeur ») si aucun batelier/embarcation.
  if (devis.coqueFluviale) {
    const riverPlan = garanti(buildRiverPlan(get, routeId, from.id, to.id, route, mode, { cadence: opts.cadence }),
      routeId, 'plan de descente fluviale');
    const { vessel, billetEnMain } = get();
    const appareillage: Partial<Pick<Jeu, 'vessel'>> = {};
    if (vessel?.escale !== undefined && estBateauFluvial(vessel, get().catalogue) && estLeNavireDeCampagne(riverPlan.vehicle, vessel)) {
      const { escale: _quai, ...enNavigation } = vessel;
      appareillage.vessel = enNavigation;
    }
    set({
      travelPlan: riverPlan, worldMapOpen: false, travelRecap: null,
      billetEnMain: billetApresDepart(billetEnMain, routeId, mode), ...quitterLeLieu(get()), ...appareillage,
    });
    log(get, set, [ligneDeTexte(t('tf.departFluvial', { ship: nomDe(riverPlan.vehicle!), to: to.label, km: route.km }))]);
    runRiverDays(get, set);
    return;
  }

  // Transport payant : le billet (EDO 01 l.142 ; implicite, LDB 51 l.178), payé d'avance au départ de
  // sa première route ; ses routes suivantes partent sans débit.
  let billet = billetApresDepart(get().billetEnMain, routeId, mode);
  const offre = devis.passage?.offre;
  if (offre) {
    const modeLabel = travelModeLabels(get().catalogue)[mode].toLowerCase();
    if (offre.couvert) log(get, set, [ligneDeTexte(t('tf.billetPresente', { mode: modeLabel }))]);
    else {
      const { classeId } = devis.passage!;
      const cost = garanti(devis.passage!.cost, routeId, 'prix du passage');
      // Dépense de GROUPE (LDB 51 l.178) : passage sans bénéficiaire unique → cotisation gloutonne des bourses.
      if (!payFromGroup(get, set, cost, { motif: 'passage' })) {
        log(get, set, [ligneDeTexte(t('bourse.montantRefuse', { cost: formatMoney(cost) }))]);
        return;
      }
      log(get, set, [ligneDeTexte(t('tf.passagePaye', { cost: formatMoney(cost), mode: modeLabel }))]);
      billet = offre.suite.length ? { routeId, vehicule: mode, classeId, routesRestantes: offre.suite } : null;
    }
  }

  // Coque transitoire du véhicule du trajet (`Combatant` à PV depuis `vehicles.json` hull) — encaisse les
  // Dégâts des Problèmes de véhicule (`applyVehicleProblem`). Créée sous les Étapes EDOC, ou dès que
  // l'allure est FORCÉE (EDOC 07 l.253 : Échec Stupéfiant de Conduite d'attelage → Problème de véhicule).
  const vehicle = mode !== 'pied' && mode !== 'monture' && (regle('voyage-etapes', catalogue) || allure === 'galop')
    ? (() => { const v = entreeDe('vehicles', mode, catalogue); return v ? vehicleCombatant(v) : undefined; })()
    : undefined;
  const plan: TravelPlan = {
    routeId, fromPlaceId: from.id, toPlaceId: to.id, mode, departAt: get().gameTime,
    hoursPerDay: hours, km: route.km, kmDone: 0, interrupted: false,
    orders: { cadence: opts.cadence ?? DEFAULT_VOYAGE_ORDERS.cadence },
    ...(allure ? { allure } : {}),
    // Postes initialisés depuis les rôles PERSISTANTS (`travelRole`) — réutilisés chaque Étape (EDOC 8).
    postes: regle('voyage-etapes', catalogue) ? stageAssignmentFromRoles(party) : undefined,
    // Le nombre d'Étapes, fixé au départ. EDOC 8 l.23, l.25
    ...(regle('voyage-etapes', catalogue) ? { etapes: etapesDuTrajet(get(), { routeId, km: route.km, mode }), etapesOuvertes: 0 } : {}),
    ...(vehicle ? { vehicle } : {}),
  };
  set({ travelPlan: plan, worldMapOpen: false, travelRecap: null, billetEnMain: billet, ...quitterLeLieu(get()) });
  const allureLabel = allure ? t('tf.fragmentDAllure', { allure: allureName(allure).toLowerCase() }) : '';
  log(get, set, [ligneDeTexte(t('tf.depart', { to: to.label, km: route.km, mode: travelModeLabels(catalogue)[mode].toLowerCase(), allure: allureLabel }))]);
  runTravelDays(get, set);
}

/** Reprend un voyage interrompu (après une embuscade, par exemple). */
export function reprendreLeVoyage(get: Get, set: Set): void {
  const plan = get().travelPlan;
  if (!plan || get().battle) return;
  if (get().travelRecap?.then) return; // une embuscade ATTEND son acquittement — pas d'esquive
  // #296 — RECHARGE la coque de trajet depuis `vessel.wounds` (SOURCE UNIQUE) avant de reprendre : un
  // combat naval interrompant le voyage écrit sa fin sur `vessel` (`finalizeBattle`), jamais sur cette
  // copie de travail restée en mémoire — sans ce rechargement, le prochain Dégât/soin de coque du voyage
  // écraserait la valeur fraîche avec l'ancienne (persistance au coup par coup, `damageVesselHull`).
  let vehicle = plan.vehicle;
  const vessel = get().vessel;
  const coque = coqueDuNavireDeCampagne(plan, vessel);
  if (coque && vessel) {
    vehicle = { ...coque };
    if (plan.sea) synchroniserAvariesDuNavire(vehicle, vessel);
    else syncHullWoundsFromVessel(vehicle, vessel);
  }
  // Le jour INTERROMPU, resté sur `plan.recap` (l'embuscade a lu sa météo), est un jour FINI : il entre
  // au log, et la suite part d'une journée neuve ou de la halte (`runTravelDays`, #2533).
  const interrompu = plan.recap?.days[plan.recap.days.length - 1];
  const logClos = interrompu ? { log: [...(plan.log ?? []), interrompu] } : {};
  set({ travelPlan: { ...plan, interrupted: false, recap: undefined, ...logClos, ...(vehicle ? { vehicle } : {}) }, worldMapOpen: false, travelRecap: null });
  log(get, set, [ligneDeTexte(t('tf.reprise'))]);
  // Mer (#275 Ronde 2 cran 3, Décision c) : `runSeaDay` ne ré-entre dans AUCUNE FSM — si une cascade de
  // voyage vit ENCORE (suspendue derrière le combat qui vient de finir), son garde de tête est un no-op
  // (l'arbitre la remontre) ; sinon elle enchaîne le jour suivant (`buildSeaDayCascade`).
  if (plan.sea) { runSeaDay(get, set); return; }
  if (plan.river) { runRiverDays(get, set); return; } // descente fluviale : résolution fluviale
  runTravelDays(get, set);
}

/** Le récapitulatif du segment de voyage qui part de `plan`, ses journées `days`. PUR. */
export function segmentDuVoyage(plan: TravelPlan, days: TravelRecapDay[]): TravelRecap {
  return { depart: plan.fromPlaceId, arrivee: plan.toPlaceId, route: plan.routeId, mode: plan.mode, status: 'arrived', km: plan.km, kmDone: plan.kmDone, days };
}

/** Clôt le récapitulatif du segment de voyage : statut, distance parcourue, suite du trajet. */
export function finishRecap(get: Get, set: Set, recap: TravelRecap | null | undefined, status: TravelRecap['status'], then?: TravelThen, dureeMin?: number): void {
  if (!recap) return;
  recap.status = status;
  recap.kmDone = get().travelPlan?.kmDone ?? recap.km;
  set({ travelRecap: { ...recap, days: [...recap.days], then: structuredClone(then), dureeMin } }); // #2097
}

/** Boucle jour par jour jusqu'à l'arrivée (ou l'interruption par une péripétie). */
function runTravelDays(get: Get, set: Set): void {
  const worldMap = get().worldMap!;
  const base = baseHoursPerDay(worldMap);
  // Récapitulatif du SEGMENT (audit M4) — depuis le départ, ou depuis la reprise.
  const plan0 = get().travelPlan;
  // Empreinte des maladies DÉJÀ portées au départ — posée une seule fois par trajet (une reprise
  // après interruption retrouve celle du départ). Lue par la Phase d'arrivée (EDOC 09 l.21).
  if (plan0 && !plan0.diseasesAtStart) set({ travelPlan: { ...plan0, diseasesAtStart: diseaseKeys([...get().party, ...betesHorsRencontre(get())]) } });
  // SEGMENT courant seulement — les journées passées ont été lues à leur halte du soir.
  const recap: TravelRecap | null = plan0 ? segmentDuVoyage(plan0, []) : null;
  let guard = 0;
  let aPied = false;
  while (true) {
    guard += 1;
    if (guard > 400) break; // garde-fou (durée d'année) — un trajet ne dure jamais autant
    const plan = get().travelPlan;
    if (!plan || plan.interrupted) return;
    const route = worldMap.routes.find((r) => r.id === plan.routeId);
    const to = placeById(worldMap, plan.toPlaceId);
    if (!route || !to) { set({ travelPlan: null }); return; }
    const party = get().party;
    if (plan.mode === 'monture' && !partyFullyMounted(party, get().possessions, get().catalogue)) {
      set({ travelPlan: { ...plan, mode: 'pied', allure: undefined } });
      log(get, set, [ligneDeTexte(t('tf.pasTousMontes'))]);
      aPied = true;
      if (recap) recap.mode = 'pied';
      continue;
    }

    // Vitesse du jour (à pied, l'Encombrement/les États du moment comptent ; en selle, l'allure et les
    // Incidents de monte de la veille — recalculée chaque jour). Attelage Endommagé → cadence de base.
    const kmh = vitesseSurLaRoute(worldMap, route, party, get().possessions, plan.mode, plan.vehicleLame ? undefined : plan.allure, get().catalogue);
    if (kmh <= 0) {
      set({ travelPlan: { ...plan, interrupted: true } });
      log(get, set, [ligneDeTexte(t('tf.surcharge'))]);
      finishRecap(get, set, recap, 'stalled');
      return;
    }

    // Déjà à destination (reprise d'un voyage interrompu sur le dernier kilomètre) : on arrive
    // sans rejouer une journée (ni fatigue ni péripéties — elles ont déjà été tirées ce jour-là).
    if (plan.km - plan.kmDone < 1e-9) {
      const dureeMin = get().gameTime - garanti(plan.departAt, plan.routeId, 'départ du voyage'); // AVANT le null
      const atStart = plan.diseasesAtStart ?? [];
      set({ travelPlan: null });
      log(get, set, [ligneDeTexte(t('tf.arrivee', { to: to.label })), ...travelArrivalCare(get, set), ...declareArrivalDiseases(get, set, atStart)]);
      finishRecap(get, set, recap, 'arrived', undefined, dureeMin);
      arriverAuLieu(get, set, to);
      return;
    }

    // BUDGET D'HEURES PAR JOUR CALENDAIRE (#340, LDB 51 l.195) : l'allure CHOISIE au départ
    // (`plan.hoursPerDay`) moins les heures déjà parcourues aujourd'hui (`hoursTravelledToday`). Le jour
    // de l'EFFORT (`today0`) est figé AVANT l'avance d'horloge (un bloc peut enjamber minuit — la
    // fatigue reste comptée sur le jour vécu).
    const today0 = dayIndex(get().gameTime);
    const prior = hoursTravelledToday(get());
    const budget = travelDayBudget(plan.mode, plan.hoursPerDay, prior);
    // Budget du jour épuisé — la reprise d'un jour interrompu, clos au log par `reprendreLeVoyage` : la halte
    // de nuit, sans jour de 0 h (LDB 51 l.195).
    if (budget < 1e-9) {
      openRouteHalt(get, set, route, []);
      return;
    }

    // Marche du jour : on avance l'horloge d'un bloc (PAS minute par minute, cf. en-tête).
    // Attelage FORCÉ au pas de course (EDOC 07 l.229) : la progression du jour se joue km par km
    // (Tests de Conduite d'attelage) — sinon, progression linéaire à la vitesse du mode.
    const kmLeft = plan.km - plan.kmDone;
    const forcedEligible = plan.allure === 'galop' && plan.mode !== 'monture' && !plan.vehicleLame && !!vehicleTravel(plan.mode, get().catalogue)?.draft;
    // Sans conducteur qui puisse tenter la Conduite d'attelage (`peutTenter`, lu par `partyAssisted`),
    // l'attelage ne part pas au pas de course : la journée suit la cadence de base.
    const forcedDriver = forcedEligible ? partyAssisted(party, { skill: { id: 'conduite-d-attelage' } }, undefined, undefined, get().catalogue) : null;
    // Conducteur dont le jet se SURFACE (#1262) : chaque Test de Conduite d'attelage au km devient une
    // ÉTAPE de la cascade `travelDay` (Chance/Pacte/Résilience possibles), chaînée par insertions
    // successives jusqu'au premier échec. `finalizeForcedPace` avance le temps et `continueTravelDayAfterCascade`
    // reporte la progression et l'état de l'attelage.
    // Repli : allure forcée non éligible, ou aucun siège humain ne tient le conducteur → chemin SYNCHRONE (`forcedPaceDay`).
    const premierKm = forcedDriver && surfaceOf(get, forcedDriver.actor.id)
      ? buildForcedPaceStep(forcedDriver, kmLeft, 0, 0, 0, get().catalogue)
      : undefined;
    if (premierKm) {
      const recapDay: TravelRecapDay = { kmFrom: plan.kmDone, kmTo: plan.kmDone, hours: 0, lines: [], entries: [], ...meteoQuiTient(plan) };
      recap?.days.push(recapDay);
      if (recap) set({ travelPlan: { ...get().travelPlan!, recap } });
      // Les Étapes du jour s'ouvrent au bout de la chaîne de Conduite, qui connaît les km du jour (`finalizeForcedPace`).
      const daySteps = buildTravelDayCascade(get, set, route, [], { toLabel: to.label, destLabel: to.label }, undefined);
      jouerLaJournee(get, set, [premierKm, ...daySteps], { title: t('tf.titreDuJourForce'), purpose: 'travelDay' }, traverseeCommandee(get()));
      return; // la clôture de la cascade (continueTravelDayAfterCascade) finalise le jour
    }
    const forced = forcedDriver ? forcedPaceDay(get, set, kmLeft, forcedDriver) : null;
    const hoursToday = forced ? forced.hours : Math.min(budget, kmLeft / kmh);
    const contagion = avancerLeTrajetTerrestre(get, set, Math.round(hoursToday * 60));
    if (plan.mode === 'pied' || plan.mode === 'monture') addTravelHoursToday(get, set, today0, plan.mode, hoursToday);
    // L'ENTRETIEN du jour (rations/faim, maladies, convalescence) n'est PAS roulé ici : il se résout
    // dans la cascade de la halte de nuit (`buildNightCascade`), APRÈS le repas — sinon la Faim
    // s'installerait avant que le groupe ne mange. À l'ARRIVÉE (pas de nuit), le prochain
    // `runDailyUpkeep` (repos/avancerLeTemps) le rattrape via la garde `lastUpkeepDay`.
    const kmDone = Math.min(plan.km, plan.kmDone + (forced ? forced.km : hoursToday * kmh));
    set({ travelPlan: { ...get().travelPlan!, kmDone } });
    const recapDay: TravelRecapDay = {
      kmFrom: plan.kmDone, kmTo: kmDone, hours: hoursToday,
      lines: recapDe([...(aPied ? [ligneDeTexte(t('tf.pasTousMontes'))] : []), ...(forced?.lines ?? [])]),
      entries: [...(forced?.entries ?? [])],
      ...meteoQuiTient(plan),
    };
    recap?.days.push(recapDay);
    if (forced) {
      log(get, set, forced.lines);
      // Conséquences d'attelage : Endommagé → au pas jusqu'à réparation (l.272-280) ; Cassé/Accident ou
      // coque à 0 Blessure → véhicule hors d'usage, la route continue à pied.
      if (forced.vehicleLame) set({ travelPlan: { ...get().travelPlan!, vehicleLame: true } });
      if (forced.vehicleOut) {
        set({ travelPlan: { ...get().travelPlan!, mode: 'pied', allure: undefined } });
        log(get, set, [ligneDeTexte(t('tf.vehiculeHorsDUsage'))]);
        recapDay.lines.push({ entree: ligneDeTexte(t('tf.vehiculeHorsDUsage'), { ton: 'echec' }) });
      }
    }

    // Fin de journée de route À PIED : fatigue d'Encombrement (p.295, non-jetée) + recensement des
    // héros en MARCHE FORCÉE (LDB 51 l.195). Le JET de marche forcée est DIFFÉRÉ : s'il y a une halte de
    // nuit, il ouvre la cascade influençable de la nuit ; sinon (arrivée/interruption) il est roulé
    // d'office ici (pas de halte où le présenter).
    const dayLines: EntreeDuJournal[] = [];
    const marchHeroes: string[] = [];
    if (plan.mode === 'pied') {
      // Décision sur le CUMUL du jour (prior + ce bloc), pas sur ce seul trajet (#340) : la fatigue
      // d'Encombrement s'applique quand le jour franchit le seuil des heures de base (une fois/jour) ;
      // la marche forcée (LDB 51 l.195) recense les héros dès que le cumul dépasse la base, une seule fois par
      // jour calendaire (`marched`) — un seul Test de Résistance par jour, quel que soit le nombre de trajets.
      const totalFoot = prior.foot + hoursToday;
      const crossedFatigue = prior.foot < base - 1e-9 && totalFoot >= base - 1e-9;
      const overBudget = totalFoot > base + 1e-9 && !prior.marched;
      for (const h of party) {
        if (h.dead || h.outOfRencontre) continue;
        if (crossedFatigue) { const fatigue = applyTravelFatigue(h, get().catalogue).map((f) => entreeDeFait(h, f)); dayLines.push(...fatigue); recapDay.lines.push(...recapDe(fatigue)); }
        if (overBudget) marchHeroes.push(h.id);
      }
      if (overBudget && marchHeroes.length) markMarchedToday(get, set, today0);
      if (dayLines.length) set({ party: [...party] });
    }
    log(get, set, dayLines);

    // Journée EN SELLE : `resolveMountedTravelDay` (EDOC 07 l.142-174).
    // `prior.mount` = heures DÉJÀ chevauchées aujourd'hui : l'endurance se compte sur le jour, pas le trajet (#340).
    if (plan.mode === 'monture') resolveMountedTravelDay(get, set, hoursToday, plan.allure ?? 'pas', recapDay, prior.mount);

    // Sous-système OPTIONNEL « Voyage par Étapes » (EDOC 8, parent `voyage-etapes`) : les Étapes que le jour ouvre
    // et clôt ; puis les PÉRIPÉTIES du jour (d'auteur puis table d10 RAW). TOUS les JETS du jour (Activités d'Étape,
    // Exposition de fin d'Étape, Survie/Perception des péripéties) sont des ÉTAPES d'une CASCADE influençable
    // (`purpose:'travelDay'`, Chance/Pacte/Résilience) — plus d'auto-résolution inline. Ordre RAW (l.10)
    // : Météo → activités → péripéties.
    const daySteps = buildTravelDayCascade(get, set, route, marchHeroes, {
      toLabel: to.label, destLabel: to.label,
    }, kmDone, contagion);
    // Récap du SEGMENT posé sur le plan : la cascade suspend le `while`, donc son `recap`/`recapDay`
    // locaux ne survivent pas — `continueTravelDayAfterCascade` les relit depuis `plan.recap`.
    if (recap) set({ travelPlan: { ...get().travelPlan!, recap } });
    if (daySteps.length) {
      jouerLaJournee(get, set, daySteps, { title: t('tf.titreDuJour'), purpose: 'travelDay' }, traverseeCommandee(get()));
      return; // la clôture de la cascade (continueTravelDayAfterCascade) finalise le jour
    }
    // Aucun jet influençable : finalisation immédiate (arrivée / halte de nuit) — comme la cascade le
    // ferait à sa clôture. Chaque journée finalise le segment (halte/arrivée) → une seule itération.
    continueTravelDayAfterCascade(get, set);
    return;
  }
}

/** Reprise au MATIN après la halte de nuit, à la sortie du bilan de la fenêtre `repos`. */
export function continueTravelAfterNight(get: Get, set: Set): void {
  const plan = get().travelPlan;
  if (!plan || plan.interrupted || get().battle) return;
  if (plan.sea) { runSeaDay(get, set); return; } // traversée maritime : la journée suivante est navale
  if (plan.river) { runRiverDays(get, set); return; } // descente fluviale : la journée suivante est fluviale
  runTravelDays(get, set);
}

/**
 * MÉTÉO D'ÉTAPE (#1426) — UNE table par SAISON, DÉRIVÉE de la donnée (`weather.json` : des
 * fourchettes PLATES `{min, max, weather}`, les DEUX bornes authorées), jamais réécrite à la main.
 * Les deux bornes viennent de la rangée : reconstruire la basse par POSITION donnerait deux vérités
 * sur un même jet — la rangée APPLIQUÉE (`step.table.result`) et la ligne AFFICHÉE (`weatherFromRoll`,
 * qui lit les `min` authorés) divergeraient dès qu'une borne est éditée au Codex.
 * La saison choisit la TABLE, jamais un modificateur de dé. Le `mod` de l'étape somme le décalage de la région de la
 * route (`decalageMeteoDeLaRoute`, EDOC 08 l.62-66) et celui d'un événement (`TravelPlan.prochaineMeteo`,
 * EDOC 08 l.230), borné à la table (`clamp: 'plage'`, MyEdO/game#5490) ; la dernière rangée de chaque saison, ouverte
 * en haut, lit le résultat au-delà de la dernière face (EDOC 08 l.230 ; LDB 40 l.89 ; MDG 15 l.235).
 */
const STAGE_WEATHER_KIND = 'etape-meteo';

/** Le décalage `mod` du jet de météo d'étape (EDOC 08 l.62-66, l.230), borné à la table (MyEdO/game#5490) ; rien sans décalage. */
const decalageDeLaMeteo = (mod: number) => (mod === 0 ? {} : { mod, clamp: 'plage' as const });
const STAGE_WEATHER_STEP_ID = 'etape-meteo';
const ETAPE_FIN_KIND = 'etapeFinDEtape';
const stageWeatherTableId = (season: Season): string => `stage-weather-${season}`;

/** Les rangées de la table d'une saison : la fourchette AUTHORÉE de `weather.json`, ouverte par `tableOuverte`, l'id
 *  stable étant la météo. Aucune borne n'est recalculée — c'est ce que `weatherFromRoll` lit pour la ligne montrée. */
export const stageWeatherRows = (entries: readonly (BandeOuverte & { weather: string })[]): TableStepRow[] =>
  tableOuverte(entries).map((r) => ({ id: r.weather, min: r.min, max: r.max }));

/** Les tables de météo par saison — FAMILLE dérivée de `weather` du catalogue lu (#1692) : chaque catalogue a les
 *  siennes, donc une saison ajoutée au Codex a sa table et une saison retirée n'en a plus — pour TOUS les lecteurs, y
 *  compris une cascade reprise d'une sauvegarde, jamais seulement pour celui qui ouvre l'étape. */
const tablesDeMeteo = memoParIdentite((cat: Catalogue) => new Map<string, TableStepDef>(
  collectionDuCatalogue('weather', cat).map((saison) => [stageWeatherTableId(saison.id as Season), {
    label: t('step.stageWeather'),
    die: weatherDie(saison.id, cat),
    rows: stageWeatherRows(saison.entries),
    lines: (die) => [weatherCondition(weatherFromRoll(die, saison.id, cat), cat).label],
  }]),
));

/** La part du trajet `plan` après laquelle s'ouvre l'Étape de rang `index` : l'Étape k couvre les km de k·km/N à
 *  (k+1)·km/N. EDOC 08 l.9 */
const seuilDEtape = (plan: TravelPlan, index: number): number => (index * plan.km) / garanti(plan.etapes, plan.routeId, 'Étapes du trajet');

/** L'Étape de rang `index + 1` du trajet `plan` s'ouvre-t-elle avant `kmFin` km parcourus ? EDOC 08 l.9 */
const etapeSuivanteAtteinte = (plan: TravelPlan, index: number, kmFin: number): boolean =>
  index + 1 < garanti(plan.etapes, plan.routeId, 'Étapes du trajet') && seuilDEtape(plan, index + 1) < kmFin;

/** L'Étape de rang `index` du trajet `plan` finit-elle avant `kmFin` km parcourus : la suivante s'ouvre, ou l'arrivée clôt
 *  la dernière ? EDOC 08 l.9, l.90 */
const finDEtapeAtteinte = (plan: TravelPlan, index: number, kmFin: number): boolean =>
  etapeSuivanteAtteinte(plan, index, kmFin) || (index + 1 === plan.etapes && plan.km - kmFin < 1e-9);

/** La Météo « au début de chaque étape » de rang `index` (EDOC 08 l.50), un jour qui finit à `kmFin` km. Construite quand
 *  l'Étape s'ouvre, elle sert le `mod` du prochain jet qu'un événement des Étapes passées a posé (EDOC 08 l.230). Son
 *  applier ouvre l'Étape et insère ce que son temps commande. */
function etapeDeMeteo(get: Get, index: number, kmFin: number): BuiltCascadeStep[] {
  const { catalogue, travelPlan } = get();
  const plan = garanti(travelPlan, 'etape-meteo', 'trajet en cours');
  const steps: BuiltCascadeStep[] = [];
  pousseSi(steps, tableStep({
    id: `${STAGE_WEATHER_STEP_ID}${suffixeDEtape(index)}`, kind: STAGE_WEATHER_KIND, worldOwner: true, icon: 'voyage/vague',
    label: t('step.stageWeather'),
    table: { tableId: stageWeatherTableId(currentSeason(get().gameTime, catalogue)), ...decalageDeLaMeteo(decalageMeteoDeLaRoute(get().worldMap, plan.routeId) + (plan.prochaineMeteo?.mod ?? 0)) },
    stake: stakeRef('voyage', STAGE_WEATHER_KIND, undefined, catalogue),
    meta: { etape: index, kmFin },
  }));
  return steps;
}

/** Le Test au départ du trajet que porte le profil de voyage de sa route (`etapeOrientation`), aucun sans. EDOC 08 l.27 */
function etapeDOrientation(get: Get): BuiltCascadeStep[] {
  const { catalogue, worldMap, travelPlan } = get();
  const plan = garanti(travelPlan, 'etapeOrientation', 'trajet en cours');
  return profilDeVoyageDeLaRoute(worldMap, plan.routeId, catalogue).orientation
    ? [displayStep({ id: 'etape-orientation', kind: 'etapeOrientation', icon: 'voyage/boussole', label: t('step.stageOrientation'), worldOwner: true })]
    : [];
}

/** La fin de l'Étape de rang `index` (`etapeFinDEtape`), un jour qui finit à `kmFin` km : son applier insère les jets
 *  d'Exposition, puis l'ouverture de l'Étape suivante si le jour l'atteint. EDOC 08 l.90 */
const etapeDeFinDEtape = (index: number, kmFin: number): BuiltCascadeStep =>
  displayStep({ id: `stage-fin${suffixeDEtape(index)}`, kind: ETAPE_FIN_KIND, icon: 'repos/froid', label: t('step.stageFin'), worldOwner: true, meta: { etape: index, kmFin } });

/**
 * La première Étape EDOC que le jour terrestre, `kmFin` km parcourus à son soir, ouvre ou clôt (EDOC 08 l.9) : au départ,
 * le Test qui change le nombre d'Étapes (l.27) puis la Météo de la première (l.50), sinon la fin de l'Étape en cours si
 * la suivante s'ouvre ou si l'arrivée la clôt (l.90). La suite se chaîne pas à pas, chaque ouverture construite quand on
 * l'atteint : l'applier de la Météo de k insère la fin de k si elle est due, celui de la fin de k la Météo de k+1. Un
 * jour qui n'en ouvre aucune ne tire ni Météo, ni Activité, ni Rencontre : celle de l'Étape en cours tient
 * (`meteoQuiTient`). Rien sous la règle `voyage-etapes` éteinte.
 *
 * La Météo est un dé de MONDE sur la table de SA SAISON ; le siège qui possède l'environnement la POSE (« Dés fixés »)
 * ou la voit passer. Ce qui DÉPEND du résultat (Test de Résistance de traversée, postes d'Étape) vit dans son APPLIER.
 */
function etapesDuJour(get: Get, kmFin: number): BuiltCascadeStep[] {
  const { catalogue, travelPlan: plan } = get();
  if (!plan || plan.etapes === undefined || !regle('voyage-etapes', catalogue)) return [];
  const ouvertes = plan.etapesOuvertes ?? 0;
  if (ouvertes === 0) return [...etapeDOrientation(get), ...etapeDeMeteo(get, 0, kmFin)];
  return finDEtapeAtteinte(plan, ouvertes - 1, kmFin) ? [etapeDeFinDEtape(ouvertes - 1, kmFin)] : [];
}

/** La Météo de l'Étape en cours, qui tient le jour où aucune Étape ne s'ouvre : celle du dernier jour clos du trajet,
 *  que la Météo d'une Étape ouverte ce jour remplace. EDOC 08 l.50 */
function meteoQuiTient(plan: TravelPlan): Pick<TravelRecapDay, 'weather'> {
  const weather = plan.log?.[plan.log.length - 1]?.weather;
  return weather ? { weather } : {};
}

/**
 * Construit les ÉTAPES influençables du JOUR terrestre (cascade `purpose:'travelDay'`) — la MISE EN
 * SCÈNE des jets du jour, dans l'ORDRE de résolution RAW (l.10) : les Étapes EDOC que le jour ouvre ou clôt
 * (`etapesDuJour`, jusqu'à `kmFin`, les km parcourus au soir ; `undefined` quand la chaîne de Conduite d'attelage les
 * ouvrira, `finalizeForcedPace`) ; enfin les PÉRIPÉTIES (LDB 51 l.208) — un pas `perilATerre` qui, à sa validation, tire les
 * péripéties d'auteur (d100) puis la table d10 et INSÈRE le jet influençable (Survie/Perception) quand
 * la péripétie en demande un. Le build ne consomme pas d'aléa (les jets vivent dans les étapes / appliers). Renvoie `[]`
 * s'il n'y a AUCUN jet (aucune Étape ni péripétie testable) : l'appelant finalise alors directement.
 */
function buildTravelDayCascade(
  get: Get, set: Set, route: MapRoute, marchHeroes: string[],
  dest: { toLabel: string; destLabel: string }, kmFin: number | undefined, contagion: readonly BuiltCascadeStep[] = [],
): CascadeStep[] {
  const { catalogue } = get();
  const steps: BuiltCascadeStep[] = [];

  if (kmFin !== undefined) steps.push(...etapesDuJour(get, kmFin));
  steps.push(...contagion);

  // PÉRIPÉTIES du jour (LDB 51 l.208) : les péripéties d'AUTEUR (une étape de MONDE par péril), puis
  // le dé de SEUIL (`peripetieSeuilDie`) — un dé de MONDE à table, sur le patron de la météo : le siège
  // qui possède l'environnement le POSE (« Dés fixés ») ou le voit passer. Sa rangée dit « aucune
  // péripétie » ou insère le dé de la table des péripéties (`perilATerreTable`). Ordre des dés : d100
  // d'auteur ×N, dé de seuil, dé de table.
  steps.push(...buildAuthorPerilSteps(route, dest.destLabel, LAND_PERIL_INTERRUPT, get().scene?.id));
  const perilDie = route.perilDie ?? get().worldMap?.params?.perilDie ?? TRAVEL_DEFAULTS.perilDie;
  if (estFaceDeSeuil(perilDie, catalogue)) {
    pousseSi(steps, tableStep({
      id: 'route-peripetie', kind: 'perilATerre', worldOwner: true, icon: 'interface/attention', label: t('step.perilATerre'),
      table: { tableId: perilThresholdTableId(perilDie) },
      stake: stakeRef('voyage', 'route-peripetie', { values: { seuil: perilDie } }, catalogue),
      meta: { destLabel: dest.destLabel, seuil: perilDie },
    }));
  }

  // Contexte du jour relu par la clôture (arrivée/halte, recalculée depuis `plan.kmDone` — posé avant
  // le build sur le chemin synchrone, ou par la chaîne `rythmeForceATerre` sur le chemin différé).
  // La suite différée d'une péripétie qui interrompt s'y posera (`markLandInterrupt`).
  set({ travelPlan: { ...get().travelPlan!, land: {
    toLabel: dest.toLabel, destLabel: dest.destLabel, marchHeroes: [...marchHeroes],
  } } });
  return steps;
}

/** Lignes STRUCTURÉES d'une étape de cascade DÉJÀ committée, phase-taguée (#349, dette 3) — un pas
 *  BATCH déplie ses PARTICIPANTS (chacun porte SA conséquence, `etapePosteEnBande`/`resistanceALaMeteo`) ;
 *  un pas MONO lit `step.outcome`. `phaseOfKind` (`noyau/recapLine.ts`) rattache la ligne à sa phase — `undefined`
 *  pour un `kind` hors catalogue (silencieux). */
export function stepRecapLines(step: CascadeStep): RecapLine[] {
  const phase = phaseOfKind(step.kind);
  const raw = step.participants ? step.participants.flatMap((p) => p.outcome ?? []) : (step.outcome ?? []);
  return phase ? raw.map((l) => ({ ...l, phase })) : raw;
}

/**
 * Clôture de la cascade du jour terrestre (`purpose:'travelDay'`, appelée par le store) : le jour est
 * fini de se JOUER (postes/exposition/péripéties validés) — reste à enchaîner. Roule la marche forcée
 * EAGER si le jour n'aboutit PAS sur une halte de nuit (arrivée/interruption : pas de nuit où la
 * présenter), sinon la DIFFÈRE à la cascade de nuit (`travelMarch`). Puis : interruption (péripétie) →
 * recap `interrupted` + suite différée ; arrivée au lieu (`arriverAuLieu`) ; sinon → halte de nuit (`ouvrirLeRepos`).
 * Efface le contexte transitoire du jour. Renvoie `true` (le segment est toujours clos ici).
 * `done` : la cascade `travelDay` FINALISÉE (`dispatchCascadeDone`, `combatSlice.ts`) — ses étapes
 * committées portent les lignes de récap phase-taguées (#349) ; absente quand `buildTravelDayCascade`
 * n'a produit AUCUNE étape (la météo/hors-cascade a déjà été poussée directement sur `recapDay.lines`).
 */
export function continueTravelDayAfterCascade(get: Get, set: Set, done?: PendingCascade): boolean {
  const plan = get().travelPlan;
  if (!plan) return true;
  const worldMap = get().worldMap;
  const route = worldMap?.routes.find((r) => r.id === plan.routeId);
  const ctx = plan.land;
  const recap = plan.recap;
  const recapDay = recap?.days[recap.days.length - 1];
  // Récap du jour : les lignes des étapes de la cascade close (météo/hors-cascade déjà poussées au
  // build, cf. `buildTravelDayCascade`) — phase-taguées via le catalogue partagé (dette 3).
  if (recapDay && done) recapDay.lines.push(...done.participants.flatMap(stepRecapLines));
  // Attelage FORCÉ conducteur JOUEUR (#270) : le temps a avancé à la fin de la chaîne de Conduite.
  const fp = ctx?.forcedPaceResult;
  if (fp) {
    const kmDone = Math.min(plan.km, plan.kmDone + fp.km);
    set({ travelPlan: { ...get().travelPlan!, kmDone } });
    if (fp.vehicleLame) set({ travelPlan: { ...get().travelPlan!, vehicleLame: true } });
    if (fp.vehicleOut) {
      set({ travelPlan: { ...get().travelPlan!, mode: 'pied', allure: undefined } });
      log(get, set, [ligneDeTexte(t('tf.vehiculeHorsDUsage'))]);
      recapDay?.lines.push({ entree: ligneDeTexte(t('tf.vehiculeHorsDUsage'), { ton: 'echec' }) });
    }
    if (recapDay) { recapDay.kmTo = get().travelPlan?.kmDone ?? recapDay.kmTo; recapDay.hours = fp.hours; }
  }
  // Arrivée recalculée depuis `plan.kmDone` À JOUR (posé au build sur le chemin synchrone, ci-dessus
  // sur le chemin différé) — source UNIQUE, sans champ `LandDayContext.arrived` figé au build.
  const arrived = (get().travelPlan?.km ?? 0) - (get().travelPlan?.kmDone ?? 0) < 1e-9;
  // Chaque sortie du jour (interruption, arrivée, halte) part avec ses événements rangés (#4005).
  if (recapDay) rangerLesEvenements(get, set, recapDay);
  // Le Plein air réussi de l'Étape en cours dispense chacune de ses nuits. EDOC 08 l.141
  const etape = get().travelPlan!.stage;
  if (recapDay && etape && dispenseParLePleinAir(etape)) recapDay.pleinAir = true;
  const interrompu = get().travelPlan!.interrupted;

  // Efface le contexte transitoire du jour (l'Étape en cours, elle, tient jusqu'à la suivante) ; le `recap` d'un jour
  // INTERROMPU reste jusqu'à `reprendreLeVoyage`, qui le clôt au log (#2533, 2026-10-09 01:51).
  set({ travelPlan: { ...get().travelPlan!, land: undefined, ...(interrompu ? {} : { recap: undefined }) } });

  // Marche forcée du jour (LDB 51 l.195) : DIFFÉRÉE à la nuit si halte ; sinon roulée EAGER (arrivée/interruption).
  const rollMarchEager = () => {
    for (const id of ctx?.marchHeroes ?? []) {
      const h = get().party.find((x) => x.id === id);
      if (!h) continue;
      const r = forcedMarchTest(h, battleRng(), get().catalogue);
      if (r) { log(get, set, [r.entree]); recapDay?.entries?.push({ actorId: id, icon: 'voyage/a-pied', label: t('step.marcheForcee'), d: r.d, issue: [ligneDeTexte(r.gained ? t('tf.fragmentExtenue', { n: r.gained }) : t('tf.tientLAllure'))], tone: r.gained ? 'echec' : 'reussite' }); }
    }
    set({ party: [...get().party] });
  };

  // INTERRUPTION (une péripétie, sa suite différée ; une scène quittée en route) : le voyage s'arrête sur le récit.
  if (interrompu) {
    rollMarchEager();
    finishRecap(get, set, recap, 'interrupted', ctx?.interrupt);
    return true;
  }
  if (!route || !ctx) { set({ travelPlan: null }); return true; }

  if (arrived) {
    rollMarchEager();
    // Durée RÉELLE du voyage — CAPTURÉE avant que `travelPlan` ne soit remis à `null`.
    const dureeMin = get().gameTime - garanti(plan.departAt, plan.routeId, 'départ du voyage');
    const atStart = get().travelPlan?.diseasesAtStart ?? [];
    set({ travelPlan: null });
    const care = [...travelArrivalCare(get, set), ...declareArrivalDiseases(get, set, atStart)];
    if (recapDay) recapDay.lines.push(...recapDe(care));
    log(get, set, [ligneDeTexte(t('tf.arrivee', { to: ctx.toLabel })), ...care]);
    finishRecap(get, set, recap, 'arrived', undefined, dureeMin);
    arriverAuLieu(get, set, garanti(placeById(get().worldMap!, plan.toPlaceId), plan.toPlaceId, 'lieu d’arrivée'));
    return true;
  }
  // Nuit en route : HALTE — fenêtre `repos` (auberge de relais si la route en a, sinon campement). Le
  // voyage se suspend ; la sortie du bilan reprend la route au matin. La MARCHE FORCÉE du jour
  // ouvre la cascade de la nuit (influençable) via `travelMarch` — pas de roulé eager ici.
  const travelDay: TravelRecapDay | undefined = recapDay ? { ...recapDay, lines: [...recapDay.lines], entries: [...(recapDay.entries ?? [])] } : undefined;
  openRouteHalt(get, set, route, ctx.marchHeroes, travelDay);
  return true;
}

// ── PÉRIPÉTIES du jour terrestre (cascade `travelDay`, LDB 51 l.208-221) : deux dés de MONDE à table.
//    Le dé de SEUIL (`perilATerre`) insère le dé de la TABLE (`perilATerreTable`), dont l'applier résout
//    les kinds sans jet joueur et INSÈRE le jet influençable (Survie « éreintant » / Perception
//    « attaque ») quand la péripétie en demande un.

/** LDB 51 l.208-221 */
const peripetiesDe = (cat: Catalogue) => {
  const document: PorteurDeDe & { readonly tirageQuotidien: PorteurDeDe; readonly entries: EntreeDuDataset<'peripeties'>[] } = cat['peripeties.json'];
  return garanti(document, 'peripeties.json', 'document des péripéties de voyage');
};

const estFaceDeSeuil = (face: number, cat: Catalogue): boolean =>
  Number.isInteger(face) && face >= 1 && face <= facesDuDe(deDeLaTableTiree(peripetiesDe(cat).tirageQuotidien));
const perilThresholdTableId = (face: number) => `land-peril-seuil-${face}`;

/** Les rangées du dé de seuil à `faces` faces pour la face `face` : celle qui fait survenir l'événement, et les autres. */
function perilThresholdRows(face: number, faces: number): TableStepRow[] {
  return [
    ...(face > 1 ? [{ id: 'aucune-avant', min: 1, max: face - 1, label: t('tf.sansPeril') }] : []),
    { id: 'peripetie', min: face, max: face, label: t('tf.evenementDePeril') },
    ...(face < faces ? [{ id: 'aucune-apres', min: face + 1, max: faces, label: t('tf.sansPeril') }] : []),
  ];
}

/** Les tables du dé de seuil, une par face — FAMILLE dérivée de `peripeties` (son `tirageQuotidien`). */
const tablesDeSeuil = memoParIdentite((cat: Catalogue) => {
  if (!cat['peripeties.json']) return new Map<string, TableStepDef>();
  const die = deDeLaTableTiree(peripetiesDe(cat).tirageQuotidien);
  const faces = facesDuDe(die);
  return new Map<string, TableStepDef>(Array.from({ length: faces }, (_, i) => i + 1).map((face) => [perilThresholdTableId(face), {
    label: t('step.perilATerre'),
    die,
    rows: perilThresholdRows(face, faces),
    lines: (roll: number) => [roll === face ? t('tf.evenementDePeril') : t('tf.sansPeril')],
  }]));
});

const PERIL_TABLE_ID = 'route-peripetie-table';

/** La table des péripéties — FAMILLE dérivée de `peripeties` (éditable au Codex) : une rangée par
 *  entrée, son `roll` pour fourchette, son id pour clé. */
const tableDesPeripeties = memoParIdentite((cat: Catalogue) => {
  const tables = new Map<string, TableStepDef>();
  if (!cat['peripeties.json']) return tables;
  const doc = peripetiesDe(cat);
  tables.set(PERIL_TABLE_ID, {
    label: t('step.perilATerreTable'),
    die: deDeLaTableTiree(doc),
    rows: doc.entries.map((p) => ({ id: p.id, min: p.roll, max: p.roll, label: p.label })),
    lines: (roll) => {
      const p = doc.entries.find((x) => x.roll === roll);
      return p ? [t('tf.tableDePeril', { label: p.label, text: p.desc })] : [];
    },
    entryCategory: 'peripeties',
  });
  return tables;
});

/** Pose l'INTERRUPTION du jour sur le contexte terrestre (relue par `continueTravelDayAfterCascade`). */
function markLandInterrupt(get: Get, set: Set, then: TravelThen, destLabel: string): EntreeDuJournal[] {
  const plan = get().travelPlan;
  if (plan?.land) {
    // EDOC 08 l.157.
    const interrupt: TravelThen = then.kind === 'ambush' && !then.noSurprise && groupeAuxAguets(plan.stage)
      ? { ...then, noSurprise: 'groupe' } : then;
    set({ travelPlan: { ...plan, interrupted: true, land: { ...plan.land, interrupt } } });
  }
  return [ligneDeTexte(t('tf.voyageInterrompu', { to: destLabel }))];
}

/** Le groupe tombe dans l'embuscade de la route `route` : l'interruption du jour (`markLandInterrupt`), dont la garde du
 *  groupe relève la surprise ; une route sans embuscade configurée le dit. LDB 51 l.221 ; EDOC 08 l.227 */
export function tomberDansLEmbuscade(get: Get, set: Set, route: MapRoute, destLabel: string): EntreeDuJournal[] {
  const ambush = route.ambush;
  if (!ambush?.scene.id || !ambush.encounter) return [ligneDeTexte(t('tf.sansEmbuscade'))];
  return markLandInterrupt(get, set, { kind: 'ambush', scene: ambush.scene.id, entry: ambush.entry, encounter: ambush.encounter, noSurprise: false }, destLabel);
}

/**
 * Applique la journée EN SELLE (EDOC 07 l.142-146) : le moteur PUR `resolveMountedDay` rend la fatigue
 * des bêtes et les Incidents de monte ; ici on APPLIQUE — chute du cavalier (Dégâts de Chute, brique
 * `applyFall`, ouverte à la porte par `ouvrirChute`), état persistant sur la Possession (`mountInjury`, SOCLE POSSESSIONS #617/#618), bête
 * morte/condamnée marquée `destroyed`. La route se dégrade à pied en tête de la journée suivante (`runTravelDays`).
 */
function resolveMountedTravelDay(get: Get, set: Set, hoursToday: number, allure: Allure, day: TravelRecapDay, priorHours = 0): void {
  const outcomes = resolveMountedDay(partyMounts(get().party, get().possessions, get().catalogue), hoursToday, allure, battleRng(), priorHours, get().catalogue);
  const lines: EntreeDuJournal[] = [];
  const injuries = new Map<string, MountInjury>();
  const abandoned = new Set<string>();
  const chutes: { hero: Combatant; metres: number }[] = [];
  for (const o of outcomes) {
    lines.push(...o.lines.map((l) => ligneDeTexte(l)));
    for (const mt of o.tests) {
      day.entries!.push({ actorId: o.mount.hero.id, icon: 'voyage/en-selle', label: mt.label, d: mt, issue: [ligneDeTexte(mt.success ? t('tf.tientLAllure') : t('tf.flanche'))], tone: mt.success ? 'reussite' : 'echec' });
    }
    for (const inc of o.incidents) {
      if (inc.riderTest) {
        day.entries!.push({
          actorId: o.mount.hero.id, icon: 'voyage/en-selle', label: t('tf.incidentDeMonture', { incident: inc.entry.label }), d: inc.riderTest,
          issue: [ligneDeTexte(inc.riderTest.success ? t('tf.resteEnSelle') : t('tf.chuteDeSelle'))], tone: inc.riderTest.success ? 'reussite' : 'echec',
        });
      }
      // Chute de selle (2 mètres, EDOC 07 l.167/l.174) — Dégâts de Chute (LDB 15) via la brique partagée.
      // Le 1d10 passe par la PORTE (#1508) : une étape à dé nu du cavalier, appendue à la journée en
      // cours ; ce qu'il encaisse se dit à la résolution de son dé. Servies APRÈS la boucle, comme les
      // blessures de monture : la journée finit de se composer avant qu'une fenêtre ne s'ouvre.
      if (inc.riderFallM) chutes.push({ hero: o.mount.hero, metres: inc.riderFallM });
      if (inc.injury) injuries.set(o.mount.possession.uid, inc.injury);
    }
    // Bête morte (poussée jusqu'à la mort, l.146) ou Patte brisée (« peu d'espoir qu'elle y survive »,
    // l.163) : marquée `destroyed` — abandonnée sur la route.
    const injury = injuries.get(o.mount.possession.uid) ?? o.mount.possession.mountInjury;
    if (o.dead || injury === 'patte-brisee') {
      abandoned.add(o.mount.possession.uid);
      lines.push(ligneDeTexte(t('tf.montureAbandonnee', { name: nomDe(o.mount.hero), mount: possessionLabel(o.mount.possession, get().catalogue) })));
    }
  }
  if (injuries.size || abandoned.size) {
    set({
      possessions: get().possessions.map((p) => {
        if (abandoned.has(p.uid)) return { ...p, destroyed: true };
        if (p.nature === 'bete' && injuries.has(p.uid)) return { ...p, mountInjury: injuries.get(p.uid) };
        return p;
      }),
    });
  }
  log(get, set, lines);
  day.lines.push(...recapDe(lines));
  for (const c of chutes) ouvrirChute(set, c.hero, c.metres);
}

/** Issue d'une journée d'attelage FORCÉ (collectée puis journalisée par l'appelant). */
interface ForcedPaceDayResult {
  km: number;
  hours: number;
  lines: EntreeDuJournal[];
  entries: NonNullable<TravelRecapDay['entries']>;
  /** Cassé/Accident ou coque à 0 Blessure : véhicule hors d'usage. */
  vehicleOut: boolean;
  /** Endommagé : au pas jusqu'à réparation (EDOC 07 l.278-280). */
  vehicleLame: boolean;
}

/** Les bêtes de l'attelage telles que le résolveur pur les attend : `draft.count` pions du MÊME profil
 *  (`montures.json`), dont le Bonus d'Endurance dérive de l'Endurance du profil (réducteur des Blessures
 *  de `EDOC 07 l.253`). SOURCE UNIQUE des deux surfaces de l'allure forcée. */
function draftAnimals(count: number, endurance: number): ForcedPaceAnimal[] {
  return Array.from({ length: count }, () => ({ valeurResistance: endurance, be: bonus(endurance) }));
}

/** Journal des bêtes de l'attelage après l'échec du conducteur — SURFACE UNIQUE des deux surfaces (repli
 *  synchrone et cascade joueur). Les bêtes de l'attelage n'ont AUCUNE rangée dédiée (transport sans
 *  identité) : le journal PORTE seul leur jet et l'aggravation de `EDOC 07 l.253`. */
function forcedPaceBeastLines(animaux: ForcedPaceAnimalOutcome[]): EntreeDuJournal[] {
  const out: EntreeDuJournal[] = [];
  for (const a of animaux) {
    const r = a.resistance;
    out.push({ sorte: 'jet', camp: campDuJet(null, { teste: RESISTANCE_DE_LA_BETE, difficulte: DIFFICULTE_DE_LA_BETE }, r), reussi: r.success, contexte: { id: 'beteExtenuee' } });
    if (a.etats.length > 1) out.push(ligneDeTexte(t('tf.betesEpuiseesPlus')));
    if (a.blessures) out.push(ligneDeTexte(t('tf.betesBlessees', { n: a.blessures })));
  }
  return out;
}

/**
 * Journée d'attelage FORCÉ au pas de course (EDOC 07 l.229) : « Le conducteur doit effectuer un Test de
 * Conduite d'attelage Intermédiaire (+0) tous les kilomètres, avec une pénalité de -10 par kilomètre déjà
 * parcouru au pas de course. En cas d'échec, les animaux repasseront au pas, et chacun doit réussir un
 * Test de Résistance Intermédiaire (+0) ou acquérir un État Exténué. » Un Échec Stupéfiant (-6 DR) du
 * conducteur exige un jet sur le Tableau des Problèmes de véhicule (EDOC 07 l.253). Le conducteur = le
 * meilleur héros en Conduite d'attelage, soutenu (LDB 12). Après un échec, le reste de la journée se fait
 * à la cadence de base du transport (les bêtes soufflent — le galop ne reprend pas le même jour).
 */
function forcedPaceDay(get: Get, set: Set, kmLeft: number, driver: NonNullable<ReturnType<typeof forcedPaceDriver>>): ForcedPaceDayResult {
  const plan = get().travelPlan!;
  const veh = vehicleTravel(plan.mode, get().catalogue)!;
  const draft = mountProfileById(veh.draft!.montureId, get().catalogue)!;
  const gallopKmh = draft.m * ALLURE_KMH_PER_M.galop; // vitesse au pas de course = M de l'attelage × 3 (l.140)
  const walkKmh = veh.movement;
  const out: ForcedPaceDayResult = { km: 0, hours: 0, lines: [], entries: [], vehicleOut: false, vehicleLame: false };
  const driverLine = supportSplit(driver.value, driver.support); // base RÉELLE du conducteur + sa ligne de Soutien
  let galloped = 0;
  while (out.hours < plan.hoursPerDay - 1e-9 && out.km < kmLeft - 1e-9) {
    // SOURCE UNIQUE du kilomètre : `forcedPaceCheck` roule le conducteur (pénalité en MODIFICATEUR de
    // `rollTest`, dont la politique de clamp est la seule) puis, à son échec, chaque bête avec
    // l'aggravation de l.253. Ce chemin et la cascade joueur lisent le MÊME résolveur.
    const res = forcedPaceCheck({
      valeurConduite: driver.value,
      soutienConduite: driver.support,
      jetConduite: { porteur: driver.actor.id, teste: CONDUITE_D_ATTELAGE },
      kmDejaCourus: galloped,
      animaux: draftAnimals(veh.draft!.count, draft.e),
      rng: battleRng(),
    });
    const gallopMod = res.ligne;
    const roll = res.conduite;
    if (roll.success) {
      out.km += 1;
      galloped += 1;
      out.hours += 1 / gallopKmh;
      continue;
    }
    const stupefiant = roll.sl <= -seuilsDesPaliers(coeurDeLaPartie(get().catalogue)).stupefiant; // EDOC 07 l.253 ; CRB 024 l.108
    out.entries.push({
      actorId: driver.actor.id, icon: 'voyage/charrette', label: 'Conduite d’attelage (allure forcée)',
      // La rangée du récap NOMME ce qui compose la valeur : le Soutien des passagers (LDB 12, fondu
      // dans `driver.value`) et les crans déjà avalés au pas de course.
      d: testDetail('Conduite d’attelage', driverLine.base, roll, DIFFICULTE_DE_L_ALLURE_FORCEE,
        [...driverLine.mods, ...(gallopMod ? [gallopMod] : [])]),
      issue: [ligneDeTexte(stupefiant ? t('tf.marcheForceeStupefiante') : t('tf.marcheForceeRetourAuPas'))], tone: 'echec',
    });
    // Le jet est porté par `day.entries` du même jour (#295 Lot 5) ; la ligne ne garde que le verdict.
    out.lines.push(ligneDeTexte(t('tf.marcheForceeRatee', { name: nomDe(driver.actor), stupefiant: stupefiant ? t('tf.fragmentStupefiant') : '' })));
    out.lines.push(...forcedPaceBeastLines(res.animaux));
    if (stupefiant) {
      const pb = applyVehicleProblemToTravel(get, set, out);
      out.vehicleOut = pb.vehicleOut;
      out.vehicleLame = pb.vehicleLame;
    }
    // Reste de la journée à la cadence de base du transport (au pas si Endommagé — même vitesse LDB).
    if (!out.vehicleOut) {
      const remaining = Math.min(plan.hoursPerDay - out.hours, Math.max(0, kmLeft - out.km) / walkKmh);
      out.km += remaining * walkKmh;
      out.hours += remaining;
    }
    break; // plus de galop aujourd'hui
  }
  out.km = Math.min(out.km, kmLeft);
  return out;
}

/**
 * Tire et APPLIQUE un Problème de véhicule au trajet (déclenché AU PAS DE COURSE, EDOC 07 l.253) :
 * `applyVehicleProblem` (Dégâts à la coque) + Dégâts aux OCCUPANTS en `GameOp` (`occupantOps`). Le
 * véhicule allant plus vite que la marche : « Incontrôlable » non maîtrisé → Accident (l.284) et
 * « Cassé » se traite comme un Accident (l.276) — le remap se fait AVANT d'appliquer les Dégâts.
 */
function applyVehicleProblemToTravel(get: Get, set: Set, out: Pick<ForcedPaceDayResult, 'lines' | 'entries'>): { vehicleOut: boolean; vehicleLame: boolean } {
  const vehicle = get().travelPlan?.vehicle;
  if (!vehicle) return { vehicleOut: false, vehicleLame: false }; // garde : coque toujours créée en allure forcée
  const roll = rollDice(vehicleProblemDie(get().catalogue), battleRng());
  let entry = rollVehicleProblem(roll, get().catalogue);
  if (entry.id === 'incontrolable') {
    // EDOC 07 l.284, l.286 ; LDB 09 l.30.
    const driver = forcedPaceDriver(get);
    out.lines.push(ligneDeTexte(t('tf.ennuiDeVehicule', { label: entry.label })));
    if (driver) {
      const rt = rollTest({ porteur: driver.actor.id, teste: CONDUITE_D_ATTELAGE }, driver.value, DIFFICULTE_DE_REPRISE, battleRng(), 0, undefined, get().catalogue, driver.support?.avantage);
      // Repli IA/synchrone (`forcedPaceDay`) : aucune rangée nulle part pour ce jet — le journal est
      // la SEULE surface.
      out.lines.push(entreeDeRepriseDeControle(driver.actor, rt));
      if (rt.success) return { vehicleOut: false, vehicleLame: false };
    } else out.lines.push(ligneDeTexte(t('tf.sansConducteur')));
    entry = rollVehicleProblem(96, get().catalogue); // 96-00 = Accident (table verbatim)
  } else if (entry.id === 'casse') {
    // « Si le véhicule se déplaçait plus vite que la marche, traitez ce résultat comme un Accident » (l.276).
    out.lines.push(ligneDeTexte(t('tf.accidentDeVehicule', { label: entry.label })));
    entry = rollVehicleProblem(96, get().catalogue);
  }
  return applyVehicleProblemEffects(get, set, entry, out.lines);
}

/** Dégâts d'un Problème de véhicule DÉJÀ tranché (Cassé/Accident remappés le cas échéant) — coque
 *  (`applyVehicleProblem`) + occupants (`occupantOps`). Partagé par le chemin synchrone
 *  (`applyVehicleProblemToTravel`, conducteur IA) et la chaîne cascade `rythmeForceATerre`/
 *  `rythmeForceATerreControle` (conducteur JOUEUR, #270) — SOURCE UNIQUE des Dégâts. */
function applyVehicleProblemEffects(get: Get, set: Set, entry: ReturnType<typeof rollVehicleProblem>, lines: EntreeDuJournal[]): { vehicleOut: boolean; vehicleLame: boolean } {
  const vehicle = get().travelPlan?.vehicle;
  if (!vehicle) return { vehicleOut: false, vehicleLame: false };
  const r = applyVehicleProblem(vehicle, entry.min, battleRng(), get().forgerUnId, get().catalogue);
  lines.push(...r.lines);
  // Dégâts aux occupants (Cassé : 1 Blessure ignorant BE et PA ; Accident : 2d10 − BE − PA, min 1) —
  // langue unique GameOp, portée par la table (`occupantOps`).
  if (r.entry.occupantOps?.length) {
    const opLines: EntreeDuJournal[] = [];
    for (const h of get().party) {
      if (h.dead || h.outOfRencontre) continue;
      opLines.push(...applyOps(h, r.entry.occupantOps, { idNeuf: get().forgerUnId, rng: battleRng(), auteurId: null, catalogue: get().catalogue }));
    }
    set({ party: [...get().party] });
    lines.push(...opLines);
  }
  if (r.entry.id === 'endommage') return { vehicleOut: false, vehicleLame: true };
  return { vehicleOut: r.entry.id === 'accident' || vehicle.wounds.current <= 0, vehicleLame: false };
}

/** Ce que teste le conducteur d'un attelage forcé. EDOC 07 l.229 */
const CONDUITE_D_ATTELAGE: TestDesigne = { skill: { id: 'conduite-d-attelage' } };
/** La Difficulté de la reprise de contrôle d'un attelage incontrôlable. EDOC 07 l.284 */
const DIFFICULTE_DE_REPRISE: Difficulty = 'intermediaire';

/** L'entrée de la reprise de contrôle de `conducteur`, résolue sans fenêtre : le journal est sa seule surface. */
function entreeDeRepriseDeControle(conducteur: Combatant, jet: TestResult): EntreeDuJournal {
  return {
    sorte: 'jet', camp: campDuJet(nomDe(conducteur), { teste: CONDUITE_D_ATTELAGE, difficulte: DIFFICULTE_DE_REPRISE }, jet),
    reussi: jet.success, contexte: { id: 'repriseDeControle' },
  };
}

/** Le CONDUCTEUR d'un attelage forcé et son Soutien (`LDB 12 l.189` : « le Personnage qui possède la
 *  plus forte chance de réussite lance les dés. Chaque Personnage qui apporte son soutien octroie un
 *  bonus de +10 au Test ») — les passagers d'un même véhicule sont adjacents (l.196) et la Conduite
 *  d'attelage n'est pas un Test de résistance (l.197). SOURCE UNIQUE : le km courant, le km SUIVANT et
 *  la reprise de contrôle désignent le conducteur par CETTE fonction, jamais par une valeur figée. */
function forcedPaceDriver(get: Get) {
  return partyAssisted(get().party, CONDUITE_D_ATTELAGE, undefined, undefined, get().catalogue);
}

/** Construit l'ÉTAPE-JET de Conduite d'attelage au kilomètre COURANT (#270, conducteur JOUEUR) — pénalité
 *  d'allure forcée (`EDOC 07 l.229`), DÉJÀ fondue dans la valeur jetée et déclarée en `dansLaValeur` :
 *  elle compte UNE fois (chip nommée + cible), jamais deux. `meta` porte l'accumulateur (km/heures déjà
 *  acquis) relu par l'applier pour chaîner le km SUIVANT (`insert`) ou finaliser (`finalizeForcedPace`). */
function buildForcedPaceStep(driver: { actor: Combatant; value: number; support?: SupportDetail }, kmLeft: number, galloped: number, km: number, hours: number, catalogue: Catalogue): BuiltCascadeStep | undefined {
  const penalty = ligneAllureForcee(galloped); // l.229, SOURCE UNIQUE avec le résolveur pur
  return monoStep({
    id: `land-forced-${galloped}`, kind: 'rythmeForceATerre', actor: driver.actor, icon: 'voyage/charrette',
    label: t('step.conduiteForcee'), rollLabel: 'Conduite d’attelage',
    difficulty: DIFFICULTE_DE_L_ALLURE_FORCEE,
    stake: stakeRef('voyage', 'route-allure-forcee', undefined, catalogue),
    ligne: {
      test: { skill: { id: 'conduite-d-attelage' } }, valeur: driver.value + (penalty?.value ?? 0), soutien: driver.support,
      ...(penalty ? { dansLaValeur: [penalty] } : {}),
    },
    meta: { kmLeft, galloped, km, hours },
  }, catalogue);
}

/** LDB 20 l.206 ; EDOC 09 l.21 */
function avancerLeTrajetTerrestre(get: Get, set: Set, minutes: number): BuiltCascadeStep[] {
  const voyageurs = [...porteursABord(get, set).filter(({ id }) => id !== WORLD_STEP_OWNER), ...porteursDesBetes(get, set)];
  const dus = calculerLesTestsDExposition(get, set, minutes, [voyageurs], incubationPendantLeVoyage(get));
  get().avancerLHorloge(minutes);
  return bandesDeContagion(get, set, dus);
}

/** Clôt la chaîne de Conduite d'attelage du jour : les km acquis, puis les Étapes que le jour ouvre et clôt
 *  (`etapesDuJour`) et la contagion de la route. */
function finalizeForcedPace(get: Get, set: Set, result: NonNullable<LandDayContext['forcedPaceResult']>, lines: EntreeDuJournal[]) {
  const plan = get().travelPlan;
  const land = plan?.land;
  const applique: Applique = lines;
  if (!plan || !land) return { applique };
  set({ travelPlan: { ...plan, land: { ...land, forcedPaceResult: result } } });
  const etapes = etapesDuJour(get, Math.min(plan.km, plan.kmDone + result.km));
  return { applique, insert: [...etapes, ...avancerLeTrajetTerrestre(get, set, Math.round(result.hours * 60))] };
}

/** Clés `<idPorteur>|<idMaladie>` des maladies portées par le groupe et ses bêtes — empreinte de départ d'un trajet. */
const diseaseKeys = (porteurs: Combatant[]): string[] =>
  porteurs.flatMap((h) => (h.diseases ?? []).map((d) => cleDeMaladieDeVoyage(h.id, d.id)));

/**
 * PHASE D'ARRIVÉE, volet maladies — EDOC 09 l.21. Toute maladie encore en INCUBATION qui n'était pas
 * portée au départ (`plan.diseasesAtStart`) a été contractée sur la route : elle se déclare ici, par la
 * bascule unique `declareDisease`. Kind-agnostique — aucune maladie n'est nommée.
 */
function declareArrivalDiseases(get: Get, set: Set, atStart: string[]): EntreeDuJournal[] {
  const avant = new Set(atStart);
  const lines: EntreeDuJournal[] = [];
  for (const h of [...get().party, ...betesHorsRencontre(get())]) {
    for (const dz of h.diseases ?? []) {
      if (dz.phase !== 'incubation' || avant.has(cleDeMaladieDeVoyage(h.id, dz.id))) continue;
      lines.push(...declareDisease(h, dz, battleRng(), get().catalogue));
    }
  }
  if (lines.length) set(touchActors(get()));
  return lines;
}

/**
 * Soins de l'ARRIVÉE au relais : le maréchal-ferrant remplace le fer (EDOC 07 l.167), la sellerie est
 * réparée (l.174), la bête boiteuse est laissée aux bons soins de l'étape. EDOC 07 l.167/174 — silence
 * sur coût/durée, valeur maison : on les résout gratuitement à l'arrivée (Patte brisée, elle, a coûté
 * la bête en route).
 */
function travelArrivalCare(get: Get, set: Set): EntreeDuJournal[] {
  const lines: EntreeDuJournal[] = [];
  const heroById = new Map(get().party.map((h) => [h.id, h]));
  let touched = false;
  const possessions = get().possessions.map((p) => {
    const eff = p.nature === 'bete' ? mountIncidentEffects(p.mountInjury, get().catalogue) : undefined;
    const h = heroById.get(p.ownerId);
    if (!eff || eff.notHealedByCare || !h || p.location.kind !== 'avec-son-proprietaire') return p; // séquelle hors de portée des soins d'étape (Patte brisée), ou bête hors du groupe
    lines.push(ligneDeTexte(t('tf.montureSoignee', { mount: possessionLabel(p, get().catalogue), owner: nomDe(h), soin: t(eff.preventsMount ? 'tf.montureGuerie' : 'tf.vehiculeRepare') })));
    touched = true;
    return { ...p, mountInjury: undefined };
  });
  if (touched) set({ possessions });
  return lines;
}

/** LDB 51 l.215 */
function applyEreintant(get: Get, set: Set, avant: EntreeDuJournal[] = []) {
  const party = get().party;
  const lines: EntreeDuJournal[] = [];
  for (const h of party) {
    if (h.dead) continue;
    addCondition(h, 'extenue', 1, undefined, undefined, undefined, undefined, undefined, undefined, undefined, get().catalogue);
    lines.push(ligneDeTexte(t('tf.detourEpuise', { name: nomDe(h) })));
  }
  set({ party: [...party] });
  const insert = avancerLeTrajetTerrestre(get, set, MINUTES_PER_DAY);
  // Le jour de retard NE roule PAS l'entretien en eager (sinon Faim avant le repas de la halte) :
  // ce franchissement supplémentaire est décompté dans la cascade de nuit (`buildNightCascade`), qui
  // couvre tous les jours écoulés depuis `lastUpkeepDay` — donc ce détour aussi (non nourri : pas de repas ce jour-là).
  lines.push(ligneDeTexte(t('tf.jourDeDetour')));
  log(get, set, lines);
  return { applique: [...avant, ...lines], insert };
}

/** Pourquoi la carte du monde ne s'ouvre pas : en combat, sans carte, ou le groupe ni à un lieu ni en route ; `null`
 *  sinon. Verdict de `ouvrirLaCarte`, de l'effet `openWorldMap` et du geste d'exploration (`gestesSansScene`). PUR. */
export function refusDOuvrirLaCarte(s: Pick<Jeu, 'battle' | 'worldMap' | 'travelPlan' | 'compagnies' | 'compagnieDuGroupe'>): string | null {
  return refusEnCombat('carte.refus.enCombat')(s)
    ?? (!s.worldMap ? t('carte.refus.sansCarte') : positionDuGroupe(s) || s.travelPlan ? null : t('carte.refus.horsDesLieux'));
}

export function creerActionsDuVoyage(get: Get, set: Set) {
  return {
    ouvrirLaCarte: () => { if (!refusDOuvrirLaCarte(get())) set({ worldMapOpen: true }); },
    partirEnVoyage: (routeId, modeDeVoyage, opts) => partirEnVoyage(get, set, routeId, modeDeVoyage, opts),
    reprendreLeVoyage: () => reprendreLeVoyage(get, set),
    fixerLaCadence: (cadence) => { const p = get().travelPlan; if (p) set({ travelPlan: { ...p, orders: { ...(p.orders ?? DEFAULT_VOYAGE_ORDERS), cadence } } }); },
  } satisfies FabriqueDuNoyau;
}

/** La validation de la porte de départ : attendre l'aube (`attendreLAube`). */
export function validationsDuVoyage(get: Get, set: Set) {
  return { depart: () => attendreLAube(get, set) } satisfies Partial<ValidationsDeFenetre>;
}

/** Les sorties des fenêtres du voyage (`fenetreFermer`). */
export function sortiesDuVoyage(get: Get, set: Set) {
  return {
    carteDuMonde: () => set({ worldMapOpen: false }),
    depart: () => set({ pendingDeparture: null }),
    /** Acquitte le récit de voyage : une suite différée (`recap.then`) se joue ICI, et
     *  `reprendreLeVoyage` refuse tant que le récit n'est pas acquitté. */
    recitDeVoyage: () => {
      const recap = get().travelRecap;
      set({ travelRecap: null });
      const then = recap?.then;
      if (!then || get().battle) return;
      if (then.kind === 'effects') {
        jouerFlowEntier(applyEffectsLoot(get, set, then.effects, t('eff.titreDeDecouverte'))); // trouvaille d'étape de voyage → fenêtre aussi
      } else {
        get().quitterLaScene(then.scene, then.entry);
        get().lancerLeCombat(then.encounter, undefined, { noSurprise: then.noSurprise });
        // Vol terrestre (#327) : cette embuscade terrestre met la cargaison du convoi en jeu — la
        // perte GRADUÉE se dénoue au teardown de combat. Posé APRÈS lancerLeCombat (le reset `combatStart`
        // n'efface donc pas le marqueur).
        if (get().battle) set({ cargoRaid: true });
      }
    },
  } satisfies Partial<SortiesDeFenetre>;
}

/** Les genres d'étape que ce module déclare (table `appliers`). */
export const GENRES_D_ETAPE = [
  STAGE_WEATHER_KIND, ETAPE_FIN_KIND, 'perilATerre', 'perilATerreTable', 'perilATerreSurvie', 'perilATerrePerception',
  'rythmeForceATerre', 'rythmeForceATerreControle',
] as const;
/** Les interruptions de péril que ce module déclare (table `interruptionsDePeril`). */
export const INTERRUPTIONS_DE_PERIL = [LAND_PERIL_INTERRUPT] as const;

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  appliers: {
    [STAGE_WEATHER_KIND]: (get, set, step) => {
      const tiree = step.table?.result;
      if (!tiree) return {};
      const index = Number(step.meta?.etape);
      const kmFin = Number(garanti(step.meta?.kmFin, step.id, 'km parcourus au soir'));
      const w = tiree.id as Weather;
      const season = currentSeason(get().gameTime, get().catalogue);
      const plan = get().travelPlan;
      // La Météo tirée ouvre son Étape et sert le `mod` du prochain jet.
      if (plan) {
        const { prochaineMeteo: _servie, ...reste } = plan;
        set({ travelPlan: { ...reste, etapesOuvertes: index + 1 } });
      }
      // CONTEXTE DU JOUR : il vit dans l'état (`plan.recap.days[dernier]`, poussé avant le build) — une
      // fenêtre de pose peut s'intercaler entre le dé et la suite, donc la pile ne peut pas le porter.
      const jours = get().travelPlan?.recap?.days ?? [];
      const recapDay = jours.length ? jours[jours.length - 1] : undefined;
      if (recapDay) recapDay.weather = { id: w, roll: tiree.roll };
      // Les étapes qui DÉPENDENT du temps qu'il fait : elles n'existaient pas avant que le dé tombe. #3534 ; #5790
      return {
        applique: [entreeDeDonnee(weatherRef(w))],
        insert: [
          ...buildWeatherResistanceSteps(get, w, index), ...buildStageSteps(get, set, w, season, index),
          ...(finDEtapeAtteinte(garanti(get().travelPlan, step.id, 'trajet en cours'), index, kmFin) ? [etapeDeFinDEtape(index, kmFin)] : []),
        ],
      };
    },
    /** EDOC 08 l.9, l.90, l.141 */
    [ETAPE_FIN_KIND]: (get, _set, step) => {
      const plan = garanti(get().travelPlan, step.id, 'trajet en cours');
      const stage = garanti(plan.stage, step.id, 'Étape terrestre en cours');
      const kmFin = Number(garanti(step.meta?.kmFin, step.id, 'km parcourus au soir'));
      return { insert: [
        ...(dispenseParLePleinAir(stage) ? [] : buildExposureSteps(get(), stage)),
        ...(etapeSuivanteAtteinte(plan, stage.index, kmFin) ? etapeDeMeteo(get, stage.index + 1, kmFin) : []),
      ] };
    },
    perilATerre: (get, _set, step) => {
      const tiree = step.table?.result;
      if (!tiree) return {};
      if (tiree.roll !== step.meta?.seuil) return { applique: tiree.lines.map((x) => ligneDeTexte(x)) };
      const table = tableStep({
        id: 'route-peripetie-table', kind: 'perilATerreTable', worldOwner: true, icon: 'interface/attention', label: t('step.perilATerreTable'),
        table: { tableId: PERIL_TABLE_ID },
        stake: stakeRef('voyage', 'route-peripetie-table', undefined, get().catalogue),
        meta: { destLabel: String(step.meta?.destLabel ?? '') },
      });
      return { applique: tiree.lines.map((x) => ligneDeTexte(x)), insert: table ? [table] : [] };
    },
    perilATerreTable: (get, set, step) => {
      const tiree = step.table?.result;
      const route = get().worldMap?.routes.find((r) => r.id === get().travelPlan?.routeId);
      const entry = tiree && entreeDe('peripeties', tiree.id, get().catalogue);
      if (!route || !tiree || !entry) return {};
      const destLabel = String(step.meta?.destLabel ?? '');
      const j: EntreeDuJournal[] = tiree.lines.map((l) => ligneDeTexte(l));
      const party = get().party;
      if (entry.kind === 'reposant') {
        for (const h of party) {
          if (h.dead) continue;
          if (h.wounds.current < h.wounds.max) {
            applyHealWounds(h, h.wounds.max - h.wounds.current, j, { wake: false }, get().catalogue);
          }
          const n = stacks(h, 'extenue');
          if (n > 0) {
            const sortie: Applique = [ligneDeTexte(t('tf.plusExtenue', { name: nomDe(h) }))];
            removeCondition(h, 'extenue', n, sortie, get().catalogue);
            j.push(...sortie);
          }
        }
        set({ party: [...party] });
      } else if (entry.kind === 'ereintant') {
        // Survie en extérieur Accessible (+20) INFLUENÇABLE → étape-jet insérée (échec = retard + Exténué).
        const best = partyAssisted(party, { skill: { id: 'survie-en-exterieur' } }, undefined, undefined, get().catalogue); // Soutien (LDB 12)
        const st = best && monoStep({
          id: 'peril-survie', kind: 'perilATerreSurvie', actor: best.actor, icon: 'voyage/boussole', label: t('step.perilATerreSurvie'),
          rollLabel: refLabel('skills', { id: 'survie-en-exterieur' }, undefined, get().catalogue), difficulty: 'accessible',
          stake: stakeRef('voyage', 'route-peripetie-survie', undefined, get().catalogue),
          ligne: { test: { skill: { id: 'survie-en-exterieur' } }, valeur: best.value, soutien: best.support },
        }, get().catalogue);
        if (st) return { applique: j, insert: [st] };
        return applyEreintant(get, set, j); // personne pour tester : retard direct
      } else if (entry.kind === 'attaque') {
        // Perception Accessible (+20) INFLUENÇABLE → étape-jet insérée ; son applier pose l'embuscade
        // différée (le `noSurprise` suit le jet). Sans tester (aucun héros vivant) : interruption directe.
        const configured = !!(route.ambush?.scene.id && route.ambush.encounter);
        const best = partyAssisted(party, { skill: { id: 'perception' } }, undefined, undefined, get().catalogue); // Soutien (LDB 12)
        const st = best && monoStep({
          id: 'peril-perception', kind: 'perilATerrePerception', actor: best.actor, icon: 'interface/oeil', label: t('step.perilATerrePerception'),
          rollLabel: refLabel('skills', { id: 'perception' }, undefined, get().catalogue), difficulty: 'accessible',
          stake: stakeRef('voyage', 'route-peripetie-perception', undefined, get().catalogue),
          ligne: { test: { skill: { id: 'perception' } }, valeur: best.value, soutien: best.support },
          meta: { destLabel, configured, ambushScene: route.ambush?.scene.id ?? '', ambushEntry: route.ambush?.entry ?? '', ambushEnc: route.ambush?.encounter ?? '' },
        }, get().catalogue);
        if (st) return { applique: j, insert: [st] };
        j.push(...tomberDansLEmbuscade(get, set, route, destLabel));
      }
      // narratif (default) : le texte au journal suffit.
      return { applique: j };
    },
    /** « Voyage éreintant » (LDB 51 l.215) : Survie en extérieur (+20) INFLUENÇABLE ; échec → +1 jour de retard et
     *  +1 Exténué chacun (`applyEreintant`). */
    perilATerreSurvie: (get, set, step, hero) => {
      if (!step.result) return;
      // Le jet est DÉJÀ affiché par la rangée de l'étape — pas de re-print (#295 Lot 5) ;
      // succès sans effet (rien à ajouter) → aucune conséquence, l'échec parle par son effet (`applyEreintant`).
      if (step.result.success) return { applique: [ligneDeTexte(t('tf.survieReussie', { who: nomDe(garanti(hero, step.actorId, 'survivant du péril')) }))] };
      return applyEreintant(get, set);
    },
    /** « Attaqués ! » (LDB 51 l.221) : Perception (+20) INFLUENÇABLE ; réussie → le groupe les voit venir (sans
     *  surprise) ; l'embuscade configurée est DIFFÉRÉE derrière le récit (le `noSurprise` suit le jet). */
    perilATerrePerception: (get, set, step, hero) => {
      if (!step.result) return;
      const configured = !!step.meta?.configured;
      const destLabel = String(step.meta?.destLabel ?? '');
      // Le jet est DÉJÀ affiché par la rangée de l'étape — pas de re-print (#295 Lot 5) ;
      // échec sans embuscade configurée (rien à ajouter) → aucune conséquence.
      const j: EntreeDuJournal[] = step.result.success
        ? [ligneDeTexte(t('tf.perceptionReussie', { who: nomDe(garanti(hero, step.actorId, 'guetteur du péril')) }))]
        : configured ? [ligneDeTexte(t('tf.perceptionDEmbuscade', { who: nomDe(garanti(hero, step.actorId, 'guetteur du péril')) }))] : [];
      if (configured) j.push(...markLandInterrupt(get, set, {
        kind: 'ambush', scene: String(step.meta?.ambushScene ?? ''), entry: String(step.meta?.ambushEntry ?? '') || undefined,
        encounter: String(step.meta?.ambushEnc ?? ''), noSurprise: step.result.success,
      }, destLabel));
      return { applique: j };
    },
    /** ÉTAPE-JET de Conduite d'attelage au km (#270) : succès → chaîne le km SUIVANT (`insert`, tant que le
     *  budget du jour reste) ; échec → les bêtes repassent au pas (résistance des bêtes de l'attelage, sans
     *  jet joueur — non-héros) puis, sur un Échec Stupéfiant (−6 DR, l.253), un Problème de véhicule (d100,
     *  donnée d'auteur) — « Incontrôlable » INSÈRE la reprise de contrôle INFLUENÇABLE (`rythmeForceATerreControle`) ;
     *  les autres résultats s'appliquent inline (`applyVehicleProblemEffects`, pas de jet joueur supplémentaire). */
    rythmeForceATerre: (get, set, step, hero) => {
      if (!step.result) return;
      const m = step.meta!;
      const kmLeft = Number(m.kmLeft), galloped = Number(m.galloped);
      // Conducteur RE-RÉSOLU (acteur + Soutien du moment) : le km suivant et la reprise de contrôle
      // testent la MÊME chose que le km courant, ils ne rejouent pas une valeur figée (LDB 12 l.189).
      // `null` : plus personne ne peut tenter la Conduite d'attelage — pas de km suivant, pas de reprise de contrôle.
      const driver = forcedPaceDriver(get);
      let km = Number(m.km), hours = Number(m.hours);
      const name = nomDe(garanti(hero, step.actorId, 'conducteur'));
      const plan = get().travelPlan!;
      const veh = vehicleTravel(plan.mode, get().catalogue)!;
      const draft = mountProfileById(veh.draft!.montureId, get().catalogue)!;
      const gallopKmh = draft.m * ALLURE_KMH_PER_M.galop;
      const walkKmh = veh.movement;
      if (step.result.success) {
        km += 1; hours += 1 / gallopKmh;
        // Le jet est DÉJÀ affiché par la rangée de l'étape — pas de re-print (#295 Lot 5).
        const j = [ligneDeTexte(t('tf.marcheForceeReussie', { name }))];
        if (hours < plan.hoursPerDay - 1e-9 && km < kmLeft - 1e-9 && step.actorId && hero && driver) {
          const suivant = buildForcedPaceStep(driver, kmLeft, galloped + 1, km, hours, get().catalogue);
          if (suivant) return { applique: j, insert: [suivant] };
        }
        return finalizeForcedPace(get, set, { km: Math.min(km, kmLeft), hours, vehicleOut: false, vehicleLame: false }, j);
      }
      const stupefiant = step.result.sl <= -seuilsDesPaliers(coeurDeLaPartie(get().catalogue)).stupefiant; // EDOC 07 l.253 ; CRB 024 l.108
      // Le jet du conducteur est DÉJÀ affiché par la rangée de l'étape — pas de re-print
      // (#295 Lot 5) ; les bêtes de l'attelage n'ont AUCUNE rangée dédiée — le journal les porte seul.
      const j: EntreeDuJournal[] = [ligneDeTexte(t('tf.marcheForceeRatee', { name, stupefiant: stupefiant ? t('tf.fragmentStupefiant') : '' }))];
      // MÊME résolveur pur que le repli synchrone (`forcedPaceBeastCheck`) : le Test de Résistance de
      // l.229 et son aggravation de l.253 n'ont qu'une définition. Le conducteur, lui, a déjà roulé —
      // c'est l'étape INFLUENÇABLE de la cascade (`step.result`), pas un `rollTest` d'ici.
      j.push(...forcedPaceBeastLines(draftAnimals(veh.draft!.count, draft.e).map((a) => forcedPaceBeastCheck(a, battleRng()))));
      // Reste de la JOURNÉE (pas de l'ensemble du trajet) à la cadence de base — plafonné par le budget
      // d'heures RESTANT du jour (`plan.hoursPerDay - hours`), EXACTEMENT `forcedPaceDay` (l.795).
      const remaining = Math.max(0, kmLeft - km);
      const restHours = walkKmh > 0 ? Math.min(plan.hoursPerDay - hours, remaining / walkKmh) : 0;
      const finalKm = Math.min(kmLeft, km + restHours * walkKmh), finalHours = hours + restHours;
      if (!stupefiant) {
        return finalizeForcedPace(get, set, { km: finalKm, hours: finalHours, vehicleOut: false, vehicleLame: false }, j);
      }
      const roll = rollDice(vehicleProblemDie(get().catalogue), battleRng());
      let entry = rollVehicleProblem(roll, get().catalogue);
      if (entry.id === 'incontrolable') {
        j.push(ligneDeTexte(t('tf.ennuiDeVehicule', { label: entry.label })));
        if (step.actorId && hero && driver) {
          const st = monoStep({
            id: `${step.id}-control`, kind: 'rythmeForceATerreControle', actor: driver.actor, icon: 'voyage/charrette',
            label: t('step.reprendreControle'), rollLabel: 'Conduite d’attelage',
            difficulty: DIFFICULTE_DE_REPRISE,
            stake: stakeRef('voyage', 'route-allure-forcee-controle', undefined, get().catalogue),
            // MÊME jet que le km (Conduite d'attelage soutenue, `LDB 12 l.189`) : ni la pénalité de km
            // (`EDOC 07 l.253` ne la reconduit pas), ni une valeur figée. Les deux surfaces — étape
            // influençable et repli sans pilote ci-dessous — lisent le MÊME conducteur soutenu.
            ligne: { test: CONDUITE_D_ATTELAGE, valeur: driver.value, soutien: driver.support },
            meta: { finalKm, finalHours },
          }, get().catalogue);
          if (st) return { applique: j, insert: [st] };
        }
        // Repli SANS acteur joueur (pas d'étape insérée ci-dessus) : aucune rangée nulle part pour ce jet
        // — le journal est la SEULE surface. MÊME valeur que la surface influençable : le conducteur soutenu
        // (`forcedPaceDriver`), jamais une grandeur seconde.
        if (driver) {
          const rt = rollSansPilote(get, driver.actor, CONDUITE_D_ATTELAGE, driver.value, DIFFICULTE_DE_REPRISE, battleRng(), 0, undefined, driver.support);
          j.push(entreeDeRepriseDeControle(driver.actor, rt));
          if (rt.success) return finalizeForcedPace(get, set, { km: finalKm, hours: finalHours, vehicleOut: false, vehicleLame: false }, j);
        } else j.push(ligneDeTexte(t('tf.sansConducteur')));
        entry = rollVehicleProblem(96, get().catalogue);
      } else if (entry.id === 'casse') {
        j.push(ligneDeTexte(t('tf.accidentDeVehicule', { label: entry.label })));
        entry = rollVehicleProblem(96, get().catalogue);
      }
      const outcome = applyVehicleProblemEffects(get, set, entry, j);
      return finalizeForcedPace(get, set, { km: finalKm, hours: finalHours, ...outcome }, j);
    },
    /** Reprise de contrôle INFLUENÇABLE d'un attelage « Incontrôlable » (#270, EDOC 07 l.284) : succès →
     *  l'attelage est maîtrisé (pas d'Accident) ; échec → Accident (96-00 de la table, verbatim). */
    rythmeForceATerreControle: (get, set, step, hero) => {
      if (!step.result) return;
      const m = step.meta!;
      const finalKm = Number(m.finalKm), finalHours = Number(m.finalHours);
      const name = nomDe(garanti(hero, step.actorId, 'conducteur'));
      // Le jet est DÉJÀ affiché par la rangée de l'étape — pas de re-print (#295 Lot 5).
      const j = [ligneDeTexte(t('tf.controleRepris', { name, issue: t(step.result.success ? 'tf.controleTenuPoint' : 'tf.controlePerduExclamation') }))];
      if (step.result.success) return finalizeForcedPace(get, set, { km: finalKm, hours: finalHours, vehicleOut: false, vehicleLame: false }, j);
      const entry = rollVehicleProblem(96, get().catalogue); // 96-00 = Accident (table verbatim)
      const outcome = applyVehicleProblemEffects(get, set, entry, j);
      return finalizeForcedPace(get, set, { km: finalKm, hours: finalHours, ...outcome }, j);
    },
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
  famillesTirables: [
    tablesDeMeteo,
    tablesDeSeuil,
    tableDesPeripeties,
  ],
  interruptionsDePeril: {
    // PROTOCOLE DE REPRISE TERRESTRE : les effets d'un péril interrompant ne s'appliquent PAS tout de
    // suite — ils sont DIFFÉRÉS dans `travelPlan.land.interrupt` (`TravelThen`), que la fin de journée
    // rejouera (`continueTravelDayAfterCascade`). Déclaré au flux, jamais deviné par le module partagé.
    [LAND_PERIL_INTERRUPT]: (get, set, effects, destLabel) =>
      markLandInterrupt(get, set, { kind: 'effects', effects }, destLabel),
  } satisfies PartDeTable<'interruptionsDePeril', typeof INTERRUPTIONS_DE_PERIL>,
} satisfies FragmentDeTables;
