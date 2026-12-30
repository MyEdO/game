/**
 * Flux de VOYAGE (#T2) — résolution jour par jour d'un trajet sur la carte du monde.
 *
 * RAW (section « Voyage » du LDB, fichier source `51 - Magie du Chaos.md`) :
 *  - vitesse = Déplacement en km/h, le plus lent du groupe à pied (LDB 51 l.193) ; diligence M6 / barge M8
 *    (LDB 51 l.180-189, prix par km par passager — débités AVANT le départ) ;
 *  - marche forcée, à pied, au cœur de sa règle (`testDeRegle`) : LDB 51 l.195 ;
 *  - fatigue d'Encombrement par journée de voyage à pied (`applyTravelFatigue`) : LDB 61 l.46-48 ; CRB 085 l.51 ;
 *  - rencontres du jour (LDB 51 l.208 ; CRB 076 l.183) : le dé de cadence du Cœur, rencontre sur `perilDie` (défaut 8,
 *    paramétrable, 0 = off), tirée sur les tables du jour du Cœur à son lieu (`rencontresDeVoyage.ts`) ; en PLUS,
 *    péripéties d'AUTEUR par route (probabilité par jour + Effects d'éditeur).
 *
 * Chaque nuit en route : HALTE — le repos s'ouvre (campement, ou auberge de relais si la route en a —
 * `MapRoute.inns`) et le voyage se SUSPEND ; la sortie du bilan reprend la route au matin
 * (`continueTravelAfterNight`). Chaque jour clos (km, jets, péripéties) va à `travelPlan.log`, lu en route
 * (`voyageEnVue.journees`) ; le récit (`TravelRecap`) ne couvre que le DERNIER segment.
 *
 * Une péripétie qui déclenche un combat/une transition INTERROMPT le voyage : `travelPlan` mémorise
 * la progression (`kmDone`) et la carte propose « Reprendre le voyage » (`reprendreLeVoyage`).
 */
import { pasDeLaReserve, reserveEpuisee } from './clockHooks';
import { checkPartyWiped } from './partyWipe';
import { tempsSubiPar } from './meteoDuLieu';
import type { CodexTarget } from '../engine/ruleRefs';
import { quitterLAbriDeLEtape } from '../engine/exposure';
import {
  fatigueDuJour,
  etapeDesBetesMenees,
} from './journeeEnSelle';
import {
  attelageDuTrajet, attelageLoue, betesAttelees, coqueDuVehicule, machineDeRoute, naitreLAttelageLoue, refusDeRouler, rythmesDeRoute, vehiculeDeNouveauEnRoute, tractionDe, vehiculeDuGroupeEnRoute, vehiculeSurLaRoute, vehiculesDeRoute, vitesseEnRoute,
  type Traction, type VehiculePossede,
} from './attelage';
import { marcherALaMachine, prendreLesStations, rythmeDuTrajet } from './machineEnRoute';
import { laisserLesVehiculesCasses, sansLOrdre } from './possessionsFlow';
import { poursuitesEnVue } from './sites';
import type { IdDeLieu } from '../lib/idDeLieu';
import { dangersDeLaRoute, placeDeLAdversaire, sceneAuxAdversaires, type Bande } from './bandeDeRencontre';
import { bandeDeLaRoute, ouvrirLesNaissancesPuis } from './naissances';
import { graineDuTirage } from './battleRng';
import { DE_DIX } from '../engine/dice';
import { sceneAuteurDuRegistre } from './monde/registreDesScenes';
import { garanti } from '../lib/garanti';
import { buildAuthorPerilSteps } from './authorPerils';
import { preparerLEntretienQuotidien } from './horloge';
import { jouerLEntretienDesRoundsEcoules } from './outOfCombatUpkeep';
import { etapesDeContagion } from './contagion';
import { calculerLesTestsDExposition, cleDeMaladieDeVoyage, groupeAuMemeLieu, incubationPendantLeVoyage } from './expositionAMaladie';
import { premiereVoie, procedureDeLaVoie } from '../engine/coque';

/** Id du protocole de reprise TERRESTRE (effets DIFFÉRÉS dans `travelPlan.land.interrupt`). */
const LAND_PERIL_INTERRUPT = 'travel-land';
import { nightBands } from './nightBands';
import { etapesDeLaMarche, ouvrirLeRepos, placesOfKind, sceneLieu, routeLieu } from './restFlow';
import type { Jeu } from './etat';
import type { IdDeClasseDePassage } from './designations';
import { laisserLesSedentaires, repasPayes } from './gages';
import { finirLePortage } from './lienDeLaBete';
import { arriverAuLieu, quitterLeLieu } from './lieuFlow';
import { estLeNavireDeCampagne } from './monde/coqueDeCampagne';
import { betesHorsRencontre, laBeteEnJeu, meneurDuMonde, porteurParId, possessionEnJeu } from './monde/combatants';
import { emettreLeDeplacement } from './combatPlacement';
import { emitCombatEvent } from './combatEvents';
import { touchActors } from './combatOrParty';
import {
  cadreDuGroupe,
  accosteEnToutLieu,
  estBateauFluvial,
  etapeResumee,
  lieuDuGroupe,
  modeDesservi,
  routeEnMer,
  placeById,
  otherEnd,
  routesConnues,
  type MapPlace,
  type MapRoute,
  type WorldMap,
  decalageMeteoDeLaRoute,
  profilDeVoyageDeLaRoute,
  saisonDeLaRoute,
  designeLeLieu,
  nomDuLieu,
} from './worldMap';
import { billetApresDepart, offreDePassage, type OffreDePassage } from './billetFlow';
import {
  TravelMode,
  TRAVEL_DEFAULTS,
  distanceDeRoute,
  travelSpeed,
  transportCost,
  classeRetenue,
  applyTravelFatigue,
  vehicleTravel,
  travelPlanCalc,
  type TravelPlanCalc,
  partyWalkSpeed,
} from '../engine/travel';
import {
  type Allure, availableAllures, partyFullyMounted, partyMounts, profilDeRoute, vitesseDeLAttelage,
} from '../engine/mountTravel';
import { possessionLabel, type Possession } from '../engine/possession';
import { poursuivisRejoints, type VerdictDePoursuite } from '../engine/pursuit';
import {
  vehicleCombatant, DIFFICULTE_DE_L_ALLURE_FORCEE, DIFFICULTE_DE_LA_BETE, epreuveDeLaBete, blessuresDeLaBete, ligneAllureForcee, RESISTANCE_DE_LA_BETE,
} from '../engine/vehicle';
import { entamerLesVivresAssures, joursALaTable } from '../engine/provisions';
import { dureeEnEtapes, etapesEntamees, milieuxAuSite, nourrisAuSite, vitesseDuTerrain } from './milieuxDeLaCarte';
import { sequellesDeLaBete } from '../engine/travelTables';
import { jouerFlowEntier, MAIN_RENDUE } from './effets/marche';
import { applyEffectsLoot } from './effets/effets';
import { applyLeafOps } from './effets/ops';
import { revealPurpose, entreesDeLEmission } from './effets/journal';
import { declareDisease } from '../engine/disease';
import { stakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import { memoParIdentite } from '../lib/memoParIdentite';
import { collectionDuCatalogue, entreeDe, entreeOfferteDe, regle, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { momentDeLaRecuperation } from '../engine/regimeDesBlessures';
import { getTestPolicy } from '../engine/testPolicy';
import { peutTenter, refusPersonneNePeutTenter, testValue } from '../engine/skills';
import type { Applique } from '../engine/faits';
import { fromBrass, toBrass, type Money } from '../engine/money';
import { condCtx, faitsDuMouvement, payFromGroup, refusDuMontant, bourseDeLaCotisation } from './bourseFlow';
import { refuseSi } from './verrousDeFiche';
import { surfaceTientLaMain } from './modalArbiter';
import { refuserGeste } from './refusVisible';
import { tableOuverte, type BandeOuverte } from '../engine/tables';
import { cloreLEtapeDeRepos } from '../engine/rest';
import type { CascadeStepMeta } from './pendings/etape';
import { isTravelDaylight, dawnMinute, minutesUntilNext, dayIndex, dureeEnJours, MINUTES_PER_DAY } from '../engine/clock';
import { weatherDie, weatherFromRoll, weatherCondition, weatherRef, type SaisonDeMeteo, type Weather } from '../engine/travelStages';
import { type StagePosting } from '../engine/activities';
import {
  buildExposureSteps, buildStageSteps, etapeDeLEpreuve, dispenseParLePleinAir, epreuvesDeFaimDeLEtape, etapesDuTrajet, groupeAuxAguets,
  suffixeDEtape, type StageContext, campDu, campeAuSoir, ouvrirLeCamp,
} from './travelPostes';
import { rangerLesEvenements } from './evenementDuJour';
import { finirLeJourAuCamp, passerLeJourAuCamp } from './campDuTrajet';
import { jouerLaJournee, lireEnTable, pushStep, purposeDeLaCascadeEnCours, type TableStepDef, type TableStepRow } from './cascade';
import {
  choiceStep,
  monoStep,
  coutureStep,
  tableStep,
  tableStepDone,
  jouerLaSequence,
  type TableSpec,
  pousseSi,
  sourceAuxFaces,
  dieStep,
  stepDetail,
  idDansLaSequence,
  type GroupeDuTest,
} from './rollSeam';
import { evenementDuTerrain, rencontresDuJour } from './rencontresDeVoyage';
import { etapeDePlanification } from './planificationDuVoyage';
import { COND } from '../engine/conditions';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { drDuCritiqueDeNavire } from '../engine/shipCritical';
import { t } from '../i18n';
import { peagesDuTrajet } from './peages';
import type { Troncon } from './preparatifs';
import { partyLandPossessions } from './carriers';
import {
  avecLaRouteFinie,
  compagnieParId,
  effectifDeLaCompagnie,
  effectifDesVoyageurs,
  positionDuGroupe,
  vueDeLaCompagnie,
  type VoyageursDuTrajet,
  enPartance,
  decalageDeMeteoDesVoyageurs,
} from './compagnies';
import {
  dureeDuPlan,
  dureParSesEtapes,
  ecrireLEtatDEtape,
  enPleineNature,
  etapeSuivanteAtteinte,
  etatInitialDEtape,
  finDEtapeAtteinte,
  joursANourrir,
  maladiesAuDepart,
  marcheursDe,
  metaDesVoyageurs,
  profilDuTrajet,
  seuilDEtape,
  trajetDEtape,
  voyageursDuMeta,
} from './voyageursDuTrajet';
import type { CascadeStep, PendingCascade } from './pendings/cascade';
import { type Cloture, type Suite } from './pendings/cloture';
import { type RecapLine, recapDe } from './recapLine';
import { phaseOfKind } from './recapLine';
import { buildSeaPlan, millesDeCroisiere } from './voyageEnMer/traversee';
import { refusDuDepartEnMer } from './voyageEnMer/croisiere';
import { runSeaDay, startFastVoyage } from './voyageEnMer/journee';
import { cloturer } from './effets/suites';
import { zoneDuTrajet } from './voyageEnMer/meteo';
import { syncHullWoundsFromVessel, synchroniserAvariesDuNavire, coqueDuNavireDeCampagne } from './voyageEnMer/coque';
import { aAugmente, buildRiverPlan, coqueDeDescente, competencesDuPilote, runRiverDays, vitesseDeDescente, type RiverVoyageState } from './riverVoyageFlow';
import { estUnAeronef } from '../engine/airNavigation';
import { buildAirPlan, devisDeVol, refusDePrendreLAir, runAirDays, volDeNuit } from './airVoyageFlow';
import type { BuiltCascadeStep } from './stepBrand';
import { sommeDesModificateursDR, verser, type Combatant, type ModificateursDuTest } from '../engine/types';

import type { Get, Set } from './flowTypes';
import { DEFAULT_VOYAGE_ORDERS, traverseeCommandee } from './voyageCadence';
import type { CatalogueDeLaPartie, FabriqueDuNoyau } from './machinerieDuNoyau';
import { catalogueDu } from '../engine/catalogueDu';
import { flowALaSuite, refusDAcces } from '../engine/flowCore';
import type { Flow } from '../data/schemas/defs-scenes/effets';
import {
  CONDUITE_D_ATTELAGE,
  DIFFICULTE_DE_REPRISE,
  infligerLeProbleme,
  PROBLEMES_DE_VEHICULE,
  suiteDuProbleme,
  vehiculeAuPas,
  finirAPied,
} from './problemeDeVehicule';
import type { SortiesDeFenetre } from './sortieDeFenetre';
import type { ValidationsDeFenetre } from './validationDeFenetre';
import type { FragmentDeTables, PartDeTable } from './tablesPosees';
import { nomDe } from '../engine/nom';
import { encumbrancePenalties } from '../engine/encumbrance';
import { itemsEncumbrance, maxEncumbrance } from '../engine/items/charge';
import {
  entreeDeDonnee,
  entreeDeGeste,
  entreeDeJalon,
  entreeDeRefus,
  entreeDeSansObjet,
  type EntreeDuJournal,
  type RaisonDuRefus,
} from '../engine/journal';
import { dataLabel } from '../data/schemas/dataLabel';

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
  sea?: import('./voyageEnMer/etat').SeaRecapChrome;
  /** FLEUVE : l'instantané du jour clos. */
  river?: import('./riverVoyageFlow').RiverRecapChrome;
  /** VOL : l'instantané du jour clos. */
  air?: import('./airVoyageFlow').AirRecapChrome;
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
  | EmbuscadeDeRoute;
/** L'embuscade d'une route ; la place de l'adversaire de la rencontre (`placeDeLAdversaire`) revient à la `bande` qui
 *  poursuit le groupe, sinon à celle que tirent les dangers de `route` ; `victoire` se joue quand le groupe la bat. MyEdO/game#7502 ;
 *  DSLF 114 l.6-83 */
export type EmbuscadeDeRoute = { kind: 'ambush'; scene: string; entry?: string; encounter: string; noSurprise: boolean | 'groupe'; route?: string; bande?: Bande; poursuite?: VerdictDePoursuite; victoire?: Flow };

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
  /** Allure EDOC (règle `voyage-allures`) : en selle ou à l'attelage possédé = pas/trot/galop (EDOC 07 l.140-144) ; sur tout
   *  attelage, `'galop'` = allure forcée (EDOC 07 l.229). Absent = cadence de base. */
  allure?: Allure;
  /** Le Mouvement que gagne la machine poussée du véhicule possédé (`rythmesDeRoute`) ; absent : sa marche. EW 16 l.37-39 */
  rythme?: number;
  /** L'allure du groupe parti en selle ou mené par son véhicule, gardée tant qu'il va à pied faute de monture ou de véhicule en état
   *  (`runTravelDays`). EDOC 07 l.274, l.343 ; MyEdO/game#7478 */
  allureQuittee?: Allure;
  /** Parti sans payer ses péages (`DevisDeTrajet.contourne`) : le trajet va à travers champs. MyEdO/game#7624 */
  contourne?: true;
  km: number;
  kmDone: number;
  /** Interrompu par une péripétie (combat/transition) — reprise via `reprendreLeVoyage`. */
  interrupted: boolean;
  /** ORDRES permanents du trajet (couche `voyageCadence`), à terre, en mer et au fleuve : cadence COMMANDÉE (le
   *  pilote du jour joue tout jet d'office) ou JOUR-PAR-JOUR (une fenêtre par jet), lue par `traverseeCommandee` ;
   *  absents, jour par jour. */
  orders?: import('./voyageCadence').VoyageOrders;
  /** Postes d'Activité de l'Étape : un héros → une Activité, ou deux de front (EDOC 8 ; DSLF 116 l.13). Initialisé depuis les rôles
   *  PERSISTANTS (`travelRole`) au départ, réutilisé chaque Étape (0 ré-assignation par jour). */
  postes?: Record<string, StagePosting>;
  /** Le nombre d'Étapes du trajet (`etapesDuTrajet`), fixé au départ sous la règle `voyage-etapes`, jamais recalculé en
   *  route. EDOC 08 l.9, l.23, l.25 */
  etapes?: number;
  /** Les Étapes de marche du trajet à son départ, sans arrondi, là où une Étape est une marche : la dernière finit à l'arrivée
   *  (`dureeEnEtapes`). DSLF 108 l.5 */
  etapesDeMarche?: number;
  /** Combien d'Étapes du trajet sont ouvertes (`etapesDuJour`). EDOC 08 l.9 */
  etapesOuvertes?: number;
  /** Un événement du terrain est dû aux voyageurs, posé par l'op `evenementDu` (`noyau/opsDuTrajet.ts`), tiré et effacé à l'ouverture
   *  de l'Étape suivante. DSLF 118 l.48-49 */
  evenementDu?: true;
  /** Les vivres des voyageurs ont gâté (`gaterLesVivres`) : leur Faim se teste à la fin de chaque Étape. Lustria 83 l.119 */
  vivresGates?: true;
  /** Une bête blessée emmenée a déjà allongé le trajet d'une Étape (`etapeDesBetesMenees`). EDOC 07 l.159 */
  etapeDesBetes?: true;
  /** Le cumul de chaque Activité à Test étendu, par id. EDOC 08 l.161 ; DSLF 118 l.55 */
  extendedProgress?: Record<string, number>;
  /** Le plus bas DR des Étapes réussies de chaque Activité à une réussite par Étape, par id. DSLF 118 l.57 */
  moindreDR?: Record<string, number>;
  /** L'auteur de chaque ouvrage d'un seul Test par trajet, par id d'Activité, qui s'achève à la dernière Étape (`acheverLesOuvrages`). DSLF 119 l.25-27 */
  auteurs?: Record<string, string>;
  /** Le modificateur du PROCHAIN jet de Météo d'Étape, posé par l'op du groupe `meteoDuProchainJet` (`noyau/opsDuTrajet.ts`),
   *  versé au `mod` de l'étape `etape-meteo` de la prochaine Étape ouverte (`etapesDuJour`) et effacé par son applier : servi
   *  une fois, perdu avec le trajet. EDOC 08 l.230 */
  prochaineMeteo?: { mod: number };
  /** Le tirage déjà tombé de la Météo d'Étapes à venir, par leur rang (`prevoirLaMeteo`) : l'Étape qui s'ouvre le montre. ISS 12 l.33-35 */
  meteosPrevues?: Record<string, { tableId: string; mod?: number; clamp?: 'plage'; roll: number }>;
  /** La bête en selle qui s'est enfuie (`Possession.uid`) et ce qui l'a fait fuir (`cause`), posées par l'op du groupe
   *  `montureEnFuite` et effacées quand elle est retrouvée (`montureRetrouvee`) ou perdue (`monturePerdue`,
   *  `noyau/opsDuTrajet.ts`). EDOC 08 l.233 ; Lustria 83 l.56 */
  montureEnFuite?: { possessionUid: string; cause: CodexTarget };
  /** Les bêtes d'un passage payé, au transporteur (`naitreLAttelageLoue`) ; celles d'un véhicule possédé vivent au registre
   *  (`betesAttelees`). Lues par `attelageDuTrajet`. EDOC 07 l.229-243 ; #6875 */
  attelage?: Combatant[];
  /** Coque transitoire du véhicule du trajet (`Combatant`, depuis `vehicles.json` hull) — encaisse les
   *  Problèmes de véhicule (`vehicleOps`). Présente seulement si le trajet utilise un véhicule à coque, à l'id de sa possession s'il est au groupe.
   *  Route MARITIME : la coque du NAVIRE DE CAMPAGNE (Blessures persistées sur `vessel.wounds`, #30). */
  vehicle?: import('./monde/coqueDeCampagne').CombattantDeRencontreOuTrajet;
  /** La coque portée que le navire du trajet a mise à l'eau, à l'id de sa possession, ceux qui y sont à bord en `crewIds`
   *  (`noyau/plongee.ts`). MDG 04 l.142-150 */
  aLEau?: import('./monde/coqueDeCampagne').CombattantDeRencontreOuTrajet;
  /** L'arrêt du navire ce jour, sous ses États passagers : ses `minutes`, celles dont la route est `perdues` pour l'étape, et
   *  les Tests (`essais`) déjà tentés contre eux ; vidé au jour suivant. MDG 12 l.313-354 ; MSRC 12 l.255-265 */
  arretDuJour?: { minutes: number; perdues: number; essais: number };
  /** État NAVAL du trajet (voie de procédure `mer` — MDG 13/15) : météo/vent, événements, crises, étape du jour.
   *  Présent = la résolution du jour est déléguée à `voyageEnMer/journee.runSeaDay` (cascade-jour). */
  sea?: import('./voyageEnMer/etat').SeaVoyageState;
  /** État FLUVIAL du trajet (voie de procédure `fleuve` — MSRC 7) : vent, dérive/chavirage, jours à flot.
   *  Présent = la résolution du jour est déléguée à `riverVoyageFlow.runRiverDays`. */
  river?: RiverVoyageState;
  /** État AÉRIEN du trajet (voie de procédure `air`). EER 014 l.7-45 */
  air?: import('./airVoyageFlow').AirVoyageState;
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

/** Entrées de la cascade `travelDay` : héros en marche forcée et éventuelle interruption.
 *  Le récapitulatif du jour vit dans `plan.recap.days`. */
export interface LandDayContext {
  marchHeroes: string[];
  /** La SUITE différée d'une péripétie qui interrompt (`travelPlan.interrupted`) : le combat ou l'embuscade qui attend le récit. */
  interrupt?: TravelThen;
  /** Une embuscade du jour n'a trouvé aucune rencontre sur la route : sa victoire est sans objet. */
  sansEmbuscade?: true;
  /** Progression et état de l'attelage surfacé, relus à la clôture pour poser `kmDone` et l'allure (#270). */
  forcedPaceResult?: { km: number; hours: number };
}

const log = (get: Get, _set: Set, lines: EntreeDuJournal[]) => {
  if (lines.length) get().ecrireAuJournal(lines);
};

/** Heures de voyage/jour SANS Test (RAW LDB 51 l.195, défaut 6) — paramétrable au niveau carte. */
export function baseHoursPerDay(map: WorldMap | null): number {
  return map?.params?.hoursPerDay ?? TRAVEL_DEFAULTS.hoursPerDay;
}

/** Les jours que dure chaque Étape de `route` : ceux du profil de voyage de la route (`joursParEtape`), sinon, sous la règle
 *  `voyage-etapes-duree` et sur une route qui fixe ses Étapes (`MapRoute.etapes`), `voyage-etapes-duree-semaines` semaines ;
 *  `undefined` là où sa longueur en fait la durée. Lustria 83 l.11 ; LSS 34 l.7 ; MyEdO/game#5702, MyEdO/game#7014 */
const joursParEtapeDe = (map: WorldMap | null, route: MapRoute, cat: Catalogue): number | undefined =>
  profilDeVoyageDeLaRoute(map, route.id, cat).joursParEtape
    ?? (route.etapes !== undefined && regle('voyage-etapes-duree', cat) ? dureeEnJours({ semaines: regle('voyage-etapes-duree-semaines', cat) }, cat) : undefined);

/** La vitesse à pied (km/h) des `voyageurs` (`marcheursDe`, `partyWalkSpeed`). PUR. */
export const vitesseAPied = (s: Jeu & Partial<CatalogueDeLaPartie>, voyageurs: VoyageursDuTrajet): number => partyWalkSpeed(marcheursDe(enPartance(s, voyageurs), voyageurs));

/** La route `route` prise à travers champs. */
const aTraversChamps = (route: MapRoute): MapRoute => ({ ...route, horsPiste: true });

/** La route `route` telle que le groupe la parcourt : à travers champs quand il `contourne` ses postes, et sans rien qui
 *  ralentisse le véhicule `possede` là où tous ses milieux lui laissent passage (`propulsions.json › passageLibre`). EW 16 l.41 */
function solDeLaRoute(map: WorldMap | null, route: MapRoute, contourne: boolean | undefined, possede: VehiculePossede | null | undefined, cat: Catalogue): MapRoute {
  if (contourne) return aTraversChamps(route);
  const libres = possede && machineDeRoute(possede.vehicleId, cat)?.passageLibre;
  const milieux = route.horsPiste && libres ? milieuxAuSite(map, { route: route.id }, cat) : [];
  return milieux.length && milieux.every((m) => libres?.some((l) => l === m)) ? { ...route, horsPiste: false } : route;
}

/** Vitesse terrestre (km/h) du groupe sur `route`, et de ce qui l'y tire (`traction`) : `travelSpeed` (LDB 51 l.193), multipliée hors-piste par celle de son
 *  terrain (`vitesseDuTerrain`), sinon par le facteur de la carte (`offRoadSpeedFactor`, défaut maison `TRAVEL_DEFAULTS`). Un trajet dont l'Étape a une durée (`joursParEtapeDe`) va
 *  à la vitesse qui couvre ses km dans la durée de ses Étapes `etapes` à `heures` de marche par jour ; là où une Étape est une
 *  marche (`deMarche`), à celle de son sol, que ses Étapes gagnées ou perdues en route allongent ou raccourcissent
 *  (`dureeEnEtapes`) ; une marche impossible le reste. EDOC 08 l.9 ; DSLF 108 l.5 */
function vitesseSurLaRoute(
  map: WorldMap | null, route: MapRoute, party: Combatant[], possessions: Possession[], mode: TravelMode, allure: Allure | undefined, cat: Catalogue,
  { attelage, marche }: Pick<Traction, 'attelage'> & Partial<Traction>, etapes?: { nombre: number; heures: number; deMarche?: number }, aPied?: number,
): number {
  const kmh = travelSpeed(party, possessions, mode, marche ?? route.speed?.[mode] ?? (mode === 'pied' ? aPied : undefined), allure, cat, attelage);
  const jours = joursParEtapeDe(map, route, cat);
  if (kmh > 0 && etapes && etapes.deMarche === undefined && etapes.nombre > 0 && jours !== undefined) return route.km / (etapes.nombre * jours * etapes.heures);
  const auSol = route.horsPiste ? kmh * vitesseDuTerrain(map, route.id, map?.params?.offRoadSpeedFactor ?? TRAVEL_DEFAULTS.offRoadSpeedFactor, cat) : kmh;
  return etapes?.deMarche === undefined ? auSol : (auSol * etapes.deMarche) / dureeEnEtapes({ etapes: etapes.nombre, etapesDeMarche: etapes.deMarche });
}

/** Plafond de marche forcée (heures/jour) — LDB 51 l.195 : silence, valeur maison (défaut 10),
 *  paramétrable au niveau carte. */
export function maxHoursPerDay(map: WorldMap | null): number {
  return map?.params?.forcedMaxHours ?? TRAVEL_DEFAULTS.forcedMaxHours;
}

/** Plafond dur d'une journée EN SELLE ou d'un véhicule possédé (heures), qui borne l'allure choisie au départ (`partirEnVoyage`, estimation
 *  de la carte). EDOC 07 l.142 */
export const MOUNT_MAX_HOURS = 12;

/** Les heures de voyage déjà faites un jour, à pied, en selle et en véhicule (absentes : aucune), et si sa marche forcée est testée. */
export type MarcheDuJour = Omit<Jeu['travelDayHours'], 'day'>;

/** La marche d'un jour sans voyage : aucune heure à pied ni à cheval. */
const AUCUNE_MARCHE: MarcheDuJour = { foot: 0, mount: 0, marched: false };

/** Heures de voyage DÉJÀ parcourues le jour calendaire COURANT (accumulateur unique, `store.travelDayHours`)
 *  — le budget RAW de 6 h se compte PAR JOUR, jamais par trajet (#340). Un franchissement de jour remet à
 *  zéro (la clé `day` ne correspond plus). Lu par le flux ET par l'estimation d'avant départ (`WorldMapView`). */
export function hoursTravelledToday(st: Pick<Jeu, 'gameTime' | 'travelDayHours'>): MarcheDuJour {
  const today = dayIndex(st.gameTime);
  const acc = st.travelDayHours;
  return acc && acc.day === today ? acc : AUCUNE_MARCHE;
}

/** Les heures de route du jour, dans tous les modes : le groupe voyage 6 heures par jour. LDB 51 l.195 ; #4827 */
const heuresDeRoute = (prior: MarcheDuJour): number => prior.foot + prior.mount + (prior.roule ?? 0);

/** Heures de route qu'il RESTE au jour courant (LDB 51 l.195) : l'allure choisie `hoursPerDay` moins les heures déjà
 *  parcourues aujourd'hui, quel qu'en soit le mode. Lu par le flux (`runTravelDays`, `partirEnVoyage`) ET par l'estimation
 *  de la carte. */
export function travelDayBudget(hoursPerDay: number, prior: MarcheDuJour): number {
  return Math.max(0, hoursPerDay - heuresDeRoute(prior));
}

/** La route du jour est FAITE : plus une heure de budget (LDB 51 l.195) — le départ attend l'aube.
 *  Lu par la porte de `partirEnVoyage` ET par le panneau de départ de la carte, avant le clic. */
export function routeDuJourFaite(hoursPerDay: number, prior: MarcheDuJour): boolean {
  return travelDayBudget(hoursPerDay, prior) < 1e-9;
}

/** La marche du jour calendaire `dayKey` : la sienne si l'accumulateur est à ce jour, sinon aucune. */
function marcheDuJour(get: Get, dayKey: number): MarcheDuJour {
  const acc = get().travelDayHours;
  return acc && acc.day === dayKey ? acc : AUCUNE_MARCHE;
}

/** Ajoute `hours` faites en `mode` au budget du jour calendaire `dayKey` — clé stable pour que la
 *  progression compte sur le jour de l'EFFORT même si le bloc enjambe minuit (#340). */
function addTravelHoursToday(get: Get, set: Set, dayKey: number, mode: TravelMode, hours: number): void {
  const prior = marcheDuJour(get, dayKey);
  const part = mode === 'pied' ? { foot: prior.foot + hours } : mode === 'monture' ? { mount: prior.mount + hours } : { roule: (prior.roule ?? 0) + hours };
  set({ travelDayHours: { ...prior, day: dayKey, ...part } });
}

/** Marque la marche forcée du jour `dayKey` comme TESTÉE (un seul Test de Résistance/jour, LDB 51 l.195). */
function markMarchedToday(get: Get, set: Set, dayKey: number): void {
  set({ travelDayHours: { ...marcheDuJour(get, dayKey), day: dayKey, marched: true } });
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
 *  rythme forcé en mer ou à la machine (`propulsions.json › forcerLeRythme`), cadence du trajet, traversée rapide. */
export interface OptionsDeDepart {
  classeId?: IdDeClasseDePassage; hoursPerDay?: number; allure?: Allure; rythme?: number; fast?: boolean;
  cadence?: import('./voyageCadence').VoyageCadence;
}

/** Le devis d'un départ, que rend `devisDeTrajet`. */
export interface DevisDeTrajet {
  /** Heures de route par jour (LDB 51 l.195 ; en selle, EDOC 07 l.142). */
  hours: number;
  /** Allure retenue (EDOC 07 l.140, l.229). */
  allure: Allure | undefined;
  /** Le véhicule possédé qui fait le trajet (`vehiculeSurLaRoute`) ; `null` : aucun. EDOC 07 l.229-249 */
  possede: VehiculePossede | null;
  /** Vitesse du premier jour (LDB 51 l.193) ; 0 en mer (milles/jour, `voyageEnMer/`). */
  kmh: number;
  /** Coque de la descente jouée (MSRC 07 l.11-17). */
  coqueFluviale: Combatant | null;
  /** Coque du vol joué (EER 014 l.35). */
  coqueAerienne: Combatant | null;
  /** Budget d'heures qu'il reste aujourd'hui (LDB 51 l.195), et sa route déjà faite. */
  premierJour: number;
  aLAube: boolean;
  plan: TravelPlanCalc | null;
  /** Héros qui voyagent (vivants, dans la rencontre). */
  voyageurs: number;
  /** Le nombre d'Étapes du trajet (`etapesDuTrajet`) sous la règle `voyage-etapes`. EDOC 08 l.23, l.25 */
  etapes?: number;
  /** Ses Étapes de marche, sans arrondi, là où une Étape est une marche (`TravelPlan.etapesDeMarche`). DSLF 108 l.5 */
  etapesDeMarche?: number;
  /** Passage payant (EDO 01 l.142 ; LDB 51 l.178) : l'offre (`null` : aucun tarif pour ce mode) et, hors
   *  billet en main, la classe, le prix du groupe et sa couverture par les bourses. `null` : pas de passage. */
  passage: { offre: OffreDePassage | null; classeId: string; cost: Money | null; abordable: boolean } | null;
  /** Les péages et les octrois du trajet (`peagesDuTrajet`), en sous de cuivre ; les seuls octrois, à hauteur de
   *  ses bourses, de qui n'a pas de quoi tout payer. EDOC 05 l.240 ; MyEdO/game#7624 */
  peages: number;
  /** Qui marche ou chevauche sans pouvoir payer les postes de la route, ni mener un véhicule, les contourne à travers champs (`MapRoute.horsPiste`). Valeur maison. EDOC 10 l.30 ; MyEdO/game#7624 */
  contourne: boolean;
}

/** Les heures de route d'un jour en mer, où un navire vogue de nuit. MDG 15 l.76 */
const HEURES_DU_JOUR_EN_MER = 24;

/** Le passage payé en mer (`Vehicle.travel`) d'un navire marchand `mode` sur la route de mer `route` ; `undefined` : ce mode n'y
 *  prend pas de passager. */
const embarqueEnPassager = (route: MapRoute, mode: TravelMode, cat: Catalogue) =>
  (routeEnMer(route, cat) && procedureDeLaVoie(premiereVoie(mode, cat), cat) === 'mer' ? vehicleTravel(mode, cat) : undefined);

/** La part de place, en pour cent, que paie chaque passager de `passagers` d'un passage en `mode` : sur un bateau
 *  fluvial (fiche à `ship`, première voie de procédure `fleuve`), sous la règle `passage-contre-travail`, la part
 *  `passage-contre-travail-part` pour qui a augmenté une Compétence de pilote du bateau (`competencesDuPilote`,
 *  `aAugmente`) ; 100 pour les autres. LDB 51 l.172 ; PUR. */
function partsDuPassage(passagers: readonly Combatant[], mode: TravelMode, cat: Catalogue): number[] {
  const fiche = entreeDe('vehicles', mode, cat);
  const pilotes = fiche?.ship && procedureDeLaVoie(premiereVoie(mode, cat), cat) === 'fleuve' && regle('passage-contre-travail', cat) ? competencesDuPilote(mode, undefined, cat) : [];
  const part = regle('passage-contre-travail-part', cat);
  return passagers.map((h) => (pilotes.some((c) => aAugmente(h, c, cat)) ? part : 100));
}

/** Les vivants de l'effectif des `voyageurs`, dans la rencontre. */
const passagersDuTrajet = (s: Jeu, voyageurs: VoyageursDuTrajet): Combatant[] =>
  (voyageurs === 'groupe' ? s.party : effectifDeLaCompagnie(s, voyageurs.compagnie)).filter((h) => !h.dead && !h.outOfRencontre);

/** Les jours que les vivres des voyageurs les tiennent à leur table (`joursALaTable`), au trajet de `jours` jours sur `route` en
 *  `mode` à `heures` par jour, les jours assurés s'y ajoutant (`joursANourrir`) ; `null` : la route a ses auberges ou le tour paie les repas (`repasPayes`), tous ses jours sont
 *  assurés, un Talent nourrit les siens sur toute la route (`nourrisAuSite`), ou personne n'a faim. LDB 18 l.338 ; LDB 51 l.195 ;
 *  Lustria 88 l.68 ; LDB 10 l.864, l.915 */
export function vivresDuTrajet(etat: Jeu & Partial<CatalogueDeLaPartie>, voyageurs: VoyageursDuTrajet, { route, jours, etapes }: Troncon, mode: TravelMode, heures: number): number | null {
  const s = enPartance(etat, voyageurs);
  const map = garanti(s.worldMap, route.id, 'carte du monde du trajet');
  const cat = catalogueDu(s);
  const passagers = passagersDuTrajet(s, voyageurs);
  const aNourrir = joursANourrir({ worldMap: map, catalogue: cat }, passagers, [{ route, jours, etapes }]);
  if (route.inns || repasPayes(s) || aNourrir === 0) return null;
  const nourris = nourrisAuSite(map, [{ route: route.id }], passagers, { marcheForcee: mode === 'pied' && heures > baseHoursPerDay(map), partout: true }, cat);
  const tenus = joursALaTable(passagers, cat, nourris) + jours - aNourrir;
  return Number.isFinite(tenus) ? tenus : null;
}

/** Devis d'un départ des `voyageurs`, sans leurs sédentaires (`enPartance`), sur `route` depuis `fromId` en `mode`. Le groupe : son effectif `party`, la marche
 *  déjà faite du jour (`hoursTravelledToday`), sa coque de descente (`coqueDeDescente`), son billet en main et ses
 *  marchandages, ses bourses. Une compagnie du tour de campagne : ses membres debout (`marcheursDe`), partie au début de
 *  son jour, sans coque, sans billet ni marchandage, les vivants de son effectif pour passagers et pour payeurs sa
 *  cotisation (plan `docs/plans/2026-12-03-tour-de-campagne.md` § 3.18). Le passage se paie par passager, à sa part
 *  (`partsDuPassage`). Les péages et les octrois s'y ajoutent (`peagesDuTrajet`), et qui marche ou chevauche sans
 *  pouvoir les payer ni mener un véhicule les contourne (`contourne`). Son plan : la route à sa vitesse (`travelPlanCalc`, `vitesseSurLaRoute`), aux Étapes de ses
 *  marcheurs (`etapesDuTrajet`) sous le voyage par Étapes, ou, hors des routes, aux marches qu'il demande (`enPleineNature`). MyEdO/game#7014 ; DSLF 108 l.5. `aPied` : la vitesse à pied de ces
 *  voyageurs (`vitesseAPied`), que l'appelant de plusieurs routes ne calcule qu'une fois (MyEdO/game#6761). SOURCE UNIQUE de `refusDuTrajet`, de `partirEnVoyage`, de l'estimation de la carte du monde (#3059)
 *  et du départ d'une compagnie au tour de campagne (`tourDeCampagne/`, MyEdO/game#5753, #5585, #5894). PUR. */
export function devisDeTrajet(etat: Jeu & Partial<CatalogueDeLaPartie>, voyageurs: VoyageursDuTrajet, route: MapRoute, fromId: IdDeLieu, mode: TravelMode, opts: OptionsDeDepart = {}, aPied?: number): DevisDeTrajet {
  const s = enPartance(etat, voyageurs);
  const groupe = voyageurs === 'groupe';
  const marcheurs = marcheursDe(s, voyageurs);
  const prior = groupe ? hoursTravelledToday(s) : AUCUNE_MARCHE;
  const map = garanti(s.worldMap, route.id, 'carte du monde du trajet');
  const base = baseHoursPerDay(map);
  const cat = catalogueDu(s);
  const vol = groupe ? devisDeVol(s, route, mode) : null;
  const possede = (groupe && vehiculeSurLaRoute(s, route, mode, cat)) || null;
  const enPassager = embarqueEnPassager(route, mode, cat);
  const mene = possede ? tractionDe(s, possede, cat, opts.rythme) : { attelage: opts.allure === 'galop' ? attelageLoue(naitreLAttelageLoue(mode, cat), cat) : [] };
  const allures = regle('voyage-allures', cat) ? availableAllures(mene.attelage.map((b) => b.profile)) : [];
  const hours = vol ? vol.heures : enPassager ? HEURES_DU_JOUR_EN_MER : mode === 'pied'
    ? Math.min(Math.max(opts.hoursPerDay ?? base, 1), maxHoursPerDay(map))
    : mode === 'monture' || possede
      ? Math.min(Math.max(opts.hoursPerDay ?? base, 1), MOUNT_MAX_HOURS)
      : base; // transport : cadence quotidienne du véhicule — LDB 51 silence, valeur maison (heures de route standard)
  const allure: Allure | undefined = mode === 'monture'
    ? (opts.allure ?? 'pas')
    : allures.length ? allures.find((a) => a === opts.allure) ?? 'pas' : undefined;
  const coqueFluviale = groupe ? coqueDeDescente(s, route, mode, cat) : null;
  const duProfil = !enPassager && regle('voyage-etapes', cat) ? etapesDuTrajet({ worldMap: map, possessions: s.possessions, catalogue: cat }, { routeId: route.id, km: route.km, mode }, marcheurs, aPied, possede ? tractionDe(s, possede, cat).marche : undefined) : undefined;
  const cotisation = groupe ? undefined : { compagnie: voyageurs.compagnie };
  const passagers = passagersDuTrajet(s, voyageurs);
  const passagePayant = mode !== 'pied' && mode !== 'monture' && mode !== 'mer' && !coqueFluviale && !vol && !possede;
  const dus = routeEnMer(route, cat) ? { postes: 0, octrois: 0 } : peagesDuTrajet(s, route, fromId, mode, {
    voyageurs: passagers, coque: coqueFluviale, passage: passagePayant, faction: compagnieParId(s, groupe ? s.compagnieDuGroupe : voyageurs.compagnie)?.faction,
  });
  const aSec = !passagePayant && !coqueFluviale && refusDuMontant(s, fromBrass(dus.postes + dus.octrois), cotisation) !== null;
  const attele = aSec && partyLandPossessions(groupe ? s : vueDeLaCompagnie(s, voyageurs.compagnie)).some((p) => p.nature === 'vehicule'); // EDOC 10 l.30
  const contourne = aSec && !attele && dus.postes > 0;
  const alAller = (etapes: number | undefined): number => (vol ? vol.kmh : enPassager ? millesDeCroisiere(enPassager.movement, cat) / hours : coqueFluviale ? vitesseDeDescente(route, mode, coqueFluviale, cat)
    : vitesseSurLaRoute(map, solDeLaRoute(map, route, contourne, possede, cat), marcheurs, s.possessions, mode, allure, cat, mene, etapes === undefined ? undefined : { nombre: etapes, heures: hours }, aPied));
  // DSLF 108 l.5
  const marche = duProfil === undefined ? undefined : enPleineNature(map, route.id, contourne, cat)?.joursParEtape;
  const kmh = alAller(marche === undefined ? duProfil : undefined);
  const etapesDeMarche = marche === undefined || kmh <= 0 ? undefined : route.km / (kmh * hours * marche);
  const etapes = etapesDeMarche === undefined ? duProfil : etapesEntamees(etapesDeMarche);
  const premierJour = enPassager ? hours : travelDayBudget(hours, prior);
  const plan = travelPlanCalc(route.km, kmh, hours, premierJour);
  const offre = !passagePayant ? undefined
    : groupe ? offreDePassage(map, route, mode, fromId, s.billetEnMain, s.marchandagesDeBillet) : offreDePassage(map, route, mode, fromId, null, {});
  const achat = offre && !offre.couvert ? offre : null;
  const classeId = achat ? classeRetenue(achat.tarif, opts.classeId ?? '') : '';
  const cost = achat ? transportCost(achat.tarif, classeId, partsDuPassage(passagers, mode, cat), achat.issue) : null;
  const peages = aSec && (contourne || !dus.postes) ? Math.min(dus.octrois, toBrass(bourseDeLaCotisation(s, cotisation))) : dus.postes + dus.octrois;
  return {
    hours, allure, kmh, possede, coqueFluviale, coqueAerienne: vol?.coque ?? null, premierJour, aLAube: !enPassager && routeDuJourFaite(hours, prior), plan, voyageurs: passagers.length, ...(etapes === undefined ? {} : { etapes }), ...(etapesDeMarche === undefined ? {} : { etapesDeMarche }),
    passage: offre === undefined ? null : { offre, classeId, cost, abordable: !cost || refusDuMontant(s, fromBrass(toBrass(cost) + peages), cotisation) === null },
    peages, contourne,
  };
}

/** Verdict UNIQUE d'un trajet des `voyageurs` sur `route` depuis `fromId` en `mode` : la selle sans la règle des allures
 *  (EDOC 07 l.140) ou avec un marcheur sans monture (`partyFullyMounted`), un mode que la route ne dessert pas
 *  (`modeDesservi`), la mer hors d'une route de mer, une route de mer hors du navire du groupe et d'un passage payé (`embarqueEnPassager`), l'air, que seul le groupe prend, sur son
 *  aéronef (`refusDePrendreLAir`), un véhicule possédé qui ne roule pas (`refusDeRouler`) ; hors mer et hors air, un devis (`devisDeTrajet`) sans vitesse, un
 *  passage sans tarif, ou que la cotisation des voyageurs ne paie pas, montant nommé ; `null` : le trajet est admis. Lu par
 *  le départ du groupe (`refusDeDepart`) et par l'offre, l'ordre et la résolution du tour de campagne. PUR. */
export function refusDuTrajet(etat: Jeu & Partial<CatalogueDeLaPartie>, voyageurs: VoyageursDuTrajet, route: MapRoute, fromId: IdDeLieu, mode: TravelMode, opts: OptionsDeDepart = {}, aPied?: number): RaisonDuRefus | null {
  const s = enPartance(etat, voyageurs);
  const cat = catalogueDu(s);
  if (mode === 'monture' && !regle('voyage-allures', cat)) return { motif: 'modeNonDesservi' };
  if (mode === 'monture' && !partyFullyMounted(marcheursDe(s, voyageurs), s.possessions, cat)) return { motif: 'groupeNonMonte' };
  const possede = voyageurs === 'groupe' ? vehiculeSurLaRoute(s, route, mode, cat) : undefined;
  const enMer = routeEnMer(route, cat);
  if ((!modeDesservi(route, mode) && !possede) || (mode === 'mer' && !enMer)) return { motif: 'modeNonDesservi' };
  if (mode === 'mer') return null;
  if (enMer && !embarqueEnPassager(route, mode, cat)) return { motif: 'modeNonDesservi' };
  const parLesAirs = procedureDeLaVoie(route.voie?.id, cat) === 'air';
  if (parLesAirs !== estUnAeronef(mode, cat) || (parLesAirs && voyageurs !== 'groupe')) return { motif: 'modeNonDesservi' };
  if (parLesAirs) return refusDePrendreLAir(s, route, fromId, mode);
  const arrete = possede && refusDeRouler(s, possede, cat);
  if (arrete) return arrete;
  const { rythme } = opts;
  if (possede && rythme && !rythmesDeRoute(s, possede.vehicleId, cat).some((r) => r.bonusM === rythme)) return { motif: 'rythmeIntenable', vehicule: dataLabel(possessionLabel(possede, cat)), m: tractionDe(s, possede, cat, rythme).marche };
  const devis = devisDeTrajet(s, voyageurs, route, fromId, mode, opts, aPied);
  if (!devis.coqueFluviale && devis.kmh <= 0) {
    const marcheurs = marcheursDe(s, voyageurs);
    const membres = marcheurs.filter((c) => encumbrancePenalties(c, cat).immobile).map((c) => ({ qui: nomDe(c), porte: itemsEncumbrance(c.items ?? [], cat, c), max: maxEncumbrance(c, cat) }));
    return membres.length ? { motif: 'membresTropCharges', membres } : { motif: marcheurs.length ? 'groupeTropCharge' : 'sansMembreDebout' };
  }
  if (devis.passage && !devis.passage.offre) return { motif: 'passageSansTarif' };
  if (devis.passage?.cost && !devis.passage.abordable) return { motif: 'bourseInsuffisante', cout: fromBrass(toBrass(devis.passage.cost) + devis.peages) };
  if (devis.peages) return refusDuMontant(s, fromBrass(devis.peages), voyageurs === 'groupe' ? undefined : voyageurs);
  return null;
}

/** Le trajet `routeId` au départ du lieu courant, ou la raison de son absence. */
function trajetDIci(s: Jeu, routeId: string): { from: MapPlace; route: MapRoute; to: MapPlace } | { refus: RaisonDuRefus } {
  const { worldMap } = s;
  const from = lieuDuGroupe(s);
  if (!worldMap || !from) return { refus: { motif: 'lieuHorsCarte' } };
  const route = worldMap.routes.find((r) => r.id === routeId);
  const to = route && (route.a.id === from.id || route.b.id === from.id) ? placeById(worldMap, otherEnd(route, from.id)) : undefined;
  if (!route || !to) return { refus: { motif: 'routeAbsente' } };
  return { from, route, to };
}

/** Refus de partir sur `routeId` en `mode` (`null` : `partirEnVoyage` part, ou diffère à l'aube). Lu en tête
 *  par `partirEnVoyage` et par le bouton de départ de la carte du monde (#3059). La nuit (`departureGated`)
 *  et la route du jour faite (`routeDuJourFaite`) DIFFÈRENT le départ, ils ne le refusent pas. */
export function refusDeDepart(s: Jeu & Partial<CatalogueDeLaPartie>, routeId: string, mode: TravelMode, opts: OptionsDeDepart = {}): RaisonDuRefus | null {
  if (s.battle) return { motif: 'departEnCombat' };
  if (s.tourDeCampagne) return { motif: 'deplacementParOrdre' };
  if (s.site?.lieu) return { motif: 'siteDejaOuvert' };
  if (poursuitesEnVue(s).length) return { motif: 'poursuivantsASemer' };
  const trajet = trajetDIci(s, routeId);
  if ('refus' in trajet) return trajet.refus;
  const { from, route } = trajet;
  if (route.from != null && route.from.id !== from.id) return { motif: 'routeASensUnique' };
  const ctx = condCtx(() => s);
  // #684
  const ferme = refusDAcces(route, ctx);
  if (ferme !== null) return ferme;
  // MyEdO/game#7023
  if (!routesConnues(s.worldMap!, from.id, ctx).some((r) => r.id === route.id)) return { motif: 'destinationInconnue' };
  const refus = refusDuTrajet(s, 'groupe', route, from.id, mode, opts);
  if (refus !== null || !routeEnMer(route, catalogueDu(s))) return refus;
  // Lustria 87 l.75
  if (s.blocus[from.id]) return { motif: 'portBloque' };
  if (mode !== 'mer') return null;
  const { vessel } = s;
  if (vessel?.escale !== undefined && vessel.escale !== from.id && estBateauFluvial(vessel, catalogueDu(s))) return { motif: 'pasAQuai' };
  return refusDuDepartEnMer(() => s, route.voie?.id);
}

/** Les voyageurs paient `peages` sous de cuivre de péages et d'octrois de leur `cotisation` (`payFromGroup`, motif `peage`), par
 *  avance ; chaque porteur débité reçoit son fait d'argent au journal. EDOC 10 l.32 ; MyEdO/game#7624 */
export function payerLesPeages(get: Get, set: Set, peages: number, cotisation?: Parameters<typeof payFromGroup>[4]): void {
  const debits = garanti(payFromGroup(get, set, fromBrass(peages), { motif: 'peage' }, cotisation), 'péages', 'péages payables (`refusDuTrajet`)');
  get().ecrireAuJournal(faitsDuMouvement(get(), debits, -1, { libelle: t('tour.journal.peages') }));
}

/** Démarre un voyage depuis le lieu courant le long d'une route de la carte. */
export function partirEnVoyage(get: Get, set: Set, routeId: string, mode: TravelMode, opts: OptionsDeDepart = {}): void {
  if (refuseSi(get, set, (s) => refusDeDepart(s, routeId, mode, opts))) return;
  const { from, route, to } = trajetDIci(get(), routeId) as Exclude<ReturnType<typeof trajetDIci>, { refus: unknown }>;
  const { catalogue } = get();
  const devis = devisDeTrajet(get(), 'groupe', route, from.id, mode, opts);

  // Porte d'heure de départ (maison `voyage-heure-de-depart`, #340) : terre (pied/monture) et fleuve
  // JOUÉ ne s'ébranlent que de l'aube au crépuscule. La MER est exemptée (voguer de nuit = équipage +
  // installations, MDG 15 l.76). De nuit → on mémorise le trajet et on propose « Attendre l'aube ».
  if (mode !== 'mer' && (mode === 'pied' || mode === 'monture' || devis.possede || devis.coqueFluviale) && departureGated(get)) {
    differerALAube(get, set, { mode, cause: 'nuit' });
    return;
  }
  if (devis.coqueAerienne && !volDeNuit(get()) && !isTravelDaylight(get().gameTime, catalogue)) {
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
  laisserLesSedentaires(get, set, 'groupe');

  // Route MARITIME (MDG 13-15) : se voyage sur le NAVIRE DE CAMPAGNE — mode 'mer', distance en
  // MILLES, résolution du jour déléguée à `voyageEnMer/` (météo/vent, Tests d'équipage, événements).
  if (mode === 'mer') {
    const seaOpts = { pace: opts.rythme, cadence: opts.cadence };
    const billetEnMain = billetApresDepart(get().billetEnMain, routeId, mode);
    // Le navire appareille : il n'est plus à quai (`escale`, posé à l'accostage), le constructeur de navires, les
    // rations et les altérations du marché de l'escale sont levés. MDG 15 l.251, l.253, l.254, l.260, l.261
    const vessel = get().vessel;
    if (vessel?.escale !== undefined) {
      const { escale: _quai, constructeurDEscale: _c, rationsDEscale: _r, ...enMer } = vessel;
      set({ vessel: enMer, alterationsDuMarche: get().alterationsDuMarche.filter((a) => a.jusqua !== 'escale') });
    }
    // Traversée RAPIDE (MDG 15 l.21-37) : un seul Test de Rude épreuve résout tout le trajet, hors d'une zone de mer au
    // Test quotidien (SWC 02 l.49) et d'un Détroit que le navire ne remonte pas (MDG 13 l.505).
    if (opts.fast && !zoneDuTrajet(get, from.id, to.id, route.km) && startFastVoyage(get, set, routeId, from.id, to.id, route, seaOpts)) {
      set({ billetEnMain });
      return;
    }
    const seaPlan = garanti(buildSeaPlan(get, routeId, from.id, to.id, route, seaOpts), routeId, 'plan de traversée (`refusDuDepartEnMer`)');
    set({ travelPlan: seaPlan, worldMapOpen: false, travelRecap: null, billetEnMain, ...quitterLeLieu(get()) });
    log(get, set, [entreeDeJalon({
      flux: 'voyage', moment: 'depart', vers: designeLeLieu(get().worldMap, to.id), distance: distanceDeRoute(route.km, routeEnMer(route, get().catalogue)),
      moyen: { navire: { id: seaPlan.vehicle!.id, nom: nomDe(seaPlan.vehicle!) }, eaux: 'mer' },
    })]);
    runSeaDay(get, set);
    return;
  }

  if (devis.peages) payerLesPeages(get, set, devis.peages);

  // Route FLUVIALE JOUÉE (MSRC 7 « Navigation fluviale ») : sur une embarcation (barge…), la descente
  // se JOUE jour par jour (Test de Navigation, table des vents, périls, chavirage) au lieu d'un transport
  // payant. Repli sur le transport payant (« on paie un passeur ») si aucun batelier/embarcation.
  // EER 014 l.7-45 : un vol part de même, sans passage à payer.
  if (devis.coqueFluviale || devis.coqueAerienne) {
    const eaux = devis.coqueAerienne ? 'air' : 'fleuve';
    const navirePlan = garanti((eaux === 'air' ? buildAirPlan : buildRiverPlan)(get, routeId, from.id, to.id, route, mode, { cadence: opts.cadence }),
      routeId, 'plan de descente ou de vol');
    const { vessel, billetEnMain } = get();
    const appareillage: Partial<Pick<Jeu, 'vessel'>> = {};
    if (vessel?.escale !== undefined && accosteEnToutLieu(vessel, get().catalogue) && estLeNavireDeCampagne(navirePlan.vehicle, vessel)) {
      const { escale: _quai, ...enNavigation } = vessel;
      appareillage.vessel = enNavigation;
    }
    set({
      travelPlan: navirePlan, worldMapOpen: false, travelRecap: null,
      billetEnMain: billetApresDepart(billetEnMain, routeId, mode), ...quitterLeLieu(get()), ...appareillage,
    });
    log(get, set, [entreeDeJalon({
      flux: 'voyage', moment: 'depart', vers: designeLeLieu(get().worldMap, to.id), distance: distanceDeRoute(route.km, routeEnMer(route, get().catalogue)),
      moyen: { navire: { id: navirePlan.vehicle!.id, nom: nomDe(navirePlan.vehicle!) }, eaux },
    })]);
    if (eaux === 'air') runAirDays(get, set);
    else runRiverDays(get, set);
    return;
  }

  // Transport payant : le billet (EDO 01 l.142 ; implicite, LDB 51 l.178), payé d'avance au départ de
  // sa première route ; ses routes suivantes partent sans débit.
  let billet = billetApresDepart(get().billetEnMain, routeId, mode);
  const offre = devis.passage?.offre;
  if (offre) {
    if (offre.couvert) log(get, set, [entreeDeGeste(null, { verbe: 'presenterLeBillet', mode })]);
    else {
      const { classeId } = devis.passage!;
      const cost = garanti(devis.passage!.cost, routeId, 'prix du passage');
      // Dépense de GROUPE (LDB 51 l.178) : passage sans bénéficiaire unique → cotisation gloutonne des bourses.
      const debits = payFromGroup(get, set, cost, { motif: 'passage' });
      if (!debits) {
        log(get, set, [entreeDeRefus({ motif: 'bourseInsuffisante', cout: cost })]);
        return;
      }
      log(get, set, faitsDuMouvement(get(), debits, -1, { libelle: t('tour.journal.passage') }));
      billet = offre.suite.length ? { routeId, vehicule: mode, classeId, routesRestantes: offre.suite } : null;
    }
  }

  // Coque transitoire du véhicule du trajet (`Combatant` à PV depuis `vehicles.json` hull) — encaisse les
  // Dégâts des Problèmes de véhicule (`subirLeProbleme`). EDOC 07 l.253
  const fiche = entreeDe('vehicles', mode, catalogue);
  const enPassager = embarqueEnPassager(route, mode, catalogue);
  const coque = devis.possede ? coqueDuVehicule(devis.possede, catalogue) : !enPassager && fiche && vehicleCombatant(fiche);
  const vehicle = coque && { ...coque, kind: 'heros' as const };
  laisserLesVehiculesCasses(get, set);
  const attelage = devis.possede ? [] : naitreLAttelageLoue(mode, catalogue);
  const plan: TravelPlan = {
    routeId, fromPlaceId: from.id, toPlaceId: to.id, mode, departAt: get().gameTime,
    hoursPerDay: hours, km: route.km, kmDone: 0, interrupted: false,
    orders: { cadence: opts.cadence ?? DEFAULT_VOYAGE_ORDERS.cadence },
    ...(allure ? { allure } : {}),
    ...(devis.possede && opts.rythme ? { rythme: opts.rythme } : {}),
    ...(devis.contourne ? { contourne: true as const } : {}),
    ...etatInitialDEtape(get(), 'groupe', routeId, devis),
    ...(vehicle ? { vehicle } : {}),
    ...(attelage.length ? { attelage } : {}),
  };
  set({ travelPlan: plan, worldMapOpen: false, travelRecap: null, billetEnMain: billet, ...(devis.possede ? { party: prendreLesStations(get(), devis.possede) } : {}), ...quitterLeLieu(get()) });
  log(get, set, [entreeDeJalon({
    flux: 'voyage', moment: 'depart', vers: designeLeLieu(get().worldMap, to.id), distance: distanceDeRoute(route.km, routeEnMer(route, get().catalogue)),
    moyen: allure ? { mode, allure } : { mode },
  })]);
  const meneur = meneurDuMonde(get());
  if (meneur) emettreLeDeplacement(get, set, meneur);
  if (enPassager) {
    set({ travelPlan: { ...plan, diseasesAtStart: maladiesAuDepart(get(), 'groupe') } });
    cloturer(get, set, undefined, [{ verbe: 'avancerHorloge', minutes: garanti(devis.plan, routeId, 'plan du voyage').days * MINUTES_PER_DAY }, { verbe: 'debarquer' }]);
    return;
  }
  runTravelDays(get, set);
}

/** Reprend un voyage interrompu (après une embuscade, par exemple). Une fenêtre autre que la carte et le récit qui tient la
 *  main (`surfaceTientLaMain`) le refuse. #4123 */
export function reprendreLeVoyage(get: Get, set: Set): void {
  const plan = get().travelPlan;
  if (!plan || get().battle) return;
  if (surfaceTientLaMain(get(), 'carteDuMonde', 'recitDeVoyage')) return void refuserGeste(get, set, { motif: 'mainTenue' });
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
    if (plan.sea || plan.air) synchroniserAvariesDuNavire(vehicle, vessel, get().catalogue);
    else syncHullWoundsFromVessel(vehicle, vessel, get().catalogue);
  }
  // Le jour INTERROMPU, resté sur `plan.recap` (l'embuscade a lu sa météo), est un jour FINI : il entre
  // au log, et la suite part d'une journée neuve ou de la halte (`runTravelDays`, #2533).
  const interrompu = plan.recap?.days[plan.recap.days.length - 1];
  const logClos = interrompu ? { log: [...(plan.log ?? []), interrompu] } : {};
  const possede = vehiculeDuGroupeEnRoute(get());
  const rendue = possede && coqueDuVehicule(possede, get().catalogue);
  if (rendue) vehicle = { ...rendue, kind: 'heros' };
  set({ travelPlan: { ...plan, interrupted: false, recap: undefined, ...logClos, ...(vehicle ? { vehicle } : {}) }, worldMapOpen: false, travelRecap: null, ...(possede ? { party: prendreLesStations(get(), possede) } : {}) });
  finirAPied(get, set);
  log(get, set, [entreeDeJalon({ flux: 'voyage', moment: 'reprise' })]);
  // Mer (#275 Ronde 2 cran 3, Décision c) : `runSeaDay` ne ré-entre dans AUCUNE FSM — si une cascade de
  // voyage vit ENCORE (suspendue derrière le combat qui vient de finir), son garde de tête est un no-op
  // (l'arbitre la remontre) ; sinon elle enchaîne le jour suivant (`buildSeaDayCascade`).
  if (plan.sea) { runSeaDay(get, set); return; }
  if (plan.river) { runRiverDays(get, set); return; } // descente fluviale : résolution fluviale
  if (plan.air) { runAirDays(get, set); return; }
  runTravelDays(get, set);
}

/** Le récapitulatif du segment de voyage qui part de `plan`, ses journées `days`. PUR. */
export function segmentDuVoyage(plan: TravelPlan, days: TravelRecapDay[]): TravelRecap {
  return { depart: plan.fromPlaceId, arrivee: plan.toPlaceId, route: plan.routeId, mode: plan.mode, status: 'arrived', km: plan.km, kmDone: plan.kmDone, days };
}

/** ÉMETTEUR UNIQUE d'`onFinDuVoyage` : le trajet des `voyageurs` s'achève à son lieu d'arrivée. DSLF 079 l.69 */
export function emettreLaFinDuVoyage(get: Get, set: Set, voyageurs: VoyageursDuTrajet): void {
  const audience = effectifDesVoyageurs(get(), voyageurs).filter((h) => !h.dead);
  get().ecrireAuJournal(entreesDeLEmission(get, set, (sink) => emitCombatEvent('onFinDuVoyage', { get, set, battle: null, audience, sink })));
}

/** Clôt le récapitulatif du segment de voyage : statut, distance parcourue, suite du trajet ; à l'arrivée, les bêtes de charge
 *  repartent (`finirLePortage`). */
export function finishRecap(get: Get, set: Set, recap: TravelRecap | null | undefined, status: TravelRecap['status'], then?: TravelThen, dureeMin?: number): void {
  if (!recap) return;
  recap.status = status;
  recap.kmDone = get().travelPlan?.kmDone ?? recap.km;
  set({ travelRecap: { ...recap, days: [...recap.days], then: structuredClone(then), dureeMin } }); // #2097
  if (status !== 'arrived') return;
  emettreLaFinDuVoyage(get, set, 'groupe');
  const parties = finirLePortage(get, set);
  if (parties.length) log(get, set, parties);
}

/** La vitesse (km/h) du trajet en cours, telle que le groupe la tient aujourd'hui : l'Encombrement et les États du moment à pied,
 *  l'allure et les Incidents de la veille en selle ou à l'attelage, l'état et le rythme de la machine. EDOC 07 l.280 ; EW 16 l.35-41 */
export function vitesseDuTrajet(s: Jeu & CatalogueDeLaPartie): number {
  const { catalogue: cat, worldMap, party, possessions } = s;
  const plan = garanti(s.travelPlan, 'vitesseDuTrajet', 'trajet en cours');
  const route = garanti(worldMap?.routes.find((r) => r.id === plan.routeId), plan.routeId, 'route du trajet');
  const possede = vehiculeDuGroupeEnRoute(s);
  const mene = possede ? tractionDe(s, possede, cat, rythmeDuTrajet(s, cat)?.bonusM) : { attelage: attelageDuTrajet(s, cat) };
  return vitesseSurLaRoute(worldMap, solDeLaRoute(worldMap, route, plan.contourne, possede, cat), party, possessions, plan.mode, vehiculeAuPas(plan, cat) ? (possede && plan.allure && 'pas') : plan.allure, cat, mene,
    plan.etapes === undefined ? undefined : { nombre: plan.etapes, heures: plan.hoursPerDay, deMarche: plan.etapesDeMarche });
}

/** Boucle jour par jour jusqu'à l'arrivée (ou l'interruption par une péripétie). */
function runTravelDays(get: Get, set: Set): void {
  const worldMap = get().worldMap!;
  const base = baseHoursPerDay(worldMap);
  // Récapitulatif du SEGMENT (audit M4) — depuis le départ, ou depuis la reprise.
  const plan0 = get().travelPlan;
  // Empreinte des maladies DÉJÀ portées au départ — posée une seule fois par trajet (une reprise
  // après interruption retrouve celle du départ). Lue par la Phase d'arrivée (EDOC 09 l.21).
  if (plan0 && !plan0.diseasesAtStart) set({ travelPlan: { ...plan0, diseasesAtStart: maladiesAuDepart(get(), 'groupe') } });
  // SEGMENT courant seulement — les journées passées ont été lues à leur halte du soir.
  const recap: TravelRecap | null = plan0 ? segmentDuVoyage(plan0, []) : null;
  let guard = 0;
  let change: EntreeDuJournal | undefined;
  while (true) {
    guard += 1;
    if (guard > 400) break; // garde-fou (durée d'année) — un trajet ne dure jamais autant
    const plan = get().travelPlan;
    if (!plan || plan.interrupted) return;
    const route = worldMap.routes.find((r) => r.id === plan.routeId);
    const to = placeById(worldMap, plan.toPlaceId);
    if (!route || !to) { set({ travelPlan: null }); return; }
    // Le camp qu'une interruption a coupé. DSLF 116 l.5
    if (campDu(get(), 'groupe')) {
      set({ travelPlan: { ...plan, land: { marchHeroes: [] } } });
      jouerLaJournee(get, set, [etapeDuCampDuSoir('groupe')], { title: t('step.campDuSoir'), purpose: 'travelDay' }, traverseeCommandee(get()));
      return;
    }
    if (plan.stage?.reposAuCamp === 'du') { resterAuCamp(get, set, recap); return; }
    if (plan.stage?.reposAuCamp === 'pris') { finirLeJourAuCamp(get, set); continue; }
    const party = get().party;
    const possede = vehiculeDuGroupeEnRoute(get());
    const remis = vehiculeDeNouveauEnRoute(get());
    if (remis) {
      set({ travelPlan: { ...plan, mode: remis.vehicleId as TravelMode, allure: plan.allureQuittee, allureQuittee: undefined }, party: prendreLesStations(get(), remis) });
      change = entreeDeGeste(null, { verbe: 'reprendreLeVehicule', vehicule: { id: remis.uid, nom: dataLabel(possessionLabel(remis, get().catalogue)) } });
      log(get, set, [change]);
      if (recap) recap.mode = remis.vehicleId as TravelMode;
      continue;
    }
    const montes = partyFullyMounted(party, get().possessions, get().catalogue);
    // SWC 05 l.161, l.172-173 ; EDOC 07 l.268
    const quitte = possede ? !vehiculesDeRoute(get(), get().catalogue).some((v) => v.uid === possede.uid) : plan.mode === 'monture' && !montes;
    if (quitte || (plan.allureQuittee && !plan.vehicle && montes && hoursTravelledToday(get()).foot < 1e-9)) {
      const mode = quitte ? 'pied' : 'monture';
      set({ travelPlan: { ...plan, mode, allure: quitte ? undefined : plan.allureQuittee, allureQuittee: quitte ? plan.allure ?? (possede ? undefined : 'pas') : undefined } });
      change = entreeDeGeste(null, { verbe: quitte ? 'continuerAPied' : 'reprendreLaSelle' });
      log(get, set, [change]);
      if (recap) recap.mode = mode;
      continue;
    }
    const mene = possede ? tractionDe(get(), possede) : { attelage: attelageDuTrajet(get()) };

    const auPas = vehiculeAuPas(plan, get().catalogue);
    const kmh = vitesseDuTrajet(get());
    const arret = (possede && refusDeRouler(get(), possede)) || (kmh <= 0 ? { motif: 'surcharge' as const } : null);
    if (arret) {
      set({ travelPlan: { ...plan, interrupted: true } });
      log(get, set, [entreeDeRefus(arret)]);
      finishRecap(get, set, recap, 'stalled');
      return;
    }

    // Déjà à destination (reprise d'un voyage interrompu sur le dernier kilomètre) : on arrive
    // sans rejouer une journée (ni fatigue ni péripéties — elles ont déjà été tirées ce jour-là).
    if (plan.km - plan.kmDone < 1e-9) {
      const dureeMin = get().gameTime - garanti(plan.departAt, plan.routeId, 'départ du voyage'); // AVANT le null
      const atStart = plan.diseasesAtStart ?? [];
      set({ travelPlan: null, ...avecLaRouteFinie(get(), get().compagnieDuGroupe, plan.routeId, get().gameTime) });
      log(get, set, [entreeDeJalon({ flux: 'voyage', moment: 'arrivee', lieu: designeLeLieu(get().worldMap, to.id) }), ...travelArrivalCare(get, set, 'groupe'), ...declareArrivalDiseases(get, set, 'groupe', atStart)]);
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
    const budget = travelDayBudget(plan.hoursPerDay, prior);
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
    // Les bêtes qu'une séquelle blesse ce matin, avant que la journée en selle n'en pose une autre.
    const betes = etapeDesBetesMenees(get);
    const forcedEligible = plan.allure === 'galop' && plan.mode !== 'monture' && !auPas && mene.attelage.length > 0;
    // Sans conducteur qui puisse tenter la Conduite d'attelage, l'attelage ne part pas au pas de course : la journée suit
    // la cadence de base.
    // Chaque Test de Conduite d'attelage au km est une ÉTAPE de la cascade `travelDay`, chaînée par insertions
    // successives jusqu'au premier échec ; sans siège humain au conducteur, le pilote du jour la joue.
    // `finirLaChaine` avance le temps et `continueTravelDayAfterCascade` reporte la progression et l'état de l'attelage.
    // EW 16 l.35-39
    const premierKm = (forcedEligible ? buildForcedPaceStep(get(), undefined, kmLeft, 0, 0, 0) : undefined)
      ?? marcherALaMachine(get, set, { kmLeft, km: 0, hours: 0 }).etape;
    if (premierKm) {
      const recapDay: TravelRecapDay = { kmFrom: plan.kmDone, kmTo: plan.kmDone, hours: 0, lines: [], ...meteoQuiTient(plan) };
      recap?.days.push(recapDay);
      if (recap) set({ travelPlan: { ...get().travelPlan!, recap } });
      // Les Étapes du jour s'ouvrent au bout de la chaîne de Conduite, qui connaît les km du jour (`finirLaChaine`).
      const daySteps = buildTravelDayCascade(get, set, route, [], undefined);
      jouerLaJournee(get, set, [...betes, premierKm, ...daySteps], { title: t('tf.titreDuJourForce'), purpose: 'travelDay' }, traverseeCommandee(get()));
      return; // la clôture de la cascade (continueTravelDayAfterCascade) finalise le jour
    }
    const hoursToday = Math.min(budget, kmLeft / kmh);
    const sante = avancerLeTrajet(get, Math.round(hoursToday * 60));
    addTravelHoursToday(get, set, today0, possede ? 'monture' : plan.mode, hoursToday);
    // La halte n’avance pas le temps de sommeil ici. Son repas précède l’entretien de la nuit.
    const kmDone = Math.min(plan.km, plan.kmDone + hoursToday * kmh);
    set({ travelPlan: { ...get().travelPlan!, kmDone } });
    const recapDay: TravelRecapDay = {
      kmFrom: plan.kmDone, kmTo: kmDone, hours: hoursToday,
      lines: recapDe(change ? [change] : []),
      entries: [],
      ...meteoQuiTient(plan),
    };
    recap?.days.push(recapDay);

    // Fin de journée de route À PIED : fatigue d'Encombrement (non-jetée) + recensement des héros en MARCHE FORCÉE
    // au cœur de sa règle (LDB 51 l.195 ; LDB 61 l.35-48 ; CRB 085 l.51). Le JET de marche forcée est DIFFÉRÉ : s'il y a une halte de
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
      const overBudget = heuresDeRoute(prior) + hoursToday > base + 1e-9 && !prior.marched && !!entreeOfferteDe('regles', 'temps-de-voyage', get().catalogue);
      for (const h of party) {
        if (h.dead || h.outOfRencontre) continue;
        if (crossedFatigue) { const fatigue = applyTravelFatigue(h, get().catalogue); dayLines.push(...fatigue); recapDay.lines.push(...recapDe(fatigue)); }
        if (overBudget) marchHeroes.push(h.id);
      }
      if (overBudget && marchHeroes.length) markMarchedToday(get, set, today0);
      if (dayLines.length) set({ party: [...party] });
    }
    log(get, set, dayLines);

    // EDOC 07 l.142-174 ; #340
    const enRoute = plan.mode === 'monture' ? partyMounts(party, get().possessions, get().catalogue)
      : possede && plan.allure ? betesAttelees(get(), possede.uid).map((possession) => ({ possession, profile: profilDeRoute(laBeteEnJeu(get(), possession), get().catalogue) })) : [];
    const fatigue = fatigueDuJour(get, set, enRoute, hoursToday, auPas ? 'pas' : plan.allure ?? 'pas', prior.mount);
    log(get, set, fatigue.applique);
    recapDay.lines.push(...recapDe(fatigue.applique));

    // Sous-système OPTIONNEL « Voyage par Étapes » (EDOC 8, parent `voyage-etapes`) : les Étapes que le jour ouvre
    // et clôt ; puis les PÉRIPÉTIES du jour (d'auteur puis table d10 RAW). TOUS les JETS du jour (Activités d'Étape,
    // Exposition de fin d'Étape, Survie/Perception des péripéties) sont des ÉTAPES d'une CASCADE influençable
    // (`purpose:'travelDay'`, Chance/Pacte/Résilience) — plus d'auto-résolution inline. Ordre RAW (l.10)
    // : Météo → activités → péripéties.
    const daySteps = [...fatigue.insert, ...betes, ...buildTravelDayCascade(get, set, route, marchHeroes, kmDone, sante)];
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

/** Le jour que le groupe passe au camp sans marcher (`passerLeJourAuCamp`) : les heures d'une journée de route, puis sa halte. DSLF 119 l.39-41 */
function resterAuCamp(get: Get, set: Set, recap: TravelRecap | null): void {
  const lignes = passerLeJourAuCamp(get, set);
  log(get, set, lignes);
  const plan = garanti(get().travelPlan, 'reposAuCamp', 'trajet en cours');
  recap?.days.push({ kmFrom: plan.kmDone, kmTo: plan.kmDone, hours: 0, lines: recapDe(lignes), entries: [], ...meteoQuiTient(plan) });
  const journee = avancerLeTrajet(get, Math.round(plan.hoursPerDay * 60));
  set({ travelPlan: { ...garanti(get().travelPlan, 'reposAuCamp', 'trajet en cours'), land: { marchHeroes: [] }, ...(recap ? { recap } : {}) } });
  jouerLaJournee(get, set, journee, { title: t('step.jourDeRepos'), purpose: 'travelDay' }, traverseeCommandee(get()));
}

/** Reprise au MATIN après la halte de nuit, à la sortie du bilan de la fenêtre `repos`. */
export function continueTravelAfterNight(get: Get, set: Set): void {
  const plan = get().travelPlan;
  if (!plan || plan.interrupted || get().battle) return;
  if (plan.sea) { runSeaDay(get, set); return; } // traversée maritime : la journée suivante est navale
  if (plan.river) { runRiverDays(get, set); return; } // descente fluviale : la journée suivante est fluviale
  if (plan.air) { runAirDays(get, set); return; }
  // Le transporteur repart au matin avec des bêtes fraîches (`maison`).
  if (plan.attelage) set({ travelPlan: { ...plan, attelage: naitreLAttelageLoue(plan.mode, get().catalogue) } });
  runTravelDays(get, set);
}

/**
 * MÉTÉO D'ÉTAPE (#1426) — UNE table par SAISON, DÉRIVÉE de la donnée (`weather.json` : des
 * fourchettes PLATES `{min, max, weather}`, les DEUX bornes authorées), jamais réécrite à la main.
 * Les deux bornes viennent de la rangée : reconstruire la basse par POSITION donnerait deux vérités
 * sur un même jet — la rangée APPLIQUÉE (`step.table.result`) et la ligne AFFICHÉE (`weatherFromRoll`,
 * qui lit les `min` authorés) divergeraient dès qu'une borne est éditée au Codex.
 * La saison du profil de voyage de la route (`saisonDeLaRoute`), prise une fois à l'ouverture de l'Étape et portée par
 * son `meta`, choisit la TABLE, jamais un modificateur de dé (EDOC 08 l.50, l.92). Le `mod` de l'étape somme le
 * décalage de la région de la route quand ce profil l'admet (`decalageMeteoDeLaRoute`, EDOC 08 l.62-66) et celui d'un
 * événement (`TravelPlan.prochaineMeteo`, EDOC 08 l.230), borné à la table (`clamp: 'plage'`, MyEdO/game#5490) ; la
 * dernière rangée de chaque saison, ouverte en haut, lit le résultat au-delà de la dernière face (EDOC 08 l.230 ;
 * LDB 40 l.86 ; MDG 15 l.174).
 */
const STAGE_WEATHER_KIND = 'etape-meteo';

/** Le décalage `mod` du jet de météo d'étape (EDOC 08 l.62-66, l.230), borné à la table (MyEdO/game#5490) ; rien sans décalage. */
const decalageDeLaMeteo = (mod: number) => (mod === 0 ? {} : { mod, clamp: 'plage' as const });
const STAGE_WEATHER_STEP_ID = 'etape-meteo';
const ETAPE_FIN_KIND = 'etapeFinDEtape';
const ETAPE_CAMP_KIND = 'etapeCamp';
const stageWeatherTableId = (season: SaisonDeMeteo['id']): string => `stage-weather-${season}`;

/** Les rangées de la table d'une saison : la fourchette AUTHORÉE de `weather.json`, ouverte par `tableOuverte`, l'id
 *  stable étant la météo. Aucune borne n'est recalculée — c'est ce que `weatherFromRoll` lit pour la ligne montrée. */
export const stageWeatherRows = (entries: readonly (BandeOuverte & { weather: { id: string } })[]): TableStepRow[] =>
  tableOuverte(entries).map((r) => ({ id: r.weather.id, min: r.min, max: r.max }));

/** Les tables de météo par saison — FAMILLE dérivée de `weather` du catalogue lu (#1692) : chaque catalogue a les
 *  siennes, donc une saison ajoutée au Codex a sa table et une saison retirée n'en a plus — pour TOUS les lecteurs, y
 *  compris une cascade reprise d'une sauvegarde, jamais seulement pour celui qui ouvre l'étape. */
const tablesDeMeteo = memoParIdentite((cat: Catalogue) => new Map<string, TableStepDef>(
  collectionDuCatalogue('weather', cat).map((saison) => [stageWeatherTableId(saison.id), {
    label: t('step.stageWeather'),
    die: weatherDie(saison.id, cat),
    rows: stageWeatherRows(saison.entries),
    lines: (die) => [weatherCondition(weatherFromRoll(die, saison.id, cat), cat).label],
  }]),
));

/** Le `meta` d'une étape de l'Étape de rang `etape` du trajet des `voyageurs`, un jour qui finit à `kmFin` km, au nombre
 *  d'Étapes de sa pose (`kmAuSoir`). */
const metaDeLEtape = (get: Get, voyageurs: VoyageursDuTrajet, etape: number, kmFin: number) =>
  ({ etape, kmFin, etapes: garanti(trajetDEtape(get(), voyageurs)?.etapes, 'etapes', 'Étapes du trajet'), ...metaDesVoyageurs(voyageurs) });

/** Les km parcourus au soir que porte l'étape `step` (`metaDeLEtape`), au rang d'Étape qu'ils valaient à sa pose quand le
 *  trajet dure ce que durent ses Étapes (`dureParSesEtapes`), leur nombre changé depuis. LSS 34 l.7 */
function kmAuSoir(get: Get, step: CascadeStep): number {
  const voyageurs = voyageursDuMeta(step.meta);
  const kmFin = Number(garanti(step.meta?.kmFin, step.id, 'km parcourus au soir'));
  if (!dureParSesEtapes(get(), voyageurs)) return kmFin;
  const trajet = garanti(trajetDEtape(get(), voyageurs), step.id, 'trajet en cours');
  return Math.min(trajet.km, (kmFin * dureeDuPlan(trajet, Number(step.meta?.etapes))) / dureeDuPlan(trajet));
}

const METEO_PREVUE_KIND = 'meteoPrevue';

/** L'étape `spec` au tirage déjà tombé `prevue`, relu à sa table. */
function etapeDuTempsPrevu(get: Get, spec: Omit<TableSpec, 'table'>, { roll, ...table }: NonNullable<TravelPlan['meteosPrevues']>[string]): BuiltCascadeStep | undefined {
  return tableStepDone({ ...spec, table }, lireEnTable(table, { roll, total: roll + (table.mod ?? 0) }, { get }), get().catalogue);
}

/** Fait tomber d'avance, pour `lanceur`, la Météo des Étapes à venir du trajet terrestre du groupe qui s'ouvrent dans les `jours`
 *  jours, sans passer la saison en cours ; `false` : aucune à prévoir. ISS 12 l.33-35 ; EDOC 08 l.50 */
export function prevoirLaMeteo(get: Get, set: Set, jours: number, lanceur: Combatant): boolean {
  const s = get(), plan = s.travelPlan;
  const route = s.worldMap?.routes.find((r) => r.id === plan?.routeId);
  if (!s.worldMap || !plan || !route || plan.etapes === undefined || plan.sea || plan.river || plan.air) return false;
  const saison = saisonDeLaRoute(s, plan.routeId, s.catalogue);
  const kmParJour = plan.hoursPerDay * vitesseDuTrajet(s);
  if (kmParJour <= 0) return false;
  const steps: BuiltCascadeStep[] = [];
  for (let index = plan.etapesOuvertes ?? 0, rang = 1; index < plan.etapes; index += 1, rang += 1) {
    const jour = Math.ceil(Math.max(0, seuilDEtape(plan, index) - plan.kmDone) / kmParJour);
    if (jour > jours || saisonDeLaRoute({ ...s, gameTime: s.gameTime + jour * MINUTES_PER_DAY }, plan.routeId, s.catalogue).id !== saison.id) break;
    const prevue = plan.meteosPrevues?.[index];
    const spec: Omit<TableSpec, 'table'> = {
      id: `${METEO_PREVUE_KIND}${suffixeDEtape(index)}`, kind: METEO_PREVUE_KIND, actorId: lanceur.id, icon: 'voyage/vague', label: t('step.stageWeather'),
      stake: stakeRef('voyage', STAGE_WEATHER_KIND, undefined, s.catalogue), meta: { etape: index, rang },
    };
    pousseSi(steps, prevue ? etapeDuTempsPrevu(get, spec, prevue) : tableStep({
      ...spec, table: { tableId: stageWeatherTableId(saison.id), ...decalageDeLaMeteo(decalageMeteoDeLaRoute(s.worldMap, plan.routeId, s.catalogue) + (rang === 1 ? plan.prochaineMeteo?.mod ?? 0 : 0) + decalageDeMeteoDesVoyageurs(s, 'groupe')) },
    }));
  }
  if (!steps.length) return false;
  jouerLaSequence(get, set, { title: t('step.stageWeather'), icon: 'voyage/vague', purpose: 'test', steps });
  return true;
}

/** La Météo « au début de chaque étape » de rang `index` (EDOC 08 l.50) du trajet des `voyageurs`, un jour qui finit à
 *  `kmFin` km. Construite quand l'Étape s'ouvre, elle sert le `mod` du prochain jet qu'un événement des Étapes passées a
 *  posé (EDOC 08 l.230). Son applier ouvre l'Étape et insère ce que son temps commande. */
function etapeDeMeteo(get: Get, voyageurs: VoyageursDuTrajet, index: number, kmFin: number): BuiltCascadeStep[] {
  const { catalogue, travelPlan, worldMap } = get();
  const { routeId } = garanti(trajetDEtape(get(), voyageurs), 'etape-meteo', 'trajet en cours');
  const saison = saisonDeLaRoute(get(), routeId, catalogue);
  const prevue = voyageurs === 'groupe' ? travelPlan?.meteosPrevues?.[index] : undefined;
  const steps: BuiltCascadeStep[] = [];
  const spec: Omit<TableSpec, 'table'> = {
    id: `${STAGE_WEATHER_STEP_ID}${suffixeDEtape(index)}`, kind: STAGE_WEATHER_KIND, worldOwner: true, icon: 'voyage/vague',
    label: t('step.stageWeather'),
    stake: stakeRef('voyage', STAGE_WEATHER_KIND, undefined, catalogue),
    meta: { ...metaDeLEtape(get, voyageurs, index, kmFin), saison: saison.id },
  };
  pousseSi(steps, prevue ? etapeDuTempsPrevu(get, spec, prevue) : tableStep({
    ...spec, table: { tableId: stageWeatherTableId(saison.id), ...decalageDeLaMeteo(decalageMeteoDeLaRoute(worldMap, routeId, catalogue) + (travelPlan?.prochaineMeteo?.mod ?? 0) + decalageDeMeteoDesVoyageurs(get(), voyageurs)) },
  }));
  return steps;
}

/** Le Test au départ du trajet des `voyageurs` que porte son profil de voyage (`profilDuTrajet`, `etapeOrientation`), aucun
 *  sans. EDOC 08 l.27 */
function etapeDOrientation(get: Get, voyageurs: VoyageursDuTrajet): BuiltCascadeStep[] {
  const { catalogue, worldMap } = get();
  const { routeId, contourne } = garanti(trajetDEtape(get(), voyageurs), 'etapeOrientation', 'trajet en cours');
  return profilDuTrajet(worldMap, routeId, contourne, catalogue).orientation
    ? [coutureStep({ id: 'etape-orientation', kind: 'etapeOrientation', icon: 'voyage/boussole', label: t('step.stageOrientation'), meta: metaDesVoyageurs(voyageurs) })]
    : [];
}

/** La fin de l'Étape de rang `index` du trajet des `voyageurs` (`etapeFinDEtape`), un jour qui finit à `kmFin` km : son
 *  applier insère les jets d'Exposition, puis l'ouverture de l'Étape suivante si le jour l'atteint. EDOC 08 l.90 */
const etapeDeFinDEtape = (get: Get, voyageurs: VoyageursDuTrajet, index: number, kmFin: number): BuiltCascadeStep =>
  coutureStep({ id: `stage-fin${suffixeDEtape(index)}`, kind: ETAPE_FIN_KIND, icon: 'repos/froid', label: t('step.stageFin'), meta: metaDeLEtape(get, voyageurs, index, kmFin) });

/** Le camp du soir de l'Étape en cours des `voyageurs` (`ouvrirLeCamp`), sa fin derrière lui : celui d'une compagnie du tour suit les
 *  postes de l'Étape `meta`, celui du groupe finit sa journée. DSLF 116 l.5 */
const etapeDuCampDuSoir = (voyageurs: VoyageursDuTrajet, meta: CascadeStepMeta = {}): BuiltCascadeStep =>
  coutureStep({ id: `etape-camp${suffixeDEtape(meta.etape as number | undefined)}`, kind: ETAPE_CAMP_KIND, icon: 'repos/campement', label: t('step.campDuSoir'), meta: { ...meta, ...metaDesVoyageurs(voyageurs) } });

/** Les km que le groupe aura parcourus au soir, sa chaîne de Conduite comprise. EDOC 07 l.229 */
function kmDuGroupeAuSoir(get: Get): number {
  const plan = garanti(get().travelPlan, 'etapeCamp', 'trajet en cours');
  return Math.min(plan.km, plan.kmDone + (plan.land?.forcedPaceResult?.km ?? 0));
}

/**
 * La première Étape EDOC que le trajet des `voyageurs`, `kmFin` km parcourus, ouvre ou clôt (EDOC 08 l.9) : au départ, le
 * Test qui change le nombre d'Étapes (l.27) puis la Météo de la première (l.50), sinon la fin de l'Étape en cours si la
 * suivante s'ouvre ou si l'arrivée la clôt (l.90). La suite se chaîne pas à pas, chaque ouverture construite quand on
 * l'atteint : l'applier de la Météo de k insère la fin de k si elle est due, celui de la fin de k la Météo de k+1. Un
 * jour qui n'en ouvre aucune ne tire ni Météo, ni Activité, ni Rencontre : celle de l'Étape en cours tient
 * (`meteoQuiTient`). Rien sous la règle `voyage-etapes` éteinte. MyEdO/game#7127
 *
 * La Météo est un dé de MONDE sur la table de SA SAISON ; le siège qui possède l'environnement la POSE (« Dés fixés »)
 * ou la voit passer. Ce qui DÉPEND du résultat (Test de Résistance de traversée, postes d'Étape) vit dans son APPLIER.
 */
export function etapesDuJour(get: Get, voyageurs: VoyageursDuTrajet, kmFin: number): BuiltCascadeStep[] {
  const plan = trajetDEtape(get(), voyageurs);
  if (!plan || plan.etapes === undefined || !regle('voyage-etapes', get().catalogue)) return [];
  const ouvertes = plan.etapesOuvertes ?? 0;
  if (ouvertes === 0) return [...etapeDOrientation(get, voyageurs), ...etapeDePlanification(get, voyageurs), ...etapeDeMeteo(get, voyageurs, 0, kmFin)];
  return finDEtapeAtteinte(plan, ouvertes - 1, kmFin) ? [etapeDeFinDEtape(get, voyageurs, ouvertes - 1, kmFin)] : [];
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
 * ouvrira, `finirLaChaine`) ; puis les péripéties d'auteur et les rencontres du jour (`rencontresDuJour`).
 * LDB 51 l.208 ; CRB 076 l.183. Le build ne consomme pas d'aléa (les jets vivent dans les étapes / appliers). Renvoie `[]`
 * s'il n'y a AUCUN jet : l'appelant finalise alors directement.
 */
function buildTravelDayCascade(
  get: Get, set: Set, route: MapRoute, marchHeroes: string[], kmFin: number | undefined, sante: BuiltCascadeStep[] = [],
): CascadeStep[] {
  const steps = kmFin === undefined ? [] : [...sante, ...etapesDuJour(get, 'groupe', kmFin)];

  // Les péripéties d'AUTEUR (une étape de MONDE par péril), puis les rencontres du jour (`rencontresDuJour`) :
  // un dé de MONDE à table, que le siège qui possède l'environnement POSE ou voit passer. LDB 51 l.208 ; CRB 076 l.183
  steps.push(...buildAuthorPerilSteps(route, LAND_PERIL_INTERRUPT, get().scene?.id));
  steps.push(...rencontresDuJour(get, route, 'route-peripetie'));
  const trajet = garanti(get().travelPlan, 'travelPlan', 'trajet en cours');
  if (trajet.etapes !== undefined && regle('voyage-etapes', get().catalogue) && campeAuSoir(get(), trajet)) steps.push(etapeDuCampDuSoir('groupe'));

  // Contexte du jour relu par la clôture (arrivée/halte, recalculée depuis `plan.kmDone` — posé avant
  // le build sur le chemin synchrone, ou par la chaîne `rythmeForceATerre` sur le chemin différé).
  // La suite différée d'une péripétie qui interrompt s'y posera (`markLandInterrupt`).
  set({ travelPlan: { ...get().travelPlan!, land: { marchHeroes: [...marchHeroes] } } });
  return steps;
}

/** Lignes STRUCTURÉES d'une étape de cascade DÉJÀ committée, phase-taguée (#349, dette 3) — un pas
 *  BATCH déplie ses PARTICIPANTS (chacun porte SA conséquence, `etapePosteEnBande`) ;
 *  un pas MONO lit `step.outcome`. `phaseOfKind` (`noyau/recapLine.ts`) rattache la ligne à sa phase — `undefined`
 *  pour un `kind` hors catalogue (silencieux). */
export function stepRecapLines(step: CascadeStep): RecapLine[] {
  const phase = phaseOfKind(step.kind);
  const raw = step.participants ? step.participants.flatMap((p) => p.outcome ?? []) : (step.outcome ?? []);
  return phase ? raw.map((l) => ({ ...l, phase })) : raw;
}

/**
 * Clôture de la cascade du jour terrestre (`purpose:'travelDay'`, appelée par le store) : le jour est
 * fini de se JOUER (postes/exposition/péripéties validés) — reste à enchaîner. Sans halte de nuit (arrivée,
 * interruption), joue d'abord les Tests de marche forcée, dont la clôture revient ici ; sinon les DIFFÈRE à la
 * cascade de nuit (`travelMarch`). Puis : interruption (péripétie) →
 * recap `interrupted` + suite différée ; arrivée au lieu (`arriverAuLieu`) ; sinon → halte de nuit (`ouvrirLeRepos`).
 * Efface le contexte transitoire du jour. Renvoie `true` (le segment est toujours clos ici).
 * `done` : la cascade `travelDay` FINALISÉE (`dispatchCascadeDone`, `combat/clotureDeLaCascade.ts`) — ses étapes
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
  finirAPied(get, set);
  // Attelage FORCÉ : le temps a avancé à la fin de la chaîne de Conduite.
  const fp = ctx?.forcedPaceResult;
  if (fp) {
    const kmDone = Math.min(plan.km, plan.kmDone + fp.km);
    set({ travelPlan: { ...get().travelPlan!, kmDone } });
    if (recapDay) recapDay.hours = fp.hours;
  }
  if (recapDay) recapDay.kmTo = get().travelPlan!.kmDone;
  // Arrivée recalculée depuis `plan.kmDone` À JOUR (posé au build sur le chemin synchrone, ci-dessus
  // sur le chemin différé) — source UNIQUE, sans champ `LandDayContext.arrived` figé au build.
  const arrived = (get().travelPlan?.km ?? 0) - (get().travelPlan?.kmDone ?? 0) < 1e-9;
  const interrompu = get().travelPlan!.interrupted;
  // Sans halte, le Test de marche forcée suit la journée, et sa clôture la finit. LDB 51 l.195 ; MyEdO/game#5859
  const marche = interrompu || arrived ? etapesDeLaMarche(get, ctx?.marchHeroes ?? []) : [];
  if (marche.length) {
    set({ travelPlan: { ...get().travelPlan!, land: { ...ctx!, marchHeroes: [], forcedPaceResult: undefined } } });
    jouerLaJournee(get, set, nightBands(marche, get), { title: t('step.marcheForcee'), purpose: 'travelDay' }, false);
    return true;
  }
  // Chaque sortie du jour (interruption, arrivée, halte) part avec ses événements rangés (#4005).
  if (recapDay) rangerLesEvenements(get, set, recapDay);
  // Le Plein air ou le camp réussi de l'Étape en cours dispense chacune de ses nuits. EDOC 08 l.141 ; DSLF 119 l.33
  const { stage: etape, log: joursClos } = get().travelPlan!;
  const jourClos = recapDay ?? joursClos?.slice(-1)[0];
  if (jourClos && etape && dispenseParLePleinAir(etape)) jourClos.pleinAir = true;

  // Efface le contexte transitoire du jour (l'Étape en cours, elle, tient jusqu'à la suivante) ; le `recap` d'un jour
  // INTERROMPU reste jusqu'à `reprendreLeVoyage`, qui le clôt au log (#2533, 2026-10-09 01:51).
  set({ travelPlan: { ...get().travelPlan!, land: undefined, ...(interrompu ? {} : { recap: undefined }) } });

  // INTERRUPTION (une péripétie, sa suite différée ; une scène quittée en route) : le voyage s'arrête sur le récit.
  if (interrompu) {
    finishRecap(get, set, recap, 'interrupted', ctx?.interrupt);
    return true;
  }
  if (!route || !ctx) { set({ travelPlan: null }); return true; }

  if (arrived) {
    // Durée RÉELLE du voyage — CAPTURÉE avant que `travelPlan` ne soit remis à `null`.
    const dureeMin = get().gameTime - garanti(plan.departAt, plan.routeId, 'départ du voyage');
    const atStart = get().travelPlan?.diseasesAtStart ?? [];
    set({ travelPlan: null, ...avecLaRouteFinie(get(), get().compagnieDuGroupe, plan.routeId, get().gameTime) });
    const care = [...travelArrivalCare(get, set, 'groupe'), ...declareArrivalDiseases(get, set, 'groupe', atStart)];
    if (recapDay) recapDay.lines.push(...recapDe(care));
    log(get, set, [entreeDeJalon({ flux: 'voyage', moment: 'arrivee', lieu: designeLeLieu(get().worldMap, plan.toPlaceId) }), ...care]);
    finishRecap(get, set, recap, 'arrived', undefined, dureeMin);
    arriverAuLieu(get, set, garanti(placeById(get().worldMap!, plan.toPlaceId), plan.toPlaceId, 'lieu d’arrivée'));
    return true;
  }
  // Nuit en route : HALTE — fenêtre `repos` (auberge de relais si la route en a, sinon campement). Le
  // voyage se suspend ; la sortie du bilan reprend la route au matin. La MARCHE FORCÉE du jour
  // ouvre la cascade de la nuit (influençable) via `travelMarch`.
  const travelDay: TravelRecapDay | undefined = recapDay ? { ...recapDay, lines: [...recapDay.lines] } : undefined;
  openRouteHalt(get, set, route, ctx.marchHeroes, travelDay);
  return true;
}

/** L'embuscade `suivante` jointe à celle qui attend : leurs bandes ensemble, sous la surprise la plus lourde. */
function embuscadeJointe(attendue: EmbuscadeDeRoute, suivante: EmbuscadeDeRoute): EmbuscadeDeRoute {
  const surprises = [false, 'groupe', true] as const;
  const bande = [...attendue.bande ?? [], ...suivante.bande ?? []];
  const victoires = [attendue.victoire, suivante.victoire].filter((v) => v !== undefined);
  return {
    ...suivante, ...attendue, noSurprise: garanti(surprises.find((s) => s === attendue.noSurprise || s === suivante.noSurprise), attendue.encounter, 'surprise de l’embuscade'),
    ...(bande.length ? { bande } : {}), ...(victoires.length ? { victoire: victoires.reduce<Flow | undefined>(flowALaSuite, undefined) } : {}),
  };
}

/** Pose l'INTERRUPTION du jour sur le contexte terrestre (relue par `continueTravelDayAfterCascade`), et son jalon ; deux
 *  embuscades n'en font qu'une (`embuscadeJointe`). */
function markLandInterrupt(get: Get, set: Set, then: TravelThen): EntreeDuJournal[] {
  const plan = garanti(get().travelPlan, 'markLandInterrupt', 'trajet interrompu');
  if (plan.land) {
    // EDOC 08 l.157.
    const gardee: TravelThen = then.kind === 'ambush' && !then.noSurprise && groupeAuxAguets(plan.stage)
      ? { ...then, noSurprise: 'groupe' } : then;
    const attendue = plan.land.interrupt;
    const interrupt = gardee.kind === 'ambush' && attendue?.kind === 'ambush' ? embuscadeJointe(attendue, gardee) : gardee;
    set({ travelPlan: { ...plan, interrupted: true, land: { ...plan.land, interrupt } } });
  }
  return [entreeDeJalon({ flux: 'voyage', moment: 'interruption', vers: designeLeLieu(get().worldMap, plan.toPlaceId) })];
}

/** Le groupe tombe dans l'embuscade de la route `route`, `surpris` ou non : l'interruption du jour (`markLandInterrupt`),
 *  dont la garde du groupe relève la surprise. Une rencontre à adversaire oppose la bande de la `rencontre`, celle d'une
 *  poursuite avec son `verdict`, sinon une bande que tirent les dangers de la route (`ouvrirLesNaissancesPuis`) ; une route sans embuscade, ou sans danger, le dit.
 *  LDB 51 l.221 ; EDOC 08 l.227 ; LSS 35 l.77 ; DSLF 113 l.27 ; MyEdO/game#7502 */
export function tomberDansLEmbuscade(get: Get, set: Set, route: MapRoute, surpris: boolean, rencontre?: { bande: Bande; verdict?: VerdictDePoursuite }): EntreeDuJournal[] {
  const { worldMap, catalogue } = get();
  const ambush = route.ambush;
  const plateau = ambush && sceneAuteurDuRegistre(ambush.scene.id);
  const attendUnAdversaire = !!plateau?.encounters.some((e) => e.id === ambush!.encounter && placeDeLAdversaire(plateau, e));
  const bande = attendUnAdversaire && rencontre?.bande.length ? rencontre.bande : undefined;
  const enDanger = attendUnAdversaire && !rencontre && !!worldMap && !!dangersDeLaRoute(worldMap, route, catalogue)?.candidats.length;
  if (!ambush || (attendUnAdversaire && !bande && !enDanger)) {
    ecrireLeJour(get, set, { sansEmbuscade: true });
    return [entreeDeSansObjet(nomDuLieu(get().worldMap, garanti(get().travelPlan, route.id, 'trajet de l’embuscade').toPlaceId), { op: 'embuscadeDeRoute' })];
  }
  return markLandInterrupt(get, set, { kind: 'ambush', scene: ambush.scene.id, entry: ambush.entry, encounter: ambush.encounter, noSurprise: !surpris, ...(enDanger && { route: route.id }), ...(bande && { bande }), ...(rencontre?.verdict && { poursuite: rencontre.verdict }) });
}

/** Écrit `patch` au jour de route en cours. */
const ecrireLeJour = (get: Get, set: Set, patch: Pick<LandDayContext, 'interrupt' | 'sansEmbuscade'>): void => {
  const plan = get().travelPlan;
  if (plan?.land) set({ travelPlan: { ...plan, land: { ...plan.land, ...patch } } });
};

/** Le jour de route en cours garde `flow` pour la victoire sur l'embuscade qui attend : `gardee` ; `sansObjet` quand la route
 *  n'en a tenu aucune, `libre` quand rien ne l'appelait. DSLF 114 l.6-83 */
export function garderPourLaVictoire(get: Get, set: Set, flow: Flow): 'gardee' | 'sansObjet' | 'libre' {
  const land = get().travelPlan?.land;
  const attendue = land?.interrupt;
  if (attendue?.kind === 'ambush') {
    ecrireLeJour(get, set, { interrupt: { ...attendue, victoire: flowALaSuite(attendue.victoire, flow) } });
    return 'gardee';
  }
  if (!land?.sansEmbuscade) return 'libre';
  ecrireLeJour(get, set, { sansEmbuscade: undefined });
  return 'sansObjet';
}

/** Ce que joue la victoire sur l'embuscade `then` : la suite de la rencontre d'auteur `onVictory`, puis la sienne. */
const victoireDeLEmbuscade = (then: EmbuscadeDeRoute, onVictory: Flow | undefined): Flow | undefined =>
  then.victoire && flowALaSuite(onVictory, then.victoire);

/** Le groupe entre dans une copie neuve de la scène de l'embuscade `then`, sans ses déclencheurs ni ses dialogues, où la
 *  `bande` tient la place de l'adversaire (`sceneAuxAdversaires`), et le
 *  combat se lance. MyEdO/game#7502 ; #7589 */
function entrerDansLEmbuscade(get: Get, then: EmbuscadeDeRoute, bande: Bande): void {
  const plateau = garanti(sceneAuteurDuRegistre(then.scene), then.scene, 'scène de l’embuscade');
  const rencontre = garanti(plateau.encounters.find((e) => e.id === then.encounter), then.encounter, 'rencontre de l’embuscade');
  const place = garanti(placeDeLAdversaire(plateau, rencontre), then.encounter, 'place de l’adversaire');
  const scene = sceneAuxAdversaires({ ...plateau, id: get().forgerUnId('scene'), triggers: [], dialogues: [] }, place,
    [{ id: then.encounter, surprise: 'groupe', adversaires: bande.map((b) => ({ id: b.profil, count: b.effectif, gabarits: b.gabarits })) }], get().catalogue);
  get().entrerDansLaScene(scene, [then.encounter, victoireDeLEmbuscade(then, rencontre.onVictory), { noSurprise: then.noSurprise, convoi: true, ...(then.poursuite && { poursuite: then.poursuite }) }], then.entry);
}

/** Le Test de Résistance de chaque bête de l'attelage repassé au pas : celle d'un héros au siège de son propriétaire, celle du
 *  transporteur au monde. EDOC 07 l.229 ; #6875 */
function epreuvesDesBetes(get: Get, idDuKm: string): BuiltCascadeStep[] {
  const { catalogue: cat, possessions } = get();
  return attelageDuTrajet(get()).flatMap(({ bete }, i) => monoStep({
    id: `${idDuKm}-bete-${i}`, kind: 'rythmeForceATerreBete', icon: 'voyage/charrette',
    label: stepDetail(t('step.beteDeLAttelage'), nomDe(bete)), difficulty: DIFFICULTE_DE_LA_BETE,
    ...(possessionEnJeu({ possessions }, bete.id)
      ? { actor: bete, ligne: { test: RESISTANCE_DE_LA_BETE, temps: tempsSubiPar(get(), bete.id) } }
      : { monde: nomDe(bete), ligne: { valeur: testValue(bete, RESISTANCE_DE_LA_BETE, undefined, cat), test: RESISTANCE_DE_LA_BETE } }),
    stake: stakeRef('voyage', 'route-bete-au-pas', undefined, cat),
    meta: { beteLiee: bete.id },
  }, cat) ?? []);
}

/** La bête de l'attelage que nomme l'étape `epreuve`. */
const beteDeLEpreuve = (get: Get, epreuve: CascadeStep): Combatant =>
  garanti(porteurParId(get(), garanti(epreuve.meta?.beteLiee, epreuve.id, 'bête éprouvée')), epreuve.id, 'bête de l’attelage');

/** La bête de l'attelage que nomme l'étape `epreuve` subit `ops`, écrites sur elle. EDOC 07 l.229, l.253 */
function eprouverLaBete(get: Get, set: Set, epreuve: CascadeStep, ops: GameOp[]): EntreeDuJournal[] {
  const lignes = applyLeafOps(get, set, beteDeLEpreuve(get, epreuve), { type: 'ops', ops }, { idNeuf: get().forgerUnId, auteurId: null });
  set(touchActors(get()));
  return lignes === MAIN_RENDUE ? [] : lignes;
}

/** Le véhicule du trajet, que l'étape ou la rangée `id` exige. */
const vehiculeDuTrajet = (get: Get, id: string): Combatant => garanti(get().travelPlan?.vehicle, id, 'véhicule du trajet');

/** Le véhicule du trajet, son `conducteur` et ses occupants subissent la rangée `id`, `avant` ses entrées déjà dites ; ses dés tombés, la
 *  chaîne de Conduite se clôt sur le reste de `journee` (`cloreLePasDeCourse`), puis `suite`. EDOC 07 l.266-286 */
function subirLeProbleme(get: Get, set: Set, id: string, journee: NonNullable<LandDayContext['forcedPaceResult']>, avant: readonly EntreeDuJournal[], suite: Suite, conducteur: Combatant | undefined) {
  const applique = infligerLeProbleme(get, set, vehiculeDuTrajet(get, id), get().party.filter((h) => !h.dead && !h.outOfRencontre), id, avant, conducteur);
  return { applique, suite: [{ verbe: 'cloreLePasDeCourse', journee }, ...suite] satisfies Suite };
}

/** Clôt la chaîne de Conduite du jour une fois tombés les dés d'un Problème de véhicule : ses étapes suivent celle qui les
 *  portait. EDOC 07 l.266-286 */
function cloreLePasDeCourse(get: Get, set: Set, { journee }: Extract<Cloture, { verbe: 'cloreLePasDeCourse' }>): void {
  const { applique, insert } = finirLaChaine(get, set, journee, []);
  applique.forEach((l) => get().ecrireAuJournal(l));
  insert?.forEach((etape) => pushStep(set, etape, revealPurpose('travelDay', false)));
}

/** Le groupe qui mène l'attelage forcé : `conducteur` garde les rênes tant qu'il peut les tenir, sinon le groupe désigne
 *  qui les prend. Les passagers d'un même véhicule sont adjacents (LDB 12 l.196) et la Conduite d'attelage n'est pas un
 *  Test de résistance (l.197). LDB 12 l.189 */
const auxRenes = ({ party, catalogue }: Jeu & CatalogueDeLaPartie, conducteur: Combatant | undefined): GroupeDuTest =>
  ({ membres: party, ...(conducteur && peutTenter(conducteur, CONDUITE_D_ATTELAGE, catalogue) ? { impose: conducteur } : {}) });

/** Les km et les heures du jour, une fois l'attelage repassé au pas, que l'étape `step` porte. */
const journeeDuPasDeCourse = (step: CascadeStep) => ({
  km: Number(garanti(step.meta?.km, step.id, 'km du jour')), hours: Number(garanti(step.meta?.hours, step.id, 'heures du jour')),
});

/** L'étape du km `galloped` de l'allure forcée, `conducteur` aux rênes (`auxRenes`). EDOC 07 l.229 ; LDB 12 l.189 */
function buildForcedPaceStep(s: Jeu & { catalogue: Catalogue }, conducteur: Combatant | undefined, kmLeft: number, galloped: number, km: number, hours: number): BuiltCascadeStep | undefined {
  const { catalogue } = s;
  const penalite: ModificateursDuTest = { mods: [], modsDR: [], sources: [] };
  verser(penalite, ligneAllureForcee(galloped, catalogue)); // EDOC 07 l.229
  // SWC 05 l.63-65
  const modificateurDR = sommeDesModificateursDR(penalite.modsDR) + drDuCritiqueDeNavire(s.travelPlan?.vehicle, CONDUITE_D_ATTELAGE.skill, catalogue);
  return monoStep({
    id: `land-forced-${galloped}`, kind: 'rythmeForceATerre', icon: 'voyage/charrette',
    label: t('step.conduiteForcee'),
    difficulty: DIFFICULTE_DE_L_ALLURE_FORCEE,
    stake: stakeRef('voyage', 'route-allure-forcee', undefined, catalogue),
    groupe: {
      ...auxRenes(s, conducteur),
      ...(penalite.mods.length ? { dansLaValeur: () => penalite.mods } : {}),
    },
    test: CONDUITE_D_ATTELAGE, ligne: { temps: (h) => tempsSubiPar(s, h.id) },
    meta: { kmLeft, galloped, km, hours, ...(modificateurDR ? { modificateurDR } : {}) },
  }, catalogue);
}

const TRAJETS = ['terrestre', 'fleuve', 'air', 'naufrage', 'plongee'] as const;
type Trajet = (typeof TRAJETS)[number];

/** Les Rounds du trajet, puis son horloge ; un franchissement en route précède les choix du camp du soir. Récupération
 *  en fin de jour : les Tests du jour se jouent avant le reliquat de trajet, dont l’étape de reprise reste dans la
 *  séquence du voyage, y compris si la table est sauvée à minuit. Une réserve que l'horloge épuise coupe le trajet à sa minute, et
 *  un choix rend la main avant le reste ; épuisée, chaque Round se joue à la sienne (`pasDeLaReserve`). LDB 16 l.76, l.105 ;
 *  LDB 20 l.206 ; EDOC 09 l.21 ; CRB 038 l.13+31 ; DPG 30 l.117 ; #4855 */
export function avancerLeTrajet(get: Get, minutes: number, trajet: Trajet = 'terrestre'): BuiltCascadeStep[] {
  const { catalogue, gameTime } = get();
  const finDuJour = momentDeLaRecuperation(catalogue) === 'finDuJour';
  if (minutes <= 0) return [];
  const epuisee = reserveEpuisee(get());
  const sure = pasDeLaReserve(get, minutes);
  const minuit = minutesUntilNext(gameTime, 0) || MINUTES_PER_DAY;
  const duree = Math.min(sure, finDuJour ? minuit : minutes);
  // Chaque étape peut rendre la main. Le pilote conserve les suivantes sous le jet
  // de l'effet programmé ou sous la reprise de l'entretien des Rounds.
  const phase = (phaseDuTrajet: 'rounds' | 'jour' | 'reprise', temps = duree) => phaseDeTrajet(phaseDuTrajet, trajet, temps, gameTime + duree);
  const etapes = [phase('rounds')];
  if (finDuJour && duree === minuit) etapes.push(phase('jour'));
  if (minutes > duree) {
    const reprise = phase('reprise', minutes - duree);
    const decideur = !epuisee && duree === sure ? get().party.find((h) => !h.dead)?.id : undefined;
    pousseSi(etapes, decideur ? choiceStep({
      id: reprise.id, kind: 'suiteDuTrajet', meta: { ...reprise.meta, horsOrdres: true }, actorId: decideur, label: t('tf.reserveEpuisee'), options: [{ key: 'reprise', label: t('trm.continuer') }],
    }) : reprise);
  }
  return etapes;
}

function phaseDeTrajet(phaseDuTrajet: 'rounds' | 'horloge' | 'jour' | 'reprise', trajet: Trajet, minutes: number, fin: number): BuiltCascadeStep {
  return coutureStep({
    id: `${phaseDuTrajet}-trajet-${fin}`, kind: 'suiteDuTrajet',
    label: t('tf.titreDuJour'), meta: { trajet, minutes, phaseDuTrajet },
  });
}

function avancerAvecExposition(get: Get, set: Set, duree: number, trajet: Trajet): BuiltCascadeStep[] {
  const voyageurs = trajet === 'naufrage' ? [] : [groupeAuMemeLieu(get, set)];
  const dus = calculerLesTestsDExposition(get, set, duree, voyageurs, incubationPendantLeVoyage(get));
  get().avancerLHorloge(duree);
  return etapesDeContagion(get, set, dus);
}

/** Clôt la chaîne de Conduite d'attelage ou de la machine du jour : les km acquis, puis les Étapes que le jour ouvre et clôt
 *  (`etapesDuJour`) et la contagion de la route. */
export function finirLaChaine(get: Get, set: Set, result: NonNullable<LandDayContext['forcedPaceResult']>, lines: EntreeDuJournal[]) {
  const plan = get().travelPlan;
  const land = plan?.land;
  const applique: Applique = lines;
  if (!plan || !land) return { applique };
  set({ travelPlan: { ...plan, land: { ...land, forcedPaceResult: result } } });
  const etapes = etapesDuJour(get, 'groupe', Math.min(plan.km, plan.kmDone + result.km));
  addTravelHoursToday(get, set, dayIndex(get().gameTime), vehiculeDuGroupeEnRoute(get()) ? 'monture' : plan.mode, result.hours);
  const sante = avancerLeTrajet(get, Math.round(result.hours * 60));
  return { applique, insert: [...sante, ...etapes] };
}

/**
 * PHASE D'ARRIVÉE, volet maladies — EDOC 09 l.21. Toute maladie encore en INCUBATION qui n'était pas
 * portée au départ (`plan.diseasesAtStart`) a été contractée sur la route : elle se déclare ici, par la
 * bascule unique `declareDisease`. Kind-agnostique — aucune maladie n'est nommée.
 */
export function declareArrivalDiseases(get: Get, set: Set, voyageurs: VoyageursDuTrajet, atStart: readonly string[]): EntreeDuJournal[] {
  const avant = new Set(atStart);
  const lines: EntreeDuJournal[] = [];
  for (const h of [...effectifDesVoyageurs(get(), voyageurs), ...betesHorsRencontre(get(), voyageurs)]) {
    for (const dz of h.diseases ?? []) {
      if (dz.phase !== 'incubation' || avant.has(cleDeMaladieDeVoyage(h.id, dz.id))) continue;
      lines.push(...declareDisease(h, dz));
      dz.vecueJusqua = get().gameTime;
    }
  }
  if (lines.length) set(touchActors(get()));
  return lines;
}

/**
 * Soins de l'ARRIVÉE au relais : le maréchal-ferrant remplace le fer (EDOC 07 l.167), la sellerie est
 * réparée (l.174), la bête boiteuse est laissée aux bons soins de l'étape, chacune des séquelles d'une bête selon sa rangée. EDOC 07 l.167/174 — silence
 * sur coût/durée, valeur maison : on les résout gratuitement à l'arrivée (Patte brisée, elle, a coûté
 * la bête en route). L'arrivée finit l'Étape, et l'Étape de repos avec elle (EDOC 08 l.176).
 */
export function travelArrivalCare(get: Get, set: Set, voyageurs: VoyageursDuTrajet): EntreeDuJournal[] {
  const lines: EntreeDuJournal[] = [];
  const heroById = new Map(effectifDesVoyageurs(get(), voyageurs).map((h) => [h.id, h]));
  for (const h of heroById.values()) cloreLEtapeDeRepos(h, dayIndex(get().gameTime));
  let touched = false;
  const possessions = get().possessions.map((p) => {
    if (p.nature !== 'bete' || !heroById.has(p.ownerId) || p.location.kind !== 'avec-son-proprietaire') return p;
    const soignees = sequellesDeLaBete(p, get().catalogue).filter((i) => !i.mount?.notHealedByCare).map((i) => i.id);
    if (!soignees.length) return p;
    lines.push(...soignees.map((id) => entreeDeDonnee({ category: 'incidentsMonture', id }, { nature: 'sequelleDeMonte', animal: dataLabel(possessionLabel(p, get().catalogue)), levee: true })));
    touched = true;
    return { ...p, mountInjuries: p.mountInjuries?.filter((id) => !soignees.includes(id)), forcage: sansLOrdre(p.forcage) };
  });
  if (touched) set({ possessions });
  return lines;
}

/** Le trajet terrestre en cours prend un jour de retard : un jour de route de plus à l'horloge, dont les Tests
 *  d'Exposition et de contagion s'ouvrent dans la séquence en cours avec l'entretien dû à minuit en 5e. LDB 51 l.215, CRB 038 l.13 */
export function prendreUnJourDeRetard(get: Get, set: Set): EntreeDuJournal[] {
  for (const st of avancerLeTrajet(get, MINUTES_PER_DAY)) pushStep(set, { ...st, id: idDansLaSequence(get, st.id, purposeDeLaCascadeEnCours(get())) }, purposeDeLaCascadeEnCours);
  return [entreeDeJalon({ flux: 'voyage', moment: 'retard' })];
}

/** Les `n` Étapes que le trajet terrestre en cours gagne en route lui coûtent chacune un jour (`prendreUnJourDeRetard`), sauf
 *  là où les Étapes en font la durée (`joursParEtapeDe`, `TravelPlan.etapesDeMarche`) ; rien quand il en perd. Lustria 83 l.60, l.122, l.127 */
export function prendreLeRetardDesEtapes(get: Get, set: Set, n: number): EntreeDuJournal[] {
  const { travelPlan, worldMap, catalogue } = get();
  const route = travelPlan?.land && worldMap?.routes.find((r) => r.id === travelPlan.routeId);
  if (!route || travelPlan.etapesDeMarche !== undefined || joursParEtapeDe(worldMap, route, catalogue) !== undefined) return [];
  return Array.from({ length: Math.max(0, n) }).flatMap(() => prendreUnJourDeRetard(get, set));
}

/** Pourquoi la carte du monde ne s'ouvre pas : en combat, sans carte, ou le groupe ni à un lieu ni en route ; `null`
 *  sinon. Verdict de `ouvrirLaCarte`, de l'effet `openWorldMap` et du geste d'exploration (`gestesSansScene`). PUR. */
export function refusDOuvrirLaCarte(s: Pick<Jeu, 'battle' | 'worldMap' | 'travelPlan' | 'compagnies' | 'compagnieDuGroupe'>): RaisonDuRefus | null {
  if (s.battle) return { motif: 'enCombat', effet: 'openWorldMap' };
  return !s.worldMap ? { motif: 'sansCarte' } : positionDuGroupe(s) || s.travelPlan ? null : { motif: 'niLieuNiRoute' };
}

export function creerActionsDuVoyage(get: Get, set: Set) {
  return {
    ouvrirLaCarte: () => { if (!refusDOuvrirLaCarte(get())) set({ worldMapOpen: true }); },
    changerDeCadre: (cadre) => {
      const s = get();
      if (!s.worldMap || (cadre !== null && !s.worldMap.regions?.some((r) => r.id === cadre && r.plan))) return;
      set({ cadreDeLaCarte: { cadre, duGroupe: cadreDuGroupe(s, s.worldMap) } });
    },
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
        const { route, bande } = then;
        if (bande && route === undefined) entrerDansLEmbuscade(get, then, bande);
        else if (route !== undefined) {
          const flux = [graineDuTirage(), 'embuscade', route, get().gameTime].join(':');
          ouvrirLesNaissancesPuis(get, set, { route, flux }, { verbe: 'entrerDansLEmbuscade', then: { ...then, route }, flux });
        } else {
          get().quitterLaScene(then.scene, then.entry);
          const rencontre = get().scene?.encounters.find((e) => e.id === then.encounter);
          get().lancerLeCombat(then.encounter, victoireDeLEmbuscade(then, rencontre?.onVictory), { noSurprise: then.noSurprise, convoi: true, ...(then.poursuite && { poursuite: then.poursuite }) });
        }
      }
    },
  } satisfies Partial<SortiesDeFenetre>;
}

/** Les genres d'étape que ce module déclare (table `appliers`). */
export const GENRES_D_ETAPE = [
  STAGE_WEATHER_KIND, METEO_PREVUE_KIND, ETAPE_CAMP_KIND, ETAPE_FIN_KIND, 'suiteDuTrajet', 'rythmeForceATerre', 'rythmeForceATerreBete', 'rythmeForceATerreBeteBlessures', 'rythmeForceATerreVehicule', 'rythmeForceATerreControle',
] as const;
/** Les interruptions de péril que ce module déclare (table `interruptionsDePeril`). */
export const INTERRUPTIONS_DE_PERIL = [LAND_PERIL_INTERRUPT] as const;

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  appliers: {
    suiteDuTrajet: (get, set, step) => {
      const trajet = TRAJETS.find((tr) => tr === step.meta?.trajet);
      const minutes = step.meta?.minutes;
      if (!trajet || typeof minutes !== 'number') return;
      switch (step.meta?.phaseDuTrajet) {
        case 'rounds': {
          const fin = get().gameTime + minutes;
          if (jouerLEntretienDesRoundsEcoules(get, set, minutes, fin) !== MAIN_RENDUE) return { insert: avancerAvecExposition(get, set, minutes, trajet) };
          // L'horloge attend derrière l'étape à qui l'entretien a confié sa suite.
          pushStep(set, phaseDeTrajet('horloge', trajet, minutes, fin), purposeDeLaCascadeEnCours);
          return;
        }
        case 'horloge': return { insert: avancerAvecExposition(get, set, minutes, trajet) };
        case 'jour': return { insert: preparerLEntretienQuotidien(get, set, minutes).steps };
        default: return reserveEpuisee(get()) && checkPartyWiped(get, set) ? undefined : { insert: avancerLeTrajet(get, minutes, trajet) };
      }
    },
    [METEO_PREVUE_KIND]: (get, set, step) => {
      const table = step.table, tiree = table?.result, plan = get().travelPlan;
      if (!table || !tiree || !plan) return {};
      const { tableId, mod, clamp } = table;
      set({ travelPlan: { ...plan, meteosPrevues: { ...plan.meteosPrevues, [String(step.meta?.etape)]: { tableId, ...(mod === undefined ? {} : { mod }), ...(clamp === 'plage' ? { clamp } : {}), roll: tiree.roll } } } });
      const lanceur = porteurParId(get(), garanti(step.actorId, step.id, 'lanceur'));
      return { applique: [{ sorte: 'revelation', revele: { quoi: 'meteo', etape: Number(step.meta?.rang), temps: tiree.id }, ...(lanceur?.kind === 'heros' ? { auSiegeDe: lanceur.id } : { auMJ: true as const }) }] };
    },
    [STAGE_WEATHER_KIND]: (get, set, step) => {
      const tiree = step.table?.result;
      if (!tiree) return {};
      const index = Number(step.meta?.etape);
      const kmFin = kmAuSoir(get, step);
      const w = tiree.id as Weather;
      const season = garanti(step.meta?.saison, step.id, 'saison d’Étape');
      const voyageurs = voyageursDuMeta(step.meta);
      // La Météo tirée ouvre son Étape et sert le `mod` du prochain jet.
      ecrireLEtatDEtape(set, voyageurs, (e) => ({ ...e, etapesOuvertes: index + 1 }));
      const plan = get().travelPlan;
      if (plan?.prochaineMeteo) {
        const { prochaineMeteo: _servie, ...reste } = plan;
        set({ travelPlan: reste });
      }
      // CONTEXTE DU JOUR : il vit dans l'état (`plan.recap.days[dernier]`, poussé avant le build) — une
      // fenêtre de pose peut s'intercaler entre le dé et la suite, donc la pile ne peut pas le porter.
      const jours = get().travelPlan?.recap?.days ?? [];
      const recapDay = jours.length ? jours[jours.length - 1] : undefined;
      if (recapDay) recapDay.weather = { id: w, roll: tiree.roll };
      // Les étapes qui DÉPENDENT du temps qu'il fait : elles n'existaient pas avant que le dé tombe. #3534 ; #5790
      const { evenementDu } = garanti(trajetDEtape(get(), voyageurs), step.id, 'trajet en cours');
      if (evenementDu) ecrireLEtatDEtape(set, voyageurs, (e) => ({ ...e, evenementDu: undefined }));
      const postes = buildStageSteps(get, set, voyageurs, w, season, index);
      const stage = garanti(trajetDEtape(get(), voyageurs)?.stage, step.id, 'Étape ouverte');
      const { bande, applique } = buildExposureSteps(get(), voyageurs, stage, 'ouverture');
      const trajet = garanti(trajetDEtape(get(), voyageurs), step.id, 'trajet en cours');
      return {
        applique: [entreeDeDonnee(weatherRef(w)), ...applique],
        insert: [
          ...etapeDeLEpreuve(get(), voyageurs, w, index), ...bande, ...postes, ...(evenementDu ? evenementDuTerrain(get, voyageurs, `etape-evenement-du${suffixeDEtape(index)}`) : []),
          ...(campeAuSoir(get(), trajet) ? (voyageurs === 'groupe' ? [] : [etapeDuCampDuSoir(voyageurs, metaDeLEtape(get, voyageurs, index, kmFin))])
            : trajet.etapesDeMarche !== undefined || finDEtapeAtteinte(trajet, index, kmFin) ? [etapeDeFinDEtape(get, voyageurs, index, kmFin)] : []),
        ],
      };
    },
    /** Rien quand l'Étape a déjà campé, ni sous une interruption : la reprise y revient (`runTravelDays`). DSLF 116 l.5 */
    [ETAPE_CAMP_KIND]: (get, set, step) => {
      const voyageurs = voyageursDuMeta(step.meta);
      if (!campDu(get(), voyageurs) || (voyageurs === 'groupe' && get().travelPlan?.interrupted)) return {};
      const { index } = garanti(trajetDEtape(get(), voyageurs)?.stage, step.id, 'Étape en cours');
      const kmFin = voyageurs === 'groupe' ? kmDuGroupeAuSoir(get) : kmAuSoir(get, step);
      const fin = etapeDeFinDEtape(get, voyageurs, index, kmFin);
      return { insert: [...ouvrirLeCamp(get, set, voyageurs), { ...fin, meta: { ...fin.meta, auSoir: true } }] };
    },
    /** EDOC 08 l.9, l.90, l.141 ; Lustria 83 l.72 */
    [ETAPE_FIN_KIND]: (get, set, step) => {
      const voyageurs = voyageursDuMeta(step.meta);
      const plan = garanti(trajetDEtape(get(), voyageurs), step.id, 'trajet en cours');
      const stage = garanti(plan.stage, step.id, 'Étape terrestre en cours');
      const kmFin = kmAuSoir(get, step);
      // DSLF 118 l.46-49
      if (plan.etapesDeMarche !== undefined && !finDEtapeAtteinte(plan, stage.index, kmFin)) return {};
      const { bande, applique } = dispenseParLePleinAir(stage) ? { bande: [], applique: [] } : buildExposureSteps(get(), voyageurs, stage, 'fin');
      const { worldMap, catalogue } = get();
      const effectif = effectifDesVoyageurs(get(), voyageurs);
      for (const h of effectif) quitterLAbriDeLEtape(h);
      if (etapeResumee(worldMap, plan.routeId, catalogue)) entamerLesVivresAssures(effectif, applique, catalogue);
      ecrireLEtatDEtape(set, voyageurs, (e) => ({ ...e, stage: { ...stage, close: true } }));
      set(touchActors(get()));
      return { applique, insert: [
        ...bande,
        ...epreuvesDeFaimDeLEtape(get, voyageurs),
        ...(etapeSuivanteAtteinte(plan, stage.index, kmFin) ? [
          ...etapeDeMeteo(get, voyageurs, stage.index + 1, kmFin),
          ...(step.meta?.auSoir && voyageurs === 'groupe' ? [etapeDuCampDuSoir('groupe', { etape: stage.index + 1 })] : []),
        ] : []),
      ] };
    },
    /** ÉTAPE-JET de Conduite d'attelage au km (#270) : succès → chaîne le km SUIVANT (`insert`, tant que le
     *  budget du jour reste) ; échec → les bêtes repassent au pas et testent leur Résistance (`rythmeForceATerreBete`), puis, sur un Échec
     *  Stupéfiant, le tirage des Problèmes de véhicule (`rythmeForceATerreVehicule`). EDOC 07 l.229, l.253 */
    rythmeForceATerre: (get, set, step, hero) => {
      if (!step.result) return;
      const m = step.meta!;
      const kmLeft = Number(m.kmLeft), galloped = Number(m.galloped);
      let km = Number(m.km), hours = Number(m.hours);
      const plan = get().travelPlan!;
      const cat = get().catalogue, possede = vehiculeDuGroupeEnRoute(get());
      const gallopKmh = vitesseDeLAttelage(attelageDuTrajet(get()), 'galop', cat);
      const walkKmh = possede ? vitesseEnRoute(tractionDe(get(), possede), 'pas', cat) : garanti(vehicleTravel(plan.mode, cat), plan.mode, 'passage en route').movement;
      const budget = travelDayBudget(plan.hoursPerDay, hoursTravelledToday(get()));
      if (step.result.success) {
        km += 1; hours += 1 / gallopKmh;
        if (hours < budget - 1e-9 && km < kmLeft - 1e-9) {
          const suivant = buildForcedPaceStep(get(), hero, kmLeft, galloped + 1, km, hours);
          if (suivant) return { applique: [], insert: [suivant] };
        }
        return finirLaChaine(get, set, { km: Math.min(km, kmLeft), hours }, []);
      }
      const stupefiant = step.result.sl <= -getTestPolicy(get().catalogue).paliers.stupefiant; // EDOC 07 l.253 ; CRB 024 l.108
      const conducteur = garanti(hero, step.actorId, 'conducteur');
      const j: EntreeDuJournal[] = [entreeDeGeste({ id: conducteur.id, nom: nomDe(conducteur) }, { verbe: 'repasserAuPas' })];
      const betes = epreuvesDesBetes(get, step.id);
      // Le reste du jour à la cadence de base, dans le budget d'heures du jour.
      const remaining = Math.max(0, kmLeft - km);
      const restHours = walkKmh > 0 ? Math.min(budget - hours, remaining / walkKmh) : 0;
      const finalKm = Math.min(kmLeft, km + restHours * walkKmh), finalHours = hours + restHours;
      const probleme = stupefiant && plan.vehicle && tableStep({
        id: `${step.id}-probleme`, kind: 'rythmeForceATerreVehicule', actorId: step.actorId, icon: 'voyage/charrette',
        label: t('step.problemeDeVehicule'), table: { tableId: PROBLEMES_DE_VEHICULE },
        stake: stakeRef('voyage', 'route-probleme-vehicule', undefined, get().catalogue),
        meta: { km: finalKm, hours: finalHours },
      });
      if (probleme) return { applique: j, insert: [...betes, probleme] };
      const fin = finirLaChaine(get, set, { km: finalKm, hours: finalHours }, j);
      return { ...fin, insert: [...betes, ...(fin.insert ?? [])] };
    },
    /** EDOC 07 l.229, l.253 */
    rythmeForceATerreBete: (get, set, step) => {
      if (!step.result) return;
      const { etats, blesse } = epreuveDeLaBete(step.result, get().catalogue);
      const blessures = blesse && dieStep({
        id: `${step.id}-blessures`, kind: 'rythmeForceATerreBeteBlessures', worldOwner: true, icon: 'voyage/charrette',
        label: t('step.blessuresDeLaBete'), spec: DE_DIX, stake: step.stake, meta: { beteLiee: step.meta?.beteLiee },
      });
      return { ...(etats ? { applique: eprouverLaBete(get, set, step, [{ op: 'condition', id: { id: COND.extenue }, value: etats }]) } : {}), ...(blessures ? { insert: [blessures] } : {}) };
    },
    /** EDOC 07 l.253 */
    rythmeForceATerreBeteBlessures: (get, set, step) => (step.de?.result
      ? { applique: eprouverLaBete(get, set, step, [{ op: 'wounds', amount: blessuresDeLaBete(step.de.result.total, profilDeRoute(beteDeLEpreuve(get, step), get().catalogue).e), ignoreTB: true, ignoreAP: true }]) }
      : undefined),
    /** EDOC 07 l.253-286 */
    rythmeForceATerreVehicule: (get, set, step, hero) => {
      const tiree = step.table?.result;
      if (!tiree) return;
      const journee = journeeDuPasDeCourse(step);
      const { subie, aMaitriser, dites } = suiteDuProbleme(get, vehiculeDuTrajet(get, step.id), tiree.id);
      if (!aMaitriser) return subirLeProbleme(get, set, subie, journee, dites, step.meta?.apresSuite ?? [], hero);
      const reprise = monoStep({
        id: `${step.id}-control`, kind: 'rythmeForceATerreControle', icon: 'voyage/charrette',
        label: t('step.reprendreControle'), difficulty: DIFFICULTE_DE_REPRISE,
        stake: stakeRef('voyage', 'route-allure-forcee-controle', undefined, get().catalogue),
        groupe: auxRenes(get(), hero), test: CONDUITE_D_ATTELAGE, ligne: { temps: (h) => tempsSubiPar(get(), h.id) },
        meta: { ...journee, nonMaitrise: subie },
      }, get().catalogue);
      return reprise ? { applique: dites, insert: [reprise] }
        : subirLeProbleme(get, set, subie, journee, [...dites, entreeDeRefus(refusPersonneNePeutTenter(CONDUITE_D_ATTELAGE))], step.meta?.apresSuite ?? [], hero);
    },
    /** EDOC 07 l.284 */
    rythmeForceATerreControle: (get, set, step, hero) => {
      if (!step.result) return;
      const journee = journeeDuPasDeCourse(step);
      return step.result.success
        ? finirLaChaine(get, set, journee, [])
        : subirLeProbleme(get, set, String(garanti(step.meta?.nonMaitrise, step.id, 'rangée subie')), journee, [], step.meta?.apresSuite ?? [], hero);
    },
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
  famillesTirables: [tablesDeMeteo],
  clotures: {
    cloreLePasDeCourse,
    debarquer: (get, set) => {
      const plan = get().travelPlan;
      if (!plan) return;
      set({ travelPlan: { ...plan, kmDone: plan.km } });
      runTravelDays(get, set);
    },
    entrerDansLEmbuscade: (get, _set, { then, flux, faces }) =>
      entrerDansLEmbuscade(get, then, [...bandeDeLaRoute(get, { route: then.route, flux }, sourceAuxFaces(new Map(Object.entries(faces))).des), ...then.bande ?? []]),
    rejoindreLEmbuscade: (get, set, { route, bande, verdict }) => {
      if (!poursuivisRejoints(verdict).length) return;
      get().ecrireAuJournal(tomberDansLEmbuscade(get, set, garanti(get().worldMap?.routes.find((r) => r.id === route), route, 'route du trajet'), false, { verdict, bande }));
    },
  },
  interruptionsDePeril: {
    // PROTOCOLE DE REPRISE TERRESTRE : les effets d'un péril interrompant ne s'appliquent PAS tout de
    // suite — ils sont DIFFÉRÉS dans `travelPlan.land.interrupt` (`TravelThen`), que la fin de journée
    // rejouera (`continueTravelDayAfterCascade`). Déclaré au flux, jamais deviné par le module partagé.
    [LAND_PERIL_INTERRUPT]: (get, set, effects) =>
      markLandInterrupt(get, set, { kind: 'effects', effects }),
  } satisfies PartDeTable<'interruptionsDePeril', typeof INTERRUPTIONS_DE_PERIL>,
} satisfies FragmentDeTables;
