/** Le plan d’un trajet et son devis : vitesse, passage, vivres et refus. */
import { kmDeLaRoute } from './mesureDesRoutes';
import { bateauDeLaRoute, mouvementDuBateau, bateauVogueDeNuit, refusDeNaviguer } from './bateauDuVoyage';
import type { BateauPossede } from './bateauDuVoyage';
import { etapesDuTrajet } from './etapesDuTrajet';
import type { Flow } from '../data/schemas/defs-scenes/effets';
import type { StagePosting } from '../engine/postesDEtape';
import type { CodexTarget } from '../engine/ruleRefs';
import {
  attelageLoue,
  machineDeRoute,
  naitreLAttelageLoue,
  refusDeRouler,
  rythmesDeRoute,
  tractionDe,
  vehiculeSurLaRoute,
  type Traction,
  type VehiculePossede,
} from './attelage';
import type { IdDeLieu } from '../lib/idDeLieu';
import { type Bande } from './bandeDeRencontre';
import { garanti } from '../lib/garanti';
import { premiereVoie, procedureDeLaVoie } from '../engine/coque';
import { ouvrirLeRepos } from './ouvertureDuRepos';
import { type OpenRestOpts } from './chambresDuRepos';
import { placesOfKind } from './restFlow';
import { routeLieu, sceneLieu } from './lieuDuRepos';
import type { Jeu } from './etat';
import type { IdDeClasseDePassage, IdDePossession, IdDePropulsion } from './designations';
import { repasPayes } from './gages';
import { AUCUNE_MARCHE, hoursTravelledToday, routeDuJourFaite, travelDayBudget } from './routeDuJour';
import { modeDesservi, routeEnMer, type MapRoute, type WorldMap, profilDeVoyageDeLaRoute } from './worldMap';
import { offreDePassage, type OffreDePassage, type BilletEnMain, billetApresDepart } from './billetFlow';
import {
  TravelMode,
  TRAVEL_DEFAULTS,
  travelSpeed,
  transportCost,
  classeRetenue,
  vehicleTravel,
  travelPlanCalc,
  type TravelPlanCalc,
  partyWalkSpeed,
} from '../engine/travel';
import { type Allure, availableAllures, partyFullyMounted } from '../engine/mountTravel';
import { possessionLabel, type Possession } from '../engine/possession';
import { type VerdictDePoursuite } from '../engine/pursuit';
import { joursALaTable } from '../engine/provisions';
import { milieuxAuSite, nourrisAuSite, vitesseDuTerrain, dureeEnEtapes, etapesEntamees } from './milieuxDeLaCarte';
import { entreeDe, regle, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { fromBrass, toBrass, type Money } from '../engine/money';
import { refusDuMontant, bourseDeLaCotisation } from './bourseFlow';
import { isTravelDaylight, dawnMinute, minutesUntilNext, dureeEnJours } from '../engine/clock';
import { type StageContext } from './travelPostes';
import { peagesDuTrajet } from './peages';
import type { Troncon } from './preparatifs';
import { partyLandPossessions, surchargeDuBateau } from './carriers';
import { compagnieParId, effectifDeLaCompagnie, vueDeLaCompagnie, type VoyageursDuTrajet, enPartance } from './compagnies';
import { fatigueSesVoyageurs, joursANourrir, marcheursDe, enPleineNature } from './voyageursDuTrajet';
import { type RecapLine } from './recapLine';
import { millesDeCroisiere } from './voyageEnMer/traversee';
import { coqueDeDescente, vitesseDeDescente } from './etatDeLaDescente';
import type { RiverVoyageState } from './jourDuFleuve';
import { aAugmente } from './propulsionDeRiviere';
import { competencesDuPilote } from './riverVoyageFlow';
import { estUnAeronef } from '../engine/airNavigation';
import { devisDeVol, refusDePrendreLAir } from './airVoyageFlow';
import { type Combatant } from '../engine/types';
import type { Get, Set } from './flowTypes';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { catalogueDu } from '../engine/catalogueDu';
import { nomDe } from '../engine/nom';
import { encumbrancePenalties } from '../engine/encumbrance';
import { itemsEncumbrance, maxEncumbrance } from '../engine/items/charge';
import { type EntreeDuJournal } from '../engine/journal';
import { type RaisonDuRefus } from '../engine/raisonsDuRefus';
import { dataLabel } from '../data/schemas/dataLabel';
import { auCourant } from './courantDeRiviere';
import { refermer } from './stateFields';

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
  river?: import('./jourDuFleuve').RiverRecapChrome;
  /** VOL : l'instantané du jour clos. */
  air?: import('./airVoyageFlow').AirRecapChrome;
  /** MÉTÉO d'Étape (EDOC 052 l.5) = CONTEXTE DU JOUR (arbitrage user 2026-07-11 : « elle doit juste
   *  s'afficher dans un écart lié à la journée », plus de pas de cascade). `id` = la météo de l'Étape en cours, publiée
   *  (`journeeEnVue`) ; `roll` = d100 INTERNE, jamais publié (« y'a que le MJ qui voit le jet de météo »). */
  weather?: { id: import('../engine/travelStages').Weather; roll: number };
  /** « Plein air » réussi à l'Étape en cours ce jour (EDOC 053 l.15). */
  pleinAir?: true;
}

/** Suite DIFFÉRÉE derrière le récit du voyage (embuscade d'auteur ou « Attaqués ! » de la table
 *  d10) : elle se joue à l'acquittement de la fenêtre `recitDeVoyage` (`sortiesDuVoyage`). */
export type TravelThen =
  | { kind: 'effects'; effects: import('../data/schemas/defs-scenes/effets').Effect[] }
  | EmbuscadeDeRoute;
/** L'embuscade d'une route ; la place de l'adversaire de la rencontre (`placeDeLAdversaire`) revient à la `bande` qui
 *  poursuit le groupe, sinon à celle que tirent les dangers de `route` ; `victoire` se joue quand le groupe la bat. MyEdO/game#7502 ;
 *  DSLF 114 l.7-75 */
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
  /** Allure EDOC (règle `voyage-allures`) : en selle ou à l'attelage possédé = pas/trot/galop (EDOC 043 l.5-9) ; sur tout
   *  attelage, `'galop'` = allure forcée (EDOC 044 l.48). Absent = cadence de base. */
  allure?: Allure;
  /** Le Mouvement que gagne la machine poussée du véhicule possédé (`rythmesDeRoute`) ; absent : sa marche. EW 16 l.37-39 */
  rythme?: number;
  /** L'allure du groupe parti en selle ou mené par son véhicule, gardée tant qu'il va à pied faute de monture ou de véhicule en état
   *  (`runTravelDays`). EDOC 044 l.93, EDOC 047 l.34 ; MyEdO/game#7478 */
  allureQuittee?: Allure;
  /** Parti sans payer ses péages (`DevisDeTrajet.contourne`) : le trajet va à travers champs. MyEdO/game#7624 */
  contourne?: true;
  km: number;
  kmDone: number;
  /** Interrompu par une péripétie (combat/transition) — reprise via `reprendreLeVoyage`. */
  interrupted: boolean;
  /** La halte de nuit que l'interruption a fait attendre (`ouvrirLeRepos`), que `reprendreLeVoyage` ouvre. MyEdO/game#6190 */
  halteDue?: OpenRestOpts;
  /** ORDRES permanents du trajet (couche `voyageCadence`), à terre, en mer et au fleuve : cadence COMMANDÉE (le
   *  pilote du jour joue tout jet d'office) ou JOUR-PAR-JOUR (une fenêtre par jet), lue par `traverseeCommandee` ;
   *  absents, jour par jour. */
  orders?: import('./voyageCadence').VoyageOrders;
  /** Le réglage que chaque voyageur a pris à la dernière nuit du trajet : la halte suivante le repropose (`nuitRetenue`,
   *  `restFlow.ts`). MyEdO/game#2533 */
  nuit?: import('./nuitProposee').NuitRetenue;
  /** Postes d'Activité de l'Étape : un héros → une Activité, ou deux de front (EDOC 053 ; DSLF 116 l.13). Initialisé depuis les rôles
   *  PERSISTANTS (`travelRole`) au départ, réutilisé chaque Étape (0 ré-assignation par jour). */
  postes?: Record<string, StagePosting>;
  /** Le nombre d'Étapes du trajet (`etapesDuTrajet`), fixé au départ sous la règle `voyage-etapes`, jamais recalculé en
   *  route. EDOC 048 l.9, EDOC 050 l.5, l.7 */
  etapes?: number;
  /** Les Étapes de marche du trajet à son départ, sans arrondi, là où une Étape est une marche : la dernière finit à l'arrivée
   *  (`dureeEnEtapes`). DSLF 108 l.5 */
  etapesDeMarche?: number;
  /** Combien d'Étapes du trajet sont ouvertes (`etapesDuJour`). EDOC 048 l.9 */
  etapesOuvertes?: number;
  /** Un événement du terrain est dû aux voyageurs, posé par l'op `evenementDu` (`noyau/opsDuTrajet.ts`), tiré et effacé à l'ouverture
   *  de l'Étape suivante. DSLF 118 l.48-49 */
  evenementDu?: true;
  /** Les vivres des voyageurs ont gâté (`gaterLesVivres`) : leur Faim se teste à la fin de chaque Étape. Lustria 83 l.119 */
  vivresGates?: true;
  /** Une bête blessée emmenée a déjà allongé le trajet d'une Étape (`etapeDesBetesMenees`). EDOC 043 l.24 */
  etapeDesBetes?: true;
  /** Le cumul de chaque Activité à Test étendu, par id. EDOC 053 l.35 ; DSLF 118 l.55 */
  extendedProgress?: Record<string, number>;
  /** Le plus bas DR des Étapes réussies de chaque Activité à une réussite par Étape, par id. DSLF 118 l.57 */
  moindreDR?: Record<string, number>;
  /** L'auteur de chaque ouvrage d'un seul Test par trajet, par id d'Activité, qui s'achève à la dernière Étape (`acheverLesOuvrages`). DSLF 119 l.25-27 */
  auteurs?: Record<string, string>;
  /** Le modificateur du PROCHAIN jet de Météo d'Étape, posé par l'op du groupe `meteoDuProchainJet` (`noyau/opsDuTrajet.ts`),
   *  versé au `mod` de l'étape `etape-meteo` de la prochaine Étape ouverte (`etapesDuJour`) et effacé par son applier : servi
   *  une fois, perdu avec le trajet. EDOC 054 l.51 */
  prochaineMeteo?: { mod: number };
  /** Le tirage déjà tombé de la Météo d'Étapes à venir, par leur rang (`prevoirLaMeteo`) : l'Étape qui s'ouvre le montre. ISS 12 l.33-35 */
  meteosPrevues?: Record<string, { tableId: string; mod?: number; clamp?: 'plage'; roll: number }>;
  /** La bête en selle qui s'est enfuie (`Possession.uid`) et ce qui l'a fait fuir (`cause`), posées par l'op du groupe
   *  `montureEnFuite` et effacées quand elle est retrouvée ou perdue (`finDeLaFuite`,
   *  `noyau/opsDuTrajet.ts`). EDOC 054 l.54 ; Lustria 83 l.56 */
  montureEnFuite?: { possessionUid: string; cause: CodexTarget };
  /** Les bêtes d'un passage payé, au transporteur (`naitreLAttelageLoue`) ; celles d'un véhicule possédé vivent au registre
   *  (`betesAttelees`). Lues par `attelageDuTrajet`. EDOC 044 l.48-62 ; #6875 */
  attelage?: Combatant[];
  /** Coque transitoire du véhicule du trajet (`Combatant`, depuis `vehicles.json` hull) — encaisse les
   *  Problèmes de véhicule (`problemeDeVehicule.ts`). Présente seulement si le trajet utilise un véhicule à coque, à l'id de sa possession s'il est au groupe.
   *  Route MARITIME : la coque du NAVIRE DE CAMPAGNE (Blessures persistées sur `vessel.wounds`, #30). */
  vehicle?: import('./monde/coqueDeCampagne').CombattantDeRencontreOuTrajet;
  /** La coque portée que le navire du trajet a mise à l'eau, à l'id de sa possession, ceux qui y sont à bord en `crewIds`
   *  (`noyau/plongee.ts`). MDG 21 l.31-39 */
  aLEau?: import('./monde/coqueDeCampagne').CombattantDeRencontreOuTrajet;
  /** L'arrêt du navire ce jour, sous ses États passagers : ses `minutes`, celles dont la route est `perdues` pour l'étape, et
   *  les Tests (`essais`) déjà tentés contre eux ; vidé au jour suivant. MDG 56 l.117-158 ; MSRC 39 l.248-258 */
  arretDuJour?: { minutes: number; perdues: number; essais: number };
  /** État NAVAL du trajet (voie de procédure `mer` — MDG 59-70/78-81) : météo/vent, événements, crises, étape du jour.
   *  Présent = la résolution du jour est déléguée à `voyageEnMer/journee.runSeaDay` (cascade-jour). */
  sea?: import('./voyageEnMer/etat').SeaVoyageState;
  /** État FLUVIAL du trajet (voie de procédure `fleuve` — MSRC 26) : vent, dérive/chavirage, jours à flot.
   *  Présent = la résolution du jour est déléguée à `riverVoyageFlow.runRiverDays`. */
  river?: RiverVoyageState;
  /** État AÉRIEN du trajet (voie de procédure `air`). EER 014 l.7-45 */
  air?: import('./airVoyageFlow').AirVoyageState;
  /** L'Étape EDOC en cours (météo/saison/postes accumulés) — posée par `buildStageSteps` à son ouverture, lue par les
   *  appliers de poste/exposition et par chaque jour de l'Étape, remplacée par l'Étape suivante. EDOC 048 l.9, EDOC 052 l.41 */
  stage?: StageContext;
  /** CONTEXTE TRANSITOIRE du JOUR terrestre EN COURS (posé par `buildTravelDayCascade`, lu et effacé par
   *  `continueTravelDayAfterCascade`) : ce que la clôture de la cascade `travelDay` relit pour enchaîner
   *  la halte de nuit / l'arrivée. Recopie de variables du jour, aucune règle neuve. Jamais persisté. */
  land?: LandDayContext;
  /** La SUITE différée d'une péripétie de la route ou du fleuve qui interrompt (`interrupted`) : le combat ou les effets
   *  qui attendent le récit. Transitoire : effacée au récit. */
  interrupt?: TravelThen;
  /** Récapitulatif du SEGMENT en cours (audit M4), stocké sur le plan quand la journée SUSPEND sur la
   *  cascade `travelDay` : `continueTravelDayAfterCascade` le relit et le finalise (le `recap` local du
   *  `while` de `runTravelDays` ne survit pas à la suspension). Transitoire — effacé à la finalisation. */
  recap?: TravelRecap;
  /** Maladies PORTÉES AU DÉPART, clés `<idHéros>|<idMaladie>` — posées au départ du trajet, quelle qu'en soit la voie. Le complément de cet ensemble
   *  à l'arrivée = les maladies contractées sur la route, celles que la Phase d'arrivée déclare
   *  (EDOC 055 l.13, `declareArrivalDiseases`). */
  diseasesAtStart: readonly string[];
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

/** Entrées de la cascade `travelDay` : héros en marche forcée.
 *  Le récapitulatif du jour vit dans `plan.recap.days`. */
export interface LandDayContext {
  marchHeroes: string[];
  /** Le rang au jour (`rangDeLaRencontre`) de la rencontre dont l'embuscade n'a trouvé aucun adversaire sur la route : sa victoire est sans objet. */
  sansEmbuscade?: number;
  /** Progression et état de l'attelage surfacé, relus à la clôture pour poser `kmDone` et l'allure (#270). */
  forcedPaceResult?: { km: number; hours: number };
}

export const log = (get: Get, _set: Set, lines: EntreeDuJournal[]) => {
  if (lines.length) get().ecrireAuJournal(lines);
};

/** Heures de voyage/jour SANS Test (RAW LDB 51 l.195, défaut 6) — paramétrable au niveau carte. */
export function baseHoursPerDay(map: WorldMap | null): number {
  return map?.params?.hoursPerDay ?? TRAVEL_DEFAULTS.hoursPerDay;
}

/** Les jours que dure chaque Étape de `route` : ceux du profil de voyage de la route (`joursParEtape`), sinon, sous la règle
 *  `voyage-etapes-duree` et sur une route qui fixe ses Étapes (`MapRoute.etapes`), `voyage-etapes-duree-semaines` semaines ;
 *  `undefined` là où sa longueur en fait la durée. Lustria 83 l.11 ; LSS 34 l.7 ; MyEdO/game#5702, MyEdO/game#7014 */
export const joursParEtapeDe = (map: WorldMap | null, route: MapRoute, cat: Catalogue): number | undefined =>
  profilDeVoyageDeLaRoute(map, route.id, cat).joursParEtape
    ?? (route.etapes !== undefined && regle('voyage-etapes-duree', cat) ? dureeEnJours({ semaines: regle('voyage-etapes-duree-semaines', cat) }, cat) : undefined);

/** La vitesse à pied (km/h) des `voyageurs` (`marcheursDe`, `partyWalkSpeed`). PUR. */
export const vitesseAPied = (s: Jeu & Partial<CatalogueDeLaPartie>, voyageurs: VoyageursDuTrajet): number => partyWalkSpeed(marcheursDe(enPartance(s, voyageurs), voyageurs));

/** La route `route` prise à travers champs. */
const aTraversChamps = (route: MapRoute): MapRoute => ({ ...route, horsPiste: true });

/** La route `route` telle que le groupe la parcourt : à travers champs quand il `contourne` ses postes, et sans rien qui
 *  ralentisse le véhicule `possede` là où tous ses milieux lui laissent passage (`propulsions.json › passageLibre`). EW 16 l.41 */
export function solDeLaRoute(map: WorldMap | null, route: MapRoute, contourne: boolean | undefined, possede: VehiculePossede | null | undefined, cat: Catalogue): MapRoute {
  if (contourne) return aTraversChamps(route);
  const libres = possede && machineDeRoute(possede.vehicleId, cat)?.passageLibre;
  const milieux = route.horsPiste && libres ? milieuxAuSite(map, { route: route.id }, cat) : [];
  return milieux.length && milieux.every((m) => libres?.some((l) => l === m)) ? { ...route, horsPiste: false } : route;
}

/** Vitesse terrestre (km/h) du groupe sur `route`, et de ce qui l'y tire (`traction`) : `travelSpeed` (LDB 51 l.193), multipliée hors-piste par celle de son
 *  terrain (`vitesseDuTerrain`), sinon par le facteur de la carte (`offRoadSpeedFactor`, défaut maison `TRAVEL_DEFAULTS`), et au courant pour un passage payé sur l'eau, parti de `depuis` (`auCourant`). Un trajet dont l'Étape a une durée (`joursParEtapeDe`) va
 *  à la vitesse qui couvre ses km dans la durée de ses Étapes `etapes` à `heures` de marche par jour ; là où une Étape est une
 *  marche (`deMarche`), à celle de son sol, que ses Étapes gagnées ou perdues en route allongent ou raccourcissent
 *  (`dureeEnEtapes`) ; une marche impossible le reste. EDOC 048 l.9 ; DSLF 108 l.5 */
export function vitesseSurLaRoute(
  map: WorldMap | null, route: MapRoute, depuis: IdDeLieu, party: Combatant[], possessions: Possession[], mode: TravelMode, allure: Allure | undefined, cat: Catalogue,
  { attelage, marche }: Pick<Traction, 'attelage'> & Partial<Traction>, etapes?: { nombre: number; heures: number; deMarche?: number }, aPied?: number,
): number {
  const kmh = travelSpeed(party, possessions, mode, marche ?? route.speed?.[mode] ?? (mode === 'pied' ? aPied : undefined), allure, cat, attelage);
  const jours = joursParEtapeDe(map, route, cat);
  if (kmh > 0 && etapes && etapes.deMarche === undefined && etapes.nombre > 0 && jours !== undefined) return kmDeLaRoute(map, route) / (etapes.nombre * jours * etapes.heures);
  const auSol = route.horsPiste ? kmh * vitesseDuTerrain(map, route.id, map?.params?.offRoadSpeedFactor ?? TRAVEL_DEFAULTS.offRoadSpeedFactor, cat) : kmh;
  const enRoute = mode === 'pied' || mode === 'monture' ? auSol : auCourant(auSol, route, depuis, cat);
  return etapes?.deMarche === undefined ? enRoute : (enRoute * etapes.deMarche) / dureeEnEtapes({ etapes: etapes.nombre, etapesDeMarche: etapes.deMarche });
}

/** Plafond de marche forcée (heures/jour) — LDB 51 l.195 : silence, valeur maison (défaut 10),
 *  paramétrable au niveau carte. */
export function maxHoursPerDay(map: WorldMap | null): number {
  return map?.params?.forcedMaxHours ?? TRAVEL_DEFAULTS.forcedMaxHours;
}

/** Plafond dur d'une journée EN SELLE ou d'un véhicule possédé (heures), qui borne l'allure choisie au départ (`partirEnVoyage`, estimation
 *  de la carte). EDOC 043 l.7 */
const heuresEnSelleMax = (cat: Catalogue): number => regle('voyage-heures-en-selle-max', cat);

/** Un départ terrestre/fluvial est-il BLOQUÉ par la porte d'heure maison (#340) ? Vrai si la règle est
 *  active ET l'heure courante n'est pas dans le créneau aube→crépuscule. La mer est exemptée en amont. */
export function departureGated(get: Get): boolean {
  const { catalogue, gameTime } = get();
  return regle('voyage-heure-de-depart', catalogue) === true && !isTravelDaylight(gameTime, catalogue);
}

/** « Attendre l'aube » (porte de départ, #340) : joue une nuit de sommeil (repos) — le groupe repart au
 *  matin par la carte. Efface la porte. */
export function attendreLAube(get: Get, set: Set): void {
  const pd = get().pendingDeparture;
  set(refermer('pendingDeparture'));
  if (!pd) return;
  ouvrirLeRepos(get, set, { places: placesOfKind('camp'), lieu: sceneLieu(get) });
}

/** Halte de NUIT sur la route (fenêtre `repos`, voyage suspendu jusqu'au matin). `travelDay` = le
 *  jour qu'elle clôt. Qui voyage sur l'eau peut dormir à bord. MDG 15 l.9 ; MSRC 37 l.91 */
export function openRouteHalt(get: Get, set: Set, route: MapRoute, travelMarch: string[], travelDay?: TravelRecapDay): void {
  const { travelPlan, catalogue } = get();
  const aFlot = ['fleuve', 'mer'].includes(procedureDeLaVoie(premiereVoie(travelPlan!.mode, catalogue), catalogue));
  ouvrirLeRepos(get, set, {
    places: { ...placesOfKind(route.inns ? 'auberge' : 'camp'), ...(aFlot ? { bord: true } : {}) }, lieu: routeLieu(travelPlan!),
    travelHalt: true, travelMarch, travelDay,
  });
}

/** Diffère un départ à l'aube (porte de départ) : la carte propose « Attendre l'aube » (`fenetreValider('depart')`). */
export function differerALAube(get: Get, set: Set, depart: Omit<NonNullable<Jeu['pendingDeparture']>, 'dawnAt'>): void {
  set({ pendingDeparture: { ...depart, dawnAt: get().gameTime + minutesUntilNext(get().gameTime, dawnMinute(get().catalogue)) } });
}

/** Comment des voyageurs mènent ce qui les porte : l'allure de leur attelage, le rythme de leur véhicule, la propulsion de leur navire mixte
 *  (`propulsionsAuDepart`), ou le bateau de la compagnie, par son uid,
 *  qu'elle mène elle-même (`bateauDeLaRoute`). EDOC 043 l.5, EDOC 044 l.48 ; MDG 60 l.7-9 ; Lustria 83 l.150-158 */
export interface ConduiteDuDepart { allure?: Allure; rythme?: number; bateau?: IdDePossession; propulsion?: IdDePropulsion }

/** Réglages d'un départ choisis à la carte du monde : classe du billet, heures de route par jour, allure,
 *  rythme forcé en mer, à la machine (`propulsions.json › forcerLeRythme`) ou à la rame (`rameAForcer`), cadence du trajet, traversée rapide. */
export interface OptionsDeDepart extends ConduiteDuDepart {
  classeId?: IdDeClasseDePassage; hoursPerDay?: number; fast?: boolean;
  cadence?: import('./voyageCadence').VoyageCadence;
}

/** Le devis d'un départ, que rend `devisDeTrajet`. */
export interface DevisDeTrajet {
  /** Heures de route par jour (LDB 51 l.195 ; en selle, EDOC 043 l.7). */
  hours: number;
  /** Allure retenue (EDOC 043 l.5, EDOC 044 l.48). */
  allure: Allure | undefined;
  /** Le véhicule possédé qui fait le trajet (`vehiculeSurLaRoute`) ; `null` : aucun. EDOC 044 l.48-68 */
  possede: VehiculePossede | null;
  /** Le bateau possédé que la compagnie mène (`bateauDeLaRoute`) ; `null` : aucun. Lustria 83 l.150-158 */
  bateau: BateauPossede | null;
  /** Vitesse du premier jour (LDB 51 l.193) ; 0 en mer (milles/jour, `voyageEnMer/`). */
  kmh: number;
  /** Coque de la descente jouée (MSRC 27 l.5-11). */
  coqueFluviale: Combatant | null;
  /** Coque du vol joué (EER 014 l.35). */
  coqueAerienne: Combatant | null;
  /** Budget d'heures qu'il reste aujourd'hui (LDB 51 l.195), et sa route déjà faite. */
  premierJour: number;
  aLAube: boolean;
  plan: TravelPlanCalc | null;
  /** Héros qui voyagent (vivants, dans la rencontre). */
  voyageurs: number;
  /** Le nombre d'Étapes du trajet (`etapesDuTrajet`) sous la règle `voyage-etapes`. EDOC 050 l.5, l.7 */
  etapes?: number;
  /** Ses Étapes de marche, sans arrondi, là où une Étape est une marche (`TravelPlan.etapesDeMarche`). DSLF 108 l.5 */
  etapesDeMarche?: number;
  /** Passage payant (EDO 09 l.65 ; LDB 51 l.178) : l'offre (`null` : aucun tarif pour ce mode) et, hors
   *  billet en main, la classe, le prix du groupe et sa couverture par les bourses ; `billet` : celui qui leur reste en main une fois
   *  partis. `null` : pas de passage. */
  passage: { offre: OffreDePassage | null; classeId: string; cost: Money | null; abordable: boolean; billet?: BilletEnMain } | null;
  /** Les péages et les octrois du trajet (`peagesDuTrajet`), en sous de cuivre ; les seuls octrois, à hauteur de
   *  ses bourses, de qui n'a pas de quoi tout payer. EDOC 027 l.7 ; MyEdO/game#7624 */
  peages: number;
  /** Qui marche ou chevauche sans pouvoir payer les postes de la route, ni mener un véhicule, les contourne à travers champs (`MapRoute.horsPiste`). Valeur maison. EDOC 059 l.7 ; MyEdO/game#7624 */
  contourne: boolean;
}

/** Les heures de route d'un jour en mer : la journée entière, un navire vogue de nuit. MDG 78 l.75 */
const HEURES_DU_JOUR_EN_MER = 24;

/** Le passage payé en mer (`Vehicle.travel`) d'un navire marchand `mode` sur la route de mer `route` ; `undefined` : ce mode n'y
 *  prend pas de passager. */
export const embarqueEnPassager = (route: MapRoute, mode: TravelMode, cat: Catalogue) =>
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
 *  assurés, un Talent nourrit les siens sur toute la route (`nourrisAuSite`), ou personne n'a faim. LDB 18 l.336 ; LDB 51 l.195 ;
 *  Lustria 88 l.68 ; LDB 10 l.860, l.911 */
export function vivresDuTrajet(etat: Jeu & Partial<CatalogueDeLaPartie>, voyageurs: VoyageursDuTrajet, { route, jours, etapes }: Troncon, mode: TravelMode, heures: number): number | null {
  const s = enPartance(etat, voyageurs);
  const map = garanti(s.worldMap, route.id, 'carte du monde du trajet');
  const cat = catalogueDu(s);
  const passagers = passagersDuTrajet(s, voyageurs);
  const aNourrir = joursANourrir({ worldMap: map, catalogue: cat }, passagers, [{ route, jours, etapes }]);
  if (route.inns || repasPayes(s) || aNourrir === 0) return null;
  const nourris = nourrisAuSite(map, [{ route: route.id }], passagers, { marcheForcee: fatigueSesVoyageurs(mode, cat) && heures > baseHoursPerDay(map), partout: true }, cat);
  const tenus = joursALaTable(passagers, cat, nourris) + jours - aNourrir;
  return Number.isFinite(tenus) ? tenus : null;
}

/** Devis d'un départ des `voyageurs`, sans leurs sédentaires (`enPartance`), sur `route` depuis `fromId` en `mode`. Le groupe : son effectif `party`, la marche
 *  déjà faite du jour (`hoursTravelledToday`), sa coque de descente (`coqueDeDescente`), ses
 *  bourses. Une compagnie du tour de campagne : ses membres debout (`marcheursDe`), partie au début de
 *  son jour, sans coque, les vivants de son effectif pour passagers et pour payeurs sa
 *  cotisation (plan `docs/plans/2026-12-03-tour-de-campagne.md` § 3.18). Le billet en main et les marchandages sont ceux de leur
 *  compagnie (`Compagnie.billet`, MyEdO/game#6406). Le passage se paie par passager, à sa part (`partsDuPassage`). Les péages et les octrois s'y ajoutent (`peagesDuTrajet`), et qui marche ou chevauche sans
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
  const km = kmDeLaRoute(map, route);
  const base = baseHoursPerDay(map);
  const cat = catalogueDu(s);
  const vol = groupe ? devisDeVol(s, route, mode) : null;
  const possede = (groupe && vehiculeSurLaRoute(s, route, mode, cat)) || null;
  const bateau = (!groupe && bateauDeLaRoute(s, voyageurs.compagnie, route, opts.bateau)) || null;
  const menes = bateau ? mouvementDuBateau(bateau.vehicleId, marcheurs.length, cat) : undefined;
  const mouvementEnMer = bateau && routeEnMer(route, cat) ? menes : embarqueEnPassager(route, mode, cat)?.movement;
  const enMer = mouvementEnMer !== undefined;
  const mene = possede ? tractionDe(s, possede, cat, opts.rythme) : menes !== undefined ? { attelage: [], marche: menes } : { attelage: opts.allure === 'galop' ? attelageLoue(naitreLAttelageLoue(mode, cat), cat) : [] };
  const allures = regle('voyage-allures', cat) ? availableAllures(mene.attelage.map((b) => b.profile)) : [];
  const hours = vol ? vol.heures : enMer ? HEURES_DU_JOUR_EN_MER : mode === 'pied'
    ? Math.min(Math.max(opts.hoursPerDay ?? base, 1), maxHoursPerDay(map))
    : mode === 'monture' || possede
      ? Math.min(Math.max(opts.hoursPerDay ?? base, 1), heuresEnSelleMax(cat))
      : base; // transport : cadence quotidienne du véhicule — LDB 51 silence, valeur maison (heures de route standard)
  const allure: Allure | undefined = mode === 'monture'
    ? (opts.allure ?? 'pas')
    : allures.length ? allures.find((a) => a === opts.allure) ?? 'pas' : undefined;
  const coqueFluviale = groupe ? coqueDeDescente(s, route, mode, cat, opts.propulsion) : null;
  const duProfil = !enMer && regle('voyage-etapes', cat) ? etapesDuTrajet({ worldMap: map, possessions: s.possessions, catalogue: cat }, { routeId: route.id, km, mode }, marcheurs, aPied, possede ? tractionDe(s, possede, cat).marche : menes, bateau ?? undefined) : undefined;
  const cotisation = groupe ? undefined : { compagnie: voyageurs.compagnie };
  const compagnie = compagnieParId(s, groupe ? s.compagnieDuGroupe : voyageurs.compagnie);
  const passagers = passagersDuTrajet(s, voyageurs);
  const passagePayant = mode !== 'pied' && mode !== 'monture' && mode !== 'mer' && !coqueFluviale && !vol && !possede && !bateau;
  const navire = bateau ?? (mode === 'mer' && routeEnMer(route, cat) ? s.vessel : null);
  const dus = peagesDuTrajet(s, route, fromId, mode, {
    voyageurs: passagers, coque: coqueFluviale ?? (navire && { creatureId: navire.vehicleId }),
    passage: passagePayant, faction: compagnie?.faction,
  });
  const offre = passagePayant ? offreDePassage(map, route, mode, fromId, compagnie) : undefined;
  const achat = offre && !offre.couvert ? offre : null;
  const classeId = achat ? classeRetenue(achat.tarif, opts.classeId ?? '') : '';
  const cost = achat ? transportCost(achat.tarif, classeId, partsDuPassage(passagers, mode, cat), achat.issue, cat) : null;
  const aSec = (!cost || !toBrass(cost)) && !coqueFluviale && refusDuMontant(s, fromBrass(dus.postes + dus.octrois), cotisation) !== null;
  const attele = aSec && (!!bateau || partyLandPossessions(groupe ? s : vueDeLaCompagnie(s, voyageurs.compagnie)).some((p) => p.nature === 'vehicule')); // EDOC 059 l.7
  const contourne = aSec && !attele && dus.postes > 0;
  const alAller = (etapes: number | undefined): number => (vol ? vol.kmh : enMer ? millesDeCroisiere(mouvementEnMer, bateau ? bateauVogueDeNuit(bateau.vehicleId, marcheurs.length, cat) : regle('mer-voguer-de-nuit', cat), cat) / hours : coqueFluviale ? auCourant(vitesseDeDescente(route, mode, coqueFluviale, fromId, cat), route, fromId, cat, surchargeDuBateau(s, coqueFluviale, cat))
    : vitesseSurLaRoute(map, solDeLaRoute(map, route, contourne, possede, cat), fromId, marcheurs, s.possessions, mode, allure, cat, mene, etapes === undefined ? undefined : { nombre: etapes, heures: hours }, aPied));
  // DSLF 108 l.5
  const marche = duProfil === undefined ? undefined : enPleineNature(map, route.id, contourne, cat)?.joursParEtape;
  const kmh = alAller(marche === undefined ? duProfil : undefined);
  const etapesDeMarche = marche === undefined || kmh <= 0 ? undefined : km / (kmh * hours * marche);
  const etapes = etapesDeMarche === undefined ? duProfil : etapesEntamees(etapesDeMarche);
  const premierJour = enMer ? hours : travelDayBudget(hours, prior);
  const plan = travelPlanCalc(km, kmh, hours, premierJour);
  const peages = aSec && (contourne || !dus.postes) ? Math.min(dus.octrois, toBrass(bourseDeLaCotisation(s, cotisation))) : dus.postes + dus.octrois;
  return {
    hours, allure, kmh, possede, bateau, coqueFluviale, coqueAerienne: vol?.coque ?? null, premierJour, aLAube: !enMer && routeDuJourFaite(hours, prior), plan, voyageurs: passagers.length, ...(etapes === undefined ? {} : { etapes }), ...(etapesDeMarche === undefined ? {} : { etapesDeMarche }),
    passage: offre === undefined ? null : {
      offre, classeId, cost, abordable: !cost || refusDuMontant(s, fromBrass(toBrass(cost) + peages), cotisation) === null,
      billet: billetApresDepart(compagnie?.billet, offre, route.id, mode, classeId),
    },
    peages, contourne,
  };
}

/** Verdict UNIQUE d'un trajet des `voyageurs` sur `route` depuis `fromId` en `mode` : la selle sans la règle des allures
 *  (EDOC 043 l.5) ou avec un marcheur sans monture (`partyFullyMounted`), un mode que la route ne dessert pas
 *  (`modeDesservi`), la mer hors d'une route de mer, une route de mer hors du navire du groupe, d'un bateau à soi et d'un passage payé (`embarqueEnPassager`), l'air, que seul le groupe prend, sur son
 *  aéronef (`refusDePrendreLAir`), un véhicule possédé qui ne roule pas (`refusDeRouler`), un bateau possédé qui ne part pas (`refusDeNaviguer`) ; hors mer et hors air, un devis (`devisDeTrajet`) sans vitesse, un
 *  passage sans tarif, ou que la cotisation des voyageurs ne paie pas, montant nommé ; `null` : le trajet est admis. Lu par
 *  le départ du groupe (`refusDeDepart`) et par l'offre, l'ordre et la résolution du tour de campagne. PUR. */
export function refusDuTrajet(etat: Jeu & Partial<CatalogueDeLaPartie>, voyageurs: VoyageursDuTrajet, route: MapRoute, fromId: IdDeLieu, mode: TravelMode, opts: OptionsDeDepart = {}, aPied?: number): RaisonDuRefus | null {
  const s = enPartance(etat, voyageurs);
  const cat = catalogueDu(s);
  if (mode === 'monture' && !regle('voyage-allures', cat)) return { motif: 'modeNonDesservi' };
  if (mode === 'monture' && !partyFullyMounted(marcheursDe(s, voyageurs), s.possessions, cat)) return { motif: 'groupeNonMonte' };
  const possede = voyageurs === 'groupe' ? vehiculeSurLaRoute(s, route, mode, cat) : undefined;
  const enMer = routeEnMer(route, cat);
  const bateau = voyageurs === 'groupe' ? undefined : bateauDeLaRoute(s, voyageurs.compagnie, route, opts.bateau);
  if (opts.bateau !== undefined && bateau?.vehicleId !== mode) return { motif: 'modeNonDesservi' };
  if ((!modeDesservi(route, mode) && !possede && !bateau) || (mode === 'mer' && !enMer)) return { motif: 'modeNonDesservi' };
  if (mode === 'mer') return null;
  if (enMer && !bateau && !embarqueEnPassager(route, mode, cat)) return { motif: 'modeNonDesservi' };
  const parLesAirs = procedureDeLaVoie(route.voie?.id, cat) === 'air';
  if (parLesAirs !== estUnAeronef(mode, cat) || (parLesAirs && voyageurs !== 'groupe')) return { motif: 'modeNonDesservi' };
  if (parLesAirs) return refusDePrendreLAir(s, route, fromId, mode);
  const arrete = possede ? refusDeRouler(s, possede, cat) : bateau && voyageurs !== 'groupe' ? refusDeNaviguer(s, voyageurs.compagnie, bateau) : null;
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
