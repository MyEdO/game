/** L’avancée d’un trajet : pas de course, retard, reprise et tables de ses étapes. */
import { entrepris } from './gardesDuTest';
import { enjeuDuTirage } from './rangeesDeTable';
import { TABLES_DE_VOYAGE } from '../engine/travelTables';
import { reprendreLePilote } from './piloteDeCascade';
import { etapesDuJour } from './etapesDuJour';
import { reserveEpuisee } from './clockHooks';
import { checkPartyWiped } from './partyWipe';
import { cielSubiPar } from './meteoDuLieu';
import { attelageDuTrajet, tractionDe, vehiculeDuGroupeEnRoute, vitesseEnRoute } from './attelage';
import { bandeDeLaRoute, ouvrirLesNaissancesPuis } from './naissances';
import { graineDuTirage } from './battleRng';
import { DE_DIX } from '../engine/dice';
import { garanti } from '../lib/garanti';
import { etapesDuBilan, preparerLEntretienQuotidien } from './horloge';
import { jouerLEntretienDesRoundsEcoules } from './outOfCombatUpkeep';
import { etapesDeContagion } from './contagion';
import { calculerLesTestsDExposition, groupeAuMemeLieu, incubationPendantLeVoyage } from './expositionAMaladie';
import type { Jeu } from './etat';
import { addTravelHoursToday, fatigueDeLaRoute, hoursTravelledToday, travelDayBudget } from './routeDuJour';
import { cadreDuGroupe } from './worldMap';
import { vehicleTravel } from '../engine/travel';
import { profilDeRoute, vitesseDeLAttelage } from '../engine/mountTravel';
import { poursuivisRejoints } from '../engine/pursuit';
import { epreuveDeLaBete, blessuresDeLaBete } from '../engine/vehicle';
import { jouerFlowEntier, MAIN_RENDUE } from './effets/marche';
import { applyEffectsLoot } from './effets/effets';
import { revealPurpose } from './effets/journal';
import { stakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import { getTestPolicy } from '../engine/testPolicy';
import { refusPersonneNePeutTenter } from '../engine/skills';
import type { Applique } from '../engine/faits';
import { dayIndex, MINUTES_PER_DAY } from '../engine/clock';
import { pushStep } from './cascade';
import { purposeDeLaCascadeEnCours } from './sequenceOuverte';
import { monoStep, sourceAuxFaces, idDansLaSequence } from './rollSeam';
import { dieStep } from './etapesSansTest';
import { tableStep } from './etapesATable';
import { t } from '../i18n';
import { positionDuGroupe } from './compagnies';
import type { CascadeStep } from './pendings/cascade';
import { type Cloture } from './pendings/cloture';
import type { BuiltCascadeStep } from './stepBrand';
import type { Get, Set } from './flowTypes';
import { traverseeCommandee } from './voyageCadence';
import type { FabriqueDuNoyau } from './machinerieDuNoyau';
import { CONDUITE_D_ATTELAGE, DIFFICULTE_DE_REPRISE, suiteDuProbleme } from './problemeDeVehicule';
import type { SortiesDeFenetre } from './sortieDeFenetre';
import type { ValidationsDeFenetre } from './validationDeFenetre';
import type { FragmentDeTables, PartDeTable } from './tablesPosees';
import { nomDe } from '../engine/nom';
import { entreeDeGeste, entreeDeJalon, entreeDeRefus, type EntreeDuJournal } from '../engine/journal';
import { type RaisonDuRefus } from '../engine/raisonsDuRefus';
import {
  auxRenes,
  avancerLeTrajet,
  beteDeLEpreuve,
  buildForcedPaceStep,
  entrerDansLEmbuscade,
  epreuvesDesBetes,
  eprouverLaBete,
  interrompreLeTrajet,
  partirEnVoyage,
  phaseDeTrajet,
  reprendreLeVoyage,
  runTravelDays,
  subirLeProbleme,
  tomberDansLEmbuscade,
  type Trajet,
  TRAJETS,
  vehiculeDuTrajet,
  continueTravelAfterNight,
  victoireDeLEmbuscade,
} from './travelFlow';
import { attendreLAube, joursParEtapeDe, type LandDayContext } from './devisDeTrajet';
import { dansLaScene } from './meteoDuTrajet';
import { PERIL_DIFFERE } from './genresDuTrajet';
import { COND } from '../engine/etatsNommes';
import { refermer } from './stateFields';
import type { IdDeRegion } from '../lib/idDeLieu';
import type { IdDeModeDeVoyage, IdDeRoute } from './designations';
import type { OptionsDeDepart } from './devisDeTrajet';
import type { VoyageCadence } from './voyageCadence';
import type { GestesDe } from './classesDesActions';

/** Clôt la chaîne de Conduite du jour une fois tombés les dés d'un Problème de véhicule : ses étapes suivent celle qui les
 *  portait. EDOC 044 l.85-105 */
function cloreLePasDeCourse(get: Get, set: Set, { journee }: Extract<Cloture, { verbe: 'cloreLePasDeCourse' }>): void {
  const { applique, insert } = finirLaChaine(get, set, journee, []);
  applique.forEach((l) => get().ecrireAuJournal(l));
  insert?.forEach((etape) => pushStep(set, etape, revealPurpose('travelDay', false)));
}

/** Les km et les heures du jour, une fois l'attelage repassé au pas, que l'étape `step` porte. */
const journeeDuPasDeCourse = (step: CascadeStep) => ({
  km: Number(garanti(step.meta?.km, step.id, 'km du jour')), hours: Number(garanti(step.meta?.hours, step.id, 'heures du jour')),
});

function avancerAvecExposition(get: Get, set: Set, duree: number, trajet: Trajet): BuiltCascadeStep[] {
  const voyageurs = trajet === 'naufrage' ? [] : [groupeAuMemeLieu(get, set)];
  const dus = calculerLesTestsDExposition(get, set, duree, voyageurs, incubationPendantLeVoyage(get));
  jouerFlowEntier(get().avancerLHorloge(duree));
  return etapesDeContagion(get, set, dus);
}

/** Clôt la chaîne de Conduite d'attelage ou de la machine du jour : les km acquis, puis les Étapes que le jour ouvre et clôt
 *  (`etapesDuJour`) et la contagion de la route. */
export function finirLaChaine(get: Get, set: Set, result: NonNullable<LandDayContext['forcedPaceResult']>, lines: EntreeDuJournal[]) {
  const plan = get().travelPlan;
  const land = plan?.land;
  if (!plan || !land) return { applique: lines };
  const jour = dayIndex(get().gameTime);
  const { applique: surcharge, marchHeroes } = fatigueDeLaRoute(get, set, jour, plan.mode, hoursTravelledToday(get()), result.hours);
  const applique: Applique = [...lines, ...surcharge];
  set({ travelPlan: { ...plan, land: { ...land, marchHeroes, forcedPaceResult: result } } });
  const etapes = etapesDuJour(get, 'groupe', Math.min(plan.km, plan.kmDone + result.km));
  addTravelHoursToday(get, set, jour, vehiculeDuGroupeEnRoute(get()) ? 'monture' : plan.mode, result.hours);
  const sante = avancerLeTrajet(get, Math.round(result.hours * 60));
  return { applique, insert: [...sante, ...dansLaScene(get, etapes)] };
}

/** Le trajet terrestre en cours prend `heures` de retard, un jour sans elles : autant de route de plus à l'horloge, dont les Tests
 *  d'Exposition et de contagion s'ouvrent dans la séquence en cours avec l'entretien dû à minuit en 5e. LDB 51 l.215, CRB 038 l.13 */
export function prendreDuRetard(get: Get, set: Set, heures = MINUTES_PER_DAY / 60): EntreeDuJournal[] {
  for (const st of avancerLeTrajet(get, heures * 60)) pushStep(set, { ...st, id: idDansLaSequence(get, st.id, purposeDeLaCascadeEnCours(get())) }, purposeDeLaCascadeEnCours);
  return [entreeDeJalon({ flux: 'voyage', moment: 'retard' })];
}

/** Les `n` Étapes que le trajet terrestre en cours gagne en route lui coûtent chacune un jour (`prendreDuRetard`), sauf
 *  là où les Étapes en font la durée (`joursParEtapeDe`, `TravelPlan.etapesDeMarche`) ; rien quand il en perd. Lustria 83 l.60, l.122, l.127 */
export function prendreLeRetardDesEtapes(get: Get, set: Set, n: number): EntreeDuJournal[] {
  const { travelPlan, worldMap, catalogue } = get();
  const route = travelPlan?.land && worldMap?.routes.find((r) => r.id === travelPlan.routeId);
  if (!route || travelPlan.etapesDeMarche !== undefined || joursParEtapeDe(worldMap, route, catalogue) !== undefined) return [];
  return Array.from({ length: Math.max(0, n) }).flatMap(() => prendreDuRetard(get, set));
}

/** Pourquoi la carte du monde ne s'ouvre pas : en combat, sans carte, ou le groupe ni à un lieu ni en route ; `null`
 *  sinon. Verdict de `ouvrirLaCarte`, de l'effet `openWorldMap` et du geste d'exploration (`gestesSansScene`). PUR. */
export function refusDOuvrirLaCarte(s: Pick<Jeu, 'battle' | 'worldMap' | 'travelPlan' | 'compagnies' | 'compagnieDuGroupe'>): RaisonDuRefus | null {
  if (s.battle) return { motif: 'enCombat', effet: 'openWorldMap' };
  return !s.worldMap ? { motif: 'sansCarte' } : positionDuGroupe(s) || s.travelPlan ? null : { motif: 'niLieuNiRoute' };
}

/** La journée de route ouverte à la fenêtre suit les ordres que le trajet vient de prendre : commandée, son pilote la reprend
 *  à l'étape de son curseur, la première du premier jour comprise. #4173 */
function suivreLesOrdres(get: Get, set: Set): void {
  const p = get().pendingCascade;
  if (p?.piloteImmediat?.arret !== 'ordres' || !traverseeCommandee(get())) return;
  set(refermer('pendingCascade'));
  reprendreLePilote(get, set, { ...p, piloteImmediat: p.piloteImmediat });
}

/** Les actions que `creerActionsDuVoyage` joue. */
export interface ActionsDuVoyage {
  // (Psychologie de combat (LDB 21 l.9, l.25) : passes de Round openRoundStartPsych / openRoundEndCascade,
  //  résolues par les verbes de jet de la cascade, applier 'psychologieDeCombat'.)
  ouvrirLaCarte: () => void;
  /** Montre la carte au cadre `cadre` (`Jeu.cadreDeLaCarte`) : le plan de la ville à plan (`Region.plan`) d'id `cadre`,
   *  `null` : la carte du monde ; tout autre id ne change rien. MyEdO/game#4277 */
  changerDeCadre: (cadre: IdDeRegion | null) => void;
  /** Démarre un voyage depuis le lieu courant le long d'une route (mode + classe + allure). */
  partirEnVoyage: (routeId: IdDeRoute, modeDeVoyage: IdDeModeDeVoyage, opts?: OptionsDeDepart) => void;
  /** Reprend un voyage interrompu par une péripétie. */
  reprendreLeVoyage: () => void;
  /** Pose la CADENCE des ordres de la traversée en cours (couche `voyageCadence`), en valeur absolue :
   *  jour-par-jour ou commandée. */
  fixerLaCadence: (cadence: VoyageCadence) => void;
}

/** La classe coop de chacun, le siège qui le joue et ce qu'il touche. */
export const gestes = {
  ouvrirLaCarte: { classe: 'monde', sujets: [] },
  changerDeCadre: { classe: 'monde', sujets: [] },
  partirEnVoyage: { classe: 'monde', sujets: [] },
  reprendreLeVoyage: { classe: 'monde', sujets: [] },
  fixerLaCadence: { classe: 'monde', sujets: [] },
} as const satisfies GestesDe<ActionsDuVoyage>;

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
    fixerLaCadence: (cadence) => {
      const p = get().travelPlan;
      if (!p) return;
      set({ cadenceDeVoyage: cadence, travelPlan: { ...p, orders: { ...p.orders, cadence } } });
      suivreLesOrdres(get, set);
    },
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
    depart: () => set(refermer('pendingDeparture')),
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
  'suiteDuTrajet', 'rythmeForceATerre', 'rythmeForceATerreBete', 'rythmeForceATerreBeteBlessures', 'rythmeForceATerreVehicule', 'rythmeForceATerreControle',
] as const;
/** Les interruptions de péril que ce module déclare (table `interruptionsDePeril`). */
export const INTERRUPTIONS_DE_PERIL = [PERIL_DIFFERE] as const;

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
        case 'jour': {
          const { steps, log } = preparerLEntretienQuotidien(get, set, minutes);
          return { insert: [...etapesDuBilan(get, log), ...steps] };
        }
        default: return reserveEpuisee(get()) && checkPartyWiped(get, set) ? undefined : { insert: avancerLeTrajet(get, minutes, trajet) };
      }

    },
    /** ÉTAPE-JET de Conduite d'attelage au km (#270) : succès → chaîne le km SUIVANT (`insert`, tant que le
     *  budget du jour reste) ; échec → les bêtes repassent au pas et testent leur Résistance (`rythmeForceATerreBete`), puis, sur un Échec
     *  Stupéfiant, le tirage des Problèmes de véhicule (`rythmeForceATerreVehicule`). EDOC 044 l.48, l.72 */
    rythmeForceATerre: entrepris((get, set, step, hero) => {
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
      const stupefiant = step.result.sl <= -getTestPolicy(get().catalogue).paliers.stupefiant; // EDOC 044 l.72 ; CRB 024 l.108
      const conducteur = garanti(hero, step.actorId, 'conducteur');
      const j: EntreeDuJournal[] = [entreeDeGeste({ id: conducteur.id, nom: nomDe(conducteur) }, { verbe: 'repasserAuPas' })];
      const betes = epreuvesDesBetes(get, step.id);
      // Le reste du jour à la cadence de base, dans le budget d'heures du jour.
      const remaining = Math.max(0, kmLeft - km);
      const restHours = walkKmh > 0 ? Math.min(budget - hours, remaining / walkKmh) : 0;
      const finalKm = Math.min(kmLeft, km + restHours * walkKmh), finalHours = hours + restHours;
      const probleme = stupefiant && plan.vehicle && tableStep({
        id: `${step.id}-probleme`, kind: 'rythmeForceATerreVehicule', actorId: step.actorId, icon: 'voyage/charrette',
        label: t('step.problemeDeVehicule'), table: { tableId: TABLES_DE_VOYAGE.vehicule },
        stake: enjeuDuTirage(TABLES_DE_VOYAGE.vehicule, get().catalogue),
        meta: { km: finalKm, hours: finalHours },
      });
      if (probleme) return { applique: j, insert: [...betes, probleme] };
      const fin = finirLaChaine(get, set, { km: finalKm, hours: finalHours }, j);
      return { ...fin, insert: [...betes, ...(fin.insert ?? [])] };
    }),
    /** EDOC 044 l.48, l.72 */
    rythmeForceATerreBete: (get, set, step) => {
      if (!step.result) return;
      const { etats, blesse } = epreuveDeLaBete(step.result, get().catalogue);
      const blessures = blesse && dieStep({
        id: `${step.id}-blessures`, kind: 'rythmeForceATerreBeteBlessures', worldOwner: true, icon: 'voyage/charrette',
        label: t('step.blessuresDeLaBete'), spec: DE_DIX, stake: step.stake, meta: { beteLiee: step.meta?.beteLiee },
      });
      return { ...(etats ? { applique: eprouverLaBete(get, set, step, [{ op: 'condition', id: { id: COND.extenue }, value: etats }]) } : {}), ...(blessures ? { insert: [blessures] } : {}) };
    },
    /** EDOC 044 l.72 */
    rythmeForceATerreBeteBlessures: (get, set, step) => (step.de?.result
      ? { applique: eprouverLaBete(get, set, step, [{ op: 'wounds', amount: blessuresDeLaBete(step.de.result.total, profilDeRoute(beteDeLEpreuve(get, step), get().catalogue).e), ignoreTB: true, ignoreAP: true }]) }
      : undefined),
    /** EDOC 044 l.72-105 */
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
        groupe: auxRenes(get(), hero), test: CONDUITE_D_ATTELAGE, ligne: { ciel: (h) => cielSubiPar(get(), h.id) },
        meta: { ...journee, nonMaitrise: subie },
      }, get().catalogue);
      return reprise ? { applique: dites, insert: [reprise] }
        : subirLeProbleme(get, set, subie, journee, [...dites, entreeDeRefus(refusPersonneNePeutTenter(CONDUITE_D_ATTELAGE))], step.meta?.apresSuite ?? [], hero);
    },
    /** EDOC 044 l.103 */
    rythmeForceATerreControle: (get, set, step, hero) => {
      if (!step.result) return;
      const journee = journeeDuPasDeCourse(step);
      return step.result.success
        ? finirLaChaine(get, set, journee, [])
        : subirLeProbleme(get, set, String(garanti(step.meta?.nonMaitrise, step.id, 'rangée subie')), journee, [], step.meta?.apresSuite ?? [], hero);
    },
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,

  clotures: {
    cloreLePasDeCourse,
    poursuivreLaTraversee: continueTravelAfterNight,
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
    // PROTOCOLE DE REPRISE DE LA ROUTE ET DU FLEUVE : les effets d'un péril interrompant ne s'appliquent PAS tout de
    // suite — ils sont DIFFÉRÉS dans `travelPlan.interrupt` (`TravelThen`), que la fin de journée
    // rejouera (`continueTravelDayAfterCascade`, `continueRiverDayAfterCascade`). Déclaré au flux, jamais deviné par le module partagé.
    [PERIL_DIFFERE]: (get, set, effects) =>
      interrompreLeTrajet(get, set, { kind: 'effects', effects }),
  } satisfies PartDeTable<'interruptionsDePeril', typeof INTERRUPTIONS_DE_PERIL>,
} satisfies FragmentDeTables;
