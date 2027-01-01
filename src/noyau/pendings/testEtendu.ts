import type { Flow } from '../../data/schemas/defs-scenes/effets';
import type { GameOp } from '../../data/schemas/grammaire/mecanique/typesDesOps';
import type { Difficulty } from '../../engine/types';
import type { PlayerText } from '../../i18n/playerText';
import type { LigneMontee } from '../rollSeam';
import type { IssueDeTestEtendu } from '../tablesPosees';
import type { Suite } from './cloture';
import type { CascadeStepMeta } from './etape';

/** Un aidant d'un Test Étendu et la ligne de son propre Test. CRB 076 l.115 */
export type AidantDuTestEtendu = { id: string; difficulty: Difficulty } & LigneMontee;
/** La porte que frappe l'étape `enfoncerLaPorte` : ce qu'elle garde d'un Round au suivant, une étape chacun, une rangée par héros.
 *  EDO 80 l.11-17 */
export interface PorteAEnfoncer {
  /** Son Bonus d'Endurance, et les Blessures qui lui restent. */
  doorBE: number;
  doorB: number;
  /** Les Rounds qui restent pour la frapper, celui-ci compris ; absent : jusqu'à ce qu'elle cède. NDS 06 l.133 */
  rounds?: number;
  /** Drapeau de scène posé quand elle cède. */
  flag?: string;
  /** Ce qui s'ouvre quand elle cède (`PorteurDeVerrous.cle`). */
  verrou?: string;
  /** Ce que jouent les voyageurs du héros `referent` quand elle cède. DSLF 114 l.69-72 */
  reussite?: { flow: Flow; label: string; referent: string };
  /** L'arme de chaque héros (`armesDEnfoncement`), par son id ; absente : à mains nues. */
  armes: Readonly<Record<string, string>>;
}

/** DÉSIGNATION d'un héros pour l'état de campagne `etat` (Effet `designerHeros`, EDO 16 l.17) : décision
 *  de GROUPE, refermée par son choix (`designationHeros.heros`) ou, sans héros vivant, par sa sortie, qui rejouent `suite`, ce
 *  qu'on lui a confié (`confierLaSuite`, #2689). `invite` = la prose de l'Effet affichée par la modale. */
export interface PendingDesignationHeros {
  etat: string;
  invite?: string;
  suite?: Suite;
}

/** Le Test étendu que joue l'étape `testEtendu` : ce qu'il garde d'un Round au suivant, une étape chacun, dont les rangées sont le
 *  meneur puis ses aidants. LDB 12 l.170-185 ; CRB 076 l.111-115 */
export interface TestEtendu {
  /** Le DR cumulé à atteindre ; nul : un Test simple, qu'une réussite clôt. */
  drCible: number;
  /** Le DR cumulé des Rounds clos. */
  total: number;
  /** Le rang de ce Round, depuis 1. */
  round: number;
  /** Le nombre de Rounds au plus ; absent : jusqu'à la réussite ou au renoncement. MDG 80 l.11-23 */
  tentativesMax?: number;
  /** Drapeau de scène posé à la réussite. */
  flag?: string;
  /** L'issue de domaine (table `issuesDeTestEtendu`) jouée à la clôture du Test, réussi ou non ; ses paramètres sérialisables. `aLArret` : jouée aussi quand la
   *  fenêtre se ferme sans dé. VDM 12 l.234 */
  outcome?: { kind: IssueDeTestEtendu; meta?: CascadeStepMeta; aLArret?: true };
  /** Ce que subit le meneur sur une Maladresse, et si elle remet le cumul à zéro. DSLF 113 l.54 ; DSLF 114 l.72-75 */
  maladresse?: { readonly ops: readonly GameOp[]; readonly remetAZero?: true };
  /** Le temps que prend chaque Round, en minutes, compté à la clôture ; l'arrêt en joue alors l'issue et le temps. ADE3 24 l.17 */
  minutesParRound?: number;
  /** Le DR de chaque jet raté des Rounds clos. DSLF 095 l.15-19 */
  rates: readonly number[];
  /** Ceux qui ont jeté ou aidé aux Rounds clos (`participantsDuJet`). DSLF 095 l.5 */
  impliques: readonly string[];
  /** Le meneur y ignore ses pénalités de Critique (`testEtenduSansCritiques`). HEPG 45 l.73 */
  critiquesIgnorees?: true;
}

/** Le Test étendu que chacun jette à son tour, au `meta` de son issue (`testDeChacun`) : celui de `heros`, qu'attendent les héros
 *  `reste`, après l'échec d'`echoue`. LRC 093 l.61 */
export interface TestDeChacun {
  op: Extract<GameOp, { op: 'testEtenduDeChacun' }>;
  heros: string;
  reste: string[];
  echoue?: string;
}

/** Un Test étendu clos, tel que son issue de domaine le lit : son dernier Round compris. */
export interface TestEtenduClos extends TestEtendu {
  label: PlayerText;
  meneur: string;
  /** Le DR du dernier jet du meneur ; absent sans dé. */
  dr?: number;
}
