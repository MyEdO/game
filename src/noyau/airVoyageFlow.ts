/** Le voyage en aéronef : le navire de campagne, sur une route de la voie de procédure `air`. EER 014 l.7-45 ; DPG 21 l.31-33 ; DPG 29 l.21-66 */
import type { RiverWindDirId } from '../data/schemas/defs/voyage/river-navigation';
import type { Id, RefDesignee } from '../data/schemas/grammaire/ref';
import type { StakeRef } from '../data';
import type { IconId } from '../data/schemas/icons';
import { dataLabel } from '../data/schemas/dataLabel';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { refLabel } from '../data/schemas/catalogue/libelles';
import { stakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import {
  autonomieDeLaCale, consommationDAltitude, deuxSensPossibles, effetDuVentEnVol, encBrule, estUnAeronef, forceApresLaBascule, issueDuVolRate, kmDeLaTranche, lignesDeDRDuPilote,
  minutesDeVol, navigationAerienne, prochaineRevueDuVent, tempeteEnVue, vapeurPerdue, type Consommation, type EffetDuVentEnVol,
} from '../engine/airNavigation';
import { catalogueDu } from '../engine/catalogueDu';
import { substitutionJetee, type SubstitutionJetee } from '../engine/combat';
import { cannotDefend, isOutOfAction } from '../engine/conditions';
import { cargoTotalEnc, removeCargo } from '../engine/cargo';
import { dawnMinute, duskMinute, isTravelDaylight, minutesUntilNext, MINUTES_PER_DAY } from '../engine/clock';
import { defenseDuVehicule, isVehicle, premiereVoie, procedureDeLaVoie, voieEnVigueur } from '../engine/coque';
import { entreeDeFait, faitDeJauge, type Applique } from '../engine/faits';
import { entreeDeDonnee, entreeDeRefus, type RaisonDuRefus } from '../engine/journal';
import { navigationFluviale } from '../engine/riverNavigation';
import { cargoOverload, type CargoOverload } from '../engine/seaVoyage';
import { campOf } from '../engine/relations';
import { propulsionsDuNavire, tableDeLaCoque, type PropulsionDuNavire } from '../engine/shipBuild';
import { avarieDeLaPropulsion, mApresAvarie, plafondEnVigueur } from '../engine/shipCritical';
import { membreAuTest, possesses, refusPersonneNePeutTenter } from '../engine/skills';
import { deDeLaTableTiree, findTableEntry } from '../engine/tables';
import { ECHEC_SANS_JET } from '../engine/tests';
import type { TravelMode } from '../engine/travel';
import type { Combatant, Difficulty, Weapon } from '../engine/types';
import { t } from '../i18n';
import type { PlayerText } from '../i18n/playerText';
import { garanti } from '../lib/garanti';
import type { IdDeLieu } from '../lib/idDeLieu';
import { memoParIdentite } from '../lib/memoParIdentite';
import { bus, EVT } from './bus';
import { faitsDeCargaison, persistCarriersCargo, surchargeDuNavireDeCampagne } from './carriers';
import { estLeNavireDeCampagne } from './monde/coqueDeCampagne';
import { accueilDuMonde, jouerLaJournee, pushStep, type CascadeApplier, type TableStepDef } from './cascade';
import { ouvrirLesCritiques, TABLES as CRITIQUES, type FileDeCritiques } from './critiqueDeNavire';
import { ecraser } from './ecrasement';
import { touchActors } from './combatOrParty';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import type { BattleState, Jeu } from './etat';
import { prendreToutLeMouvement } from './mount';
import type { Echelle } from '../geometry/grid';
import type { Get, Set } from './flowTypes';
import { equipageApte, inBattleId } from './monde/combatants';
import { poserLAltitude, shipOfCrew } from './monde/shipPostes';
import { checkPartyWiped } from './partyWipe';
import type { CascadeStep, PendingCascade } from './pendings/cascade';
import type { CascadeStepMeta } from './pendings/etape';
import type { Suite } from './pendings/cloture';
import { ouvrirLeRepos, placesOfKind, routeLieu } from './restFlow';
import { accosterLeTrajet, lignesDuJour, trajetDuPlan } from './riverVoyageFlow';
import { etapeDuChoixDeReparation } from './reparationEnRoute';
import { choiceStep, dieStep, idDansLaSequence, monoStep, ouvrirLEtape, tableStep, testeurPrevu } from './rollSeam';
import { damageVesselHull, peserLaCoque, voyageShip } from './voyageEnMer/coque';
import { openSeaHalt } from './voyageEnMer/poursuite';
import { propulsionEnJeu } from './shipCrew';
import { nombreDInscrits } from './registresDuBord';
import { cloreLeTrajetPerdu } from './shipwreck';
import type { BuiltCascadeStep } from './stepBrand';
import type { FragmentDeTables, GenreDEtape, PartDeTable } from './tablesPosees';
import { quitterLeTrajet } from './finDuTrajet';
import { maladiesAuDepart } from './voyageursDuTrajet';
import { avancerLeTrajet, type TravelPlan, type TravelRecapDay } from './travelFlow';
import { DEFAULT_VOYAGE_ORDERS, type VoyageCadence } from './voyageCadence';
import { kmDeLaRoute } from './mesureDesRoutes';
import { type MapRoute } from './worldMap';
import { contenanceDuNavire } from '../engine/navalTraits';
import { entrepris } from './gardesDuTest';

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
interface JourDeVol {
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
type MotifDAtterrissage = 'arrivee' | 'enRoute' | 'dansLaTempete';

/** Ce qu'une suite de vol dit, l'étape qui la suspend, et ce qui reprend le vol quand les Critiques qu'elle a ouverts sont joués. */
interface SuiteDeVol { applique: Applique; insert: BuiltCascadeStep[]; suite?: Suite }

const suspendre = (step: BuiltCascadeStep): SuiteDeVol => ({ applique: [], insert: [step] });
const direPuis = (applique: Applique, suite: SuiteDeVol): SuiteDeVol => ({ ...suite, applique: [...applique, ...suite.applique] });

// ── L'appareil et ses pilotes ────────────────────────────────────────────────────────────────────

type EtatDuVol = Jeu & Partial<CatalogueDeLaPartie>;
/** Une propulsion qui marche, à son Mouvement après avarie, et ses minutes de marche restantes. */
type PropulsionPrete = PropulsionDuNavire & { minutes: number };

/** La coque du navire de campagne, à ses Critiques. */
const coqueDuVol = (s: EtatDuVol): Combatant =>
  garanti(voyageShip(() => s, premiereVoie(s.vessel?.vehicleId, catalogueDu(s))), s.vessel?.vehicleId, 'coque de l’aéronef').hull;

/** L'altitude maximum du navire de campagne, en pieds. EER 014 l.45, l.103 */
const plafondDuVol = (s: EtatDuVol): number => plafondEnVigueur(coqueDuVol(s), catalogueDu(s));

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
const competenceDePilotage = ({ vehicleId, upgrades }: { vehicleId?: string; upgrades?: Combatant['upgrades'] }, cat: Catalogue): RefDesignee =>
  garanti(propulsionsDuNavire(vehicleId, upgrades, premiereVoie(vehicleId, cat), cat)[0], vehicleId, 'propulsion de l’aéronef').competence;

/** Celle du navire de campagne. */
const competenceDuPilote = (s: EtatDuVol): RefDesignee => competenceDePilotage(s.vessel ?? {}, catalogueDu(s));

/** Les héros aptes qui savent piloter le navire de campagne. EER 014 l.7 */
const pilotesCapables = (s: EtatDuVol): Combatant[] =>
  equipageApte(s.party).filter((h) => possesses(h, competenceDuPilote(s), catalogueDu(s)));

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
  const aBord = equipageApte(s.party).length + inscrits;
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

const leVol = (get: Get): AirVoyageState => garanti(get().travelPlan?.air, get().travelPlan?.routeId, 'vol en cours');
const leJour = (get: Get): JourDeVol => garanti(leVol(get).jour, get().travelPlan?.routeId, 'jour de vol en cours');

function patchVol(get: Get, set: Set, patch: Partial<AirVoyageState>): void {
  set({ travelPlan: { ...get().travelPlan!, air: { ...leVol(get), ...patch } } });
}
const patchJour = (get: Get, set: Set, patch: Partial<JourDeVol>): void => patchVol(get, set, { jour: { ...leJour(get), ...patch } });

const effetDuVent = (get: Get): EffetDuVentEnVol => effetDuVentEnVol(leVol(get).windForce, leVol(get).windDir, get().catalogue);

/** La fin de la tranche ouverte : la revue du vent qui suit, ou la fin du jour. EER 014 l.13 */
const finDeLaTranche = (get: Get): number => Math.min(prochaineRevueDuVent(leJour(get).heure, get().catalogue), leJour(get).fin);

// ── Étapes ───────────────────────────────────────────────────────────────────────────────────────

interface EtapeDeVol { kind: GenreDEtape; label: PlayerText; icon: IconId; difficulty: Difficulty; stake: StakeRef; meta?: CascadeStepMeta }

const idDEtape = (get: Get, kind: string): string => idDansLaSequence(get, `${kind}-${leVol(get).jour?.heure ?? get().gameTime}`);

/** Un Test du pilote du navire de campagne ; `undefined` si personne ne peut tenter. EER 014 l.7 */
function etapeDePilotage(get: Get, spec: EtapeDeVol): BuiltCascadeStep | undefined {
  const s = get();
  return testDuPilote({ ...spec, id: idDEtape(get, spec.kind) }, {
    hull: coqueDuVol(s), membres: equipageApte(s.party), competence: competenceDuPilote(s), surcharge: surchargeDuNavireDeCampagne(s, s.catalogue),
  }, s.catalogue);
}

/** Le Test d'un pilote parmi `membres`, à ses lignes de DR (`lignesDeDRDuPilote`), en voyage comme en bataille ;
 *  `undefined` si personne ne peut tenter. EER 014 l.7, l.99 */
const testDuPilote = (
  spec: EtapeDeVol & { id: string }, { hull, membres, competence, surcharge }: { hull: Combatant; membres: readonly Combatant[]; competence: RefDesignee; surcharge: CargoOverload }, cat: Catalogue,
): BuiltCascadeStep | undefined => monoStep({
  ...spec, groupe: { membres }, test: { skill: competence },
  ligne: { surLeDR: (pilote) => lignesDeDRDuPilote(pilote, hull, competence.id, surcharge, cat) },
}, cat);

/** L'issue d'un Test du pilote, à ses DR (`pilotage.drAuMoins`) ; personne à la barre, un échec sans jet.
 *  `roll`, le dé raté, `null` sans lui. */
function issueDuPilote(get: Get, step?: CascadeStep): { reussi: boolean; sl: number; roll: number | null } {
  const { success, sl, roll = null } = step?.result ?? { ...ECHEC_SANS_JET, roll: null };
  return { reussi: success && sl >= navigationAerienne(get().catalogue).pilotage.drAuMoins, sl, roll: success ? null : roll };
}

/** Qui tranche les choix du vol : le pilote attendu, à défaut le premier du groupe. EER 014 l.7 */
const decideur = (get: Get): string => {
  const { party, catalogue } = get();
  return testeurPrevu({ membres: equipageApte(party) }, { skill: competenceDuPilote(get()) }, catalogue)?.id ?? party[0].id;
};

const enjeu = (id: string, cat: Catalogue, values?: Record<string, string | number>): StakeRef => stakeRef('voyage', id, values && { values }, cat);

// ── Vent ─────────────────────────────────────────────────────────────────────────────────────────

const VENTS = { volVentForce: 'windForces', volVentDirection: 'windDirections' } as const;
const libelleDuVent = { volVentForce: 'air.ventForce', volVentDirection: 'air.ventDirection' } as const;

type RangeeDuVent = { id: string; min: number; max: number; label: string };
const tableDuVent = (label: string, die: TableStepDef['die'], entrees: readonly RangeeDuVent[]): TableStepDef => ({
  label, die, rows: entrees.map(({ id, min, max, label: nom }) => ({ id, min, max, label: nom })),
  lines: (de) => [findTableEntry<RangeeDuVent>([...entrees], de).label],
});

/** Les rangées d'une revue du vent, puis celles du sens où il change : `change` et `forcit` disent ce qu'en fait le vol. EER 014 l.13 */
function rangeesDeRevue(cat: Catalogue) {
  const { windForces, windTickThreshold: seuil } = navigationFluviale(cat);
  const die = deDeLaTableTiree(windForces);
  return {
    die,
    revue: [
      { id: 'change', change: true, min: seuil, max: seuil, label: t('air.vent.change') }, { id: 'tient', change: false, min: seuil + 1, max: die.sides, label: t('air.vent.tient') },
    ],
    sens: [
      { id: 'forcit', forcit: true, min: 1, max: die.sides / 2, label: t('air.vent.forcit') }, { id: 'faiblit', forcit: false, min: die.sides / 2 + 1, max: die.sides, label: t('air.vent.faiblit') },
    ],
  };
}

/** Les tables du vent, keyées par leur genre d'étape : sa force et sa direction au départ, puis ce qu'une revue y change et
 *  dans quel sens ; aucune sur un catalogue sans vents. EER 014 l.13 ; MSRC 28 l.5-17 */
const tablesDuVent = memoParIdentite((cat: Catalogue) => {
  const fleuve = cat['river-navigation.json'];
  if (!fleuve) return new Map<string, TableStepDef>();
  const { die, revue, sens } = rangeesDeRevue(cat);
  return new Map<string, TableStepDef>([
    ...(Object.keys(VENTS) as (keyof typeof VENTS)[]).map((genre): [string, TableStepDef] => {
      const table = fleuve[VENTS[genre]];
      return [genre, tableDuVent(t(libelleDuVent[genre]), deDeLaTableTiree(table), table.entries)];
    }),
    ['volRevueDuVent', tableDuVent(t('air.revueDuVent'), die, revue)],
    ['volSensDuVent', tableDuVent(t('air.revueDuVent'), die, sens)],
  ]);
});

const etapeDuVent = (get: Get, genre: keyof typeof VENTS): BuiltCascadeStep =>
  garanti(tableStep({
    id: idDEtape(get, genre), kind: genre, label: t(libelleDuVent[genre]), icon: 'nautique/vent', worldOwner: true, table: { tableId: genre },
    stake: enjeu(genre === 'volVentForce' ? 'vol-vent-force' : 'vol-vent-direction', get().catalogue),
  }), genre, 'étape du vent');

/** La plus ancienne revue du vent due à l'ouverture de la tranche ; `undefined` : aucune. EER 014 l.13 */
function revueDue(get: Get): number | undefined {
  const revue = prochaineRevueDuVent(garanti(leVol(get).revue, get().travelPlan?.routeId, 'vent du départ'), get().catalogue);
  return revue <= leJour(get).heure ? revue : undefined;
}

const etapeDeRevue = (get: Get, genre: 'volRevueDuVent' | 'volSensDuVent'): BuiltCascadeStep =>
  garanti(tableStep({
    id: `${genre}-${revueDue(get)}`, kind: genre, label: t('air.revueDuVent'), icon: 'nautique/vent', worldOwner: true, table: { tableId: genre },
    stake: enjeu('vol-revue-du-vent', get().catalogue),
  }), genre, 'étape de la revue du vent');

/** Clôt la revue due, sur un vent qui tient (`forcit` absent) ou qui change d'un cran, puis mène à la suivante ou à ce que
 *  l'appareil fait de la tranche ; le guetteur qui a vu venir une tempête laisse se poser avant elle. EER 014 l.13, l.29 */
function apresLaRevue(get: Get, set: Set, forcit?: boolean): SuiteDeVol {
  const { catalogue } = get();
  const change = forcit !== undefined;
  patchVol(get, set, { revue: revueDue(get), ...(change ? { windForce: forceApresLaBascule(leVol(get).windForce, forcit, catalogue) } : {}) });
  patchJour(get, set, { allure: undefined, choisir: leJour(get).choisir || change });
  const vent = change ? direLeVent(get) : [];
  if (revueDue(get) !== undefined) return direPuis(vent, suspendre(etapeDeRevue(get, 'volRevueDuVent')));
  const { guet } = leJour(get);
  patchJour(get, set, { guet: undefined });
  return direPuis(vent, guet && effetDuVent(get).tempete ? suspendre(choixDuGuetteur(get)) : tenirLaTranche(get, set));
}

/** EER 014 l.29 */
const choixDuGuetteur = (get: Get): BuiltCascadeStep => garanti(choiceStep({
  id: idDEtape(get, 'volTempeteAvant'), kind: 'volTempeteAvant', icon: 'interface/attention', actorId: decideur(get), label: t('air.tempeteAnnoncee'),
  options: [
    { key: 'sePoser', label: t('air.sePoserAvant'), detail: t('air.detailSePoserAvant') },
    { key: 'continuer', label: t('air.continuer'), detail: t('air.detailContinuer') },
  ],
  defaultChoice: 'sePoser',
}), 'volTempeteAvant', 'choix du guetteur');

const direLeVent = (get: Get): Applique =>
  [entreeDeDonnee({ category: 'airNavigation', id: 'air-navigation' }, { nature: 'ventDuFleuve', force: leVol(get).windForce, direction: leVol(get).windDir })];

// ── Le jour, tranche à tranche ───────────────────────────────────────────────────────────────────

/** Résout UN jour de vol puis suspend sur la halte, ou arrive. Reprise au matin par `continueTravelAfterNight`. */
export function runAirDays(get: Get, set: Set): void {
  const plan = get().travelPlan;
  if (!plan?.air || plan.interrupted || get().pendingRest || get().pendingCascade) return;
  if (estEcrase(get())) return arreterLeVol(get, set);
  if (!trajetDuPlan(get)) { quitterLeTrajet(get, set, 'groupe'); return; }
  const { applique, insert } = ouvrirLeJour(get, set);
  if (applique.length) get().ecrireAuJournal([...applique]);
  if (insert.length) return void jouerLaJournee(get, set, insert, { title: t('air.titreDeLaJournee'), purpose: 'travelDay' }, true);
  if (!checkPartyWiped(get, set)) continueAirDayAfterCascade(get, set);
}

/** Ouvre le jour de vol, là où le précédent s'est achevé : il vole jusqu'à la prochaine aube quand deux pilotes se
 *  relaient, sinon les heures d'un seul, de jour. */
function ouvrirLeJour(get: Get, set: Set): SuiteDeVol {
  const { gameTime, catalogue, travelPlan } = get();
  const debut = Math.max(gameTime, leVol(get).jusqua ?? gameTime);
  const aube = debut + (minutesUntilNext(debut, dawnMinute(catalogue)) || MINUTES_PER_DAY);
  const quart = isTravelDaylight(debut, catalogue)
    ? Math.min(minutesUntilNext(debut, duskMinute(catalogue)), navigationAerienne(catalogue).heuresParPilote.heures * 60) : 0;
  const jour: JourDeVol = {
    debut, heure: debut, fin: volDeNuit(get()) ? aube : debut + quart, aube,
    kmFrom: travelPlan!.kmDone, tranches: [], retard: 0, choisir: true,
  };
  patchVol(get, set, { jour });
  const cloue: Applique = leVol(get).altitude === 0 && plafondDuVol(get()) === 0 ? [entreeDeRefus({ motif: 'plafondNul' })] : [];
  return direPuis(cloue, leVol(get).revue === undefined ? suspendre(etapeDuVent(get, 'volVentForce')) : ouvrirLaTranche(get, set));
}

/** Ouvre la tranche à l'heure du jour : la revue du vent quand elle est due, le guet d'abord si elle peut lever une
 *  tempête sur l'appareil en vol, puis ce que l'appareil fait de la tranche. EER 014 l.13, l.29 */
function ouvrirLaTranche(get: Get, set: Set): SuiteDeVol {
  const { heure, fin, aube } = leJour(get);
  const { altitude, windForce, windDir } = leVol(get);
  const { party, catalogue, travelPlan } = get();
  if (heure >= aube || (altitude === 0 && (heure >= fin || estArrive(travelPlan!)))) return { applique: [], insert: [] };
  if (revueDue(get) === undefined) return tenirLaTranche(get, set);
  const guet = altitude > 0 && tempeteEnVue(windForce, windDir, catalogue) ? monoStep({
    id: idDEtape(get, 'volGuet'), kind: 'volGuet', label: t('air.guet'), icon: 'interface/attention', difficulty: navigationAerienne(catalogue).guet.difficulty,
    groupe: { membres: equipageApte(party) }, test: { skill: { id: 'perception' } }, contexte: 'objetsEloignes', stake: enjeu('vol-guet', catalogue),
  }, catalogue) : undefined;
  return suspendre(guet ?? etapeDeRevue(get, 'volRevueDuVent'));
}

/** Ce que l'appareil fait de la tranche sous le vent qui souffle. EER 014 l.28-29, l.103 ; DPG 29 l.21 */
function tenirLaTranche(get: Get, set: Set): SuiteDeVol {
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
function prendreSonAltitude(get: Get, set: Set): void {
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
  const minutes = equipageApte(party).length ? Math.min(reste, heuresParJour * 60 - dejaTire, jusquAuBut) : 0;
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
function apresLeDecollage(get: Get, set: Set, step?: CascadeStep): SuiteDeVol {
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

function sePoser(get: Get, set: Set, motif: MotifDAtterrissage): SuiteDeVol {
  const { catalogue } = get();
  const step = etapeDePilotage(get, {
    kind: 'volAtterrissage', label: t(plafondDuVol(get()) === 0 ? 'air.atterrissageForce' : 'air.atterrissage'), icon: 'nautique/vent', difficulty: navigationAerienne(catalogue).decollageEtAtterrissage.difficulty,
    stake: enjeu(motif === 'dansLaTempete' ? 'vol-atterrissage-dans-la-tempete' : 'vol-atterrissage', catalogue), meta: { motifDAtterrissage: motif },
  });
  return step ? suspendre(step) : apresLAtterrissage(get, set, motif);
}

/** DPG 29 l.21 ; EER 014 l.29 */
function apresLAtterrissage(get: Get, set: Set, motif: MotifDAtterrissage, step?: CascadeStep): SuiteDeVol {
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

function choisirLaPropulsion(get: Get, set: Set): SuiteDeVol {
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
function louvoyer(get: Get, set: Set, propulsion: Id<'propulsion'>): SuiteDeVol {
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
function voler(get: Get, set: Set): SuiteDeVol {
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

function tenirLAir(get: Get, set: Set): SuiteDeVol {
  const { catalogue } = get();
  const step = etapeDePilotage(get, {
    kind: 'volTenirLAir', label: t('air.tenirLAir'), icon: 'nautique/vent', difficulty: navigationAerienne(catalogue).tenirLAir.difficulty,
    stake: enjeu('vol-tenir-l-air', catalogue),
  });
  return step ? suspendre(step) : apresAvoirTenu(get, set);
}

function apresAvoirTenu(get: Get, set: Set, step?: CascadeStep): SuiteDeVol {
  patchVol(get, set, { tempete: 'tenir' });
  patchJour(get, set, { allure: { tenir: true } });
  if (issueDuPilote(get, step).reussi) return voler(get, set);
  const applique = ouvrirLesCritiques(get, set, { file: ['aTirer'], cote: COTE_DU_VENT[leVol(get).windDir] });
  return { applique, insert: [], suite: [{ verbe: 'poursuivreLeVol' }] };
}

/** Reprend le vol à la tranche que les Critiques ont suspendue ; rien quand l'appareil s'est écrasé. EER 014 l.29, l.109 */
function poursuivreLeVol(get: Get, set: Set): void {
  if (!get().travelPlan?.air?.jour || estEcrase(get())) return;
  const { applique, insert } = tenirLaTranche(get, set);
  if (applique.length) get().ecrireAuJournal([...applique]);
  for (const etape of insert) pushStep(set, etape, accueilDuMonde);
}

/** Le vent emporte l'appareil, à la part d'un vent arrière de sa force. EER 014 l.29 */
function fuir(get: Get, set: Set): SuiteDeVol {
  patchVol(get, set, { tempete: 'fuir' });
  patchJour(get, set, { allure: { pourcentage: effetDuVentEnVol(leVol(get).windForce, 'arriere', get().catalogue).pourcentage ?? 0 } });
  return voler(get, set);
}

// ── Altitude perdue, en voyage comme en bataille ────────────────────────────────────────────────

type CoqueEnVol = Pick<Combatant, 'id' | 'creatureId' | 'critEntriesSuffered'>;

/** L'altitude de vol de `coque` en pieds, là où elle vit : la bataille, sinon le vol du trajet ; 0 sous la surface. */
const altitudeDe = (get: Get, { id }: CoqueEnVol): number =>
  Math.max(0, (get().battle ? inBattleId(get().battle, id)?.altitude : get().travelPlan?.air?.altitude) ?? 0);

/** L'étape du dé de l'altitude que `coque` perd ; `undefined` au sol, et quand ses Critiques ne lui laissent aucun plafond.
 *  EER 014 l.29, l.103 ; DPG 29 l.21 */
export function altitudePerdue(get: Get, coque: CoqueEnVol, commun: Pick<Parameters<typeof dieStep>[0], 'id' | 'actorId' | 'worldOwner' | 'stake' | 'meta'>): BuiltCascadeStep | undefined {
  const { catalogue } = get();
  if (!altitudeDe(get, coque) || !plafondEnVigueur(coque, catalogue)) return undefined;
  const { n, sides } = navigationAerienne(catalogue).tempete.altitudePerdue.dice;
  return dieStep({ ...commun, kind: 'altitudePerdue', label: t('air.altitudePerdue'), icon: 'nautique/vent', spec: { n, sides } });
}

/** Perdre `pieds` écrase-t-il l'appareil qui vole à `altitude` ? EER 014 l.109 */
const ecrase = (altitude: number, pieds: number, cat: Catalogue): boolean => pieds > 0 && altitude - pieds <= navigationAerienne(cat).ecrasement.altitudeAuPlus;

/** `coque` vole-t-elle assez haut pour que le pire dé d'altitude perdue (`altitudePerdue`) ne l'écrase pas ? EER 014 l.109 ; DPG 29 l.58 */
export function perteSansDanger(get: Get, coque: CoqueEnVol): boolean {
  const { catalogue } = get();
  const { n, sides } = navigationAerienne(catalogue).tempete.altitudePerdue.dice;
  return !ecrase(altitudeDe(get, coque), n * sides, catalogue);
}

/** `coque` en vol perd `pieds`, et descend au plus à son plafond en vigueur ; trop bas, elle s'écrase (`ecraser`) ; en voyage,
 *  seuls l'écrasement et l'atterrissage la posent. EER 014 l.29, l.103, l.109 ; DPG 29 l.21 */
export function perdreDeLAltitude(get: Get, set: Set, coque: Combatant, pieds: number): Applique {
  const { battle, catalogue } = get();
  const avant = altitudeDe(get, coque);
  if (!avant) return [];
  const brutale = ecrase(avant, pieds, catalogue);
  const apres = brutale ? 0 : Math.max(battle ? 0 : 1, Math.min(avant - pieds, plafondEnVigueur(coque, catalogue)));
  if (apres === avant) return [];
  if (battle) poserLAltitude(battle.combatants, coque, apres);
  else patchVol(get, set, { altitude: apres });
  const perte = entreeDeFait(coque, faitDeJauge(coque, 'altitude', apres - avant, apres));
  return brutale ? [perte, ...ecraser(get, set, coque)] : [perte];
}

/** `coque` tombe de toute l'altitude où elle vole, et s'écrase (`perdreDeLAltitude`). SWC 05 l.147 */
export const tomberDuCiel = (get: Get, set: Set, coque: Combatant): Applique => perdreDeLAltitude(get, set, coque, altitudeDe(get, coque));

// ── Décoller, se poser en bataille ───────────────────────────────────────────────────────────────

/** L'aéronef de la bataille que mène `active`, coque ou membre de son équipage, et les siens qui savent le piloter :
 *  l'équipage apte pour la coque, lui-même sinon ; `undefined` sans l'un ou les autres. EER 014 l.7 */
export function appareilAuxCommandes(battle: Pick<BattleState, 'combatants'>, active: Combatant, cat: Catalogue): { coque: Combatant; pilotes: Combatant[] } | undefined {
  const coque = [active, shipOfCrew(battle.combatants, active.id)].find((c) => c && estUnAeronef(c.creatureId, cat));
  if (!coque || campOf(coque) !== campOf(active)) return undefined;
  const membres = coque === active ? battle.combatants.filter((c) => coque.crewIds?.includes(c.id) && campOf(c) === campOf(coque)) : [active];
  const competence = competenceDePilotage({ ...coque, vehicleId: coque.creatureId }, cat);
  const pilotes = equipageApte(membres).filter((c) => possesses(c, competence, cat));
  return pilotes.length ? { coque, pilotes } : undefined;
}

/** `c` est-il un aéronef qu'un pilote apte mène de son propre tour (`appareilAuxCommandes`) : il n'en a pas à lui. En mer,
 *  où l'équipage n'a pas de tour (`isPassengerInBattle`), il garde le sien. DPG 29 l.52 ; LDB 14 l.180 */
export const estMeneeParSonPilote = (combatants: Combatant[], c: Combatant, merScale: boolean, cat: Catalogue): boolean =>
  !merScale && appareilAuxCommandes({ combatants }, c, cat)?.coque === c;

/** Ce que mener l'appareil prend à `pilote` : tout son Mouvement du Tour. DPG 29 l.58 */
export const prendreLeMouvementDuPilote = (battle: BattleState, pilote: Combatant, echelle: Echelle, cat: Catalogue): Pick<BattleState, 'movementUsed' | 'action' | 'preview' | 'reachable'> =>
  ({ movementUsed: Math.max(1, prendreToutLeMouvement(battle, pilote, echelle, cat).movementUsed), action: null, preview: null, reachable: new Map() });

/** La surcharge de la coque `coque` d'une bataille, sous la charge que son navire de campagne lui recopie (`chargeDuNavireDeCampagne`). EER 014 l.37 */
const surchargeEnBataille = (coque: Combatant, travelPlan: TravelPlan | null | undefined, cat: Catalogue): CargoOverload =>
  cargoOverload(coque.cargoEnc ?? 0, contenanceDuNavire(coque.creatureId, coque.upgrades, cat), procedureDeLaVoie(voieEnVigueur(coque, travelPlan, cat), cat), cat);

/** L'aéronef `coque` est-il en marche : en vol, une case au moins quittée à sa dernière manœuvre, celle du Round, à défaut
 *  celle du Round d'avant (`BattleState.enMarche`). DPG 28 l.23 */
const estEnMarche = ({ survolees, enMarche }: Pick<BattleState, 'survolees' | 'enMarche'>, coque: Combatant): boolean =>
  (coque.altitude ?? 0) > 0 && (survolees?.[coque.id] ? survolees[coque.id].length > 0 : !!enMarche?.includes(coque.id));

/** Le pilote qui s'oppose à la place de l'aéronef `coque` : le meilleur de ses pilotes en état de se défendre, la coque en
 *  marche ; `undefined` : personne ne jette. DPG 28 l.23 */
export function piloteQuiSOppose(s: Pick<Jeu, 'battle'> & Partial<CatalogueDeLaPartie>, coque: Combatant): Combatant | undefined {
  const { battle } = s;
  const cat = catalogueDu(s);
  if (!battle || !isVehicle(coque) || tableDeLaCoque(coque, cat)?.drDuDefenseurImmobile === undefined || !estEnMarche(battle, coque)) return undefined;
  const pilotes = appareilAuxCommandes(battle, coque, cat)?.pilotes.filter((p) => !cannotDefend(p, cat)) ?? [];
  return membreAuTest(pilotes, { skill: competenceDePilotage({ ...coque, vehicleId: coque.creatureId }, cat) }, 'meilleur', cat);
}

/** La défense que `pilote` jette à la place de `coque` (`quiDefend`) : la Compétence que dit la fiche du véhicule
 *  (`defenseDuVehicule`), à défaut celle qui le pilote et ses lignes de DR de la manœuvre. DPG 28 l.23 ; EER 014 l.7, l.37 ;
 *  EW 19 l.116 */
export function defenseDuPilote(s: Pick<Jeu, 'travelPlan'> & Partial<CatalogueDeLaPartie>, pilote: Combatant, coque: Combatant): SubstitutionJetee {
  const cat = catalogueDu(s);
  const conduite = defenseDuVehicule(coque, cat)?.skill;
  if (conduite) return { ...substitutionJetee(pilote, conduite, cat), par: pilote };
  const competence = competenceDePilotage({ ...coque, vehicleId: coque.creatureId }, cat);
  return { ...substitutionJetee(pilote, competence, cat), par: pilote, modsDR: lignesDeDRDuPilote(pilote, coque, competence.id, surchargeEnBataille(coque, s.travelPlan, cat), cat) };
}

/** Le Test qui porte l'appareil `coque` de la bataille à `pieds` du sol, par un pilote de `membres`, sur la fenêtre d'une
 *  étape seule ; raté, l'appareil reste où il est. DPG 29 l.21, l.58 */
export function changerDAltitude(get: Get, set: Set, coque: Combatant, membres: readonly Combatant[], pieds: number): void {
  const { catalogue: cat, travelPlan } = get();
  const label = t(pieds ? 'air.decollage' : 'air.atterrissage');
  const step = testDuPilote({
    id: idDansLaSequence(get, 'volEnBataille', 'test'), kind: 'volEnBataille', label, icon: 'nautique/vent', difficulty: navigationAerienne(cat).decollageEtAtterrissage.difficulty,
    stake: stakeRef('combat', 'vol-en-bataille', undefined, cat), meta: { hullId: coque.id, altitude: pieds },
  }, {
    hull: coque, membres, competence: competenceDePilotage({ ...coque, vehicleId: coque.creatureId }, cat),
    surcharge: surchargeEnBataille(coque, travelPlan, cat),
  }, cat);
  if (step) ouvrirLEtape(get, set, step, label);
}

/** Mène l'appareil `coqueId` de la bataille à `pieds` du sol, et le dit. DPG 28 l.19 ; DPG 29 l.21, l.58 */
export function atteindreLAltitude(get: Get, set: Set, coqueId: string, pieds: number): Applique {
  const battle = garanti(get().battle, coqueId, 'bataille en cours');
  const coque = garanti(inBattleId(battle, coqueId), coqueId, 'aéronef de la bataille');
  const avant = coque.altitude ?? 0;
  poserLAltitude(battle.combatants, coque, pieds);
  if (!avant && get().travelPlan?.air && estLeNavireDeCampagne(coque, get().vessel)) patchVol(get, set, { tirsDeVapeur: undefined });
  set(touchActors(get()));
  bus.emit(EVT.SCENE_DIRTY);
  return [entreeDeFait(coque, faitDeJauge(coque, 'altitude', pieds - avant, pieds))];
}

// ── L'appareil écrasé en route ──────────────────────────────────────────────────────────────────

const estEcrase = ({ travelPlan, catalogue }: ReturnType<Get>): boolean => !!travelPlan?.vehicle && isOutOfAction(travelPlan.vehicle, catalogue);

/** EER 014 l.109 */
const arreterLeVol = (get: Get, set: Set): void => cloreLeTrajetPerdu(get, set, (lieu) => ({ flux: 'voyage', moment: 'ecrasement', lieu }));

// ── Clôture du jour ──────────────────────────────────────────────────────────────────────────────

/** Les minutes que le trajet fait avancer : le vol réel, la nuit restant à la halte (`openSeaHalt`), qui mène à l'aube. */
function minutesDuJour(jour: JourDeVol, maintenant: number, arrive: boolean, cat: Catalogue): number {
  const soir = isTravelDaylight(jour.debut, cat) ? jour.debut + minutesUntilNext(jour.debut, duskMinute(cat)) : jour.debut;
  return Math.max(0, (arrive ? jour.heure : Math.min(jour.heure, soir)) - maintenant);
}

const estArrive = (plan: TravelPlan): boolean => plan.km - plan.kmDone < 1e-9;

/** Clôture de la cascade du jour (`travelDay`) : fige la journée, avance l'horloge des heures volées, puis la halte ou
 *  l'arrivée après les Tests de santé du trajet. `done` : la cascade close, absente quand le jour n'a eu aucune étape. */
export function continueAirDayAfterCascade(get: Get, set: Set, done?: PendingCascade): void {
  const plan = get().travelPlan;
  const jour = plan?.air?.jour;
  if (!plan?.air || !jour) return;
  const { vessel, catalogue, gameTime } = get();
  const recap: TravelRecapDay = {
    kmFrom: jour.kmFrom, kmTo: plan.kmDone, hours: (jour.heure - jour.debut) / 60, lines: lignesDuJour(done),
    air: {
      tranches: jour.tranches, altitude: plan.air.altitude,
      ...(jour.carburant ? { carburant: { ...jour.carburant, reste: cargoTotalEnc(vessel?.cargo ?? [], jour.carburant.cargaison) } } : {}),
    },
  };
  patchVol(get, set, { jour: undefined, pendingFinish: recap, jusqua: jour.heure });
  const sante = avancerLeTrajet(get, minutesDuJour(jour, gameTime, estArrive(plan) || estEcrase(get()), catalogue), 'air');
  if (sante.length) return void jouerLaJournee(get, set, sante, { title: t('air.titreDeLaJournee'), purpose: 'airHealth' }, true);
  continueAirDayAfterHealth(get, set);
}

/** Reprise après les Tests de santé du trajet (`airHealth`), dont la cascade close `done` verse ses lignes au jour ; avant la
 *  halte, le groupe répare l'appareil. EER 014 l.115 ; DPG 28 l.25 */
export function continueAirDayAfterHealth(get: Get, set: Set, done?: PendingCascade): void {
  const plan = get().travelPlan;
  const fige = plan?.air?.pendingFinish;
  const trajet = trajetDuPlan(get);
  if (!plan?.air || !fige) return;
  if (!trajet) { quitterLeTrajet(get, set, 'groupe'); return; }
  const jour: TravelRecapDay = { ...fige, lines: [...fige.lines, ...lignesDuJour(done)] };
  patchVol(get, set, { pendingFinish: undefined });
  if (estEcrase(get())) return arreterLeVol(get, set);
  if (estArrive(plan)) return accosterLeTrajet(get, set, trajet.to, [jour], 'air');
  const choix = done?.participants.some((e) => e.kind === 'choixDeReparation') ? undefined : etapeDuChoixDeReparation(get);
  if (choix) {
    patchVol(get, set, { pendingFinish: jour });
    return void jouerLaJournee(get, set, [choix], { title: t('step.reparation'), purpose: 'airHealth' }, true);
  }
  if (plan.air.altitude > 0) return openSeaHalt(get, set, jour);
  ouvrirLeRepos(get, set, { places: { ...placesOfKind('camp'), bord: true }, lieu: routeLieu(plan), travelHalt: true, travelDay: jour });
}

// ── Appliers ─────────────────────────────────────────────────────────────────────────────────────

/** Les genres d'étape que ce module déclare (table `appliers`). */
export const GENRES_D_ETAPE = [
  'volVentForce', 'volVentDirection', 'volGuet', 'volRevueDuVent', 'volSensDuVent', 'volTempeteAvant', 'volDecollage', 'volAtterrissage', 'volDegats', 'volAltitude', 'volPropulsion', 'volVirementDeBord',
  'volTempete', 'volTenirLAir', 'altitudePerdue', 'volEnBataille',
] as const;

const motifDe = (step: CascadeStep): MotifDAtterrissage | undefined => step.meta?.motifDAtterrissage as MotifDAtterrissage | undefined;

/** Les étapes d'un appareil en vol ; aucune ne s'applique plus quand il s'est écrasé. EER 014 l.109 */
const enVol = <G extends string>(etapes: Record<G, CascadeApplier>): Record<G, CascadeApplier> =>
  Object.fromEntries(Object.entries<CascadeApplier>(etapes).map(([genre, applier]) => [genre, (get, ...reste) => (estEcrase(get()) ? undefined : applier(get, ...reste))] satisfies [string, CascadeApplier])) as Record<G, CascadeApplier>;

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  appliers: {
    ...enVol({
      volVentForce: (get, set, step) => {
        const force = step.table?.result?.id;
        if (!force) return;
        patchVol(get, set, { windForce: force });
        return suspendre(etapeDuVent(get, 'volVentDirection'));
      },
      volVentDirection: (get, set, step) => {
        const direction = step.table?.result?.id;
        if (!direction) return;
        patchVol(get, set, { windDir: direction as RiverWindDirId, revue: leJour(get).heure });
        return direPuis(direLeVent(get), ouvrirLaTranche(get, set));
      },
      /** EER 014 l.13 */
      volGuet: entrepris((get, set, step) => {
        if (!step.result) return;
        patchJour(get, set, { guet: step.result.success });
        return suspendre(etapeDeRevue(get, 'volRevueDuVent'));
      }),
      volRevueDuVent: (get, set, step) => {
        const tiree = step.table?.result;
        if (!tiree) return;
        const { catalogue } = get();
        if (!findTableEntry(rangeesDeRevue(catalogue).revue, tiree.die).change) return apresLaRevue(get, set);
        return deuxSensPossibles(leVol(get).windForce, catalogue) ? suspendre(etapeDeRevue(get, 'volSensDuVent')) : apresLaRevue(get, set, true);
      },
      volSensDuVent: (get, set, step) => (step.table?.result ? apresLaRevue(get, set, findTableEntry(rangeesDeRevue(get().catalogue).sens, step.table.result.die).forcit) : undefined),
      volTempeteAvant: (get, set, step) => (step.chosen === 'sePoser' ? sePoser(get, set, 'enRoute') : tenirLaTranche(get, set)),
      volDecollage: entrepris((get, set, step) => (step.result ? apresLeDecollage(get, set, step) : undefined)),
      volAtterrissage: entrepris((get, set, step) => (step.result ? apresLAtterrissage(get, set, garanti(motifDe(step), step.id, 'motif d’atterrissage'), step) : undefined)),
      /** DPG 29 l.21 */
      volDegats: (get, set, step) => {
        const degats = step.de?.result?.total;
        if (degats === undefined) return;
        const coque = garanti(get().travelPlan?.vehicle, step.id, 'coque du vol');
        return direPuis(damageVesselHull(get, set, coque, degats, { label: t('air.coqueAbimee') }), ouvrirLaTranche(get, set));
      },
      /** EER 014 l.11, l.45 ; DPG 29 l.27 */
      volAltitude: (get, set, step) => {
        if (!step.chosen) return;
        patchVol(get, set, { altitudeVoulue: Number(step.chosen) });
        prendreSonAltitude(get, set);
        return choisirLaPropulsion(get, set);
      },
      volPropulsion: (get, set, step) => (step.chosen ? louvoyer(get, set, step.chosen as Id<'propulsion'>) : undefined),
      /** EER 014 l.28 */
      volVirementDeBord: entrepris((get, set, step) => {
        if (!step.result) return;
        const { reussi } = issueDuPilote(get, step);
        const pourcentage = reussi ? effetDuVent(get).pourcentage ?? 0 : 0;
        patchJour(get, set, { allure: { pourcentage } });
        return voler(get, set);
      }),
      volTempete: (get, set, step) => (step.chosen === 'fuir' ? fuir(get, set) : step.chosen === 'tenir' ? tenirLAir(get, set) : sePoser(get, set, 'dansLaTempete')),
      volTenirLAir: (get, set, step) => (step.result ? apresAvoirTenu(get, set, step) : undefined),
    }),
    /** EER 014 l.29 ; DPG 29 l.21, l.58 */
    altitudePerdue: (get, set, step) => {
      if (step.meta?.critiquesDeNavire) return CRITIQUES.appliers.deDuCritiqueDeNavire(get, set, step);
      const coque = inBattleId(get().battle, step.actorId);
      const pieds = step.de?.result?.total;
      if (!coque || pieds === undefined) return;
      const applique = perdreDeLAltitude(get, set, coque, pieds);
      set(touchActors(get()));
      bus.emit(EVT.SCENE_DIRTY);
      return { applique };
    },
    /** DPG 29 l.21, l.58 */
    volEnBataille: (get, set, step) => {
      const coque = inBattleId(get().battle, String(step.meta?.hullId));
      if (!coque || !step.result) return;
      if (issueDuPilote(get, step).reussi) return { applique: atteindreLAltitude(get, set, coque.id, Number(step.meta?.altitude)) };
    },
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
  famillesTirables: [tablesDuVent],
  clotures: { poursuivreLeVol },
} satisfies FragmentDeTables;
