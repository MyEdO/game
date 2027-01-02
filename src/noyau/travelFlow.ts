/**
 * Flux de VOYAGE (#T2) — résolution jour par jour d'un trajet sur la carte du monde.
 *
 * RAW (section « Voyage » du LDB, fichier source `51 - Magie du Chaos.md`) :
 *  - vitesse = Déplacement en km/h, le plus lent du groupe à pied (LDB 51 l.193) ; diligence M6 / barge M8
 *    (LDB 51 l.180-189, prix par km par passager — débités AVANT le départ) ;
 *  - marche forcée et fatigue d'Encombrement (`fatigueDeLaRoute`) : LDB 51 l.195 ; LDB 61 l.33, l.46-48 ; CRB 085 l.51 ;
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
import { kmDeLaRoute } from './mesureDesRoutes';
import { refusDEntrer, franchirLEntree } from './entree';
import { vaSurLeFleuve } from '../engine/coque';
import type { Flow } from '../data/schemas/defs-scenes/effets';
import { finirLeJourAuCamp, passerLeJourAuCamp } from './campDuTrajet';
import { quitterLeTrajet } from './finDuTrajet';
import { etapesDuJour, etapeDuCampDuSoir } from './etapesDuJour';
import { embarquer } from './voyageEnMer/bord';
import { pasDeLaReserve, reserveEpuisee } from './clockHooks';
import { cielSubiPar } from './meteoDuLieu';
import {
  fatigueDuJour,
  etapeDesBetesMenees,
} from './journeeEnSelle';
import {
  attelageDuTrajet,
  betesAttelees,
  coqueDuVehicule,
  naitreLAttelageLoue,
  refusDeRouler,
  vehiculeDeNouveauEnRoute,
  tractionDe,
  vehiculeDuGroupeEnRoute,
  vehiculesDeRoute,
} from './attelage';
import { marcherALaMachine, prendreLesStations } from './machineEnRoute';
import { laisserLesVehiculesCasses } from './possessionsFlow';
import { poursuitesEnVue } from './siteEnVue';
import { adversairesDeLaBande, dangersDeLaRoute, placeDeLAdversaire, sceneAuxAdversaires, type Bande } from './bandeDeRencontre';
import { sceneAuteurDuRegistre } from './monde/registreDesScenes';
import { garanti } from '../lib/garanti';
import { buildAuthorPerilSteps } from './authorPerils';
import { nightBands } from './nightBands';
import { etapesDeLaMarche } from './camp';
import { ouvrirLeRepos } from './ouvertureDuRepos';
import { type OpenRestOpts } from './chambresDuRepos';
import type { Jeu } from './etat';
import { laisserLesSedentaires } from './gages';
import { finirLePortage } from './lienDeLaBete';
import { quitterLeLieu } from './lieuFlow';
import { estLeNavireDeCampagne } from './monde/coqueDeCampagne';
import { laBeteEnJeu, meneurDuMonde, porteurParId, possessionEnJeu } from './monde/combatants';
import { emettreLeDeplacement } from './combatPlacement';
import { touchActors } from './combatOrParty';
import { addTravelHoursToday, fatigueDeLaRoute, hoursTravelledToday, travelDayBudget, heuresDeRoute } from './routeDuJour';
import { accosteEnToutLieu, estBateauFluvial, lieuDuGroupe, routeEnMer, placeById, type MapPlace, type MapRoute, designeLeLieu, nomDuLieu } from './worldMap';
import { otherEnd, routesConnues } from './routesDuPlan';
import { prendreLePassage } from './billetFlow';
import { TravelMode, distanceDeRoute } from '../engine/travel';
import { partyFullyMounted, partyMounts, profilDeRoute } from '../engine/mountTravel';
import { possessionLabel } from '../engine/possession';
import { type VerdictDePoursuite } from '../engine/pursuit';
import { vehicleCombatant, DIFFICULTE_DE_L_ALLURE_FORCEE, DIFFICULTE_DE_LA_BETE, ligneAllureForcee, RESISTANCE_DE_LA_BETE } from '../engine/vehicle';
import { MAIN_RENDUE } from './effets/marche';
import { applyLeafOps } from './effets/ops';
import { stakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import { entreeDe, type Catalogue, regle } from '../data/schemas/catalogue/catalogue';
import { momentDeLaRecuperation } from '../engine/regimeDesBlessures';
import { peutTenter, testValue } from '../engine/skills';
import { fromBrass } from '../engine/money';
import { condCtx, payFromGroup } from './bourseFlow';
import { refuseSi } from './verrousDeFiche';
import { surfaceTientLaMain } from './modalArbiter';
import { refuserGeste } from './refusVisible';
import { isTravelDaylight, minutesUntilNext, dayIndex, MINUTES_PER_DAY, duskMinute } from '../engine/clock';
import { dispenseParLePleinAir, groupeAuxAguets, campDu, campeAuSoir } from './travelPostes';
import { rangerLesEvenements } from './evenementDuJour';
import { jouerLaJournee } from './piloteDeCascade';
import { choiceStep, monoStep } from './rollSeam';
import { coutureStep } from './etapesSansTest';
import { pousseSi } from './bandes';
import { stepDetail } from './libellesDeJet';
import { type GroupeDuTest } from './jetDeGroupe';
import { rencontresDuJour } from './rencontresDeVoyage';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { drDuCritiqueDeNavire } from '../engine/shipCritical';
import { t } from '../i18n';
import { avecLaRouteFinie } from './compagnies';
import { etatInitialDEtape, maladiesAuDepart } from './voyageursDuTrajet';
import type { CascadeStep, PendingCascade } from './pendings/cascade';
import type { CascadeStepMeta } from './pendings/metaDEtape';
import { type Suite } from './pendings/cloture';
import { type RecapLine, recapDe } from './recapLine';
import { phaseOfKind } from './recapLine';
import { buildSeaPlan } from './voyageEnMer/traversee';
import { refusDuDepartEnMer } from './voyageEnMer/croisiere';
import { runSeaDay, startFastVoyage } from './voyageEnMer/journee';
import { cloturer } from './effets/suites';
import { zoneDuTrajet } from './voyageEnMer/meteo';
import { syncHullWoundsFromVessel, synchroniserAvariesDuNavire, coqueDuNavireDeCampagne } from './voyageEnMer/coque';
import { buildRiverPlan, propulsionsAuDepart } from './etatDeLaDescente';
import { runRiverDays } from './riverVoyageFlow';
import { buildAirPlan, volDeNuit } from './airVoyageFlow';
import { runAirDays } from './altitudeDuVol';
import type { BuiltCascadeStep } from './stepBrand';
import { sommeDesModificateursDR, verser, type Combatant, type ModificateursDuTest } from '../engine/types';

import type { Get, Set } from './flowTypes';
import { traverseeCommandee } from './voyageCadence';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { catalogueDu } from '../engine/catalogueDu';
import { refusDAcces } from '../engine/flowCore';
import { flowALaSuite } from '../engine/flowALaSuite';
import { CONDUITE_D_ATTELAGE, infligerLeProbleme, vehiculeAuPas, finirAPied } from './problemeDeVehicule';
import { nomDe } from '../engine/nom';
import { entreeDeGeste, entreeDeJalon, entreeDeRefus, entreeDeSansObjet, type EntreeDuJournal } from '../engine/journal';
import { type RaisonDuRefus } from '../engine/raisonsDuRefus';
import { dataLabel } from '../data/schemas/dataLabel';
import { arriverAuTerme, soignerALArrivee } from './arriveeDuVoyage';
import {
  departureGated,
  devisDeTrajet,
  differerALAube,
  embarqueEnPassager,
  type EmbuscadeDeRoute,
  type LandDayContext,
  log,
  openRouteHalt,
  type OptionsDeDepart,
  refusDuTrajet,
  type TravelPlan,
  type TravelRecap,
  type TravelRecapDay,
  type TravelThen,
  type DevisDeTrajet,
} from './devisDeTrajet';
import { dansLaScene, meteoQuiTient, vitesseDuTrajet } from './meteoDuTrajet';
import { PERIL_DIFFERE } from './genresDuTrajet';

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

/** Le trajet se fait-il par les eaux, sur un bateau : en mer, ou en `mode` qui va sur un fleuve ? VDM 61 l.21 */
export const parLesEaux = (route: MapRoute, mode: TravelMode, cat: Catalogue): boolean =>
  routeEnMer(route, cat) || vaSurLeFleuve(mode, cat);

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
  if (opts.propulsion !== undefined && !propulsionsAuDepart(s, route, mode, catalogueDu(s)).includes(opts.propulsion)) return { motif: 'modeNonDesservi' };
  const refus = refusDuTrajet(s, 'groupe', route, from.id, mode, opts) ?? (parLesEaux(route, mode, catalogueDu(s)) ? refusDEntrer(s, 'eaux') : null);
  if (refus !== null || !routeEnMer(route, catalogueDu(s))) return refus;
  // Lustria 87 l.75
  if (s.blocus[from.id]) return { motif: 'portBloque' };
  if (mode !== 'mer') return null;
  const { vessel } = s;
  if (vessel?.escale !== undefined && vessel.escale !== from.id && estBateauFluvial(vessel, catalogueDu(s))) return { motif: 'pasAQuai' };
  return refusDuDepartEnMer(() => s, route.voie?.id);
}

/** Close avant le soir, la journée de route garde ses repos et ses arrêts : ils mènent au crépuscule la halte de jour du trajet par voie
 *  terrestre, dont la clôture suit (`continueTravelDayAfterCascade`). Rend `false` là où la halte s'ouvre tout de suite. Valeur maison.
 *  LDB 51 l.195 ; MyEdO/game#2552 */
function arretsJusquAuSoir(get: Get, set: Set, land: LandDayContext): boolean {
  const { gameTime, catalogue } = get();
  if (!isTravelDaylight(gameTime, catalogue)) return false;
  const arrets = avancerLeTrajet(get, minutesUntilNext(gameTime, duskMinute(catalogue)));
  set({ travelPlan: { ...garanti(get().travelPlan, 'arretsJusquAuSoir', 'trajet en cours'), land } });
  jouerLaJournee(get, set, arrets, { title: t('tf.titreDuJour'), purpose: 'travelDay' }, false);
  return true;
}

/** Les voyageurs paient les péages et octrois de leur devis, de leur `cotisation` (`payFromGroup`, motif `peage`), par avance,
 *  aux parts réglées du passage (`Depense.parts`), qu'ils paient ensuite ; chaque porteur débité reçoit son fait d'argent au journal. EDOC 059 l.9 ; MyEdO/game#7624 */
export function payerLesPeages(get: Get, set: Set, { peages, passage }: Pick<DevisDeTrajet, 'peages' | 'passage'>, cotisation?: Parameters<typeof payFromGroup>[4]): void {
  if (!peages) return;
  get().ecrireAuJournal(garanti(payFromGroup(get, set, fromBrass(peages), { motif: 'peage', source: { libelle: t('tour.journal.peages') }, parts: 'passage', suite: !!passage?.cost }, cotisation), 'péages', 'péages payables (`refusDuTrajet`)').faits);
}

/** Démarre un voyage depuis le lieu courant le long d'une route de la carte. */
export function partirEnVoyage(get: Get, set: Set, routeId: string, mode: TravelMode, demande: OptionsDeDepart = {}): void {
  const opts = { ...demande, cadence: demande.cadence ?? get().cadenceDeVoyage };
  if (refuseSi(get, set, (s) => refusDeDepart(s, routeId, mode, opts))) return;
  const { from, route, to } = trajetDIci(get(), routeId) as Exclude<ReturnType<typeof trajetDIci>, { refus: unknown }>;
  const { catalogue } = get();
  const devis = devisDeTrajet(get(), 'groupe', route, from.id, mode, opts);

  // Porte d'heure de départ (maison `voyage-heure-de-depart`, #340) : terre (pied/monture) et fleuve
  // JOUÉ ne s'ébranlent que de l'aube au crépuscule. La MER est exemptée (voguer de nuit = équipage +
  // installations, MDG 78 l.75). De nuit → on mémorise le trajet et on propose « Attendre l'aube ».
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
  if (parLesEaux(route, mode, catalogue) && !franchirLEntree(get, set, 'eaux', { verbe: 'partirEnVoyage', args: [routeId, mode, { ...opts }] })) return;
  laisserLesSedentaires(get, set, 'groupe');
  payerLesPeages(get, set, devis);
  prendreLePassage(get, set, 'groupe', mode, devis.passage);

  // Route MARITIME (MDG 59-81) : se voyage sur le NAVIRE DE CAMPAGNE — mode 'mer', distance en
  // MILLES, résolution du jour déléguée à `voyageEnMer/` (météo/vent, Tests d'équipage, événements).
  if (mode === 'mer') {
    const seaOpts = { pace: opts.rythme, propulsion: opts.propulsion, cadence: opts.cadence };

    // Le navire appareille : il n'est plus à quai (`escale`, posé à l'accostage), le constructeur de navires, les
    // rations et les altérations du marché de l'escale sont levés. MDG 79 l.171, l.173, l.174, l.180, l.181
    const vessel = get().vessel;
    if (vessel?.escale !== undefined) {
      const { escale: _quai, constructeurDEscale: _c, rationsDEscale: _r, ...enMer } = vessel;
      set({ vessel: enMer, alterationsDuMarche: get().alterationsDuMarche.filter((a) => a.jusqua !== 'escale') });
    }
    // Traversée RAPIDE (MDG 78 l.21-37) : un seul Test de Rude épreuve résout tout le trajet, hors d'une zone de mer au
    // Test quotidien (SWC 02 l.49) et d'un Détroit que le navire ne remonte pas (MDG 67 l.43).
    if (opts.fast && !zoneDuTrajet(get, from.id, to.id, kmDeLaRoute(get().worldMap, route)) && startFastVoyage(get, set, routeId, from.id, to.id, route, seaOpts)) return;
    const seaPlan = garanti(buildSeaPlan(get, routeId, from.id, to.id, route, seaOpts), routeId, 'plan de traversée (`refusDuDepartEnMer`)');
    set({ travelPlan: seaPlan, worldMapOpen: false, travelRecap: null, ...quitterLeLieu(get()) });
    log(get, set, [entreeDeJalon({
      flux: 'voyage', moment: 'depart', vers: designeLeLieu(get().worldMap, to.id), distance: distanceDeRoute(kmDeLaRoute(get().worldMap, route), routeEnMer(route, get().catalogue)),
      moyen: { navire: { id: seaPlan.vehicle!.id, nom: nomDe(seaPlan.vehicle!) }, eaux: 'mer' },
    })]);
    cloturer(get, set, embarquer(get, set), [{ verbe: 'poursuivreLaTraversee' }]);
    return;
  }


  // Route FLUVIALE JOUÉE (MSRC 26 « Navigation fluviale ») : sur une embarcation (barge…), la descente
  // se JOUE jour par jour (Test de Navigation, table des vents, périls, chavirage) au lieu d'un transport
  // payant. Repli sur le transport payant (« on paie un passeur ») si aucun batelier/embarcation.
  // EER 014 l.7-45 : un vol part de même, sans passage à payer.
  if (devis.coqueFluviale || devis.coqueAerienne) {
    const eaux = devis.coqueAerienne ? 'air' : 'fleuve';
    const navirePlan = garanti((eaux === 'air' ? buildAirPlan : buildRiverPlan)(get, routeId, from.id, to.id, route, mode, { cadence: opts.cadence, rythme: opts.rythme, propulsion: opts.propulsion }),
      routeId, 'plan de descente ou de vol');
    const { vessel } = get();
    const appareillage: Partial<Pick<Jeu, 'vessel'>> = {};
    if (vessel?.escale !== undefined && accosteEnToutLieu(vessel, get().catalogue) && estLeNavireDeCampagne(navirePlan.vehicle, vessel)) {
      const { escale: _quai, ...enNavigation } = vessel;
      appareillage.vessel = enNavigation;
    }
    set({ travelPlan: navirePlan, worldMapOpen: false, travelRecap: null, ...quitterLeLieu(get()), ...appareillage });
    log(get, set, [entreeDeJalon({
      flux: 'voyage', moment: 'depart', vers: designeLeLieu(get().worldMap, to.id), distance: distanceDeRoute(kmDeLaRoute(get().worldMap, route), routeEnMer(route, get().catalogue)),
      moyen: { navire: { id: navirePlan.vehicle!.id, nom: nomDe(navirePlan.vehicle!) }, eaux },
    })]);
    cloturer(get, set, embarquer(get, set), [{ verbe: 'poursuivreLaTraversee' }]);
    return;
  }

  // Coque transitoire du véhicule du trajet (`Combatant` à PV depuis `vehicles.json` hull) — encaisse les
  // Dégâts des Problèmes de véhicule (`subirLeProbleme`). EDOC 044 l.72
  const fiche = entreeDe('vehicles', mode, catalogue);
  const enPassager = embarqueEnPassager(route, mode, catalogue);
  const coque = devis.possede ? coqueDuVehicule(devis.possede, catalogue) : !enPassager && fiche && vehicleCombatant(fiche);
  const vehicle = coque && { ...coque, camp: 'groupe' as const };
  laisserLesVehiculesCasses(get, set);
  const attelage = devis.possede ? [] : naitreLAttelageLoue(mode, catalogue);
  const plan: TravelPlan = {
    routeId, fromPlaceId: from.id, toPlaceId: to.id, mode, departAt: get().gameTime, diseasesAtStart: maladiesAuDepart(get(), 'groupe'),
    hoursPerDay: hours, km: kmDeLaRoute(get().worldMap, route), kmDone: 0, interrupted: false,
    orders: { cadence: opts.cadence },
    ...(allure ? { allure } : {}),
    ...(devis.possede && opts.rythme ? { rythme: opts.rythme } : {}),
    ...(devis.contourne ? { contourne: true as const } : {}),
    ...etatInitialDEtape(get(), 'groupe', routeId, devis),
    ...(vehicle ? { vehicle } : {}),
    ...(attelage.length ? { attelage } : {}),
  };
  set({ travelPlan: plan, worldMapOpen: false, travelRecap: null, ...(devis.possede ? { party: prendreLesStations(get(), devis.possede) } : {}), ...quitterLeLieu(get()) });
  log(get, set, [entreeDeJalon({
    flux: 'voyage', moment: 'depart', vers: designeLeLieu(get().worldMap, to.id), distance: distanceDeRoute(kmDeLaRoute(get().worldMap, route), routeEnMer(route, get().catalogue)),
    moyen: allure ? { mode, allure } : { mode },
  })]);
  const meneur = meneurDuMonde(get());
  if (meneur) emettreLeDeplacement(get, set, meneur);
  if (enPassager) {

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
  if (rendue) vehicle = { ...rendue, camp: 'groupe' };
  set({ travelPlan: { ...plan, interrupted: false, halteDue: undefined, recap: undefined, ...logClos, ...(vehicle ? { vehicle } : {}) }, worldMapOpen: false, travelRecap: null, ...(possede ? { party: prendreLesStations(get(), possede) } : {}) });
  finirAPied(get, set);
  log(get, set, [entreeDeJalon({ flux: 'voyage', moment: 'reprise' })]);
  if (plan.halteDue) return ouvrirLeRepos(get, set, plan.halteDue);
  // Mer (#275 Ronde 2 cran 3, Décision c) : `runSeaDay` ne ré-entre dans AUCUNE FSM — si une cascade de
  // voyage vit ENCORE (suspendue derrière le combat qui vient de finir), son garde de tête est un no-op
  // (l'arbitre la remontre) ; sinon elle enchaîne le jour suivant (`buildSeaDayCascade`).
  if (plan.sea || plan.river || plan.air) cloturer(get, set, embarquer(get, set), [{ verbe: 'poursuivreLaTraversee' }]);
  else runTravelDays(get, set);
}

/** Le récapitulatif du segment de voyage qui part de `plan`, ses journées `days`. PUR. */
export function segmentDuVoyage(plan: TravelPlan, days: TravelRecapDay[]): TravelRecap {
  return { depart: plan.fromPlaceId, arrivee: plan.toPlaceId, route: plan.routeId, mode: plan.mode, status: 'arrived', km: plan.km, kmDone: plan.kmDone, days };
}

/** Clôt le récapitulatif du segment de voyage : statut, distance parcourue, suite du trajet ; à l'arrivée, les bêtes de charge
 *  repartent (`finirLePortage`). */
export function finishRecap(get: Get, set: Set, recap: TravelRecap | null | undefined, status: TravelRecap['status'], then?: TravelThen, dureeMin?: number): void {
  if (!recap) return;
  recap.status = status;
  recap.kmDone = get().travelPlan?.kmDone ?? recap.km;
  set({ travelRecap: { ...recap, days: [...recap.days], then: structuredClone(then), dureeMin } }); // #2097
  if (status !== 'arrived') return;
  const parties = finirLePortage(get, set);
  if (parties.length) log(get, set, parties);
}

/** La halte `opts` d'un voyage interrompu attend sa reprise (`TravelPlan.halteDue`), et le récapitulatif du segment se clôt ; faux,
 *  rien n'attend. MyEdO/game#6190 */
export function faireAttendreLaHalte(get: Get, set: Set, opts: OpenRestOpts): boolean {
  const { travelPlan } = get();
  if (!opts.travelHalt || !travelPlan?.interrupted) return false;
  set({ travelPlan: { ...travelPlan, halteDue: opts } });
  finishRecap(get, set, segmentDuVoyage(travelPlan, []), 'interrupted');
  return true;
}

/** Boucle jour par jour jusqu'à l'arrivée (ou l'interruption par une péripétie). */
export function runTravelDays(get: Get, set: Set): void {
  const worldMap = get().worldMap!;
  // Récapitulatif du SEGMENT (audit M4) — depuis le départ, ou depuis la reprise.
  const plan0 = get().travelPlan;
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
    if (!route || !to) { quitterLeTrajet(get, set, 'groupe'); return; }
    // Le camp qu'une interruption a coupé. DSLF 116 l.5
    if (campDu(get(), 'groupe')) {
      set({ travelPlan: { ...plan, land: { marchHeroes: [] } } });
      jouerLaJournee(get, set, [etapeDuCampDuSoir('groupe')], { title: t('step.campDuSoir'), purpose: 'travelDay' }, traverseeCommandee(get()));
      return;
    }
    if (plan.stage?.reposAuCamp === 'du') {
      // Le soir du camp, la nuit d'abord : le jour de repos est celui du matin qui vient. DSLF 119 l.39
      if (heuresDeRoute(hoursTravelledToday(get())) > 0) {
        if (!arretsJusquAuSoir(get, set, { marchHeroes: [] })) openRouteHalt(get, set, route, []);
      } else resterAuCamp(get, set, recap);
      return;
    }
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
    // SWC 05 l.161, l.172-173 ; EDOC 044 l.87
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
      set({ travelPlan: null, ...avecLaRouteFinie(get(), get().compagnieDuGroupe, plan.routeId, get().gameTime) });
      log(get, set, [entreeDeJalon({ flux: 'voyage', moment: 'arrivee', lieu: designeLeLieu(get().worldMap, to.id) }), ...soignerALArrivee(get, set, 'groupe', plan.diseasesAtStart)]);
      finishRecap(get, set, recap, 'arrived', undefined, dureeMin);
      arriverAuTerme(get, set, to, plan.routeId);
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
      if (!arretsJusquAuSoir(get, set, { marchHeroes: [] })) openRouteHalt(get, set, route, []);
      return;
    }

    // Marche du jour : on avance l'horloge d'un bloc (PAS minute par minute, cf. en-tête).
    // Attelage FORCÉ au pas de course (EDOC 044 l.48) : la progression du jour se joue km par km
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
      jouerLaJournee(get, set, [...betes, premierKm, ...daySteps], { title: t('tf.titreDuJourForce'), purpose: 'travelDay' }, true);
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

    // Le jet de marche forcée est DIFFÉRÉ : la halte l'ouvre dans la cascade de la nuit, l'arrivée ou l'interruption le
    // joue à la clôture du jour.
    const { applique: surcharge, marchHeroes } = fatigueDeLaRoute(get, set, today0, plan.mode, prior, hoursToday);
    recapDay.lines.push(...recapDe(surcharge));
    log(get, set, surcharge);

    // EDOC 043 l.7-39 ; #340
    const enRoute = plan.mode === 'monture' ? partyMounts(party, get().possessions, get().catalogue)
      : possede && plan.allure ? betesAttelees(get(), possede.uid).map((possession) => ({ possession, profile: profilDeRoute(laBeteEnJeu(get(), possession), get().catalogue) })) : [];
    const fatigue = fatigueDuJour(get, set, enRoute, hoursToday, auPas ? 'pas' : plan.allure ?? 'pas', prior.mount);
    log(get, set, fatigue.applique);
    recapDay.lines.push(...recapDe(fatigue.applique));

    // Sous-système OPTIONNEL « Voyage par Étapes » (EDOC 050, parent `voyage-etapes`) : les Étapes que le jour ouvre
    // et clôt ; puis les PÉRIPÉTIES du jour (d'auteur puis table d10 RAW). TOUS les JETS du jour (Activités d'Étape,
    // Exposition de fin d'Étape, Survie/Perception des péripéties) sont des ÉTAPES d'une CASCADE influençable
    // (`purpose:'travelDay'`, Chance/Pacte/Résilience) — plus d'auto-résolution inline. Ordre RAW (EDOC 048 l.9)
    // : Météo → activités → péripéties.
    const daySteps = [...fatigue.insert, ...betes, ...buildTravelDayCascade(get, set, route, marchHeroes, kmDone, sante)];
    // Récap du SEGMENT posé sur le plan : la cascade suspend le `while`, donc son `recap`/`recapDay`
    // locaux ne survivent pas — `continueTravelDayAfterCascade` les relit depuis `plan.recap`.
    if (recap) set({ travelPlan: { ...get().travelPlan!, recap } });
    if (daySteps.length) {
      jouerLaJournee(get, set, daySteps, { title: t('tf.titreDuJour'), purpose: 'travelDay' }, true);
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

/** Reprise au MATIN après la halte de nuit, à la sortie du bilan de la fenêtre `repos` ; un combat né de la nuit interrompt le
 *  voyage. MyEdO/game#6190 */
export function continueTravelAfterNight(get: Get, set: Set): void {
  const plan = get().travelPlan;
  if (!plan || plan.interrupted) return;
  if (get().battle) return void set({ travelPlan: { ...plan, interrupted: true } });
  if (plan.sea) { runSeaDay(get, set); return; } // traversée maritime : la journée suivante est navale
  if (plan.river) { runRiverDays(get, set); return; } // descente fluviale : la journée suivante est fluviale
  if (plan.air) { runAirDays(get, set); return; }
  // Le transporteur repart au matin avec des bêtes fraîches (`maison`).
  if (plan.attelage) set({ travelPlan: { ...plan, attelage: naitreLAttelageLoue(plan.mode, get().catalogue) } });
  runTravelDays(get, set);
}

/**
 * Construit les ÉTAPES influençables du JOUR terrestre (cascade `purpose:'travelDay'`) — la MISE EN
 * SCÈNE des jets du jour, dans l'ORDRE de résolution RAW (EDOC 048 l.9) : les Étapes EDOC que le jour ouvre ou clôt
 * (`etapesDuJour`, jusqu'à `kmFin`, les km parcourus au soir ; `undefined` quand la chaîne de Conduite d'attelage les
 * ouvrira, `finirLaChaine`) ; puis les péripéties d'auteur et les rencontres du jour (`rencontresDuJour`).
 * LDB 51 l.208 ; CRB 076 l.183. Le build ne consomme pas d'aléa (les jets vivent dans les étapes / appliers). Renvoie `[]`
 * s'il n'y a AUCUN jet : l'appelant finalise alors directement.
 */
function buildTravelDayCascade(
  get: Get, set: Set, route: MapRoute, marchHeroes: string[], kmFin: number | undefined, sante: BuiltCascadeStep[] = [],
): CascadeStep[] {
  const steps = kmFin === undefined ? [] : [...sante, ...dansLaScene(get, etapesDuJour(get, 'groupe', kmFin))];

  const trajet = garanti(get().travelPlan, 'travelPlan', 'trajet en cours');
  // Les péripéties d'AUTEUR (une étape de MONDE par péril), puis les rencontres du jour (`rencontresDuJour`) :
  // un dé de MONDE à table, que le siège qui possède l'environnement POSE ou voit passer. LDB 51 l.208 ; CRB 076 l.183
  steps.push(...buildAuthorPerilSteps(get, route, PERIL_DIFFERE));
  steps.push(...dansLaScene(get, rencontresDuJour(get, 'groupe', trajet.log?.length ?? 0, route, 'route-peripetie')));
  if (trajet.etapes !== undefined && regle('voyage-etapes', get().catalogue) && campeAuSoir(get(), trajet)) steps.push(etapeDuCampDuSoir('groupe'));

  // Contexte du jour relu par la clôture (arrivée/halte, recalculée depuis `plan.kmDone` — posé avant
  // le build sur le chemin synchrone, ou par la chaîne `rythmeForceATerre` sur le chemin différé).
  // La suite différée d'une péripétie qui interrompt s'y posera (`interrompreLeTrajet`).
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
  // Le jour de repos dû ou pris au dernier camp se vit avant l'arrivée, qui suit son matin. DSLF 119 l.39
  const arrived = !get().travelPlan?.stage?.reposAuCamp && (get().travelPlan?.km ?? 0) - (get().travelPlan?.kmDone ?? 0) < 1e-9;
  const interrompu = get().travelPlan!.interrupted;
  // Sans halte, le Test de marche forcée suit la journée, et sa clôture la finit. LDB 51 l.195 ; MyEdO/game#5859
  const marche = interrompu || arrived ? etapesDeLaMarche(get, ctx?.marchHeroes ?? []) : [];
  if (marche.length) {
    set({ travelPlan: { ...get().travelPlan!, land: { ...ctx!, marchHeroes: [], forcedPaceResult: undefined } } });
    jouerLaJournee(get, set, nightBands(marche, get), { title: t('step.marcheForcee'), purpose: 'travelDay' }, false);
    return true;
  }
  if (!interrompu && !arrived && route && ctx && arretsJusquAuSoir(get, set, { ...ctx, forcedPaceResult: undefined })) return true;
  // Chaque sortie du jour (interruption, arrivée, halte) part avec ses événements rangés (#4005).
  if (recapDay) rangerLesEvenements(get, set, recapDay);
  // Le Plein air ou le camp réussi de l'Étape en cours dispense chacune de ses nuits. EDOC 053 l.15 ; DSLF 119 l.33
  const { stage: etape, log: joursClos } = get().travelPlan!;
  const jourClos = recapDay ?? joursClos?.slice(-1)[0];
  if (jourClos && etape && dispenseParLePleinAir(etape)) jourClos.pleinAir = true;

  // Efface le contexte transitoire du jour (l'Étape en cours, elle, tient jusqu'à la suivante) ; le `recap` d'un jour
  // INTERROMPU reste jusqu'à `reprendreLeVoyage`, qui le clôt au log (#2533, 2026-10-09 01:51).
  set({ travelPlan: { ...get().travelPlan!, land: undefined, interrupt: undefined, ...(interrompu ? {} : { recap: undefined }) } });

  // INTERRUPTION (une péripétie, sa suite différée ; une scène quittée en route) : le voyage s'arrête sur le récit.
  if (interrompu) {
    finishRecap(get, set, recap, 'interrupted', plan.interrupt);
    return true;
  }
  if (!route || !ctx) { quitterLeTrajet(get, set, 'groupe'); return true; }

  if (arrived) {
    // Durée RÉELLE du voyage — CAPTURÉE avant que `travelPlan` ne soit remis à `null`.
    const dureeMin = get().gameTime - garanti(plan.departAt, plan.routeId, 'départ du voyage');
    set({ travelPlan: null, ...avecLaRouteFinie(get(), get().compagnieDuGroupe, plan.routeId, get().gameTime) });
    const care = soignerALArrivee(get, set, 'groupe', plan.diseasesAtStart);
    if (recapDay) recapDay.lines.push(...recapDe(care));
    log(get, set, [entreeDeJalon({ flux: 'voyage', moment: 'arrivee', lieu: designeLeLieu(get().worldMap, plan.toPlaceId) }), ...care]);
    finishRecap(get, set, recap, 'arrived', undefined, dureeMin);
    arriverAuTerme(get, set, garanti(placeById(get().worldMap!, plan.toPlaceId), plan.toPlaceId, 'lieu d’arrivée'), plan.routeId);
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

/** Pose l'INTERRUPTION du jour de route ou de fleuve (relue par `continueTravelDayAfterCascade` et
 *  `continueRiverDayAfterCascade`), et son jalon ; deux embuscades n'en font qu'une (`embuscadeJointe`). */
export function interrompreLeTrajet(get: Get, set: Set, then: TravelThen): EntreeDuJournal[] {
  const plan = garanti(get().travelPlan, 'interrompreLeTrajet', 'trajet interrompu');
  // EDOC 053 l.31.
  const gardee: TravelThen = then.kind === 'ambush' && !then.noSurprise && groupeAuxAguets(plan.stage)
    ? { ...then, noSurprise: 'groupe' } : then;
  const interrupt = gardee.kind === 'ambush' && plan.interrupt?.kind === 'ambush' ? embuscadeJointe(plan.interrupt, gardee) : gardee;
  set({ travelPlan: { ...plan, interrupted: true, interrupt } });
  return [entreeDeJalon({ flux: 'voyage', moment: 'interruption', vers: designeLeLieu(get().worldMap, plan.toPlaceId) })];
}

/** Le groupe tombe dans l'embuscade de la route `route`, `surpris` ou non : l'interruption du jour (`interrompreLeTrajet`),
 *  dont la garde du groupe relève la surprise. Une rencontre à adversaire oppose la bande de la `rencontre`, celle d'une
 *  poursuite avec son `verdict`, sinon une bande que tirent les dangers de la route (`ouvrirLesNaissancesPuis`) ; une route sans embuscade, ou sans danger, le dit.
 *  LDB 51 l.221 ; EDOC 054 l.48 ; LSS 35 l.77 ; DSLF 113 l.27 ; MyEdO/game#7502 */
export function tomberDansLEmbuscade(get: Get, set: Set, route: MapRoute, surpris: boolean, rencontre?: { bande: Bande; verdict?: VerdictDePoursuite }): EntreeDuJournal[] {
  const { worldMap, catalogue } = get();
  const ambush = route.ambush;
  const plateau = ambush && sceneAuteurDuRegistre(ambush.scene.id);
  const attendUnAdversaire = !!plateau?.encounters.some((e) => e.id === ambush!.encounter && placeDeLAdversaire(plateau, e));
  const bande = attendUnAdversaire && rencontre?.bande.length ? rencontre.bande : undefined;
  const enDanger = attendUnAdversaire && !rencontre && !!worldMap && !!dangersDeLaRoute(worldMap, route, catalogue)?.candidats.length;
  if (!ambush || (attendUnAdversaire && !bande && !enDanger)) {
    noterSansEmbuscade(get, set, rangDeLaRencontre(get()));
    return [entreeDeSansObjet(nomDuLieu(get().worldMap, garanti(get().travelPlan, route.id, 'trajet de l’embuscade').toPlaceId), { op: 'embuscadeDeRoute' })];
  }
  return interrompreLeTrajet(get, set, { kind: 'ambush', scene: ambush.scene.id, entry: ambush.entry, encounter: ambush.encounter, noSurprise: !surpris, ...(enDanger && { route: route.id }), ...(bande && { bande }), ...(rencontre?.verdict && { poursuite: rencontre.verdict }) });
}

/** Le rang au jour de la rencontre en cours : le nombre d'événements qu'il a comptés (`noteEvent`). */
const rangDeLaRencontre = (s: Pick<Jeu, 'travelPlan'>): number => s.travelPlan?.evenements?.length ?? 0;

/** Écrit au jour de route en cours le rang de la rencontre sans adversaire, ou l'efface (`LandDayContext.sansEmbuscade`). */
const noterSansEmbuscade = (get: Get, set: Set, sansEmbuscade: number | undefined): void => {
  const plan = get().travelPlan;
  if (plan?.land) set({ travelPlan: { ...plan, land: { ...plan.land, sansEmbuscade } } });
};

/** Le jour de route en cours garde `flow` pour la victoire sur l'embuscade qui attend : `gardee` ; `sansObjet` quand la route
 *  n'en a tenu aucune, `libre` quand rien ne l'appelait. DSLF 114 l.7-75 */
export function garderPourLaVictoire(get: Get, set: Set, flow: Flow): 'gardee' | 'sansObjet' | 'libre' {
  const plan = get().travelPlan;
  if (plan?.interrupt?.kind === 'ambush') {
    set({ travelPlan: { ...plan, interrupt: { ...plan.interrupt, victoire: flowALaSuite(plan.interrupt.victoire, flow) } } });
    return 'gardee';
  }
  if (plan?.land?.sansEmbuscade !== rangDeLaRencontre(get())) return 'libre';
  noterSansEmbuscade(get, set, undefined);
  return 'sansObjet';
}

/** Ce que joue la victoire sur l'embuscade `then` : la suite de la rencontre d'auteur `onVictory`, puis la sienne. */
export const victoireDeLEmbuscade = (then: EmbuscadeDeRoute, onVictory: Flow | undefined): Flow | undefined =>
  then.victoire && flowALaSuite(onVictory, then.victoire);

/** Le groupe entre dans une copie neuve de la scène de l'embuscade `then`, sans ses déclencheurs ni ses dialogues, où la
 *  `bande` tient la place de l'adversaire (`sceneAuxAdversaires`), et le
 *  combat se lance. MyEdO/game#7502 ; #7589 */
export function entrerDansLEmbuscade(get: Get, then: EmbuscadeDeRoute, bande: Bande): void {
  const plateau = garanti(sceneAuteurDuRegistre(then.scene), then.scene, 'scène de l’embuscade');
  const attendue = garanti(plateau.encounters.find((e) => e.id === then.encounter), then.encounter, 'rencontre de l’embuscade');
  const place = garanti(placeDeLAdversaire(plateau, attendue), then.encounter, 'place de l’adversaire');
  const { adversaire: _, members: __, ...rencontre } = attendue;
  const scene = sceneAuxAdversaires({ ...plateau, id: get().forgerUnId('scene'), triggers: [], dialogues: [] }, place,
    [{ ...rencontre, surprise: 'groupe', adversaires: adversairesDeLaBande(bande) }], get().catalogue);
  get().entrerDansLaScene(scene, [then.encounter, victoireDeLEmbuscade(then, rencontre.onVictory), { noSurprise: then.noSurprise, convoi: true, ...(then.poursuite && { poursuite: then.poursuite }) }], then.entry);
}

/** Le Test de Résistance de chaque bête de l'attelage repassé au pas : celle d'un héros au siège de son propriétaire, celle du
 *  transporteur au monde. EDOC 044 l.48 ; #6875 */
export function epreuvesDesBetes(get: Get, idDuKm: string): BuiltCascadeStep[] {
  const { catalogue: cat, possessions } = get();
  return attelageDuTrajet(get()).flatMap(({ bete }, i) => monoStep({
    id: `${idDuKm}-bete-${i}`, kind: 'rythmeForceATerreBete', icon: 'voyage/charrette',
    label: stepDetail(t('step.beteDeLAttelage'), nomDe(bete)), difficulty: DIFFICULTE_DE_LA_BETE,
    ...(possessionEnJeu({ possessions }, bete.id)
      ? { actor: bete, ligne: { test: RESISTANCE_DE_LA_BETE, ciel: cielSubiPar(get(), bete.id) } }
      : { monde: nomDe(bete), ligne: { valeur: testValue(bete, RESISTANCE_DE_LA_BETE, undefined, cat), test: RESISTANCE_DE_LA_BETE } }),
    stake: stakeRef('voyage', 'route-bete-au-pas', undefined, cat),
    meta: { beteLiee: bete.id },
  }, cat) ?? []);
}

/** La bête de l'attelage que nomme l'étape `epreuve`. */
export const beteDeLEpreuve = (get: Get, epreuve: CascadeStep): Combatant =>
  garanti(porteurParId(get(), garanti(epreuve.meta?.beteLiee, epreuve.id, 'bête éprouvée')), epreuve.id, 'bête de l’attelage');

/** La bête de l'attelage que nomme l'étape `epreuve` subit `ops`, écrites sur elle. EDOC 044 l.48, l.72 */
export function eprouverLaBete(get: Get, set: Set, epreuve: CascadeStep, ops: GameOp[]): EntreeDuJournal[] {
  const lignes = applyLeafOps(get, set, beteDeLEpreuve(get, epreuve), { type: 'ops', ops }, { idNeuf: get().forgerUnId, auteurId: null });
  set(touchActors(get()));
  return lignes === MAIN_RENDUE ? [] : lignes;
}

/** Le véhicule du trajet, que l'étape ou la rangée `id` exige. */
export const vehiculeDuTrajet = (get: Get, id: string): Combatant => garanti(get().travelPlan?.vehicle, id, 'véhicule du trajet');

/** Le véhicule du trajet, son `conducteur` et ses occupants subissent la rangée `id`, `avant` ses entrées déjà dites ; ses dés tombés, la
 *  chaîne de Conduite se clôt sur le reste de `journee` (`cloreLePasDeCourse`), puis `suite`. EDOC 044 l.85-105 */
export function subirLeProbleme(get: Get, set: Set, id: string, journee: NonNullable<LandDayContext['forcedPaceResult']>, avant: readonly EntreeDuJournal[], suite: Suite, conducteur: Combatant | undefined) {
  const applique = infligerLeProbleme(get, set, vehiculeDuTrajet(get, id), get().party.filter((h) => !h.dead && !h.outOfRencontre), id, avant, conducteur);
  return { applique, suite: [{ verbe: 'cloreLePasDeCourse', journee }, ...suite] satisfies Suite };
}

/** Le groupe qui mène l'attelage forcé : `conducteur` garde les rênes tant qu'il peut les tenir, sinon le groupe désigne
 *  qui les prend. Les passagers d'un même véhicule sont adjacents (LDB 12 l.196) et la Conduite d'attelage n'est pas un
 *  Test de résistance (l.197). LDB 12 l.189 */
export const auxRenes = ({ party, catalogue }: Jeu & CatalogueDeLaPartie, conducteur: Combatant | undefined): GroupeDuTest =>
  ({ membres: party, ...(conducteur && peutTenter(conducteur, CONDUITE_D_ATTELAGE, catalogue) ? { impose: conducteur } : {}) });

/** L'étape du km `galloped` de l'allure forcée, `conducteur` aux rênes (`auxRenes`). EDOC 044 l.48 ; LDB 12 l.189 */
export function buildForcedPaceStep(s: Jeu & { catalogue: Catalogue }, conducteur: Combatant | undefined, kmLeft: number, galloped: number, km: number, hours: number): BuiltCascadeStep | undefined {
  const { catalogue } = s;
  const penalite: ModificateursDuTest = { mods: [], modsDR: [], sources: [] };
  verser(penalite, ligneAllureForcee(galloped, catalogue)); // EDOC 044 l.48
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
    test: CONDUITE_D_ATTELAGE, ligne: { ciel: (h) => cielSubiPar(s, h.id) },
    meta: { kmLeft, galloped, km, hours, ...(modificateurDR ? { modificateurDR } : {}) },
  }, catalogue);
}

export type Trajet = NonNullable<CascadeStepMeta['trajet']>;

/** Les Rounds du trajet, puis son horloge ; un franchissement en route précède les choix du camp du soir. Récupération
 *  en fin de jour : les Tests du jour se jouent avant le reliquat de trajet, dont l’étape de reprise reste dans la
 *  séquence du voyage, y compris si la table est sauvée à minuit. Une réserve que l'horloge épuise coupe le trajet à sa minute, et
 *  un choix rend la main avant le reste ; épuisée, chaque Round se joue à la sienne (`pasDeLaReserve`). LDB 16 l.76, l.105 ;
 *  LDB 20 l.200 ; EDOC 055 l.13 ; CRB 038 l.13+31 ; DPG 30 l.117 ; #4855 */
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

export function phaseDeTrajet(phaseDuTrajet: 'rounds' | 'horloge' | 'jour' | 'reprise', trajet: Trajet, minutes: number, fin: number): BuiltCascadeStep {
  return coutureStep({
    id: `${phaseDuTrajet}-trajet-${fin}`, kind: 'suiteDuTrajet',
    label: t('tf.titreDuJour'), meta: { trajet, minutes, phaseDuTrajet },
  });
}
