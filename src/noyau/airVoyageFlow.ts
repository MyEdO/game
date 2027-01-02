/** Le voyage en aéronef : le navire de campagne, sur une route de la voie de procédure `air`. EER 014 l.7-45 ; DPG 21 l.31-33 ; DPG 29 l.21-66 */
import { kmDeLaRoute } from './mesureDesRoutes';
import { nombreDInscrits } from './registresDuBord';
import type { RiverWindDirId } from '../data/schemas/defs/voyage/river-navigation';
import type { Id, RefDesignee } from '../data/schemas/grammaire/ref';
import type { StakeRef } from '../data';
import type { IconId } from '../data/schemas/icons';
import { dataLabel } from '../data/schemas/dataLabel';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { refLabel } from '../data/schemas/catalogue/libelles';
import { stakeRef, type GenreDEnjeu } from '../data/schemas/catalogue/enjeuDeCascade';
import {
  autonomieDeLaCale,
  consommationDAltitude,
  effetDuVentEnVol,
  encBrule,
  issueDuVolRate,
  kmDeLaTranche,
  lignesDeDRDuPilote,
  minutesDeVol,
  navigationAerienne,
  prochaineRevueDuVent,
  tempeteEnVue,
  vapeurPerdue,
  type Consommation,
  type EffetDuVentEnVol,
} from '../engine/airNavigation';
import { catalogueDu } from '../engine/catalogueDu';
import { cargoTotalEnc, removeCargo } from '../engine/cargo';
import { MINUTES_PER_DAY } from '../engine/clock';
import { premiereVoie, procedureDeLaVoie } from '../engine/coque';
import { entreeDeFait, faitDeJauge, type Applique } from '../engine/faits';
import { type RaisonDuRefus } from '../engine/raisonsDuRefus';
import { navigationFluviale } from '../engine/riverNavigation';
import { type CargoOverload } from '../engine/seaVoyage';
import { propulsionsDuNavire, type PropulsionDuNavire } from '../engine/shipBuild';
import { avarieDeLaPropulsion, mApresAvarie, plafondEnVigueur } from '../engine/shipCritical';
import { possesses, refusPersonneNePeutTenter } from '../engine/skills';
import { ECHEC_SANS_JET } from '../engine/tests';
import type { TravelMode } from '../engine/travel';
import type { Combatant, Difficulty, Weapon } from '../engine/types';
import { t } from '../i18n';
import type { PlayerText } from '../i18n/playerText';
import { garanti } from '../lib/garanti';
import type { IdDeLieu } from '../lib/idDeLieu';
import { faitsDeCargaison, persistCarriersCargo, surchargeDuNavireDeCampagne } from './carriers';
import { estLeNavireDeCampagne } from './monde/coqueDeCampagne';
import { ouvrirLesCritiques, type FileDeCritiques } from './critiqueDeNavire';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import type { Jeu } from './etat';
import type { Get, Set } from './flowTypes';
import { equipageApte } from './monde/combatants';
import type { CascadeStep } from './pendings/cascade';
import type { Suite } from './pendings/cloture';
import { choiceStep, idDansLaSequence, monoStep } from './rollSeam';
import { dieStep } from './etapesSansTest';
import { tableStep } from './etapesATable';
import { testeurPrevu } from './jetDeGroupe';
import { peserLaCoque, voyageShip } from './voyageEnMer/coque';
import { propulsionEnJeu } from './conseilDeBord';
import type { BuiltCascadeStep } from './stepBrand';
import type { GenreDEtape } from './tablesPosees';
import { maladiesAuDepart } from './voyageursDuTrajet';
import { type TravelPlan, type TravelRecapDay } from './devisDeTrajet';
import { DEFAULT_VOYAGE_ORDERS, type VoyageCadence } from './voyageCadence';
import type { MapRoute } from './worldMap';
import { type CascadeStepMeta } from './pendings/metaDEtape';

/** Ce que le pilote fait d'un vent Très fort de côté ou contraire. EER 014 l.29 */
export type TempeteEnVol = 'tenir' | 'fuir';

/** Une tranche de vol, d'une revue du vent à la suivante. EER 014 l.13 */
export interface TrancheDeVol {
  /** Heure de jeu (`gameTime`) de son début, et ses minutes. */
  debut: number;
  minutes: number;
  vent: { force: string; direction: RiverWindDirId };
  /** Absente : la tranche se passe au sol, à l'arrêt ou en remorque (`km`). */
  propulsion?: Id<'propulsion'>;
  /** Négatifs quand la tempête éloigne l'appareil de son but. */
  km: number;
  tempete?: TempeteEnVol;
}

/** Instantané d'un jour de vol clos. */
export interface AirRecapChrome {
  tranches: TrancheDeVol[];
  /** Ce que le jour a brûlé dans la cale et ce qu'il y reste, en Enc ; absent sans propulsion à cargaison. EER 014 l.43 */
  carburant?: { cargaison: Id<'cargo'>; brule: number; reste: number };
  /** En pieds, 0 au sol. EER 014 l.11, l.45 */
  altitude: number;
}

/** État AÉRIEN d'un TravelPlan : il persiste avec le plan. */
export interface AirVoyageState {
  windForce: string;
  windDir: RiverWindDirId;
  /** En pieds, 0 au sol. EER 014 l.11, l.45 */
  altitude: number;
  /** L'altitude que le groupe a choisie, en pieds ; absente : la croisière. EER 014 l.11, l.45 ; DPG 29 l.27 */
  altitudeVoulue?: number;
  /** Minutes de marche de la propulsion à carburant depuis le départ (`carburantBrule`, `autonomie`). EER 014 l.43 */
  minutesDeMarche: number;
  /** Minutes en haute altitude depuis le départ, chacune comptée par tranche (`consommationDAltitude`) ; absente : aucune. EER 014 l.45 */
  minutesEnAltitude?: number;
  tempete?: TempeteEnVol;
  /** Heure de jeu de la dernière revue du vent tirée ; absente tant que le vent du départ ne l'est pas. EER 014 l.13 */
  revue?: number;
  /** Heure de jeu où s'est achevé le dernier jour de vol clos, que l'horloge ne rejoint qu'au bout de la halte. */
  jusqua?: number;
  /** La propulsion en marche. */
  propulsion?: Id<'propulsion'>;
  /** Tirs, depuis le décollage, de la pièce qui boit la vapeur de la propulsion ; absent sans tir. DPG 29 l.52 */
  tirsDeVapeur?: number;
  /** Le jour de vol en cours, posé à son ouverture (`ouvrirLeJour`), effacé à sa clôture (`continueAirDayAfterCascade`). */
  jour?: JourDeVol;
  /** La journée close, figée pendant les Tests de santé du trajet (`avancerLeTrajet`). */
  pendingFinish?: TravelRecapDay;
}

/** Le jour de vol en cours. */
export interface JourDeVol {
  /** Heures de jeu de son début, de la fin de ses vols, de l'aube qui l'achève, et du début de la tranche ouverte. */
  debut: number;
  fin: number;
  aube: number;
  heure: number;
  kmFrom: number;
  tranches: TrancheDeVol[];
  /** Minutes au sol que coûte encore un décollage raté, avant l'envol. DPG 29 l.21 */
  retard: number;
  /** Le décollage retardé s'achève au premier vent qui le permet, sans nouveau Test. DPG 29 l.21 */
  pret?: true;
  /** Enc brûlé depuis le début du jour, de la marchandise `cargaison`. EER 014 l.43 */
  carburant?: { cargaison: Id<'cargo'>; brule: number };
  /** Le guetteur a-t-il vu venir la revue du vent en cours ? EER 014 l.13 */
  guet?: boolean;
  /** L'altitude et la propulsion se choisissent à la prochaine occasion : première tranche du jour, ou vent changé. */
  choisir: boolean;
  /** Ce qui est tranché jusqu'à la prochaine revue du vent : la part du vent sur la vitesse, ou la tempête tenue. */
  allure?: { pourcentage: number } | { tenir: true };
}

/** Pourquoi l'appareil se pose. */
export type MotifDAtterrissage = 'arrivee' | 'enRoute' | 'dansLaTempete';

/** Ce qu'une suite de vol dit, l'étape qui la suspend, et ce qui reprend le vol quand les Critiques qu'elle a ouverts sont joués. */
export interface SuiteDeVol { applique: Applique; insert: BuiltCascadeStep[]; suite?: Suite }

export const suspendre = (step: BuiltCascadeStep): SuiteDeVol => ({ applique: [], insert: [step] });
export const direPuis = (applique: Applique, suite: SuiteDeVol): SuiteDeVol => ({ ...suite, applique: [...applique, ...suite.applique] });

// ── L'appareil et ses pilotes ────────────────────────────────────────────────────────────────────

type EtatDuVol = Jeu & Partial<CatalogueDeLaPartie>;
/** Une propulsion qui marche, à son Mouvement après avarie, et ses minutes de marche restantes. */
type PropulsionPrete = PropulsionDuNavire & { minutes: number };

/** La coque du navire de campagne, à ses Critiques. */
const coqueDuVol = (s: EtatDuVol): Combatant =>
  garanti(voyageShip(() => s, premiereVoie(s.vessel?.vehicleId, catalogueDu(s))), s.vessel?.vehicleId, 'coque de l’aéronef').hull;

/** L'altitude maximum du navire de campagne, en pieds. EER 014 l.45, l.103 */
export const plafondDuVol = (s: EtatDuVol): number => plafondEnVigueur(coqueDuVol(s), catalogueDu(s));

/** Les propulsions du navire de campagne, à ses améliorations. */
const propulsionsDuVol = ({ vessel, ...s }: EtatDuVol): PropulsionDuNavire[] =>
  propulsionsDuNavire(vessel?.vehicleId, vessel?.upgrades, premiereVoie(vessel?.vehicleId, catalogueDu(s)), catalogueDu(s));

/** Ce que le vol a déjà compté, et l'altitude où il brûle. */
type CompteDuVol = Pick<AirVoyageState, 'altitude' | 'minutesDeMarche' | 'minutesEnAltitude'>;
const AU_DEPART: CompteDuVol = { altitude: 0, minutesDeMarche: 0 };

/** Le moteur du navire de campagne, dont la cargaison chauffe aussi le ballon ; `undefined` sans lui. EER 014 l.45 */
const moteurDuVol = (s: EtatDuVol): PropulsionDuNavire | undefined => propulsionsDuVol(s).find((p) => p.carburant?.cargo);

/** Ce que brûle l'altitude du vol, quelle que soit la propulsion en marche. EER 014 l.45 */
const feuDAltitude = (s: EtatDuVol, { altitude, minutesEnAltitude = 0 }: CompteDuVol): Consommation | undefined =>
  consommationDAltitude(moteurDuVol(s)?.carburant, altitude, minutesEnAltitude, catalogueDu(s));

/** Les feux du vol sous la propulsion `carburant`, sa marche multipliée par `facteur`. EER 014 l.43-45 */
function feuxDuVol(s: EtatDuVol, vol: CompteDuVol, carburant: PropulsionDuNavire['carburant'], facteur: number): Consommation[] {
  const altitude = feuDAltitude(s, vol);
  return [{ carburant, deja: vol.minutesDeMarche, facteur }, ...(altitude ? [altitude] : [])];
}

/** Les propulsions du navire de campagne que n'arrête ni avarie ni soute vide à `vol`, chacune à ses minutes de marche.
 *  EER 014 l.43-45 ; MDG 70 l.97-102. PUR. */
function propulsionsPretes(s: EtatDuVol, vol: CompteDuVol, facteur = 1): PropulsionPrete[] {
  const { vessel } = s;
  if (!vessel) return [];
  const cat = catalogueDu(s);
  const coque = coqueDuVol(s);
  return propulsionsDuVol(s).flatMap((p) => {
    const avarie = avarieDeLaPropulsion(p.propulsion, coque, cat);
    const minutes = minutesDeVol(feuxDuVol(s, vol, p.carburant, facteur), vessel.cargo);
    const m = mApresAvarie(p.m, avarie);
    return avarie.bloque || m <= 0 || minutes < 1 ? [] : [{ ...p, m, minutes }];
  });
}

/** La Compétence qui pilote l'aéronef `vehicleId` à ses améliorations. EER 014 l.7 */
export const competenceDePilotage = ({ vehicleId, upgrades }: { vehicleId?: string; upgrades?: Combatant['upgrades'] }, cat: Catalogue): RefDesignee =>
  garanti(propulsionsDuNavire(vehicleId, upgrades, premiereVoie(vehicleId, cat), cat)[0], vehicleId, 'propulsion de l’aéronef').competence;

/** Celle du navire de campagne. */
const competenceDuPilote = (s: EtatDuVol): RefDesignee => competenceDePilotage(s.vessel ?? {}, catalogueDu(s));

/** Les héros aptes qui savent piloter le navire de campagne. EER 014 l.7 */
const pilotesCapables = (s: EtatDuVol): Combatant[] =>
  equipageApte(s.party, catalogueDu(s)).filter((h) => possesses(h, competenceDuPilote(s), catalogueDu(s)));

/** Les pilotes se relaient-ils jour et nuit (`heuresParPilote`) ? */
export const volDeNuit = (s: EtatDuVol): boolean =>
  pilotesCapables(s).length * navigationAerienne(catalogueDu(s)).heuresParPilote.heures * 60 >= MINUTES_PER_DAY;

/** Le refus de prendre l'air avec le navire de campagne au lieu `fromId` sur `route` en `mode` ; `null` : il décolle.
 *  EER 014 l.7, l.37, l.41-43, l.103 ; DPG 28 l.19 ; DPG 29 l.29-36. PUR. */
export function refusDePrendreLAir(s: EtatDuVol, route: MapRoute, fromId: IdDeLieu, mode: TravelMode): RaisonDuRefus | null {
  const { vessel } = s;
  if (!vessel) return { motif: 'sansNavire' };
  if (vessel.vehicleId !== mode || vessel.escale !== fromId) return { motif: 'pasAQuai' };
  const cat = catalogueDu(s);
  const fiche = garanti(entreeDe('vehicles', vessel.vehicleId, cat), vessel.vehicleId, 'fiche de l’aéronef');
  if (!pilotesCapables(s).length) return refusPersonneNePeutTenter({ skill: competenceDuPilote(s) });
  const inscrits = nombreDInscrits(vessel);
  const aBord = equipageApte(s.party, cat).length + inscrits;
  const minimum = fiche.ship?.crew ?? 0;
  if (aBord < minimum) return { motif: 'equipageSousLeMinimum', n: aBord, minimum };
  const places = (fiche.stations ?? []).reduce((n, { count: nombre }) => n + (nombre ?? Infinity), 0);
  if (places > 0 && s.party.filter((h) => !h.dead).length + inscrits > places) return { motif: 'equipageComplet' };
  const surcharge = surchargeDuNavireDeCampagne(s, cat);
  if (!surcharge.canSail) return { motif: 'caleSurchargee', pct: Math.round(surcharge.ratioPct) };
  if (plafondDuVol(s) === 0) return { motif: 'plafondNul' };
  const pretes = propulsionsPretes(s, AU_DEPART);
  if (!pretes.length) return { motif: 'immobile' };
  const portee = Math.max(...pretes.map((p) => (p.minutes / 60) * p.m));
  const distance = kmDeLaRoute(s.worldMap, route);
  return portee >= distance ? null : { motif: 'autonomieTropCourte', distance, autonomie: Math.floor(portee) };
}

/** L'aéronef de campagne sur sa route, sa vitesse et ses heures de vol par jour, hors de tout refus. EER 014 l.35, l.41-43 ; PUR. */
export function devisDeVol(s: EtatDuVol, route: MapRoute, mode: TravelMode): { coque: Combatant; kmh: number; heures: number } | null {
  const cat = catalogueDu(s);
  if (procedureDeLaVoie(route.voie?.id, cat) !== 'air' || s.vessel?.vehicleId !== mode) return null;
  const coque = voyageShip(() => s, route.voie?.id)?.hull;
  if (!coque) return null;
  return {
    coque, kmh: Math.max(0, ...propulsionsPretes(s, AU_DEPART).map((p) => p.m)),
    heures: volDeNuit(s) ? MINUTES_PER_DAY / 60 : navigationAerienne(cat).heuresParPilote.heures,
  };
}

/** Le plan d'un vol au départ : au sol, le vent encore à tirer. EER 014 l.13 */
export function buildAirPlan(get: Get, routeId: string, fromPlaceId: IdDeLieu, toPlaceId: IdDeLieu, route: MapRoute, mode: TravelMode, opts: { cadence?: VoyageCadence } = {}): TravelPlan | null {
  const etat = get();
  const devis = devisDeVol(etat, route, mode);
  if (!devis) return null;
  const { windForces, windDirections } = navigationFluviale(etat.catalogue);
  return {
    routeId, fromPlaceId, toPlaceId, mode, hoursPerDay: devis.heures, km: kmDeLaRoute(etat.worldMap, route), kmDone: 0, interrupted: false, diseasesAtStart: maladiesAuDepart(etat, 'groupe'),
    orders: { cadence: opts.cadence ?? DEFAULT_VOYAGE_ORDERS.cadence },
    vehicle: devis.coque,
    air: { windForce: windForces.entries[0].id, windDir: windDirections.entries[0].id, altitude: 0, minutesDeMarche: 0 },
  };
}

// ── État du vol ──────────────────────────────────────────────────────────────────────────────────

export const leVol = (get: Get): AirVoyageState => garanti(get().travelPlan?.air, get().travelPlan?.routeId, 'vol en cours');
export const leJour = (get: Get): JourDeVol => garanti(leVol(get).jour, get().travelPlan?.routeId, 'jour de vol en cours');

export function patchVol(get: Get, set: Set, patch: Partial<AirVoyageState>): void {
  set({ travelPlan: { ...get().travelPlan!, air: { ...leVol(get), ...patch } } });
}
export const patchJour = (get: Get, set: Set, patch: Partial<JourDeVol>): void => patchVol(get, set, { jour: { ...leJour(get), ...patch } });

export const effetDuVent = (get: Get): EffetDuVentEnVol => effetDuVentEnVol(leVol(get).windForce, leVol(get).windDir, get().catalogue);

/** La fin de la tranche ouverte : la revue du vent qui suit, ou la fin du jour. EER 014 l.13 */
const finDeLaTranche = (get: Get): number => Math.min(prochaineRevueDuVent(leJour(get).heure, get().catalogue), leJour(get).fin);

// ── Étapes ───────────────────────────────────────────────────────────────────────────────────────

interface EtapeDeVol { kind: GenreDEtape; label: PlayerText; icon: IconId; difficulty: Difficulty; stake: StakeRef; meta?: CascadeStepMeta }

export const idDEtape = (get: Get, kind: string): string => idDansLaSequence(get, `${kind}-${leVol(get).jour?.heure ?? get().gameTime}`);

/** Un Test du pilote du navire de campagne ; `undefined` si personne ne peut tenter. EER 014 l.7 */
function etapeDePilotage(get: Get, spec: EtapeDeVol): BuiltCascadeStep | undefined {
  const s = get();
  return testDuPilote({ ...spec, id: idDEtape(get, spec.kind) }, {
    hull: coqueDuVol(s), membres: equipageApte(s.party, s.catalogue), competence: competenceDuPilote(s), surcharge: surchargeDuNavireDeCampagne(s, s.catalogue),
  }, s.catalogue);
}

/** Le Test d'un pilote parmi `membres`, à ses lignes de DR (`lignesDeDRDuPilote`), en voyage comme en bataille ;
 *  `undefined` si personne ne peut tenter. EER 014 l.7, l.99 */
export const testDuPilote = (
  spec: EtapeDeVol & { id: string }, { hull, membres, competence, surcharge }: { hull: Combatant; membres: readonly Combatant[]; competence: RefDesignee; surcharge: CargoOverload }, cat: Catalogue,
): BuiltCascadeStep | undefined => monoStep({
  ...spec, groupe: { membres }, test: { skill: competence },
  ligne: { surLeDR: (pilote) => lignesDeDRDuPilote(pilote, hull, competence.id, surcharge, cat) },
}, cat);

/** L'issue d'un Test du pilote, à ses DR (`pilotage.drAuMoins`) ; personne à la barre, un échec sans jet.
 *  `roll`, le dé raté, `null` sans lui. */
export function issueDuPilote(get: Get, step?: CascadeStep): { reussi: boolean; sl: number; roll: number | null } {
  const { success, sl, roll = null } = step?.result ?? { ...ECHEC_SANS_JET, roll: null };
  return { reussi: success && sl >= navigationAerienne(get().catalogue).pilotage.drAuMoins, sl, roll: success ? null : roll };
}

/** Qui tranche les choix du vol : le pilote attendu, à défaut le premier du groupe. EER 014 l.7 */
export const decideur = (get: Get): string => {
  const { party, catalogue } = get();
  return testeurPrevu({ membres: equipageApte(party, catalogue) }, { skill: competenceDuPilote(get()) }, catalogue)?.id ?? party[0].id;
};

export const enjeu = (id: GenreDEnjeu<'voyage'>, cat: Catalogue, values?: Record<string, string | number>): StakeRef => stakeRef('voyage', id, values && { values }, cat);

/** La plus ancienne revue du vent due à l'ouverture de la tranche ; `undefined` : aucune. EER 014 l.13 */
export function revueDue(get: Get): number | undefined {
  const revue = prochaineRevueDuVent(garanti(leVol(get).revue, get().travelPlan?.routeId, 'vent du départ'), get().catalogue);
  return revue <= leJour(get).heure ? revue : undefined;
}

export const etapeDeRevue = (get: Get, genre: 'volRevueDuVent' | 'volSensDuVent'): BuiltCascadeStep =>
  garanti(tableStep({
    id: `${genre}-${revueDue(get)}`, kind: genre, label: t('air.revueDuVent'), icon: 'nautique/vent', worldOwner: true, table: { tableId: genre },
    stake: enjeu('vol-revue-du-vent', get().catalogue),
  }), genre, 'étape de la revue du vent');

/** Ouvre la tranche à l'heure du jour : la revue du vent quand elle est due, le guet d'abord si elle peut lever une
 *  tempête sur l'appareil en vol, puis ce que l'appareil fait de la tranche. EER 014 l.13, l.29 */
export function ouvrirLaTranche(get: Get, set: Set): SuiteDeVol {
  const { heure, fin, aube } = leJour(get);
  const { altitude, windForce, windDir } = leVol(get);
  const { party, catalogue, travelPlan } = get();
  if (heure >= aube || (altitude === 0 && (heure >= fin || estArrive(travelPlan!)))) return { applique: [], insert: [] };
  if (revueDue(get) === undefined) return tenirLaTranche(get, set);
  const guet = altitude > 0 && tempeteEnVue(windForce, windDir, catalogue) ? monoStep({
    id: idDEtape(get, 'volGuet'), kind: 'volGuet', label: t('air.guet'), icon: 'interface/attention', difficulty: navigationAerienne(catalogue).guet.difficulty,
    groupe: { membres: equipageApte(party, catalogue) }, test: { skill: { id: 'perception' } }, contexte: 'objetsEloignes', stake: enjeu('vol-guet', catalogue),
  }, catalogue) : undefined;
  return suspendre(guet ?? etapeDeRevue(get, 'volRevueDuVent'));
}

/** Ce que l'appareil fait de la tranche sous le vent qui souffle. EER 014 l.28-29, l.103 ; DPG 29 l.21 */
export function tenirLaTranche(get: Get, set: Set): SuiteDeVol {
  const { altitude } = leVol(get);
  const { retard, pret, allure, heure, fin } = leJour(get);
  const effet = effetDuVent(get);
  const volable = pilotesCapables(get()).length > 0 && plafondDuVol(get()) > 0;
  if (altitude === 0) {
    const reste = finDeLaTranche(get) - heure;
    if (!volable || !propulsionsPretes(get(), leVol(get)).length) return remorquer(get, set, reste);
    if (retard > 0) {
      const attente = Math.min(retard, reste);
      cloreLaTranche(get, set, { minutes: attente, km: 0 });
      patchJour(get, set, { retard: retard - attente, ...(retard === attente ? { pret: true } : {}) });
      return ouvrirLaTranche(get, set);
    }
    if (effet.tempete) {
      cloreLaTranche(get, set, { minutes: reste, km: 0 });
      return ouvrirLaTranche(get, set);
    }
    if (!pret) return decoller(get, set);
    patchJour(get, set, { pret: undefined });
    prendreSonAltitude(get, set);
    return tenirLaTranche(get, set);
  }
  if (!volable) return sePoser(get, set, 'enRoute');
  if (heure >= fin) return sePoser(get, set, effet.tempete ? 'dansLaTempete' : 'enRoute');
  if (allure) return voler(get, set);
  if (!effet.tempete) {
    patchVol(get, set, { tempete: undefined });
    prendreSonAltitude(get, set);
    return choisirLAltitude(get, set);
  }
  return suspendre(choixDeTempete(get));
}

/** L'altitude que prend `coque` au décollage : celle de croisière, bornée à son plafond en vigueur. EER 014 l.11, l.103 */
export const altitudeDuDecollage = (coque: Pick<Combatant, 'creatureId' | 'critEntriesSuffered'>, cat: Catalogue): number =>
  Math.min(navigationAerienne(cat).altitudeDeCroisiere, plafondEnVigueur(coque, cat));

/** Mène l'appareil à l'altitude que le groupe a choisie, à défaut celle de croisière, bornée à son plafond en vigueur.
 *  EER 014 l.11, l.45, l.103 */
export function prendreSonAltitude(get: Get, set: Set): void {
  const { altitude, altitudeVoulue } = leVol(get);
  patchVol(get, set, {
    altitude: altitudeVoulue === undefined ? altitudeDuDecollage(coqueDuVol(get()), get().catalogue) : Math.min(altitudeVoulue, plafondDuVol(get())),
    ...(altitude === 0 ? { tirsDeVapeur: undefined } : {}),
  });
}

/** Les altitudes où l'appareil peut aller : sa croisière, puis chaque tranche jusqu'à son plafond en vigueur que sa soute
 *  tient. EER 014 l.11, l.45 ; DPG 29 l.27 */
function altitudesOffertes(get: Get): number[] {
  const { catalogue } = get();
  const { tranche } = navigationAerienne(catalogue).hauteAltitude;
  const croisiere = altitudeDuDecollage(coqueDuVol(get()), catalogue);
  const paliers = Array.from({ length: Math.floor(plafondDuVol(get()) / tranche) }, (_, i) => (i + 1) * tranche);
  return [croisiere, ...paliers.filter((pieds) => pieds > croisiere && propulsionsPretes(get(), { ...leVol(get), altitude: pieds }).length > 0)];
}

/** Le choix de l'altitude, au moment de celui de la propulsion. EER 014 l.11, l.45 ; DPG 29 l.27 */
function choisirLAltitude(get: Get, set: Set): SuiteDeVol {
  const altitudes = leJour(get).choisir ? altitudesOffertes(get) : [];
  if (altitudes.length < 2) return choisirLaPropulsion(get, set);
  const { altitudeVoulue = 0 } = leVol(get);
  const charbon = (pieds: number): PlayerText => {
    const feu = feuDAltitude(get(), { ...leVol(get), altitude: pieds });
    return feu ? t('air.altitudeACarburant', { enc: encBrule([{ ...feu, deja: 0 }], 60), cargaison: refLabel('cargoes', feu.carburant!.cargo!.cargo, undefined, get().catalogue) }) : t('air.altitudeSansCarburant');
  };
  return suspendre(garanti(choiceStep({
    id: idDEtape(get, 'volAltitude'), kind: 'volAltitude', icon: 'nautique/vent', actorId: decideur(get), label: t('air.altitude'),
    options: altitudes.map((pieds, i) => ({ key: String(pieds), label: t(i ? 'air.altitudeEnPieds' : 'air.altitudeDeCroisiere', { pieds }), detail: charbon(pieds) })),
    defaultChoice: String(Math.max(altitudes[0], ...altitudes.filter((pieds) => pieds <= altitudeVoulue))),
  }), 'volAltitude', 'choix de l’altitude'));
}

/** Les propulsions prêtes à l'altitude du vol ; quand la soute n'y suffit plus, l'appareil redescend à la plus haute altitude
 *  qui ne lui demande aucun charbon. EER 014 l.45 */
function pretesOuRedescendre(get: Get, set: Set, facteur = 1): { pretes: PropulsionPrete[]; applique: Applique } {
  const pretes = propulsionsPretes(get(), leVol(get), facteur);
  const { catalogue } = get();
  const { altitude } = leVol(get);
  if (pretes.length || !feuDAltitude(get(), leVol(get))) return { pretes, applique: [] };
  const bas = navigationAerienne(catalogue).hauteAltitude.audelaDe;
  const enBas = propulsionsPretes(get(), { ...leVol(get), altitude: bas }, facteur);
  if (!enBas.length) return { pretes, applique: [] };
  patchVol(get, set, { altitude: bas, altitudeVoulue: bas });
  const coque = coqueDuVol(get());
  return { pretes: enBas, applique: [entreeDeFait(coque, faitDeJauge(coque, 'altitude', bas - altitude, bas))] };
}

/** Le groupe tire au sol l'appareil sans pilote, sans propulsion ou sans plafond, vers son but, au plus `reste` minutes. */
function remorquer(get: Get, set: Set, reste: number): SuiteDeVol {
  const { party, catalogue, travelPlan } = get();
  const { kmh, heuresParJour } = navigationAerienne(catalogue).remorquage;
  const dejaTire = leJour(get).tranches.reduce((n, tr) => n + (!tr.propulsion && tr.km > 0 ? tr.minutes : 0), 0);
  const aFaire = travelPlan!.km - travelPlan!.kmDone;
  const jusquAuBut = Math.ceil((aFaire / kmh) * 60);
  const minutes = equipageApte(party, catalogue).length ? Math.min(reste, heuresParJour * 60 - dejaTire, jusquAuBut) : 0;
  if (minutes > 0) cloreLaTranche(get, set, { minutes, km: minutes === jusquAuBut ? aFaire : (kmh * minutes) / 60 });
  else cloreLaTranche(get, set, { minutes: reste, km: 0 });
  return ouvrirLaTranche(get, set);
}

/** Clôt un morceau de tranche : seul écrivain des km, du charbon et des minutes de marche. `aLEcart` : le recul allonge la
 *  route au lieu de ramener vers le départ. EER 014 l.11-29 */
function cloreLaTranche(get: Get, set: Set, { minutes, km, propulsion, facteur = 1, aLEcart = false }: {
  minutes: number; km: number; propulsion?: PropulsionPrete; facteur?: number; aLEcart?: boolean;
}): Applique {
  const vol = leVol(get);
  const jour = leJour(get);
  const plan = get().travelPlan!;
  const tranche: TrancheDeVol = {
    debut: jour.heure, minutes, vent: { force: vol.windForce, direction: vol.windDir }, km,
    ...(propulsion ? { propulsion: propulsion.propulsion.id } : {}), ...(propulsion && vol.tempete ? { tempete: vol.tempete } : {}),
  };
  const altitude = propulsion && feuDAltitude(get(), vol);
  const brule = propulsion ? encBrule(feuxDuVol(get(), vol, propulsion.carburant, facteur), minutes) : 0;
  const bruleur = altitude ? moteurDuVol(get()) : propulsion;
  set({ travelPlan: aLEcart ? { ...plan, km: plan.km - km } : { ...plan, kmDone: plan.kmDone + km } });
  patchVol(get, set, {
    minutesDeMarche: vol.minutesDeMarche + (propulsion?.carburant ? minutes * facteur : 0),
    ...(altitude ? { minutesEnAltitude: altitude.deja + minutes * altitude.facteur } : {}), ...(propulsion ? { propulsion: propulsion.propulsion.id } : {}),
  });
  patchJour(get, set, { heure: jour.heure + minutes, tranches: [...jour.tranches, tranche] });
  return bruleur ? brulerDansLaCale(get, set, bruleur, brule) : [];
}

/** Brûle `enc` de la cargaison que consomme `propulsion` dans la cale du navire de campagne : seul écrivain du carburant, qui
 *  tient aussi le compte du jour et la charge de la coque. EER 014 l.43 */
function brulerDansLaCale(get: Get, set: Set, { propulsion, carburant }: PropulsionDuNavire, enc: number): Applique {
  const cargaison = carburant?.cargo?.cargo.id;
  if (!cargaison) return [];
  const { jour } = leVol(get);
  if (jour) patchJour(get, set, { carburant: { cargaison, brule: (jour.carburant?.brule ?? 0) + enc } });
  if (enc <= 0) return [];
  const vessel = garanti(get().vessel, cargaison, 'navire de campagne en vol');
  const cargo = removeCargo(vessel.cargo ?? [], cargaison, enc).lots;
  set(persistCarriersCargo(get(), [{ carrierId: vessel.uid, cargo }]));
  peserLaCoque(get);
  return faitsDeCargaison(get(), vessel.uid, [{ cargoId: cargaison, enc: -enc }], cargoTotalEnc(cargo, cargaison), { libelle: dataLabel(propulsion.label) });
}

/** Ce qu'un Round de combat brûle dans la cale quand `coque`, le navire de campagne en vol, esquive ou tient un vent de
 *  tempête : une fois par Round (`BattleState.carburantBrule`), de la propulsion qui marche. EER 014 l.43 */
export function brulerAuCombat(get: Get, set: Set, coque: Combatant): Applique {
  const { battle, travelPlan, vessel, catalogue } = get();
  if (!battle || battle.carburantBrule || !travelPlan?.air || !vessel || !estLeNavireDeCampagne(coque, vessel)) return [];
  const propulsion = propulsionEnJeu(get, coque);
  const cargaison = propulsion.carburant?.cargo?.cargo.id;
  if (!cargaison || propulsion.avarie.bloque) return [];
  set({ battle: { ...battle, carburantBrule: true } });
  return brulerDansLaCale(get, set, propulsion, Math.min(navigationAerienne(catalogue).carburantAuCombat.encParRound, cargoTotalEnc(vessel.cargo ?? [], cargaison)));
}

/** `coque` vole-t-elle dans un vent Très fort de côté ou de face, celui du trajet ? EER 014 l.23, l.43 */
export const tientLeVentDeTempete = ({ travelPlan, catalogue }: Pick<ReturnType<Get>, 'travelPlan' | 'catalogue'>, coque: Combatant): boolean =>
  !!coque.altitude && !!travelPlan?.air && !!effetDuVentEnVol(travelPlan.air.windForce, travelPlan.air.windDir, catalogue).tempete;

/** Compte le tir de l'arme `arme` quand elle boit la vapeur de la propulsion du navire de campagne en vol ; l'usage répété
 *  entame le réservoir (`vapeurPerdue`). DPG 29 l.52 */
export function tirerALaVapeur(get: Get, set: Set, arme: Weapon): Applique {
  const { battle, travelPlan, vessel, catalogue } = get();
  const coque = battle?.combatants.find((c) => estLeNavireDeCampagne(c, vessel) && c.postes?.some((p) => p.item.uid === arme.uid));
  if (!coque?.altitude || !travelPlan?.air) return [];
  const { carburant } = propulsionEnJeu(get, coque);
  if (!carburant?.vapeurDUnePiece || carburant.vapeurDUnePiece.engin.id !== arme.trappingId) return [];
  const { minutesDeMarche } = travelPlan.air;
  const tirsDeVapeur = (travelPlan.air.tirsDeVapeur ?? 0) + 1;
  const perdues = vapeurPerdue(carburant, minutesDeMarche, tirsDeVapeur, catalogue);
  patchVol(get, set, { tirsDeVapeur, minutesDeMarche: minutesDeMarche + perdues });
  return perdues ? [entreeDeFait(coque, faitDeJauge(coque, 'autonomie', -perdues, autonomieDeLaCale(carburant, minutesDeMarche + perdues, undefined)), { libelle: dataLabel(arme.label) })] : [];
}

// ── Décoller, se poser ───────────────────────────────────────────────────────────────────────────

function decoller(get: Get, set: Set): SuiteDeVol {
  const { catalogue } = get();
  const step = etapeDePilotage(get, {
    kind: 'volDecollage', label: t('air.decollage'), icon: 'nautique/vent', difficulty: navigationAerienne(catalogue).decollageEtAtterrissage.difficulty,
    stake: enjeu('vol-decollage', catalogue),
  });
  return step ? suspendre(step) : apresLeDecollage(get, set);
}

/** DPG 29 l.21 */
export function apresLeDecollage(get: Get, set: Set, step?: CascadeStep): SuiteDeVol {
  const issue = issueDuPilote(get, step);
  if (issue.reussi) {
    prendreSonAltitude(get, set);
    return ouvrirLaTranche(get, set);
  }
  const { heures, degatsDeCoque } = issueDuVolRate(issue, get().catalogue);
  patchJour(get, set, { retard: heures * 60 });
  return degatsDeCoque ? suspendre(etapeDeCoque(get, degatsDeCoque)) : ouvrirLaTranche(get, set);
}

/** Les Dégâts de coque d'un Échec stupéfiant. DPG 29 l.21 */
const etapeDeCoque = (get: Get, { n, sides }: { n: number; sides: number }): BuiltCascadeStep =>
  garanti(dieStep({
    id: idDEtape(get, 'volDegats'), kind: 'volDegats', label: t('air.coqueAbimee'), icon: 'interface/attention', worldOwner: true,
    spec: { n, sides },
  }), 'volDegats', 'dé des Dégâts de coque');

export function sePoser(get: Get, set: Set, motif: MotifDAtterrissage): SuiteDeVol {
  const { catalogue } = get();
  const step = etapeDePilotage(get, {
    kind: 'volAtterrissage', label: t(plafondDuVol(get()) === 0 ? 'air.atterrissageForce' : 'air.atterrissage'), icon: 'nautique/vent', difficulty: navigationAerienne(catalogue).decollageEtAtterrissage.difficulty,
    stake: enjeu(motif === 'dansLaTempete' ? 'vol-atterrissage-dans-la-tempete' : 'vol-atterrissage', catalogue), meta: { motifDAtterrissage: motif },
  });
  return step ? suspendre(step) : apresLAtterrissage(get, set, motif);
}

/** DPG 29 l.21 ; EER 014 l.29 */
export function apresLAtterrissage(get: Get, set: Set, motif: MotifDAtterrissage, step?: CascadeStep): SuiteDeVol {
  const issue = issueDuPilote(get, step);
  const { heure, fin, aube } = leJour(get);
  if (!issue.reussi && motif === 'dansLaTempete') {
    if (heure >= fin) patchJour(get, set, { fin: prochaineRevueDuVent(heure, get().catalogue) });
    return tenirLAir(get, set);
  }
  patchVol(get, set, { altitude: 0, tempete: undefined });
  patchJour(get, set, { allure: undefined });
  if (issue.reussi) return ouvrirLaTranche(get, set);
  const { heures, degatsDeCoque } = issueDuVolRate(issue, get().catalogue);
  const minutes = motif === 'arrivee' ? heures * 60 : Math.min(heures * 60, aube - heure);
  if (minutes > 0) cloreLaTranche(get, set, { minutes, km: 0 });
  return degatsDeCoque ? suspendre(etapeDeCoque(get, degatsDeCoque)) : ouvrirLaTranche(get, set);
}

// ── Voler ────────────────────────────────────────────────────────────────────────────────────────

/** La propulsion par défaut des `pretes` : la première qui couvre la tranche, sinon celle qui dure le plus. EER 014 l.41-43 */
const parDefaut = (pretes: readonly PropulsionPrete[], minutes: number): PropulsionPrete =>
  pretes.find((p) => p.minutes >= minutes) ?? pretes.reduce((a, b) => (b.minutes > a.minutes ? b : a));

export function choisirLaPropulsion(get: Get, set: Set): SuiteDeVol {
  const { pretes, applique } = pretesOuRedescendre(get, set);
  if (!pretes.length) return sePoser(get, set, 'enRoute');
  const defaut = parDefaut(pretes, finDeLaTranche(get) - leJour(get).heure);
  if (leJour(get).choisir && pretes.length > 1) return direPuis(applique, suspendre(garanti(choiceStep({
    id: idDEtape(get, 'volPropulsion'), kind: 'volPropulsion', icon: 'voyage/navire-a-voile', actorId: decideur(get), label: t('air.propulsion'),
    options: pretes.map((p) => ({
      key: p.propulsion.id, label: dataLabel(p.propulsion.label),
      detail: Number.isFinite(p.minutes) ? t('air.propulsionACarburant', { m: p.m, heures: Math.floor(p.minutes / 60) }) : t('air.propulsionSansCarburant', { m: p.m }),
    })),
    defaultChoice: defaut.propulsion.id,
  }), 'volPropulsion', 'choix de propulsion')));
  const enMarche = pretes.find((p) => p.propulsion.id === leVol(get).propulsion);
  return direPuis(applique, louvoyer(get, set, leJour(get).choisir ? defaut.propulsion.id : (enMarche ?? defaut).propulsion.id));
}

/** EER 014 l.28 */
export function louvoyer(get: Get, set: Set, propulsion: Id<'propulsion'>): SuiteDeVol {
  patchVol(get, set, { propulsion });
  patchJour(get, set, { choisir: false });
  const { catalogue } = get();
  const { louvoyage, pourcentage = 0 } = effetDuVent(get);
  const step = louvoyage ? etapeDePilotage(get, {
    kind: 'volVirementDeBord', label: t('air.louvoyage'), icon: 'nautique/louvoyage', difficulty: navigationAerienne(catalogue).louvoyage.difficulty,
    stake: enjeu('vol-louvoyage', catalogue, { pourcentageDuVent: pourcentage }),
  }) : undefined;
  if (step) return suspendre(step);
  patchJour(get, set, { allure: { pourcentage: louvoyage ? 0 : pourcentage } });
  return voler(get, set);
}

/** Joue la tranche à l'allure tranchée, jusqu'à sa fin, à l'arrivée ou à la soute vide. EER 014 l.11-45 */
export function voler(get: Get, set: Set): SuiteDeVol {
  const { tempete, propulsion: enMarche } = leVol(get);
  const { heure, allure } = leJour(get);
  const plan = get().travelPlan!;
  const tenir = !!allure && 'tenir' in allure;
  const facteur = tenir ? navigationAerienne(get().catalogue).tempete.facteurDeCarburant : 1;
  const { pretes, applique } = pretesOuRedescendre(get, set, facteur);
  if (!pretes.length) return sePoser(get, set, 'enRoute');
  const reste = finDeLaTranche(get) - heure;
  const propulsion = pretes.find((p) => p.propulsion.id === enMarche) ?? parDefaut(pretes, reste);
  const minutes = Math.min(reste, propulsion.minutes);
  const duVent = allure && 'pourcentage' in allure ? allure.pourcentage : 0;
  const pourcentage = propulsion.propulsion.sansVentContraire ? Math.max(0, duVent) : duVent;
  const parcourus = tenir ? 0 : kmDeLaTranche(propulsion.m, minutes / 60, pourcentage);
  if (tempete === 'fuir') {
    const aLEcart = effetDuVent(get).tempete === 'ecart';
    return direPuis([...applique, ...cloreLaTranche(get, set, { minutes, km: -(aLEcart ? parcourus : Math.min(plan.kmDone, parcourus)), propulsion, facteur, aLEcart })], ouvrirLaTranche(get, set));
  }
  const aFaire = plan.km - plan.kmDone;
  if (parcourus < aFaire) return direPuis([...applique, ...cloreLaTranche(get, set, { minutes, km: parcourus, propulsion, facteur })], ouvrirLaTranche(get, set));
  const jusquAuBut = Math.ceil((aFaire / kmDeLaTranche(propulsion.m, 1, pourcentage)) * 60);
  return direPuis([...applique, ...cloreLaTranche(get, set, { minutes: Math.min(minutes, jusquAuBut), km: aFaire, propulsion, facteur })], sePoser(get, set, 'arrivee'));
}

// ── Tempête ──────────────────────────────────────────────────────────────────────────────────────

/** EER 014 l.29 */
const choixDeTempete = (get: Get): BuiltCascadeStep => garanti(choiceStep({
  id: idDEtape(get, 'volTempete'), kind: 'volTempete', icon: 'interface/attention', actorId: decideur(get), label: t('air.tempete'),
  options: [
    { key: 'sePoser', label: t('air.sePoser'), detail: t('air.detailSePoser') },
    { key: 'tenir', label: t('air.tenir'), detail: t('air.detailTenir') },
    { key: 'fuir', label: t('air.fuir'), detail: t('air.detailFuir') },
  ],
  defaultChoice: 'sePoser',
}), 'volTempete', 'choix de tempête');

/** Le côté de l'appareil que frappe le vent. EER 014 l.29, l.49-58 */
const COTE_DU_VENT = { contraire: 'avant', cote: 'cote', arriere: 'arriere' } as const satisfies Record<RiverWindDirId, FileDeCritiques['cote']>;

export function tenirLAir(get: Get, set: Set): SuiteDeVol {
  const { catalogue } = get();
  const step = etapeDePilotage(get, {
    kind: 'volTenirLAir', label: t('air.tenirLAir'), icon: 'nautique/vent', difficulty: navigationAerienne(catalogue).tenirLAir.difficulty,
    stake: enjeu('vol-tenir-l-air', catalogue),
  });
  return step ? suspendre(step) : apresAvoirTenu(get, set);
}

export function apresAvoirTenu(get: Get, set: Set, step?: CascadeStep): SuiteDeVol {
  patchVol(get, set, { tempete: 'tenir' });
  patchJour(get, set, { allure: { tenir: true } });
  if (issueDuPilote(get, step).reussi) return voler(get, set);
  const applique = ouvrirLesCritiques(get, set, { file: ['aTirer'], cote: COTE_DU_VENT[leVol(get).windDir] });
  return { applique, insert: [], suite: [{ verbe: 'poursuivreLeVol' }] };
}

export const estArrive = (plan: TravelPlan): boolean => plan.km - plan.kmDone < 1e-9;

// ── Appliers ─────────────────────────────────────────────────────────────────────────────────────

/** Les genres d'étape que ce module déclare (table `appliers`). */
export const GENRES_D_ETAPE = [
  'volVentForce', 'volVentDirection', 'volGuet', 'volRevueDuVent', 'volSensDuVent', 'volTempeteAvant', 'volDecollage', 'volAtterrissage', 'volDegats', 'volAltitude', 'volPropulsion', 'volVirementDeBord',
  'volTempete', 'volTenirLAir', 'altitudePerdue', 'volEnBataille',
] as const;
