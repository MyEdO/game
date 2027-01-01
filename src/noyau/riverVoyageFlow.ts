/**
 * VOYAGE FLUVIAL jour par jour (**Mort sur le Reik — Compagnon, ch.5** « Navigation fluviale », cité
 * `MSRC 7 l.<ligne>`) — la descente d'un fleuve en barge, JOUÉE au lieu d'être un simple transport payant.
 *
 * RÉUTILISATION (pas de duplication de la machinerie de voyage) : ce flux est le PENDANT FLUVIAL de
 * `voyageEnMer/` (mer, MDG). Comme lui, il s'appuie sur la machinerie de voyage EXISTANTE — halte de nuit
 * (`ouvrirLeRepos`), entretien quotidien (`runDailyUpkeep`), coque de trajet PERSISTÉE au coup par coup
 * (`damageVesselHull`/`healVesselHull`, #296 — SOURCE UNIQUE `vessel.wounds`), récap du jour
 * (`TravelRecapDay`) — et n'écrit QUE la résolution navale du jour. Il ne réimplémente ni la boucle de
 * nuit, ni l'entretien, ni la persistance.
 *
 * DISTINCT de la mer (choix de fidélité, pas de raccourci) : MSRC 26-32 est un système PROPRE, plus simple que
 * MDG. Le Test de Navigation fluvial (l.11-15, `barreDuJour`) n'est PAS un Test d'équipage MDG (rôles multiples,
 * Moral, rôle essentiel doublé, manque de bras : rien de tout cela dans MSRC). Chaque Test, Soutien compris (LDB 12),
 * remonté dans le récap de la halte de nuit, comme les jets de bord du voyage maritime. La table des vents,
 * le chavirage et les Critiques de bateau sont propres au fleuve (`engine/riverNavigation.ts`).
 *
 * EXPOSITION HYDRIQUE (MSRC 53 l.5-9, MSRC 54 l.3-5) : un tirage d'auteur par étape (`MapRoute.riverExposure`) pose le
 * Test d'Exposition par la couture de l'Effet de scène (`effets/exposition.openWaterExposure`), sous le `kind`
 * propre à la descente (`fleuveExposition`) ; tables hydriques : `engine/waterExposure.ts`.
 */
import { entreeDe, regle, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { avecLaRouteFinie, navireAmarreAilleurs } from './compagnies';
import type { IdDeLieu } from '../lib/idDeLieu';
import type { IconId } from '../data/schemas/icons';
import type { PlayerText } from '../i18n/playerText';
import { minutesUntilNext, duskMinute, MINUTES_PER_DAY } from '../engine/clock';
import { formatDice } from '../engine/dice';
import { effectTargets } from './effets/cibles';
import { etapesDExpositionHydrique } from './effets/exposition';
import { ouvrirLeRepos, placesOfKind, routeLieu } from './restFlow';
import { auCourant, sensDuCourant } from './courantDeRiviere';
import { calfatee, etatsAReparer, mouvementForceALaRame, riverNavSkill, riverPropulsion } from './propulsionDeRiviere';
import { etapeDeLaRameForcee, RAME_FORCEE } from './rameForcee';
import { kmDeLaRoute } from './mesureDesRoutes';
import { designeLeLieu, estBateauFluvial, placeById, type MapPlace, type MapRoute, type WorldMap } from './worldMap';
import { estLeNavireDeCampagne, lierLaCoqueDeCampagne } from './monde/coqueDeCampagne';
import { COQUE_PERCEE, damageVesselHull, healVesselHull, VOIE_D_EAU, aCoule, persistHullWounds, rechargerLesAvariesDuNavire } from './voyageEnMer/coque';
import {
  reparationTemporaireFluviale,
  reparationTemporaireTient,
  appliquerLaReparationTemporaire,
  poserLaReparationTemporaire,
} from './voyageEnMer/reparationTemporaire';
import { estUnAeronef } from '../engine/airNavigation';
import { quitterLeTrajet } from './finDuTrajet';
import { buildAuthorPerilSteps } from './authorPerils';
import { maladiesAuDepart } from './voyageursDuTrajet';
import {
  avancerLeTrajet,
  baseHoursPerDay,
  finishRecap,
  segmentDuVoyage,
  stepRecapLines,
  PERIL_DIFFERE,
} from './travelFlow';
import { arriverAuTerme, soignerALArrivee } from './arriveeDuVoyage';
import type { TravelPlan, TravelRecapDay } from './travelFlow';
import type { TravelMode } from '../engine/travel';
import { vehicleCombatant } from '../engine/vehicle';
import { propulsionsDuNavire } from '../engine/shipBuild';
import { ligneDeSurcharge, premiereVoie, procedureDeLaVoie } from '../engine/coque';
import { navalMoveMod } from '../engine/navalTraits';
import type { RefDesignee } from '../data/schemas/grammaire/ref';
import { competenceCouverte } from '../data/schemas/catalogue/ids';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { stakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import type { StakeRef } from '../data';
import { surchargeDuBateau, faitsDeCargaison, partyCargoTotalEnc, nomDuNavire } from './carriers';
import { membreAuTest, peutTenter, possesses, refusPersonneNePeutTenter, type TestDesigne, type VoieDuTest } from '../engine/skills';
import { hasCondition, stacks, poserLEtat, retirerLEtat } from '../engine/conditions';
import { aUneDuree } from '../engine/dureeDesEtats';
import type { ModLine } from '../engine/combat';
import { RULE_REF } from '../engine/ruleRefs';
import { strandingPenaltyLine } from '../engine/seaPerils';
import { bonus, effectiveChar } from '../engine/characteristics';
import { faitsDuMouvement, payFromGroup, bourseDeLaCotisation } from './bourseFlow';
import { cargoTotalEnc, gaterLesLotsNonEtanches } from '../engine/cargo';
import {
  riverForces, riverWindEffect, type RiverWindEffect, drDuSavoirFluvial,
  barreurSansVoileDe, ralentissementSansVoile, riverDayKm, riverDriftKm, navPenaltyMods, pourcentageDeDerive,
  driftNavPenalty, horsDeControleDe,
  capsizeRightDifficulty, capsizeRightCumulative, capsizeSinkTurns, holeSinkMinutes, findRiverPeril,
  heuresDeDeblaiement, echouageDamage, navBaseDifficulty, tackDifficulty,
  chavirageDe, navigationFluviale, ecluseDuFleuve, palierDeLEcluse, degatsALaPorte, type RiverPerilDef, type SensDuCourant,
} from '../engine/riverNavigation';
import type { RiverWindDirId } from '../data/schemas/defs/voyage/river-navigation';
import { type Combatant, type ContexteDeTest, type Difficulty, type LigneDeDR, type NavalTraitRef, type VehicleData } from '../engine/types';
import { accueilDuMonde, jouerLaJournee, pushStep, type CascadeApplier } from './cascade';
import { checkPartyWiped } from './partyWipe';
import { beginShipwreck } from './shipwreck';
import {
  composeRollLabel,
  monoStep,
  choiceStep,
  dieStep,
  coutureStep,
  displayStep,
  idDansLaSequence,
  pousseSi,
  testeurPrevu,
  worldStep,
  type GroupeDuTest,
} from './rollSeam';
import { etapeDeRencontre, rencontresDeDescente, tablesNommees } from './rencontresDeVoyage';
import { etapesDuTrajet } from './etapesDuTrajet';
import { marcheursDe } from './voyageursDuTrajet';
import type { BuiltCascadeStep } from './stepBrand';
import { equipageApte } from './monde/combatants';
import { garanti } from '../lib/garanti';
import { findTableEntry } from '../engine/tables';
import { DEFAULT_VOYAGE_ORDERS, type VoyageCadence, type VoyageOrders } from './voyageCadence';
import type { CascadeStep, PendingCascade } from './pendings/cascade';
import type { CascadeStepMeta } from './pendings/etape';
import type { Get, Set } from './flowTypes';
import { dataLabel } from '../data/schemas/dataLabel';
import { t } from '../i18n';
import {
  drDuCritiqueDeNavire,
  mApresAvarie,
  avarieDeLaPropulsion,
  opsDuCritiqueDeNavire,
  navigationSousSesEtats,
  lignesDeLaBarre,
} from '../engine/shipCritical';
import { apresLaReparation } from '../engine/critiquesAuRegistre';
import { ouvrirLesCritiques, type FileDeCritiques } from './critiqueDeNavire';
import { palierDuJet } from '../engine/tests';
import { DIRECTION_DU_VENT, etapesDuVent, FORCE_DU_VENT, tablesDuVent, VENT_DU_FLEUVE, ventDuJour } from './ventDuFleuve';
import { forceDuJour } from './ventVariable';
import { stepDetail, stepPrecision } from './rollSeam';
import type { FragmentDeTables, GenreDEtape, PartDeTable } from './tablesPosees';
import type { Jeu } from './etat';
import { nomDe } from '../engine/nom';
import { talentQuiDispense } from '../engine/talentsPossedes';
import { conditionsTenues } from './soldeDuJet';
import {
  entreeDeCompte,
  entreeDeDonnee,
  entreeDeGeste,
  entreeDeJalon,
  entreeDeRefus,
  entreeDeSansObjet,
  type EntreeDuJournal,
  type SourceDuFait,
} from '../engine/journal';
import { type Applique } from '../engine/faits';
import { fromBrass, toBrass } from '../engine/money';
import { entrepris } from './gardesDuTest';
import { accompagneALaBarre, TEST_DE_BARRE } from './testDeBarre';

/** SPÉCIALISATIONS de Métier lues par la réparation de bateau (MSRC 30 l.3-13) — ids STABLES de
 *  `skills.json`, JAMAIS des libellés : `testValue` compare `s.spec === spec` à l'ID que porte
 *  l'instance (`SkillInstance.spec`), donc un libellé ne matche AUCUN personnage et le jaugerait à sa
 *  caractéristique nue (#1341). Le texte affiché se dérive de l'id par `specLabel`. */
const SPEC = { constructionBateaux: 'construction-de-bateaux', charpentier: 'charpentier' } as const;

/** État FLUVIAL d'un TravelPlan (route `river`) — persiste avec le plan. */
export interface RiverVoyageState {
  /** Ordre du départ : forcer la rame chaque jour (`etapeDeLaRameForcee`). CRB 032 l.69 */
  rameForcee?: true;
  /** Force du vent du jour et sa direction relative, tirées à l'aube (`etapesDuVent`) : absentes avant la première.
   *  MSRC 28 l.5 */
  windForce?: string;
  windDir?: RiverWindDirId;
  /** La journée de `windForce` est close : la prochaine aube la met à jour. */
  ventDu?: true;
  daysAfloat: number;
  /** CONTEXTE TRANSITOIRE du jour EN COURS (posé par `buildRiverDayCascade`, lu et effacé par
   *  `continueRiverDayAfterCascade`) : les entrées de vitesse de la journée que le calcul de km lit
   *  à la clôture de la cascade du jour. Aucune règle propre : les variables du jour
   *  (baseKm/pourcentageDuVent/drift) y sont mises de côté pour être relues après les jets
   *  influençables. Jamais persisté au-delà d'une journée. */
  day?: RiverDayContext;
  /** Les heures de route que le bateau doit encore à un barrage ou à une écluse (`perdreDesHeures`) : la journée close en
   *  solde les siennes, le reste passe aux suivantes. MSRC 31 l.11 ; MSRC 24 l.25 */
  heuresDues?: number;
  /** Les écluses de la route déjà franchies (`MapRoute.ecluses`). MSRC 24 l.5-7 */
  eclusesFranchies?: number;
  /** Les Blessures que le bateau a coûtées à la porte de l'écluse en cours, et celles qu'elle a. MSRC 24 l.25 */
  porteAbimee?: number;
  blessuresDeLaPorte?: number;
  /** La journée close, figée pendant l'Exposition hydrique (`exposition`) puis pendant les Tests de Contraction
   *  (`contagion`) : chaque cascade close du jour y verse ses lignes (`stepRecapLines`). */
  pendingFinish?: { etape: 'exposition' | 'contagion'; jour: TravelRecapDay };
}

/** Instantané d'un jour fluvial clos (#4574) : le vent du jour (MSRC 28 l.5), sa part de vitesse ou la dérive qui a
 *  fait ses km, et le barreur ou le réparateur de gréement qui ont manqué. */
export interface RiverRecapChrome {
  vent: { force: string; direction: RiverWindDirId };
  pourcentageDuVent: number;
  derive: boolean;
  sansBarreur?: true;
  sansReparateur?: true;
  /** Le bateau a passé la journée échoué. MSRC 29 l.55 */
  echoue?: true;
  /** L'arrêt du moteur : ses minutes, et les km qu'il a coûtés au jour. MSRC 39 l.248-258 */
  panne?: { minutes: number; perdus: number };
}

/** Entrées de VITESSE d'une journée fluviale, figées au build de la cascade du jour (vent) et
 *  complétées par les appliers (dérive de perte de contrôle, louvoyage manqué → pourcentageDuVent annulé).
 *  Le km final : `kmDuJour`. */
export interface RiverDayContext {
  baseKm: number;
  /** Les km d'une journée à sa vitesse normale, sans courant ni vent, et le sens où le courant l'emporte : ce que lit la dérive
   *  (`kmDeDerive`). MSRC 28 l.22 */
  kmEnEauMorte: number;
  sens?: SensDuCourant;
  /** Les km que la rame forcée ajoute à `baseKm`, hors dérive. CRB 032 l.69 */
  kmForces?: number;
  /** % de vitesse du vent (Tableau des vents) — annulé par un louvoyage manqué (`fleuveVirementDeBord`). */
  pourcentageDuVent: number;
  /** Dérive DÉJÀ certaine à l'ouverture (Calme/hors de contrôle/gréement brisé) — les appliers la
   *  forcent aussi (perte de contrôle, chavirage, gréement en péril). */
  forceDrift: boolean;
  /** Personne ne peut tenter la Navigation du jour, ni l'Agilité qui la remplace à la voile. LDB 09 l.30 ; MSRC 27 l.11 */
  sansBarreur?: true;
  /** % de vitesse que perd le jour sous un barreur sans Voile, son Agilité manquée. MSRC 27 l.11 */
  ralentissement?: number;
  /** Le héros qui a tenu la Navigation du jour. MSRC 31 l.19 */
  timonier?: string;
  /** Gréement ou avirons brisés sans personne pour les réparer. MSRC 29 l.35-39 */
  sansReparateur?: true;
}

const log = (get: Get, _set: Set, lines: EntreeDuJournal[]) => {
  if (lines.length) get().ecrireAuJournal(lines);
};

/** Coque de campagne (Blessures persistées, #30) ou coque du mode choisi, sur la voie `voie` (MSRC 32 l.21-27). */
function riverHull(vessel: Jeu['vessel'], ficheDeRoute: VehicleData, voie: string | undefined, cat: Catalogue): Combatant | null {
  const ficheDeCampagne = vessel && entreeDe('vehicles', vessel.vehicleId, cat);
  const profilDeCampagne = ficheDeCampagne?.ship && ficheDeCampagne.hull ? ficheDeCampagne : undefined;
  const navire = profilDeCampagne ? vessel : undefined;
  const coque = vehicleCombatant(profilDeCampagne ?? ficheDeRoute, navire?.uid, voie, cat);
  if (!coque) return null;
  coque.camp = 'groupe';
  if (navire) {
    lierLaCoqueDeCampagne(coque, navire);
    coque.label = nomDuNavire(navire, cat);
    rechargerLesAvariesDuNavire(coque, navire, cat);
    coque.upgrades = navire.upgrades ? [...navire.upgrades] : undefined;
  }
  return coque;
}

/** Un « batelier » : un PJ vivant qui a augmenté la `competence` de Navigation du bateau (MSRC 27 l.5-11),
 *  Spécialisation sœur comprise (`possesses`, LDB 09 l.569). Sans batelier, on paie un passeur (repli
 *  transport payant côté `partirEnVoyage`). */
export function hasBatelier(party: Combatant[], competence: RefDesignee, cat: Catalogue = catalogueDuProcessus()): boolean {
  return party.some((h) => !h.dead && aAugmente(h, competence, cat));
}

/** `c` a-t-il augmenté `competence` (LDB 09 l.30, l.569) ? PUR. */
export function aAugmente(c: Combatant, competence: RefDesignee, cat: Catalogue): boolean {
  return possesses(c, competence, cat) && (c.skills ?? []).some((s) => (competenceCouverte(competence, s, cat) || competenceCouverte({ id: competence.id }, s, cat)) && s.advances > 0);
}

/** Coque de la descente jouable avec le pilote de sa Compétence (MSRC 27 l.5-11, MSRC 29 l.31, l.47) ; sans navire à lui, le groupe
 *  embarque chez le transporteur que nomme le billet d'auteur de la route, et n'en tient pas la barre. LDB 51 l.172 */
export function coqueDeDescente(
  s: Pick<Jeu, 'party' | 'vessel' | 'compagnies' | 'compagnieDuGroupe'>,
  route: MapRoute, mode: TravelMode, cat: Catalogue = catalogueDuProcessus(),
): Combatant | null {
  if (procedureDeLaVoie(route.voie?.id, cat) !== 'fleuve' || !route.modes.includes(mode) || mode === 'pied' || mode === 'monture' || mode === 'mer') return null;
  const fiche = entreeDe('vehicles', mode, cat);
  if (!fiche?.ship || !fiche.hull) return null;
  const { vessel } = s;
  if (!vessel && route.billets?.[mode]) return null;
  const coque = riverHull((vessel && navireAmarreAilleurs(s) && estBateauFluvial(vessel, cat)) || estUnAeronef(vessel?.vehicleId, cat) ? null : vessel, fiche, route.voie?.id, cat);
  return coque && hasBatelier(s.party, riverNavSkill(coque, cat), cat) ? coque : null;
}

/** Vitesse de la descente ; propulsion bloquée, la vitesse normale dont la dérive se compte (`riverDriftKm`).
 *  MSRC 28 l.22, l.25, MSRC 32 l.21-27 ; LDB 51 l.178 ; MDG 56 l.97 ; MDG 70 l.58-66, l.97-102 ; MSRC 39 l.21. */
export function vitesseDeDescente(route: MapRoute, mode: TravelMode, coque: Combatant, cat: Catalogue = catalogueDuProcessus()): number {
  const { propulsion, m, avarie } = riverPropulsion(coque, cat);
  const { mMod } = avarieDeLaPropulsion(propulsion, { conditions: coque.conditions }, cat);
  const normale = route.speed?.[mode] ?? m + navalMoveMod(coque, cat);
  return avarie.bloque ? Math.max(0, normale + mMod) : mApresAvarie(normale, avarie);
}

export function buildRiverPlan(get: Get, routeId: string, fromPlaceId: IdDeLieu, toPlaceId: IdDeLieu, route: MapRoute, mode: TravelMode, opts: { cadence?: VoyageCadence; rythme?: number } = {}): TravelPlan | null {
  const etat = get();
  const coque = coqueDeDescente(etat, route, mode, etat.catalogue);
  if (!coque) return null;
  const orders: VoyageOrders = { cadence: opts.cadence ?? DEFAULT_VOYAGE_ORDERS.cadence };
  const km = kmDeLaRoute(etat.worldMap, route);
  // Lustria 83 l.15-16, l.131
  const etapes = regle('voyage-etapes', etat.catalogue)
    ? etapesDuTrajet(etat, { routeId, km, mode }, marcheursDe(etat, 'groupe'), undefined, riverPropulsion(coque, etat.catalogue).m) : undefined;
  return {
    routeId, fromPlaceId, toPlaceId, mode, hoursPerDay: 24, km, kmDone: 0, interrupted: false, diseasesAtStart: maladiesAuDepart(etat, 'groupe'),
    ...(etapes === undefined ? {} : { etapes }),
    orders,
    vehicle: coque,
    river: { daysAfloat: 0, ...(opts.rythme ? { rameForcee: true as const } : {}) },
  };
}

// ── Boucle jour par jour ─────────────────────────────────────────────────────────────────────────

/** Résout UNE journée de descente puis suspend sur la halte de nuit (ou arrive). Reprise au matin par
 *  `continueTravelAfterNight`. */
export function runRiverDays(get: Get, set: Set): void {
  const plan = get().travelPlan;
  if (!plan?.river || plan.interrupted || get().pendingRest || get().pendingCascade) return;
  const trajet = trajetDuPlan(get);
  if (!trajet) { quitterLeTrajet(get, set, 'groupe'); return; }
  const { route, to } = trajet;
  if (plan.river.pendingFinish) { finirLaJournee(get, set, route); return; }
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
  const nettoyes = accoste && to.amarrage ? vessel.etatsJusquAuNettoyage ?? [] : [];
  const conditions = (vessel?.conditions ?? []).filter(({ id }) => !nettoyes.includes(id));
  const nettoyage = nettoyes.flatMap((etat) => retirerLEtat(plan.vehicle!, etat, 'tous', catalogue, { libelle: t('fleuve.nettoyageDeLaCoque') }));
  set({
    travelPlan: null, ...avecLaRouteFinie(get(), get().compagnieDuGroupe, plan.routeId, get().gameTime),
    ...(accoste ? { vessel: { ...vessel, escale: to.id, ...(nettoyes.length ? { conditions: conditions.length ? conditions : undefined, etatsJusquAuNettoyage: undefined } : {}) } } : {}),
  });
  log(get, set, [entreeDeJalon({ flux: 'voyage', moment: 'arrivee', lieu: designeLeLieu(get().worldMap, to.id), eaux }), ...nettoyage, ...soignerALArrivee(get, set, 'groupe', plan.diseasesAtStart)]);
  finishRecap(get, set, segmentDuVoyage(plan, jours), 'arrived');
  arriverAuTerme(get, set, to, plan.routeId);
}

/** La barre du jour : le Test de Navigation de la coque et le groupe qui le jette, l'équipage apte. MSRC 27 l.7 */
function barreDuJour(get: Get): { test: { skill: RefDesignee }; groupe: GroupeDuTest } {
  const { party, travelPlan, catalogue } = get();
  const membres = equipageApte(party);
  const test = { skill: riverNavSkill(travelPlan?.vehicle, catalogue) };
  const rameur = riverPropulsion(travelPlan?.vehicle, catalogue).propulsion.vent === 'autres'
    ? membreAuTest(membres.filter((h) => peutTenter(h, test, catalogue)), test, 'meilleur', catalogue) : undefined;
  return { test, groupe: { membres, ...(rameur ? { impose: rameur } : {}) } };
}

/**
 * Résout UNE journée de descente en la MISE EN SCÈNE d'une CASCADE influençable (purpose `travelDay`) :
 * TOUS les jets du jour (Navigation, Louvoyage, sauvegardes vitales, évitement des
 * périls) deviennent des ÉTAPES `CascadeStep` (Lancer → Chance/Pacte/Résilience → Valider) au lieu
 * d'être auto-résolus inline. La CONSÉQUENCE de chaque étape vit dans la table `appliers`
 * fluvial (helpers PURS de `riverNavigation.ts`, zéro duplication de formule) qui mute le héros et/ou
 * la coque (`travelPlan.vehicle`) et/ou l'état fluvial. À la clôture de la cascade (`combat/clotureDeLaCascade.ts`
 * → `continueRiverDayAfterCascade`), le store calcule les km du jour à partir des résultats d'étape
 * — SEUL endroit où ils se calculent — puis enchaîne la halte de nuit ou l'arrivée.
 */
function resolveRiverDay(get: Get, set: Set, route: MapRoute): void {
  const river = garanti(get().travelPlan?.river, VENT_DU_FLEUVE, 'descente en cours');
  const steps = river.windForce === undefined || river.ventDu ? etapesDuVent(get) : ouvrirLaJournee(get, set, route);
  if (!steps.length) {
    // Aucun jet influençable (bateau coulé d'entrée, personne à la barre) : on finalise directement,
    // comme la cascade le ferait à sa clôture — défaite hors combat comprise (`checkPartyWiped`).
    if (!checkPartyWiped(get, set)) continueRiverDayAfterCascade(get, set);
    return;
  }
  // Sous les ordres du trajet (`voyageCadence.traverseeCommandee`, #91, #2545), aucun arrêt.
  jouerLaJournee(get, set, steps, { title: t('fleuve.titreDeLaJournee'), purpose: 'travelDay' }, true);
}

/** La journée s'ouvre sous son vent : l'équipage au secours de la coque quand un de ses États se combat, la réparation de ses
 *  commandes, puis les étapes du bord et l'équipage à nouveau, chacune dans l'état que laisse la précédente ; `apres` nomme
 *  celle qui vient de se jouer. MDG 68 l.24, MDG 70 l.21-25 ; MSRC 30 l.11 */
function ouvrirLaJournee(get: Get, set: Set, route: MapRoute, apres?: 'secours' | 'reparation'): BuiltCascadeStep[] {
  const { travelPlan, catalogue } = get();
  const coque = garanti(travelPlan?.vehicle, VENT_DU_FLEUVE, 'bateau de la descente');
  const secours = (id: string, meta: CascadeStepMeta) => coutureStep({ id, kind: 'liberation', icon: 'voyage/reparer', label: t('fenetre.recuperation'), meta: { hullId: coque.id, ...meta } });
  const suite = (jouee: 'secours' | 'reparation') => coutureStep({ id: `fleuve-journee-${jouee}`, kind: VENT_DU_FLEUVE, icon: 'nautique/vent', label: t('fleuve.titreDeLaJournee'), meta: { apres: jouee } });
  if (!apres && coque.conditions.some((etat) => aUneDuree(etat) || entreeDe('etats', etat.id, catalogue)?.recover)) {
    return [secours('fleuve-equipage-d-urgence', { urgence: true }), suite('secours')];
  }
  const reparation = apres === 'reparation' ? undefined : reparationDeCommande(get);
  if (reparation) return [reparation, suite('reparation')];
  const { steps, log: lignes } = buildRiverDayCascade(get, set, route);
  log(get, set, lignes);
  return [...steps, secours('fleuve-equipage-au-secours', {})];
}

const HORS_DE_CONTROLE = 'hors-de-controle';
const ECHOUE = 'echoue';
const NAUFRAGE = 'naufrage';
const CHAVIRE = 'chavire';

/** Le geste `geste` sur les États de la coque du trajet, rendu visible au store : rend ses faits. MSRC 28 l.24-25, MSRC 29 l.35-39,
 *  MSRC 29 l.55-59 */
function etatDuBateau(get: Get, set: Set, geste: (coque: Combatant, cat: Catalogue) => Applique): Applique {
  const a = geste(get().travelPlan!.vehicle!, get().catalogue);
  persistHullWounds(get, set);
  return a;
}

/** Ce que le vent du jour fait à la propulsion en vigueur du bateau de la descente ; rien à celle qui s'en passe. MSRC 28 l.7-25 ;
 *  MSRC 39 l.248 */
function effetDuVent(get: Get): RiverWindEffect {
  const { travelPlan, catalogue } = get();
  const { force, direction } = ventDuJour(garanti(travelPlan?.river, 'river', 'descente en cours'));
  return riverPropulsion(travelPlan?.vehicle, catalogue).propulsion.vent ? riverWindEffect(force, direction, catalogue) : {};
}

const estHorsDeControle = (get: Get): boolean => hasCondition(garanti(get().travelPlan?.vehicle, 'river', 'bateau de la descente'), HORS_DE_CONTROLE, get().catalogue);

/** Le malus de la barre à cet instant : le bateau dérive, sous son vent ou sa propulsion bloquée, ou il est hors de contrôle.
 *  MSRC 28 l.22, l.25 */
const malusDeLaBarre = (get: Get): ModLine[] => navPenaltyMods({
  derive: !!effetDuVent(get).derive || riverPropulsion(get().travelPlan?.vehicle, get().catalogue).avarie.bloque, horsDeControle: estHorsDeControle(get),
}, get().catalogue);

/** Le pourcentage que le vent du jour ajoute à la dérive d'un bateau hors de contrôle ; celui qui se gagne en louvoyant ne s'y
 *  prend pas. MSRC 28 l.23, l.25 */
function ventDeDerive(get: Get): number {
  const { pourcentage = 0, louvoyage } = effetDuVent(get);
  return louvoyage || !estHorsDeControle(get) ? 0 : pourcentage;
}

/** Une étape du Test de Navigation (`barreDuJour`), à la Difficulté `difficulty`, aux modificateurs `surLaCible` et à ceux des eaux (`MapRoute.navPenalty`) :
 *  qui tient la barre se désigne sur l'étape (régime de groupe de `monoStep`) ; `undefined` si personne ne peut tenter.
 *  MSRC 27 l.7-9 ; MSR 40 l.9 */
function etapeDeBarre(
  get: Get, spec: { id: string; kind: GenreDEtape; label: PlayerText; icon: IconId; difficulty: Difficulty; stake: StakeRef; surLaCible?: ModLine[]; surLeDR?: LigneDeDR[]; contexte?: ContexteDeTest; meta?: CascadeStepMeta },
): BuiltCascadeStep | undefined {
  const { surLaCible, surLeDR = [], ...etape } = spec;
  const { test, groupe } = barreDuJour(get);
  const { catalogue, travelPlan, worldMap } = get();
  const coque = calfatee(garanti(travelPlan?.vehicle, spec.id, 'bateau de la descente'));
  const navPenalty = worldMap?.routes.find((r) => r.id === travelPlan?.routeId)?.navPenalty;
  const desEaux: ModLine[] = navPenalty ? [{ label: t('fleuve.modificateurDesEaux'), value: navPenalty, famille: 'circonstance', ref: { category: 'riverNavigation', id: 'river-navigation' } }] : [];
  const desEtats = navigationSousSesEtats(coque, test.skill, catalogue);
  const modificateurDR = drDuCritiqueDeNavire({ ...coque, conditions: [] }, test.skill, catalogue);
  const cale = surchargeDuBateau(get(), coque, catalogue);
  const deLaCale = cale ? ligneDeSurcharge(cale, { category: 'riverNavigation', id: 'river-navigation' }) : []; // MSRC 32 l.31
  return monoStep({ ...etape, meta: { ...etape.meta, hullId: coque.id, ...(modificateurDR ? { modificateurDR } : {}) }, groupe, test, ligne: { surLaCible: [...lignesDeLaBarre(coque, catalogue), ...desEaux, ...(surLaCible ?? [])], surLeDR: (barreur) => [...drDuSavoirFluvial(barreur, catalogue), ...desEtats, ...deLaCale, ...surLeDR], whenHolds: conditionsTenues(get()) } }, catalogue);
}

/** Les Compétences de pilote du bateau fluvial `vehicleId` aux améliorations `upgrades`, une par propulsion
 *  (`propulsionsDuNavire`), sans doublon. LDB 09 l.440, l.567-569 ; MSRC 27 l.5-11 ; PUR. */
export function competencesDuPilote(vehicleId: string | undefined, upgrades: NavalTraitRef[] | undefined, cat: Catalogue): RefDesignee[] {
  const competences = propulsionsDuNavire(vehicleId, upgrades, premiereVoie(vehicleId, cat), cat).map((p) => p.competence);
  return competences.filter((c, i) => competences.findIndex((d) => d.id === c.id && d.spec === c.spec) === i);
}

/** Ce que la réparation en route rend au bateau de la descente : ses commandes, et son contrôle. MSRC 28 l.25, MSRC 29 l.35-43, MSRC 30 l.11 */
function aReparerEnRoute(get: Get): string[] {
  const { travelPlan, catalogue } = get();
  return [...etatsAReparer(garanti(travelPlan?.vehicle, 'river-repair', 'bateau de la descente'), catalogue), ...(estHorsDeControle(get) ? [HORS_DE_CONTROLE] : [])];
}

/** Le Test qui rend ses commandes au bateau, avant que sa journée s'ouvre ; aucun quand rien n'est à réparer, ni quand
 *  personne ne le tente. MSRC 28 l.25, MSRC 29 l.35-43, MSRC 30 l.11 */
export function reparationDeCommande(get: Get): BuiltCascadeStep | undefined {
  const { party, catalogue } = get();
  if (!aReparerEnRoute(get).length) return undefined;
  return monoStep({
    id: 'river-repair', kind: 'fleuveReparationDeCommande', icon: 'voyage/reparer', label: t('step.riverRepair'),
    difficulty: regle('fleuve-reparation-temporaire-reparation-difficulte', catalogue), groupe: { membres: party }, test: VOIES_DU_CALFAT, contexte: 'reparation',
    stake: stakeRef('voyage', 'fleuve-reparation-greement', { values: { malusDeDerive: driftNavPenalty(catalogue), malusHorsDeControle: horsDeControleDe(catalogue).navPenalty } }, catalogue),
  }, catalogue);
}

/** Le Test d'Agilité du matin de qui barre un voilier sans en avoir la Compétence ; aucun à la rame. MSRC 27 l.11 ; #2588 Q3 */
function agiliteDuBarreur(get: Get): BuiltCascadeStep | undefined {
  const { travelPlan, catalogue } = get();
  if (riverPropulsion(travelPlan?.vehicle, catalogue).propulsion.vent !== 'voiles') return undefined;
  const { difficulty, echecPct, echecSpectaculaire } = barreurSansVoileDe(catalogue);
  return monoStep({
    id: 'fleuve-barreur-sans-voile', kind: 'fleuveBarreurSansVoile', label: t('step.fleuveBarreurSansVoile'), icon: 'voyage/navire-a-voile',
    difficulty, groupe: barreDuJour(get).groupe, test: AGILITE,
    stake: stakeRef('voyage', 'fleuve-barreur-sans-voile', { values: { echec: -echecPct, spectaculaire: -echecSpectaculaire.pct, dr: echecSpectaculaire.maxDR } }, catalogue),
  }, catalogue);
}

/** MSRC 27 l.5-11, MSRC 28 l.3-25, MSRC 31 l.3-9 */
export function buildRiverDayCascade(get: Get, set: Set, route: MapRoute): { steps: BuiltCascadeStep[]; log: EntreeDuJournal[] } {
  const plan = get().travelPlan!;
  const river = plan.river!;
  const worldMap = get().worldMap as WorldMap;
  const coque = plan.vehicle!;
  const steps: BuiltCascadeStep[] = [];
  const logs: EntreeDuJournal[] = [];

  const { catalogue } = get();
  const vent = ventDuJour(river);
  const eff = effetDuVent(get);
  logs.push(entreeDeDonnee({ category: 'riverNavigation', id: 'river-navigation' }, { nature: 'ventDuFleuve', ...vent }));

  const vitesse = vitesseDeDescente(route, plan.mode, calfatee(coque), catalogue), heures = baseHoursPerDay(worldMap);
  const baseKm = auCourant(vitesse, route, plan.fromPlaceId, catalogue, surchargeDuBateau(get(), coque, catalogue)) * heures;
  const competence = barreDuJour(get).test.skill;

  // MSRC 28 l.22, l.25, MSRC 29 l.35-39 ; MDG 70 l.63-66, l.97-102
  const forceDrift = !!eff.derive || estHorsDeControle(get) || riverPropulsion(coque, catalogue).avarie.bloque;
  const dayCtx: RiverDayContext = { baseKm, kmEnEauMorte: vitesse * heures, sens: sensDuCourant(route, plan.fromPlaceId), pourcentageDuVent: eff.pourcentage ?? 0, forceDrift };
  set({ travelPlan: { ...get().travelPlan!, river: { ...river, day: dayCtx } } });

  // MSRC 29 l.57-61
  if (hasCondition(coque, COQUE_PERCEE, catalogue)) {
    logs.push(...gaterLaCargaison(get, set));
    const st = calfatage(get, coque, 'fleuve-breche-du-matin');
    if (!st) return { steps, log: [...logs, ...sombrerSansCalfat(get, set)] };
    steps.push(st);
  }

  // MSRC 30 l.13
  pousseSi(steps, reparationTemporaireDuBateau(get, `fleuve-jour-${river.daysAfloat}`));

  if (aReparerEnRoute(get).length && !reparationDeCommande(get)) {
    logs.push(entreeDeRefus({ motif: 'reparationNonTentable', reparation: 'greement' }));
    patchDay(get, set, { sansReparateur: true });
  }

  // MSRC 29 l.55 ; MDG 67 l.9
  if (hasCondition(coque, ECHOUE, catalogue)) {
    pousseSi(steps, etapeDeRenflouage(get, `fleuve-jour-${river.daysAfloat}`));
    steps.push(...rencontresDuFleuve(get, set, route, plan.kmDone));
    return { steps, log: logs };
  }

  if (!get().travelPlan?.river?.day?.forceDrift) pousseSi(steps, etapeDeLaRameForcee(get, () => barreDuJour(get).groupe));

  // MSRC 27 l.7/9, MSRC 28 l.22/25
  const navigation = etapeDeBarre(get, {
    id: 'fleuve-navigation', kind: 'fleuveNavigation', label: composeRollLabel(undefined, t('step.navigation'), { skill: competence }, catalogue),
    icon: 'voyage/navire-a-voile', difficulty: navBaseDifficulty(catalogue), surLaCible: malusDeLaBarre(get),
    stake: stakeRef('voyage', 'fleuve-navigation', { values: { driftKm: Math.abs(Math.round(kmDeDerive(get, dayCtx))), driftPct: Math.abs(pourcentageDeDerive(dayCtx.sens, catalogue, ventDeDerive(get))) } }, catalogue),
  });
  if (navigation) steps.push(navigation);
  else {
    // LDB 09 l.30 ; #2588 Q1
    logs.push(entreeDeRefus(refusPersonneNePeutTenter({ skill: competence })));
    const agilite = agiliteDuBarreur(get); // #2588 Q3
    if (agilite) steps.push(agilite);
    else patchDay(get, set, { forceDrift: true, sansBarreur: true });
  }

  // MSRC 28 l.23
  if (eff.louvoyage && !forceDrift) pousseSi(steps, etapeDeBarre(get, {
    id: 'fleuve-louvoyage', kind: 'fleuveVirementDeBord', label: t('step.fleuveVirementDeBord'), icon: 'nautique/louvoyage', difficulty: tackDifficulty(catalogue),
    stake: stakeRef('voyage', 'fleuve-louvoyage', { values: { pourcentageDuVent: eff.pourcentage ?? 0 } }, catalogue),
  }));

  // MSRC 28 l.24-25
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
    steps.push(greement ?? displayStep({ id: 'fleuve-preserver-greement', kind: 'fleuveGreement', worldOwner: true, icon: 'nautique/vent', label: t('step.fleuveGreement') }));
  }

  // MSRC 28 l.22/25, MSRC 31 l.3-33, MSRC 32 l.3-17
  for (const [i, spawn] of (route.riverPerils ?? []).entries()) {
    const peril = findRiverPeril(spawn.perilId, catalogue);
    if (!peril) continue;
    const commun = {
      id: `river-peril-${i}`, kind: 'fleuveTestDePeril' as const, icon: 'interface/attention' as const, label: dataLabel(peril.label),
      meta: { perilId: spawn.perilId, chancePct: spawn.chance },
    };
    // La chance du péril est un dé de monde : c'est le fleuve qui vérifie (étape MONDE, routée au siège MJ).
    steps.push(displayStep({ ...commun, worldOwner: true }));
  }

  // MSRC 24 l.5-36
  for (const rang of eclusesAtteintes(route, plan, kmDuJour(get, get().travelPlan!.river!.day))) {
    steps.push(approcheDeLEcluse(get, `fleuve-ecluse-${rang}`, { rang }));
  }

  steps.push(...rencontresDuFleuve(get, set, route, plan.kmDone + kmDuJour(get, get().travelPlan!.river!.day)));

  return { steps, log: logs };
}

/** Les péripéties d'auteur de `route`, puis les rencontres du jour de descente, `kmFin` km parcourus au soir (`rencontresDeDescente`). */
const rencontresDuFleuve = (get: Get, set: Set, route: MapRoute, kmFin: number): BuiltCascadeStep[] =>
  [...buildAuthorPerilSteps(get, route, PERIL_DIFFERE), ...rencontresDeDescente(get, set, route, kmFin, 'fleuve-rencontre')];

/** Les rangs des écluses de `route` que le trajet `plan` atteint `km` plus loin sans les avoir franchies : elles
 *  jalonnent la route à intervalles égaux. Valeur maison, le livre laisse leur place libre. MSRC 23 l.9 */
function eclusesAtteintes(route: MapRoute, plan: TravelPlan, km: number): number[] {
  const n = route.ecluses ?? 0;
  return Array.from({ length: n }, (_, i) => i)
    .filter((i) => i >= (plan.river?.eclusesFranchies ?? 0) && (plan.km * (i + 1)) / (n + 1) <= plan.kmDone + km);
}

/** La part de la journée que laissent au trajet les heures qu'il doit (`RiverVoyageState.heuresDues`). */
function partDuJour(get: Get): number {
  const journee = baseHoursPerDay(get().worldMap as WorldMap);
  return journee > 0 ? Math.max(0, 1 - (get().travelPlan!.river!.heuresDues ?? 0) / journee) : 1;
}

/** Les km vers le but d'une journée `ctx` à la dérive, négatifs quand le courant en éloigne. MSRC 28 l.22, l.25 */
const kmDeDerive = (get: Get, { kmEnEauMorte, sens }: RiverDayContext): number => riverDriftKm(kmEnEauMorte, sens, get().catalogue, ventDeDerive(get));

/** Les kilomètres que la journée au contexte `ctx` fait descendre : à la dérive, le vent en plus hors de contrôle, ou au vent
 *  et à la barre ; un barreur sans Voile la ralentit. MSRC 27 l.5-11, MSRC 28 l.3-25 */
function kmDuJour(get: Get, ctx: RiverDayContext | undefined): number {
  const part = partDuJour(get) * (1 + (ctx?.ralentissement ?? 0) / 100);
  return ctx?.forceDrift ? kmDeDerive(get, ctx) * part : riverDayKm((ctx?.baseKm ?? 0) + (ctx?.kmForces ?? 0), ctx?.pourcentageDuVent ?? 0, part);
}

/** Le bateau du trajet passe hors de contrôle. MSRC 28 l.25 */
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
  const worldMap = get().worldMap as WorldMap;
  const river = plan.river;
  const ctx = river.day;
  const trajet = trajetDuPlan(get);
  if (!trajet) { quitterLeTrajet(get, set, 'groupe'); return; }
  const { route } = trajet;

  const sunk = aCoule(get());
  const echoue = hasCondition(plan.vehicle!, ECHOUE, catalogue);
  // MSRC 39 l.253-257
  const enRoute = ctx?.forceDrift ? 1 : 1 - (plan.arretDuJour?.perdues ?? 0) / (baseHoursPerDay(worldMap) * 60);
  const kmSansArret = kmDuJour(get, ctx);
  const kmDay = sunk || echoue ? 0 : kmSansArret * enRoute;
  const perdus = Math.round(kmSansArret - kmDay);
  const panne = plan.arretDuJour && !sunk && !echoue && !ctx?.forceDrift && perdus > 0 ? { minutes: Math.round(plan.arretDuJour.minutes), perdus } : undefined;

  const jour: TravelRecapDay = {
    kmFrom: plan.kmDone, kmTo: Math.max(0, Math.min(plan.km, plan.kmDone + kmDay)), hours: 24, lines: lignesDuJour(done),
    river: {
      vent: ventDuJour(river), pourcentageDuVent: ctx?.forceDrift ? ventDeDerive(get) : ctx?.pourcentageDuVent ?? 0, derive: !!ctx?.forceDrift,
      ...(ctx?.sansBarreur ? { sansBarreur: true } : {}), ...(ctx?.sansReparateur ? { sansReparateur: true } : {}),
      ...(echoue ? { echoue: true } : {}), ...(panne ? { panne } : {}),
    },
  };
  // La journée est FIGÉE avant le dé d'Exposition, et le contexte transitoire du jour effacé (jamais persisté au-delà
  // de la journée) : la halte ou l'arrivée se rejoue depuis ce point figé (`finirLaJournee`), que le dé
  // ouvre une fenêtre ou se résolve d'un trait (#344).
  const resteDu = (river.heuresDues ?? 0) - baseHoursPerDay(worldMap);
  set({ travelPlan: { ...get().travelPlan!, arretDuJour: undefined, interrupt: undefined, river: { ...get().travelPlan!.river!, day: undefined, heuresDues: resteDu > 0 ? resteDu : undefined, pendingFinish: { etape: 'exposition', jour } } } });
  // La péripétie se joue en plein jour ; le reste de la journée figée attend la reprise (`runRiverDays`).
  if (plan.interrupted && !sunk) finishRecap(get, set, segmentDuVoyage(plan, [jour]), 'interrupted', plan.interrupt);
  else finirLaJournee(get, set, route);
}

/** Le soir de la journée figée (`pendingFinish`) : l'Exposition hydrique, puis la halte ou l'arrivée. */
function finirLaJournee(get: Get, set: Set, route: MapRoute): void {
  if (!ouvrirLExpositionDuJour(get, set, route, aCoule(get()))) continueRiverDayAfterExposure(get, set);
}

/** Reprise après l'Exposition hydrique (`exposition`), puis après les Tests de Contraction (`contagion`) : la
 *  cascade close `done` verse ses lignes à la journée figée. */
export function continueRiverDayAfterExposure(get: Get, set: Set, done?: PendingCascade): void {
  const plan = get().travelPlan;
  const river = plan?.river;
  const fin = river?.pendingFinish;
  if (!plan || !river || !fin) return;
  const trajet = trajetDuPlan(get);
  if (!trajet) { quitterLeTrajet(get, set, 'groupe'); return; }
  const { route, to } = trajet;
  const jour: TravelRecapDay = { ...fin.jour, lines: [...fin.jour.lines, ...lignesDuJour(done)] };
  if (fin.etape === 'exposition') {
    finishRiverDay(get, set, jour);
    return;
  }

  set({ travelPlan: { ...plan, river: { ...river, pendingFinish: undefined } } });
  if (aCoule(get())) return beginShipwreck(get, set);
  if (plan.km - plan.kmDone < 1e-9) { accosterLeTrajet(get, set, to, [jour], 'fleuve'); return; }
  // MSRC 28 l.22
  const quitte = jour.river?.derive && plan.kmDone <= 0 && sensDuCourant(route, plan.fromPlaceId) === 'amont' ? placeById(get().worldMap!, plan.fromPlaceId) : undefined;
  if (quitte) {
    set({ travelPlan: { ...get().travelPlan!, toPlaceId: quitte.id } });
    accosterLeTrajet(get, set, quitte, [jour], 'fleuve');
    return;
  }

  // MSRC 37 l.91
  const places = { ...placesOfKind(route.inns ? 'auberge' : 'camp'), ...(get().vessel ? { bord: true } : {}) };
  ouvrirLeRepos(get, set, { places, lieu: routeLieu(plan), travelHalt: true, travelDay: jour });
}

/**
 * EXPOSITION HYDRIQUE d'une étape (MSRC 53 l.5-9, MSRC 54 l.3-5) : tirage d'auteur (`MapRoute.riverExposure`) dont la réussite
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
    cible: Math.max(0, Math.min(100, ex.chance)),
    verdict: { reussite: t('seuil.expose'), echec: t('seuil.nonExpose') },
    meta: { exposureMode: ex.mode, exposureSource: ex.source },
  })], { title: actionLabel, purpose: 'riverExposure' }, true);
  return true;
}

const RIVER_EXPOSURE_KIND = 'fleuveExpositionTirage';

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
 *  si personne ne peut tenter. MSRC 28 l.24 */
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

/** Le Round `round` du redressement du chavirage `source` à insérer après `applique`, sinon le naufrage. MSRC 28 l.24 ;
 *  LDB 09 l.30 */
function redresserOuCouler(get: Get, set: Set, source: CascadeStep, round: number, be: number, applique: EntreeDuJournal[]): { applique: Applique; insert?: BuiltCascadeStep[] } {
  const suivant = round < Math.max(1, be) ? rightingStep(get, source, round, be) : undefined;
  if (suivant) return { applique, insert: [suivant] };
  return { applique: [...applique, ...sinkBoat(get, set, { libelle: t('fleuve.naufrageSansRedressement', { be }) })] };
}

/** Le Coup Critique de bateau à la localisation `ou` de la coque du trajet. MSRC 29 l.29-51, l.57 */
const subirLeCritique = (get: Get, set: Set, ou: FileDeCritiques['file'][number]): Applique =>
  ouvrirLesCritiques(get, set, { coqueId: get().travelPlan!.vehicle!.id, file: [ou] });

/** Les Critiques `cles` de la coque du trajet, et du navire de campagne qu'elle porte, sont réparés (`apresLaReparation`). MSRC 29 l.39, MSRC 30 l.3-13 */
function oublierLesCritiques(get: Get, set: Set, cles: readonly string[]): void {
  const { travelPlan, vessel, catalogue } = get();
  const coque = travelPlan!.vehicle!;
  const restants = [...(coque.critEntriesSuffered ?? [])];
  for (const cle of cles) restants.splice(0, restants.length, ...apresLaReparation(restants, cle, catalogue));
  coque.critEntriesSuffered = restants;
  set({ travelPlan: { ...travelPlan! }, ...(vessel && estLeNavireDeCampagne(coque, vessel) ? { vessel: { ...vessel, criticals: [...restants] } } : {}) });
}

/** Les Critiques de la coque du trajet dont la rangée pose un des États `etats`. */
const critiquesQuiPosent = (get: Get, etats: readonly string[]): string[] =>
  (get().travelPlan!.vehicle!.critEntriesSuffered ?? []).filter((cle) =>
    opsDuCritiqueDeNavire(cle, get().catalogue).some((op) => op.op === 'condition' && etats.includes(op.id.id)));

/** Le Test de détection d'un péril du fleuve par le barreur. MSRC 31 l.19 */
const AGILITE: TestDesigne = { characteristic: 'agilite' };

/** Les Tests au choix de la réparation temporaire : Construction de bateaux ou Charpentier. MSRC 30 l.11 */
const VOIES_DU_CALFAT: readonly (VoieDuTest & { test: TestDesigne })[] = [SPEC.constructionBateaux, SPEC.charpentier]
  .map((spec) => ({ test: { skill: { id: 'metier', spec } } }));

/** La cargaison non étanche du navire prend l'eau : d10 % de sa valeur d'origine à chaque Round de 6 secondes, donc toute sa
 *  valeur en dix minutes au plus, avant la fin d'un calfatage de vingt minutes. MSRC 29 l.61, MSRC 30 l.13 ; MyEdO/game#2150 */
function gaterLaCargaison(get: Get, set: Set): Applique {
  const { vessel, catalogue } = get();
  if (!vessel?.cargo?.length) return [];
  const { lots, pertes } = gaterLesLotsNonEtanches(vessel.cargo, catalogue);
  if (!pertes.length) return [];
  set({ vessel: { ...vessel, cargo: lots } });
  return faitsDeCargaison(get(), vessel.uid, pertes.map((p) => ({ ...p, enc: -p.enc })), cargoTotalEnc(lots), { libelle: t('fleuve.voieDEau') });
}

/** La réparation temporaire de la brèche de `coque`, étape tenue par qui peut la tenter ; `undefined` : personne. MSRC 30 l.9-13 */
function calfatage(get: Get, coque: Combatant, id: string): BuiltCascadeStep | undefined {
  const { party, catalogue } = get();
  const minutes = holeSinkMinutes(effectiveChar(coque, 'endurance', catalogue));
  return monoStep({
    id, kind: 'fleuveReparationDeBreche', icon: 'voyage/reparer',
    label: t('step.fleuveReparationDeBreche'), difficulty: regle('fleuve-reparation-temporaire-reparation-difficulte', catalogue),
    groupe: { membres: party }, test: VOIES_DU_CALFAT, contexte: 'reparation',
    stake: stakeRef('voyage', 'fleuve-calfatage', { values: { minutes } }, catalogue),
  }, catalogue);
}

/** Le bateau percé que personne ne peut calfater sombre. MSRC 29 l.59 ; LDB 09 l.30 */
const sombrerSansCalfat = (get: Get, set: Set): Applique =>
  [entreeDeRefus({ motif: 'reparationNonTentable', reparation: 'breche' }), ...sinkBoat(get, set, { libelle: t('fleuve.naufrageParVoieDEau') })];

/** La coque `coque` PERCÉE en descente : la cargaison prend l'eau, puis le calfatage. MSRC 29 l.57-61 */
export function holeBoat(get: Get, set: Set, coque: Combatant): Applique {
  const { travelPlan } = get();
  if (!travelPlan?.river || travelPlan.vehicle !== coque) return [];
  const cargaison = gaterLaCargaison(get, set);
  const st = calfatage(get, coque, idDansLaSequence(get, 'fleuve-breche', accueilDuMonde(get())));
  if (!st) return [...cargaison, ...sombrerSansCalfat(get, set)];
  pushStep(set, st, accueilDuMonde);
  return cargaison;
}

/** Le bateau COULE sous la cause `source` : `beginShipwreck` clôt le trajet. MSRC 28 l.24, MSRC 29 l.59 */
function sinkBoat(get: Get, set: Set, source: SourceDuFait): Applique {
  return etatDuBateau(get, set, (coque, cat) => poserLEtat(coque, NAUFRAGE, 1, cat, { auteur: null, source }));
}

/** Le bateau heurte `peril` : ses Dégâts à la coque vont à `j` ; rend les dés de la percée puis de l'échouage.
 *  MSRC 31 l.19-27 */
function heurterLePeril(
  get: Get, set: Set, peril: RiverPerilDef & Required<Pick<RiverPerilDef, 'onHit'>>, idPrefix: string, j: EntreeDuJournal[],
): BuiltCascadeStep[] {
  const { hullDamage, holeChancePct, echouageChancePct } = peril.onHit;
  j.push(...damageVesselHull(get, set, get().travelPlan!.vehicle!, hullDamage, { label: peril.label }));
  return [
    ...(holeChancePct === undefined ? [] : [desDuMonde(`${idPrefix}-${CHANCE_DE_BRECHE}`, CHANCE_DE_BRECHE, stepDetail(dataLabel(peril.label), t('step.coquePercee')), holeChancePct)]),
    ...(echouageChancePct === undefined ? [] : [chanceDEchouage(idPrefix, peril, echouageChancePct)]),
  ];
}

/** Le d100 du monde qui dit si le péril `peril`, heurté, échoue le bateau. MSRC 31 l.23 ; SYL 09 l.138 */
const chanceDEchouage = (idPrefix: string, peril: RiverPerilDef, cible: number): BuiltCascadeStep =>
  desDuMonde(`${idPrefix}-${CHANCE_D_ECHOUAGE}`, CHANCE_D_ECHOUAGE, stepDetail(dataLabel(peril.label), t('step.echouage')), cible);

/** Le d100 du monde qui dit si le risque `label`, de `cible` pour cent, survient. */
const desDuMonde = (id: string, kind: GenreDEtape, label: PlayerText, cible: number, meta?: CascadeStepMeta): BuiltCascadeStep => worldStep({
  id, kind, worldOwner: true, icon: 'nautique/bois-flottant', label, cible: Math.max(0, Math.min(100, cible)),
  verdict: { reussite: t('seuil.survient'), echec: t('seuil.evite') }, ...(meta ? { meta } : {}),
});

/** La conséquence d'un péril survenu, par son `kind` (`river-perils.json`) : l'évitement jugé par `step.result`, ou la
 *  détection du timonier, qui s'ouvre à sa porte. MSRC 31 l.3-33, MSRC 32 l.3-17 */
function resolveRiverPerilConsequence(get: Get, set: Set, peril: RiverPerilDef, step: Pick<CascadeStep, 'id' | 'result'>): { applique: Applique; insert?: BuiltCascadeStep[] } {
  const { travelPlan, catalogue } = get();
  const coque = travelPlan!.vehicle!;
  const j: EntreeDuJournal[] = [];
  const insert: BuiltCascadeStep[] = [];
  const damageHull = (dmg: number) => j.push(...damageVesselHull(get, set, coque, dmg, { label: peril.label }));
  if (peril.kind === 'navigation' && peril.echec) {
    // MSRC 31 l.9 ; LDB 09 l.30
    if (!step.result) j.push(entreeDeRefus(refusPersonneNePeutTenter({ skill: riverNavSkill(coque, catalogue) })));
    if (!step.result?.success) {
      const { hullHits, damagePerHit, plusDR, echouageChancePct } = peril.echec;
      for (let i = 0; i < hullHits; i++) damageHull(damagePerHit + (plusDR ? Math.max(0, -(step.result?.sl ?? 0)) : 0));
      if (echouageChancePct !== undefined) insert.push(chanceDEchouage(step.id, peril, echouageChancePct));
    }
  } else if (peril.kind === 'certain') {
    const { etat } = peril;
    if (peril.echouage) insert.push(...applyEchouageSteps(get, set, step.id, j));
    if (etat) {
      j.push(...etatDuBateau(get, set, (c, cat) => poserLEtat(c, etat.id, 1, cat, { auteur: null, source: { libelle: dataLabel(peril.label) } })));
      const { vessel } = get();
      const tenus = vessel?.etatsJusquAuNettoyage ?? [];
      if (vessel && estLeNavireDeCampagne(coque, vessel) && !tenus.includes(etat.id)) set({ vessel: { ...vessel, etatsJusquAuNettoyage: [...tenus, etat.id] } });
    }
  } else if (peril.kind === 'perception' && peril.onHit) {
    // MSRC 31 l.19
    const pilot = timonierDuJour(get());
    const skilled = pilot && aAugmente(pilot, riverNavSkill(coque, catalogue), catalogue);
    if (skilled) {
      j.push(entreeDeSansObjet(nomDe(pilot), { motif: 'passageConnu', peril: peril.label }));
    } else if (pilot) {
      pousseSi(insert, monoStep({
        id: `${step.id}-detect`, kind: 'fleuveDetectionDePeril', actor: pilot, icon: 'nautique/bois-flottant', label: stepDetail(dataLabel(peril.label), t('step.detection')),
        rollLabel: t('char.agilite'), difficulty: 'intermediaire',
        ligne: { test: AGILITE },
        stake: stakeRef('voyage', 'fleuve-peril-detection', { values: { damage: peril.onHit.hullDamage } }, catalogue),
        meta: { perilId: peril.id },
      }, catalogue));
    } else {
      j.push(entreeDeRefus(refusPersonneNePeutTenter(AGILITE)));
      insert.push(...heurterLePeril(get, set, { ...peril, onHit: peril.onHit }, step.id, j));
    }
  }
  return { applique: j, insert: insert.length ? insert : undefined };
}

const patchLeFleuve = (get: Get, set: Set, patch: Partial<RiverVoyageState>): void => {
  const plan = get().travelPlan!;
  set({ travelPlan: { ...plan, river: { ...plan.river!, ...patch } } });
};

/** Le bateau se présente à l'écluse. MSRC 24 l.23 */
const approcheDeLEcluse = (get: Get, id: string, meta?: { rang: number }): BuiltCascadeStep =>
  displayStep({ id, kind: 'fleuveEcluse', icon: 'nautique/coque', label: dataLabel(ecluseDuFleuve(get().catalogue).label), worldOwner: true, ...(meta ? { meta } : {}) });

/** Le bateau se présente à l'écluse sous la main d'un des `pilotes` : son Test d'Agilité, sans objet si l'un d'eux a
 *  augmenté la Navigation du bateau, ou quand personne ne peut le tenter. MSRC 24 l.23 */
function entrerDansLEcluse(get: Get, set: Set, id: string, pilotes: readonly Combatant[]): { applique: Applique; insert: BuiltCascadeStep[] } {
  const { catalogue, travelPlan } = get();
  const { label, ecluse } = ecluseDuFleuve(catalogue);
  const aguerri = pilotes.find((h) => aAugmente(h, riverNavSkill(travelPlan!.vehicle, catalogue), catalogue));
  if (aguerri) return { applique: [entreeDeSansObjet(nomDe(aguerri), { motif: 'passageConnu', peril: label })], insert: franchirLEcluse(get, set) };
  const test = monoStep({
    id: `${id}-manoeuvre`, kind: 'fleuveManoeuvreDEcluse', icon: 'nautique/coque', label: stepDetail(dataLabel(label), t('step.manoeuvreDEcluse')),
    difficulty: ecluse.difficulty, groupe: { membres: pilotes, sansSoutien: true }, test: AGILITE,
    stake: stakeRef('voyage', 'fleuve-ecluse', undefined, catalogue),
  }, catalogue);
  return test ? { applique: [], insert: [test] } : { applique: [entreeDeRefus(refusPersonneNePeutTenter(AGILITE))], insert: franchirLEcluse(get, set) };
}

/** Le bateau passe l'écluse, qui ne se présente plus : la rencontre qui l'y attend (`MapRoute.rencontresALEcluse`). MSRC 25 l.3-5 */
function franchirLEcluse(get: Get, set: Set): BuiltCascadeStep[] {
  const { travelPlan, worldMap, catalogue } = get();
  const rang = travelPlan!.river!.eclusesFranchies ?? 0;
  patchLeFleuve(get, set, { eclusesFranchies: rang + 1 });
  const table = worldMap?.routes.find((r) => r.id === travelPlan!.routeId)?.rencontresALEcluse;
  const rencontre = table && etapeDeRencontre(get, 'groupe', tablesNommees([table.id], catalogue), `fleuve-ecluse-${rang}-rencontre`);
  return rencontre ? [rencontre] : [];
}

/** Le bateau entre dans l'écluse, et y attend les travaux de la porte qu'il a abîmée. MSRC 24 l.25 */
function entreeDansLEcluse(get: Get, set: Set, id: string): BuiltCascadeStep[] {
  const rencontre = franchirLEcluse(get, set);
  return [...rencontre, ...(get().travelPlan!.river!.porteAbimee ? [travauxDeLaPorte(get, id)] : [])];
}

/** L'échec au DR `dr` heurte l'écluse du choc `rang` de son palier, et abîme parfois la porte, dont les Blessures se tirent
 *  au premier dégât ; l'échec minime y entre, tout autre s'y représente. MSRC 24 l.23-36 */
function heurterLEcluse(get: Get, set: Set, id: string, dr: number, rang: number): { applique: Applique; insert: BuiltCascadeStep[] } {
  const peril = ecluseDuFleuve(get().catalogue);
  const { chocs, porte, entre } = palierDeLEcluse(peril.ecluse, dr);
  const applique: EntreeDuJournal[] = [];
  const insert = heurterLePeril(get, set, { ...peril, onHit: garanti(chocs[rang], id, 'choc à l’écluse') }, id, applique);
  const { porteAbimee = 0, blessuresDeLaPorte } = get().travelPlan!.river!;
  const infligees = porte ? degatsALaPorte(peril.ecluse, porte) : 0;
  if (infligees) patchLeFleuve(get, set, { porteAbimee: porteAbimee + infligees });
  if (aCoule(get())) return { applique, insert };
  if (infligees && blessuresDeLaPorte === undefined) {
    insert.push(garanti(dieStep({
      id: `${id}-porte`, kind: PORTE_DE_L_ECLUSE, worldOwner: true, icon: 'nautique/coque', label: t('fleuve.porteDeLEcluse'), unite: t('jet.unite.blessures'), spec: { ...peril.ecluse.blessuresDeLaPorte.dice },
    }), id, 'dé des Blessures de la porte'));
  }
  if (!entre) return { applique, insert: [...insert, approcheDeLEcluse(get, `${id}-retour`)] };
  return { applique, insert: [...insert, ...entreeDansLEcluse(get, set, id)] };
}

/** Le métier de qui remet la porte en état. MSRC 24 l.25 */
const CHARPENTIER: TestDesigne = { skill: { id: 'metier', spec: 'charpentier' } };

/** Le Test du charpentier de l'écluse sur la porte abîmée, au monde : le bateau reste jusqu'à la fin des travaux ;
 *  `dehors` : il se représente ensuite. MSRC 24 l.25 */
function travauxDeLaPorte(get: Get, id: string, meta: CascadeStepMeta = {}): BuiltCascadeStep {
  const { catalogue } = get();
  const { travaux } = ecluseDuFleuve(catalogue).ecluse;
  return garanti(monoStep({
    monde: t('fleuve.leCharpentier'), ligne: { test: CHARPENTIER, valeur: travaux.charpentier },
    id: `${id}-travaux`, kind: TRAVAUX_DE_LA_PORTE, icon: 'voyage/reparer', difficulty: travaux.difficulty, meta,
    label: composeRollLabel(undefined, t('fleuve.heuresDesTravaux'), CHARPENTIER, catalogue),
    stake: stakeRef('voyage', TRAVAUX_DE_LA_PORTE, { values: { heures: formatDice(travaux.heures.dice), blessures: formatDice(travaux.blessures.dice) } }, catalogue),
  }, catalogue), id, 'Test du charpentier de l’écluse');
}

/** `heures` de route passées à quai, une journée sans elles, dues par le trajet (`heuresDues`). MSRC 31 l.11 ; MSRC 24 l.25 ; MSRC 25 l.39 */
export function perdreDesHeures(get: Get, set: Set, heures: number = baseHoursPerDay(get().worldMap as WorldMap)): EntreeDuJournal[] {
  patchLeFleuve(get, set, { heuresDues: (get().travelPlan!.river!.heuresDues ?? 0) + heures });
  return [entreeDeCompte({ flux: 'voyage', quoi: 'travaux', minutes: heures * 60 })];
}

/** MSRC 29 l.55 ; LDB 12 l.148. */
const ECHOUAGE_DIFFICULTY: Difficulty = 'intermediaire';
/** Le Test de renflouage. MSRC 29 l.55 */
const FORCE_DE_RENFLOUAGE: TestDesigne = { characteristic: 'force' };

/** Pénalité du renflouage, dérivée au jet de `strandingPenalty` : l'Enc propre du bateau et celle de la cargaison des
 *  porteurs du groupe (`partyCargoTotalEnc`). MSRC 29 l.55 ; MSRC 32 l.21-31 */
function echouagePenalty(get: Get): ModLine | null {
  const etat = get();
  const coque = etat.travelPlan!.vehicle!;
  const bateau = entreeDe('vehicles', coque.creatureId, etat.catalogue)?.enc ?? 0;
  return strandingPenaltyLine(bateau, partyCargoTotalEnc(etat, etat.catalogue), RULE_REF['navigation-echouage']);
}

/** Le Test de Force qui renfloue le bateau échoué, après l'étape `idPrefix` ; `undefined` si personne ne peut le tenter.
 *  MSRC 29 l.55 */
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

/** Le bateau S'ÉCHOUE : ses Dégâts de coque, l'État échoué, puis le Test de Force qui le renfloue. MSRC 29 l.53-55 ; SYL 09 l.139 */
function applyEchouageSteps(get: Get, set: Set, idPrefix: string, j: EntreeDuJournal[]): BuiltCascadeStep[] {
  const source = { libelle: t('fleuve.sourceEchouage') };
  j.push(...damageVesselHull(get, set, get().travelPlan!.vehicle!, echouageDamage(get().catalogue), { label: source.libelle }));
  j.push(...etatDuBateau(get, set, (coque, cat) => poserLEtat(coque, ECHOUE, 1, cat, { source })));
  const st = etapeDeRenflouage(get, idPrefix);
  return st ? [st] : [];
}

/** LDB 20 l.200 ; MDG 75 l.7 */
function finishRiverDay(get: Get, set: Set, jour: TravelRecapDay): void {
  const plan = get().travelPlan!;
  const river = plan.river!;

  // Naufrage : voyage perdu.
  if (aCoule(get())) {
    const steps = avancerLeTrajet(get, MINUTES_PER_DAY, 'naufrage');
    set({ travelPlan: { ...get().travelPlan!, river: { ...river, pendingFinish: { etape: 'contagion', jour } } } });
    jouerLaJournee(get, set, steps, { title: t('fleuve.titreDeLaJournee'), purpose: 'riverExposure' }, true);
    return;
  }

  const kmDone = jour.kmTo;
  const arrived = plan.km - kmDone < 1e-9;
  // Arrivée après une journée complète, sinon halte au crépuscule. La nuit de halte garde
  // son repas avant l’entretien. Un minuit déjà franchi en navigation se joue à bord en 5e.
  const minutes = arrived ? MINUTES_PER_DAY : minutesUntilNext(get().gameTime, duskMinute(get().catalogue));
  const steps = avancerLeTrajet(get, minutes, 'fleuve');
  set({
    travelPlan: {
      ...get().travelPlan!, kmDone,
      river: {
        ...river, ventDu: true, daysAfloat: river.daysAfloat + 1,
        pendingFinish: { etape: 'contagion', jour },
      },
    },
  });

  if (steps.length) {
    jouerLaJournee(get, set, steps, { title: t('fleuve.titreDeLaJournee'), purpose: 'riverExposure' }, true);
  } else {
    continueRiverDayAfterExposure(get, set);
  }
}

/** `reparationTemporaireFluviale` du bateau de la route, tant qu'il flotte. MSRC 30 l.13 */
function reparationTemporaireDuBateau(get: Get, apres: string): BuiltCascadeStep | undefined {
  const plan = get().travelPlan;
  if (!plan?.vehicle || aCoule(get())) return undefined;
  return reparationTemporaireFluviale(get, plan.vehicle, apres);
}

/** Les Tests de Navigation du barreur. MSRC 30 l.13 */
const NAVIGATION_DU_BARREUR: ReadonlySet<string> = new Set([
  'fleuveNavigation', 'fleuveVirementDeBord', 'fleuveChavirage', 'fleuveRedressement', 'fleuveGreement', 'fleuvePerilNavigation',
] satisfies (typeof GENRES_D_ETAPE)[number][]);

/** Chaque applier du module, suivi du Test d'Endurance du bateau tenu par une réparation temporaire quand il joue un
 *  Test de Navigation du barreur (règle maison `fleuve-reparation-temporaire-navigation`) ou inflige des Dégâts à
 *  la coque (règle maison `fleuve-reparation-temporaire-degats`) ; un seul Test par étape, jugée quand aucun Test ne la retient plus, et seulement si la réparation
 *  tenait déjà avant l'étape. MSRC 30 l.13 */
function suiviDeLaReparationTemporaire(appliers: PartDeTable<'appliers', typeof GENRES_D_ETAPE>): PartDeTable<'appliers', typeof GENRES_D_ETAPE> {
  const suivi = (kind: string, applier: CascadeApplier): CascadeApplier => (get, set, step, hero, ctx) => {
    const coque = get().travelPlan?.vehicle;
    const tenait = !!coque && reparationTemporaireTient(coque);
    const avant = coque?.wounds.current;
    const issue = applier(get, set, step, hero, ctx);
    const { catalogue, travelPlan } = get();
    const apres = travelPlan?.vehicle?.wounds.current;
    const retenue = !!issue?.insert?.some((s) => s.kind === TEST_DE_BARRE || s.meta?.retenu);
    const declenche = tenait && !retenue && ((!!step.result && NAVIGATION_DU_BARREUR.has(kind) && regle('fleuve-reparation-temporaire-navigation', catalogue))
      || (avant !== undefined && apres !== undefined && apres < avant && regle('fleuve-reparation-temporaire-degats', catalogue)));
    const suite = declenche ? reparationTemporaireDuBateau(get, step.id) : undefined;
    return suite ? { ...issue, insert: [...(issue?.insert ?? []), suite] } : issue;
  };
  return Object.fromEntries(Object.entries(appliers).map(([kind, applier]) => [kind, suivi(kind, applier)])) as PartDeTable<'appliers', typeof GENRES_D_ETAPE>;
}

const OBJETS_DU_BARRAGE = 'fleuve-barrage-objets';
const ENCOMBREMENT_DU_BARRAGE = 'fleuve-barrage-encombrement';
const CHOC_A_L_ECLUSE = 'fleuve-ecluse-choc';
const PORTE_DE_L_ECLUSE = 'fleuve-ecluse-porte';
const TRAVAUX_DE_LA_PORTE = 'fleuve-ecluse-travaux';
const HEURES_DES_TRAVAUX = 'fleuve-ecluse-heures';
const BLESSURES_DE_LA_PORTE = 'fleuve-ecluse-blessures';
const AMENDE_DE_L_ECLUSE = 'fleuve-ecluse-amende';
const ENDURANCE_DU_BARRAGE = 'fleuve-barrage-resistance';
const BLESSURES_DU_BARRAGE = 'fleuve-barrage-blessures';
const CHANCE_DE_PERIL = 'fleuve-chance-peril';
const CHANCE_DE_BRECHE = 'fleuve-chance-breche';
const CHANCE_D_ECHOUAGE = 'fleuve-chance-echouage';
const BLESSURES_DU_CALFATAGE = 'fleuve-reparation-blessures';

/** Le barrage `perilId` que le bateau a devant lui, au rang `rang` du choix : son Endurance et ses Blessures restantes. MSRC 31 l.11 */
interface BarrageEnTravers { perilId: string; endurance: number; blessures: number; rang: number }

/** Le timonier du jour : qui a tenu la Navigation. MSRC 31 l.19 */
const timonierDuJour = ({ party, travelPlan }: Pick<Jeu, 'party' | 'travelPlan'>): Combatant | undefined => {
  const id = travelPlan?.river?.day?.timonier;
  return id === undefined ? undefined : party.find((h) => h.id === id);
};

/** Le choix au barrage, forcer au bélier ou déblayer à la main, tenu par le timonier du jour, sinon par qui y mettrait sa
 *  Force, sinon par le premier vivant. MSRC 31 l.11 */
function choixAuBarrage(get: Get, idPrefix: string, { rang, ...barrage }: BarrageEnTravers): BuiltCascadeStep | undefined {
  const { party, catalogue } = get();
  const peril = findRiverPeril(barrage.perilId, catalogue);
  if (!peril?.obstacle) return undefined;
  const { ramDamage } = peril.obstacle;
  const bonusDEndurance = bonus(barrage.endurance);
  const entame = ramDamage > bonusDEndurance; // EDO 80 l.17
  const decideur = timonierDuJour(get())?.id
    ?? testeurPrevu({ membres: party, sansSoutien: true }, { characteristic: 'force' }, catalogue)?.id
    ?? party.find((h) => !h.dead)?.id ?? '';
  return choiceStep({
    id: `${idPrefix}-choix-${rang}`, kind: 'fleuveChoixDObstacle', actorId: decideur, icon: 'interface/attention',
    label: stepDetail(stepPrecision(dataLabel(peril.label), t('step.obstacleStats', { endurance: barrage.endurance, blessures: barrage.blessures })), t('step.forcerOuDeblayer')),
    options: [
      { key: 'deblayer', label: t('opt.deblayer'), detail: t('fleuve.detailDuDeblayage') },
      { key: 'forcer', label: t('opt.forcerBelier'), detail: t('fleuve.detailDuBelier', { dmg: ramDamage }), ...(entame ? {} : { refus: { motif: 'belierSansEffet', degats: ramDamage, bonusDEndurance } }) },
    ],
    meta: { ...barrage, rang, idDuBarrage: idPrefix },
  });
}

/** Les DR que la Manœuvre du bateau `coque` donne à qui le barre, nommés ; aucun sans elle. SYL 09 l.138 */
function manoeuvreDuBateau(coque: Combatant, cat: Catalogue): LigneDeDR[] {
  const dr = entreeDe('vehicles', coque.creatureId, cat)?.manoeuvre ?? 0;
  return dr ? [{ label: t('fleuve.manoeuvreDuBateau'), famille: 'jet', dr, ref: { category: 'vehicles', id: garanti(coque.creatureId, coque.id, 'modèle du bateau') } }] : [];
}

/** Le péril `peril` survenu à l'étape `step` : son Test d'évitement, les dés de son barrage, ce qu'il fait subir, ou l'œil du
 *  timonier. MSRC 31 l.3-33, MSRC 32 l.3-17 ; SYL 09 l.137-139 */
function perilSurvenu(get: Get, set: Set, peril: RiverPerilDef, step: Pick<CascadeStep, 'id' | 'meta'>): { applique?: Applique; insert?: BuiltCascadeStep[] } {
  const { travelPlan, catalogue } = get();
  if (peril.kind === 'navigation') {
    // MSRC 31 l.9
    // Un péril à Test PORTE sa conséquence (`onFail`, exigée par le schéma de `river-perils`) : sans
    // elle, il n'y a rien à mettre en jeu, donc pas de jet à ouvrir — la conséquence se résout seule.
    const onFail = peril.echec;
    if (!onFail) return resolveRiverPerilConsequence(get, set, peril, { ...step, result: null });
    const difficulty = peril.difficulty ?? navBaseDifficulty(catalogue);
    const drDeManoeuvre = peril.manoeuvre ? manoeuvreDuBateau(garanti(travelPlan?.vehicle, step.id, 'bateau de la descente'), catalogue) : [];
    const contexte = 'perilDesEaux'; // Test d'évitement d'un péril de rivière : LDB 10 l.962
    const { test, groupe } = barreDuJour(get);
    // CRB 021 l.530
    for (const h of groupe.impose ? [groupe.impose] : groupe.membres.filter((m) => peutTenter(m, test, catalogue))) {
      const talent = talentQuiDispense(h, { ...test, contexte }, difficulty, conditionsTenues(get()), catalogue);
      if (talent) return { applique: [entreeDeSansObjet(nomDe(h), { motif: 'dispenseDuTest', talent })] };
    }
    const st = etapeDeBarre(get, {
      id: `${step.id}-nav`, kind: 'fleuvePerilNavigation', icon: 'nautique/bois-flottant', label: stepDetail(dataLabel(peril.label), t('step.evitement')),
      difficulty,
      surLeDR: drDeManoeuvre,
      surLaCible: malusDeLaBarre(get),
      stake: stakeRef('voyage', 'fleuve-peril-evitement', { values: { hits: onFail.hullHits, damagePerHit: onFail.damagePerHit } }, catalogue),
      contexte,
      meta: { perilId: peril.id },
    });
    return st ? { insert: [st] } : resolveRiverPerilConsequence(get, set, peril, { ...step, result: null });
  }
  if (peril.kind === 'obstacle' && peril.obstacle) {
    return { insert: [garanti(dieStep({
      id: `${step.id}-endurance`, kind: ENDURANCE_DU_BARRAGE, worldOwner: true, icon: 'nautique/bois-flottant', label: t('fleuve.enduranceDuBarrage', { mult: peril.obstacle.enduranceMult }),
      spec: { ...peril.obstacle.endurance.dice }, meta: { perilId: peril.id },
    }), step.id, 'dé de l’Endurance du barrage')] };
  }
  return resolveRiverPerilConsequence(get, set, peril, { ...step, result: null });
}

/** Le bateau de la descente en cours subit le péril `perilId`, survenu hors des périls de sa route. SYL 09 l.137-139 */
export function subirLePeril(get: Get, set: Set, perilId: string): EntreeDuJournal[] {
  const peril = garanti(findRiverPeril(perilId, get().catalogue), perilId, 'péril fluvial');
  const { applique = [], insert = [] } = perilSurvenu(get, set, peril, { id: idDansLaSequence(get, `fleuve-${perilId}`, accueilDuMonde(get())) });
  for (const suite of insert) pushStep(set, suite, accueilDuMonde);
  return applique;
}

/** Les genres d'étape que ce module déclare (table `appliers`). */
export const GENRES_D_ETAPE = [
  FORCE_DU_VENT, DIRECTION_DU_VENT, VENT_DU_FLEUVE, RAME_FORCEE, RIVER_EXPOSURE_KIND, 'fleuveReparationDeCommande', 'fleuveNavigation', 'fleuveBarreurSansVoile', 'fleuveVirementDeBord', 'fleuveChavirage', 'fleuveRedressement',
  'fleuveGreement', 'fleuveTestDePeril', 'fleuveChoixDObstacle', OBJETS_DU_BARRAGE, ENCOMBREMENT_DU_BARRAGE, 'fleuvePerilNavigation', 'fleuveReparationDeBreche',
  'fleuveDetectionDePeril', 'fleuveEcluse', 'fleuveManoeuvreDEcluse', CHOC_A_L_ECLUSE, PORTE_DE_L_ECLUSE, TRAVAUX_DE_LA_PORTE, HEURES_DES_TRAVAUX, BLESSURES_DE_LA_PORTE, AMENDE_DE_L_ECLUSE, 'fleuveEchouageForce', 'fleuve-reparation-temporaire', ENDURANCE_DU_BARRAGE, BLESSURES_DU_BARRAGE,
  CHANCE_DE_PERIL, CHANCE_DE_BRECHE, CHANCE_D_ECHOUAGE, BLESSURES_DU_CALFATAGE,
] as const;

const APPLIERS = {
  [FORCE_DU_VENT]: () => {},
  [DIRECTION_DU_VENT]: () => {},
  /** Le vent du jour se pose, la journée s'ouvre. MSRC 28 l.5 */
  [VENT_DU_FLEUVE]: (get, set, step, _hero, { steps }) => {
    const { travelPlan, worldMap, catalogue } = get();
    const plan = garanti(travelPlan, VENT_DU_FLEUVE, 'descente en cours');
    const route = garanti(worldMap?.routes.find((r) => r.id === plan.routeId), plan.routeId, 'route de la descente');
    const { apres } = step.meta ?? {};
    if (apres === 'secours' || apres === 'reparation') return { insert: ouvrirLaJournee(get, set, route, apres) };
    const river = garanti(plan.river, VENT_DU_FLEUVE, 'descente en cours');
    const tire = (id: string) => steps.find((s) => s.kind === id)?.table?.result?.die;
    const { windForces, windDirections } = navigationFluviale(catalogue);
    const vent = river.windForce === undefined
      ? { windForce: findTableEntry(windForces.entries, garanti(tire(FORCE_DU_VENT), FORCE_DU_VENT, 'force tirée')).id,
        windDir: findTableEntry(windDirections.entries, garanti(tire(DIRECTION_DU_VENT), DIRECTION_DU_VENT, 'direction tirée')).id }
      : { windForce: forceDuJour(riverForces(catalogue), river.windForce, steps) };
    set({ travelPlan: { ...plan, river: { ...river, ...vent, ventDu: undefined } } });
    return { insert: ouvrirLaJournee(get, set, route) };
  },
  /** L'embarcation gagne le Mouvement du jour, le rameur son État. CRB 032 l.69 */
  [RAME_FORCEE]: (get, set, step, rameur) => {
    const { worldMap, catalogue } = get();
    const force = mouvementForceALaRame(catalogue);
    if (!step.result || !rameur || !force) return;
    const applique: EntreeDuJournal[] = [];
    if (step.result.success) {
      const m = palierDuJet(step.result.sl, step.result.roll ?? null, catalogue) === 'stupefiant' ? force.stupefiante : force.reussite;
      patchDay(get, set, { kmForces: m * baseHoursPerDay(garanti(worldMap, RAME_FORCEE, 'carte de la descente')) });
      applique.push(entreeDeCompte({ flux: 'voyage', quoi: 'rythmeForce', m }));
    }
    return { applique: [...applique, ...poserLEtat(rameur, force.etat.id, 1, catalogue, { auteur: null, source: { entite: { kind: 'regle', id: 'forcer-la-rame' } } })] };
  },
  [RIVER_EXPOSURE_KIND]: (get, _set, step) => {
    if (!step.result) return {};
    if (!step.result.success) return {};
    const mode = step.meta?.exposureMode as import('../data').WaterExposureMode;
    const source = step.meta?.exposureSource as string | undefined;
    return { insert: etapesDExpositionHydrique(get, effectTargets(get(), 'groupe'), { mode, source }, 'fleuveExposition') };
  },
  /** Le Test réussi rend les commandes, les rames à la godille (`apresLaReparation`). MSRC 29 l.35-43, MSRC 30 l.11 */
  fleuveReparationDeCommande: entrepris((get, set, step) => {
    if (!step.result?.success) return;
    const source = { libelle: t('step.riverRepair') };
    const rendus = aReparerEnRoute(get);
    oublierLesCritiques(get, set, critiquesQuiPosent(get, rendus));
    return { applique: etatDuBateau(get, set, (c, cat) => rendus.flatMap((id) => retirerLEtat(c, id, 'tous', cat, source))) };
  }),
  /** MSRC 27 l.9 */
  fleuveNavigation: entrepris(accompagneALaBarre((get, set, step) => {
    patchDay(get, set, { timonier: step.actorId, ...(step.result && !step.result.success ? { forceDrift: true } : {}) });
  })),
  /** MSRC 27 l.11 */
  fleuveBarreurSansVoile: entrepris((get, set, step) => {
    if (step.result) patchDay(get, set, { ralentissement: ralentissementSansVoile(step.result, get().catalogue) });
  }),
  /** MSRC 28 l.23 */
  fleuveVirementDeBord: entrepris(accompagneALaBarre((get, set, step) => {
    if (step.result && !step.result.success) patchDay(get, set, { pourcentageDuVent: 0 });
  })),
  /** Chavirage (note 4, MSRC 28 l.24) : voile retirée à temps → dérive ; sinon le redressement s'ouvre Round par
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
  /** Redressement d'un bateau renversé, UN Round = UNE étape (note 4, MSRC 28 l.24) : réussi → le bateau est
   *  redressé ; échoué → le Round suivant s'insère tant qu'il en reste (BE), sinon le bateau coule. */
  fleuveRedressement: entrepris((get, set, step) => {
    if (!step.result) return;
    const round = Number(step.meta?.rightRound ?? 0);
    const be = Number(step.meta?.rightRounds ?? 1);
    if (step.result.success) {
      return { applique: etatDuBateau(get, set, (coque, cat) => retirerLEtat(coque, CHAVIRE, 'tous', cat, { libelle: t('step.fleuveRedressement') })) };
    }
    return redresserOuCouler(get, set, { ...step, id: step.id.replace(/-right-\d+$/, '') }, round + 1, be, []);
  }),
  /** Gréement en péril : sans barreur, l'étape n'a aucun Test. MSRC 28 l.25 ; LDB 09 l.30 */
  fleuveGreement: (get, set, step) => {
    if (step.result?.success) return;
    const refus = step.result ? [] : [entreeDeRefus(refusPersonneNePeutTenter(barreDuJour(get).test))];
    const applique = [...refus, ...subirLeCritique(get, set, chavirageDe(get().catalogue).failCritLocation), ...perdreLeControle(get, set)];
    patchDay(get, set, { forceDrift: true });
    return { applique };
  },
  /** La chance du péril tombe au monde, sauf si le bateau a déjà coulé. MSRC 31 l.3-33, MSRC 32 l.3-17 */
  fleuveTestDePeril: (get, _set, step) => {
    const peril = findRiverPeril(String(step.meta?.perilId ?? ''), get().catalogue);
    if (!peril || aCoule(get())) return;
    return { insert: [desDuMonde(`${step.id}-chance`, CHANCE_DE_PERIL, dataLabel(peril.label), Number(step.meta?.chancePct ?? 0), step.meta)] };
  },
  /** Le péril survenu : son Test d'évitement, les dés de son barrage, ou l'œil du timonier. MSRC 31 l.3-33, MSRC 32 l.3-17 */
  [CHANCE_DE_PERIL]: (get, set, step) => {
    const peril = step.result?.success && findRiverPeril(String(step.meta?.perilId ?? ''), get().catalogue);
    if (!peril) return;
    return perilSurvenu(get, set, peril, step);
  },
  [ENDURANCE_DU_BARRAGE]: (get, _set, step) => {
    const { perilId } = step.meta ?? {};
    const obstacle = findRiverPeril(String(perilId ?? ''), get().catalogue)?.obstacle;
    if (!obstacle || !step.de?.result) return;
    return { insert: [garanti(dieStep({
      id: `${step.id}-blessures`, kind: BLESSURES_DU_BARRAGE, worldOwner: true, icon: 'nautique/bois-flottant', label: t('fleuve.blessuresDuBarrage'),
      spec: { ...obstacle.blessures.dice }, unite: t('jet.unite.blessures'), meta: { perilId, endurance: step.de.result.total * obstacle.enduranceMult },
    }), step.id, 'dé des Blessures du barrage')] };
  },
  [BLESSURES_DU_BARRAGE]: (get, _set, step) => {
    if (!step.de?.result) return;
    const barrage = { perilId: String(step.meta?.perilId ?? ''), endurance: Number(step.meta?.endurance), blessures: step.de.result.total, rang: 0 };
    const choix = choixAuBarrage(get, step.id, barrage);
    return choix ? { insert: [choix] } : undefined;
  },
  /** Le choix au barrage : forcer au bélier, dont les Dégâts vont à la coque et au barrage, qui tient tant qu'il lui reste
   *  des Blessures ; ou déblayer à la main, aux dés de ses objets puis de leur Encombrement. MSRC 31 l.11 */
  fleuveChoixDObstacle: (get, set, step) => {
    const peril = findRiverPeril(String(step.meta?.perilId ?? ''), get().catalogue);
    if (!peril?.obstacle) return;
    const coque = get().travelPlan!.vehicle!;
    if (step.chosen === 'forcer') {
      const { ramDamage } = peril.obstacle;
      const applique = damageVesselHull(get, set, coque, ramDamage, { label: peril.label });
      const endurance = Number(step.meta?.endurance);
      const blessures = Number(step.meta?.blessures) - (ramDamage - bonus(endurance));
      if (blessures <= 0) return { applique };
      const choix = choixAuBarrage(get, String(step.meta?.idDuBarrage), { perilId: peril.id, endurance, blessures, rang: Number(step.meta?.rang) + 1 });
      return { applique, ...(choix ? { insert: [choix] } : {}) };
    }
    const geste = entreeDeGeste(null, { verbe: 'deblayer', obstacle: { category: 'riverPerils', id: peril.id } });
    if (!peril.clear) return { applique: [geste] };
    return { applique: [geste], insert: [garanti(dieStep({
      id: `${step.id}-objets`, kind: OBJETS_DU_BARRAGE, worldOwner: true, icon: 'nautique/bois-flottant', label: t('fleuve.objetsDuBarrage'), spec: { ...peril.clear.objects.dice }, meta: step.meta,
    }), step.id, 'dé des objets du barrage')] };
  },
  [OBJETS_DU_BARRAGE]: (get, _set, step) => {
    const clear = findRiverPeril(String(step.meta?.perilId ?? ''), get().catalogue)?.clear;
    if (!clear || !step.de?.result) return;
    const { dice } = clear.encPerObject;
    return { insert: [garanti(dieStep({
      id: `${step.id}-enc`, kind: ENCOMBREMENT_DU_BARRAGE, worldOwner: true, icon: 'nautique/bois-flottant', label: t('fleuve.encombrementDuBarrage'), spec: { ...dice, n: dice.n * step.de.result.total }, unite: 'Enc', meta: step.meta,
    }), step.id, 'dé de l’Encombrement du barrage')] };
  },
  /** MSRC 31 l.11 */
  [ENCOMBREMENT_DU_BARRAGE]: (get, set, step) => {
    const clear = findRiverPeril(String(step.meta?.perilId ?? ''), get().catalogue)?.clear;
    if (!clear || !step.de?.result) return;
    return { applique: perdreDesHeures(get, set, heuresDeDeblaiement(clear, step.de.result.total)) };
  },
  /** L'écluse atteinte, manœuvrée par qui tient la barre du jour, sinon par qui le groupe désigne ; un bateau coulé ou
   *  échoué ne s'y présente pas, ni celui que la dérive ou les travaux du jour laissent en amont (`kmDuJour`), et une porte
   *  détruite attend d'abord ses travaux. MSRC 24 l.7-25 */
  fleuveEcluse: (get, set, step, _hero, ctx) => {
    const { party, travelPlan, worldMap, catalogue } = get();
    if (aCoule(get()) || hasCondition(travelPlan!.vehicle!, ECHOUE, catalogue)) return;
    const route = worldMap?.routes.find((r) => r.id === travelPlan!.routeId);
    if (route && step.meta?.rang !== undefined && !eclusesAtteintes(route, travelPlan!, kmDuJour(get, travelPlan!.river!.day)).includes(Number(step.meta.rang))) return;
    const { porteAbimee = 0, blessuresDeLaPorte = Infinity } = travelPlan!.river!;
    if (porteAbimee > blessuresDeLaPorte) return { insert: [travauxDeLaPorte(get, step.id, { dehors: true })] };
    const barreur = party.find((h) => h.id === ctx.steps.find((s) => s.kind === 'fleuveNavigation')?.actorId);
    return entrerDansLEcluse(get, set, step.id, barreur ? [barreur] : equipageApte(party));
  },
  /** La réussite fait entrer le bateau ; l'échec le heurte (`heurterLEcluse`), d'un choc au sort quand son palier en a
   *  plusieurs. MSRC 24 l.23-36 */
  fleuveManoeuvreDEcluse: entrepris((get, set, step) => {
    if (!step.result) return;
    if (step.result.success) return { insert: entreeDansLEcluse(get, set, step.id) };
    const { sl } = step.result;
    const { chocs } = palierDeLEcluse(ecluseDuFleuve(get().catalogue).ecluse, sl);
    if (chocs.length === 1) return heurterLEcluse(get, set, step.id, sl, 0);
    return { insert: [garanti(dieStep({
      id: `${step.id}-choc`, kind: CHOC_A_L_ECLUSE, worldOwner: true, icon: 'nautique/coque', label: t('fleuve.chocALEcluse'), spec: { n: 1, sides: chocs.length }, meta: { dr: sl },
    }), step.id, 'dé du choc à l’écluse')] };
  }),
  /** MSRC 24 l.36 */
  [CHOC_A_L_ECLUSE]: (get, set, step) => (step.de?.result ? heurterLEcluse(get, set, step.id, Number(step.meta?.dr), step.de.result.total - 1) : undefined),
  /** MSRC 24 l.25 */
  [PORTE_DE_L_ECLUSE]: (get, set, step) => {
    if (step.de?.result) patchLeFleuve(get, set, { blessuresDeLaPorte: step.de.result.total });
  },
  /** Réussi ou manqué, le Test du charpentier prend ses heures. MSRC 24 l.25 */
  [TRAVAUX_DE_LA_PORTE]: (get, _set, step) => {
    if (!step.result) return;
    return { insert: [garanti(dieStep({
      id: `${step.id}-heures`, kind: HEURES_DES_TRAVAUX, worldOwner: true, icon: 'voyage/reparer', label: t('fleuve.heuresDesTravaux'), unite: 'h',
      spec: { ...ecluseDuFleuve(get().catalogue).ecluse.travaux.heures.dice }, meta: { ...step.meta, reussi: step.result.success },
    }), step.id, 'dé des heures de l’écluse')] };
  },
  /** Les heures passées, la réussite rend ses Blessures à la porte ; l'échec recommence le Test. MSRC 24 l.25 */
  [HEURES_DES_TRAVAUX]: (get, set, step) => {
    if (!step.de?.result) return;
    const { dice } = ecluseDuFleuve(get().catalogue).ecluse.travaux.blessures;
    const applique = perdreDesHeures(get, set, step.de.result.total);
    const { reussi, ...meta } = step.meta ?? {};
    if (!reussi) return { applique, insert: [travauxDeLaPorte(get, step.id, meta)] };
    return { applique, insert: [garanti(dieStep({
      id: `${step.id}-rendues`, kind: BLESSURES_DE_LA_PORTE, worldOwner: true, icon: 'voyage/reparer', label: t('fleuve.blessuresDeLaPorte'), spec: { ...dice }, meta,
    }), step.id, 'dé des Blessures rendues à la porte')] };
  },
  /** Les travaux reprennent tant que la porte n'est pas remise à neuf ; puis l'amende. MSRC 24 l.25 */
  [BLESSURES_DE_LA_PORTE]: (get, _set, step) => {
    if (!step.de?.result) return;
    const rendues = Number(step.meta?.rendues ?? 0) + step.de.result.total;
    if (rendues < (get().travelPlan!.river!.porteAbimee ?? 0)) return { insert: [travauxDeLaPorte(get, step.id, { ...step.meta, rendues })] };
    const { dice } = ecluseDuFleuve(get().catalogue).ecluse.travaux.amendeOr;
    return { insert: [garanti(dieStep({
      id: `${step.id}-amende`, kind: AMENDE_DE_L_ECLUSE, worldOwner: true, icon: 'nautique/coque', label: t('fleuve.amendeDeLEcluse'), spec: { ...dice }, unite: 'CO', meta: step.meta,
    }), step.id, 'dé de l’amende de l’écluse')] };
  },
  /** Le groupe paie la remise à neuf de la porte et l'amende, à hauteur de ce qu'il a. MSRC 24 l.25 */
  [AMENDE_DE_L_ECLUSE]: (get, set, step) => {
    if (!step.de?.result) return;
    const { travelPlan, catalogue } = get();
    const points = travelPlan!.river!.porteAbimee ?? 0;
    const du = points * ecluseDuFleuve(catalogue).ecluse.travaux.brassParPoint + toBrass({ gold: step.de.result.total, silver: 0, brass: 0 });
    patchLeFleuve(get, set, { porteAbimee: undefined, blessuresDeLaPorte: undefined });
    const paye = fromBrass(Math.min(du, toBrass(bourseDeLaCotisation(get()))));
    const debits = payFromGroup(get, set, paye, { motif: 'amende' });
    return {
      applique: debits ? faitsDuMouvement(get(), debits, -1, { libelle: t('fleuve.amendeDeLEcluse') }) : [],
      ...(step.meta?.dehors ? { insert: [approcheDeLEcluse(get, `${step.id}-retour`)] } : {}),
    };
  },
  /** Évitement INFLUENÇABLE d'un péril à Test de Navigation (Débris, MSRC 31 l.9) : le jet (`step.result`) décide
   *  de la collision → Dégâts à la coque via la conséquence commune. */
  fleuvePerilNavigation: accompagneALaBarre((get, set, step) => {
    const peril = findRiverPeril(String(step.meta?.perilId ?? ''), get().catalogue);
    if (!peril) return;
    return resolveRiverPerilConsequence(get, set, peril, step);
  }),
  /** Le calfatage d'une coque percée : une brèche colmatée, ses Blessures rendues au dé, puis la suivante. MSRC 29 l.59, MSRC 30 l.9-13 */
  fleuveReparationDeBreche: entrepris((get, set, step) => {
    if (!step.result) return;
    if (!step.result.success) return { applique: sinkBoat(get, set, { libelle: t('fleuve.naufrageParVoieDEau') }) };
    const { wounds } = get().travelPlan!.vehicle!;
    const source = { libelle: t('step.fleuveReparationDeBreche') };
    const percee = hasCondition(get().travelPlan!.vehicle!, COQUE_PERCEE, get().catalogue);
    const breche = percee ? COQUE_PERCEE : VOIE_D_EAU;
    oublierLesCritiques(get, set, critiquesQuiPosent(get, [breche]).slice(0, 1));
    const autres = percee ? critiquesQuiPosent(get, [breche]).length : 0;
    const applique = [
      ...etatDuBateau(get, set, (c, cat) => retirerLEtat(c, breche, percee ? stacks(c, breche, cat) - autres : 1, cat, source)),
      ...poserLaReparationTemporaire(get, set, source), // MSRC 30 l.13
    ];
    const suivante = autres > 0 ? calfatage(get, get().travelPlan!.vehicle!, idDansLaSequence(get, 'fleuve-breche', accueilDuMonde(get()))) : undefined;
    const insert = suivante ? [suivante] : [];
    if (wounds.current >= wounds.max) return { applique, insert };
    return { applique, insert: [garanti(dieStep({
      id: `${step.id}-blessures`, kind: BLESSURES_DU_CALFATAGE, worldOwner: true, icon: 'voyage/reparer', label: t('step.fleuveReparationDeBreche'),
      spec: { ...navigationFluviale(get().catalogue).temporaryRepair.woundsPerRepair.dice }, unite: t('jet.unite.blessures'),
    }), step.id, 'dé du calfatage'), ...insert] };
  }),
  [BLESSURES_DU_CALFATAGE]: (get, set, step) => {
    if (!step.de?.result) return;
    const coque = get().travelPlan!.vehicle!;
    const rendues = Math.min(coque.wounds.max - coque.wounds.current, step.de.result.total);
    return { applique: healVesselHull(get, set, coque, rendues, { label: t('step.fleuveReparationDeBreche') }) };
  },
  [CHANCE_DE_BRECHE]: (get, set, step) => {
    if (!step.result?.success || aCoule(get())) return;
    return { applique: subirLeCritique(get, set, 'parDefaut') };
  },
  [CHANCE_D_ECHOUAGE]: (get, set, step) => {
    if (!step.result?.success || aCoule(get())) return;
    const j: EntreeDuJournal[] = [];
    const insert = applyEchouageSteps(get, set, step.id, j);
    return { applique: j, ...(insert.length ? { insert } : {}) };
  },
  /** Le Test de détection du timonier : l'échec heurte le péril. MSRC 31 l.19 */
  fleuveDetectionDePeril: (get, set, step) => {
    const peril = findRiverPeril(String(step.meta?.perilId ?? ''), get().catalogue);
    if (!step.result || !peril?.onHit) return;
    if (step.result.success) return;
    const j: EntreeDuJournal[] = [];
    const insert = heurterLePeril(get, set, { ...peril, onHit: peril.onHit }, step.id, j);
    return { applique: j, insert: insert.length ? insert : undefined };
  },
  /** Renflouage (Force) : la réussite remet le bateau à flot. MSRC 29 l.55 */
  fleuveEchouageForce: entrepris((get, set, step) => {
    if (!step.result?.success) return;
    return { applique: etatDuBateau(get, set, (coque, cat) => retirerLEtat(coque, ECHOUE, 'tous', cat, { libelle: t('step.riverEchouage') })) };
  }),
  'fleuve-reparation-temporaire': entrepris((get, _set, step) => appliquerLaReparationTemporaire(step, navigationFluviale(get().catalogue).temporaryRepair.failDamage)),
} satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>;

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = { appliers: suiviDeLaReparationTemporaire(APPLIERS), famillesTirables: [tablesDuVent] } satisfies FragmentDeTables;
