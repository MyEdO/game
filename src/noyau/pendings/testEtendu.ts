import type { Difficulty } from '../../engine/types';
import type { CibleMesuree, DR } from '../../engine/tests';
import type { PlayerText } from '../../i18n/playerText';
import type { RollParticipant, MultiPending } from '../rollFlowFactory';
import type { LigneMontee } from '../rollSeam';
import type { IssueDeTestEtendu } from '../tablesPosees';
import type { Suite } from './cloture';
import type { CascadeStepMeta } from './etape';

/** Un aidant d'un Test Étendu et la ligne de son propre Test. CRB 076 l.115 */
export type AidantDuTestEtendu = { id: string; difficulty: Difficulty } & LigneMontee;
/** Un héros qui frappe la porte : participant du flux MULTI PARALLÈLE (son propre jet + dégâts). */
export interface ForceDoorParticipant extends RollParticipant {
  /** Arme choisie avant le jet (réglage `enfoncerLaPorte.arme`, `armesDEnfoncement`) ; absente = mains nues. */
  armeUid?: string;
  /** Jet de Corps à corps de CE héros + dégâts infligés à la porte (`degatsDEnfoncement`), ou null = pas lancé. */
  result: ({ roll: number; sl: DR; damage: number } & CibleMesuree) | null;
}
/** Enfoncer une porte À PLUSIEURS (EDO Appendice 2, « Portes ») — flux multi PARALLÈLE : la porte est
 *  un OBJET (BE = Bonus d'Endurance, B = Blessures). Chaque héros frappe INDÉPENDAMMENT (Test de
 *  Corps à corps (Bagarre)), dégâts = max(0, DR + Bonus de Force − BE) — objets : PAS de minimum 1
 *  (l.92). Chacun son cycle Chance/+1 DR/Pacte/Résilience. La porte cède quand B ≤ 0 ; sinon un
 *  nouveau Round s'ouvre (chacun re-frappe). Hors combat comme en combat (acteurs via `actorIn`). */
export interface PendingForceDoor extends MultiPending<ForceDoorParticipant> {
  label: string; // « Porte de la cave »
  doorBE: number; // Bonus d'Endurance de l'objet
  doorB: number; // Blessures restantes (cède à ≤ 0)
  /** Flag de scène posé quand la porte cède (ouverture en jeu) — optionnel. */
  flag?: string;
  /** Ce qui s'ouvre quand elle cède (`PorteurDeVerrous.cle`). */
  verrou?: string;
}

/** DÉSIGNATION d'un héros pour l'état de campagne `etat` (Effet `designerHeros`, EDO 02 l.91) : décision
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
  /** Le nombre de Rounds au plus ; absent : jusqu'à la réussite ou au renoncement. MDG 15 l.274-286 */
  tentativesMax?: number;
  /** Drapeau de scène posé à la réussite. */
  flag?: string;
  /** L'issue de domaine (table `issuesDeTestEtendu`) jouée à la clôture du Test, réussi ou non ; ses paramètres sérialisables. */
  outcome?: { kind: IssueDeTestEtendu; meta?: CascadeStepMeta };
  /** Le temps que prend chaque Round, en minutes, compté à la clôture ; l'arrêt en joue alors l'issue et le temps. ADE3 24 l.17 */
  minutesParRound?: number;
  /** Le DR de chaque jet raté des Rounds clos. DSLF 095 l.15-19 */
  rates: readonly number[];
  /** Ceux qui ont jeté ou aidé aux Rounds clos (`participantsDuJet`). DSLF 095 l.5 */
  impliques: readonly string[];
  /** Le meneur y ignore ses pénalités de Critique (`testEtenduSansCritiques`). HEPG 45 l.73 */
  critiquesIgnorees?: true;
}

/** Un Test étendu clos, tel que son issue de domaine le lit : son dernier Round compris. */
export interface TestEtenduClos extends TestEtendu {
  label: PlayerText;
  meneur: string;
}
