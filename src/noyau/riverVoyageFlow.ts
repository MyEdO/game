/**
 * VOYAGE FLUVIAL jour par jour (**Mort sur le Reik — Compagnon, ch.5** « Navigation fluviale », cité
 * `MSRC 7 l.<ligne>`) — la descente d'un fleuve en barge, JOUÉE au lieu d'être un simple transport payant.
 *
 * RÉUTILISATION (pas de duplication de la machinerie de voyage) : ce flux est le PENDANT FLUVIAL de
 * `seaVoyageFlow` (mer, MDG). Comme lui, il s'appuie sur la machinerie de voyage EXISTANTE — halte de nuit
 * (`ouvrirLeRepos`), entretien quotidien (`runDailyUpkeep`), coque de trajet PERSISTÉE au coup par coup
 * (`damageVesselHull`/`healVesselHull`, #296 — SOURCE UNIQUE `vessel.wounds`), récap du jour
 * (`TravelRecapDay`) — et n'écrit QUE la résolution navale du jour. Il ne réimplémente ni la boucle de
 * nuit, ni l'entretien, ni la persistance.
 *
 * DISTINCT de la mer (choix de fidélité, pas de raccourci) : MSRC 7 est un système PROPRE, plus simple que
 * MDG. Le Test de Navigation fluvial (l.11-15, `barreDuJour`) n'est PAS un Test d'équipage MDG (rôles multiples,
 * Moral, rôle essentiel doublé, manque de bras : rien de tout cela dans MSRC). Chaque Test, Soutien compris (LDB 12),
 * remonté dans le récap de la halte de nuit, comme les jets de bord du voyage maritime. La table des vents,
 * le chavirage et les Critiques de bateau sont propres au fleuve (`engine/riverNavigation.ts`).
 *
 * EXPOSITION HYDRIQUE (MSRC 16 l.5-13) : un tirage d'auteur par étape (`MapRoute.riverExposure`) pose le
 * Test d'Exposition par la couture de l'Effet de scène (`combatEffects.openWaterExposure`), sous le `kind`
 * propre à la descente (`fleuveExposition`) ; tables hydriques : `engine/waterExposure.ts`.
 */
import { entreeDe, regle, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { positionDuGroupe } from './compagnies';
import type { IdDeLieu } from '../lib/idDeLieu';
import type { IconId } from '../data/schemas/icons';
import type { PlayerText } from '../i18n/playerText';
import { battleRng } from './battleRng';
import { minutesUntilNext, duskMinute, MINUTES_PER_DAY } from '../engine/clock';
import { effectTargets, etapesDExpositionHydrique } from './combatEffects';
import { ouvrirLeRepos, placesOfKind, routeLieu } from './restFlow';
import { designeLeLieu, estBateauFluvial, placeById, type MapPlace, type MapRoute, type WorldMap } from './worldMap';
import { arriverAuLieu } from './lieuFlow';
import { estLeNavireDeCampagne, lierLaCoqueDeCampagne } from './monde/coqueDeCampagne';
import {
  damageVesselHull,
  healVesselHull,
  spoilVesselCargoOnLeak,
  reparationTemporaireFluviale,
  reparationTemporaireTient,
  appliquerLaReparationTemporaire,
  poserLaReparationTemporaire,
  synchroniserAvariesDuNavire,
} from './seaVoyageFlow';
import { estUnAeronef } from '../engine/airNavigation';
import { avancerLeTrajet, baseHoursPerDay, finishRecap, segmentDuVoyage, stepRecapLines } from './travelFlow';
import type { TravelPlan, TravelRecapDay } from './travelFlow';
import type { TravelMode } from '../engine/travel';
import { vehicleCombatant, type CombatantEnVoie } from '../engine/vehicle';
import { propulsionsDuNavire } from '../engine/shipBuild';
import { premiereVoie, procedureDeLaVoie } from '../engine/coque';
import { hullNavalTraits, navalMoveMod } from '../engine/navalTraits';
import type { RefDesignee } from '../data/schemas/grammaire/ref';
import { competenceCouverte } from '../data/schemas/catalogue/ids';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { stakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import type { StakeRef } from '../data';
import { partyCargoTotalEnc, nomDuNavire } from './carriers';
import { possesses, refusPersonneNePeutTenter, testValue, type TestDesigne, type VoieDuTest } from '../engine/skills';
import { rollTest, ECHEC_SANS_JET } from '../engine/tests';
import { hasCondition, poserLEtat, retirerLEtat, stacks } from '../engine/conditions';
import type { ModLine } from '../engine/combat';
import { RULE_REF } from '../engine/ruleRefs';
import { deMonde, tirer, type RNG } from '../engine/dice';
import { strandingPenaltyLine } from '../engine/seaPerils';
import { effectiveChar } from '../engine/characteristics';
import {
  rollRiverWind, tickRiverWindDay, riverWindEffect, savoirVoiesFluvialesBonus,
  riverDayKm, riverDriftKm, navPenaltyMods,
  driftNavPenalty, driftPctOfSpeed, horsDeControleDe,
  riverControlKept, capsizeRightDifficulty, capsizeRightCumulative, capsizeSinkTurns, holeSinkMinutes, findRiverPeril,
  resolveRiverImpact, rollBarrage, rollBarrageClearing, echouageDamage, navBaseDifficulty, tackDifficulty,
  chavirageDe, navigationFluviale, type RiverPerilDef, type RiverWindEffect,
} from '../engine/riverNavigation';
import type { RiverWindDirId } from '../data/schemas/defs/river-navigation';
import { type Combatant, type ContexteDeTest, type Difficulty, type NavalTraitRef, type VehicleData } from '../engine/types';
import { jouerLaJournee, type CascadeApplier } from './cascade';
import { checkPartyWiped } from './partyWipe';
import { composeRollLabel, monoStep, choiceStep, displayStep, surfaceOf, pousseSi, testeurDOffice, worldStep, type GroupeDuTest } from './rollSeam';
import { deDeRencontreDuJour } from './rencontresDeVoyage';
import type { BuiltCascadeStep } from './stepBrand';
import { equipageApte, porteurParId } from './monde/combatants';
import { garanti } from '../lib/garanti';
import { traverseeCommandee, DEFAULT_VOYAGE_ORDERS, type VoyageCadence, type VoyageOrders } from './voyageCadence';
import type { CascadeStep, CascadeStepMeta, PendingCascade } from './pendings';
import type { Get, Set } from './flowTypes';
import { dataLabel } from '../data/schemas/dataLabel';
import { t } from '../i18n';
import {
  shipLocationLabel, rollShipCritical, appliquerCritiqueDeNavire, exposedCrew, mApresAvarie, propulsionAvarieeDuNavire,
  type PropulsionEnVigueur,
} from '../engine/shipCritical';
import { jeuDesCritiquesFluviales } from '../data/schemas/catalogue/shipCriticals';
import { bandeTriggeredTest } from './combat/triggeredTest';
import { drainPendingLog } from './combatEffects';
import { stepDetail, stepPrecision } from './rollSeam';
import type { FragmentDeTables, GenreDEtape, PartDeTable } from './tablesPosees';
import type { Jeu } from './etat';
import { nomDe } from '../engine/nom';
import {
  campDuJet,
  entreeDeDonnee,
  entreeDeGeste,
  entreeDeJalon,
  entreeDeRefus,
  ligneDeTexte,
  type EntreeDuJournal,
  type SourceDuFait,
} from '../engine/journal';
import { type Applique } from '../engine/faits';

/** SPÉCIALISATIONS de Métier lues par la réparation de bateau (l.107-117) — ids STABLES de
 *  `skills.json`, JAMAIS des libellés : `testValue` compare `s.spec === spec` à l'ID que porte
 *  l'instance (`SkillInstance.spec`), donc un libellé ne matche AUCUN personnage et le jaugerait à sa
 *  caractéristique nue (#1341). Le texte affiché se dérive de l'id par `specLabel`. */
const SPEC = { constructionBateaux: 'construction-de-bateaux', charpentier: 'charpentier' } as const;

/** LOCALISATIONS de Critique de bateau (clés des tables de `river-criticals.json`) — le type restreint
 *  rend le résolveur TOTAL : aucun repli sur l'id, donc aucune fuite de moteur-speak à l'écran. */
export type RiverCritLocation = 'greement' | 'avirons' | 'gouvernail' | 'coque' | 'superstructure';
/** Libellé JOUEUR d'une Localisation de bateau : le foyer est au moteur (`shipLocationLabel`), qui
 *  couvre les huit `ShipLocation` — les cinq d'ici en sont un sous-ensemble.
 *
 *  UNE entrée DIVERGE par LIVRE et se PRÉSERVE : la table fluviale dit « Rames » (`MSRC 7 l.56`,
 *  colonne Barque) là où la maritime dit « Avirons » (`MDG 13 l.575-582`). La surcharge est donc
 *  NOMINATIVE et locale au fluvial ; les quatre autres restent au foyer commun. */
export const riverLocLabel = (loc: RiverCritLocation): PlayerText =>
  (loc === 'avirons' ? t('fleuve.localisationRames') : shipLocationLabel(loc));

/** État FLUVIAL d'un TravelPlan (route `river`) — persiste avec le plan. */
export interface RiverVoyageState {
  /** Force du vent (ticke 4×/jour, l.21). */
  windForce: string;
  /** Direction RELATIVE (fixée en début de voyage, l.21). */
  windDir: RiverWindDirId;
  daysAfloat: number;
  /** CONTEXTE TRANSITOIRE du jour EN COURS (posé par `buildRiverDayCascade`, lu et effacé par
   *  `continueRiverDayAfterCascade`) : les entrées de vitesse de la journée que le calcul de km lit
   *  à la clôture de la cascade du jour. Aucune règle propre : les variables du jour
   *  (baseKm/pourcentageDuVent/drift) y sont mises de côté pour être relues après les jets
   *  influençables. Jamais persisté au-delà d'une journée. */
  day?: RiverDayContext;
  /** Facteur de progression du jour EN COURS (déblaiement d'un barrage, MSRC 7 l.128), posé par l'applier
   *  `fleuveChoixDObstacle`, lu à la clôture pour les km — transitoire comme `day`. Défaut 1. */
  dayAgilityFactor?: number;
  /** La journée close, figée pendant l'Exposition hydrique (`exposition`) puis pendant les Tests de Contraction
   *  (`contagion`) : chaque cascade close du jour y verse ses lignes (`stepRecapLines`). */
  pendingFinish?: { etape: 'exposition' | 'contagion'; jour: TravelRecapDay };
}

/** Instantané d'un jour fluvial clos (#4574) : le vent du jour (MSRC 7 l.21), sa part de vitesse ou la dérive qui a
 *  fait ses km, et le barreur ou le réparateur de gréement qui ont manqué. */
export interface RiverRecapChrome {
  vent: { force: string; direction: RiverWindDirId };
  pourcentageDuVent: number;
  derive: boolean;
  sansBarreur?: true;
  sansReparateur?: true;
  /** Le bateau a passé la journée échoué. MSRC 7 l.99 */
  echoue?: true;
}

/** Entrées de VITESSE d'une journée fluviale, figées au build de la cascade du jour (vent) et
 *  complétées par les appliers (dérive de perte de contrôle, louvoyage manqué → pourcentageDuVent annulé).
 *  Le km final = `riverDayKm(baseKm, pourcentageDuVent, agilityFactor)` ou `riverDriftKm(baseKm)` si dérive —
 *  EXACTEMENT le calcul de l'ancien `resolveRiverDay`. */
export interface RiverDayContext {
  baseKm: number;
  /** % de vitesse du vent (Tableau des vents) — annulé par un louvoyage manqué (`fleuveVirementDeBord`). */
  pourcentageDuVent: number;
  /** Dérive DÉJÀ certaine à l'ouverture (Calme/hors de contrôle/gréement brisé) — les appliers la
   *  forcent aussi (perte de contrôle, chavirage, gréement en péril). */
  forceDrift: boolean;
  /** Le vent impose un louvoyage (Modéré/Fort de côté) : le `pourcentageDuVent` n'est acquis qu'avec `fleuveVirementDeBord` réussi. */
  louvoyage?: boolean;
  /** Personne ne peut tenter la Navigation du jour. LDB 09 l.30 */
  sansBarreur?: true;
  /** Gréement ou avirons brisés sans personne pour les réparer. MSRC 7 l.78-82 */
  sansReparateur?: true;
}

const log = (get: Get, _set: Set, lines: EntreeDuJournal[]) => {
  if (lines.length) get().ecrireAuJournal(lines);
};

/** Coque de campagne (Blessures persistées, #30) ou coque du mode choisi, sur la voie `voie` (MSRC 07 l.172-178). */
function riverHull(vessel: Jeu['vessel'], ficheDeRoute: VehicleData, voie: string | undefined, cat: Catalogue): Combatant | null {
  const ficheDeCampagne = vessel && entreeDe('vehicles', vessel.vehicleId, cat);
  const profilDeCampagne = ficheDeCampagne?.ship && ficheDeCampagne.hull ? ficheDeCampagne : undefined;
  const navire = profilDeCampagne ? vessel : undefined;
  const coque = vehicleCombatant(profilDeCampagne ?? ficheDeRoute, navire?.uid, voie, cat);
  if (!coque) return null;
  coque.kind = 'heros';
  if (navire) {
    lierLaCoqueDeCampagne(coque, navire);
    coque.label = nomDuNavire(navire, cat);
    synchroniserAvariesDuNavire(coque, navire, cat);
    coque.upgrades = navire.upgrades ? [...navire.upgrades] : undefined;
  }
  return coque;
}

/** Un « batelier » : un PJ vivant qui a augmenté la `competence` de Navigation du bateau (MSRC 5 l.11-17),
 *  Spécialisation sœur comprise (`possesses`, LDB 09 l.571). Sans batelier, on paie un passeur (repli
 *  transport payant côté `partirEnVoyage`). */
export function hasBatelier(party: Combatant[], competence: RefDesignee, cat: Catalogue = catalogueDuProcessus()): boolean {
  return party.some((h) => !h.dead && aAugmente(h, competence, cat));
}

/** `c` a-t-il augmenté `competence` (LDB 09 l.30, l.571) ? PUR. */
export function aAugmente(c: Combatant, competence: RefDesignee, cat: Catalogue): boolean {
  return possesses(c, competence, cat) && (c.skills ?? []).some((s) => (competenceCouverte(competence, s, cat) || competenceCouverte({ id: competence.id }, s, cat)) && s.advances > 0);
}

/** Coque de la descente jouable avec le pilote de sa Compétence (MSRC 07 l.11-17, l.74, l.90). */
export function coqueDeDescente(
  s: Pick<Jeu, 'party' | 'vessel' | 'compagnies' | 'compagnieDuGroupe'>,
  route: MapRoute, mode: TravelMode, cat: Catalogue = catalogueDuProcessus(),
): Combatant | null {
  if (procedureDeLaVoie(route.voie?.id, cat) !== 'fleuve' || !route.modes.includes(mode) || mode === 'pied' || mode === 'monture' || mode === 'mer') return null;
  const fiche = entreeDe('vehicles', mode, cat);
  if (!fiche?.ship || !fiche.hull) return null;
  const { vessel } = s;
  const amarreAilleurs = vessel?.escale !== undefined && vessel.escale !== positionDuGroupe(s)?.lieu && estBateauFluvial(vessel, cat);
  const coque = riverHull(amarreAilleurs || estUnAeronef(vessel?.vehicleId, cat) ? null : vessel, fiche, route.voie?.id, cat);
  return coque && hasBatelier(s.party, riverNavSkill(coque, cat), cat) ? coque : null;
}

/** Vitesse de la descente ; propulsion bloquée, la vitesse normale dont la dérive se compte (`riverDriftKm`).
 *  MSRC 07 l.38, l.41, l.172-178 ; LDB 51 l.178 ; MDG 12 l.293 ; MDG 13 l.710-718, l.751-756 ; MSRC 12 l.21. */
export function vitesseDeDescente(route: MapRoute, mode: TravelMode, coque: Combatant, cat: Catalogue = catalogueDuProcessus()): number {
  const { m, avarie } = riverPropulsion(coque, cat);
  const normale = m + navalMoveMod(hullNavalTraits(coque, cat), cat);
  return route.speed?.[mode] ?? (avarie.bloque ? Math.max(0, normale) : mApresAvarie(normale, avarie));
}

export function buildRiverPlan(get: Get, routeId: string, fromPlaceId: IdDeLieu, toPlaceId: IdDeLieu, route: MapRoute, mode: TravelMode, opts: { cadence?: VoyageCadence } = {}): TravelPlan | null {
  const etat = get();
  const coque = coqueDeDescente(etat, route, mode, etat.catalogue);
  if (!coque) return null;
  const wind = rollRiverWind(battleRng(), etat.catalogue);
  const orders: VoyageOrders = { cadence: opts.cadence ?? DEFAULT_VOYAGE_ORDERS.cadence };
  return {
    routeId, fromPlaceId, toPlaceId, mode, hoursPerDay: 24, km: route.km, kmDone: 0, interrupted: false,
    orders,
    vehicle: coque,
    river: { windForce: wind.force, windDir: wind.dir, daysAfloat: 0 },
  };
}

// ── Boucle jour par jour ─────────────────────────────────────────────────────────────────────────

/** Résout UNE journée de descente puis suspend sur la halte de nuit (ou arrive). Reprise au matin par
 *  `continueTravelAfterNight`. */
export function runRiverDays(get: Get, set: Set): void {
  const plan = get().travelPlan;
  if (!plan?.river || plan.interrupted || get().pendingRest || get().pendingCascade) return;
  const trajet = trajetDuPlan(get);
  if (!trajet) { set({ travelPlan: null }); return; }
  const { route, to } = trajet;
  if (plan.km - plan.kmDone < 1e-9) { accosterLeTrajet(get, set, to, [], 'fleuve'); return; }
  resolveRiverDay(get, set, route);
}

/** La route du trajet en cours et le lieu où elle mène ; `undefined` quand la carte ne les porte plus. */
export function trajetDuPlan(get: Get): { route: MapRoute; to: MapPlace } | undefined {
  const { worldMap, travelPlan } = get();
  const route = worldMap?.routes.find((r) => r.id === travelPlan?.routeId);
  const to = worldMap && travelPlan ? placeById(worldMap, travelPlan.toPlaceId) : undefined;
  return route && to && { route, to };
}

/** L'accostage à `to` sur la voie de procédure `eaux`, le navire de campagne de cette voie à quai : le récit du segment
 *  (`finishRecap`) porte ses journées `jours`, comme une arrivée à terre. */
export function accosterLeTrajet(get: Get, set: Set, to: MapPlace, jours: TravelRecapDay[], eaux: 'fleuve' | 'air'): void {
  const { travelPlan, vessel, catalogue } = get();
  const plan = garanti(travelPlan, to.id, 'trajet qui accoste');
  const accoste = vessel && procedureDeLaVoie(premiereVoie(vessel.vehicleId, catalogue), catalogue) === eaux && estLeNavireDeCampagne(plan.vehicle, vessel);
  set({ travelPlan: null, ...(accoste ? { vessel: { ...vessel, escale: to.id } } : {}) });
  log(get, set, [entreeDeJalon({ flux: 'voyage', moment: 'arrivee', lieu: designeLeLieu(get().worldMap, to.id), eaux })]);
  finishRecap(get, set, segmentDuVoyage(plan, jours), 'arrived');
  arriverAuLieu(get, set, to);
}

/** La barre du jour : le Test de Navigation de la coque et le groupe qui le jette, l'équipage apte. MSRC 7 l.13 */
function barreDuJour(get: Get): { test: { skill: RefDesignee }; groupe: GroupeDuTest } {
  const { party, travelPlan, catalogue } = get();
  const membres = equipageApte(party);
  const test = { skill: riverNavSkill(travelPlan?.vehicle, catalogue) };
  const rameur = riverPropulsion(travelPlan?.vehicle, catalogue).propulsion.vent === 'autres'
    ? testeurDOffice({ membres }, test, 'role', catalogue)?.actor : undefined;
  return { test, groupe: { membres, ...(rameur ? { impose: rameur } : {}) } };
}

/**
 * Résout UNE journée de descente en la MISE EN SCÈNE d'une CASCADE influençable (purpose `travelDay`) :
 * TOUS les jets du jour (Navigation, Louvoyage, sauvegardes vitales, évitement des
 * périls) deviennent des ÉTAPES `CascadeStep` (Lancer → Chance/Pacte/Résilience → Valider) au lieu
 * d'être auto-résolus inline. La CONSÉQUENCE de chaque étape vit dans la table `appliers`
 * fluvial (helpers PURS de `riverNavigation.ts`, zéro duplication de formule) qui mute le héros et/ou
 * la coque (`travelPlan.vehicle`) et/ou l'état fluvial. À la clôture de la cascade (`combatSlice`
 * → `continueRiverDayAfterCascade`), le store calcule les km du jour à partir des résultats d'étape
 * — SEUL endroit où ils se calculent — puis enchaîne la halte de nuit ou l'arrivée.
 */
function resolveRiverDay(get: Get, set: Set, route: MapRoute): void {
  const { steps, log: lines } = buildRiverDayCascade(get, set, route);
  for (const l of lines) log(get, set, [l]);
  if (!steps.length) {
    // Aucun jet influençable (bateau coulé d'entrée, personne à la barre) : on finalise directement,
    // comme la cascade le ferait à sa clôture — défaite hors combat comprise (`checkPartyWiped`).
    if (!checkPartyWiped(get, set)) continueRiverDayAfterCascade(get, set);
    return;
  }
  // Traversée sous ordres (`voyageCadence.traverseeCommandee`, #91, #2545) : aucun arrêt.
  jouerLaJournee(get, set, steps, { title: t('fleuve.titreDeLaJournee'), purpose: 'travelDay' }, traverseeCommandee(get()));
}

const DERIVE = 'derive';
const HORS_DE_CONTROLE = 'hors-de-controle';
const ECHOUE = 'echoue';
const NAUFRAGE = 'naufrage';
const VOIE_D_EAU = 'voie-d-eau';
const CHAVIRE = 'chavire';

/** Le geste `geste` sur les États de la coque du trajet, rendu visible au store : rend ses faits. MSRC 07 l.40-41, l.78-82,
 *  l.99-103 */
function etatDuBateau(get: Get, set: Set, geste: (coque: Combatant, cat: Catalogue) => Applique): Applique {
  const a = geste(get().travelPlan!.vehicle!, get().catalogue);
  set({ travelPlan: { ...get().travelPlan! } });
  return a;
}

/** Le bateau du trajet a coulé. MSRC 07 l.40, l.103 */
const aCoule = (get: Get): boolean => !!get().travelPlan?.vehicle && hasCondition(get().travelPlan!.vehicle!, NAUFRAGE, get().catalogue);

/** Une étape du Test de Navigation (`barreDuJour`), à la Difficulté `difficulty` et aux modificateurs `surLaCible` :
 *  qui tient la barre se désigne sur l'étape (régime de groupe de `monoStep`) ; `undefined` si personne ne peut tenter.
 *  MSRC 7 l.13-15 */
function etapeDeBarre(
  get: Get, spec: { id: string; kind: GenreDEtape; label: PlayerText; icon: IconId; difficulty: Difficulty; stake: StakeRef; surLaCible?: ModLine[]; contexte?: ContexteDeTest; meta?: CascadeStepMeta },
): BuiltCascadeStep | undefined {
  const { surLaCible, ...etape } = spec;
  const { test, groupe } = barreDuJour(get);
  return monoStep({ ...etape, groupe, test, ...(surLaCible?.length ? { ligne: { surLaCible } } : {}) }, get().catalogue);
}

/** Le bonus de Savoir (Voies fluviales) du barreur de l'étape jouée, `hero`. MSRC 7 l.13 */
const savoirDuBarreur = (get: Get, hero: Combatant | undefined): number => (hero ? savoirVoiesFluvialesBonus(hero, get().catalogue) : 0);

/** Compétence de Navigation de la coque `hull`, celle de sa propulsion en vigueur (MSRC 7 l.11-13 ; MDG 12 l.131). PUR. */
function riverNavSkill(hull: CombatantEnVoie | undefined, cat: Catalogue): RefDesignee {
  return riverPropulsion(hull, cat).competence;
}

/** Les Compétences de pilote du bateau fluvial `vehicleId` aux améliorations `upgrades`, une par propulsion
 *  (`propulsionsDuNavire`), sans doublon. LDB 09 l.442, l.569-571 ; MSRC 07 l.11-17 ; PUR. */
export function competencesDuPilote(vehicleId: string | undefined, upgrades: NavalTraitRef[] | undefined, cat: Catalogue): RefDesignee[] {
  const competences = propulsionsDuNavire(vehicleId, upgrades, premiereVoie(vehicleId, cat), cat).map((p) => p.competence);
  return competences.filter((c, i) => competences.findIndex((d) => d.id === c.id && d.spec === c.spec) === i);
}

/** Propulsion en vigueur de la coque `hull` sur sa voie, que le schéma de véhicule garantit. MSRC 12 l.255 ; MDG 13 l.715-718, l.751-756. PUR. */
function riverPropulsion(hull: CombatantEnVoie | undefined, cat: Catalogue): PropulsionEnVigueur {
  return garanti(propulsionAvarieeDuNavire(hull?.creatureId, hull?.upgrades, hull?.voie, hull?.critEntriesSuffered, undefined, cat), hull?.creatureId, 'propulsion de l’embarcation');
}

/** MSRC 07 l.11-41/119-125 */
export function buildRiverDayCascade(get: Get, set: Set, route: MapRoute): { steps: BuiltCascadeStep[]; log: EntreeDuJournal[] } {
  const plan = get().travelPlan!;
  const river = plan.river!;
  const worldMap = get().worldMap as WorldMap;
  const coque = plan.vehicle!;
  const steps: BuiltCascadeStep[] = [];
  const logs: EntreeDuJournal[] = [];

  const { catalogue } = get();
  // MSRC 07 l.21-33 ; MSRC 12 l.255
  const { propulsion, avarie } = riverPropulsion(coque, catalogue);
  const eff: RiverWindEffect = propulsion.vent ? riverWindEffect(river.windForce, river.windDir, catalogue) : {};
  logs.push(entreeDeDonnee({ category: 'riverNavigation', id: 'riverNavigation' }, { nature: 'ventDuFleuve', force: river.windForce, direction: river.windDir }));

  const baseKm = vitesseDeDescente(route, plan.mode, coque, catalogue) * baseHoursPerDay(worldMap);
  const competence = barreDuJour(get).test.skill;

  // MSRC 07 l.38, l.41, l.78-82 ; MDG 13 l.715-718, l.751-756
  const derivant = hasCondition(coque, DERIVE, catalogue);
  const horsDeControle = hasCondition(coque, HORS_DE_CONTROLE, catalogue);
  const dayCtx: RiverDayContext = {
    baseKm, pourcentageDuVent: eff.pourcentage ?? 0, forceDrift: !!eff.derive || horsDeControle || derivant || avarie.bloque,
    louvoyage: !!eff.louvoyage,
  };
  set({ travelPlan: { ...get().travelPlan!, river: { ...river, day: dayCtx } } });

  // MSRC 7 l.117
  pousseSi(steps, reparationTemporaireDuBateau(get, `fleuve-jour-${river.daysAfloat}`));

  // MSRC 07 l.41/78-82/115
  if (derivant || horsDeControle) {
    const reparation = monoStep({
      id: 'river-repair', kind: 'fleuveReparationDeCommande', icon: 'voyage/reparer', label: t('step.riverRepair'),
      difficulty: regle('fleuve-reparation-temporaire-reparation-difficulte', catalogue), groupe: { membres: get().party }, test: VOIES_DU_CALFAT,
      stake: stakeRef('voyage', 'fleuve-reparation-greement', { values: { malusDeDerive: driftNavPenalty(catalogue), malusHorsDeControle: horsDeControleDe(catalogue).navPenalty } }, catalogue),
    }, catalogue);
    if (reparation) steps.push(reparation);
    else { logs.push(entreeDeRefus({ motif: 'reparationNonTentable', reparation: 'greement' })); patchDay(get, set, { sansReparateur: true }); }
  }

  // MSRC 7 l.99 ; MDG 13 l.473
  if (hasCondition(coque, ECHOUE, catalogue)) {
    pousseSi(steps, etapeDeRenflouage(get, `fleuve-jour-${river.daysAfloat}`));
    pousseSi(steps, deDeRencontreDuJour(get, route, 'fleuve-rencontre'));
    return { steps, log: logs };
  }

  // MSRC 07 l.13/15/38/41
  const navDerive = !!eff.derive || derivant || avarie.bloque;
  const navigation = etapeDeBarre(get, {
    id: 'fleuve-navigation', kind: 'fleuveNavigation', label: composeRollLabel(undefined, t('step.navigation'), { skill: competence }, catalogue),
    icon: 'voyage/navire-a-voile', difficulty: navBaseDifficulty(catalogue), surLaCible: navPenaltyMods({ derive: navDerive, horsDeControle }, catalogue),
    stake: stakeRef('voyage', 'fleuve-navigation', { values: { driftKm: Math.round(riverDriftKm(baseKm, catalogue)), driftPct: driftPctOfSpeed(catalogue) } }, catalogue),
  });
  if (navigation) steps.push(navigation);
  else {
    // LDB 09 l.30 ; #2588 Q1
    logs.push(entreeDeRefus(refusPersonneNePeutTenter({ skill: competence })));
    patchDay(get, set, { forceDrift: !riverControlKept(ECHEC_SANS_JET.success, ECHEC_SANS_JET.sl, 0), sansBarreur: true });
  }

  // MSRC 07 l.39
  if (eff.louvoyage) pousseSi(steps, etapeDeBarre(get, {
    id: 'fleuve-louvoyage', kind: 'fleuveVirementDeBord', label: t('step.fleuveVirementDeBord'), icon: 'nautique/louvoyage', difficulty: tackDifficulty(catalogue),
    stake: stakeRef('voyage', 'fleuve-louvoyage', { values: { pourcentageDuVent: eff.pourcentage ?? 0 } }, catalogue),
  }));

  // MSRC 07 l.40-41
  if (eff.risqueDeChavirage) {
    const chavirage = etapeDeBarre(get, {
      id: 'fleuve-chavirage', kind: 'fleuveChavirage', label: t('step.fleuveChavirage'), icon: 'nautique/vent', difficulty: chavirageDe(catalogue).removeSailDifficulty,
      stake: stakeRef('voyage', 'fleuve-chavirage', { values: { rounds: Math.max(1, capsizeSinkTurns(effectiveChar(coque, 'endurance', catalogue))) } }, catalogue),
    });
    if (chavirage) steps.push(chavirage);
    else logs.push(...sinkBoat(get, set, { libelle: t('fleuve.chavirageSansBarreur') }));
  }
  if (eff.risqueDeGreement) {
    const greement = etapeDeBarre(get, {
      id: 'fleuve-preserver-greement', kind: 'fleuveGreement', label: t('step.fleuveGreement'), icon: 'nautique/vent', difficulty: chavirageDe(catalogue).removeSailDifficulty,
      stake: stakeRef('voyage', 'fleuve-preserver-greement', { values: { malusHorsDeControle: horsDeControleDe(catalogue).navPenalty } }, catalogue),
    });
    if (greement) steps.push(greement);
    else steps.push(...applyBoatCriticalNoPilot(get, set, coque, (l) => logs.push(...l)));
  }

  // MSRC 07 l.38/41/119-166
  for (const [i, spawn] of (route.riverPerils ?? []).entries()) {
    const peril = findRiverPeril(spawn.perilId, catalogue);
    if (!peril) continue;
    const commun = {
      id: `river-peril-${i}`, kind: 'fleuveTestDePeril' as const, icon: 'interface/attention' as const, label: dataLabel(peril.label),
      meta: { perilId: spawn.perilId, chancePct: spawn.chancePct, navDerive, navHorsDeControle: horsDeControle },
    };
    // La chance du péril est un dé de monde : c'est le fleuve qui vérifie (étape MONDE, routée au siège MJ).
    steps.push(displayStep({ ...commun, worldOwner: true }));
  }

  // LDB 51 l.208 ; CRB 076 l.183
  pousseSi(steps, deDeRencontreDuJour(get, route, 'fleuve-rencontre'));

  return { steps, log: logs };
}

/** Coup Critique au gréement SANS barreur (note 5) — Critique + dérive hors de contrôle. Le jet d'éclats
 *  reste possiblement INFLUENÇABLE (#270, `applyBoatCritical`) même sans barreur (l'esquive porte sur la
 *  victime exposée, pas sur le pilote). */
function applyBoatCriticalNoPilot(get: Get, set: Set, coque: Combatant, tell: (l: EntreeDuJournal[]) => void): BuiltCascadeStep[] {
  tell([entreeDeRefus(refusPersonneNePeutTenter(barreDuJour(get).test))]);
  const insert = applyBoatCritical(get, set, coque, 'greement', tell, battleRng(), 'river-rigging-nopilot');
  tell(perdreLeControle(get, set));
  return insert;
}

/** Le bateau du trajet passe hors de contrôle. MSRC 07 l.41 */
const perdreLeControle = (get: Get, set: Set): Applique =>
  etatDuBateau(get, set, (coque, cat) => poserLEtat(coque, HORS_DE_CONTROLE, 1, cat, { source: { libelle: t('step.fleuveGreement') } }));

/** Les lignes de la cascade close `done` (`stepRecapLines`) ; aucune sans elle. */
export const lignesDuJour = (done: PendingCascade | undefined) => done?.participants.flatMap(stepRecapLines) ?? [];

/**
 * Clôture de la CASCADE du jour (finalisation `purpose:'travelDay'`, appelée par le store) : recalcule
 * la PROGRESSION du jour à partir du contexte de vitesse (`river.day`, alimenté par les étapes/appliers)
 * par `riverDriftKm` / `riverDayKm` (helpers PURS, source unique), fige la journée (`TravelRecapDay` : les lignes
 * de `done` et son instantané `RiverRecapChrome`) — puis résout l'exposition hydrique et enchaîne halte de nuit /
 * arrivée (`finishRiverDay`). Efface le contexte transitoire. `done` : la cascade `travelDay` close, absente quand
 * le jour n'a produit aucune étape.
 */
export function continueRiverDayAfterCascade(get: Get, set: Set, done?: PendingCascade): void {
  const { travelPlan: plan, catalogue } = get();
  if (!plan?.river) return;
  const river = plan.river;
  const ctx = river.day;
  const trajet = trajetDuPlan(get);
  if (!trajet) { set({ travelPlan: null }); return; }
  const { route } = trajet;

  const sunk = aCoule(get);
  const echoue = hasCondition(plan.vehicle!, ECHOUE, catalogue);
  const baseKm = ctx?.baseKm ?? 0;
  const kmDay = sunk || echoue ? 0
    : ctx?.forceDrift ? riverDriftKm(baseKm, catalogue)
    : riverDayKm(baseKm, ctx?.pourcentageDuVent ?? 0, river.dayAgilityFactor ?? 1);

  const jour: TravelRecapDay = {
    kmFrom: plan.kmDone, kmTo: Math.min(plan.km, plan.kmDone + kmDay), hours: 24, lines: lignesDuJour(done),
    river: {
      vent: { force: river.windForce, direction: river.windDir }, pourcentageDuVent: ctx?.pourcentageDuVent ?? 0, derive: !!ctx?.forceDrift,
      ...(ctx?.sansBarreur ? { sansBarreur: true } : {}), ...(ctx?.sansReparateur ? { sansReparateur: true } : {}),
      ...(echoue ? { echoue: true } : {}),
    },
  };
  // La journée est FIGÉE avant le dé d'Exposition, et le contexte transitoire du jour effacé (jamais persisté au-delà
  // de la journée) : la halte ou l'arrivée se rejoue depuis ce point figé (`continueRiverDayAfterExposure`), que le dé
  // ouvre une fenêtre ou se résolve d'un trait (#344).
  set({ travelPlan: { ...get().travelPlan!, river: { ...get().travelPlan!.river!, day: undefined, dayAgilityFactor: undefined, pendingFinish: { etape: 'exposition', jour } } } });
  if (!ouvrirLExpositionDuJour(get, set, route, sunk)) continueRiverDayAfterExposure(get, set);
}

/** Reprise après l'Exposition hydrique (`exposition`), puis après les Tests de Contraction (`contagion`) : la
 *  cascade close `done` verse ses lignes à la journée figée. */
export function continueRiverDayAfterExposure(get: Get, set: Set, done?: PendingCascade): void {
  const plan = get().travelPlan;
  const river = plan?.river;
  const fin = river?.pendingFinish;
  if (!plan || !river || !fin) return;
  const trajet = trajetDuPlan(get);
  if (!trajet) { set({ travelPlan: null }); return; }
  const { route, to } = trajet;
  const jour: TravelRecapDay = { ...fin.jour, lines: [...fin.jour.lines, ...lignesDuJour(done)] };
  if (fin.etape === 'exposition') {
    finishRiverDay(get, set, jour);
    return;
  }

  set({ travelPlan: { ...plan, river: { ...river, pendingFinish: undefined } } });
  if (aCoule(get)) return cloreLeNaufrage(get, set);
  if (plan.km - plan.kmDone < 1e-9) { accosterLeTrajet(get, set, to, [jour], 'fleuve'); return; }

  // MDG 03 l.71
  const places = { ...placesOfKind(route.inns ? 'auberge' : 'camp'), ...(get().vessel ? { bord: true } : {}) };
  ouvrirLeRepos(get, set, { places, lieu: routeLieu(plan), travelHalt: true, travelDay: jour });
}

/**
 * EXPOSITION HYDRIQUE d'une étape (MSRC 16, l.5-13) : tirage d'auteur (`MapRoute.riverExposure`) dont la réussite
 * insère le Test d'Exposition (kind `fleuveExposition`) de TOUT le groupe dans sa cascade. Sautée si le bateau a
 * coulé ; rend `false` quand rien ne se tire.
 *
 * Le d100 d'auteur est un dé de MONDE (`worldStep`, évaluation `'seuil'` : `dé ≤ chancePct`, ni bande ni DR) : il
 * DÉCIDE si l'Exposition a lieu. Il se joue après la cascade du jour comme une journée de route (`jouerLaJournee`),
 * sous le purpose `riverExposure` dont la clôture (`dispatchCascadeDone`) reprend la fin du jour
 * (`continueRiverDayAfterExposure`, #344), jamais une interruption de trajet.
 */
function ouvrirLExpositionDuJour(get: Get, set: Set, route: MapRoute, sunk: boolean): boolean {
  const ex = route.riverExposure;
  if (!ex || sunk) return false;
  const actionLabel = t('fleuve.libelleDExposition');
  jouerLaJournee(get, set, [worldStep({
    id: RIVER_EXPOSURE_KIND, kind: RIVER_EXPOSURE_KIND, worldOwner: true,
    label: composeRollLabel(undefined, actionLabel, {}, get().catalogue), rollLabel: actionLabel,
    cible: Math.max(0, Math.min(100, ex.chancePct)),
    verdict: { reussite: t('seuil.expose'), echec: t('seuil.nonExpose') },
    meta: { exposureMode: ex.mode, exposureSource: ex.source },
  })], { title: actionLabel, purpose: 'riverExposure' }, traverseeCommandee(get()));
  return true;
}

const RIVER_EXPOSURE_KIND = 'fleuveExpositionTirage';

function controlLabel(kept: boolean, success: boolean): string {
  if (success) return t('fleuve.controleGarde');
  return t(kept ? 'fleuve.controleRattrape' : 'fleuve.controlePerdu');
}

/** Patche le contexte du jour (`river.day`) — SOURCE UNIQUE de ses mutations, depuis la construction du jour
 *  (personne à la barre ni pour réparer) et depuis un applier (perte de contrôle, louvoyage manqué, chavirage → dérive). */
function patchDay(get: Get, set: Set, patch: Partial<RiverDayContext>): void {
  const river = get().travelPlan?.river;
  if (!river?.day) return;
  set({ travelPlan: { ...get().travelPlan!, river: { ...river, day: { ...river.day, ...patch } } } });
}

// ── APPLIERS des étapes du JOUR fluvial (purpose `travelDay`) : conséquence RAW par `kind`, via les
//    helpers PURS de `riverNavigation.ts` (zéro duplication de formule). Chaque applier lit `step.result`
//    (jet influencé) et mute le héros / la coque (`travelPlan.vehicle`) / l'état fluvial / le contexte
//    de vitesse du jour. Ordre de résolution = ordre des étapes construites (parité RNG avec l'inline).

/** Le Round `round` sur `be` du redressement du bateau renversé par le chavirage `source` (`etapeDeBarre`) ; `undefined`
 *  si personne ne peut tenter. MSRC 7 l.40 */
function rightingStep(get: Get, source: CascadeStep, round: number, be: number): BuiltCascadeStep | undefined {
  const rounds = Math.max(1, be); // plancher : au moins UNE tentative (parité avec le nb de Rounds joués)
  const { catalogue } = get();
  const cumulParRound = capsizeRightCumulative(catalogue);
  const penalty = round * cumulParRound;
  return etapeDeBarre(get, {
    id: `${source.id}-right-${round}`, kind: 'fleuveRedressement', icon: 'nautique/louvoyage',
    label: stepDetail(t('step.fleuveRedressement'), t('step.round', { n: round + 1, total: rounds })),
    difficulty: capsizeRightDifficulty(catalogue),
    stake: stakeRef('voyage', 'fleuve-redressement', { values: { nextPenalty: (round + 1) * cumulParRound, rounds: rounds } }, catalogue),
    ...(penalty ? { surLaCible: [{ label: t('fleuve.cumulDeRedressement', { n: round + 1 }), value: penalty, famille: 'circonstance' as const, ref: RULE_REF['navigation-chavirage'] }] } : {}),
    meta: { rightRound: round, rightRounds: rounds },
  });
}

/** Le Round `round` du redressement du chavirage `source` à insérer après `applique`, sinon le naufrage. MSRC 7 l.40 ;
 *  LDB 09 l.30 */
function redresserOuCouler(get: Get, set: Set, source: CascadeStep, round: number, be: number, applique: EntreeDuJournal[]): { applique: Applique; insert?: BuiltCascadeStep[] } {
  const suivant = round < Math.max(1, be) ? rightingStep(get, source, round, be) : undefined;
  if (suivant) return { applique, insert: [suivant] };
  return { applique: [...applique, ...sinkBoat(get, set, { libelle: t('fleuve.naufrageSansRedressement', { be }) })] };
}

/** Le Coup Critique de bateau à la localisation `location` sur la coque `coque` du trajet, par la porte des Critiques de
 *  navire au jeu fluvial : son entrée, les États de sa rangée sur la coque, le coup à l'équipage exposé, dont l'épreuve
 *  part par la porte des bandes, puis la réparation d'une voie d'eau ouverte (`holeBoat`). Rend les étapes à insérer.
 *  MSRC 07 l.72-94, l.101 */
function applyBoatCritical(get: Get, set: Set, coque: Combatant, location: RiverCritLocation, tell: (l: EntreeDuJournal[]) => void, rng: RNG, idPrefix: string): BuiltCascadeStep[] {
  const { catalogue } = get();
  const jeu = jeuDesCritiquesFluviales(catalogue);
  const resolu = rollShipCritical(location, rng, undefined, jeu, catalogue);
  const voiesAvant = stacks(coque, VOIE_D_EAU, catalogue);
  const equipage = exposedCrew(get().party);
  const issue = appliquerCritiqueDeNavire(coque, equipage, resolu, rng, get().forgerUnId, null, { set: jeu }, catalogue);
  set({ party: [...get().party], travelPlan: { ...get().travelPlan! } });
  tell(issue.lines);
  const insert: BuiltCascadeStep[] = [];
  const testFlow = issue.crewHit?.testFlow;
  if (issue.crewHit && testFlow) {
    const victimes = issue.crewHit.victims.map((id) => equipage.find((c) => c.id === id)).filter(Boolean) as Combatant[];
    const bande = bandeTriggeredTest(get, set, victimes, testFlow, `${idPrefix}-crew-hit`, { idNeuf: get().forgerUnId, rng: rng, auteurId: null, label: resolu.label, hull: coque });
    if (bande) insert.push(bande);
    // Voie INLINE (marin sans siège) : ses lignes partent dans la file différée — le voyage n'a pas
    // de `battle.log`, on les déverse dans SON journal (source unique `drainPendingLog`).
    const lignes = drainPendingLog(get, set).map((e) => e.entree);
    if (lignes.length) { set({ party: [...get().party] }); tell(lignes); }
  }
  if (stacks(coque, VOIE_D_EAU, catalogue) > voiesAvant) insert.push(...holeBoat(get, set, tell, idPrefix));
  return insert;
}

/** Le Test de détection d'un péril du fleuve par le barreur. MSRC 7 l.136 */
const AGILITE: TestDesigne = { characteristic: 'agilite' };

/** Les Tests au choix de la réparation temporaire : Construction de bateaux ou Charpentier. MSRC 7 l.115 */
const VOIES_DU_CALFAT: readonly (VoieDuTest & { test: TestDesigne })[] = [SPEC.constructionBateaux, SPEC.charpentier]
  .map((spec) => ({ test: { skill: { id: 'metier', spec } } }));

/** Coque PERCÉE : la cargaison prend l'eau, puis la réparation temporaire de la brèche, étape tenue par qui peut la
 *  tenter ; sans personne, le bateau sombre. MSRC 07 l.101-105, l.113-117 */
function holeBoat(get: Get, set: Set, tell: (l: EntreeDuJournal[]) => void, idPrefix: string): BuiltCascadeStep[] {
  tell(spoilVesselCargoOnLeak(get, set));
  const { catalogue } = get();
  const minutes = holeSinkMinutes(effectiveChar(get().travelPlan!.vehicle!, 'endurance', catalogue));
  const st = monoStep({
    id: `${idPrefix}-hole`, kind: 'fleuveReparationDeBreche', icon: 'voyage/reparer',
    label: t('step.fleuveReparationDeBreche'), difficulty: regle('fleuve-reparation-temporaire-reparation-difficulte', catalogue),
    groupe: { membres: get().party }, test: VOIES_DU_CALFAT,
    stake: stakeRef('voyage', 'fleuve-calfatage', { values: { minutes } }, catalogue),
  }, catalogue);
  if (st) return [st];
  tell([entreeDeRefus({ motif: 'reparationNonTentable', reparation: 'breche' }), ...sinkBoat(get, set, { libelle: t('fleuve.naufrageParVoieDEau') })]);
  return [];
}

/** Le bateau COULE sous la cause `source` : voyage perdu (le groupe reste au point de départ). MSRC 07 l.40, l.103 */
function sinkBoat(get: Get, set: Set, source: SourceDuFait): Applique {
  return etatDuBateau(get, set, (coque, cat) => poserLEtat(coque, NAUFRAGE, 1, cat, { auteur: null, source }));
}

/** CONSÉQUENCE d'un PÉRIL de rivière (l.119-166) SURVENU, résolue selon le `kind` (`river-perils.json`).
 *  Pour `navTest` (Débris) le jet d'évitement est INFLUENÇABLE (lu dans `step.result`) ; `obstacle`
 *  (Barrage) passe par le CHOIX `fleuveChoixDObstacle` ; `detect` GATE sa détection (#270, `fleuveDetectionDePeril`,
 *  cf. la table `appliers` du module) — sans barreur qualifié dont le jet se surface, résolution inline. */
function resolveRiverPerilConsequence(get: Get, set: Set, peril: RiverPerilDef, step: CascadeStep, rng: RNG, timonier?: Combatant): { applique: Applique; insert?: BuiltCascadeStep[] } {
  const { travelPlan, catalogue } = get();
  const coque = travelPlan!.vehicle!;
  const j: EntreeDuJournal[] = [];
  const insert: BuiltCascadeStep[] = [];
  const damageHull = (dmg: number) => j.push(...damageVesselHull(get, set, coque, dmg, { label: peril.label }));
  if (peril.kind === 'navigation' && peril.onFail) {
    // Débris (l.125) : Test de Navigation d'évitement INFLUENÇABLE (step.result), +Savoir (l.13) → contrôle gardé.
    const res = step.result;
    const savoir = savoirDuBarreur(get, porteurParId(get(), step.actorId ?? ''));
    const avoided = res ? riverControlKept(res.success, res.sl, savoir) : false;
    j.push(ligneDeTexte(t('fleuve.manoeuvreDEvitement', { peril: peril.label, issue: t(res ? (avoided ? 'fleuve.evites' : 'fleuve.collision') : 'fleuve.collisionSansBarreur') })));
    if (!avoided) for (let i = 0; i < peril.onFail.hullHits; i++) damageHull(peril.onFail.damagePerHit);
  } else if (peril.kind === 'perception' && peril.onHit) {
    // Rochers / eaux peu profondes (l.136) : succès AUTO avec la Compétence Navigation ; sinon Agilité (+0),
    // INFLUENÇABLE (#270) si le jet se surface pour le barreur (`fleuveDetectionDePeril`).
    const pilot = timonier;
    const skilled = pilot && aAugmente(pilot, riverNavSkill(coque, catalogue), catalogue);
    if (skilled) {
      j.push(ligneDeTexte(t('fleuve.barreurConnaitLePassage', { peril: peril.label })));
    } else if (pilot && surfaceOf(get, pilot.id)) {
      const st = monoStep({
        id: `${step.id}-detect`, kind: 'fleuveDetectionDePeril', actor: pilot, icon: 'nautique/bois-flottant', label: stepDetail(dataLabel(peril.label), t('step.detection')),
        rollLabel: t('char.agilite'), difficulty: 'intermediaire',
        ligne: { test: AGILITE },
        stake: stakeRef('voyage', 'fleuve-peril-detection', { values: { damage: peril.onHit.hullDamage } }, catalogue),
        meta: { perilId: peril.id },
      }, catalogue);
      pousseSi(insert, st);
    } else {
      const difficulte: Difficulty = 'intermediaire';
      const detect = pilot ? rollTest({ porteur: pilot.id, teste: AGILITE }, testValue(pilot, AGILITE, undefined, catalogue), difficulte, rng) : null;
      j.push(pilot && detect
        ? { sorte: 'jet', camp: campDuJet(nomDe(pilot), { teste: AGILITE, difficulte, precision: { libelle: dataLabel(peril.label) } }, detect), reussi: detect.success, contexte: { id: 'detection' } }
        : entreeDeRefus(refusPersonneNePeutTenter(AGILITE)));
      if (!detect?.success) {
        const impact = resolveRiverImpact(peril.onHit, rng);
        damageHull(impact.hullDamage);
        if (impact.echoue) insert.push(...applyEchouageSteps(get, set, step.id, j));
        if (impact.holed) insert.push(...applyBoatCritical(get, set, coque, 'coque', (l) => j.push(...l), rng, step.id)); // Critique coque = percée (l.88)
      }
    }
  }
  return { applique: j, insert: insert.length ? insert : undefined };
}

/** MSRC 7 l.99 ; LDB 12 l.148. */
const ECHOUAGE_DIFFICULTY: Difficulty = 'intermediaire';
/** Le Test de renflouage. MSRC 7 l.99 */
const FORCE_DE_RENFLOUAGE: TestDesigne = { characteristic: 'force' };

/** Pénalité du renflouage, dérivée au jet de `strandingPenalty` : l'Enc propre du bateau et celle de la cargaison des
 *  porteurs du groupe (`partyCargoTotalEnc`). MSRC 7 l.99 ; MSRC 07 l.172-182 */
function echouagePenalty(get: Get): ModLine | null {
  const etat = get();
  const coque = etat.travelPlan!.vehicle!;
  const bateau = entreeDe('vehicles', coque.creatureId, etat.catalogue)?.enc ?? 0;
  return strandingPenaltyLine(bateau, partyCargoTotalEnc(etat, etat.catalogue), RULE_REF['navigation-echouage']);
}

/** Le Test de Force qui renfloue le bateau échoué, après l'étape `idPrefix` ; `undefined` si personne ne peut le tenter.
 *  MSRC 7 l.99 */
function etapeDeRenflouage(get: Get, idPrefix: string): BuiltCascadeStep | undefined {
  const { party, catalogue } = get();
  const penalite = echouagePenalty(get);
  return monoStep({
    id: `${idPrefix}-echouage`, kind: 'fleuveEchouageForce', icon: 'voyage/reparer',
    label: t('step.riverEchouage'), difficulty: ECHOUAGE_DIFFICULTY,
    groupe: { membres: party }, test: FORCE_DE_RENFLOUAGE, ...(penalite ? { ligne: { surLaCible: [penalite] } } : {}),
    stake: stakeRef('voyage', 'fleuve-renflouage', undefined, catalogue),
  }, catalogue);
}

/** Le bateau S'ÉCHOUE : ses Dégâts de coque, l'État échoué, puis le Test de Force qui le renfloue. MSRC 7 l.97-99 */
function applyEchouageSteps(get: Get, set: Set, idPrefix: string, j: EntreeDuJournal[]): BuiltCascadeStep[] {
  const source = { libelle: t('fleuve.sourceEchouage') };
  j.push(...damageVesselHull(get, set, get().travelPlan!.vehicle!, echouageDamage(get().catalogue), { label: source.libelle }));
  j.push(...etatDuBateau(get, set, (coque, cat) => poserLEtat(coque, ECHOUE, 1, cat, { source })));
  const st = etapeDeRenflouage(get, idPrefix);
  return st ? [st] : [];
}

function cloreLeNaufrage(get: Get, set: Set): void {
  set({ travelPlan: null });
  log(get, set, [entreeDeJalon({ flux: 'voyage', moment: 'naufrage' })]);
}

/** LDB 20 l.206 ; MDG 14 l.208 */
function finishRiverDay(get: Get, set: Set, jour: TravelRecapDay): void {
  const plan = get().travelPlan!;
  const river = plan.river!;

  // Naufrage : voyage perdu.
  if (aCoule(get)) {
    const steps = avancerLeTrajet(get, set, MINUTES_PER_DAY, 'naufrage');
    if (!steps.length) return cloreLeNaufrage(get, set);
    set({ travelPlan: { ...get().travelPlan!, river: { ...river, pendingFinish: { etape: 'contagion', jour } } } });
    jouerLaJournee(get, set, steps, { title: t('fleuve.titreDeLaJournee'), purpose: 'riverExposure' }, traverseeCommandee(get()));
    return;
  }

  // MSRC 07 l.21
  const nextForce = tickRiverWindDay(river.windForce, battleRng(), get().catalogue);
  const kmDone = jour.kmTo;
  const arrived = plan.km - kmDone < 1e-9;
  // Arrivée après une journée complète, sinon halte au crépuscule. La nuit de halte garde
  // son repas avant l’entretien. Un minuit déjà franchi en navigation se joue à bord en 5e.
  const minutes = arrived ? MINUTES_PER_DAY : minutesUntilNext(get().gameTime, duskMinute(get().catalogue));
  const steps = avancerLeTrajet(get, set, minutes, 'fleuve');
  set({
    travelPlan: {
      ...get().travelPlan!, kmDone,
      river: {
        ...river, windForce: nextForce, daysAfloat: river.daysAfloat + 1,
        pendingFinish: { etape: 'contagion', jour },
      },
    },
  });

  if (steps.length) {
    jouerLaJournee(get, set, steps, { title: t('fleuve.titreDeLaJournee'), purpose: 'riverExposure' }, traverseeCommandee(get()));
  } else {
    continueRiverDayAfterExposure(get, set);
  }
}

/** `reparationTemporaireFluviale` du bateau de la route, tant qu'il flotte. MSRC 7 l.117 */
function reparationTemporaireDuBateau(get: Get, apres: string): BuiltCascadeStep | undefined {
  const plan = get().travelPlan;
  if (!plan?.vehicle || aCoule(get)) return undefined;
  return reparationTemporaireFluviale(get, plan.vehicle, apres);
}

/** Les Tests de Navigation du barreur. MSRC 7 l.117 */
const NAVIGATION_DU_BARREUR: ReadonlySet<string> = new Set([
  'fleuveNavigation', 'fleuveVirementDeBord', 'fleuveChavirage', 'fleuveRedressement', 'fleuveGreement', 'fleuvePerilNavigation',
] satisfies (typeof GENRES_D_ETAPE)[number][]);

/** Chaque applier du module, suivi du Test d'Endurance du bateau tenu par une réparation temporaire quand il joue un
 *  Test de Navigation du barreur (règle maison `fleuve-reparation-temporaire-navigation`) ou inflige des Dégâts à
 *  la coque (règle maison `fleuve-reparation-temporaire-degats`) ; un seul Test par étape, et seulement si la réparation
 *  tenait déjà avant l'étape. MSRC 7 l.117 */
function suiviDeLaReparationTemporaire(appliers: PartDeTable<'appliers', typeof GENRES_D_ETAPE>): PartDeTable<'appliers', typeof GENRES_D_ETAPE> {
  const suivi = (kind: string, applier: CascadeApplier): CascadeApplier => (get, set, step, hero, ctx) => {
    const coque = get().travelPlan?.vehicle;
    const tenait = !!coque && reparationTemporaireTient(coque, get().catalogue);
    const avant = coque?.wounds.current;
    const issue = applier(get, set, step, hero, ctx);
    const { catalogue, travelPlan } = get();
    const apres = travelPlan?.vehicle?.wounds.current;
    const declenche = tenait && ((!!step.result && NAVIGATION_DU_BARREUR.has(kind) && regle('fleuve-reparation-temporaire-navigation', catalogue))
      || (avant !== undefined && apres !== undefined && apres < avant && regle('fleuve-reparation-temporaire-degats', catalogue)));
    const suite = declenche ? reparationTemporaireDuBateau(get, step.id) : undefined;
    return suite ? { ...issue, insert: [...(issue?.insert ?? []), suite] } : issue;
  };
  return Object.fromEntries(Object.entries(appliers).map(([kind, applier]) => [kind, suivi(kind, applier)])) as PartDeTable<'appliers', typeof GENRES_D_ETAPE>;
}

/** Les genres d'étape que ce module déclare (table `appliers`). */
export const GENRES_D_ETAPE = [
  RIVER_EXPOSURE_KIND, 'fleuveReparationDeCommande', 'fleuveNavigation', 'fleuveVirementDeBord', 'fleuveChavirage', 'fleuveRedressement',
  'fleuveGreement', 'fleuveTestDePeril', 'fleuveChoixDObstacle', 'fleuvePerilNavigation', 'fleuveReparationDeBreche',
  'fleuveDetectionDePeril', 'fleuveEchouageForce', 'fleuve-reparation-temporaire',
] as const;

const APPLIERS = {
  [RIVER_EXPOSURE_KIND]: (get, _set, step) => {
    if (!step.result) return {};
    if (!step.result.success) return {};
    const mode = step.meta?.exposureMode as import('../data').WaterExposureMode;
    const source = step.meta?.exposureSource as string | undefined;
    return { insert: etapesDExpositionHydrique(effectTargets(get(), 'groupe'), { mode, source }, 'fleuveExposition', get().catalogue) };
  },
  /** Réparation du gréement/avirons (l.78-82 / note 5) : Test de Métier réussi → rend le contrôle. */
  fleuveReparationDeCommande: (get, set, step) => {
    if (!step.result?.success) return;
    const source = { libelle: t('step.riverRepair') };
    return { applique: etatDuBateau(get, set, (coque, cat) => [DERIVE, HORS_DE_CONTROLE].flatMap((id) =>
      (hasCondition(coque, id, cat) ? retirerLEtat(coque, id, 'tous', cat, source) : []))) };
  },
  /** Navigation de l'étape (l.15) : perte de contrôle (échec non rattrapé par Savoir) → dérive. */
  fleuveNavigation: (get, set, step, hero) => {
    if (!step.result) return;
    const savoir = savoirDuBarreur(get, hero);
    const kept = riverControlKept(step.result.success, step.result.sl, savoir);
    if (!kept) patchDay(get, set, { forceDrift: true });
    const savoirNote = savoir > 0 ? t('fleuve.fragmentDeSavoir', { n: savoir }) : '';
    return { applique: [ligneDeTexte(t('fleuve.ligneDeNavigation', { who: nomDe(garanti(hero, step.actorId, 'pilote')), savoir: savoirNote, issue: controlLabel(kept, step.result.success) }), { ton: step.result.success ? 'reussite' : kept ? 'neutre' : 'echec' })] };
  },
  /** Louvoyage (note 3, l.39) : le +% de vent n'est acquis qu'avec un Test réussi. */
  fleuveVirementDeBord: (get, set, step, hero) => {
    if (!step.result) return;
    const savoir = savoirDuBarreur(get, hero);
    const ok = step.result.success || (savoir > 0 && step.result.sl + savoir >= 0);
    const pourcentageDuVent = get().travelPlan?.river?.day?.pourcentageDuVent ?? 0;
    if (!ok) {
      patchDay(get, set, { pourcentageDuVent: 0 });
      return;
    }
    return { applique: [ligneDeTexte(t('fleuve.louvoyageReussi', { pct: pourcentageDuVent }), { ton: 'reussite' })] };
  },
  /** Chavirage (note 4, l.40) : voile retirée à temps → dérive ; sinon le redressement s'ouvre Round par
   *  Round (une étape INFLUENÇABLE par Round, jusqu'à BE Rounds) ou le bateau coule. Le bateau ne fait au
   *  mieux que DÉRIVER ce jour → `forceDrift`. */
  fleuveChavirage: (get, set, step) => {
    if (!step.result) return;
    patchDay(get, set, { forceDrift: true });
    if (step.result.success) return;
    const be = capsizeSinkTurns(effectiveChar(get().travelPlan!.vehicle!, 'endurance', get().catalogue));
    const chavire = etatDuBateau(get, set, (coque, cat) => poserLEtat(coque, CHAVIRE, 1, cat, { source: { libelle: t('step.fleuveChavirage') } }));
    return redresserOuCouler(get, set, step, 0, be, chavire);
  },
  /** Redressement d'un bateau renversé, UN Round = UNE étape (note 4, l.40) : réussi → le bateau est
   *  redressé ; échoué → le Round suivant s'insère tant qu'il en reste (BE), sinon le bateau coule. */
  fleuveRedressement: (get, set, step, hero) => {
    if (!step.result) return;
    const round = Number(step.meta?.rightRound ?? 0);
    const be = Number(step.meta?.rightRounds ?? 1);
    // MSRC 7 l.13
    if (riverControlKept(step.result.success, step.result.sl, savoirDuBarreur(get, hero))) {
      return { applique: etatDuBateau(get, set, (coque, cat) => retirerLEtat(coque, CHAVIRE, 'tous', cat, { libelle: t('step.fleuveRedressement') })) };
    }
    return redresserOuCouler(get, set, { ...step, id: step.id.replace(/-right-\d+$/, '') }, round + 1, be,
      round + 1 < be ? [ligneDeTexte(t('fleuve.resteSurLeFlanc', { n: round + 1, be }), { ton: 'echec' })] : []);
  },
  /** Gréement en péril (note 5, l.41) : Test raté → Critique au gréement + dérive hors de contrôle. */
  fleuveGreement: (get, set, step) => {
    if (!step.result) return;
    if (step.result.success) return;
    const j: EntreeDuJournal[] = [];
    const insert = applyBoatCritical(get, set, get().travelPlan!.vehicle!, 'greement', (l) => j.push(...l), battleRng(), step.id);
    j.push(...perdreLeControle(get, set));
    patchDay(get, set, { forceDrift: true });
    return { applique: j, insert: insert.length ? insert : undefined };
  },
  /** VÉRIFICATION d'occurrence d'un péril (l.119-166) : tire la CHANCE (d100, MÊME position RNG qu'inline —
   *  un d100 par péril, AVANT le Test d'évitement). Péril survenu à Test de Navigation (Débris) → INSÈRE une
   *  étape-jet d'évitement INFLUENÇABLE (`fleuvePerilNavigation`) ; kinds sans jet joueur (`detect`/`obstacle`)
   *  résolus inline ici (mêmes sous-jets, même ordre). Coulé → sauté sans d100 (parité : inline `break`). */
  fleuveTestDePeril: (get, set, step, _hero, ctx) => {
    const rng = battleRng();
    // MSRC 7 l.136
    const timonierId = ctx.steps.find((s) => s.kind === 'fleuveNavigation')?.actorId;
    const timonier = get().party.find((h) => h.id === timonierId);
    if (aCoule(get)) return; // coulé → péril sauté (parité : inline `break`, aucun d100)
    const perilId = String(step.meta?.perilId ?? '');
    const chancePct = Number(step.meta?.chancePct ?? 0);
    const { catalogue } = get();
    const peril = findRiverPeril(perilId, catalogue);
    if (!peril) return;
    // Rejeu POST-POSE de la chance du péril : l'étape `fleuveTestDePeril` est déjà posée, ce dé en est la
    // conséquence — porte du canal (`deMonde`), un dé par péril (même position RNG qu'inline).
    if (deMonde(rng) > Math.max(0, Math.min(100, chancePct))) return;
    if (peril.kind === 'navigation') {
      // MSRC 07 l.125
      // Les malus de dérive/hors-contrôle voyagent en drapeaux sérialisables et redeviennent des chips NOMMÉES (`navPenaltyMods`).
      // Un péril à Test PORTE sa conséquence (`onFail`, exigée par le schéma de `river-perils`) : sans
      // elle, il n'y a rien à mettre en jeu, donc pas de jet à ouvrir — la conséquence se résout seule.
      const onFail = peril.onFail;
      if (!onFail) return resolveRiverPerilConsequence(get, set, peril, { ...step, result: null }, rng);
      const st = etapeDeBarre(get, {
        id: `${step.id}-nav`, kind: 'fleuvePerilNavigation', icon: 'nautique/bois-flottant', label: stepDetail(dataLabel(peril.label), t('step.evitement')),
        difficulty: navBaseDifficulty(catalogue),
        surLaCible: navPenaltyMods({ derive: !!step.meta?.navDerive, horsDeControle: !!step.meta?.navHorsDeControle }, catalogue),
        stake: stakeRef('voyage', 'fleuve-peril-evitement', { values: { hits: onFail.hullHits, damagePerHit: onFail.damagePerHit } }, catalogue),
        contexte: 'perilDesEaux', // Test d'évitement d'un péril de rivière : LDB 10 l.966
        meta: { perilId },
      });
      return st ? { insert: [st] } : resolveRiverPerilConsequence(get, set, peril, { ...step, result: null }, rng);
    }
    if (peril.kind === 'obstacle' && peril.obstacle) {
      // Barrage (l.128) : CHOIX joueur — forcer au bélier (Dégâts à la coque) OU déblayer à la main (temps,
      // coque intacte). L'Endurance/les Blessures du barrage sont tirées ici pour la lisibilité du choix.
      const b = rollBarrage(peril.obstacle, rng);
      // PORTEUR de la décision : le timonier du jour, sinon celui qui la mettrait en œuvre
      // (Force soutenue — bélier comme déblaiement), sinon le premier vivant. La porte de choix exige un
      // porteur : sans lui la fenêtre échoit au siège du monde, qui trancherait pour un autre siège.
      const decideur = timonier?.id
        ?? testeurDOffice({ membres: get().party, sansSoutien: true }, { characteristic: 'force' }, 'decideur', catalogue)?.actor.id
        ?? get().party.find((h) => !h.dead)?.id ?? '';
      const st = choiceStep({
        id: `${step.id}-obstacle`, kind: 'fleuveChoixDObstacle', actorId: decideur, icon: 'interface/attention',
        label: stepDetail(stepPrecision(dataLabel(peril.label), t('step.obstacleStats', { endurance: b.endurance, blessures: b.wounds })), t('step.forcerOuDeblayer')),
        options: [
          { key: 'deblayer', label: t('opt.deblayer'), detail: t('fleuve.detailDuDeblayage') },
          { key: 'forcer', label: t('opt.forcerBelier'), detail: t('fleuve.detailDuBelier', { dmg: peril.obstacle.ramDamage }) },
        ],
        meta: { perilId },
      });
      return st ? { insert: [st] } : undefined;
    }
    // detect : jet de détection GATÉ (#270, conducteur JOUEUR → étape insérée `fleuveDetectionDePeril` ; sinon
    // résolution inline, sous-jets dans le même ordre qu'inline).
    return resolveRiverPerilConsequence(get, set, peril, { ...step, result: null }, rng, timonier);
  },
  /** CHOIX au barrage (l.128) : forcer au bélier (+ramDamage à la coque) ou déblayer à la main (3d10 objets
   *  × 4d10 Enc, coque INTACTE, le halage ampute la progression du jour via `dayAgilityFactor`). */
  fleuveChoixDObstacle: (get, set, step) => {
    const peril = findRiverPeril(String(step.meta?.perilId ?? ''), get().catalogue);
    if (!peril?.obstacle) return;
    const coque = get().travelPlan!.vehicle!;
    if (step.chosen === 'forcer') {
      return { applique: damageVesselHull(get, set, coque, peril.obstacle.ramDamage, { label: peril.label }) };
    }
    if (!peril.clear) return { applique: [entreeDeGeste(null, { verbe: 'deblayer', obstacle: { category: 'riverPerils', id: peril.id } })] };
    const c = rollBarrageClearing(peril.clear, battleRng());
    const workDay = baseHoursPerDay(get().worldMap as WorldMap);
    const factor = workDay > 0 ? Math.max(0, 1 - c.hours / workDay) : 1;
    const prev = get().travelPlan?.river?.dayAgilityFactor ?? 1;
    set({ travelPlan: { ...get().travelPlan!, river: { ...get().travelPlan!.river!, dayAgilityFactor: prev * factor } } });
    return { applique: [ligneDeTexte(t('fleuve.deblaye', { peril: peril.label, objects: c.objects, enc: c.enc, hours: c.hours, pct: Math.round((1 - factor) * 100) }))] };
  },
  /** Évitement INFLUENÇABLE d'un péril à Test de Navigation (Débris, l.125) : le jet (`step.result`) décide
   *  de la collision → Dégâts à la coque via la conséquence commune. */
  fleuvePerilNavigation: (get, set, step) => {
    const peril = findRiverPeril(String(step.meta?.perilId ?? ''), get().catalogue);
    if (!peril) return;
    return resolveRiverPerilConsequence(get, set, peril, step, battleRng());
  },
  /** Réparation d'urgence INFLUENÇABLE d'une coque PERCÉE (#270, Métier) — succès = voie d'eau colmatée
   *  (+1d10 Blessures de coque, l.116) ; échec = le bateau sombre (l.103). */
  fleuveReparationDeBreche: (get, set, step) => {
    if (!step.result) return;
    // MSRC 7 l.103
    if (!step.result.success) return { applique: sinkBoat(get, set, { libelle: t('fleuve.naufrageParVoieDEau') }) };
    const coque = get().travelPlan!.vehicle!;
    const healed = Math.min(coque.wounds.max - coque.wounds.current, tirer(navigationFluviale(get().catalogue).temporaryRepair.woundsPerRepair, battleRng()));
    const source = { libelle: t('step.fleuveReparationDeBreche') };
    return { applique: [
      ...healVesselHull(get, set, coque, healed, { label: source.libelle }),
      ...etatDuBateau(get, set, (c, cat) => retirerLEtat(c, VOIE_D_EAU, 1, cat, source)),
      ...poserLaReparationTemporaire(get, set, source), // MSRC 7 l.117
    ] };
  },
  /** Détection INFLUENÇABLE d'un péril « detect » (Rochers/eaux peu profondes, l.136, Agilité — #270) —
   *  sans la Compétence de Navigation (auto-succès résolu AVANT l'insertion, cf. `resolveRiverPerilConsequence`).
   *  Échec → impact (Dégâts fixes, chances de percée/échouage, MÊME conséquence que le chemin inline). */
  fleuveDetectionDePeril: (get, set, step) => {
    const peril = findRiverPeril(String(step.meta?.perilId ?? ''), get().catalogue);
    if (!step.result || !peril?.onHit) return;
    if (step.result.success) return;
    const j: EntreeDuJournal[] = [];
    const rng = battleRng();
    const impact = resolveRiverImpact(peril.onHit, rng);
    const plan = get().travelPlan!;
    const coque = plan.vehicle!;
    j.push(...damageVesselHull(get, set, coque, impact.hullDamage, { label: peril.label }));
    const insert: BuiltCascadeStep[] = [];
    if (impact.echoue) insert.push(...applyEchouageSteps(get, set, step.id, j));
    if (impact.holed) insert.push(...applyBoatCritical(get, set, coque, 'coque', (l) => j.push(...l), rng, step.id));
    return { applique: j, insert: insert.length ? insert : undefined };
  },
  /** Renflouage (Force) : la réussite remet le bateau à flot. MSRC 7 l.99 */
  fleuveEchouageForce: (get, set, step) => {
    if (!step.result?.success) return;
    return { applique: etatDuBateau(get, set, (coque, cat) => retirerLEtat(coque, ECHOUE, 'tous', cat, { libelle: t('step.riverEchouage') })) };
  },
  'fleuve-reparation-temporaire': (get, set, step) => appliquerLaReparationTemporaire(get, set, step, navigationFluviale(get().catalogue).temporaryRepair.failDamage),
} satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>;

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = { appliers: suiviDeLaReparationTemporaire(APPLIERS) } satisfies FragmentDeTables;
