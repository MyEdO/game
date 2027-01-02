/** LA JOURNÉE DE DESCENTE dans l'état de la partie : ce que le trajet fluvial en garde, ses entrées de vitesse, et leur seule
 *  écriture (`patchDay`). MSRC 28 l.3-25 */
import type { RiverWindDirId } from '../data/schemas/defs/voyage/river-navigation';
import type { SensDuCourant } from '../engine/riverNavigation';
import type { Get, Set } from './flowTypes';
import type { TravelRecapDay } from './devisDeTrajet';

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
  /** % de sa vitesse que le bateau garde ce jour, son allure exigeante manquée (`allureDuJour`). MSRC 39 l.35 */
  allurePct?: number;
  /** Le héros qui a tenu la Navigation du jour. MSRC 31 l.19 */
  timonier?: string;
  /** L'écueil (`river-perils.json`) où mène le faux nautonier que le groupe a pris. MSRC 42 l.19-21 */
  ecueil?: string;
  /** Gréement ou avirons brisés sans personne pour les réparer. MSRC 29 l.35-39 */
  sansReparateur?: true;
}

/** Patche le contexte du jour (`river.day`) — SOURCE UNIQUE de ses mutations, depuis la construction du jour
 *  (personne à la barre ni pour réparer) et depuis un applier (perte de contrôle, louvoyage manqué, chavirage → dérive). */
export function patchDay(get: Get, set: Set, patch: Partial<RiverDayContext>): void {
  const river = get().travelPlan?.river;
  if (!river?.day) return;
  set({ travelPlan: { ...get().travelPlan!, river: { ...river, day: { ...river.day, ...patch } } } });
}
