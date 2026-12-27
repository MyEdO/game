import type { CharKey, ContexteDeTest } from '../../engine/types';
import type { DiceSpec } from '../../engine/dice';
import type { JetPose, CibleMesuree, DR } from '../../engine/tests';
import type { RollParticipant, MultiPending, PendingBase } from '../rollFlowFactory';
import type { PlayerText } from '../../i18n/playerText';
import type { SupportDetail } from '../../engine/skills';
import type { RefDesignee } from '../../data/schemas/grammaire/ref';
import type { IssueDeTestEtendu } from '../tablesPosees';
import type { Suite } from './cloture';
import type { CascadeStepMeta } from './etape';

/** Une rangée d'un Round de Test Étendu (slot du flux multi SÉQUENTIEL) : le jet du meneur, qui ouvre son Round, ou celui
 *  d'un aidant, dont le DR s'ajoute au total partagé. CRB 076 l.115 */
export interface ExtendedTestRound extends RollParticipant {
  result: JetPose | null;
  /** L'aidant qui jette cette rangée ; absent : le meneur (`PendingExtendedTest.actorId`). */
  aidant?: string;
}

/** Un aidant d'un Test Étendu et la cible de son propre Test. CRB 076 l.115 */
export type AidantDuTestEtendu = { id: string } & Omit<CibleMesuree, 'forcee' | 'drDAvantage'>;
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

/** UN dé du lot d'étal : une rangée POSABLE, sans acteur — c'est le MONDE qui le lance. `value` est
 *  le total NATUREL courant de ses dés `spec` (tombé, ou reposé si le siège le fixe) ; `auMJ` : seul le
 *  siège MJ le lit. */
export interface EtalLotRow extends RollParticipant {
  /** Ce que CE dé décide, en clair (« Présence d’un marchand (≤ 40) », « Quantité — Vin »). */
  label: PlayerText;
  spec: DiceSpec;
  value: number;
  auMJ?: true;
  /** Aucun jet à relancer : le dé est TOMBÉ, il se REPOSE (pas de cycle Chance/Pacte/Résilience). */
  result: null;
}

/** LE LOT DE DÉS D'UN ÉTAL (#1426) — flux multi PARALLÈLE dégénéré : N dés du MONDE, tous déjà tombés,
 *  chacun reposable, validés d'un bloc. `lot` dit QUEL générateur se rejouera à la validation, sur les dés posés. */
export interface PendingEtalLot extends MultiPending<EtalLotRow> {
  /** Titre de la fenêtre (« Halle de Grünburg », « Port de Marienburg »). */
  label: PlayerText;
  lot: import('../etalLotFlow').LotDuMarche;
}

/** Test Étendu (LDB 12 l.172-174 : « atteindre un certain DR … les DR obtenus à chaque Round sont
 *  additionnés jusqu'à atteindre une valeur cible … Si le DR total passe en dessous de 0, recommencer
 *  depuis le début »). Flux multi SÉQUENTIEL : un Round à la fois (chacun son cycle Chance/Pacte/
 *  Résilience), le DR de chaque Round CUMULÉ — la réussite d'un Round DÉPEND du total des précédents.
 *  Ex. enfoncer une porte renforcée (DR cible 20). Le câblage par Round vit dans `FLOWS.testEtendu`,
 *  la progression (cumul + Round suivant + réussite) dans `jetValider('testEtendu')`. */
export interface PendingExtendedTest extends PendingBase, Omit<CibleMesuree, 'forcee' | 'drDAvantage'> {
  actorId: string; // qui effectue le Test (solo)
  label: string; // « Enfoncer la porte »
  skillLabel: string; // « Force » / « Athlétisme » (affichage)
  /** Test lancé en STRUCTURE (Compétence + Spécialisation), lu par l'inversion (Talent, jeton) ; absent :
   *  Test de la Caractéristique `characteristic`. LDB 12 l.42 */
  skill?: RefDesignee;
  characteristic?: CharKey;
  /** Le contexte du Test. CRB 021 l.688 */
  contexte?: ContexteDeTest;
  drCible: number; // DR CUMULÉ à atteindre (LDB 12 : « une valeur cible »)
  total: number; // DR cumulé courant (dépend des Rounds précédents → c'est ce qui rend le flux SÉQUENTIEL)
  rounds: ExtendedTestRound[];
  /** BORNE d'essais (Commerce d'opportunité, MDG 15 l.274-286 : « 10 DR en ≤ 3 tentatives ») — la
   *  borne ATTEINTE sans réussir est une ISSUE (résolue par `outcome`), jamais une boucle infinie.
   *  Absent = pas de plafond (crochetage/porte : on retente jusqu'à réussite ou renoncement). */
  tentativesMax?: number;
  /** Flag de scène posé à la RÉUSSITE (DR cumulé ≥ cible) — gate la suite (porte/serrure d'éditeur). */
  flag?: string;
  /** SOUTIEN (LDB 12 l.187-196) : le meneur (`actorId`) lance, +10 par soutien plafonné au Bonus de
   *  Caractéristique (`assistedTest`). Déjà FONDU dans `target` ; conservé pour l'affichage (« +20, 2 soutiens »). */
  support?: SupportDetail;
  /** Au `5e`, les aidants : chacun jette à chaque Round et son DR s'ajoute au total partagé. CRB 076 l.115 */
  aidants?: AidantDuTestEtendu[];
  /** Ceux qui ont jeté ou aidé aux Rounds clos (`participantsDuJet`). DSLF 095 l.5 */
  impliques?: readonly string[];
  /** Issue de DOMAINE en donnée (kind-agnostique — Commerce d'opportunité, artisanat futur…) : résolue
   *  par la table `issuesDeTestEtendu` (calque de la table `appliers`) à la clôture du Test,
   *  qu'il ait ATTEINT sa cible ou buté sur `tentativesMax`. `meta` = paramètres sérialisables (jamais de
   *  closure — coop). Absent ⇒ le `flag`, à la réussite seule. */
  outcome?: { kind: IssueDeTestEtendu; meta?: CascadeStepMeta };
  /** Le temps que prend chaque Round, en minutes, compté à la clôture ; l'arrêt en joue alors l'issue et le temps.
   *  ADE3 24 l.17 */
  minutesParRound?: number;
  /** Le meneur y ignore ses pénalités de Critique (`testEtenduSansCritiques`). HEPG 45 l.73 */
  critiquesIgnorees?: true;
}
