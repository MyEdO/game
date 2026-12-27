import type { Difficulty, EffectSource, ContexteDeTest, LigneDeDR } from '../../engine/types';
import type { Status } from '../../engine/money';
import type { EscaladeEnAttente } from '../monde/climbMove';
import type { ModeDeMarche } from '../merchantFlow';
import type { Flow } from '../../data/schemas/defs-scenes/effets';
import type { OpsCtxGele } from '../../engine/ops';
import type { CibleMesuree, DR, Verdict } from '../../engine/tests';
import type { ModLine } from '../../engine/combat';
import type { PendingBase } from '../rollFlowFactory';
import type { PlayerText } from '../../i18n/playerText';
import type { AidantPossible, SupportDetail, TestDesigne } from '../../engine/skills';
import type { SujetDuJet } from '../../data/schemas/grammaire/mecanique/valeursDOp';
import type { MenaceId } from '../../engine/menace';
import type { AidantDuTestEtendu } from './testEtendu';
import type { PorteurDuFlow } from './dialogue';

/** La ligne d'un candidat à un cran de Soutien (`cranDuSoutien`) : sa valeur soutenue, sa ligne montée, et le Soutien
 *  qui l'a montée. #6561 */
export type LigneDuCran = {
  value: number;
  base: number;
  mods?: ModLine[];
  modsDR?: LigneDeDR[];
  support?: SupportDetail;
} & Omit<CibleMesuree, 'forcee' | 'drDAvantage'>;

/** Ce qu'un candidat porte au jet, quelle que soit l'équipe : sa Difficulté, son malus psy, son outil, ce qu'il teste. */
type FicheDuCandidat = {
  id: string;
  difficulty: Difficulty;
  psychMod?: number;
  psychDetail?: string;
  itemUid?: string;
  /** Ce qu'il teste, la voie qu'il prend parmi les Tests au choix. */
  teste?: TestDesigne;
};

/** Un membre qui peut jeter un Test de groupe, tel que la porte (`rollSeam.candidatsDuTest`) l'a précalculé : sa chance
 *  et sa valeur seule, ses aidants éligibles, sa ligne à chaque cran de Soutien et, au Test étendu, celle de chaque aidant
 *  qui jette avec lui. Les participants que les joueurs retiennent (réglage `participants`) en composent le jet sans
 *  recalcul (`composerLeJet`). LDB 12 l.187-200 ; CRB 076 l.115 ; #6561 */
export type CandidatDuTest = FicheDuCandidat & {
  chance: number;
  valeur: number;
  eligibles: AidantPossible[];
  lignes: LigneDuCran[];
  aidants?: AidantDuTestEtendu[];
  /** Le nombre d'aidants au plus que la règle du Test admet (`OptionsDuGroupe.aidantsMax`), que la composition refuse au-delà. */
  aidantsMax?: number;
};

/** Le jet d'un Test de groupe que ses participants composent : la fiche de son jeteur, la ligne de son cran, son Soutien
 *  réécrit sur les aidants retenus, ou ceux qui jettent avec lui au Test étendu. #6561 */
export type JetDuGroupe = FicheDuCandidat & LigneDuCran & { aidants?: AidantDuTestEtendu[] };

/** Test de compétence interactif en attente d'acquittement par le joueur, sa cible mesurée (`CibleMesuree`). */
export interface PendingTest extends CibleMesuree, Pick<PendingBase, 'decidee'> {
  actorId: string;
  /** Le héros qui porte le Flow du Test (`runFlow`) et sa rangée : ses branches se jouent portées par lui. */
  porteur?: PorteurDuFlow;
  /** Intitulé de la SITUATION (« Esquiver les piques de la dalle ») → titre de la modale. */
  label: string;
  /** Compétence/Caractéristique RÉELLE testée (« Athlétisme », « Dextérité ») → libellé du cadre de
   *  jet (RollLine), comme « Calme » pour la Psychologie. À défaut, on retombe sur `label`. */
  skill?: string;
  /** Réf STRUCTURÉE du Test (≠ `skill` libellé d'affichage) : sa Compétence (Spécialisation comprise) ou
   *  sa Caractéristique — lue par `niveauxAuDR` (LDB 10 : +DR de Talent par id, jamais un match par
   *  libellé). Celle du `FlowTest`, posée au build du pending. */
  sujet: SujetDuJet;
  /** RÔLE tenu (id stable de `crew-roles`) — PROVENANCE de la rangée, jamais son libellé de ligne :
   *  la ligne NOMME la Compétence lancée (Z5), le rôle dit d'où vient le jet (#1117). */
  roleId?: string;
  skillValue: number;
  difficulty: Difficulty;
  requireSL: number;
  /** LIGNE MONTÉE du Test, transportée telle quelle depuis le monteur canonique (`rollSeam.rollStep`,
   *  posée par `openSkillTest`) — MÊME couple que `CascadeStepBase.base`/`.mods` : `base` = Niveau de
   *  Compétence NU (`LDB 09 l.17`), `mods` = TOUT l'écart nommé (États, Encombrement, passifs, Soutien
   *  `LDB 12`, malus psy `LDB 21`, Statut `LDB 08`, météo `MDG 13`), chaque ligne portant la `famille`
   *  et la fiche posées À L'ÉMISSION. L'affichage les REND, il ne les recompose pas : une ligne
   *  re-dérivée à la modale pourrait contredire celle qui a servi à la cible.
   *  Change avec les participants retenus (réglage `test.participants`). */
  base?: number;
  mods?: ModLine[];
  /** Malus psy de Sociabilité de l'acteur (Animosité −20 / Préjugé −10 envers l'interlocuteur, LDB 21) —
   *  déjà intégré à `skillValue`/`target` ; conservé pour l'affichage en modale. */
  psychMod?: number;
  /** Libellé lisible du malus psy social (« Animosité −20 envers Elfe ») pour la modale de Test. */
  psychDetail?: string;
  /** CONTEXTE du Test : celui que l'interlocuteur déclare (sa fiche : amateur d'art ou de théâtre,
   *  ACE 12 l.60-62), sinon celui de la donnée (`FlowTest.contexte`) — lu par l'inversion (LDB 12 l.42) et l'Avantage. */
  contexte?: ContexteDeTest;
  /** Menace à laquelle le Test résiste (`FlowTest.menace`). CRB 021 l.105 */
  menace?: MenaceId;
  /** Groupes de l'interlocuteur (`FlowTest.vsGroups`). DPG 34 l.249 */
  vsGroups?: readonly string[];
  /** Statut de l'interlocuteur (`FlowTest.vsStatus`). ADE3 34 l.55 */
  vsStatus?: Status;
  /** L'autre partie du Test (`FlowTest.autrePartie`). LDB 43 l.200 */
  autrePartie?: string;
  /** L'État que sa réussite retire (`FlowTest.etat`). LDB 48 l.353 */
  etat?: string;
  /** Le Domaine où le jet lance ou focalise un Sort, ou celui du Sort qu'il dissipe (`JetDeTest.domaine`). */
  domaine?: string;
  /** Jet de la table Capricieux tiré par l'interlocuteur (MSRC 15 l.160-170), UNE fois par Test, seedé —
   *  porté pour l'affichage (la table est celle de la créature, pas un mod de l'acteur). */
  capriciousRoll?: number;
  /** Delta de DR de la table Capricieux (`drDuCapricieux`, MSRC 15 l.160-170) : appliqué au DR du Test
   *  RÉSOLU (`FLOWS.test.resolve`), jamais à `skillValue`/`target`. */
  capriciousDR?: number;
  /** Outil utilisé (uid résolu sur l'acteur) : ses qualités d'artisanat entrent au DR du Test (`modsDR`) et sa casse
   *  Bâclé (LDB 60 l.22, l.50, l.58). */
  itemUid?: string;
  /** Lignes de DR de l'outil `itemUid` entrées dans `sl` (`lignesDuTestALObjet`, `lignesDuTestRateALObjet`), absentes si
   *  elles ne valent rien : la Chance repart du DR d'avant elles. LDB 60 l.22, l.58 ; ADE II 04 l.168 */
  modsDR?: LigneDeDR[];
  /** SOUTIEN (LDB 12 l.187-200) du candidat COURANT, déjà FONDU dans `skillValue`/`target` — porté
   *  pour l'AFFICHAGE (ligne de mod nommée, `engine/skills.supportSplit`), comme `PendingActivity.support`.
   *  Change avec les participants retenus (réglage `test.participants`). */
  support?: SupportDetail;
  /** La Difficulté a été ALLÉGÉE (`FlowTest.easierIf`) : libellé de la compétence/du talent qui l'a
   *  permise — affiché SUR le chip de difficulté (« Facile (allégée : Crochetage) »). */
  easedBy?: string;
  /** Rempli après « Lancer » ; null tant que le jet n'a pas eu lieu (Chance possible ensuite). */
  roll: number | null;
  success: Verdict;
  /** Le jet est réussi et seul le DR exigé (`requireSL`) fait échouer le Test : ce n'est pas une Maladresse. Écrit à chaque
   *  issue. LDB 12 l.92-94, l.127 */
  sousLeDR?: true;
  sl: DR;
  /** Dé FIXÉ par le joueur (option « Dés fixés », `PendingBase.fixed`) — jamais posé sur ce flux :
   *  sans cible dérivable, la saisie y est refusée (garde `fixed-die-inventaire.hors-store.test.ts`). */
  fixed?: boolean;
  /** Relance par Chance déjà effectuée (LDB 12 l.40 : 1 relance max par Test). */
  rerolled?: boolean;
  /** Ce Test est le sous-Test d'une issue de Test (FM de palier 2 des Crampes routé en modale hors combat, MSRC 16) :
   *  la sienne ne se joue pas (garde de ré-entrance, `jetValider('test')`). */
  issueTue?: boolean;
  /** Test SUBI (porte `routeTriggeredTest`) : sa branche parle le vocabulaire `target`/`caster`, que
   *  seul le marcheur d'ACTEUR honore (`runCombatFlow`, `combat/triggeredTest.ts`) ; le marcheur de
   *  SCÈNE parle `party`/`hero`+`heroId`, que `runCombatFlow` n'honore pas. Ce marqueur NOMME le
   *  vocabulaire de la branche : `jetValider('test')` la confie à `reprendreTestSubi`, qui la rejoue sur le
   *  sujet (`actorId`). Du SÉRIALISABLE seul, jamais de référence — un pending traverse JSON (save, coop).
   *  `casterId` = le porteur quand il DIFFÈRE du sujet ; `label` = le libellé de la source (lu par
   *  `nomDeSource`) ; `source` = l'entité porteuse. Jumeaux de `CascadeStepMeta.opsDeCtx` ; `label` et
   *  `source` sont deux champs d'`OPS_CTX_GELES` (`engine/ops.ts`).
   *
   *  FRONTIÈRE : `subi` ne transporte que du GELÉ ou ce qui se RÉSOUT PAR ID depuis l'état. Les deux autres
   *  contextes par référence d'`OPS_CTX_PAR_REFERENCE` (`engine/ops.ts`) — `hull`, `crew` — ne
   *  franchissent pas la modale : leur porte est `bandeTriggeredTest`, qui les tient au site. Une
   *  branche qui les exige (op `fall` d'un Critique de coque) lève à la reprise plutôt que de tirer
   *  une hauteur sur une coque absente. */
  subi?: Pick<OpsCtxGele, 'critiqueId' | 'regenerable' | 'origineDuCoup' | 'location' | 'franchissement'> & { casterId?: string; label?: string; source?: EffectSource; auteurId?: string | null; drDIncantation?: number; drDOption?: number };
  /** Branches du Test : des FLOWS (le nœud `test` du Flow ; `Effect.test` y est normalisé). */
  onSuccess?: Flow;
  onFailure?: Flow;
  /** Action de COMBAT « cumuler l'Avantage » (LDB 09 l.305-308 : Intuition/Savoir/Survie/Prière) : sur
   *  RÉUSSITE, octroie +1 Avantage au combattant `combatantId`, plafonné à `cap` (= Bonus de la
   *  Caractéristique — Int pour Intuition/Savoir/Survie, Soc pour Prière). Appliqué par `jetValider('test')`
   *  (via `gainAdvantage`, qui respecte AUSSI le plafond général d'Avantage). Consomme l'Action, réussi
   *  ou non (« Chaque Round que vous passez à… »). Absent = Test ordinaire. */
  combatAdvantage?: { combatantId: string; cap: number };
  escalade?: EscaladeEnAttente;
  /** Test initié en COMBAT (Cumuler l'Avantage…) : annulable pré-jet (« Annuler » referme la cascade ;
   *  l'Action n'est pas encore dépensée, rien à rembourser). Absent = test de dialogue/scène → NON
   *  annulable (la branche onSuccess/onFailure doit se résoudre). */
  cancellable?: boolean;
}
/** La réaction de Porte-bouclier, `AA 13 l.84`. */
export type ReactionDeBouclier = 'degats' | 'repousser';

/** Ce que le Marchandage négocie : les prix d'un marchand (achat ou vente, LDB 59 l.43), ou un billet de passage
 *  (EDO 01 l.142), avec le titre de son étape (`ouvrirMarchandage`), où son application fige l'issue. */
export type ContrepartieDeMarchandage = { titre: PlayerText } & (
  | { kind: 'marchand'; mode: ModeDeMarche }
  | { kind: 'billet'; routeId: string; vehicule: string; depuis: string }
);

/** L'opposant d'un Marchandage, résolu à l'ouverture : son nom et sa valeur de Marchandage NUE (grandeur du départage,
 *  LDB 12 l.160), et sa fiche quand il est un personnage de la scène, dont les Psychologies pèsent sur son jet
 *  (`modificateursSociauxPsy`). LDB 21 l.19 */
export interface OpposantDeMarchandage {
  label: PlayerText;
  valeur: number;
}
