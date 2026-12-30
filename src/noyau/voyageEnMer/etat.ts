import type { GameOp } from '../../data/schemas/grammaire/mecanique/typesDesOps';
import type { SeaWeather, WindDirection } from '../../engine/seaWeather';
import type { RefDesignee } from '../../data/schemas/grammaire/ref';
import type { EntreeDuJournal } from '../../engine/journal';
import type { PendingCascade } from '../pendings/cascade';

/** Id du PROTOCOLE de reprise maritime (`authorPerils`) : la mer applique les effets d'un péril
 *  interrupteur sur-le-champ (`reprendreLeVoyage` rejoue la traversée). Exporté pour être NOMMÉ par les
 *  contrats, jamais recopié en littéral. */
export const SEA_PERIL_INTERRUPT = 'voyage-mer';

/** Id du prédicat de succès des Tests d'équipage résolus PAR CASCADE (MDG 14 l.13) — le flux naval
 *  injecte `crewTestSuccess` (socle unique, règle optionnelle `equipage-zero-dr-succes` comprise) dans
 *  la machinerie générique, qui reste ignorante du domaine (quarantaine d'import #328 intacte). */
export const CREW_TEST_SUCCESS_RULE = 'crew-test';

/** La séquence d'une journée de mer, ou de sa santé à bord. */
export const estUneJourneeDeMer = ({ purpose }: Pick<PendingCascade, 'purpose'>): boolean => purpose === 'travelDay' || purpose === 'seaHealth';

/** Navire hostile de l'événement en cours (MDG 15 « Cogue pirate » / « Langskip skaeling ») — porté
 *  sur l'état NAVAL le temps de la confrontation, il DÉRIVE l'abordage GÉNÉRIQUE (`startChaseBoarding`)
 *  quel que soit le chemin (combat direct, poursuite rattrapée, tribut refusé) et quelle que soit la
 *  route : `shipRef`/`crewRef`/`chefRef` = ids de `vehicles.json`/`creatures.json` de l'événement. */
export interface SeaBoarding {
  shipRef: string;
  crewRef: string;
  chefRef?: string;
  /** Effectif TOTAL du navire hostile, chef compris (MDG 15 l.141, l.147). */
  nombre: number;
  label: string;
  /** Ce que joue le tribut livré (`navireHostile.tributLivre`). MDG 14 l.170 */
  tributLivre?: Extract<GameOp, { op: 'navireHostile' }>['tributLivre'];
}

/** Crise NAVALE en cours (un Test d'équipage par manche jusqu'à l'issue). */
export type SeaCrisis =
  | { kind: 'poursuite'; label: string; distance: number; escapeAt: number; foeM: number; foeTest: RefDesignee; foeSkill: number }
  | { kind: 'tourbillon'; label: string; whirlpoolId: string; need: number; progress: number };

/** État NAVAL d'un TravelPlan (route `sea`) — persiste dans la save avec le plan. Un jour de voyage
 *  (`runSeaDay`) est UNE cascade `purpose:'travelDay'` (#275 Ronde 2 cran 3), sans FSM
 *  `step` persistée : le point de reprise EST `pendingCascade`/`suspendedCascades` (noyau/cascade.ts). */
export interface SeaVoyageState {
  /** Cap dominant du trajet (fixe le vent relatif, MDG 13 l.261-269) — d'auteur (`MapRoute.seaHeading`), requis (#416). */
  heading: WindDirection;
  /** La météo du jour et l'origine de son vent, tirées à l'aube (`etapesDeLaMeteo`) : absentes avant la première, et de
   *  toute la traversée rapide, qui n'en tire pas (MDG 15 l.25-28). MDG 13 l.164 */
  weather?: SeaWeather;
  windFrom?: WindDirection;
  /** La journée de `weather` est close : la prochaine aube tire la sienne. */
  meteoDue?: true;
  /** Minute où la journée de mer a commencé (`runSeaDay`). */
  debutDuJour: number;
  /** Jours passés en mer (scorbut : Test par mois sans nourriture correcte, MDG 14 l.230). */
  daysAtSea: number;
  /** TONNEAU D'EAU CONTAMINÉ (MDG 14 l.209) : un porteur de peste noire/flux sanglant/courante galopante/
   *  vérole urticante a raté son Test de Résistance en buvant au tonneau — devient une SOURCE DE
   *  CONTAGION pour quiconque y boit ENSUITE (jamais le jour même). Ne concerne QUE `vessel.waterLitres` —
   *  la petite bière (`tonneau-de-petite-biere`) y échappe (MDG 14 l.209), jamais lue ici. */
  waterContaminated?: { diseaseId: string };
  /** Entrées du jour (recap de la halte de nuit). */
  lines: EntreeDuJournal[];
  /** Milles parcourus AUJOURD'HUI le long du trajet : Progression, ou dérive SIGNÉE (MDG 13 l.293). */
  milesToday: number;
  /** Blessures de coque AU LEVER du jour — sert au DELTA du jour clos (`SeaRecapChrome.hullDelta`) :
   *  la chronique d'un jour PASSÉ raconte ce que la journée a coûté à la coque, l'état COURANT restant
   *  lu sur la source vivante `vessel.wounds` (#296). */
  hullAtDayStart: number;
  /** M EFFECTIF du jour ayant servi à la Progression (`effectiveSeaM`) — SOURCE du Test de survitesse (#443,
   *  `buildOverspeedStep`) : un recalcul APRÈS coup lirait les modificateurs du navire levés depuis. */
  effMToday?: number;
  /** Id de la propulsion (`propulsionEnJeu`) ayant mû le navire AUJOURD'HUI et servi à `effMToday` — SOURCE du
   *  référent M de conception du Test de survitesse (#524, `buildOverspeedStep`) et de la Période de travail
   *  (MDG 13 l.62, l.111). Absent = Progression du jour à résoudre. */
  modeToday?: string;
  /** Dérive mineure déjà vue (Repères : « sans effet la première fois », ch.13 l.318). */
  minorDrift?: boolean;
  /** La zone de mer devant le navire, ses bornes en milles du trajet, et ce que le jour y a déjà joué : ses heures
   *  d'attente, les milles de sa Progression, l'issue de ses Tests préalables par modificateur. SWC 02 l.35-67 */
  zone?: { id: string; de: number; a: number; jour?: { heures: number; milles: number; prealables: Record<string, boolean> } };
  /** Retard de cap déjà compté dans la distance de la traversée, en %. MDG 13 l.327-328 */
  retardDeCap?: number;
  /** Le signal du port d'arrivée, phare ou clocher, est perçu aujourd'hui. MDG 13 l.334, l.350 */
  signalPercu?: boolean;
  /** Voiles affalées aujourd'hui (vents trop forts) : ancre jetée ou dérive à 25 % (ch.13 l.294). */
  sailsDown?: boolean;
  /** Ce que le Détroit de la route a fait aujourd'hui : le navire déjà entraîné, ou son courant apaisé. MDG 13 l.499-509 ;
   *  MDG 10 l.238-242 */
  detroitDuJour?: 'entraine' | 'apaise';
  /** Ce qui a fait la Progression du jour (`SeaRecapChrome.progression`), vidé au jour suivant. */
  causeDuJour?: CauseDuJourEnMer;
  crisis?: SeaCrisis;
  /** Navire hostile en présence (op `navireHostile`) — source de l'abordage dérivé. */
  boarding?: SeaBoarding;
  /** Embuscade authorée déjà ouverte sur CETTE traversée (#212) — anti-double-feu entre l'ancrage
   *  déterministe (`MapRoute.ambush.at`) et l'abordage de fin de Poursuite (`startChaseBoarding`). */
  ambushFired?: boolean;
  /** FORCER LE RYTHME (MDG 13 l.95-107) : bonus de M demandé au départ (+1 voile/avirons, +2 avirons). */
  forcePace?: number;
  /** Issue du Test de Voile/Ramer du JOUR (l.97) : 'reussite' → le +M s'applique aux milles du jour. Présent
   *  (reussite OU echec) = le rythme a été forcé (l.111). */
  paceToday?: 'reussite' | 'echec';
  /** Acteurs et soutiens des jets de Voile ou de Ramer du JOUR (`mer-forcer-le-rythme`, `merProgressionNavigation`),
   *  en ids — MDG 13 l.111, `equipageImplique`. */
  manieursToday?: string[];
  /** LONGS VOYAGES TRÈS RAPIDES (MDG 15 l.21-37) : présent = traversée RAPIDE (résolue en UN Test de
   *  Rude épreuve, JAMAIS la boucle jour par jour). `palierId` : palier du
   *  tableau tiré, raconté au moment RÉEL de l'application ; `pendingFinalize` =
   *  le palier reste à appliquer (après un abordage ancré éventuel — `finalizeFastVoyage` est ré-entrant). */
  fast?: {
    days: number; weeks: number; palierId?: string; pendingFinalize?: boolean;
  };
  /** Temps de navigation restant après l'entretien du bord. */
  tempsEnMer?: { fin: number; finDuPas?: number; repriseApresEffet?: number };
  /** RECETTE (#332) : événement de bord NOMMÉ d'avance (`__wfrp.forceEncounter`) — le prochain jour bâti pose
   *  l'étape d'événement quel que soit le compteur (`buildSeaBoardEventStep`), sans tirage ; son applier le
   *  joue et le consomme. */
  forcedEventId?: string;
}

/** Instantané d'un jour de mer clos (#4574) : sa météo par axe (`SeaWeather`), le vent et le cap, l'état du bord et les
 *  jours de mer estimés qui restent (`joursDeMer`, à la vitesse de croisière). Self-contained (le plan est parfois déjà
 *  annulé au moment de le lire). */
export interface SeaRecapChrome {
  meteo: SeaWeather;
  windFrom: WindDirection;
  heading: WindDirection;
  /** DELTA de Blessures de coque du jour clos (négatif = coque endommagée, positif = réparée). L'état
   *  COURANT n'est PAS recopié ici : il se lit sur `vessel.wounds` (source unique, #296) — un absolu
   *  gelé sous le libellé « Coque » divergerait de la jauge vive dès la première réparation. */
  hullDelta: number;
  morale: number;
  /** L'Humeur de Manann du navire. MDG 15 l.85 */
  humeur: number;
  waterLitres?: number;
  daysLeft: number;
  /** Absente : le jour s'est clos avant sa Progression (péril d'auteur, scène ou combat qui le tronque). */
  progression?: CauseDuJourEnMer;
  panne?: { minutes: number; perdus: number };
}

/** Ce qui a fait la Progression d'un jour de mer : `deJour`, sa distance divisée faute de bras pour voguer de nuit (`vogueDeNuit`) ; `derive` en milles, `vent` le sens de la dérive le long du trajet.
 *  MDG 13 l.287-299, l.471 ; MDG 14 l.55, l.61-65 ; MDG 15 l.76 */
type CauseDuJourEnMer =
  | { cause: 'test' | 'remorque' | 'manqueDeBras'; deJour?: true } | { cause: 'avaries' | 'echoue' }
  | { cause: 'encalmine'; ancre: true } | { cause: 'encalmine'; derive: number }
  | { cause: 'affale'; ancre: true } | { cause: 'affale'; derive: number; vent: 1 | 0 | -1 };
