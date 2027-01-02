/**
 * VOYAGE MARITIME jour par jour (MDG 59 « Navigation maritime » + ch.15 « Longs voyages ») —
 * EXTENSION de la machinerie de voyage (`travelFlow`) : mêmes briques (TravelPlan, halte de nuit
 * `ouvrirLeRepos`, entretien quotidien `runDailyUpkeep`, recap), la RÉSOLUTION du jour est navale.
 *
 * Une route MARITIME (`MapRoute.voie`) se voyage sur le NAVIRE DE CAMPAGNE (`state.vessel`) ; sa
 * distance `km` est en MILLES (les tables RAW sont en milles — MDG 78 l.54-77). La journée en mer :
 *  1. MÉTÉO du jour (MDG 63 l.5) + direction du vent (rose, MDG 63 l.89) — témoin, au recap ;
 *  2. vent « Affaler les voiles » (MDG 63 l.126-128) → Test d'équipage d'AFFALER (modale, #65) — échec :
 *     Critique au Gréement ; tant que ça souffle, ancre ou dérive à 25 % ;
 *  3. Test d'équipage de PROGRESSION (modale, #65) : milles du jour = 18 × M effectif (vent
 *     MDG 63 l.116-122, Salissures MDG 62 l.42-49, Clinfoc MDG 56 l.61), ±10 %/DR (MDG 78 l.77) ;
 *  4. arrivée à portée du SIGNAL du port (`MapPlace.port.signal`, phare ou clocher) → Test d'équipage de
 *     PERCEPTION (modale, #65 — « voir la lumière d'un phare », MDG 64 l.31 ; clocher, MDG 64 l.47) : réussite → bonus
 *     d'Orientation (MDG 64 l.31, l.47) ;
 *  5. Test d'équipage d'ORIENTATION quotidien (modale, #65 — « un Test par jour de voyage », MDG 64 l.7)
 *     → Repères / Changement de cap (retard %, quart de tour, demi-tour) ;
 *  6. CRISE en cours (Poursuite MDG 65 l.25 / Tourbillon MDG 67 l.57) : un Test d'équipage par manche
 *     (modales POURSUITE / MANŒUVRE, #65) jusqu'à l'issue ;
 *  7. INFESTATION de la cale (`vessel.infestation`, op `infestation`) : Test d'équipage étendu
 *     d'EXTERMINATION DES NUISIBLES (modale, #65 — 1d10 h par Test, MDG 73 l.43-49) + son Flow de nuit ;
 *  8. ÉVÉNEMENT DE BORD tous les 1d10 jours (MDG 79 l.11, d100 + Humeur de Manann) ;
 *  9. nuit : coque endommagée → Test d'équipage d'ENTRETIEN (modale, #65 — remplace le Test de
 *     Métier à −2 DR, MDG 73 l.61-69, réparation TEMPORAIRE MDG 69 l.11) ; Salissures
 *     hebdomadaires (MDG 74 l.13) ; eau/scorbut (MDG 75 l.23-33, MDG 76 l.3-9) ; halte de repos (machinerie existante).
 *  À l'accostage : ÉVÉNEMENT DE PORT (2d10 ± Humeur, MDG 79 l.50).
 *
 * ÉQUIPAGE hors combat : ABSTRAIT, tenu par les PJ (MDG 72 l.34) ; aucun PJ apte à un poste = sous
 * l'effectif minimal → Manque de bras (MDG 72 l.50). En combat, l'équipage est réel
 * (`battle.combatants`) et le Manque de bras s'applique aussi (`shipCrew.ts`).
 */
import { shipboardSouls } from '../registresDuBord';
import { embarquer } from './bord';
import { cielSubiPar, meteoDuLieu } from '../meteoDuLieu';
import { pasDeLaReserve, reserveEpuisee } from '../clockHooks';
import type { IdDeLieu } from '../../lib/idDeLieu';
import { calculerLePasDExposition, groupeAuMemeLieu } from '../expositionAMaladie';
import { etapesDeContagion } from '../contagion';
import { avecLaRouteFinie } from '../compagnies';
import { arriverAuLieu, quitterLeLieu } from '../lieuFlow';
import { designeLeLieu, placeById, portDuLieu } from '../worldMap';
import { saisonDeLaRoute } from '../meteoDeLaRoute';
import type { WorldMap, MapPlace, MapRoute } from '../worldMap';
import type { TravelPlan, TravelRecapDay } from '../devisDeTrajet';
import { finishRecap, segmentDuVoyage } from '../travelFlow';
import { arriverAuTerme, soignerALArrivee } from '../arriveeDuVoyage';
import { rangerLesEvenements } from '../evenementDuJour';
import { equipageImplique, shipMoraleScore, desDeLaDesertion } from '../shipCrew';
import { constatDeLaRelache, noterLeConstat, porteursABord, propulsionEnJeu } from '../conseilDeBord';
import { buildAuthorPerilSteps } from '../authorPerils';
import { entreeDe, regle } from '../../data/schemas/catalogue/catalogue';
import { momentDeLaRecuperation } from '../../engine/regimeDesBlessures';
import { stakeRef } from '../../data/schemas/catalogue/enjeuDeCascade';
import { refLabel as refLabelDuCatalogue } from '../../data/schemas/catalogue/libelles';
import { peutTenter } from '../../engine/skills';
import { etapeDeReparationDuJour, refusDesReparations } from '../reparationEnRoute';
import { MINUTES_PER_DAY, minutesUntilNext, duskMinute, dayIndex, semainesCompletes, termineUneSemaine } from '../../engine/clock';
import { degreDuCiel } from '../../engine/ciel';
import { distanceDeRoute } from '../../engine/travel';
import { dailyWaterLitres, seaExposureTestsPerDay, sectionDuVent } from '../../engine/navigationAuVent';
import { seaMilesPerDay, exhaustionDifficulty } from '../../engine/seaNavigation';
import { libellesDeLEchecDExposition } from '../../engine/exposure';
import { joursEntreEvenementsDeBord, modDeLaJauge, scoreDHumeur } from '../../engine/seaVoyage';
import { TABLES_DE_VOYAGE } from '../../engine/travelTables';
import { enjeuDuTirage } from '../rangeesDeTable';
import { traverseeCommandee } from '../voyageCadence';
import type { VoyageCadence } from '../voyageCadence';
import { estCompetenceDePropulsion, drSansBras } from '../../engine/crewMorale';
import { boireLEauDuBord } from '../../engine/seaNavigation';
import { aUneDuree } from '../../engine/dureeDesEtats';
import { conditionCtxDe } from '../bourseFlow';
import { obeitALaBarre } from '../../engine/shipCritical';
import { cloturer, confierLaSuite, jouerLesClotures } from '../effets/suites';
import { walkConditionLeaves } from '../../engine/flowCore';
import { DIFFICULTE_PAR_DEFAUT } from '../../engine/types';
import type { CascadeStep } from '../pendings/cascade';
import type { CascadeStepMeta } from '../pendings/metaDEtape';
import type { Cloture } from '../pendings/cloture';
import type { Get, Set } from '../flowTypes';
import type { CampaignVessel, Jeu } from '../etat';
import {
  ouvrirLEtape,
  choiceStep,
} from '../rollSeam';
import { coutureStep, displayStep, dieStep } from '../etapesSansTest';
import { tableStep } from '../etapesATable';
import { buildBand, pousseSi } from '../bandes';
import { participantsDuJet } from '../jetDeGroupe';
import type { BuiltCascadeStep } from '../stepBrand';
import { startCascade } from '../cascade';
import { jouerLaJournee } from '../piloteDeCascade';
import { checkPartyWiped } from '../partyWipe';
import { exposureWaveBand } from '../nightBands';
import { dataLabel } from '../../data/schemas/dataLabel';
import { t } from '../../i18n';
import { garanti } from '../../lib/garanti';
import { navireVise } from '../navireOps';
import { refusDuLancer } from '../combat/incantation';
import { nomDe } from '../../engine/nom';
import { sortsDisponibles } from '../../engine/sortsDuPnj';
import { entreeDeDonnee, entreeDeGeste, entreeDeJalon, entreeDeRefus } from '../../engine/journal';
import type { EntreeDuJournal } from '../../engine/journal';
import { entreeDeFait, faitDeChargement } from '../../engine/faits';
import { recapDe } from '../recapLine';
import { SEA_PERIL_INTERRUPT, estUneJourneeDeMer } from './etat';
import { phaseDeProgressionDuJour, buildPostProgressionSteps, millesDuJour } from './jour';
import { effectiveSeaM } from './perils';
import { ECHOUE, perilDeLEtat } from './etatDePeril';
import { patchSea, noteSeaLine, log, meteoDuJour, tell } from './journal';
import { etapeDeDegagement } from './avaries';
import { entrainerDansLeDetroit, poserLaDeriveSousLeVent, porteUneAncre, millesDuCourant } from './detroit';
import { buildVoyageCrewStep } from './equipage';
import { buildForcePaceStep } from './allure';
import { buildAnchorChoiceStep, buildProgressionChoiceStep, openSeaHalt } from './poursuite';
import {
  buildSeaPlan,
  dureeDeTraversee,
  JOURS_DE_MER_INESTIMABLES,
  TEST_DU_VOYAGE_RAPIDE,
  etapeDuPalierRapide,
  finalizeFastVoyage,
  joursDeMer,
} from './traversee';
import { mDeCroisiere, vogueDeNuit } from './croisiere';
import { beginShipwreck } from '../shipwreck';
import { navireDeLaCoque, consumeCrewProvisions, aCoule } from './coque';
import { reglerLesFacteursDuBord, etapesDeLaMeteo, seaDayAllRoutine } from './meteo';
import {
  PALIER_RAPIDE,
  ETAPE_D_EVENEMENT_DE_BORD,
  SEA_BOARD_EVENT_KIND,
  PROCHAIN_EVENEMENT,
  CALCUL_DE_L_HUMEUR,
  RENONCER,
  EVENEMENT_DE_PORT,
  METEO_EN_MER,
} from './tirages';
import {
  contagionPossibleABord,
  prochaineEcheance,
  avantLeProchainMoisSansFrais,
  bornerParLeCycleDeLEquipage,
  jouerLesBandesDeSanteEnMer,
  jouerLePasEnMer,
  accosteAujourdhui,
} from './temps';
import { tirageDeLEvenementDePort, accosterLeNavire } from './escale';
import { buildBarrelSteps, buildSeasicknessSteps, buildScurvySteps } from './vivres';
import type { SeaRecapChrome } from './etat';
import { refermer } from '../stateFields';

/** En présence d'incidents, ou d'un État que l'équipage combat d'abord, la Progression est construite sur la coque qu'ils
 *  laissent. MDG 68 l.24 ; MDG 79 l.11, l.63 */
function buildSeaDayCascade(get: Get, set: Set): BuiltCascadeStep[] {
  const steps: BuiltCascadeStep[] = [];
  const { vehicle } = get().travelPlan!;
  if (vehicle?.conditions.some((etat) => aUneDuree(etat) || entreeDe('etats', etat.id, get().catalogue)?.recover)) {
    steps.push(coutureStep({ id: 'mer-equipage-d-urgence', kind: 'liberation', icon: 'voyage/reparer', label: t('fenetre.recuperation'), meta: { hullId: vehicle.id, urgence: true } }));
  }
  // Périls d'AUTEUR de la route (MÊME source que le terrestre) : une étape de MONDE par péril, EN TÊTE
  // du jour — leurs dés tombent donc avant tout autre dé de la journée, comme dans la boucle qu'elles
  // remplacent. Un péril qui interrompt TRONQUE la séquence (`stopSequence`) : les suivants ne tirent pas.
  const routeDuJour = (get().worldMap as WorldMap | undefined)?.routes.find((r) => r.id === get().travelPlan!.routeId);
  if (routeDuJour) steps.push(...buildAuthorPerilSteps(get, routeDuJour, SEA_PERIL_INTERRUPT));
  return etapesApresLesPerils(get, set, steps);
}

/** Les étapes du jour à la suite de `steps`, ses périls d'auteur : l'événement de bord, puis la Progression. MDG 79 l.11 */
function etapesApresLesPerils(get: Get, set: Set, steps: BuiltCascadeStep[]): BuiltCascadeStep[] {
  pousseSi(steps, buildSeaBoardEventStep(get));
  if (!steps.length) return construireLaProgressionDuJour(get, set);
  steps.push(phaseDeProgressionDuJour());
  return steps;
}

/** La Progression du jour, l'ouvrage proposé fait ou, à `sansOuvrage`, refusé. MDG 70 l.41 */
export const poursuivreApresLaReparation = (get: Get, set: Set, sansOuvrage = false): BuiltCascadeStep[] => construireLaProgressionDuJour(get, set, !sansOuvrage);

export function construireLaProgressionDuJour(get: Get, set: Set, proposerLeTravail = true): BuiltCascadeStep[] {
  const steps: BuiltCascadeStep[] = [];
  // MDG 67 l.7-9 ; #444
  const echouage = perilDeLEtat(get().travelPlan!.vehicle!, ECHOUE, get().catalogue);
  if (echouage) {
    patchSea(get, set, { milesToday: 0, causeDuJour: { cause: 'echoue' } });
    pousseSi(steps, etapeDeDegagement(get));
    steps.push(...buildPostProgressionSteps(get));
    return steps;
  }
  const { catalogue } = get();
  const arrete = effectiveSeaM(get).propulsion.avarie.bloque || !obeitALaBarre(get().travelPlan!.vehicle, catalogue);
  const ouvrage = proposerLeTravail ? etapeDeReparationDuJour(get, arrete) : undefined;
  if (ouvrage) return [ouvrage];
  if (arrete) noteSeaLine(get, set, refusDesReparations(get()).map(entreeDeRefus));
  entrainerDansLeDetroit(get, set);
  // 2. Vents « Affaler les voiles » (MDG 63 l.126) : posé AVANT le jet (le d100 ne décide QUE d'un
  // Critique au gréement, jamais du fait que les voiles soient affalées ce jour — RAW).
  const eff = effectiveSeaM(get);
  if (arrete) {
    patchSea(get, set, { milesToday: 0, effMToday: 0, causeDuJour: { cause: 'avaries' } });
    return eff.affaler ? etapesSousLeVent(get, set) : buildPostProgressionSteps(get);
  }
  if (eff.affaler) {
    patchSea(get, set, { sailsDown: true });
    const st = buildVoyageCrewStep(get, 'affaler', 'equipage-affaler', { difficulty: sectionDuVent(get().catalogue).affaler.difficulty }); // MDG 63 l.128
    pousseSi(steps, st);
  }
  // 3. Progression du jour : MDG 73 l.7-11 ; MDG 78 l.77. Encalminé : MDG 63 l.132-134. Voiles
  // affalées : MDG 63 l.130.
  if (get().travelPlan!.sea!.sailsDown) return [...steps, ...etapesSousLeVent(get, set)];
  if (effectiveSeaM(get).m === null) {
    // MDG 63 l.134 ; sea-navigation.json `vent.encalmine.maison`
    const cat = get().catalogue;
    patchSea(get, set, {
      milesToday: 0,
      causeDuJour: porteUneAncre(get) ? { cause: 'encalmine', ancre: true } : { cause: 'encalmine', derive: Math.round(seaMilesPerDay(sectionDuVent(cat).encalmine.currentM, true, 0, cat)) },
    });
    steps.push(...buildPostProgressionSteps(get));
    return steps;
  }
  // FORCER LE RYTHME (MDG 61 l.58-68) : AVANT la Progression — « pour bénéficier du bonus de
  // Mouvement, un Test de Voile ou de Ramer doit être réussi ».
  const paceStep = buildForcePaceStep(get, set);
  if (paceStep) steps.push(paceStep);
  // L'applier `'equipage-progression'` insère le reste de la journée une fois la Progression posée.
  const choiceStep = buildProgressionChoiceStep(get);
  const progStep = choiceStep ?? buildVoyageCrewStep(get, 'progression', 'equipage-progression');
  if (progStep) steps.push(progStep);
  else {
    // Aucun membre apte (LDB 16, État Inconscient) au rôle du Test (`shipCrew`, rôles épinglés compris) :
    // Progression au plancher de Manque de bras (MDG 72 l.50).
    applySeaProgress(get, set, drSansBras(get().catalogue), 'manqueDeBras');
    steps.push(...buildPostProgressionSteps(get));
  }
  return steps;
}

/** Le jour sous le vent, voiles affalées : l'Ancre ou la dérive au choix (`buildAnchorChoiceStep`), sinon l'Ancre d'un navire qui la
 *  porte et la dérive de qui n'en a pas, puis le reste du jour. MDG 63 l.130 */
function etapesSousLeVent(get: Get, set: Set): BuiltCascadeStep[] {
  const choix = buildAnchorChoiceStep(get);
  if (choix) return [choix];
  poserLaDeriveSousLeVent(get, set, porteUneAncre(get));
  return buildPostProgressionSteps(get);
}

/** Appareille en TRAVERSÉE RAPIDE (MDG 78 l.21-37) : construit un plan `sea.fast` (jamais la boucle jour par
 *  jour), estime la durée (distance / vitesse moyenne, MDG 78 l.25) puis ouvre l'UNIQUE Test d'équipage de
 *  Rude épreuve (modale existante). Sans équipage apte : palier au DR 0, résolution immédiate. `false`
 *  = aucun navire en état, ou un Détroit qu'il ne remonte pas (`JOURS_DE_MER_INESTIMABLES`) : l'appelant le joue au jour le jour. */
export function startFastVoyage(
  get: Get, set: Set, routeId: string, fromPlaceId: IdDeLieu, toPlaceId: IdDeLieu,
  route: Pick<MapRoute, 'id' | 'km' | 'seaHeading' | 'voie'>, opts: { pace?: number; propulsion?: string; cadence?: VoyageCadence } = {},
): boolean {
  const plan = buildSeaPlan(get, routeId, fromPlaceId, toPlaceId, route, opts);
  if (!plan) return false;
  const cat = get().catalogue;
  const days = dureeDeTraversee(plan.km, mDeCroisiere(navireDeLaCoque(plan.vehicle!), plan.vehicle!.voie, cat), vogueDeNuit(get, plan.vehicle!), cat, millesDuCourant(get, plan));
  if (days === JOURS_DE_MER_INESTIMABLES) return false;
  const weeks = semainesCompletes(days, get().catalogue); // « par semaine passée en mer » (MDG 78 l.28)
  set({ travelPlan: { ...plan, sea: { ...plan.sea!, fast: { days, weeks } } }, worldMapOpen: false, travelRecap: null, ...quitterLeLieu(get()) });
  log(get, set, [entreeDeJalon({
    flux: 'voyage', moment: 'depart', vers: designeLeLieu(get().worldMap, toPlaceId), distance: distanceDeRoute(plan.km, plan.mode === 'mer'),
    moyen: { navire: { id: plan.vehicle!.id, nom: nomDe(plan.vehicle!) }, eaux: 'mer', jours: days },
  })]);
  cloturer(get, set, embarquer(get, set), [{ verbe: 'ouvrirLaTraverseeRapide' }]);
  return true;
}

/** Ouvre le Test d'équipage du voyage rapide ; sans équipage apte, le palier se tire sans DR. MDG 78 l.21-37 */
export function ouvrirLaTraverseeRapide(get: Get, set: Set): void {
  const faveur = reglerLesFacteursDuBord(get, set);
  const st = buildVoyageCrewStep(get, TEST_DU_VOYAGE_RAPIDE, 'equipage-voyage-rapide');

  startCascade(get, set, { title: t('sv.fastTitle'), icon: 'voyage/vague', purpose: 'test', steps: [...(faveur ? [faveur] : []), st ?? calculDeLHumeur(get, PALIER_RAPIDE)] });
}

/** Le palier de la traversée rapide appliqué : l'eau des tonneaux, puis le temps de mer jusqu'à l'accostage. MDG 78 l.21-37 */
export function acheverLeVoyageRapide(get: Get, set: Set): void {
  const plan = garanti(get().travelPlan, 'acheverLeVoyageRapide', 'traversée rapide');
  const fast = garanti(plan.sea?.fast, plan.routeId, 'traversée rapide');
  // Eau douce des tonneaux (MDG 76 l.9) : POPULATION EMBARQUÉE (héros + effectif PNJ, `shipboardSouls`)
  // × régime médian × jours — MÊME couture que le détaillé (`continueSeaDayAfterCascade`), le voyage
  // rapide ne tirant pas la Température jour par jour.
  const vessel = get().vessel;
  const patch: Partial<CampaignVessel> = { lastVoyageMilles: plan.km };
  if (vessel?.waterLitres != null) {
    const souls = shipboardSouls(get()).total;
    Object.assign(patch, boireLEauDuBord({ ...vessel, waterLitres: vessel.waterLitres }, souls * dailyWaterLitres('mediane', get().catalogue) * fast.days, get().catalogue));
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
  log(get, set, [ligne, ...soignerALArrivee(get, set, 'groupe', plan.diseasesAtStart)]);
  finishRecap(get, set, segmentDuVoyage(plan, jours), 'arrived');
  if (to) openPortAt(get, set, to, plan.routeId);
}

/** Le temps de mer s'interrompt à la minute où la réserve de la coque s'épuise (`reserveEpuisee`) : le récit rend la main, et
 *  `reprendreLeVoyage` le poursuit. LDB 20 l.12-13, l.200 ; MDG 75 l.7, l.29 ; MDG 78 l.25 ; DPG 30 l.117 */
export function continuerLeTempsEnMer(get: Get, set: Set, doneSteps?: CascadeStep[]): void {
  if (doneSteps && !get().travelPlan?.sea?.fast) noteSeaLine(get, set, lignesResolues(doneSteps));
  for (;;) {
    const plan = get().travelPlan;
    const sea = plan?.sea;
    const temps = sea?.tempsEnMer;
    if (!plan || !sea || !temps || temps.repriseApresEffet !== undefined || get().battle) return;
    if (plan.interrupted && reserveEpuisee(get())) return finishRecap(get, set, segmentDuVoyage(plan, []), 'interrupted');
    if (sea.fast && plan.interrupted) return;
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
      const avantScorbut = sea.fast ? avantLeProchainMoisSansFrais(porteurs, debut, get().catalogue) : restantes;
      const maximum = bornerParLeCycleDeLEquipage(porteurs, debut, pasDeLaReserve(get, Math.min(restantes, avantEntretien, avantEcheance, avantScorbut)), catalogue);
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
    if (!reserveEpuisee(get()) && pasDeLaReserve(get, minutes + 1) === minutes) set({ travelPlan: { ...garanti(get().travelPlan, plan.routeId, 'traversée en cours'), interrupted: true } });
    if (!jouerLePasEnMer(get, set, fin, minutes)) return;
  }
}

export function reprendreLeTempsEnMerApresEffet(get: Get, set: Set, borneDuPas: number, minutes: number, reste: 'horloge' | 'entretien'): void {
  const temps = get().travelPlan?.sea?.tempsEnMer;
  if (temps?.repriseApresEffet !== borneDuPas) return;
  patchSea(get, set, { tempsEnMer: { fin: temps.fin } });
  if (jouerLePasEnMer(get, set, borneDuPas, minutes, reste)) continuerLeTempsEnMer(get, set);
}

// ── Boucle jour par jour (#275 Ronde 2 cran 3 — pipeline cascade) ───────────────────────────────

/** Décompte d'un jour du délai d'événement de bord, quand il est tiré, AVANT la construction du jour, qui le lit
 *  décompté (`buildSeaBoardEventStep`). MDG 79 l.11 */
function decompterLEvenementDeBord(get: Get, set: Set): void {
  const { vessel } = get();
  if (vessel?.daysToEvent !== undefined) set({ vessel: { ...vessel, daysToEvent: vessel.daysToEvent - 1 } });
}

/** Le tirage de l'événement de bord : l'Humeur de Manann décale son dé. MDG 79 l.7, l.11 */
function tirageDeLEvenementDeBord(get: Get): BuiltCascadeStep {
  const { vessel, catalogue } = get();
  const mod = modDeLaJauge('bord', vessel?.jauges, catalogue);
  return garanti(tableStep({
    ...ETAPE_D_EVENEMENT_DE_BORD(),
    table: { tableId: TABLES_DE_VOYAGE.bord, ...(mod ? { mod } : {}) },
    stake: enjeuDuTirage(TABLES_DE_VOYAGE.bord, catalogue),
  }), SEA_BOARD_EVENT_KIND, 'tirage de l’événement de bord');
}

/** L'ÉVÉNEMENT DE BORD du jour : son tirage quand le délai est écoulé, le dé du délai suivant quand aucun n'est tiré.
 *  Événement NOMMÉ d'avance (`forcedEventId`) : la même étape, en AFFICHAGE, quel que soit le délai. `undefined` les
 *  autres jours. MDG 79 l.11 */
function buildSeaBoardEventStep(get: Get): BuiltCascadeStep | undefined {
  const { travelPlan, vessel } = get();
  if (!travelPlan?.sea) return undefined;
  if (travelPlan.sea.forcedEventId) return displayStep(ETAPE_D_EVENEMENT_DE_BORD());
  if (vessel?.daysToEvent === undefined) {
    return dieStep({
      id: PROCHAIN_EVENEMENT, kind: PROCHAIN_EVENEMENT, worldOwner: true, icon: 'voyage/vague', label: t('step.seaNextEvent'),
      spec: { ...joursEntreEvenementsDeBord(get().catalogue) }, unite: t('jet.unite.jours'),
    });
  }
  return vessel.daysToEvent > 0 ? undefined : calculDeLHumeur(get, SEA_BOARD_EVENT_KIND);
}

/** Le tirage `tirage`, ou d'abord l'offre faite au premier héros hors de `sollicites` qui sait un Miracle du calcul de l'Humeur
 *  (Condition `calculDHumeur`) et que rien n'empêche. MDG 50 l.55 */
export function calculDeLHumeur(get: Get, tirage: keyof typeof TIRAGES_SOUS_HUMEUR, meta: CascadeStepMeta = {}, sollicites: string[] = []): BuiltCascadeStep {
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

/** Les tirages que décale l'Humeur de Manann, lue à leur ouverture. MDG 78 l.28, MDG 79 l.11, l.50 */
export const TIRAGES_SOUS_HUMEUR = {
  [SEA_BOARD_EVENT_KIND]: tirageDeLEvenementDeBord,
  [PALIER_RAPIDE]: (get, meta) => etapeDuPalierRapide(get, meta.crewDR ?? 0),
  [EVENEMENT_DE_PORT]: (get, meta) => tirageDeLEvenementDePort(get, meta.relache === true),
} satisfies Record<string, (get: Get, meta: CascadeStepMeta) => BuiltCascadeStep>;

/** Séquence maritime parquée derrière une interruption, reprise par la pile des cascades. */
const sequenceDeMerParquee = (s: Jeu): boolean => s.suspendedCascades.some(estUneJourneeDeMer);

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
  if (aCoule(get())) return beginShipwreck(get, set);
  const sea = plan.sea;
  if (sea.tempsEnMer) { continuerLeTempsEnMer(get, set); return; }
  // VOYAGE RAPIDE (MDG 78 l.21-37) : ce plan ne déroule JAMAIS la journée par étape — le palier
  // calculé s'applique en un bloc (`finalizeFastVoyage`, ré-entrant après un abordage ancré).
  if (sea.fast) {
    if (sea.fast.pendingFinalize) finalizeFastVoyage(get, set);
    return;
  }
  jouerLesEtapesDuJour(get, set, sea.jourSuspendu ? reprendreLaJourneeDeMer(get, set) : !sea.weather || sea.meteoDue ? etapesDeLaMeteo(get) : ouvrirLaJournee(get, set));
}

/** La journée s'ouvre sous sa météo : rend les étapes de son bord. MDG 63 l.5 */
export function ouvrirLaJournee(get: Get, set: Set): BuiltCascadeStep[] {
  const plan = garanti(get().travelPlan, METEO_EN_MER, 'traversée en cours');
  const sea = garanti(plan.sea, METEO_EN_MER, 'traversée en cours');
  const { weather, windFrom } = meteoDuJour(sea);
  log(get, set, [entreeDeDonnee({ category: 'weather', id: saisonDeLaRoute(get(), plan.routeId, get().catalogue).id }, { nature: 'meteoEnMer', meteo: weather, ventDe: windFrom, cap: sea.heading })]);
  patchSea(get, set, { debutDuJour: get().gameTime });
  decompterLEvenementDeBord(get, set);
  return etapesDuBord(get, set);
}

/** Le jour qu'un péril a mené hors de sa scène s'arrête là, sans journée comptée, entretien ni halte : le voyage, interrompu,
 *  le finira (`runSeaDay`). Valeur maison, celle de la terre (`continueTravelDayAfterCascade`). MDG 79 l.7-11 ; MyEdO/game#6189 */
export function suspendreLaJourneeDeMer(get: Get, set: Set): void {
  patchSea(get, set, { jourSuspendu: true });
  finishRecap(get, set, segmentDuVoyage(garanti(get().travelPlan, 'travelDay', 'traversée interrompue'), []), 'interrupted');
}

/** Le jour suspendu (`suspendreLaJourneeDeMer`) reprend à cette minute, ses périls derrière lui. */
function reprendreLaJourneeDeMer(get: Get, set: Set): BuiltCascadeStep[] {
  patchSea(get, set, { debutDuJour: get().gameTime });
  return etapesApresLesPerils(get, set, []);
}

/** Les étapes du bord : le dé d'un facteur que ses occupants remplissent, sinon la journée. SWC 03 l.408 ; HEPG 46 l.83 */
export function etapesDuBord(get: Get, set: Set): BuiltCascadeStep[] {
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
  const routine = seaDayAllRoutine(get);
  jouerLaJournee(get, set, steps, { title: t('sv.dayTitle'), purpose: 'travelDay', ...(routine && traverseeCommandee(get()) ? { rowSurface: 'pv' as const } : {}) }, routine);
}

// ── Seam de jet (#275 Ronde 1) — appliers des sites de jet ouverts par `openRoll` ────────────────

/** Persiste dans `sea.manieursToday` qui a testé la Compétence d'une propulsion à l'étape jouée : ses participants (`participantsDuJet`).
 *  MDG 60 l.12-14, MDG 61 l.72 */
export function noteManieurs(get: Get, set: Set, step: CascadeStep): void {
  if (!step.actorId || !step.teste?.skill || !estCompetenceDePropulsion(step.teste.skill, get().catalogue)) return;
  const ids = participantsDuJet(step);
  patchSea(get, set, { manieursToday: [...new Set([...(get().travelPlan?.sea?.manieursToday ?? []), ...ids])] });
}

/** Applique les MILLES du jour depuis le total du Test de Progression (±10 %/DR, MDG 78 l.77), et sa cause. */
export function applySeaProgress(get: Get, set: Set, progressionDR: number, cause: 'test' | 'manqueDeBras' = 'test'): void {
  const plan = get().travelPlan!;
  const eff = effectiveSeaM(get);
  if (eff.m == null || plan.sea!.sailsDown) { patchSea(get, set, { milesToday: 0 }); return; }
  const cat = get().catalogue;
  const deNuit = vogueDeNuit(get, plan.vehicle!);
  const miles = Math.round(seaMilesPerDay(eff.m, deNuit, progressionDR, cat));
  // `effMToday` PERSISTE le M effectif qui a servi à CETTE Progression, pour que le Test de survitesse (#443)
  // le lise sans le recalculer après coup.
  patchSea(get, set, { milesToday: miles, effMToday: eff.m, modeToday: eff.propulsion.propulsion.id, causeDuJour: { cause: cause === 'test' && eff.propulsion.remorque ? 'remorque' : cause, ...(deNuit || !regle('mer-voguer-de-nuit', cat) ? {} : { deJour: true }) } });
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
 * maladies embarquées (MDG 75 l.8-29 — Tonneau d'eau contaminé, Mal de mer, Scorbut).
 * Les Tests des maladies sont POUSSÉS INCONDITIONNELLEMENT par `jouerLesBandesDeSanteEnMer` : hors des ordres, c'est
 * le socle qui dérive leur surface des PORTEURS déclarés (les héros qui les subissent) — fenêtre quand
 * un siège humain en tient un, résolution d'office sinon (ordres commandés, personne à la barre). Toute
 * ligne générée ICI passe par `tell()` (journal + `sea.lines`, durable) plutôt qu'un tableau local — une
 * cascade surfacée PAUSE l'exécution (reprise asynchrone par un clic), un accumulateur JS ne survivrait
 * pas la pause. L'abordage ou l'embuscade gagnés, le voyage n'est plus interrompu.
 */
export function continueSeaDayAfterCascade(get: Get, set: Set): void {
  const { travelPlan } = get();
  if (!travelPlan?.sea) return;
  if (travelPlan.interrupted) set({ travelPlan: { ...travelPlan, interrupted: false } });
  if (aCoule(get())) return beginShipwreck(get, set);

  // MDG 79 l.65, l.69
  const vesselDuSoir = get().vessel;
  const infestation = vesselDuSoir?.infestation;
  if (vesselDuSoir && infestation?.assaillie) {
    const { assaillie: _jouee, ...sansMarqueur } = infestation;
    set({ vessel: { ...vesselDuSoir, infestation: sansMarqueur } });
  }
  const nuitDeLInfestation = infestation && [...(infestation.assaillie && infestation.surDRNegatif ? [infestation.surDRNegatif] : []), infestation.chaqueNuit];
  jouerLesClotures(get, set, [
    ...(nuitDeLInfestation ?? []).map((flow) => ({ verbe: 'reprendreFlow', flow, label: infestation?.label }) as const),
    { verbe: 'passerLaNuitEnMer' },
  ]);
}

/** La nuit en mer, une fois l'infestation repue : l'eau et les vivres du bord, puis les maladies embarquées. MDG 75 l.8-33, MDG 76 l.3-16 */
export function passerLaNuitEnMer(get: Get, set: Set): void {
  const sea = get().travelPlan?.sea;
  if (!sea) return;

  // MDG 63 l.49-53 ; MDG 76 l.5, l.9 ; LDB 18 l.338
  const vessel0 = get().vessel;
  if (vessel0?.waterLitres != null) {
    const souls = shipboardSouls(get()).total;
    const need = souls * dailyWaterLitres(meteoDuJour(sea).weather.temperature, get().catalogue);
    const bord = boireLEauDuBord({ ...vessel0, waterLitres: vessel0.waterLitres }, need, get().catalogue), left = bord.waterLitres;
    set({ vessel: { ...vessel0, ...bord } });
    const coque = navireVise(get())?.coque;
    if (coque && left !== vessel0.waterLitres) tell(get, set, [entreeDeFait(coque, faitDeChargement(coque, 'eauDouce', left - vessel0.waterLitres, left), { libelle: t('sv.sourceEauBue') })]);
  }
  // Vivres de l'équipage PNJ (MDG 76 l.5/16) : les inscrits et la troupe du groupe mangent sur les vivres de la cale.
  tell(get, set, consumeCrewProvisions(get, set, 1));

  // Maladies embarquées (MDG 75 l.8-29) : Tonneau d'eau contaminé (l.8, `buildBarrelSteps`) + Mal de
  // mer (MDG 75 l.10-21, `buildSeasicknessSteps`) + Scorbut (l.29, `buildScurvySteps`). Chaque règle porte
  // son `kind` VÉRIDIQUE — la surface de la journée se dérive des étapes elles-mêmes, plus d'un `kind`
  // de convenance qui en clé trois (#1479).
  const diseaseSteps: BuiltCascadeStep[] = [...buildBarrelSteps(get, set, vessel0), ...buildSeasicknessSteps(get, set, sea), ...buildScurvySteps(get, set)];
  if (diseaseSteps.length) {
    const resolues = jouerLesBandesDeSanteEnMer(get, set, diseaseSteps, 'seaScorbut', t('upkeep.maladies'));
    if (!resolues) return; // fenêtre ouverte : clôture reprise par `dispatchCascadeDone` (`combat/clotureDeLaCascade.ts`) → `continueSeaDayAfterScorbut`
    noteSeaLine(get, set, lignesResolues(resolues));
  }
  continueSeaDayAfterScorbut(get, set);
}

/**
 * PHASE 2/3 (#272 résiduel) : horloge +24 h, Exposition (MDG 63 l.44-66), puis Épuisement (MDG 61 l.70-72) — même patron MJ-surfaçable que Scorbut (Phase 1). `doneSteps` : la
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
  const dayMinutes = accosteAujourdhui(plan) ? MINUTES_PER_DAY : minutesUntilNext(debutDuJour, duskMinute(get().catalogue));
  patchSea(get, set, { tempsEnMer: { fin: debutDuJour + dayMinutes } });
  continuerLeTempsEnMer(get, set);
}

/** MDG 61 l.68, MDG 63 l.43-65 */
function jouerLaTemperatureDuJour(get: Get, set: Set): void {
  const { travelPlan, catalogue } = get();
  const sea = travelPlan?.sea;
  if (!sea) return;
  const { temperature } = meteoDuJour(sea).weather;
  const tdef = degreDuCiel('temperature', temperature, catalogue);
  const expCount = seaExposureTestsPerDay(temperature, catalogue);
  if (tdef.exposure && expCount > 0) {
    const { bande, applique } = exposureWaveBand(get().party.filter((h) => !h.dead), {
      route: 'merExposition', volet: tdef.exposure, difficulte: tdef.difficulty ?? DIFFICULTE_PAR_DEFAUT, vagues: expCount,
      stake: stakeRef('voyage', 'voyage-exposition', { values: { chars: libellesDeLEchecDExposition(tdef.exposure, 1, catalogue) } }, catalogue),
      ciel: meteoDuLieu(get()).subi, // MDG 63 l.26
      temperature, etape: null,
    }, catalogue);
    if (applique.length) tell(get, set, applique);
    if (bande.length) {
      const resolues = jouerLesBandesDeSanteEnMer(get, set, bande, 'seaExposure', t('upkeep.exposition'));
      if (!resolues) return; // fenêtre ouverte : clôture reprise par `dispatchCascadeDone` → `continueSeaDayAfterExposure`
      noteSeaLine(get, set, lignesResolues(resolues));
    }
  }
  continueSeaDayAfterExposure(get, set);
}

/**
 * PHASE 2b/3 (#1104b) : ÉPUISEMENT du rythme forcé
 * (MDG 61 l.70-72). `doneSteps` : la cascade d'Exposition VIENT de se clôturer côté MJ
 * (`dispatchCascadeDone`) — ses lignes de résultat sont reversées dans `sea.lines` (même parité que
 * `continueSeaDayAfterScorbut`).
 */
export function continueSeaDayAfterExposure(get: Get, set: Set, doneSteps?: CascadeStep[]): void {
  const plan = get().travelPlan;
  if (!plan?.sea) return;
  if (doneSteps) noteSeaLine(get, set, lignesResolues(doneSteps));
  const sea = plan.sea;

  const { catalogue } = get();

  // ÉPUISEMENT : MDG 61 l.26, l.72 ; #1595.
  const duJour = propulsionEnJeu(get, plan.vehicle!);
  const patients = sea.modeToday && duJour.propulsion.periodeDeTravail ? equipageImplique(get().party, sea.manieursToday ?? [], duJour.competence, catalogue) : [];
  const bande = buildBand(get, {
    id: 'mer-epuisement', kind: 'mer-epuisement', label: t('sv.exhaustion'),
    stake: stakeRef('voyage', 'mer-epuisement', { values: { condition: refLabelDuCatalogue('etats', { id: 'extenue' }, undefined, catalogue) } }, catalogue),
    difficulty: exhaustionDifficulty(sea.paceToday != null, catalogue),
    porteurs: patients.map((h) => ({ actor: h, ligne: { test: { skill: { id: 'resistance' }, characteristic: 'endurance', contexte: 'etat' }, ciel: cielSubiPar(get(), h.id) } })), // MDG 61 l.72, MDG 63 l.26, l.41
  });
  if (bande) {
    const resolues = jouerLesBandesDeSanteEnMer(get, set, [bande], 'seaExhaustion', t('sv.exhaustionTitle'));
    if (!resolues) return; // fenêtre ouverte : clôture reprise par `dispatchCascadeDone` (`combat/clotureDeLaCascade.ts`) → `continueSeaDayAfterExhaustion`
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
  if (aCoule(get())) return beginShipwreck(get, set);
  // RELU APRÈS la reprise ci-dessus : `plan` a été capturé AVANT, et son `sea.lines` n'aurait pas
  // porté les conclusions de la fenêtre qui vient de se clore — le recap du jour les perdait.
  const sea = get().travelPlan!.sea!;
  const daysAtSea = sea.daysAtSea + 1;
  const todayLines = sea.lines;

  const { arretDuJour: arret } = get().travelPlan!;
  const miles = millesDuJour(get().travelPlan!);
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
    daysLeft: joursDeMer(plan.km - kmDone, mDeCroisiere(navireDeLaCoque(hull), plan.vehicle!.voie, get().catalogue), vogueDeNuit(get, hull), get().catalogue, millesDuCourant(get)),
    ...(sea.causeDuJour ? { progression: sea.causeDuJour } : {}),
    ...(arret && miles !== sea.milesToday ? { panne: { minutes: Math.round(arret.minutes), perdus: sea.milesToday - miles } } : {}),
  };
  patchSea(get, set, {
    daysAtSea, lines: [], jourSuspendu: undefined,
    meteoDue: true,
    milesToday: 0, effMToday: undefined, modeToday: undefined, sailsDown: false, signalPercu: undefined, paceToday: undefined, manieursToday: undefined, detroitDuJour: undefined,
    causeDuJour: undefined,
    ...(sea.zone ? { zone: { ...sea.zone, jour: undefined } } : {}),
    hullAtDayStart: hull.wounds.current,
  });
  set({ travelPlan: { ...get().travelPlan!, kmDone, procesVerbal: undefined, arretDuJour: undefined } });

  const worldMap = get().worldMap as WorldMap;
  const to = placeById(worldMap, plan.toPlaceId);
  const { log: chronique = [] } = plan;
  const recapDay: TravelRecapDay = { kmFrom: chronique[chronique.length - 1]?.kmTo ?? 0, kmTo: kmDone, hours: 24, lines: recapDe(todayLines), entries: dayEntries, sea: chrome };
  rangerLesEvenements(get, set, recapDay);

  if (plan.km - kmDone < 1e-9 && to) {
    // ARRIVÉE : la distance de la traversée est NOTÉE sur le navire (vente à un port producteur :
    // « plus de 100 milles », MDG 81 l.59). Le CHOIX « relâche à terre » (MDG 79 l.164) se tranche AVANT
    // le tirage de l'événement de port (`trancherLaRelache` enchaîne `resolvePortArrival`).
    if (get().vessel) set({ vessel: { ...get().vessel!, lastVoyageMilles: plan.km } });
    accosterAuPort(get, set, plan, to, [recapDay], entreeDeJalon({ flux: 'voyage', moment: 'arrivee', lieu: designeLeLieu(worldMap, to.id), eaux: 'mer' }));
    return;
  }
  // MDG 80 l.3-9
  if (termineUneSemaine(daysAtSea, get().catalogue)) {
    poserLesActivitesDuNavire(set, { picks: {}, day: recapDay });
    return;
  }
  openSeaHalt(get, set, recapDay);
}

/** Ouvre le PORT d'un lieu (arrivée en mer OU Effet scripté `openPort`) — SOURCE UNIQUE : avec un Port en fonction
 *  (`portDuLieu`) → relâche à terre en attente de décision (`pendingShoreLeave`, MDG 79 l.164) ; sans lui → résout
 *  directement (rien à jouer) et le groupe arrive au lieu (`arriverAuPort`), au terme de la route `route` s'il en vient. Lustria 86 l.30
 *  Appelée par `continueSeaDayAfterCascade` (accostage) et le handler `openPort` (noyau/effets/) —
 *  jamais un doublon de cette décision. */
export function openPortAt(get: Get, set: Set, to: MapPlace, route?: string): void {
  if (portDuLieu(to, conditionCtxDe(get()))) {
    set({ pendingShoreLeave: { to: structuredClone(to), ...(route === undefined ? {} : { route }) } }); // #2097
    return;
  }
  finalizePortArrivalTo(get, set, to, true, route);
}

/** Résout le choix « Relâche à terre » (MDG 79 l.164) posé à l'accostage, AVANT le tirage de
 *  l'événement de port : `allow` accordé → Embrigadement/Fête de Manann peuvent se produire
 *  normalement ; refusé → l'Embrigadement « n'a pas lieu » et la Fête de Manann perd son bonus
 *  d'Humeur (gate porté par `jouerLEvenementDePort`). Enchaîne le tirage puis la transition de scène. */
export function trancherLaRelache(get: Get, set: Set, allow: boolean): void {
  const p = garanti(get().pendingShoreLeave, String(allow), 'relâche à terre');
  set(refermer('pendingShoreLeave'));
  log(get, set, [entreeDeGeste(null, { verbe: 'accorderLaRelache', accordee: allow })]);
  const vessel = get().vessel;
  if (vessel) set({ vessel: noterLeConstat(vessel, constatDeLaRelache(allow), get().catalogue) });
  // MDG 74 l.56-71
  const des = allow ? desDeLaDesertion(get) : undefined;
  if (des) {
    const resolue = ouvrirLEtape(get, set, garanti(dieStep({
      id: 'merDesertion', kind: 'merDesertion', worldOwner: true, label: t('sv.desertionSous', { seuil: des.chacunSous }), unite: t('sv.deserteurs'), ...des,
    }), 'merDesertion', 'dés de la désertion'), t('sv.desertion'));
    if (resolue) { finalizePortArrivalTo(get, set, p.to, true, p.route); return; } // résolue sur place (I) : l'applier a joué la désertion → accoster maintenant
    // Interrompu par la défaite : aucun slot, rien à enchaîner.
    if (get().pendingCascade) confierLaSuite(set, [{ verbe: 'finirLAccostage', toPlaceId: p.to.id, allow: true, ...(p.route === undefined ? {} : { route: p.route }) }]);
    return;
  }
  finalizePortArrivalTo(get, set, p.to, allow, p.route);
}

/** Finalise un ACCOSTAGE : l'événement de port se tire (`EVENEMENT_DE_PORT`), puis le groupe arrive au lieu
 *  (`arriverAuPort`). SOURCE UNIQUE des deux gestes enchaînés, partagée par `trancherLaRelache` (inline) et la clôture
 *  de cascade surfacée (`dispatchCascadeDone`). MDG 79 l.50, l.164 */
export function finalizePortArrivalTo(get: Get, set: Set, to: MapPlace, allow: boolean, route?: string): void {
  const accostage = accosterLeNavire(get, set, to.id);
  if (accostage.length) log(get, set, accostage);
  if (get().vessel && portDuLieu(to, conditionCtxDe(get()))) {
    const resolue = ouvrirLEtape(get, set, calculDeLHumeur(get, EVENEMENT_DE_PORT, { relache: allow }), t('step.seaPortEvent'));
    if (!resolue && get().pendingCascade) {
      confierLaSuite(set, [{ verbe: 'finirLAccostage', toPlaceId: to.id, allow, evenementTire: true, ...(route === undefined ? {} : { route }) }]);
      return;
    }
  }
  arriverAuPort(get, set, to, route);
}

/** Le groupe arrive au lieu `to` : au terme de sa traversée par la route `route` (`arriverAuTerme`), ou sans trajet
 *  (`arriverAuLieu`). */
const arriverAuPort = (get: Get, set: Set, to: MapPlace, route: string | undefined): void =>
  (route === undefined ? arriverAuLieu(get, set, to) : arriverAuTerme(get, set, to, route));

/** La fin de l'accostage confiée à la séquence qui l'a fait attendre : la désertion à la relâche, ou le tirage de l'événement de port. MDG 79 l.50, l.164 */
export function finirLAccostage(get: Get, set: Set, arrival: Extract<Cloture, { verbe: 'finirLAccostage' }>): void {
  const to = placeById(get().worldMap as WorldMap, arrival.toPlaceId);
  if (!to) return;
  if (arrival.evenementTire) arriverAuPort(get, set, to, arrival.route);
  else finalizePortArrivalTo(get, set, to, arrival.allow, arrival.route);
}
