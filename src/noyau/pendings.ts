/**
 * Types des jets/flux DIFFÉRÉS du store + récompenses de victoire et
 * monnaie — types PURS, sans logique, tenus hors du store.
 * Le store les ré-exporte (les imports existants `from './store'` restent valides).
 */
import type { IdDeLieu } from '../lib/idDeLieu';
import type { IdDeCompagnie, IdDeMembre } from './designations';
import type { IconId } from '../data/schemas/icons';
import type {
  CharKey,
  Difficulty,
  HitLocation,
  Weapon,
  FireArc,
  Combatant,
  EchecDuTestDAgir,
  EffectSource,
  ContexteDEquipage,
  ContexteDeTest,
  Main,
  Enfant,
  ItemInstance,
  LigneDeDR,
  LigneDeModificateur,
} from '../engine/types';
import type { Status } from '../engine/money';
import type { DiceSpec, FacesDeNaissance } from '../engine/dice';
import type { LaissezPasser } from '../engine/actesReconnus';
import type {
  ActeReconnu,
  ActiviteDuTest,
  NoeudDeRepartition,
  Condition,
} from '../engine/flowCore';
import type { SaisonDeMeteo, Weather } from '../engine/travelStages';
import type {
  EntreeDuJournal,
  RefusNonTentable,
  RaisonDuRefus,
} from '../engine/journal';
import type { IssueDOppose } from '../engine/elan';
import type { VerdictDePoursuite } from '../engine/pursuit';
import type { BatailleRendue, SuiteDeBataille } from './massBattleFlow';
import type { PorteurDeFiche } from '../engine/statblock';
import type { JetPourToucher } from '../engine/items';
import type { Pt } from './monde/path';
import type { EscaladeEnAttente } from './monde/climbMove';
import type { ModeDeMarche } from './merchantFlow';
import type { FormuleLiee } from '../engine/ops';
import type { Dir8 } from '../geometry/dir8';
import type { CapDePoussee } from './reglagesDIncantation';
import type { Dialogue, Scene } from './monde/scene';
import type { PartDeZone, PoseDeZone, Teleportation } from './monde/zones';
import type { Effect, Flow } from '../data/schemas/defs-scenes/effets';
import type { GameOp, OpsCtx, OpsCtxGele, PairedSense, SortDeLIllusion } from '../engine/ops';
import type { IssuesSelonLaTaille } from '../engine/size';
import type { TestResult, EchecSansJet, JetPose, CibleMesuree, DR, Verdict, CeQueTeste, JetTente, JetDeTest } from '../engine/tests';
import type {
  AttackComposition,
  AttackResult,
  DefenseMode,
  LignesDeDefense,
  ModLine,
  NouvelleLocalisation,
  RollBreakdown,
  RollMask,
  IssueDuGroupe,
  AttackOptions,
  DerivationDeTouche,
} from '../engine/combat';
import type { ManoeuvreComposee } from '../engine/creatureAttacks';
import type { CauseCoupCritique, CriticalResolved, OrigineCritique } from '../engine/critical';
import type { Maladresse } from '../engine/oups';
import type { IssueDeTest } from '../engine/issueDeTest';
import type { MiscastResult } from '../engine/miscast';
import type { SeuilDeSauvegarde } from '../engine/traits/dispatch';
import type { AmortiParTest } from '../engine/mitigation';
import type { ManeuverDef, StakeRef, SpellData } from '../data';
import type { AuxValeursInitiales } from '../engine/overcast';
import type { CleDOption } from '../engine/optionsDuLancement';
import type { CastResult, CritChoice, MissileResult, IncantationDuProjectile, SpellLike } from '../engine/magic';
import type { AllocationDeSurincantation } from '../engine/overcast';
import type { CastingNumberMod } from '../engine/castingNumber';
import type { LectureDeSort } from '../engine/lecture';
import type { HealMode, TestDeSoin } from '../engine/healing';
import type { CiblesAcquises, TypeAcquis } from '../engine/psychology';
import type { SuiteDeCorruption } from '../engine/corruption';
import type { CiblePsy } from '../engine/psych/ciblage';
import type { RecapLine } from './recapLine';
import type { FaitApplique, FaitDAvantage } from '../engine/faits';
import type { SourceDuFait } from '../engine/journal';
import type { RollLineParts } from './ligneDeJet';
import type { RollParticipant, MultiPending, PendingBase } from './rollFlowFactory';
import type { PlayerText } from '../i18n/playerText';
import type { Money } from '../engine/money';
import type { AidantPossible, SupportDetail, TestDesigne } from '../engine/skills';
import type { Id, RefDesignee } from '../data/schemas/grammaire/ref';
import type { CoutChiffre, Prix, SujetDuJet } from '../data/schemas/grammaire/mecanique/valeursDOp';
import type { TestNomme } from '../engine/reglesChiffrees';
import type { GenreDeCascade, IssueDeTestEtendu, RegleDeSucces } from './tablesPosees';
import type { MenaceId } from '../engine/menace';
import type { Bande } from './bandeDeRencontre';
import type { ChoixDeNaissance, CreationDuFamilier } from '../engine/naissanceDuFamilier';
import type {
  CampaignVessel,
  MembreDuBord,
  RegistreDuBord,
  PosteDuBord,
} from './etat';
import type { IdParticipantDeCampagne } from './participantsDeCampagne';
import type { WindsRoll } from '../engine/windsOfMagic';
import type {
  IdDActivite,
  IdDEntrainement,
  IdDeTalentAApprendre,
  IdDeHeros,
  IdDeChoixDeCibles,
  IdDOptionDuSort,
  IdDeLigneDeButin,
  IdDePlaieDeLOperation,
  IdDeVoie,
} from './designations';

/** Une répartition en cours de désignation : `rang` sur `total`, parmi les combattants `ids`. `groupes`, d'une répartition sans
 *  effets propres : le lancer qui touche, et qui la Zone d'Effet couvre encore autour de chaque désignable. VDM 06 l.427 ; VDM 07 l.465 */
export interface RepartitionEnCours {
  noeud: NoeudDeRepartition<Effect>; rang: number; total: number; ids: readonly string[];
  groupes?: { lancer: LancerDuSort; couverts: Readonly<Record<string, readonly string[]>> };
  /** Où se tenait chaque cible déjà désignée, sous `dispersion`. TT 11 l.418 */
  reperes?: readonly Pick<Combatant, 'pos' | 'kind' | 'size' | 'footprint'>[];
}

/** Une ligne de butin d'équipement ATTRIBUABLE par portrait — partagée entre l'écran de victoire et la fenêtre de loot
 *  (fouille/Test/dialogue). `magic` = qualités cachées ou ajoutées, révélables par Évaluation. Elle se désigne par son
 *  `uid`, posé à sa création, et se livre par `livrerLeButin` : un objet NEUF (`effect`, l'Effet `giveTrapping`
 *  d'origine conservé tel quel, `gearFromEffects`) ou une instance qui CHANGE DE PORTEUR (`transfert`,
 *  `butinDesVaincus`). */
export type LootGear = {
  uid: IdDeLigneDeButin;
  label: string;
  magic: boolean;
} & (
  | { effect: Extract<Effect, { type: 'giveTrapping' }>; transfert?: undefined }
  | { transfert: TransfertDeButin; effect?: undefined }
);
/** Le lot (`lotDeLObjet` : l'objet en tête, puis son contenu) que le combattant `porteur` laisse au butin, figé à sa
 *  création : la ligne le porte, car un porteur retiré de la scène ne laisse aucune autre copie. */
export interface TransfertDeButin {
  porteur: string;
  lot: ItemInstance[];
}
/** Butin HORS victoire (fouille d'un décor, branche de Test, dialogue…) : fenêtre d'attribution
 *  « qui l'emporte ? » — même brique que l'écran de victoire. `gold` est DÉJÀ crédité à la bourse
 *  (affichage), `messages` = textes d'ambiance (Effets `journal` du même lot). */
export interface PendingLoot {
  title: string;
  messages?: string[];
  gold?: Money;
  gear: LootGear[];
}
/** Reconstitution DIFFÉRÉE programmée à la mort (Gardien éternel, Renaissance du phénix) : à l'échéance d'un `ScheduledEffect`,
 *  ré-invoque la fiche `summon.porteur` (celle du défunt pour `ref:'self'`, #1882) près de `caster.pos`,
 *  dans le camp de `caster.kind` (cf. `summonFlow.applySummon`). `caster` est un INSTANTANÉ minimal du
 *  défunt — les seuls champs lus par `applySummon` (id/name/kind/pos). */
export interface ScheduledRespawn {
  caster: { id: string; label: string; kind: Combatant['kind']; pos: Pt };
  summon: { porteur: PorteurDeFiche; count: number; camp?: Extract<GameOp, { op: 'summon' }>['camp']; blessures?: number };
  /** L'effet qui la programme, dont le foyer s'éteint à l'échéance. SWC 06 l.89 */
  source?: EffectSource;
}
/** L'événement de port `id` de l'escale à `placeId`, sous la permission `relache` de faire relâche à terre.
 *  MDG 15 l.129, l.245 */
export interface EvenementDePort { id: string; placeId: IdDeLieu; relache: boolean }
/** Une naissance à venir : la mère et le père, leur id et leur nom au jour de la conception. LDB 43 l.50 */
export interface NaissanceAVenir { mere: Enfant['avec']; pere: Enfant['avec'] }
/** Entrée de la file d'effets PROGRAMMÉS (runtime, Lot 0), déclenchée quand l'horloge atteint `executeAt`
 *  (minute absolue `gameTime`), sauf si `cancelFlag` a été posé entre-temps. Quatre charges possibles : un
 *  `flow` (minuterie `delayedEffect` : exécuté via runFlow → branches/Test possibles) OU un `respawn`
 *  (reconstitution d'une créature à la mort — résolu par `applySummon`) OU un `evenementDePort` OU une `naissance`. `participant` : le joueur à qui elle
 *  est parmi plusieurs bandes, posé par `avecLaMinuterie` ; absent, elle est à toute la partie. MyEdO/game#5325 */
export interface ScheduledEffect {
  participant?: IdParticipantDeCampagne;
  executeAt: number;
  flow?: Flow;
  cancelFlag?: string;
  respawn?: ScheduledRespawn;
  /** Ceux qu'il tient au repos jusqu'à l'échéance (`Combatant.soinJusqua`) ; un combat le perd. LDB 43 l.20 */
  interruptible?: { entre: string[] };
  /** L'événement de port tiré à l'accostage, qui survient à son heure. MDG 15 l.129 */
  evenementDePort?: EvenementDePort;
  /** La naissance à son terme, éteinte si la mère n'y vit plus (`noyau/enfants.ts`). LDB 43 l.50 */
  naissance?: NaissanceAVenir;
  /** Le détenu dont l'effet est le terme : retiré avec sa détention (`noyau/justiceFlow.ts`). MyEdO/game#7420 */
  detenu?: string;
}
/** Les drapeaux du groupe et la file des minuteries avant une échéance commune à plusieurs bandes. MyEdO/game#5325 */
export interface AvantLEcheance { flags: Record<string, boolean>; scheduledEffects: ScheduledEffect[] }
/** Récompenses capturées à la victoire (pour l'écran de fin de combat) : PX gagnés par héros, or récupéré,
 *  butin (noms d'objets, dans l'inventaire de groupe, assignables à un héros), ennemis vaincus (groupés). */
export interface PendingVictory {
  /** PX gagnés, par id de héros placé (`herosPlaces`) : seuls ceux qui en ont gagné. */
  xp: Readonly<Record<string, number>>;
  gold: Money;
  /** Les objets du butin, hors l'argent des vaincus, déjà versé (`verserLesBourses`) et compté dans `gold`. MyEdO/game#7875 */
  gear?: LootGear[];
  /** Les vaincus par fiche et par vue du groupe (`porteurEnVue`) : un groupe hors de vue porte le nom neutre (#4017). */
  defeated: { nom: PlayerText; count: number; creatureId?: string; enVue: boolean }[];
  /** Le destinataire de chaque ligne de `gear`, par `uid` de ligne : réparti à l'ouverture (`repartirLeButin`), changé par
   *  `destinerLaLigne`, livré à la sortie (`livrerLeButin`) ; la dépouille sans destinataire reste sur place. MyEdO/game#7875 */
  destinataires: Readonly<Record<string, string>>;
  /** Créatures déjà récoltées (« Précieuses Entrailles », ZI) sur cet écran — grise le bouton (par id). */
  harvested?: string[];
  /** Effets DIFFÉRÉS à la sortie de la victoire (téléport/dialogue/combat) — sinon ils masquent l'écran (#9). */
  onContinue?: Effect[];
  /** COOP (spec §4bis) : ✓ de chaque siège — l'écran est synchronisé, l'hôte ferme à l'unanimité. */
  readyBySeat?: Record<number, boolean>;
}
/** Une perte d'un membre au combat : sa mort, sa sortie (`exitReason`), sa mise hors de combat (`inconscient`), un
 *  critique subi (`critEntriesSuffered`), une séquelle de fiche (`traumas.json`). #5742, #7160 */
export type Perte =
  | { genre: 'mort' }
  | { genre: 'sortie'; raison: NonNullable<Combatant['exitReason']> }
  | { genre: 'horsDeCombat' }
  | { genre: 'critique'; critId: string }
  | { genre: 'sequelle'; traumaId: string };
/** Les pertes d'un membre, dans l'ordre : mort, sortie, hors de combat, critiques, séquelles. #5742 */
export interface PertesDuMembre { heroId: string; pertes: Perte[] }
/** CONVERSATION EN COURS : le dialogue ouvert, le nœud courant, l'interlocuteur de session, et la
 *  `session` — id MONOTONE posé à l'ouverture par l'unique fabrique `ouvrirDialogue`
 *  (`noyau/dialogue.ts`). La session REGROUPE les tours d'une même conversation à la relecture : deux
 *  visites au même PNJ portent deux ids, là où `dialogueId` seul les confondait. */
export interface EtatDialogue {
  dialogue: Dialogue;
  nodeId: string;
  speakerId?: string;
  /** La scène où se tient l'interlocuteur à qui l'on parle de loin (op `reveler` `parole`). VDM 07 l.382 */
  absent?: string;
  session: number;
}

/** Avancée d'un dialogue une fois un Test suspendu résolu : transition vers un nœud (dialogue ET
 *  session CONSERVÉS — on avance DANS la conversation, on n'en ouvre pas une autre), ou clôture. */
export type DialogueTransition = EtatDialogue | { close: number };

/** Le héros qui porte un Flow (`runFlow`) ; la rangée de table qui l'a tiré (`source`, id stable), sous laquelle les ops du
 *  monde de ses branches s'écrivent (`jouerLesOpsDuMonde`) ; l'Activité d'interlude qu'il pratique (`activite`), que ses
 *  Tests jettent (`modulerLeJet`) ; l'Activité dont son Test est celui et son gibier (`activiteDuTest`) ; `pourSaCompagnie` : le Flow est celui de toute la compagnie du héros, qui en est le
 *  référent : ses Conditions se jugent sur elle, ses Tests se proposent à chacun de ses membres ; `objet` : l'objet
 *  en jeu, parmi ceux du héros, que lisent ses ops ; `ouvrage` : l'uid de la gravure du héros qu'elles avancent ; `coque` : l'id de ce que vise, en bataille, une feuille du
 *  navire ; `ctx` : le contexte de la feuille de combat ou de Sort qu'il joue au navire. LDB 22 l.5 ; LDB 23 l.197 ; CRB 024 l.50-54 ;
 *  CRB 046 l.5 ; CRB 047 l.5 ; Lustria 83 l.108 ; ADE II 04 l.104-115 ; DPG 33 l.49 ; HEPG 46 l.137 */
export interface PorteurDuFlow { heroId: string; source?: string; activite?: IdDActivite; activiteDuTest?: ActiviteDuTest; pourSaCompagnie?: true; objet?: ObjetEnJeu; ouvrage?: string; coque?: string; ctx?: OpsCtxPorte }

/** L'objet en jeu d'un Flow, par son uid, et les termes de la commande qui l'a fait naître (op `commanderUnOuvrage`), s'il
 *  en vient. ADE II 04 l.104-115 */
export interface ObjetEnJeu { uid: string; commande?: CommandeDOuvrage }

/** Les termes d'un artefact commandé : ses semaines de travail, et les artisans qui en jettent le produit fini, aux faces
 *  `faces` des dés de leurs fiches. ADE II 04 l.58, l.83 ; #7589 */
export interface CommandeDOuvrage extends Pick<Extract<GameOp, { op: 'commanderUnOuvrage' }>, 'artisans'> { semaines: number; faces: FacesDeNaissance }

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

/** Attaque en attente : la modale affiche « Lancer », puis le résultat + Chance. */
export type PendingAttack = {
  attackerId: string;
  targetId: string;
  location: HitLocation | null;
  /** Emplacement de coque visé (`localisations-de-coque.json`), et la pièce choisie. EDOC 07 l.314 ; EW 19 l.126-131 */
  emplacement?: DerivationDeTouche['emplacement'];
  /** Arme choisie pour cette attaque (uid d'ItemInstance du loadout actif) ; absent = auto-choix. */
  weaponUid?: string;
  /** AA 08 l.69-77 */
  atoutChoisi?: { weaponUid: string; id: string };
  /** Arme RÉELLEMENT tirée, figée AU JET (#1153) — comme `PendingDefense.weapon` fige celle de
   *  l'attaquant. Un uid ne suffit pas : `Combatant.weapons` ne porte que le loadout ACTIF
   *  (`recomputeLoadout`), donc un uid désignant une arme possédée mais non tenue est INTROUVABLE et
   *  l'auto-choix reprend la main (la mêlée gagne dès qu'elle est à portée). Toute influence de la
   *  ligne résolue (Chance, Relance, dé choisi, Résilience) re-dérive AVEC cette arme-là. */
  weapon?: Weapon;
  /** Contexte du jet FIGÉ à la résolution (#1153), pour que toute re-dérivation retrouve la même
   *  opposition : distance de tir (bande de portée), et les lignes de contexte de la défense, figées avec le
   *  résultat (ci-dessous). Un défaut forgé (0, ou une
   *  distance recalculée) ferait dire au résultat une autre Difficulté que le jet d'origine. */
  distanceTiles?: number;
  /** Relance par Chance déjà effectuée (1 max/Test, LDB 12 l.40). */
  rerolled?: boolean;
  fromCharge?: boolean; // issue d'une Charge → l'attaque est engagée dès le 1ᵉʳ jet (LDB 15 l.35)
  /** Undo PRÉ-JET d'une Charge (jeu vidéo : annuler un misclic comme on annule un déplacement/une attaque) :
   *  état d'AVANT la charge pour restaurer positions/orientation/Mouvement/Avantage/chargedThisTurn si on
   *  Annule AVANT tout jet (`result === null`). Une fois le dé lancé, la charge est engagée (RAW). Capturé à
   *  la déclaration de charge (targetingModes), rejoué par `jetAnnuler('attaque')`. */
  chargeUndo?: { pos: Record<string, Pt>; facing: Record<string, Dir8>; movedPreAction: boolean; movementUsed: number; advGained: number; gainedAdvBefore: boolean; chargedBefore: boolean; avecAvantageBefore: boolean; visee: Combatant['aiming'] };
  /** PRIX payé à la DÉCLARATION (`AttackOption.cost` : Avantage, Mouvement consommé, et la visée d'avant), rendu par
   *  `jetAnnuler('attaque')` tant qu'aucun dé n'est lancé. LDB 85 l.387 ; LDB 85 l.314 */
  coutPaye?: { advantage: number; movement: number; visee: Combatant['aiming'] };
  /** Attaque d'enchaînement d'un balayage (Frappe Mortelle) : son acquittement fait avancer le `pendingCleave`. */
  cleave?: boolean;
  /** « Tirer dans le tas » (LDB 14 l.106) : option de tir — bonus selon la taille du groupe, mais
   *  un combattant au contact de la cible (les DEUX camps, tir fratricide possible) est touché au hasard ;
   *  0 DR si le succès est dû au seul bonus. */
  dansLeTas?: boolean;
  /** Tir IMMOBILE (option de tir) : le héros décide de ne pas bouger ce Tour → annule la pénalité −10 « Tir
   *  en bougeant » (LDB 14 l.70) MAIS consomme son Mouvement (cf. jetValider('attaque')). Proposé seulement s'il
   *  n'a pas déjà bougé. */
  tirImmobile?: boolean;
  /** Mode de tir « corde séparée » (Lance-harpon, ADE II 02 l.720) : le joueur choisit de tirer sans la
   *  corde AVANT le jet — `weaponContextOf` en dérive `WeaponContext.harpoonRopeCut` (Portée 60, perte de
   *  l'Atout Immobilisante, cf. `effectiveWeapon`). Proposé seulement si l'arme tirée porte la capacité
   *  `ItemCapabilities.ropeMode` (arbitrage user « mode de tir choisi », #476). */
  harpoonRopeCut?: boolean;
  /** Réussite FORCÉE, « Je ne faillirai pas ! » (LDB 17 l.68) : ouvre le choix d'`AttackResult.critLocation`
   *  sous `CompteDesCritiques.relance`. */
  forcee?: true;
  /** Dé FIXÉ par le joueur (option « Dés fixés », `PendingBase.fixed`). */
  fixed?: boolean;
  /** Tir rapide (talent, LDB 10) : cette attaque est une INTERRUPTION hors de l'ordre (déclarée à
   *  `pendingRoundStart`, tireur NON-actif). `jetValider('attaque')` applique le tir mais ne fait PAS avancer le
   *  tour ; il épuise le tour NORMAL du tireur (`loseNextAction` + `loseNextMovement`). */
  interrupt?: boolean;
  /** « Retenir ses coups » (Aux Armes 07 l.59-61) : déclaré AVANT le jet — maîtriser sans tuer. En
   *  MÊLÉE seulement, jamais avec une arme *En flammes*. Le moteur (`applyHit`) ignore le drapeau hors
   *  mêlée ; il retire Empaleuse/Percutante/Perforante + l'Atout Taille et supprime le Critique sauf mise à 0. */
  withhold?: boolean;
  /** La feinte, déclarée AVANT le jet (`feinteDuCoupEnAttente`). CRB 021 l.262 */
  feinte?: boolean;
  /** Le dé que l'arme impose au tir, déclaré AVANT le jet (`tirImposeEnAttente`, `PendingBase.deImpose`). DPG 34 l.437 */
  deImpose?: number;
  /** « Empoignade » (LDB 14 l.159) : déclarée AVANT le lancer pour toucher — sur une touche, « au lieu
   *  d'infliger des Dégâts », pose l'Empoignade (les deux) + l'État *Empêtré* (cible), sans Dégâts. MAINS
   *  NUES seulement (cf. `SuiteDeCoup.grapple`). */
  grapple?: boolean;
  /** Le défenseur a renoncé à s'opposer à sa fenêtre : l'échange ne porte aucune défense, et aucune n'est plus due. CRB 036 l.187 */
  defended?: boolean;
  /** Le tourbillon, déclaré AVANT le jet : la touche frappe tous les Engagés de l'attaquant, sans Coup Critique, contre des
   *  Points de Chance (`tourbillonOffert`). DPG 21 l.203 */
  tourbillon?: boolean;
  /** L'id de la manœuvre déclarée AVANT le jet (`manoeuvreOfferte`), que porte l'arme du coup (`attackWeaponOf`). AA 12 l.9, l.28 */
  manoeuvre?: string;
  /** La Localisation que l'attaquant choisit APRÈS le jet, au palier de sa manœuvre (`localisationAuPalier`). AA 12 l.13 */
  localisationAuPalier?: HitLocation;
  /** La Localisation donnée au Critique d'un jet forcé qui frappe au hasard (`localiserLeCritique`) ; sur la cible visée, elle
   *  est à son échange (`result.critLocation`). LDB 17 l.68 */
  lieuDuCritique?: HitLocation;
  /** Attaque-Action en mode « des deux armes » (main directrice) : chaîne une 2ᵉ frappe si elle touche (LDB 10 l.767-773). */
  dualMode?: boolean;
  /** Le Test de Main ensanglantée de la main secondaire est passé pour cette Action des deux armes. AA 07 l.117 */
  secondeMainEprouvee?: boolean;
  /** Cette attaque EST la 2ᵉ frappe (off-hand) d'un Maniement de deux armes : jet imposé, pas de relance. */
  dualSecond?: boolean;
  /** L'id de la manœuvre que joue une attaque GRATUITE de créature de mêlée (Morsure/Attaque caudale/Tentacules/Piétinement — trait ou
   *  Taille d'une créature qu'un héros joue) : ne consomme pas l'Action ; effets onHit propres à la
   *  manœuvre appliqués à la confirmation (cf. jetValider('attaque')). Plafond par tour : `plafondParTour`. */
  freeManeuverId?: string;
  /** Réaction de Porte-Bouclier déclarée par le défenseur SURFACÉ (`AA 13 l.84`) : la fenêtre de défense
   *  la rend ici avec le résultat opposé, et la résolution du coup (`combatSlice.resoudreLeCoup`) la verse dans la
   *  `SuiteDeCoup`. */
  reaction?: ReactionDeBouclier;
  /** Riposte refusée par le défenseur SURFACÉ (LDB 10 l.1037), rendue comme `reaction`. */
  riposte?: boolean;
  /** Ce que la fermeture jouera après le coup : DÉCLARÉ par la couture d'un coup porté hors du geste d'attaque
   *  (`combat/enchainement.porterLeCoup`), dont le prix est payé et l'arme imposée (`weapon`). */
  suite?: SuiteDeCoup;
  /** Nul ne s'oppose à ce coup. CRB 086 l.246 */
  sansOpposition?: boolean;
  /** PILONNAGE INDIRECT (« viser une case », AA 10 l.169/171) : POINT D'IMPACT choisi au sol. Présent → la
   *  touche DÉTONE sur cette case (Explosion/Tir de zone uniforme sur le rayon, RAW LDB 62 l.254), AUCUNE touche
   *  directe « primaire » ni Critique par victime ; `targetId` n'est que la cible-REPÈRE de la bande de
   *  portée/du DR (l'ennemi le plus proche de l'impact). Absent → tir direct (STRICTEMENT inchangé). */
  center?: Pt;
  /** Marqueur de pilonnage indirect (cf. `center`) — `jetValider('attaque')` résout l'aire au lieu d'une touche directe. */
  siege?: boolean;
} & (
  /** Déclarée, sans jet. */
  | { result: null; defenseEnv?: undefined; passe?: undefined }
  /** Résolue : le résultat et les lignes de contexte de la défense que son jet a lues (`defenseEnv`), FIGÉES avec lui ;
   *  toute re-dérivation (`rederiveAttack`) et la fenêtre de défense surfacée (`openSurfacedDefense`) les relisent.
   *  LDB 14 l.79, l.184 ; CRB 024 l.31. `passe` : ce qui a admis le jet. */
  | { result: AttackResult; defenseEnv: LignesDeDefense; passe: LaissezPasser }
);
/** L'attaque dont le jet est tombé. */
export type AttaqueJetee = PendingAttack & { result: AttackResult };
/** Pilonnage INDIRECT EN COURS (« viser une case », AA 10 l.169/171) : une pièce indirecte SERVIE attend le
 *  POINT D'IMPACT au sol — placeur de zone PARTAGÉ (`placingZoneOf` source 'siege', même gabarit que les
 *  sorts de zone). Le clic-case → `poserLePointDImpact` ouvre la modale de tir (`pendingAttack` siège). */
export interface PendingSiegeAim {
  gunnerId: string;
  /** uid de l'arme de la pièce servie (canon ÉPINGLÉ) — re-dérivée par `firedWeapon` à la résolution. */
  weaponUid: string;
  /** Rayon de l'aire (Explosion/Tir de zone) en CASES — gabarit du placeur (`blastRadiusTiles`). */
  radius: number;
  /** Portée chiffrée (cases) du placeur depuis le servant — `null` = pas de cap dur (la bande de portée du
   *  Test de tir gère l'éloignement) ; le point se pose hors de vue comme en vue (`placedZoneValidAt`). */
  rangeTiles: number | null;
}
/** Les zones du Sort `spellId` que son lanceur `casterId` déplace attendent leur case (op `deplacerLaZone`) ; `zoneId` : la seule de
 *  celles qu'il vient de poser qui attend la sienne. LDB 47 l.160 ; LDB 48 l.100 */
export interface PendingZoneADeplacer { casterId: string; spellId: string; zoneId?: string }
/** Balayage en attente (Frappe Mortelle d'un HÉROS plus grand, LDB 14 l.9 / 85 l.299) : après une
 *  touche de mêlée, le joueur enchaîne sur d'autres adversaires adjacents (jusqu'à BCC), via le flux
 *  `pendingAttack` standard. `count` = enchaînements déjà résolus ; `hitIds` = cibles déjà frappées ce balayage. */
export interface PendingCleave {
  attackerId: string;
  hitIds: string[];
  count: number;
  /** Mode Frappe Mortelle (option, hors Taille) : la poursuite EXIGE de tuer chaque cible
   *  (LDB 14 l.9). Absent/false = balayage de Taille (enchaîne sur une simple touche, LDB 85 l.362). */
  fm?: boolean;
  /** La restitution du coup qui a ouvert la chaîne (`SuiteDeCoup.restitution`, LDB 85 l.43,
   *  LDB 21 l.33) : versée dans la suite de chaque maillon, jouée à la fermeture de la chaîne. */
  restitution?: SuiteDeCoup['restitution'];
}
/** Sélection de la 2ᵉ cible du Maniement de deux armes, calquée sur PendingCleave (renoncer :
 *  `fenetreFermer('secondeFrappe')`) ; `jet` = le jet d'attaquant de la 2ᵉ frappe, tranché à l'ouverture.
 *  LDB 10 l.767-773 */
export interface PendingDualStrike {
  attackerId: string;
  offWeaponUid: string;
  jet: number;
}
/** L'issue d'un Test opposé pour celui qui le mène : il l'emporte, le perd, ou statu quo. */
export type IssueOpposee = 'reussite' | 'echec' | 'egalite';

/** L'issue `r` d'un Test opposé, que son initiateur mène, pour l'un de ses deux auteurs. */
export const issueDOppose = (r: IssueOpposee, auteur: 'initiateur' | 'adverse'): IssueDOppose =>
  (r === 'egalite' ? 'egalite' : (r === 'reussite') === (auteur === 'initiateur') ? 'gagne' : 'perdu');

/** Un contributeur au Test d'équipage de MANŒUVRE (MDG 14) : un marin à un rôle, son jet propre. PJ →
 *  interactif (Chance/Résilience sur SON jet) ; marin PNJ → témoin (`interactive:false`, auto-roulé à l'ouverture). */
export interface ShipManeuverParticipant extends RollParticipant {
  /** Rôle tenu (crew-roles.json) — sa meilleure compétence décide la valeur du jet. */
  roleId: string;
  /** Rôle ESSENTIEL du Test (son DR compte double, MDG 14 l.19). */
  essential: boolean;
  /** Marin déjà engagé dans un AUTRE Test d'équipage ce Round → cumul à +2 crans de Difficulté (Manque de bras, l.53). */
  cumul?: boolean;
  /** Compétence de Navigation du navire (`navigationDuNavire`), posée à la construction :
   *  spécialise la Compétence du rôle (`competencesDuRole`, MDG 13 l.18-19). */
  navigation: RefDesignee;
  /** Le contexte du jet de rôle (`jetDuRole`), que lit le jet de la rangée. MDG 09 l.54 ; DPG 21 l.159 */
  contexte: ContexteDEquipage;
  /** Sens NARRATIVEMENT sollicité par CE Test précis (ex. Vigie du phare, MDG 13 l.337 — visuel), posé
   *  À LA CONSTRUCTION de l'étape par l'appelant qui connaît le contexte (`buildVoyageCrewStep`, kind
   *  `'equipage-phare'`, `seaVoyageFlow.ts`). Restreint les `skillMod` sense-scopés (Surdité, LDB 18) via
   *  `crewRoleValue`/`testValue`. Absent pour les Tests d'équipage sans sens narratif dédié
   *  (manœuvre, bordée…). */
  sense?: PairedSense;
  result: JetTente | null;
  /** Refus NOMMÉ du contributeur qui ne peut pas tenter son rôle (`crewRoleValue().refus`, LDB 09 l.30) :
   *  `result` naît `ECHEC_SANS_JET`, la rangée est un témoin sans dé. */
  refus?: RefusNonTentable;
}
/** Contributeur ARTILLEUR d'un Tir de batterie (MDG 14) — MÊME forme qu'un rôle de manœuvre (un rôle,
 *  son DR) : alias du contributeur de Test d'équipage (une seule structure pour les 3 flux jumeaux). */
export type ShipBatteryParticipant = ShipManeuverParticipant;
/** TIR DE BATTERIE en Test d'équipage (MDG 14 l.128) : les Artilleurs lancent, DR sommés (essentiel ×2) + DR plats du navire →
 *  un **DR PARTAGÉ** qui remplace le jet de touche de chaque pièce du bord `side` qui porte sur `targetId`. */
export interface PendingShipBattery extends MultiPending<ShipBatteryParticipant> {
  /** Ce qui a admis la bordée de ses tireurs. LDB 40 l.25-31 */
  passe: LaissezPasser;
  shipId: string;
  targetId: string;
  /** Bord qui porte (dérivé de la cible via `targetArc`) — détermine les pièces qui tirent. */
  side: FireArc;
  essentialRoleId?: string;
  /** Manque de bras global (MDG 14 l.55) : −2 DR/tranche de 10 % manquant + plafond Succès Minime. */
  undercrew?: { dr: number; capSuccesMinime: boolean };
  /** DR plats du Test d’équipage, dont les lignes nommées `modsDR`. */
  extraDR?: number;
  modsDR?: LigneDeDR[];
}
/** Manœuvre navale en TEST D'ÉQUIPAGE (MDG 13-14) : chaque rôle tenu lance son Test, les DR sont sommés (rôle
 *  essentiel ×2) + les DR plats du navire ; le total tient lieu de DR de Navigation. La direction (`turnSteps`, choisie
 *  au pré-jet OptionChooser) s'applique à la confirmation (`jetValider('manoeuvreDuNavire')`). */
export interface PendingShipManeuver extends MultiPending<ShipManeuverParticipant> {
  shipId: string;
  /** Virage choisi parmi ceux qu'admet la pose du navire (`viragesAdmis`) : >0 tribord, <0 bâbord, 0 tout droit, en
   *  crans d'octant. */
  turnSteps: number;
  /** La distance choisie par le pilote d'un aéronef, en mètres (`distanceMaximaleEnVol`) ; absente d'un bateau.
   *  DPG 28 l.19 ; DPG 29 l.54 */
  distance?: number;
  /** id du rôle essentiel (DR ×2) — lu du type de Test 'manoeuvre'. */
  essentialRoleId?: string;
  /** Manque de bras global (MDG 14 l.55) : −2 DR/tranche de 10 % manquant + plafond Succès Minime. */
  undercrew?: { dr: number; capSuccesMinime: boolean };
  /** DR plats du navire au total du Test d'équipage (`drPlatsDEquipage`). */
  extraDR?: number;
}
/** CHANSON DE MARIN en attente (Talent, MDG 09 l.32-40) : le chanteur choisit sa chanson CONNUE (pré-jet,
 *  OptionChooser — specs du Talent) puis lance son Test de **Divertissement (Chant)** ; sur un succès,
 *  l'effet (`crewOps`/`captainOps` de `sea-shanties.json`) est posé sur TOUT l'équipage pour
 *  « trois minutes plus un nombre de minutes égal au DR » (l.38). Une chanson par QUART (l.40). */
export interface PendingShanty {
  shipId: string;
  singerId: string;
  /** Chanson choisie (id `sea-shanties.json`) — null tant que le chanteur n'a pas choisi (pré-jet). */
  shantyId: string | null;
  result: JetPose | null;
  rerolled?: boolean;
  forcee?: true;
}
// Psychologie de COMBAT (Peur/Terreur/Traits ciblés, LDB 21) : passes de DÉBUT et de FIN de Round —
//  étapes `kind:'psychologieDeCombat'` (cf. CascadeStep.psychologieDeCombat). LDB 21 l.9, l.25
/** CHARGE d'une étape d'AFFICHAGE de cascade (`CascadeStep.reveal`) : un jet SUBI / sur table /
 *  d'entretien dont le résultat (graine fixe) est montré au joueur après coup — il MONTRE le dé puis
 *  acquitte (pas de Chance). Le `kind` route le RENDU. */
export interface RevealEntry {
  kind: 'incantationImparfaite' | 'critique' | 'round' | 'mutation' | 'effet' | 'entreeEnScene';
  title: string;
  dice?: number; // d100/d10 à afficher (le jet), si pertinent
  lines: EntreeDuJournal[]; // détail (résultat, effets)
  /** Entrée de zone : la scène dont `lines` porte le `startMessage` (#2206). */
  sceneId?: string;
  /** Combattant CONCERNÉ par la révélation (victime du critique, lanceur de la Colère…) → portrait
   *  + nom dans la modale (« on sait toujours à qui ça s'applique »). Absent pour les entretiens de Round. */
  subjectId?: string;
  /** Auteur du coup (Coup Critique « infligé PAR ») → portrait + nom dans la modale (qui → arme → cible). */
  actorId?: string;
  /** Arme employée (Coup Critique). */
  weapon?: string;
  /** D'où naît la Blessure critique révélée (`estUnCoupCritique`) : titre, Seconde main (LDB 10 l.767-773). */
  origine?: OrigineCritique;
}
/** Ce qu'un porteur lié (`liesParLaCorruption`) doit à la source `origine` à l'instant `moment` : les Expositions qu'il en a
 *  subies lui-même et les Tests qu'il a joués, les siens comme ceux de ses liés. ADE3 70 l.47 */
export interface ExpositionDUnLie {
  porteurId: string;
  origine: string;
  moment: string;
  subies: number;
  tests: number;
}
/** Exposition à une Influence corruptrice (LDB 19 l.23-75) ou seuil « Corrompu » (LDB 19 l.70). Lancer →
 *  Chance → Appliquer (gainCorruption). La suite que la source impose (`SuiteDeCorruption`) voyage exposition → seuil →
 *  mutation. */
export interface PendingCorruption extends Partial<CibleMesuree>, Pick<PendingBase, 'decidee'>, SuiteDeCorruption {
  heroId: string;
  /** 'exposition' (défaut — LDB 19 l.23-75 : Test pour ne pas GAGNER de Points) ou
   *  'seuil' (LDB 19 l.70 : Test au franchissement — échec → « Je te renie ! »/mutation). */
  kind?: 'exposition' | 'seuil';
  /** Niveau d'exposition — EXPOSITION seulement (absent au seuil). */
  level?: import('../engine/corruption').ExposureLevel;
  /** Nature de l'Influence (`NATURES_D_INFLUENCE`) — EXPOSITION seulement : la clé du Test de
   *  `influences-corruptrices` retenu. */
  nature?: import('../data/schemas/grammaire/valeurs').NatureDInfluence;
  /** Test de la fiche à cette clé (`influences-corruptrices`, ou `corrompu` au seuil), posé par son
   *  producteur (`testDExposition`, `gainCorruption`). */
  test: TestNomme;
  /** EXPOSITION : nature imposée par la source → pas de choix joueur. Absent/false = indéterminée
   *  (LDB 19 l.29) → la modale propose les Tests de `influences-corruptrices` (cf. réglage `corruption.nature`). */
  natureFixee?: boolean;
  /** EXPOSITION : Difficulté imprimée par la source (op `corruptionExposure.difficulty`, ZI 13 l.197), qui
   *  survit au choix de la nature ; absente, celle du Test de `influences-corruptrices`. */
  difficulteFixee?: Difficulty;
  /** EXPOSITION : les Points en plus que coûte un échec (op `corruptionExposure.surEchec`). Salzenmund 24 l.28 */
  surEchec?: number;
  /** La mutation qu'impose l'échec du Test de seuil (op `corruptionExposure.mutation`). SYL 35 l.97 */
  mutation?: Id<'mutation'>;
  /** Le Domaine du Sort dont le lancer expose (`JetDeTest.domaine`). HEPG 40 */
  domaine?: string;
  roll?: number;
  sl?: DR;
  success?: Verdict;
  rerolled?: boolean;
  /** Menace du talent « Résistance (Menace) » (LDB 10) couverte par CE Test : `corruption` (exposition,
   *  l.23-75 — résister au GAIN de Points) ou `mutation` (seuil, l.70 — l'échec fait MUTER). Posé à
   *  l'ouverture ; offre l'issue décidée via `jetDeciderLIssue('corruption', …)`. */
  menace?: MenaceId;
  /** Le porteur tel qu'avant le coup qui a posé cette fenêtre (`releverLesCorruptionsDuCoup`), marque de
   *  `CritiqueSuspendu.avantLeCoup` ; absent, elle n'est due à aucun coup. LDB 17 l.32 */
  avantLeCoup?: Combatant;
}
/** L'illusion d'une Blessure critique, son Sort compris. RM 48 l.403-405 */
export type IllusionDeCritique = NonNullable<Extract<GameOp, { op: 'blessureCritique' }>['illusoire']> & { sort: SortDeLIllusion };

/** Ce que la règle qui impose une Blessure critique en dit. AA 12 l.57 ; AA 10 l.397 ; RM 48 l.403-405 */
export type CritiqueVoulu = Pick<DeviationCtx, 'severite' | 'entree' | 'sansFracture'> & { illusion?: IllusionDeCritique };

/** Une sévérité tirée deux fois : au choix, au choix entre le jet et ses chiffres inversés, ou imposée au plus bas.
 *  `choisit` : l'invocateur de l'effet qui la double, au lieu de l'attaquant. LDB 41 l.170 */
export interface GardeDeSeverite { mode: 'auChoix' | 'auPlusBas' | 'inversible'; choisit?: string }

/** Contexte d'un Critique (qui l'inflige + l'arme/sort en libellé) — modale enrichie + garde de sa sévérité.
 *  Forme identique au `ctx` d'`applyCriticalToTarget` : source UNIQUE du type. */
export interface DeviationCtx {
  attackerId?: string;
  attackerKind?: Combatant['kind'];
  weapon?: string;
  /** Arme RÉELLE de l'attaquant (≠ `weapon`, son libellé d'affichage) — permet au bus d'émettre `onCrit`
   *  d'un Critique OPPOSÉ / dévié avec les Atouts d'arme du porteur (Taillade → Hémorragique, #316). */
  weaponObj?: Weapon;
  /** Le Sort dont l'Incantation critique inflige la Blessure. LDB 46 l.30 */
  sourceSpellId?: string;
  /** La garde de la sévérité tirée deux fois (`combat/arme.gardeDuCritique`) ; absente, un seul jet.
   *  LDB 41 l.170 ; AA 13 l.57 ; CRB 086 l.304 */
  critTwice?: GardeDeSeverite;
  /** Ce que la règle qui impose la Blessure, ou l'arme qui l'inflige, ajoute au jet du Tableau des Critiques.
   *  AA 12 l.57 ; ADE II 04 l.147 */
  severite?: number;
  /** La Blessure que la règle nomme, sans jet. AA 10 l.397 */
  entree?: string;
  /** La Blessure ne brise aucun os. PDTC 27 l.113 */
  sansFracture?: true;
  /** Le coup qui porte le Critique, pour le marin d'un Critique de coque à l'Équipage (MDG 13 l.584). */
  coup?: CoupDeTouche;
  /** Le sort lancé qui frappe, cause de la mort que la Blessure donne. VDM 10 l.518 */
  source?: EffectSource;
  /** Les Blessures du coup, que lit l'après d'un Critique. #316 */
  woundsDealt?: number;
  /** L'emplacement de coque que frappe la perte hors d'un coup d'où naît le Critique. DPG 30 l.151 */
  emplacement?: DerivationDeTouche['emplacement'];
  /** Les Types des Dégâts de la perte hors d'un coup d'où naît la Blessure. LDB 85 l.298 ; CRB 115 l.202 */
  typesDesDegats?: readonly string[];
}

/** La décision prise sur UNE Blessure critique d'un coup, au rang de son append (#1426 ; LDB 63 l.30) :
 *  `crit` = la Blessure tirée à sa fenêtre ; `deviation` = la voie tranchée ; `auto` = tranchée par
 *  l'automate (`tenuParUnHumain` faux), sa révélation reste due ; `etape` = l'étape de la fenêtre qui l'a tranchée,
 *  qui reçoit les faits de la Blessure quand la reprise les applique (#4574). */
export interface DecisionDeCritique {
  crit?: CriticalResolved;
  deviation?: 'devier' | 'subir';
  auto?: true;
  etape?: string;
}

/** LE COUP qu'une fenêtre de Blessure critique suspend, et que sa reprise RÉ-ENTRE avec les décisions
 *  tranchées (#1426 ; #1595 c.6220635824) — union discriminée par `mode` :
 *  - `melee` : un coup d'arme, `res`/`weapon` figés → la reprise rejoue `applyAttackResult` (son
 *    « tail » décision-indépendant — riposte/triggers/ammo… — tourne ainsi une seule fois) ;
 *  - `projectile` : une touche de Projectile magique → la reprise rejoue son application ;
 *  - `sansJet` : une touche sans jet propre (`ToucheSansJet`) → la reprise ré-entre son seul pipeline
 *    (MDG 13 l.584 ; LDB 63 l.30). */
export type CoupSuspendu =
  | CoupDeTouche
  | {
      mode: 'sansJet';
      sansJet: ToucheSansJet;
      weapon?: never;
      res?: never;
      suite?: never;
      touche?: never;
    };

/** Le coup suspendu qu'une reprise ré-entre : un coup d'arme y porte ce qui l'a admis (`SuiteDeCoup.passe`). */
export type CoupAReprendre = Exclude<CoupSuspendu, { mode: 'melee' }> | (Extract<CoupSuspendu, { mode: 'melee' }> & { suite: SuiteDeCoup });

/** Le coup d'une touche, arme ou Projectile magique. */
export type CoupDeTouche =
  | {
      mode: 'melee';
      weapon: Weapon;
      res: AttackResult;
      /** Ce que l'appelant fera APRÈS le coup (#1508) : la DÉVIATION est une fenêtre DE PLUS sur le même
       *  coup, et cette donnée porte jusqu'à la reprise d'après-déviation la chaîne de balayage en cours
       *  et l'Action d'une frappe gratuite. */
      suite?: SuiteDeCoup;
      touche?: never;
      sansJet?: never;
    }
  | {
      mode: 'projectile';
      /** La touche, ses Dégâts APRÈS le registre « après la touche » (sauvegardes, Martyr) : la reprise
       *  ne le rejoue pas. Ce que l'appelant fera APRÈS elle (son `rebond`) y voyage. */
      touche: ToucheDeProjectile;
      weapon?: never;
      res?: never;
      suite?: never;
      sansJet?: never;
    };

/** La touche que sa cible encaisse sans qu'un jet lui soit propre, calculée contre ELLE : le marin d'un Critique de coque
 *  à l'Équipage, la cible secondaire d'une aire, celle d'un Oups, d'un `weaponHit`, d'une Empoignade ; `attackerId` nul
 *  sans auteur. `source` : l'entité que le journal nomme. `onHit` : le jet et l'issue que lisent les effets de touche de
 *  son arme, dus à son application. Donnée SÉRIALISABLE, que sa reprise ré-entre. `critiqueSansTouche` : le seul Critique qu'elle
 *  inflige, celui d'un échange perdu ; `avantLeCoup` : l'instantané de sa cible avant l'échange, par sa clé dans
 *  `critiquesSuspendus` ; sans elle, il se prend à l'application. MDG 13 l.584 ; LDB 85 l.360-361 ; LDB 62 l.254 ;
 *  AA 08 l.93 ; LDB 14 l.3, l.30, l.34, l.163 ; LDB 17 l.32 ; MDG 12 l.351-354 */
export type ToucheSansJet = CoupDeTouche & {
  attackerId: string | null;
  targetId: string;
  source?: SourceDuFait;
  onHit?: { jet: JetPourToucher; issue?: IssueDeTest };
  critiqueSansTouche?: CritiqueSansTouche;
  avantLeCoup?: string;
};

/** Le coup que sa nouvelle Localisation à tirer suspend, avec les deux camps que sa reprise ré-entre.
 *  LDB 18 l.53 ; AA 07 l.32 */
export type CoupALocaliser = CoupAReprendre & { attackerId: string; targetId: string };

/** La Blessure critique sans touche que sa Localisation à tirer suspend. LDB 14 l.3 ; LDB 18 l.53 ; LDB 46 l.30 */
export interface CritiqueSansTouche {
  attackerId?: string;
  weapon?: string;
  weaponObj?: Weapon;
  /** Le sort lancé qui frappe. VDM 10 l.518 */
  source?: EffectSource;
  /** Le jet qui cause le Critique. LDB 63 l.78 */
  roll: number;
  cause: CauseCoupCritique;
}

/** Déviation Critique en attente (LDB 63 l.30) : une victime a subi une Blessure Critique — Coup
 *  Critique OU dépassement — à une localisation où elle porte de la PA ; elle choisit Dévier (sacrifie
 *  1 PA, ignore le Critique, subit les Blessures recalculées PA−1) ou Subir. Union discriminée par `mode` :
 *  le `CoupAReprendre` (`melee`, `projectile`), que la reprise ré-entre ; `self` : auto-contenu (Test
 *  opposé, Critique imposé, perte hors d'un coup), le résolveur applique directement déflexion vs Critique tiré, sans rejouer aucun coup.
 *  Le Critique PRÉ-TIRÉ (`crit`, graine figée) est affiché sur la modale ET appliqué tel quel sur Subir. */
export type PendingDeviation =
  | (CoupAReprendre & {
      attackerId: string;
      targetId: string; // victime du Critique (cible réelle, y compris un tir dévié)
      crit: CriticalResolved;
      /** Les Blessures critiques du coup déjà tranchées, avant celle-ci (#1595 c.6220635824). */
      decides: readonly DecisionDeCritique[];
      reveal: RevealEntry;
      resumeAfter: boolean;
    })
  | {
      mode: 'self';
      attackerId: string;
      targetId: string;
      location: HitLocation; // LDB 18 l.53, l.55
      crit: CriticalResolved;
      origine: OrigineCritique;
      overkill: number; // dépassement (LDB 18 l.17)
      reveal: RevealEntry;
      resumeAfter: boolean;
      ctx: DeviationCtx;
      illusion?: IllusionDeCritique;
    };

/** Le dé de SÉVÉRITÉ d'une Blessure critique, à tomber à son étape (#942 L4) : la charge, sérialisable (coop), que le pli
 *  de l'étape change en `PendingDeviation` sur le dé tombé. Même union : un `CoupAReprendre` que la reprise ré-entre, ou
 *  `self`, auto-contenu. */
export type PendingCritSeverity = {
  attackerId: string;
  targetId: string;
  location: HitLocation; // LDB 18 l.53, l.55
  overkill: number; // dépassement (LDB 18 l.17) — porté en `mod` par la déclaration
  origine: OrigineCritique;
  /** La garde de la sévérité double l'étape (`critTwice`, LDB 41 l.170) ; `severite` s'ajoute au jet (ADE II 04 l.147). */
  ctx: DeviationCtx;
} & (
  | (CoupAReprendre & {
      /** Les Blessures critiques du coup déjà tranchées, avant celle-ci (#1595 c.6220635824). */
      decides: readonly DecisionDeCritique[];
    })
  | { mode: 'self'; illusion?: IllusionDeCritique }
);
/**
 * LE REBOND d'un Projectile « Attaques en chaîne » (op `chain`, `LDB 47 l.340`) en DONNÉE (#1508) : ce
 * que l'appelant fera APRÈS la touche, porté PAR la touche. Une fenêtre ouverte sur la cible (sauvegarde
 * `LDB 85 l.98`, Déviation Critique `LDB 63 l.30`) l'emporte dans sa charge, et c'est la reprise qui le
 * JOUE — sur les PB que cette fenêtre vient de fixer, jamais sur ceux d'avant elle.
 *
 * `res` est le jet ORIGINAL du lancement : chaque maillon RÉ-ÉVALUE ses Dégâts depuis lui
 * (`evaluateMissile`), jamais depuis le résultat déjà atténué de la cible précédente (Résistance à la
 * Magie, re-localisation d'un Critique). `prev` n'est pas un champ : c'est le `targetId` de la touche
 * qui porte ce rebond. `hopTiles`/`initialRange` sont en CASES (résolues à l'ouverture). Tout est
 * JSON-sérialisable : le rebond voyage sur l'étape.
 */
export interface RebondDeChaine {
  /** Cibles déjà touchées par ce lancement — « il rebondit sur une AUTRE cible ». */
  hitIds: string[];
  /** Rebonds DÉJÀ joués (0 pour la touche initiale). */
  bounce: number;
  maxBounces: number;
  hopTiles: number;
  initialRange: number | null;
  /** La ligne droite du lanceur à la première cible, que suit un Projectile qui traverse (`chain.enLigne`). LDB 48 l.43 */
  ligne?: PartDeZone[];
  /** Ce que la cible touchée doit vérifier pour que le Projectile la quitte. LDB 47 l.340 ; CRB 070 l.467 */
  si: Condition;
  /** Ce que chaque saut ajoute aux Dégâts du précédent. CRB 070 l.467 */
  degatsParSaut?: number;
  res: CastResult & Partial<MissileResult>;
}

/** Les dés d'un Sort tombés une fois pour toutes ses cibles, par clé : `duree`, puis `cleDeDe` d'une valeur liée de ses effets.
 *  VDM 05 l.302 ; HEPG 42 l.163 */
type DesDuSort = Readonly<Record<string, number>>;

/** Un Sort tel qu'un lancer le joue : son entrée, ce qu'elle imprime quand une option la change, la lecture du parchemin
 *  qui le porte, l'écrit (`inscription`, son uid) où il s'inscrit au lieu d'être lancé, et ses dés tombés. LDB 47 l.17 ; VDM 12 l.79 */
export type SortJoue = SpellData & Pick<SpellLike, 'lecture'> & AuxValeursInitiales & { inscription?: string; desDuSort?: DesDuSort };

/** L'objet porté d'un lancer : où le Sort est lu, grimoire d'un Sort non mémorisé (LDB 47 l.21) ou parchemin
 *  (ADE II 04 l.420), ou l'écrit à achever où il s'inscrit (`inscription`), de mémoire ou au grimoire (VDM 12 l.75-79). */
export type SupportDuSort = { uid: string; grimoire: boolean; inscription?: true } | LectureDeSort;

/**
 * LA TOUCHE d'un Projectile magique, en DONNÉE (#1508) — tout ce que l'application d'une touche de sort
 * lit APRÈS la sauvegarde. Calquée sur `PendingCritSeverity` ci-dessus : le sort y voyage entier (comme
 * l'arme y voyage), parce qu'un lancement peut porter un sort qui n'est dans aucun dataset (Souffle de
 * créature, sort monté par un test). `zoneTalentMod` est le modificateur de DR du TALENT Résistance à la
 * Magie de la ZONE du lancement (`LDB 10 l.1026`), figé à l'ouverture : sans lui, la reprise devrait
 * rebâtir cette zone, qui n'est pas une donnée de la cible. Le DR subi (`spellSLFor`) s'en dérive.
 */
export interface ToucheDeProjectile {
  casterId: string;
  /** D'où part la touche à l'écran : le lanceur, ou la cible précédente d'un rebond (LDB 47 l.340). */
  de: string;
  targetId: string;
  spell: SortJoue;
  mres: CastResult & Partial<MissileResult>;
  /** Les DR du Test au-delà du NI. TOS 28 l.5 ; CCF 14 l.29 */
  margeSurLeNi: number;
  /** Modificateur de DR du TALENT de la zone du lancement. Une cible touchée HORS de cette zone
   *  (rebond d'« Attaques en chaîne ») est SA propre zone : elle porte alors son propre Talent. */
  zoneTalentMod: number;
  /** Le lanceur n'a pas touché la cible (`ContactDuSort`). LDB 46 l.105 */
  contactManque?: true;
  /** Le REBOND qui suit CETTE touche (#1508) — absent si le Sort n'enchaîne pas. */
  rebond?: RebondDeChaine;
  /** Blessure Critique choisie par le lanceur (LDB 46 l.30) — `crit && choice === 'critique'`, tranché à l'ouverture. */
  critWound: boolean;
  /** Nouvelle Localisation de la touche sur `targetId`, jumelle d'`AttackResult.critLocation` ; absente = Localisation de touche.
   *  LDB 18 l.53, l.55 ; AA 07 l.25, l.32 ; #1595 c.6226467544. */
  critLocation?: NouvelleLocalisation;
  overcastDamageSteps: number;
  overcastDurationSteps: number;
  /** DR alloués à l'option du Sort (`OpsCtx.drDOption`). LDB 47 l.17 */
  drDOption: number;
  chosenTableRolls?: number;
  formeChoisie?: string;
  /** L'objet de la cible que vise le sort (`ObjetVise.uid`), ou tous. CRB 071 l.444 */
  objetVise?: string | readonly string[];
  /** Les Blessures critiques de la touche déjà tranchées à leur fenêtre, dans l'ordre (#1426 ; LDB 63 l.30) —
   *  posées par la seule reprise de la fenêtre. */
  critiques?: readonly DecisionDeCritique[];
  /** La sauvegarde « 1d10 ≥ Indice » de la touche déjà tombée à sa fenêtre, jumelle d'`AttackResult.sauvegarde` : la reprise
   *  ne rejette pas le dé. LDB 85 l.98 */
  sauvegarde?: AttackResult['sauvegarde'];
  /** Le Destin de la cible déjà décidé à sa fenêtre, jumeau d'`AttackResult.destin`. CRB 025 l.25 ; CRB 070 l.31 */
  destin?: AttackResult['destin'];
  /** Les Blessures que l'objet porté a retranchées de la touche, jumelles d'`AttackResult.absorption`. ADE II 04 l.481 */
  absorption?: AttackResult['absorption'];
  /** Le Bonus d'Endurance compté une seconde fois et les Blessures rendues par la touche déjà passée par les modificateurs,
   *  jumeaux d'`AttackResult.amorti` et d'`AttackResult.report`. LSS 42 l.65 ; DSLF 024 l.11 */
  amorti?: AttackResult['amorti'];
  report?: AttackResult['report'];
  /** Les effets du cœur du vortex qui touche la cible, joués après ceux du Sort, une fois la touche non ignorée. VDM 09 l.303 ;
   *  CRB 025 l.25 */
  coeur?: Flow;
  /** IDENTITÉ du Sort source pour la dissipation (LDB 46 l.158-160), composée à l'ouverture du
   *  lancement (`applyCast`) : donnée pure, elle voyage telle quelle plutôt que d'être recomposée à la
   *  reprise — une 2ᵉ composition serait une 2ᵉ vérité. */
  sourceSpell?: OpsCtx['sourceSpell'];
}

/**
 * L'ENCHAÎNEMENT qui suit un coup appliqué (#1508) — une DÉCLARATION du site d'origine, jamais un
 * défaut muet : chaque site dit LEQUEL des balayages il a tranché, y compris « aucun ». Qui pose quoi :
 *  - `balayage` : la Frappe Mortelle d'un coup (LDB 14 l.9 ; LDB 85 l.362), posée par `jetValider('attaque')` (ni
 *    Maniement de deux armes, ni Maladresse de l'attaquant), par le coup dans le dos (`jetValider('fuite')`), et par la gratuite de talent (`applyTalentFreeAttack`) ;
 *    la machine l'enchaîne quand elle conduit l'attaquant (`aiDriven`), sinon une fenêtre l'offre. `wasChain` = ce coup était-il déjà un maillon d'un balayage en cours.
 *    Jugée sur la touche RÉELLE : l'enchaînement EXIGE une cible TUÉE, donc il se décide APRÈS le dé
 *    de sauvegarde, qui décide de la mort ;
 *  - `chaine` : maillon de balayage encore à jouer (`ChaineDeBalayage`), posé par `runCleaveChain` — y
 *    compris quand une fenêtre de défense s'interpose, qui le porte dans SA suite ;
 *  - `auto` : le défaut d'un coup qui ne déclare rien, balayage de la seule MACHINE (`autoCleave`, LDB 85 l.362) ;
 *  - `tirRapide` : la BOUCLE des Tirs rapides de l'IA (LDB 11 l.97-103), posée par `runPreemptShots` —
 *    les tireurs suivants passent après ce tir, fenêtre de défense comprise (#997). `faits` = les
 *    tireurs déjà passés ce Round ;
 *  - `aucun` : le site d'origine a tranché qu'AUCUN balayage ne suit ce coup — Maladresse de
 *    l'attaquant, frappe du Maniement de deux armes ;
 *  - `bordee` : les coups RESTANTS d'une bordée (MDG 14 l.128), posés par `jouerLesTirsDeBordee` ;
 *  - `apresCoup` : la frappe passive d'un défenseur (`jouerLaFrappePassive`) rend la main à l'après-coup
 *    du coup qui l'a provoquée, au temps porté par `queue`. LDB 10 l.1037 ; LDB 85 l.71 ;
 *  - `defenseVisee` : la défense de la cible visée d'un tir porté sur un autre, `queue` son échange et l'enchaînement
 *    déclaré, posé par la seule `suiteSurLaVictime`. LDB 14 l.116 ;
 *  - `subie` : les attaques RESTANTES de la série d'attaques subies hors bataille (`EtatDeJeu.serieSubie`),
 *    posé sur chacun de ses coups par `ouvrirLaSerieSubie` puis `poursuivreLaSerie`. MDG 15 l.145, l.149.
 */
export type EnchainementDuCoup =
  | { mode: 'balayage'; wasChain: boolean }
  | ({ mode: 'chaine' } & ChaineDeBalayage)
  | ({ mode: 'bordee' } & TirsDeBordee)
  | ({ mode: 'tourbillon' } & ToucheDeTourbillon)
  | { mode: 'auto' }
  | { mode: 'tirRapide'; faits: string[] }
  | { mode: 'aucun' }
  | { mode: 'apresCoup'; queue: QueueDuCoup }
  | { mode: 'defenseVisee'; queue: QueueDuCoup }
  | { mode: 'subie' };

/** Un tir qui frappe au hasard : l'attaque à son jet final, et les ids des éligibles dans l'ordre des faces.
 *  LDB 14 l.106, l.116 ; CRB 036 l.203 */
export interface TirAuHasardDu { pa: AttaqueJetee; parmi: string[] }

/** Le Critique dû à la Structure `structureId` : son auteur, et le coup dont l'après se joue à son application.
 *  AA 10 l.112-127 */
export interface CritiqueDeStructureDu {
  structureId: string;
  auteurId?: string;
  coup?: { ctx: DeviationCtx; lieu: HitLocation; origine: OrigineCritique };
}

/** Tirs d'une bordée dont le coup reste à faire naître, dans l'ordre des pièces (MDG 14 l.128) : l'issue de chacun, et son
 *  dé `de` une fois tombé ; un tir manqué n'en a pas. `actedAvant` : l'`acted` du
 *  navire avant la bordée, rendu après chaque coup — la bordée est une tâche d'équipage (MDG 14 l.37). */
export interface TirsDeBordee {
  passe: LaissezPasser;
  targetId: string;
  actedAvant: boolean;
  tirs: { tireurId: string; weapon: Weapon; issue: Pick<TestResult, 'sl' | 'success'>; de?: number; depense?: DepenseDuTir }[];
}

/** Ce qu'un tir a dépensé : la munition tirée, et les cibles que l'Atout payant du coup touche. ADE I 08 l.80 */
export interface DepenseDuTir { firedAmmo?: ItemInstance; ciblesPayees?: number }

/** La touche d'un tourbillon et les Engagés qui l'encaissent encore, à la Localisation du premier (`jouerLeTourbillon`).
 *  DPG 21 l.203 */
export interface ToucheDeTourbillon { cibles: string[]; touche: Pick<AttackResult, 'netSL' | 'location' | 'dmgProxy'> & { attackerDetail: RollBreakdown } }

/** État d'une chaîne de BALAYAGE en cours (Frappe Mortelle/Taille, LDB 14 l.9 / 85 l.299) : cibles
 *  déjà frappées, enchaînements consommés, borne BCC, mode (Taille vs Frappe Mortelle). */
export interface ChaineDeBalayage { hitIds: string[]; n: number; bcc: number; fm: boolean }

/**
 * CE QUE L'APPELANT FERA APRÈS LE COUP (#1508) — une DONNÉE, pas un geste d'après-coup. Elle entre PAR
 * LE HAUT (paramètre d'`applyAttackResult`) et voyage dans TOUTE charge de suspension (sauvegarde
 * `SauvegardeSuite`, Déviation `PendingDeviation`/`PendingCritSeverity`), si bien qu'une fenêtre de plus
 * ne la perd pas : la dernière reprise la joue UNE fois. La fenêtre qui s'ouvre n'a jamais à deviner
 * laquelle vient de s'ouvrir — elle reçoit la suite dans sa propre charge.
 *
 * Les champs sont ceux que la reprise lit déjà : deux DRAPEAUX DU COUP (l'Avantage différé du
 * Maniement de deux armes LDB 10 l.767-773, l'Empoignade LDB 14 l.159 — un coup repris sans eux ne
 * serait plus le même coup), la RESTITUTION de l'Action d'une gratuite, les EFFETS de sa manœuvre,
 * les gratuites « à la touche » du héros, la 2ᵉ frappe du Maniement de deux armes, et l'ENCHAÎNEMENT
 * (ci-dessous). Tous JSON-sérialisables : la suite voyage sur l'étape.
 */
export interface SuiteDeCoup {
  /** Ce qui a admis ce coup. LDB 40 l.25-31 */
  passe: LaissezPasser;
  deferAttackerAdvantage?: boolean;
  grapple?: boolean;
  /** L'Action d'AVANT une gratuite (LDB 85 l.43, LDB 21 l.33), rendue au bout du coup ENTIER : chaque
   *  maillon de son enchaînement la porte, et seule la fin de la chaîne la joue — une fenêtre qui
   *  suspend un maillon l'emporte avec lui. */
  restitution?: { prevActed: boolean };
  /** L'attaquant lâche la cible une fois le coup appliqué : la Langue préhensile relâche après l'Attaque gratuite du Trait
   *  Arme. LDB 85 l.213 ; CRB 115 l.328 */
  lacherLaCible?: true;
  /** L'id de la gratuite (`attaqueNaturelle`) dont les effets attendent la touche — propre
   *  au coup principal, jamais portée par un maillon. */
  manoeuvre?: { id: string };
  /** Les gratuites `onHit` du coup PRINCIPAL (Assaut féroce, LDB 10 l.72), jouées sur la touche RÉELLE. */
  gratuitesALaTouche?: boolean;
  /** L'enchaînement d'après CE coup — DÉCLARÉ par le site d'origine, jamais déduit à la reprise. */
  enchainement?: EnchainementDuCoup;
  /** 2ᵉ frappe du Maniement de deux armes, DÉCLARÉE par le site d'origine de la frappe de la main
   *  principale : la fenêtre `pendingDualStrike` d'un siège humain ou la machine (`aiDriven`) la joue.
   *  Son jet se tire du coup appliqué (`lancerDeLaSecondeMain`) ; `jet` : le dé qui lui manquait est tombé.
   *  LDB 10 l.767-773 */
  dualMain?: { offWeaponUid: string; jet?: number };
  /** Ce coup est la 2ᵉ frappe du Maniement de deux armes, qui n'existe que si la 1ʳᵉ a touché : sa touche
   *  donne l'Avantage des deux frappes (`applyAttackResult`). LDB 10 l.773 */
  secondeFrappe?: true;
  /** Le coup d'un engin sur qui il traverse : ni Avantage gagné par lui, ni Engagement. EW 18 l.39 */
  eperonnage?: true;
  /** Réaction de Porte-Bouclier DÉCLARÉE par le défenseur qui a paré (variante `AA 13 l.84`) : jouée
   *  au temps `reaction` de l'après-coup, APRÈS l'application — suspendue ou non. */
  reaction?: ReactionDeBouclier;
  /** Riposte du défenseur (LDB 10 l.1037) : `false` = refusée à sa fenêtre ; absente = déclarée. */
  riposte?: boolean;
  /** Ce que le tir a déjà dépensé avant que son coup ne s'applique : les pièces d'une bordée. MDG 14 l.128 */
  depense?: DepenseDuTir;
  /** Le nombre de projectiles d'une volée qui restent à résoudre après ce coup, et les cibles auxquelles le tireur a renoncé
   *  pour elle ; un projectile de la volée porte ce nombre à 0. ADE II 04 l.287 ; LDB 40 l.29-31 */
  volee?: { restantes: number; epargnees?: string[] };
  /** Le coup est un tir immobile, le Mouvement du Tour payé : chaque projectile de sa volée l'est. LDB 14 l.70 ; ADE II 04 l.287 */
  tirImmobile?: true;
}

/**
 * CE QUI SUIT LA FERMETURE D'UNE FENÊTRE DE DÉFENSE (#1858) — union par SITE DE REPRISE, patron
 * `SuiteDeCoup`/#1508 : posée par celui qui OUVRE la fenêtre, dans le littéral même du pending, lue par
 * le SEUL `jetValider('defense')`. Deux reprises, donc deux variantes :
 *  - `pilotee` : l'attaque FIGÉE d'un siège humain (MJ ou héros) est résolue avec le résultat OPPOSÉ par le
 *    chemin d'application de l'attaque (`combatSlice.resoudreLeCoup` : balayage, gratuites onHit, Maladresse, tir
 *    immobile…), qui reste UNIQUE ; le forçage de l'attaquant (LDB 17 l.68) voyage sur cette attaque ;
 *  - `machine` : le coup est appliqué ICI, et sa `SuiteDeCoup` est celle que le producteur aurait passée
 *    à `applyAttackResult` sur son chemin instantané — coup nu, maillon de balayage, ou gratuite.
 * JSON-sérialisable : elle voyage dans le snapshot coop avec le reste du pending.
 */
export type SuiteDeDefense =
  | { mode: 'pilotee'; pa: AttaqueJetee }
  | { mode: 'machine'; coup: SuiteDeCoup };

/** LA SUITE d'un coup dont la sauvegarde reste à jouer — union par SITE DE REPRISE, patron
 *  `PendingDeviation.mode` (`'melee'` ré-entre dans l'applier d'attaque, l'autre est auto-contenu).
 *  JSON-sérialisable : elle voyage sur l'étape. */
export type SauvegardeSuite =
  | {
    mode: 'melee';
    attackerId: string;
    targetId: string;
    weapon: Weapon;
    res: AttackResult;
    /** Ce que l'appelant fera APRÈS le coup — entrée par le haut, jamais parquée après coup. */
    suite: SuiteDeCoup;
  }
  | { mode: 'projectile'; touche: ToucheDeProjectile }
  | { mode: 'sort'; sort: SortSurLaCible }
  | { mode: 'manoeuvre'; touche: ToucheDeManoeuvre }
  | Extract<CoupSuspendu, { mode: 'sansJet' }>;

/**
 * UN SORT NON PROJECTILE SUR UNE CIBLE, en DONNÉE, jumeau de `ToucheDeProjectile` : ce que son application par cible lit
 * après les filtres de la cible (opposition, Prière interdite, immunité de Domaine, NI). Le Destin de la cible déjà décidé
 * à sa fenêtre y voyage. CRB 025 l.25 ; CRB 071 l.153 ; #6166
 */
export interface SortSurLaCible {
  casterId: string;
  targetId: string;
  spell: SortJoue;
  /** Le jet du lancer, au DR que subit la cible : son d100, lu par le Coup Critique d'une Incantation critique, et le DR
   *  auquel s'oppose le Test que le Flow du Sort lui demande. LDB 46 l.30 ; ADE3 34 l.65 ; CRB 067 l.482 */
  jet: TestResult;
  /** DR du Sort tel que le subit la cible (`drDuSortContre`). */
  sl: number;
  /** Les DR du Test au-delà du NI. TOS 28 l.5 ; CCF 14 l.29 */
  margeSurLeNi: number;
  /** Issue de l'opposition perdue par la cible (`opposedOutcome`). */
  issue?: IssueDeTest;
  duree: Pick<OpsCtx, 'defaultDurationRounds' | 'defaultUntilTime'>;
  overcastDurationSteps: number;
  /** Versés au Projectile que le Flow du Sort émet (`OpsCtx.overcastDamageSteps`). VDM 02 l.198 */
  overcastDamageSteps: number;
  /** DR alloués à l'option du Sort (`OpsCtx.drDOption`). LDB 47 l.17 */
  drDOption: number;
  chosenTableRolls?: number;
  formeChoisie?: string;
  /** L'objet de la cible que vise le sort (`ObjetVise.uid`), ou tous. CRB 071 l.444 */
  objetVise?: string | readonly string[];
  sourceSpell?: OpsCtx['sourceSpell'];
  /** L'aire du Sort (`aireDuSort`). HEPG 46 l.243 */
  aire?: OpsCtx['aire'];
  /** Blessure Critique choisie par le lanceur. LDB 46 l.30 */
  critWound: boolean;
  /** Le lancer est une Incantation Critique (`incantationCritique`). LDB 46 l.26-32 */
  critique?: boolean;
  /** Le dé qui fait échouer le Sort sur la cible, déjà tombé, jumeau d'`AttackResult.sauvegarde`. ADE II 04 l.479 */
  sauvegarde?: AttackResult['sauvegarde'];
  /** Le Destin de la cible déjà décidé à sa fenêtre, jumeau d'`AttackResult.destin`. CRB 025 l.25 */
  destin?: AttackResult['destin'];
  /** Les effets du cœur du vortex qui touche la cible, jumeaux de `ToucheDeProjectile.coeur`. VDM 09 l.303 ; CRB 025 l.25 */
  coeur?: Flow;
}

/** UN LANCER DE SORT ABOUTI, en DONNÉE : ce qu'il fixe pour chaque cible qu'il touche, Projectile (`ToucheDeProjectile`) ou non
 *  (`SortSurLaCible`), au lancement et à chaque déplacement du vortex qu'il pose. LDB 47 l.28 ; VDM 02 l.79-82 */
export interface LancerDuSort extends Pick<SortSurLaCible, 'casterId' | 'spell' | 'margeSurLeNi' | 'duree' | 'overcastDurationSteps' | 'drDOption' | 'chosenTableRolls' | 'formeChoisie' | 'sourceSpell' | 'critWound' | 'critique' | 'coeur' | 'aire'>,
  Pick<ToucheDeProjectile, 'overcastDamageSteps'> {
  res: CastResult & Partial<MissileResult>;
}

/** L'étape d'un vortex : la zone qui se déplace, et le cap déjà choisi ou tiré. VDM 02 l.78-97 */
export interface EtapeDeVortex { zoneId: string; cap?: Dir8 }

/** LA TOUCHE d'une manœuvre sur UNE cible qui a perdu l'opposition (ou n'en avait pas), en DONNÉE : son Indice déjà lu
 *  contre la cible, l'issue de chaque camp, le Sort qu'elle délivre, et la sauvegarde, le Destin et l'absorption de la cible déjà décidés à
 *  leur fenêtre. LDB 85 l.98 ; LDB 47 l.509 ; CRB 025 l.25 ; #6166 */
export interface ToucheDeManoeuvre {
  attackerId: string;
  targetId: string;
  def: ManoeuvreComposee;
  indice: number;
  /** L'issue du jet de l'attaquant et celle du jet de la cible, chacune lue par les effets de son camp ; absentes sans
   *  opposition. */
  issues?: { attaquant: IssueDeTest; cible: IssueDeTest };
  /** Le Sort que la manœuvre délivre, au DR que la cible subit (`drDuSortContre`). LDB 47 l.509 */
  sort?: IncantationDuProjectile['sort'] & Required<Pick<OpsCtx, 'drDIncantation'>>;
  /** La sauvegarde de la cible déjà tombée, jumelle d'`AttackResult.sauvegarde`. LDB 85 l.98 */
  sauvegarde?: AttackResult['sauvegarde'];
  destin?: AttackResult['destin'];
  /** Les Blessures que l'objet porté de la cible retranche, jumelles d'`AttackResult.absorption`. ADE II 04 l.481 */
  absorption?: AttackResult['absorption'];
}

/** CHARGE d'une étape de SAUVEGARDE « 1d10 ≥ Indice » (#1508) : les seuils RESTANT à jouer (grappe
 *  dépendante — le N+1 ne s'ouvre que si le N a raté, `hitModifiers.seuilsDeSauvegarde`), le premier
 *  étant celui de CETTE étape, et la suite du coup, suspendue avant toute mutation de la cible. */
export interface PendingWardSave {
  seuils: SeuilDeSauvegarde[];
  suite: SauvegardeSuite;
}

/** CHARGE d'une étape d'ABSORPTION : l'objet `objet` (uid) du porteur retranche le dé des Blessures du coup, et la suite du
 *  coup, suspendue avant toute mutation de la cible. ADE II 04 l.481 */
export interface PendingAbsorption {
  objet: string;
  suite: SauvegardeSuite;
}

/** CHARGE d'une étape de Test qui AMORTIT un coup d'arme : ce que la réussite en retranche, et la suite du coup, suspendue
 *  avant toute mutation de la cible. VDM 11 l.288 */
export interface PendingAmorti {
  op: AmortiParTest;
  suite: Extract<SauvegardeSuite, { mode: 'melee' }>;
}

/** CHARGE de l'étape dont le dé tire le corps où part le coup renvoyé : le coup suspendu, son `amorti` à 0 Dégât, et les ids des
 *  corps, dans l'ordre des faces. VDM 11 l.288 */
export interface RenvoiDuCoup extends Pick<PendingAmorti, 'suite'> {
  amorti: AttackResult;
  corps: string[];
}

/** Un coup d'arme porté, tel que ses effets le relisent. */
export interface CoupPorte {
  attackerId: string;
  targetId: string;
  weapon: Weapon;
  res: AttackResult;
}

/** Ce qu'un coup fait à d'autres que sa victime, et que le Destin de celle-ci peut éviter (`combat/effetsDuCoup.ts`), joué par
 *  `combat/enchainement.jouerLEffetDuCoup`. JSON-sérialisable : il attend sur la fenêtre de Destin. LDB 17 l.32 */
export type EffetDuCoup =
  /** L'Avantage que le coup a déplacé, `touche` s'il a porté ; `gagnant`, celui dont il est le premier gain du Round. Il se
   *  défait avec un coup évité. LDB 13 l.123 ; LDB 14 l.219 */
  | { genre: 'avantage'; faits: readonly FaitDAvantage[]; touche: boolean; gagnant?: string }
  | { genre: 'critique'; subie: boolean; origine: OrigineCritique; cibleId: string; auteurId?: string; lieu: HitLocation; arme?: Weapon; woundsDealt?: number }
  | { genre: 'perte'; cibleId: string; perdues: number; types: readonly string[] }
  | { genre: 'touche'; coup: CoupPorte }
  | { genre: 'toucheSansJet'; attackerId: string; targetId: string; weapon: Weapon; location?: HitLocation; jet: JetPourToucher; issue?: IssueDeTest; blessures: number }
  | { genre: 'projectile'; touche: ToucheDeProjectile; lieu: HitLocation; infligees: number; types: readonly string[] }
  | { genre: 'sort'; sort: SortSurLaCible; blessures: number }
  | { genre: 'rebond'; touche: ToucheDeProjectile; blessures: number }
  | { genre: 'apresCoup'; queue: QueueDuCoup };

/** L'APRÈS-COUP d'un coup appliqué (#1508 T3b-4) — UNE liste ordonnée de temps, jouée par
 *  `combat/enchainement.jouerLApresCoup` depuis le temps porté par la queue (`QueueDuCoup.depuis`). L'ordre est
 *  un choix `maison` (le livre est muet sur l'ordre) : `LDB 14 l.9`, `l.19` ; CRB 036 l.214. */
export const APRES_COUP = ['oupsAttaquant', 'oupsDefenseur', 'reaction', 'volee', 'suite', 'secondeArme'] as const;
export type TempsDApresCoup = typeof APRES_COUP[number];

/** LA QUEUE d'un coup appliqué (#1508 T3b-4) : ce qu'il faut pour rejouer son après-coup, et le TEMPS
 *  où le reprendre (`depuis`) — une fenêtre ouverte par un temps emporte la queue au temps SUIVANT.
 *  JSON-sérialisable : elle voyage sur l'étape (Maladresse du défenseur, dé de casse d'arme). */
export interface QueueDuCoup {
  attackerId: string;
  targetId: string;
  weapon: Weapon;
  res: AttackResult;
  suite: SuiteDeCoup;
  depuis: TempsDApresCoup;
  /** La cible avait le Momentum avant la touche : l'événement `onToucheMalgreLaDefense` de l'après-coup le dit
   *  (`elanEnJeu`), après les États et Critiques du coup. CRB 021 l.522 */
  elanAvantLaTouche?: true;
  /** Ceux de l'échange qui l'ont évité par le Destin : leur Maladresse ne se joue pas. LDB 17 l.32 */
  evitePar?: readonly string[];
  /** Le choix d'annuler la Maladresse du temps `depuis` est fait (`maladresseAAnnuler`). DPG 34 l.383 */
  maladresseDecidee?: true;
}

/** CE QUE LE DÉ D'UNE CASSE D'ARME RE-JOUE (#1508 T3b-4) — union par SITE DE REPRISE, patron
 *  `SauvegardeSuite` : chaque membre nomme le point d'application qui ré-entre avec le dé tombé, et
 *  porte ce que la reprise ne saurait pas rebâtir. JSON-sérialisable : elle voyage sur l'étape. */
export type RepriseDeCasse =
  | {
    mode: 'oups';
    actorId: string;
    weapon: Weapon;
    /** Ce que joue la Maladresse, et sa table quand elle la tire (`engine/oups.oupsTire`). */
    maladresse: Maladresse;
    /** La queue du coup dont cette Maladresse est un temps d'après-coup. Absente quand la
     *  Maladresse ne vient pas d'un coup en cours (fenêtre de Maladresse du héros). */
    coup?: QueueDuCoup;
  }
  | { mode: 'piegeALame'; defenderId: string; bt: BladeTrapFreeze; net: number };

/** CHARGE d'une étape de la GRAPPE de dés d'une CASSE D'ARME (#1508 T3b-4) — Sauvegarde Solide
 *  (`LDB 60 l.30`), table de la Maladresse (LDB 14 l.21-30 ; CRB 036 l.102) et table des Incidents par Salve (`AA 10 l.270-277`) : les dés DÉJÀ TOMBÉS de la
 *  grappe, par clé (`engine/oups.desDOups`), et le point d'application qui les consommera. La
 *  demande que CETTE étape sert est celle que la grappe rend en tête avec ces dés-là — rien n'est
 *  recopié, donc rien ne peut diverger de ce que la fenêtre a montré (patron `combatEffects.operationsDe`). */
export interface PendingCasseDArme {
  des: [string, number][];
  reprise: RepriseDeCasse;
}

/** Charge SÉRIALISABLE d'une étape de garde (`rollSeam.gardeDeDeuxJets`) : la déclaration de l'étape doublée, à table
 *  ou à dé nu, sans dé posé, et les deux jets tirés au montage. MSRC 17 l.307 ; CRB 021 l.141 */
export type PendingDeuxJets =
  | { etape: import('./rollSeam').TableSpec; jets: import('./rollSeam').DeuxJets }
  | { etape: import('./rollSeam').DieStepSpec; jets: import('./rollSeam').DeuxDes };
/** La colonne du Tableau de Corruption de chaque nature de mutation qu'une source désigne. EDOC 13 l.143 */
export type ColonnesDeMutation = NonNullable<NonNullable<import('../data').CareerData['mutationALEntreeDeNiveau']>['colonnes']>;
/** Contexte SÉRIALISABLE des tirages CHAÎNÉS d'une mutation de Corruption (#942 L5, LDB 19 l.73-83) :
 *  nature (corps ou esprit) → Tableau de Corruption → sous-table éventuelle (« Tête bestiale », EDOC 12).
 *  `tableId` = la table de CETTE étape (absent sur l'étape de nature). */
export interface PendingMutationStep extends SuiteDeCorruption {
  heroId: string;
  /** La colonne de la table de chaque nature qu'elle désigne (`applyMutation`). EDOC 13 l.143 */
  colonnes?: ColonnesDeMutation;
  tableId?: string;
  /** La rangée de la mutation atteinte, quand ses Cibles se tirent avant l'attache. EDOC 12 l.217, l.234 */
  ligne?: { id: string; roll: number };
  /** Les Cibles déjà tirées pour cette mutation (`tablesDeCiblesDe`). EDOC 12 l.217, l.234 */
  cibles?: string[];
}
/** Contexte SÉRIALISABLE d'un tirage d'Incantation Imparfaite / Colère des dieux resté À POSER
 *  (#942 L6, LDB 46 / LDB 40) : la sévérité DÉCIDE la table (`miscastTableId`). Le +10 par Point de Péché est le
 *  modificateur VIVANT de la table (`TableStepDef.modVivant`, lu à l'instant du jet), sauf la Colère d'un Test dont l'issue a
 *  pu changer le Péché (`peche`), et l'expiation de l.53 décrémente la valeur
 *  VIVANTE au dénouement. */
export interface PendingMiscastStep {
  casterId: string;
  severity: import('../engine/miscast').MiscastSeverity;
  /** Le Sort incanté ou focalisé : son Domaine résout les rangées à `domainTable`, ses ops le nomment
   *  (`OpsCtx.sortDuContrecoup`). VDM 02 l.238 ; CRB 070 l.193, l.208 */
  sort?: string;
  /** Le Sort que le lanceur subit au lieu de tirer sur la table (`SpellData.imparfaite`). TOS 28 l.33 */
  sortSubi?: { id: string };
  /** Modificateur du jet, sauf des relances. CRB 070 l.63, l.184 */
  mod?: number;
  /** La table du Domaine, tirée à la place de la Mineure et de la Majeure (`contrecoup.imparfaites`). TT 11 l.23 */
  table?: string;
  /** Le DR du Test dont naît l'Imparfaite. TT 11 l.71 */
  dr?: number;
  /** Le naturel imposé : l'excès au-delà de 100 d'une mineure reporté sur la majeure. CRB 070 l.184 */
  jetImpose?: number;
  /** Le lanceur garde ce tirage, qu'une relance gratuite lui offrait de refaire (`imparfaiteARelancer`). HEPG 40 l.11 */
  tirageGarde?: true;
  /** Points de Corruption que chaque jet coûte au lanceur (`contrecoup.corruptionParTirage`). LDB 49 l.5 */
  corruptionParTirage?: number;
  /** Points de Corruption que le jet n'inflige pas au lanceur, sur ceux du jet d'abord, puis sur ceux de la rangée (`epargne`). TOS 27 l.33 */
  epargneDeCorruption?: number;
  /** Ceux qui subissent le tirage, le même pour tous ; absent : le lanceur seul. EDOC 13 l.232 */
  sujets?: string[];
  suppressReveal?: boolean;
  /** Le dé effectif à partir duquel l'étape, née d'une relance bornée, se relance sur la même table (`relance.relancerDes`). LDB 46 l.54 */
  relancerDes?: number;
  /** Les tables dont une relance de la lignée a levé le remplacement (`relance.sansRemplacement`), par id. EERC 022 l.48-60 */
  sansRemplacement?: readonly string[];
  /** Le jet le plus haut que le composant du lancement réduit, le jet gardé sur la table suivante. CRB 072 l.81 */
  composantJusqua?: number;
  /** La réduction du résultat est tranchée, ou sans prise sur ce jet : une relance, ou une majeure dégradée. CRB 021 l.342 */
  reductionTranchee?: true;
  /** CIBLES de l'incantation qui a déclenché le tirage : elles reçoivent les `targetOps` de la ligne
   *  (« vos cibles », LDB 40 l.64). Absent : tirage sans incantation ciblée. */
  targetIds?: string[];
  /** La divinité de la Prière dont l'incantation a déclenché la Colère (`diviniteDeLaPriere`), lue par ses ops
   *  (`OpsCtx.divinite`). Absente : le culte du lanceur. LDB 40 l.64 ; #6733 */
  divinite?: string;
  /** Les Points de Péché d'avant le Test de Prière qui appelle cette Colère ; absents : ceux du lanceur au tirage. LDB 40 l.46 */
  peche?: number;
  /** L'écrit à achever où le Sort `sort` s'inscrivait : l'Imparfaite ignorée l'inscrit, subie elle le détruit. VDM 12 l.79 */
  inscription?: { uid: string; sort: { id: string } };
}
/** « Je te renie ! » (LDB 17 l.67) : le héros a échoué au Test `corrompu` du seuil de Corruption —
 *  il choisit entre SUBIR la mutation et la REFUSER (1 Point de Résilience ; il ne perd alors aucun
 *  Point de Corruption). */
export interface PendingRenounce extends SuiteDeCorruption {
  heroId: string;
  /** Jet du Test `corrompu` raté (affichage). */
  testRoll: number;
  testTarget: number;
  /** Cf. `PendingCorruption.mutation`. */
  mutation?: Id<'mutation'>;
}
/** Le choix d'un défenseur qui a obtenu un Critique en parant avec une arme Piège-lame face à une arme à lame : le Coup
 *  Critique, ou piéger la lame. LDB 62 l.278-280 ; LDB 14 l.3 ; CRB 086 l.270-272 */
export interface PendingBladeTrap {
  defenderId: string; // le défenseur piégeur
  attackerId: string; // l'adversaire dont la lame est visée
  weapon: Weapon; // la lame de l'attaquant
  parryWeaponUid: string; // l'arme Piège-lame du défenseur — résolue en NOM à l'affichage
  /** DR du Test de Corps à corps (défense) — ajouté au Test de Force. LDB 62 l.280 ; CRB 086 l.272 */
  defSL: number;
  /** d100 du jet de défense critique (localisation du Coup Critique si refusé). */
  roll: number;
}
/** Défense réactive : un ennemi (IA) a figé son jet d'attaque (`atk`) contre un héros ;
 *  le joueur choisit le mode, lance SA défense (`def`), peut la relancer (Chance = défense
 *  uniquement), puis applique. `atk` est figé et n'est JAMAIS relancé. Le tour de l'IA est
 *  suspendu tant que `pendingDefense` est non-null. */
export interface PendingDefense {
  attackerId: string; // ennemi
  defenderId: string; // qui jette la défense
  /** Le véhicule que le coup touche, quand `defenderId` s'oppose à sa place (`quiDefend`). DPG 28 l.23 ; EW 19 l.116 */
  cibleId?: string;
  weapon: Weapon; // arme active de l'attaquant, figée
  location: HitLocation | null; // visée par l'IA (absente tant qu'aucune localisation choisie → null)
  atk: TestResult; // jet d'attaque figé (rollMeleeAttacker)
  mode: DefenseMode; // réaction choisie (défaut = bestDefenseMode) ; 'substituee' = une autre Compétence (mêlée)
  /** Arme de parade choisie (uid d'ItemInstance) ; absent = `defaultParryWeapon`. */
  parryWeaponUid?: string;
  /** La Compétence substituée à Corps à corps (`mode: 'substituee'`), figée à l'ouverture ou au choix de l'option ; sa valeur
   *  se relit au jet (`defenseSubOf`). LDB 09 l.105, l.207, l.287 ; CRB 021 l.262 ; DPG 28 l.23 */
  competenceSubstituee?: RefDesignee;
  /** Modes de réaction AUTORISÉS — limite le segmented control de la modale : contre un tir (LDB 14 l.40/44, 62 l.307 :
   *  Esquive seule à Bout Portant, Parade seule avec bouclier Protectrice 2+), ou en mêlée pour un défenseur battu
   *  (CRB 021 l.63 : Esquive seule). Absent = Parade/Esquive libres. `distanceTiles` sert au breakdown Projectiles
   *  (finishRanged). */
  modes?: ('parade' | 'esquive')[];
  /** L'attaquant feinte : la défense se fait dans la Compétence substituée (`competenceSubstituee`), seule offerte.
   *  CRB 021 l.262 */
  feinte?: true;
  distanceTiles?: number;
  /** Contexte d'OPPOSITION de l'attaque figée, transporté À L'IDENTIQUE de l'appel inline
   *  (`resolveAttack` → `resolveMelee`/`finishMelee`) : sans lui, la MÊME attaque n'infligerait pas les
   *  mêmes Dégâts selon qu'elle traverse ou non la fenêtre.
   *  `env` = modificateurs de scène/situation du breakdown d'attaque ; `withhold` = « Retenir ses coups »
   *  (AA 07 l.59-61) ; `dmgProxy` = ce qui change les Dégâts sans toucher au jet (`dmgProxyDuCoup`, LDB 14 l.183 ; CRB 115 l.220). */
  env?: LigneDeModificateur[];
  withhold?: boolean;
  dmgProxy?: AttackOptions['dmgProxy'];
  /** Difficulté FIGÉE du jet d'attaque (#1153 L4) : le jet est roulé À L'OUVERTURE, avec un contexte
   *  (flanc/dos, distance) que la fenêtre ne rejoue pas — `flankRear` n'est même pas un champ du
   *  pending. Sans elle, la ligne d'attaque affichée après la défense annoncerait une autre
   *  Difficulté que celle qui a fait sa cible. */
  atkCompo?: AttackComposition;
  /** Lignes de contexte de la défense, par mode (`defenseEnv`), FIGÉES à l'ouverture de la fenêtre : toute influence
   *  (Chance, Résilience, dé choisi, inversion) rejoue la défense avec elles. LDB 14 l.79, l.184 ; CRB 024 l.31 */
  defenseEnv: LignesDeDefense;
  /** Nouvelle Localisation du jet d'attaque piloté (`openSurfacedDefense`). LDB 18 l.53 ; AA 07 l.32 */
  critLocation?: NouvelleLocalisation;
  def: TestResult | null; // null = pas encore défendu ; écrasé par Chance
  /** Le lanceur qui a payé la relance de `atk` (`PendingBase.relanceImposee`). LDB 48 l.197 */
  relanceImposee?: string;
  /** Le défenseur renonce à s'opposer : aucun jet, il compte sans défense (`coupSansOpposition`). CRB 036 l.187 */
  renonce?: true;
  result: AttackResult | null; // calculé par finishMelee après « Défendre »
  /** Relance par Chance déjà effectuée (1 max/Test, LDB 12 l.40). */
  rerolled?: boolean;
  /** Défense forcée par Résilience (LDB 17 l.68) → le joueur peut CHOISIR la valeur du dé. */
  forcee?: true;
  /** Dé FIXÉ par le joueur (option « Dés fixés », `PendingBase.fixed`). */
  fixed?: boolean;
  /** Réaction de Porte-Bouclier (variante AA 13 l.84) déclarée par le défenseur pour CETTE défense au
   *  Bouclier : 'degats' = causer des Dégâts « comme s'il s'agissait de son Action » ; 'repousser' = repousser
   *  l'attaquant de 2 m et se désengager. Appliquée à l'Appliquer (`applyShieldReaction`), coût débité alors. */
  shieldReaction?: ReactionDeBouclier;
  /** Riposte (LDB 10 l.1037) : `false` = refusée ; absente = déclarée. */
  riposte?: boolean;
  /** CE QUE LA FERMETURE JOUERA (#1858) : déclaré par le producteur qui ouvre la fenêtre, jamais patché
   *  après coup ni deviné à la fermeture. */
  suite: SuiteDeDefense;
}
/** Désengagement en attente (LDB 15 l.43-68) : un MENU de choix (phase 'choix') —
 *  Sacrifier l'Avantage / Esquiver / Fuir / Renoncer — puis le Test d'Esquive (phase 'esquive'). */
export interface PendingDisengage {
  moverId: string; // héros qui se désengage (actif)
  foeId: string; // adversaire de référence (meilleure CC) pour l'Esquive et la Fuite
  canSacrifice: boolean; // option « Utiliser l'Avantage » ouverte (`peutSacrifierLAvantage`)
  /** Raison qui ferme l'Esquive (`refusDEsquiveDeDesengagement`, `noyau/combat/desengagement.ts`). Absente = ouverte. */
  refusEsquive?: RaisonDuRefus;
  /** Fuite ouverte (`peutFuir`, LDB 15 l.61). Absente = ouverte. */
  canFuir?: boolean;
  /** Ce qui admet le coup dans le dos que l'adversaire de la Fuite porte (`trancherLeCoupDeLaFuite`). LDB 15 l.63 */
  coup?: LaissezPasser;
  /** Représentation (Acrobaties) offerte au lieu de l'Esquive (`acrobatiesOffertes`). CRB 035 l.49 */
  acrobaties?: true;
  /** Le Test se fait en Représentation (Acrobaties), réglé `jetRegler('desengagement', 'acrobaties', …)`. CRB 035 l.49 */
  parAcrobaties?: true;
  phase: 'choix' | 'esquive' | 'fuir'; // 'choix' = menu ; 'esquive' = Test d'Esquive ; 'fuir' = coup dans le dos SUBI + Test `fuite` influençable
  atk: TestResult | null; // Esquive : jet de Corps à corps du foe, tombé avec elle puis figé (jamais relancé)
  def: TestResult | null; // Esquive : jet d'Esquive du mover
  result: IssueOpposee | null; // 'egalite' = égalité parfaite du Test opposé → statu quo
  /** « Fuir » (l.63-66) : les DEUX jets de la fuite, en slots du flux MULTI hétérogène `flee` —
   *  le coup dans le dos du FRAPPEUR (`backstab`) puis le Test de la fiche `fuite` du FUYARD (`touche`). Chaque
   *  slot porte son propre cycle d'influence et son `interactive` (le contrôleur de SON acteur).
   *  `jetValider('fuite')` applique le tout (attaque canonique + Brisé + libération/Course). */
  fuir?: { participants: FleeSlot[] };
  /** Le lanceur qui a payé la relance de `atk` (`PendingBase.relanceImposee`). LDB 48 l.197 */
  relanceImposee?: string;
  /** Relance par Chance de l'Esquive déjà effectuée (1 max/Test, LDB 12 l.40). */
  rerolled?: boolean;
}

/** Slot « coup dans le dos » (LDB 15 l.63) : attaque de Corps à corps NON opposée du FRAPPEUR,
 *  +20 (dos tourné). `result` = l'`AttackResult` COMPLET (Critique, localisation, Dégâts, Avantage,
 *  Frappe Mortelle) — appliqué par l'applicateur canonique d'attaque. */
export interface FleeBackstabSlot extends RollParticipant {
  kind: 'backstab';
  result: AttackResult | null;
}
/** Slot du Test de la fiche `fuite` du FUYARD (LDB 15 l.66). */
export interface FleeToucheSlot extends RollParticipant {
  kind: 'touche';
  /** Test de la fiche `fuite`, posé à l'ouverture (`testDeRegle`). */
  test: TestNomme;
  jet: JetPose | null;
}
export type FleeSlot = FleeBackstabSlot | FleeToucheSlot;

/** Une Charge de cavalerie de choc en cours (`combat/chargeDeChoc.ts`) : d'où le couple s'est élancé, ce qu'il lui reste de
 *  chemin et de Mouvement (`portee`, celui de l'élan), les créatures qu'il a passées, et celle qui frappe avant d'encaisser
 *  (`riposteDe`). `offre` : l'attaque de l'approche et ce qu'elle a coûté. AA 09 l.86-90 */
export interface ChargeDeChoc {
  chargeurId: string;
  cibleId: string;
  depart: Pt;
  chemin: Pt[];
  portee: number;
  budget: number;
  passees: string[];
  offre: Pick<PendingAttack, 'freeManeuverId' | 'weaponUid' | 'coutPaye'> & { reach?: number; forceMelee?: boolean };
  riposteDe?: string;
  /** Ce qui admet son renversement. LDB 40 l.25-31 */
  passe?: LaissezPasser;
}
/** Une file de frappes accordées en cours (`combat/gratuites.poursuivreLesFrappes`) : celles qui restent à jouer, dans l'ordre, et
 *  la suite que joue sa fin. Chaque frappe porte son frappeur, les corps entre lesquels il choisit, la clé d'imputation
 *  (`freeAttacksThisRound`), le Flow qui l'accorde, son entité `source` et le Test de l'auteur qu'elle peut lire ; `prendLAction` : ce qui
 *  prend l'Action de son frappeur, qui la porte ou la garde ; `arretSansCible` : sa cible
 *  hors jeu, la file s'arrête là, sans sa fin ; `apresLeCoup` : elle suit la manœuvre de son frappeur. JSON-sérialisable : elle voyage dans sa clôture. CRB 035 l.57 ; #7491 */
export interface FileDeFrappes {
  frappes: { frappeurId: string; cibles: string[]; cle: string; label: string; flow: Flow; jetDeLAuteur?: OpsCtxGele['jetDeLAuteur']; source?: OpsCtxGele['source']; prendLAction?: EffectSource; arretSansCible?: true; designee?: true; apresLeCoup?: FreeAttackFreeze['apresLeCoup'] }[];
  fin: Suite;
}

/** Slot du coup dans le dos de la phase 'fuir' (undefined hors de cette phase). */
export function fleeBackstab(pd: PendingDisengage): FleeBackstabSlot | undefined {
  return pd.fuir?.participants.find((s): s is FleeBackstabSlot => s.kind === 'backstab');
}
/** Slot du Test `fuite` du fuyard (retiré une fois le coup dans le dos résolu sans Blessure). */
export function fleeTouche(pd: PendingDisengage): FleeToucheSlot | undefined {
  return pd.fuir?.participants.find((s): s is FleeToucheSlot => s.kind === 'touche');
}
/** Le Test `fuite` est-il dû ? LDB 15 l.66 : seulement si le coup dans le dos a fait perdre des PB. */
export function fleeToucheDu(pd: PendingDisengage): boolean {
  const r = fleeBackstab(pd)?.result;
  return !!r?.hit && (r.woundsLost ?? 0) > 0;
}

/** L'issue du contact d'un Sort sur une cible : touchée ou non, et le dé du lanceur, dont se tire la Localisation d'un
 *  Projectile. LDB 46 l.105 ; VDM 02 l.99-101 */
export interface ContactDuSort { touche: boolean; jet: number }

/** Incantation en attente : flux par modale (sélection → « Lancer » jet figé → Chance → appliquer),
 *  comme l'attaque. Tous les jets méritent leur modale. */
export interface PendingCast {
  casterId: string;
  targetId: string;
  spellId: string;
  /** Projectile magique (résolution façon attaque) vs autre sort / prière. */
  missile: boolean;
  /** Résultat figé du jet d'incantation (null = pas encore lancé). */
  result: (CastResult & Partial<MissileResult>) | null;
  /** Le Soutien du lanceur, de ceux qui l'assistent (`assiste`), que règle `participants` avant le jet. ADE3 71 l.11 ;
   *  LDB 12 l.189-198 */
  soutien?: SupportDetail;
  /** Incantation en Action gratuite, contre 1 Momentum. CRB 021 l.728 */
  libre?: true;
  /** Relance par Chance déjà effectuée (1 max/Test, LDB 12 l.40). */
  rerolled?: boolean;
  /** Incantation forcée par Résilience (LDB 17 l.68) → le joueur peut CHOISIR la valeur du dé. */
  forcee?: true;
  /** Dé FIXÉ par le joueur (option « Dés fixés », `PendingBase.fixed`). */
  fixed?: boolean;
  /** « Prêchez, ma sœur ! » (LDB 40 l.40-42, option `priere-conviction`) : Prière entonnée
   *  DISCRÈTEMENT / sans conviction (murmurée) → Difficulté d'un cran plus dure (`discreetPrayerDifficulty`).
   *  Ne concerne que les Prières ; absent/faux = à voix haute (Intermédiaire, RAW). */
  discreet?: boolean;
  /** Incantation CRITIQUE (LDB 46 l.26-32) : choix du lanceur — Blessure Critique
   *  (Sort à Dégâts, `sortInfligeDesDegats`) / Puissance totale (lancé quel que soit le NI, dissipable) /
   *  Force inéluctable (indissipable). ÉCRIT avant toute application : par le lanceur (modale) ou par
   *  le moteur pour un lanceur qu'il conduit (`jetLancer('incantation')`) — les gardes ne lisent QUE ce champ. */
  critChoice?: CritChoice;
  /** La forme que retient le lanceur (`formesAuChoix`), par l'id de son arme ou de sa créature : posée à l'ouverture du
   *  lancement (`formeParDefaut`) ; absente d'un Sort sans forme au choix, ou la première offerte. */
  formeChoisie?: string;
  /** Option de ciblage retenue pour toute la Zone d'Effet. */
  choixDeCibles?: IdDeChoixDeCibles;
  /** La branche de l'effet racine `choix` du Sort retenue pour tout le lancer (`effectiveSpellOf`) ; absente : la première offerte. */
  effetAuChoix?: IdDOptionDuSort;
  /** Le Domaine où le Sort est lancé (`effectiveSpellOf`) ; absent : `domaineDuLancement`. HEPG 35 l.29 ; HEPG 37 l.11 */
  domaine?: string;
  /** Le cap des poussées au choix du Sort (`effectiveSpellOf`) ; absent ou `loin` : à l'opposé du lanceur. VDM 06 l.427 */
  directionDePoussee?: CapDePoussee;
  /** Surincantation : nombre de PAS alloués à chaque axe (chaque pas = +2 DR du surplus). L'effet
   *  d'UN pas est SOURCE-AWARE (`engine/overcast.ts`) — Sort/Miracle : +valeur initiale (×initial,
   *  LDB 47 l.13-17 / 42 l.7-13) ; Bénédiction : +6 m Portée / +1 Cible / +6 Rounds (FIXE,
   *  LDB 41 l.21-27, pas de ZdE). `range`/`zone`/`duration` étendent Portée/gabarit/durée ; `targets` débloque
   *  des cibles SUPPLÉMENTAIRES (`extraTargetIds`, capacité = `extraTargetCapacity`). `damage` regagne
   *  des Dégâts au Projectile magique sous un Tableau de Surincantation (`VDM 02 l.198` ; `CRB 070 l.77`) ; `option`
   *  compte des DR, non des pas : ceux du surplus alloués à l'option du Sort (`cransDOption`). LDB 47 l.17 ; CRB 070 l.77.
   *  Axes offerts : `castOvercastAxes`. */
  overcast?: AllocationDeSurincantation;
  /** Les options de Surincantation prises (`optionsDuLancement`), une clé par prise. LDB 47 l.17 */
  optionsDeSurincantation?: readonly CleDOption[];
  /** Jets sur le Tableau CHOISIS par le lanceur, borné aux pas alloués à `overcast.duration`
   *  (EDOC 13 l.276 : « vous POUVEZ » — le jet sur le Tableau est déclinable, jamais forcé). Absent = tous les pas
   *  (le paquet complet reste le geste zéro-clic) — clampé par le réglage `incantation.surincantationDuree` si la Durée redescend. */
  chosenTableRolls?: number;
  extraTargetIds?: string[];
  /** Choix des cibles supplémentaires EN COURS sur le champ de bataille : la modale s'efface
   *  (bandeau TargetPrompt + clic carte → réglage `incantation.ciblesSupplementaires`), « Valider » la restaure. */
  pickingTargets?: boolean;
  /** Sort à Zone d'Effet (LDB 47 l.28) — flux « jet PUIS pose » : la modale s'ouvre SANS cible
   *  (`center: null`, `targetId` = ancre lanceur), le jet et la Surincantation (+Zone, +Portée d'une ligne) précèdent
   *  la pose ; `placing` = choix de la case en cours sur la carte (la modale s'efface). La forme se dérive du lancement
   *  (`formeDuLancer`) ; à la pose, tous les combattants de ses cases sont visés par le MÊME jet. */
  zone?: { center: { x: number; y: number } | null; placing?: boolean;
    /** ZdE d'un lanceur IA : CENTRE auto-choisi par l'IA pure (sur un paquet de héros, `ai.ts`
     *  `castArea.center`), MÉMORISÉ tant que `center` reste null. C'est l'ÉQUIVALENT du curseur souris
     *  d'un héros : `jetValider('incantation')` (chemin PARTAGÉ) le lit pour poser la zone tout seul quand le lanceur
     *  est `aiDriven` — exactement comme l'auto-combat fournit `jetLancer('incantation')`/`jetValider('incantation')`. La pose vit ainsi
     *  dans le `jetValider('incantation')` UNIQUE (gardée par `aiDriven`), pas dans un chemin spécial de Contre-sort.
     *  Absent = pose joueur classique (attend le clic réel). Sans altitude : au sol. */
    autoCenter?: PoseDeZone['centre'] };
  /** Les Vents tirés pour ce seul lancement, près d'un objet qui les attire (`exposeAuxVents`). ADE II 04 l.181 */
  vents?: WindsRoll;
  /** L'objet porté où le Sort est lu (`effectiveSpellOf`) ; absent : le Sort est lancé de mémoire. */
  support?: SupportDuSort;
  /** L'issue du Test qu'exige chaque occupant de la zone avant un acte hostile contre lui, par occupant : manqué, il n'est pas visé.
   *  TOS 28 l.13, l.190 */
  gardes?: Readonly<Record<string, boolean>>;
  /** Les contacts déjà tranchés du Sort, par cible (`noyau/contactDuSort.ts`). LDB 46 l.105 ; CRB 070 l.35-37 */
  contacts?: Readonly<Record<string, ContactDuSort>>;
  /** OPPOSITION de la cible RÉSOLUE (issue figée du flux `castOpposition`) : par cible, son issue
   *  (`issueDeLaCible`), réussie quand elle a RÉSISTÉ au Sort. Lu par `applyCast`, qui saute les ops d'une cible
   *  résistante et passe l'issue des autres en `ctx.issue`. */
  opposedOutcome?: Record<string, IssueDeTest>;
  /** La Localisation que le lanceur choisit sur chaque cible (`SpellData.localisationAuChoix`). CRB 071 l.65 */
  localisations?: Record<string, HitLocation>;
  /** L'objet que le lanceur vise sur chaque cible (`SpellData.cibleObjet`), par sa clé (`ObjetVise.uid`). CRB 071 l.444 */
  objetsVises?: Record<string, string>;
  /** Le Rituel que cette incantation conclut (`rituelFlow.ts`). VDM 02 l.391-393 */
  rituel?: RituelEnCours;
  /** Le moment du Contre-sort de cette incantation est passé : l'hôte lui a cédé la main à son « Valider »
   *  (`jetValider('incantation')`, `contreSortAttendu`), que les candidats contrent ou passent, et le jet du lanceur est
   *  figé (`RollFlowSpec.jetFige`). LDB 46 l.156 */
  counterspellRouted?: boolean;
  /** L'issue du Test de chaque option prise qui en demande un (`epreuveDOption`), sous sa clé (`CleDOption`). HEPG 42 l.247 */
  epreuvesDesOptions?: Record<string, boolean>;
  desDuSort?: DesDuSort;
}

/** Un Rituel commencé (`rituelFlow.ts`) : son lanceur, son Sort, sa cible, s'il se lit au grimoire, les modificateurs de son
 *  NI, l'Activité (`activities.json`) qui l'accomplit entre deux aventures, le Domaine choisi pour ce qu'il crée et le
 *  `familier` qu'il crée. VDM 02 l.361-393, l.777 ; VDM 12 l.48 */
export interface RituelEnCours {
  lanceurId: string;
  sort: string;
  cibleId: string;
  grimoire?: true;
  niMods: CastingNumberMod[];
  activite?: string;
  domaine?: CreationDuRituel['domaine']['id'];
  familier?: FamilierDuRituel;
}

/** Ce qu'un Rituel écrit sur l'op qui crée son familier. VDM 02 l.507-533 */
type CreationDuRituel = NonNullable<Extract<GameOp, { op: 'naitreLeFamilier' }>['creation']>;

/** Les choix du familier que crée un Rituel : sa fiche (`creatures.json`), son `receptacle` (l'uid d'un objet du lanceur,
 *  `null` pour une idée) et ses Traits. VDM 02 l.497-533 */
export interface FamilierDuRituel {
  creature?: CreationDuRituel['creature']['id'];
  receptacle?: string | null;
  traits: CreationDuRituel['traits'];
}

/** La naissance en cours d'une bête en Personnage (`lienDeLaBete.ts`) : la bête, les choix déjà pris, dans l'ordre de ses
 *  emplacements ; pour un animal, le Trait du lien qu'il apprendra ; pour un familier créé, ce que lui impose sa `creation` et
 *  les Points `recus` de son maître. ADE3 68 l.33-41 ; VDM 13 l.384-386, l.420 */
export interface NaissanceEnCours {
  bete: string;
  pris: string[];
  trait?: string;
  creation?: CreationDuFamilier;
  recus?: ChoixDeNaissance['recus'];
}

/** DÉCLARATION d'un candidat au Contre-sort : contrer SEUL, seul au dé que son objet impose (`imposeLeDe`), seul
 *  en inversant son Test au lieu de celui du lanceur (`incantationAdverse`), s'UNIR au Test Soutenu, ou PASSER. LDB 46 l.162 ;
 *  DPG 34 l.219, l.237 */
export type CounterDeclaration = 'solo' | 'imposer' | 'inverser' | 'soutenu' | 'passer';

/** Un candidat au Contre-sort d'une incantation et sa déclaration, absente tant qu'il n'a pas déclaré ; `soutient` : le
 *  jeteur que cet aidant assiste (`assiste`), sans pouvoir contrer lui-même. LDB 46 l.156, l.162 ; ADE3 71 l.11 */
export interface DeclarationDeContreSort { id: string; choix?: CounterDeclaration; soutient?: string }

/** Un gain de Corruption en suspens de sa parade : ses Points, sa suite, la mutation qu'il impose ; `aggravee`, l'échec y ajoute ses DR. HEPG 48 l.33 */
export interface GainPare extends SuiteDeCorruption { n: number; mutation?: Id<'mutation'>; aggravee?: true }

/** Une chute volontaire en cours de déclaration, posée par `franchirLArete` : la case `to` et la hauteur `metres` du
 *  saut (`planFranchissement`), la hauteur `suspendu` de qui se suspend d'abord, l'allège franchie, qui l'a ouverte, et
 *  chaque tombant avec sa déclaration, absente tant qu'il n'a pas déclaré. LDB 15 l.82 ; EDO 01 l.231 */
export interface ChuteVolontaire {
  to: Pt;
  metres: number;
  suspendu?: number;
  allege?: number;
  initiateurId: string;
  tombants: readonly { id: string; tenter?: boolean; suspendre?: boolean }[];
}


/** Issue du Test d'OPPOSITION d'UNE cible contre l'incantation figée (résist FM/Int ou contact Bagarre). */
export interface OppositionOutcome {
  /** Le Test opposé de la cible (FM / Intelligence / Corps à corps (Bagarre)). */
  oppose: TestResult;
  /** La cible l'emporte → le Sort est RÉSISTÉ. */
  resisted: boolean;
  /** Marge de DR (incantation − opposition) quand le LANCEUR l'emporte (échelle `perSL` des ops). */
  margin: number;
}
/** Une cible qui OPPOSE son Test à l'incantation : participant du flux MULTI (son jet + influence). */
export interface OppositionParticipant extends RollParticipant {
  /** Ligne du Test de la cible montée à l'ouverture (`rollLine` du `test` de la fenêtre), lue par la fenêtre. */
  ligne: RollLineParts;
  result: OppositionOutcome | null;
}
/** Le Sort déclare une OPPOSITION (`spec.opposed`) : chaque cible oppose son Test (FM/Int/Bagarre) à
 *  l'incantation FIGÉE (`pendingCast.result`), avec son propre cycle Chance/Pacte/Résilience. L'agrégat
 *  (`jetValider('opposition')`) écrit `pendingCast.opposedOutcome` par cible, puis `jetValider('incantation')` applique
 *  (cible résistante → aucune op ; sinon ops à la marge). « Réaction type défense » : cible IA = rangée
 *  témoin (jet auto + révélée dans la modale) ; cible héros = rangée interactive. */
export interface PendingCastOpposition extends MultiPending<OppositionParticipant> {
  /** Le Test que chaque cible oppose (`testDOppositionDeSort`). */
  test: TestDesigne;
}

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
  lot: import('./etalLotFlow').LotDuMarche;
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

/** Jet ATTAQUANT FIGÉ d'une étape `testDeclenche` OPPOSÉE (Assommante : Force du porteur vs Résistance
 *  de la victime). Pré-jeté par `resolveFlowTest`, il voyage dans le `meta` (TestResult = pur-donnée,
 *  sérialisable/coop) et reste FIGÉ pendant que le défenseur (héros) influence SON jet ; chaque
 *  (re)résolution recalcule l'issue via `resolveOpposed(jetDéfenseur, aT)` — calque exact de `recover`. */
export interface OpposedFreeze {
  /** Jet COMPLET de l'attaquant (porteur), figé. */
  aT: TestResult;
  /** Le jet figé de l'attaquant envers chaque membre qui peut jeter ce Test de groupe, au même dé : `aT` devient celui du
   *  jeteur choisi (`poserLeJetDuGroupe`). Absent, le jeteur n'y change rien. LDB 21 l.19 ; #7489 */
  selonLeJeteur?: Readonly<Record<string, TestResult>>;
  /** Id de l'attaquant, porteur du jet figé (`JetDeTest.porteur`), quand il a une fiche — porte l'en-tête A→B
   *  (`VsHeader`). Absent pour un adversaire ABSTRAIT (table sans Combatant, ex. jeux de taverne contre la maison). */
  attackerId?: string;
  /** L'issue du Test figé se joue à la clôture de l'étape, après celle du jeteur : son producteur le déclare une fois.
   *  LDB 12 l.160 */
  issueDuFige?: true;
  /** Nom de l'attaquant (affichage de la ligne d'opposition) — tout producteur a un adversaire nommé. */
  attackerName: PlayerText;
  /** CE QUE TESTE l'attaquant, en STRUCTURE (Compétence, Caractéristique, ou Puissance d'une armée) : le libellé
   *  de sa ligne en est DÉRIVÉ par le rendu (`testSkillLabel`), jamais composé par le flux qui fige le jet —
   *  un flux déclare, le renderer écrit. */
  test?: CeQueTeste;
  /** Libellé AUTHORÉ du côté attaquant, quand aucune structure ne peut le porter : une alternative
   *  écrite en donnée (`FlowTest.opposed.attackerLabel`, « Force/Athlétisme ») ou le nom de la
   *  manœuvre affrontée. Lu en second, quand `test` ne rend rien. */
  attackerLabel?: string;
  /** Bonus de DR ajouté au jet du DÉFENSEUR avant l'opposition (Piège-lame, LDB 62 l.280) — `FlowTest.
   *  opposed.bonusSL` figé : chaque (re)résolution oppose `def.sl + bonusSL` à `aT`. Absent/0 = Assommante. */
  bonusSL?: number;
  /** Les lignes de DR ajoutées au jet figé de l'attaquant, déjà comptées dans `aT` (`FlowTest.opposed.attackerBonusSL`). SWC 05 l.125 */
  modsDR?: LigneDeDR[];
  /** Difficulté DÉCLARÉE de l'opposition (LDB 12 l.166) — celle du pré-jet de l'attaquant, que sa ligne
   *  LIT ; le défenseur jette la sienne, résolue (`resoudreFlowTest`). Absente pour un freeze réhydraté
   *  sans elle. */
  difficulty?: Difficulty;
  /** Le DÉFENSEUR (le jeteur de CE Test) est le camp que le RAW nomme « vous », celui qui doit
   *  REMPORTER pour que la conséquence tombe (Piège-lame, LDB 62 l.280) — `FlowTest.opposed.
   *  defenderMustWin` figé. Absent : le jeteur RÉSISTE (Assommante, l.235). Lu aux SEULS cas d'égalité :
   *  parfaite (`opposedBranchSuccess`, LDB 12 l.160), et d'issues au `5e`, où il est l'initiateur (CRB 024 l.83). */
  defenderMustWin?: boolean;
  /** Test opposé SANS initiateur : à DR et issue égaux, ni camp ne l'emporte (`resolveOpposed`, `initiateur` nul), et le
   *  jet est un statu quo. CRB 033 l.29 ; M5 de #6968 */
  sansInitiateur?: boolean;
  /** Ce que la Taille impose à un Test opposé de Force (`issuesSelonLaTaille`), absent à Tailles égales. LDB 85 l.378 ;
   *  CRB 115 l.242 */
  selonLaTaille?: IssuesSelonLaTaille;
  /** Le masque de la ligne de l'attaquant une fois révélée (`'value'` : sa cible reste cachée, son dé et son DR se
   *  montrent) ; absent : la ligne entière se montre. */
  masque?: RollMask;
  /** Test opposé ÉTENDU (`FlowTest.opposed.drCible`) : le nœud que rejoue le Round suivant, et les cumuls des deux camps avant ce
   *  Round. LDB 12 l.160-174 */
  etendu?: { noeud: Extract<Flow, { kind: 'test' }>; cumuls: CumulsOpposes };
}

/** Les DR nets que chaque camp d'un Test opposé étendu a cumulés. LDB 12 l.160-174 */
export interface CumulsOpposes { attaquant: number; defenseur: number }

/** Ce qu'une RANGÉE lit du freeze pour trancher son issue (`stepOpposedFreeze` → `opposedCascadeRoll`) :
 *  le jet figé et les paramètres de verdict. L'identité/affichage de l'attaquant n'y entre pas. */
export type OpposedRowFreeze = Pick<OpposedFreeze, 'aT' | 'bonusSL' | 'defenderMustWin' | 'sansInitiateur' | 'selonLaTaille'>;
/** Contexte SÉRIALISABLE d'une DÉFENSE de manœuvre de ZONE (Souffle/Vomi/Regard/Étreinte/Langue, LDB 85)
 *  porté par une étape de cascade `defenseDeManoeuvre` : le héros ciblé JETTE sa réaction (Esquive/Initiative/
 *  Parade) opposée au jet d'attaquant FIGÉ (dans `meta.opposed.aT`), influençable (Chance/Résilience). À la
 *  validation, l'applier RE-oppose et applique les effets de la manœuvre figée (`def.effects`)
 *  avec la marge nette + `indice`/`spent` — SOURCE partagée avec le chemin silencieux (`applyManeuverEffects`).
 *  Tout est donnée sérialisable → snapshoté/transmis en coop, jamais de closure. */
export interface ManeuverDefenseFreeze {
  /** Créature attaquante (référent des effets/formules). */
  attackerId: string;
  /** La manœuvre telle que l'attaque la résout (composée avec son Type pour un Souffle, `souffleDuType`). */
  def: ManoeuvreComposee;
  /** Indice de la manœuvre (Dégâts = 4 + BF pour une arme naturelle, LDB 85). */
  indice: number;
  /** Avantage dépensé (marge des manœuvres à Avantage VARIABLE, ex. Regard +1 DR/Av, LDB 85 l.290). */
  spent: number;
  /** L'Incantation du Projectile magique que la manœuvre délivre (Sort Souffle). LDB 47 l.509 ; LDB 51 l.17 */
  projectile?: IncantationDuProjectile;
}
/** La touche d'une arme en jet, figée pour ceux qu'elle prend : l'arme effective, son jet pour toucher, la Localisation,
 *  l'issue du tir et la qualité au nom de laquelle elle blesse. EW 19 l.66 */
export interface ToucheDuJet {
  attaquantId: string;
  arme: Weapon;
  jet: JetPourToucher;
  location: HitLocation;
  qualite: string;
  issue: IssueDeTest;
}
/** Le Souffle d'un Sort dont l'étape `souffleDeSort` jette le Test : la cible au centre de sa zone, la manœuvre et l'Indice
 *  qu'il délivre (comme `ManeuverDefenseFreeze`), l'Incantation qui le porte. LDB 47 l.509 ; LDB 51 l.17 ; LDB 85 l.318 */
export interface SouffleDeSort extends Pick<ManeuverDefenseFreeze, 'def' | 'indice'> {
  passe: LaissezPasser;
  cible: string;
  projectile: IncantationDuProjectile;
}
/** L'incantation que retient un Test de contact, et ce qui l'a admise. LDB 46 l.105 */
export type LancerRetenu = PendingCast & { passe: LaissezPasser };
/** Ce que l'adversaire d'un fuyard fait de son Attaque gratuite : la porter, y renoncer, ou y renoncer pour le poursuivre de
 *  plus près. LDB 15 l.63 ; AA 10 l.434 */
export type IssueDuCoupDeFuite = 'frapper' | 'laisser' | 'poursuivre';
/** Ce que devient un coup que la porte d'infraction ne laisse pas partir : il attend un choix ou un Test, ou il est perdu. LDB 40 l.25-31 ; LDB 41 l.76 */
export type SortDuCoup = 'attend' | 'perdu';
/** Le coup qu'un Test joué avant lui retient (étapes `protection`, `mainEnsanglantee` et `pointage`), par site de reprise : l'attaque
 *  déclarée `pa` ; le jet de l'attaque des deux armes ouverte (`pendingAttack`) ; une attaque de la série subie, les Tests `franchis` à sa reprise ; un Tir rapide de l'IA, les tireurs
 *  `faits` ; la 2ᵉ frappe de la machine au jet imposé `jet`, `premiere` le reste de l'après-coup de la 1ʳᵉ ; un projectile
 *  de la volée `queue` ; l'attaque gratuite `op` ; la frappe passive du défenseur, à l'après-coup `queue` ; le coup dans le dos de `fuyardId` ; la saisie au vol
 *  de l'arme `arme` que perd `porteurId` ; le guidage à `point` de l'impact de `zoneId` ; le départ du vortex `zoneId` vers `cap` ; le choix `choix` de qui dirige la zone `zoneId` ; le sort jeté
 *  (`pendingCast`), à la case `pose` de sa zone ; le renversement des créatures du chemin de `charge`. LDB 48 l.147 ; VDM 02 l.78 ; ADE II 04 l.287 ; LDB 41 l.142 ; AA 07 l.117 ; MDG 15 l.145 ; LDB 11 l.97-103 ; LDB 10 l.767-773 */
export type CoupRetenu =
  | { mode: 'declaration'; pa: PendingAttack; title: string; icon: IconId; franchis?: ('protection')[] }
  | { mode: 'deuxArmes' }
  | { mode: 'serie'; franchis: ('protection' | 'main')[] }
  | { mode: 'tirRapide'; cibleId: string; faits: string[]; franchis: ('protection' | 'main')[] }
  | { mode: 'secondeFrappe'; offWeaponUid: string; jet: number; premiere: QueueDuCoup }
  | { mode: 'volee'; cibleId: string; queue: QueueDuCoup }
  | { mode: 'gratuite'; op: Extract<GameOp, { op: 'grantFreeAttack' }>; fa: FreeAttackFreeze; source?: EffectSource; jetDeLAuteur?: OpsCtx['jetDeLAuteur'] }
  | { mode: 'reaction'; queue: QueueDuCoup }
  | { mode: 'fuite'; fuyardId: string }
  | { mode: 'saisie'; porteurId: string; arme: Weapon }
  | { mode: 'impact'; zoneId: string; point: Pt }
  | { mode: 'vortex'; zoneId: string; cap: Dir8 }
  | { mode: 'vortexDirige'; zoneId: string; choix: string }
  | { mode: 'incantation'; pose?: Pt }
  | { mode: 'renversement'; charge: ChargeDeChoc };
/** Contexte SÉRIALISABLE d'une ATTAQUE GRATUITE de talent (op `grantFreeAttack`) porté par une étape de
 *  cascade : la CIBLE de la frappe (`targetId` — un TIERS : le chargeur pour Frappe réactive), le plafond
 *  /Round (`cap` = niveau du talent) et la `key` d'imputation (`freeAttacksThisRound`). Reconstruit l'`exec`
 *  impur de l'applier (la frappe est ouverte via `runCombatFlow` + `accorderLAttaqueGratuite`). */
export interface FreeAttackFreeze {
  targetId: string;
  cap: number;
  key: string;
  /** Le coup que l'attaque gratuite suit dans le même geste : l'arme qui l'a porté et sa touche. CRB 036 l.214 ;
   *  CRB 086 l.246 ; LDB 10 l.72 */
  apresLeCoup?: { armeUid?: string; touche: boolean };
  /** La prise que l'attaquant lâche sur la cible une fois la frappe appliquée (`SuiteDeCoup.lacherLaCible`). LDB 85 l.213 ;
   *  CRB 115 l.328 */
  lacherLaCible?: true;
  /** La cible, que l'auteur de la manœuvre a désignée, est à la portée de sa désignation. HEPG 30 l.33 */
  designee?: true;
  /** L'attaque répond à l'État que l'acteur vient de gagner : son choix est toujours une étape, qui se joue après le coup
   *  en cours, et l'acteur la porte même hors de combat, à chaque gain. DPG 21 l.97, l.99 */
  auGain?: true;
}
/** Les frappes qu'accorde une manœuvre : leur clé d'imputation, et leur désignation. #7491 */
export type FrappesDeManoeuvre = Pick<FreeAttackFreeze, 'key' | 'designee'>;
/** Contexte SÉRIALISABLE de la conséquence d'un Piège-lame (op `breakBlade`, ou `applyBladeTrap` sans Test) porté par une
 *  étape de cascade : l'attaquant désarmé (`attackerId`), la lame visée (`weaponUid`, uid universel) et le régime de la
 *  Qualité (`mode`). Tout est primitif → mirroir dans `meta.piegeALame` pour la voie cascade. LDB 62 l.280 ; CRB 086 l.272 */
export interface BladeTrapFreeze {
  attackerId: string;
  weaponUid: string;
  /** Le régime de la Qualité (`hasBladeTrap`) ; sous `arrachement`, les choix que le défenseur a faits avant la mutation :
   *  saisir la lame au vol (`saisie`), et la brisure que son Test de Force a obtenue (`brisure`). CRB 086 l.272 */
  mode: { regime: 'opposeDeForce' } | { regime: 'arrachement'; saisie: boolean; brisure: boolean };
}
/**
 * CLÔTURE d'un verbe, différée AVEC sa continuation (#1508) — ce que le site allait faire APRÈS son
 * Flow, écrit en DONNÉE plutôt qu'en instruction.
 *
 * Elle vaut de tout porteur qui tient la main, dé comme geste : l'horloge d'une fouille tire les effets PROGRAMMÉS et
 * les ticks (Hémorragique, Poison, agonie) — jouée devant un dé de chute ou un Test, elle les tire sur des Blessures
 * qui n'ont pas encaissé.
 *
 * UNION FERMÉE de verbes SÉRIALISABLES, résolus par une TABLE (`clotures`, patron de la table `appliers`) : jamais
 * une fermeture JS. `pendingCascade` est SAUVEGARDÉ (`persistance/save.ts`) et voyage sur le réseau — une
 * clôture qui serait une fonction ne survivrait ni à l'un ni à l'autre.
 */
export type Cloture =
  /** Avancée du dialogue (nœud suivant, ou fermeture) — la clôture du choix `dialogue.reponse`/de `jetValider('test')`. */
  | { verbe: 'dialogueSuivant'; transition: DialogueTransition }
  /** L'Esquive de `corpsId` sur la route de l'engin `coqueId`, contre le jet `jet` de la marche (`conduiteDeCoque.ts`). EW 18 l.37-41 */
  | { verbe: 'subirLEperonnage'; coqueId: string; corpsId: string; jet: TestResult }
  /** Avancée d'horloge d'un verbe (fouille, dialogue) : `avancerLeTemps` (`avancerLHorloge`) en tire
   *  les effets PROGRAMMÉS et les ticks — donc APRÈS le dé, sur des Blessures encaissées. */
  | { verbe: 'avancerHorloge'; minutes: number }
  /** Décor consommé par sa fouille (`interact.consume`). */
  | { verbe: 'retirerEntite'; entityId: string }
  /** Action authorée `unique` JOUÉE sur un décor qui RESTE (drapeau `__action_<entId>_<actionId>`,
   *  `cleActionJouee`) : c'est l'ACTION qui s'épuise, pas le décor. */
  | { verbe: 'marquerActionJouee'; entityId: string; actionId: string }
  /** L'issue d'un Test du héros (`jouerLIssueDuTest`) — elle APPLIQUE des ops, elle attend le dé. `peche` et `statuQuo` :
   *  `IssueDuTest`. MSRC 16 l.152 ; LDB 17 l.81 ; LDB 40 l.36 */
  | { verbe: 'issueDuTest'; actorId: string; issue: IssueDeTest; de: number | null; jet: JetDeTest; tue?: boolean; peche?: number; statuQuo?: true }
  /** Seam `onIssueChoisie` d'un Test dont `actorId` a décidé l'issue par l'usage de l'entité `de`. HEPG 17 l.21 */
  | { verbe: 'issueChoisie'; actorId: string; de: import('../engine/issueDeSeance').SourceDUsage }
  /** Effets PROGRAMMÉS dus au même pas d'horloge et pas encore joués (`fireScheduledEffects`). */
  | { verbe: 'effetsProgrammes'; restants: ScheduledEffect[] }
  /** Ce qu'une échéance commune a posé, donné aux autres bandes après son Test (`donnerAuxAutresBandes`).
   *  MyEdO/game#5325 */
  | { verbe: 'donnerAuxAutresBandes'; avant: AvantLEcheance }
  /** Échéances d'effets `onHorloge` du même pas d'horloge pas encore jouées, puis la purge de ses `minutes`
   *  (`horloge.ts`, `jouerLesEcheances`). */
  | { verbe: 'echeancesDHorloge'; restantes: import('./clockHooks').EcheanceDHorloge[]; minutes: number; retenues: import('./clockHooks').ExpositionRetenue[] }
  | { verbe: 'reprendreEntretienDesRounds'; reprise: import('./outOfCombatUpkeep').RepriseEntretienDesRounds }
  | { verbe: 'reprendreEntretienDeLHorloge'; minutes: number; apresLHorloge?: true; restantes?: number; contagion?: import('./contagion').ContagionSpec[] }
  /** CRB 037 l.55. Le Test à cette échéance suit l'entretien, puis le reste de l'attente suit le Test. */
  | { verbe: 'poursuivreLAttente'; minutes: number; echeance?: { heros: string[]; temperature: { id: Id<'temperature'>; volet: import('../engine/exposure').ExposureKind; difficulte: Difficulty } } }
  /** Suite du tour de campagne après l'entretien de son temps (`tourDeCampagne.ts`), `morts` : les membres des compagnies
   *  morts avant son pas. MyEdO/game#5753 ; MyEdO/game#5959 */
  | { verbe: 'reprendreLeTour'; morts: readonly string[] }
  /** L'issue de la bataille où le groupe a joué la première rencontre du tour (`tourDeCampagne.ts`), `retour` la scène où il
   *  se tenait. ADE II 08 l.124 ; MyEdO/game#7672 */
  | ({ verbe: 'suivreLaBataille' } & SuiteDeBataille & BatailleRendue)
  /** La fin du trajet de la compagnie `compagnie` du tour, après la fin de sa dernière Étape (`tourDeCampagne.ts`).
   *  EDOC 08 l.90 ; EDOC 09 l.19 ; MyEdO/game#7127 */
  | { verbe: 'finirLeTrajet'; compagnie: string }
  /** Les affaires suivantes du tour après la fouille du vainqueur d'une rencontre de lieu, puis ses bras de fer et sa
   *  clôture (`tourDeCampagne.ts`). MyEdO/game#5274 */
  | { verbe: 'reprendreApresLeLieu' }
  /** La suite du tour après ses bras de fer : les rixes qui en restent, sinon sa clôture (`tourDeCampagne.ts`). MyEdO/game#7194 */
  | { verbe: 'cloreApresLesRixes' }
  /** La clôture du tour de campagne après ses bras de fer (`tourDeCampagne.ts`). MyEdO/game#7191 */
  | { verbe: 'cloreLeTour' }
  /** La solde des troupes du tour, avant sa clôture (`noyau/soldeDesTroupes.ts`). ADE II 08 l.55-56 ; MyEdO/game#7672 */
  | { verbe: 'solderLesTroupes' }
  /** Les sièges du tour, avant sa clôture (`noyau/siegesDuTour.ts`). ADE II 08 l.56 ; MyEdO/game#7708 */
  | { verbe: 'tenirLesSieges' }
  /** Les rumeurs du tour, avant sa clôture (`tourDeCampagne.ts`) ; `compagnies`, celles qui vont encore aux nouvelles, absentes :
   *  les rumeurs passent d'abord. MyEdO/game#7128 */
  | { verbe: 'prendreLesNouvelles'; compagnies?: readonly IdDeCompagnie[] }
  /** L'humeur des habitants des lieux au terme du tour, puis ce qu'elle y fait (`noyau/humeurDesLieux.ts`). EERC 108 l.5-39 ; MyEdO/game#7672 */
  | { verbe: 'compterLHumeur' }
  | { verbe: 'suivreLHumeur' }
  /** Le captif de guerre `captif` livré à la justice, son jugement rendu (`noyau/sortDesCaptifs.ts`). MyEdO/game#7707 */
  | { verbe: 'relacherLeCaptif'; captif: string }
  /** Ce que les compagnies ont décidé de captifs hors de leur partie (`Compagnie.captifsARegler`, `noyau/sortDesCaptifs.ts`). MyEdO/game#5325 */
  | { verbe: 'reglerLesCaptifs' }
  /** Le tour, une fois réglé ce que les compagnies ont décidé (`noyau/tourDeCampagne.ts`). MyEdO/game#5325 */
  | { verbe: 'lancerLeTour' }
  /** `nombre` compagnies de la faction `faction` à lever, l'une après l'autre (`tourDeCampagne.ts`) ; `entour` : une levée
   *  cachée s'y tient à l'entour de ce lieu, sans lui partout ; `lieu` : la cachette tirée de la première, elle seule.
   *  MyEdO/game#7467 ; #7589 */
  | { verbe: 'leverDesCompagnies'; faction: Id<'faction'>; nombre: number; entour?: IdDeLieu; lieu?: IdDeLieu }
  /** Le tour de campagne suivant, après ses levées (`tourDeCampagne.ts`). MyEdO/game#7467 */
  | { verbe: 'passerAuTourSuivant' }
  /** Les chasses du tour (`noyau/chasse.ts`), des compagnies `chasseurs`, toutes par défaut. MyEdO/game#7467 */
  | { verbe: 'chasserLeTour'; chasseurs?: readonly IdDeCompagnie[] }
  /** Les gestes de la justice du tour (`noyau/justiceDuTour.ts`), `gestes` absent : à relever, puis la clôture du tour.
   *  MyEdO/game#7420 */
  | { verbe: 'jugerLeTour'; gestes?: readonly import('./justiceDuTour').GesteDeJustice[] }
  /** Ce que rapporte le lieu tenu `lieu` à la clôture du tour (`tourDeCampagne.ts`). MyEdO/game#7431 */
  | { verbe: 'rapporterLeLieu'; lieu: IdDeLieu }
  /** Le rapport du lieu `lieu` à la compagnie `compagnie`, une fois joué ce qu'il lui vaut : ce qu'a reçu le héros `porteur`, qui portait `avant`, et son
   *  partage (`tourDeCampagne.ts`). MyEdO/game#7431 */
  | { verbe: 'direLeRapport'; lieu: IdDeLieu; compagnie: IdDeCompagnie; porteur: string; avant: { argent: number; objets: Readonly<Record<string, number>> } }
  /** Le contrôle dû par les lots `lots` (`CargoLot.uid`) à l'entrée du lieu `lieu` (`controleDeCargaison.ts`). MyEdO/game#7473 */
  | { verbe: 'controlerLaCargaison'; lieu: IdDeLieu; lots: readonly string[] }
  /** L'ouverture de la halle du lieu après le contrôle de la cargaison (`landMarketFlow.ts`). MyEdO/game#7473 */
  | { verbe: 'ouvrirLeMarche' }
  /** La paie de la compagnie au travail `compagnie` après les Tests de Revenus d'une semaine
   *  (`travailDesCompagnies.ts`). MyEdO/game#7147 */
  | { verbe: 'poursuivreLaPaie'; compagnie: string }
  /** L'accueil du groupe dans sa scène, ses PNJ nés (`entreeEnScene.accueillirEnScene`). #7589 */
  | { verbe: 'accueillirEnScene' }
  /** Le combat demandé pendant les naissances de la scène (`confierAuxNaissances`). #7589 */
  | { verbe: 'lancerLeCombat'; rencontre: string; onVictory?: Flow; opts?: Parameters<import('./machinerieDuNoyau').MachinerieDuNoyau['lancerLeCombat']>[2] }
  /** Le plan du héros `heros` suivi, les dés d'un achat en suspens tombés (`delegationDuPlan.ts`) ; `ia` : par le pilote IA ;
   *  `pxSeuls` : sans acheter ses objets. #7589 ; MyEdO/game#7875 */
  | { verbe: 'suivreLePlan'; heros: IdDeMembre; reprise: import('./monde/planDuNiveau').RepriseDuPlan<RaisonDuRefus>; ia?: true; pxSeuls?: true | undefined }
  /** La série d'attaques subies de `op`, son assaillant et le membre du bord nés aux faces `faces` (`combat/enchainement.ts`).
   *  MDG 15 l.161-164, l.176-178 ; #7589 */
  | { verbe: 'commencerLaSerieSubie'; cible: { heros: string } | { poste: MembreDuBord['poste']; id: string }; assaillant: string;
    op: Extract<GameOp, { op: 'attaquesSubies' }>; restantes: number; apresSuite?: Suite; faces: FacesDeNaissance }
  /** Les invoqués `ids` de `invocateur` posés en rencontre, nés aux faces `faces` (`summonFlow.ts`). ZI 13 l.596 ; #7589 */
  | { verbe: 'poserLesInvoques'; invocateur: string; invocation: Extract<GameOp, { op: 'summon' }> | Omit<Extract<GameOp, { op: 'summon' }>, 'op'>; opts: import('./summonFlow').SummonOpts; ids: readonly string[]; dejaDit?: true; faces: FacesDeNaissance }
  /** Le Test opposé du nœud `noeud`, son rival `rival` né aux faces `faces` (`combatEffects.ts`). LDB 12 l.160-166 ; #7589 */
  | { verbe: 'opposerLeRival'; noeud: Extract<Flow, { kind: 'test' }>; label: string; porteur?: PorteurDuFlow; rival: string; faces: FacesDeNaissance }
  /** L'acte `jeu` contre la cible de l'intrigue, sa fiche née aux faces `faces` (`intrigueFlow.ts`). HEPG 51 l.174-219 ; #7589 */
  | { verbe: 'opposerLaCible'; jeu: import('./intrigueFlow').ActeEnJeu; faces: FacesDeNaissance }
  /** Les faces `faces` des fiches des artisans gardées sur leur commande de l'ouvrage `objet`
   *  (`opsDIntermede.commanderUnOuvrage`). ADE II 04 l.83 ; #7589 */
  | { verbe: 'garderLesArtisans'; objet: string; faces: FacesDeNaissance }
  /** La bête née en Personnage une fois ses dés tombés. ADE3 68 l.5-41 ; #7589 */
  | { verbe: 'naitreEnPersonnage'; naissance: NaissanceEnCours; choix: ChoixDeNaissance; faces: FacesDeNaissance }
  | { verbe: 'jeterLActiviteConfiee'; id: string; effet: Extract<Effect, { type: 'confierUneActivite' }>; heroId: string; label: string; malus?: number; faces: FacesDeNaissance }
  /** L'entrée du groupe dans l'embuscade `then`, sa bande tirée au flux `flux` et aux faces `faces` (`travelFlow.ts`).
   *  MyEdO/game#7502 ; #7589 */
  | { verbe: 'entrerDansLEmbuscade'; then: import('./travelFlow').EmbuscadeDeRoute & { route: string }; flux: string; faces: FacesDeNaissance }
  /** L'entrée du héros `id` né de la fiche de créature `fiche` aux faces `faces`, recruté par le siège `siege`
   *  (`partyFlow.recruterLeHeros`). #7589 */
  | { verbe: 'accueillirLaRecrue'; id: string; fiche: import('./creation/engagement').FicheDeCreature; compagnie?: IdDeCompagnie; options: import('./partyFlow').OptionsDeRecrutement; siege: number; faces: FacesDeNaissance }
  /** Ce qui suit une passe de l'opération sur `heroId`, ses Blessures subies (`medicFlow.suivreLaPasse`). LDB 12 l.172 ; RM 31 l.33 */
  | { verbe: 'suivreLaPasse'; heroId: string; minutes: number }
  /** L'opération armée après le Round de sa passe (`medicFlow.poursuivreLOperation`, LDB 12 l.172). */
  | { verbe: 'poursuivreLOperation' }
  /** La file de frappes poursuivie après celle qui a tenu la main (`combat/gratuites.poursuivreLesFrappes`). CRB 035 l.57 ; #7491 */
  | { verbe: 'poursuivreLesFrappes'; file: FileDeFrappes }
  /** Le départ du fuyard `moverId` devant `foeId`, une fois joués les créneaux de sa Fuite, et ses `brises` États Brisés
   *  (`combat/finDeCombat.completeFlee`). CRB 035 l.57 */
  | { verbe: 'completerLaFuite'; moverId: string; foeId: string; brises: number }
  /** Le Rituel `rituel` à l'étape qui suit : un tour de sa boucle, son Test de Focalisation, ou ses
   *  conséquences (`rituelFlow.poursuivreLeRituel`), qui lisent l'`issue` du Test d'Incantation. VDM 02 l.129-141, l.391 */
  | { verbe: 'poursuivreLeRituel'; rituel: RituelEnCours; etape: 'tour' | 'focalisation' | 'echec'; issue?: IssueDeTest }
  /** Le dénouement de la poursuite d'une scène : la rencontre `encounter` s'ouvre aux poursuivis rejoints. LDB 15 l.94 */
  | { verbe: 'ouvrirLaRencontre'; encounter: string; verdict: VerdictDePoursuite }
  /** L'op `summon` hostile que `casterId` a subie hors de la rencontre, une fois son geste résolu (`summonFlow.ts`). LDB 40 l.76, l.87 */
  | { verbe: 'ouvrirLInvocation'; casterId: string; op: import('./summonFlow').Summon; opts: import('../engine/types').PorteeDInvocation }
  /** Le dénouement de la poursuite d'un trajet : `flow` se joue à chaque poursuivi rejoint, son porteur. LSS 35 l.77 */
  | { verbe: 'subirLeRattrapage'; flow: Flow; label: string; verdict: VerdictDePoursuite }
  /** Le dénouement de la poursuite d'un trajet dont la route `route` a son embuscade : elle s'ouvre aux poursuivis
   *  rejoints, et leurs poursuivants (`bande`) y tiennent la place de l'adversaire. LSS 35 l.77 */
  | { verbe: 'rejoindreLEmbuscade'; route: string; bande: Bande; verdict: VerdictDePoursuite }
  /** Le dénouement de la poursuite d'un camp qui a fui le combat (`poursuiteDuCombat.ts`). LDB 15 l.94 ; AA 10 l.422-434 */
  | { verbe: 'reprendreLeCombat'; verdict: VerdictDePoursuite }
  /** Le dénouement de la poursuite d'un recherché sommé en vain (`chasse.jugerLaTraque`). DSLF 104 l.17 */
  | { verbe: 'jugerLaTraque'; chasseur: IdDeCompagnie; objectif: string; verdict: VerdictDePoursuite }
  /** Ce que la Langue de `attackerId` fait de `cibleId` une fois la traction jouée (`combat/gratuites.acheverLaTraction`). LDB 85 l.213 ;
   *  CRB 115 l.328 */
  | { verbe: 'acheverLaTraction'; attackerId: string; cibleId: string; def: ManeuverDef }
  /** La poursuite des adversaires en fuite, que le groupe a choisie (`poursuiteDuCombat.ts`). LDB 15 l.88 */
  | { verbe: 'poursuivreLesFuyards' }
  /** La Fuite de `moverId` devant `foeId`, qui a choisi de le frapper ou d'y renoncer (`poursuiteDuCombat.ts`). AA 10 l.434 */
  | { verbe: 'jouerLaFuite'; moverId: string; foeId: string; issue: IssueDuCoupDeFuite }
  | {
    verbe: 'reprendreLaNuit'; p: import('./restFlow').PendingRest; nightsLeft: number;
    extraContagion: import('./contagion').ContagionSpec[]; reprise?: import('./restFlow').RepriseDeLaNuitReglee;
  }
  | { verbe: 'reprendreLeRepos'; reprise: import('./restFlow').RepriseDuRepos }
  | { verbe: 'terminerLInterlude'; suite: import('./interludeFlow').SuiteDuReposDInterlude }
  /** Le Test de la Compétence `teste` joué sur la coque `coqueId`, que son dé `roll` éprouve au moteur (`critiqueDeNavire.ts`).
   *  MDG 12 l.315 ; MSRC 12 l.255 */
  | { verbe: 'eprouverLeMoteur'; coqueId: string; teste: RefDesignee; reussi: boolean; sl: number; roll: number }
  /** L'épreuve `test` d'un coup à plusieurs `victimes`, une fois tombés les dés de ses Dégâts (`problemeDeVehicule.ts`).
   *  SWC 05 l.95, l.173-174 */
  | { verbe: 'eprouverLesVictimes'; id: string; victimes: string[]; test: import('../engine/flowCore').FlowTestNode; ctx: OpsCtxPorte; horsOrdres?: true }
  /** Un coup a brisé en marche le véhicule `coqueId` : qui le conduit l'éprouve (`problemeDeVehicule.ts`). SWC 05 l.55 ;
   *  EDOC 07 l.334 */
  | { verbe: 'eprouverLaConduite'; coqueId: string }
  /** La manche que l'équipage joue contre les États de la coque `meta.hullId`, en voyage (`combat/`). MDG 13 l.672-676 ;
   *  MDG 12 l.331-350 */
  | { verbe: 'secourirLaCoque'; meta: CascadeStepMeta }
  /** Le reste du jour en mer, après la Progression et la panne qu'elle a causée (`seaVoyageFlow.ts`). MDG 12 l.315 */
  | { verbe: 'poursuivreLeJourEnMer' }
  /** La tranche de vol que les Critiques d'un « Tenir l'air » raté ont suspendue (`airVoyageFlow.ts`). EER 014 l.29 */
  | { verbe: 'poursuivreLeVol' }
  /** Le héros `heroId`, tel que la partie vient de l'écrire, porté au roster de l'hôte (`plateforme.persisterLeHeros`). */
  | { verbe: 'persisterLeHeros'; heroId: string }
  /** L'eau, l'horloge et l'accostage de la traversée rapide, après son palier (`seaVoyageFlow.ts`). MDG 15 l.21-37 */
  | { verbe: 'acheverLeVoyageRapide' }
  /** La nuit en mer après les dés de l'infestation (`seaVoyageFlow.ts`). MDG 15 l.145 */
  | { verbe: 'passerLaNuitEnMer' }
  /** Suite du pas maritime déjà écoulé. */
  | { verbe: 'reprendreLeTempsEnMer'; borneDuPas: number; minutes: number; reste: 'horloge' | 'entretien' }
  /** Écran de victoire (`finalizeBattle`), POSÉ après le dé : il ne doit pas s'ouvrir devant lui, et
   *  ses deltas de PX/bourse se LISENT après l'encaissement — d'où les bornes AVANT (PX de chaque héros, bourse), pas un total. */
  | { verbe: 'ouvrirEcranDeVictoire'; ecran: Omit<PendingVictory, 'xp' | 'gold'>; xpAvant: Readonly<Record<string, number>>; laitonAvant: number }
  /** Dénouement d'une séquence allée au bout sous un geste hors cascade ouvert (`dispatchCascadeDone`), joué à sa
   *  fermeture. #5640 */
  | { verbe: 'denouerLaSequence'; done: PendingCascade }
  /** Reprise du pilote immédiat que le geste hors cascade ouvert par une de ses étapes a arrêté (`reprendreLePilote`),
   *  jouée à sa fermeture. #6173 */
  | { verbe: 'reprendreLePilote'; sequence: SequenceDuPilote }
  /** Teardown de fin de combat : reprise de la bataille de masse puis de la séquence parquée. */
  | { verbe: 'teardownDeVictoire'; kills: number; batailleDeMasse: boolean }
  /** Reste d'un lot d'Effets d'auteur, rejoué par le walker de SCÈNE (`runFlow`). */
  | { verbe: 'reprendreFlow'; flow: Flow; label?: string; porteur?: PorteurDuFlow; issue?: IssueDeTest }
  /** L'Activité `activite` du héros `heroId` reprise sur sa cible une fois le prix de son tuteur lié
   *  (`interludeFlow.prendreLeTuteur`). LDB 23 l.66-72, l.132-136 ; CRB 048 l.214-226 */
  | { verbe: 'reprendreAvecLeTuteur'; heroId: IdDeHeros; activite: IdDActivite; cible: { talent: IdDeTalentAApprendre } | { entrainement: IdDEntrainement }; prix: Prix; label: string }
  /** Les Revenus `activite` du héros `heroId` repris une fois joué ce que sa carrière place avant eux
   *  (`interludeFlow.prendreApresLeTirage`). Salzenmund 71 l.69 */
  | { verbe: 'reprendreLesRevenus'; heroId: IdDeHeros; activite: IdDActivite }
  /** L'usage d'un produit par `heroId`, joué une fois sa durée `duree`, en minutes, liée (`consumableFlow.jouerLUsage`).
   *  LDB 71 l.20-35 ; LDB 72 l.22-30 */
  | { verbe: 'jouerLUsage'; heroId: string; flow: import('../engine/flowCore').Flow; duree?: FormuleLiee; label: string; source?: EffectSource; issue?: IssueDeTest }
  /** La peine que garde le membre rééduqué de `heroId`, posée une fois sa durée `duree`, en minutes, liée (`medicFlow.ts`).
   *  LDB 18 l.120, l.179 */
  | { verbe: 'poserLaPeineDeReeducation'; heroId: string; ops: GameOp[]; critiqueId?: string; regenerable?: string; duree: FormuleLiee; label: string }
  /** L'enfant de `mere` et `pere` naît, conçu pour le terme `terme`, une fois sa pièce tombée : `sexe` 1, fille ; 2, fils
   *  (`noyau/enfants.ts`). LDB 43 l.50 */
  | { verbe: 'naitre'; naissance: NaissanceAVenir; terme: number; sexe: FormuleLiee; label: string }
  /** Les jours `duree` d'un travail fini au chantier, au moins un, passés une fois liés (`seaVoyageFlow.ts`).
   *  MDG 15 l.254 ; MDG 12 l.232, l.295 */
  | { verbe: 'passerLesTravaux'; duree: FormuleLiee; label: string }
  /** La suite de la chaîne de Conduite d'attelage du jour, après les dés d'un Problème de véhicule (`travelFlow.ts`).
   *  EDOC 07 l.266-286 */
  | { verbe: 'cloreLePasDeCourse'; journee: { km: number; hours: number } }
  /** Le jour du véhicule à machine continue derrière un incident (`machineEnRoute.ts`). EW 17 */
  | { verbe: 'poursuivreLaMarche'; marche: import('./machineEnRoute').MarcheALaMachine }
  /** Ce que le véhicule du cocher `cocher` et ses passagers deviennent dans la poursuite, après les dés de son Problème
   *  (`poursuiteComplexe.ts`). EDOC 07 l.266-286 */
  | { verbe: 'suivreLAttelage'; cocher: string }
  /** La fin d'une fouille après les dés de son butin (`sites.ts`). Lustria 84 l.44-51 */
  | ({ verbe: 'finirLaFouille' } & import('./sites').FouilleAFinir)
  /** L'événement de port dont l'heure est venue (`seaVoyageFlow.jouerLEvenementDePort`). MDG 15 l.129 */
  | ({ verbe: 'evenementDePort' } & EvenementDePort)
  /** Suite d'un événement à liaison d'équipage (`seaVoyageFlow.jouerLEvenementDePort`), jouée après le retrait des
   *  marins : ses retours `{tire: cle}` deviennent les postes perdus depuis les registres `avant` le retrait.
   *  MDG 15 l.245 */
  | { verbe: 'ramenerLesMarins'; cle: string; suite: Flow; avant: Pick<CampaignVessel, RegistreDuBord>; label: string }
  /** Reste d'une pile de Flow d'effet déclenché, rejoué par le walker de COMBAT (`runCombatFlow`) sur
   *  sa cible et avec le contexte porté de sa pile, celui de ses frappes accordées compris. */
  | { verbe: 'reprendreFlowDeCombat'; flow: Flow; cibleId: string; ctx: OpsCtxPorte; label: string; freeAttack?: FreeAttackFreeze | FrappesDeManoeuvre }
  /** Le contrecoup tiré au Tableau d'Incantation Imparfaite, dénoué une fois liés la durée et le rayon de sa rangée
   *  (`combat/enchainement.denouerLeContrecoup`). CRB 070 l.177, l.196 */
  | { verbe: 'denouerLeContrecoup'; contrecoup: PendingMiscastStep; resultat: MiscastResult; label: string }
  /** CRB 038 l.72+76. Les PB supplémentaires et le solde de la Blessure suivent ses Tests ; `magique` : le coup l'est
   *  (`vientDeMagie`, VDM 13 l.514). */
  | { verbe: 'cloreLeCritique'; cibleId: string; critiqueId: string; regenerable?: string; auteurId: string | null; label: string; location: HitLocation; pertes: GameOp[]; rechute?: number; magique?: true; typesDesDegats?: readonly string[] }
  /** La cible d'une série d'attaques subies rendue à son hôte après les Tests de sa fin (`combat/attaque.sortirDeLaSerieSubie`).
   *  LDB 18 l.171 */
  | { verbe: 'sortirDeLaSerieSubie' }
  /** Après-coup d'un coup appliqué (`combat/enchainement.jouerLApresCoup`), confié à l'étape que son application a poussée
   *  et qui attend (`combat/enchainement.applyAttackResult`). */
  | { verbe: 'apresCoup'; queue: QueueDuCoup }
  /** Fin de la touche d'une manœuvre dont un dé fait attendre les effets, `avant` : les Blessures et l'État Empêtré de la
   *  cible avant eux (`combatManeuvers.ts`). LDB 85 l.170 */
  | { verbe: 'acheverLaManoeuvre'; touche: ToucheDeManoeuvre; avant: { pb: number; empetre: number } }
  /** Les Blessures que la coque a perdues depuis `avant` comptent comme Usure (`seaVoyageFlow.ts`). MDG 15 l.159 */
  | { verbe: 'compterLUsure'; avant: number }
  /** Les Traits et les Talents que la frappe nue de `frappeurs` faisait taire jouent à nouveau (`combat/deplacement.taireLesDons`). TOS 28 l.73 */
  | { verbe: 'rendreLesDons'; frappeurs: string[] };

/** Les `nombre` Particularités qu'une étude ratée fait soupçonner à tort à l'objet `objet`, dont `soupcons` déjà désignées.
 *  ADE II 04 l.51-52 */
export interface SoupconDObjet { objet: string; activite?: EffectSource; nombre: number; soupcons: string[] }

/** Une clôture dont les valeurs se lient à la porte avant qu'elle se joue (`combatEffects.lierLaSuite`), libellée. */
export type ClotureALier = Extract<Cloture, { verbe: 'reprendreFlow' | 'reprendreFlowDeCombat' | 'reprendreAvecLeTuteur' | 'jouerLUsage' | 'poserLaPeineDeReeducation' | 'denouerLeContrecoup' | 'passerLesTravaux' | 'naitre' }> & { label: string };

/**
 * CONTEXTE d'une feuille d'ops PORTÉ jusqu'à sa reprise (#1508, #2689) — la partition TOTALE d'`OpsCtx`
 * (`engine/ops`) : la part GELÉE voyage telle quelle (`gelerOpsCtx`), les Combattants par ID, le reste
 * se rebâtit (`combatEffects.ctxRepris`).
 */
export interface OpsCtxPorte {
  gele: OpsCtxGele;
  casterId?: string;
  victimeId?: string;
  /** Le contexte crédite la réserve ADVERSE du porteur `casterId` (`OpsCtx.onOpposingAdvantage`). */
  creditAdverse?: true;
  hullId?: string;
  crewIds?: string[];
}

/**
 * SUITE confiée au porteur qui tient la main (#2689) : une liste ORDONNÉE de clôtures, rejouée dans
 * l'ordre de la confidence (`combatEffects.confierLaSuite`, `jouerLesClotures`).
 */
export type Suite = Cloture[];

/** Le RÉFÉRENT des Formules d'une étape : celui de son contexte porté (étape mono), sinon `casterId`
 *  (bande). */
export function referentDeLEtape(step: Pick<CascadeStep, 'meta'>): string | undefined {
  return step.meta?.opsDeCtx?.casterId ?? (typeof step.meta?.casterId === 'string' ? step.meta.casterId : undefined);
}

type IdentitesDuChoix = { sceneId: string | null; ids: string[] };

/** ADE II 04 l.278 */
export interface MunitionPerdue { objet: ItemInstance; pos: Pt }

/** Ce qui tombe à la case d'arrivée d'une Dispersion (`combat/crochets.ouvrirLaDispersion`) : l'objet d'une arme de jet ratée,
 *  déjà lâché par son lanceur ; l'objet qu'un désarmement a fait lâcher ; un corps qu'un effet déplace ; ou la munition larguée,
 *  qui explose. LDB 14 l.142-151 ; CRB 021 l.195 ; DPG 27 l.115-117 */
export type ChuteDispersee =
  | { genre: 'armeLancee'; attaquantId: string; cibleId: string; arme: Weapon; objet?: ItemInstance }
  | { genre: 'armeDesarmee'; objet: ItemInstance }
  /** L'impact différé d'un Projectile magique : la zone qui l'attend (`BattleZone.id`). CRB 071 l.239 */
  | { genre: 'impact'; zoneId: string }
  /** Le combattant sous qui une téléportation surgit. CRB 071 l.319 */
  | { genre: 'eruption'; occupantId: string; teleportation: Teleportation }
  /** Le combattant qu'un effet fait errer (op `tourImpose`). VDM 08 l.345 */
  | { genre: 'errance'; marcheurId: string }
  | { genre: 'explosion' } & SouffleAuPoint;

/** Le souffle de la pièce `arme` sur une case : ses Dégâts, le jet qui la porte et son issue, le lieu touché, la distance de son tir en
 *  cases ; `margin`, le DR du tir qui touche ; `rebond`, il est le second. LDB 62 l.254 ; DPG 27 l.117 */
export interface SouffleAuPoint { passe: LaissezPasser; attaquantId: string; distanceTiles: number; arme: Weapon; degats: number; jet: JetPourToucher; issue: IssueDeTest; lieu: HitLocation; margin?: number; rebond?: true }

/** La Dispersion en attente de ses dés : le lanceur et la cible, les dés de distance et leur unité, le plafond de la
 *  distance en mètres, la direction déjà tombée ou choisie, la distance choisie en `unite`, et ce qui tombe à l'arrivée.
 *  LDB 14 l.142-151 ; CRB 036 l.257-259 ; LDB 10 l.306 */
export interface DispersionDifferee {
  depuis: Pt;
  vers: Pt;
  distance: DiceSpec;
  unite: 'm' | 'pieds';
  plafondM?: number;
  direction?: number;
  distancePosee?: number;
  chute: ChuteDispersee;
}

/** Le désarmement dont l'attaquant décide l'issue : la saisie en l'air (étape `saisieEnLAir`), ou, au Désarmer, la marge
 *  du Test opposé gagné et la distance déjà choisie (étapes `issueDuDesarmer`, `directionDuDesarmer`). CRB 021 l.195 ;
 *  LDB 10 l.306 */
export interface DesarmementEnSuspens {
  attaquantId: string;
  porteurId: string;
  arme: Weapon;
  marge?: number;
  distance?: number;
}

/** Le geste qu'une étape retient et rejoue par son verbe : celui du joueur, ou un commit de clic de la machinerie. */
export interface GesteRetenu {
  verbe: keyof import('./actionsDuNoyau').ActionsDuNoyau | keyof import('./machinerieDuNoyau').MachinerieDuNoyau;
  args: import('./etat').ValeurJson[];
}

/** La Qualité `id` de l'objet `uid`, de Cible `arg`. DPG 34 l.53 */
export interface CibleARenommer { uid: string; id: string; arg: string }
/** Les individus qu'un flux fait naître hors de toute scène, chacun à l'id que sa fiche portera, un PNJ (`porteur`), celui
 *  d'un preset du narratif (`preset`, `pnjAuPreset`) ou un engagé (`engage`, `ficheDeLEngage`), la compagnie `compagnie`
 *  qui tient leurs dés (absente : le monde), et la suite `suite` du flux, qui reçoit leurs faces tombées quand leur
 *  séquence attend un siège. `sansBourse` : l'argent ne se tire pas avec la fiche (`spawnEnemy`). #7589 */
export type SujetIndividus = { individus: readonly ({ id: string } & ({ porteur: PorteurDeFiche; sansBourse?: true; ajoutes?: import('../engine/statEntry').TraitsDesignes } | { preset: string } | { engage: import('./creation/engagement').FicheDeCreature }))[]; compagnie?: IdDeCompagnie; suite?: SuiteDeNaissance };
/** La bande qu'une embuscade tire des dangers de la route `route` (`dangersDeLaRoute`), au flux `flux`, et la suite `suite`
 *  du voyage, qui reçoit ses faces tombées. MyEdO/game#7502 ; #7589 */
export type SujetBande = { route: string; flux: string; suite?: SuiteDeNaissance };
/** La bête `naissance.bete` qui naît en Personnage aux `choix`, et la suite `suite` du lien, qui reçoit ses faces tombées.
 *  ADE3 68 l.5-41 ; #7589 */
export type SujetFamilier = { naissance: NaissanceEnCours; choix: ChoixDeNaissance; suite?: SuiteDeNaissance };
/** La suite d'une naissance avant que ses dés ne tombent. #7589 */
export type SuiteDeNaissance = Cloture extends infer C ? C extends { faces: FacesDeNaissance } ? Omit<C, 'faces'> : never : never;
/** Ce qui naît : le PNJ `entite` de la scène `sceneId`, la bête ou le serviteur possédé `bete`, les individus d'un flux, la bande d'une
 *  embuscade, ou une bête en Personnage. #7589 */
export type SujetDeNaissance = { sceneId: string; entite: string } | { bete: string } | SujetIndividus | SujetBande | SujetFamilier;
/** Un dé de la naissance d'un sujet, et la face `graine` de sa graine. #7589 */
export type DeDeNaissance = SujetDeNaissance & { graine: number };

/** Le sous-Flow qu'un auteur joue contre chacun des adversaires `choisis`, `reste` à désigner, l'étape en cours comprise ;
 *  `facultatif` : il peut n'en désigner aucun autre. HEPG 30 ; TOS 28 l.180 ;
 *  TOS 29 */
type DesignationEnCours = { faire: Flow; choisis: string[]; reste: number; facultatif?: true };
/** L'option de création dont l'étape tire l'accès ou la mutation, et la rangée vécue dont elle tire la Carrière.
 *  HEPG 19 l.13, l.27 ; HEPG 20 l.9 */
type OptionAuJet = { id: string; rangee?: string };
/** Le lancer garanti d'un Sort qu'un de ses dés fait attendre (`deDuSort`), ceux déjà tombés compris. */
export type SortGaranti = { casterId: string; targetId: string; spellId: string; des?: DesDuSort };

/** L'engin que mène un Test de Conduite et ceux qu'il traverse, dans l'ordre de sa route. EW 18 l.37 */
interface EperonnageEnRoute { coqueId: string; corps: string[] }

/** Le décor qui surgit ailleurs, et les écarts en cases où il tient. VDM 08 l.403 */
interface ArriveeDuDecor { decorId: string; source: string; ecarts: [dx: number, dy: number][]; dx?: number }

/** Paramètres SÉRIALISABLES de la conséquence d'une étape (jamais de closure — coop : le pending est
 *  snapshoté/transmis). Index primitif (`days`/`count`/`severity`/… lus par `String()`/`Number()`) +
 *  deux Flows OPTIONNELS pour l'étape GÉNÉRIQUE `testDeclenche` (la conséquence `onSuccess`/`onFail`
 *  voyage dans le `meta`, exécutée par l'applier — un Flow est pur-donnée, donc sérialisable). */
export interface CascadeStepMeta {
  /** Un type par ligne, triés au nom. #5041 */
  [key: string]:
    | { spellId: string; supportUid?: string }
    | EchecDuTestDAgir
    | import('./embuscade').ActeDEmbuscade
    | readonly { naturel: number; effectif: number }[]
    | import('./chasse').ActeDeTraque
    | import('./intrigueFlow').ActeEnJeu
    | ArriveeDuDecor
    | BladeTrapFreeze
    | ActeReconnu
    | boolean
    | ChargeDeChoc
    | import('./recolte').Chasse
    | ChuteVolontaire
    | CibleARenommer
    | CiblesAcquises
    | import('../engine/types').TransmetteurDeMaladie | import('./verdictsDInterlude').CibleDeDressage
    | Cloture[]
    | ColonnesDeMutation
    | CoupALocaliser
    | CoupRetenu
    | { compagnie: IdDeCompagnie; proie: IdDeCompagnie }
    | CritiqueSansTouche
    | CritiqueDeStructureDu
    | CoutChiffre
    | readonly DeclarationDeContreSort[]
    | DeDeNaissance
    | DesarmementEnSuspens
    | DesignationEnCours
    | DispersionDifferee
    | [import('./combatEffects').EffetATirer]
    | EffectSource
    | EtapeDeVortex
    | EperonnageEnRoute
    | import('./recolte').EtatDeRecolte
    | Pick<import('./sites').EtatDuSite, 'closes' | 'vague' | 'voieLibre' | 'jour'>
    | Extract<Effect, { type: 'confierUneActivite' | 'seFaireAider' }>
    | Extract<Effect, { type: 'engendrer' }>
    | import('./critiqueDeNavire').FileDeCritiques
    | import('./incendieDeCoque').Incendie
    | import('./combatArea').SouffleDeCoque
    | Flow
    | FileDeFrappes['frappes'][number]
    | FreeAttackFreeze
    | GainPare
    | Pick<FreeAttackFreeze, 'key'>
    | import('./gainDesRevenus').GainATirer
    | readonly import('./etatsDesLieux').FretDuPrix[]
    | GameOp[]
    | GesteRetenu
    | import('./reparationEnRoute').GesteDeReparation
    | IdentitesDuChoix
    | import('./combatManeuvers').IntimidationEngagee
    | IssueDeTest
    | import('../engine/rest').JourneeVecue
    | LigneDeDR[]
    | ManeuverDefenseFreeze
    | ToucheDuJet
    | ModLine[]
    | MunitionPerdue
    | NaissanceEnCours
    | number
    | OpposedFreeze
    | PendingAmorti
    | OpsCtxPorte
    | LancerRetenu
    | readonly import('./noeudDeChoix').OptionPortee[]
    | PendingCast
    | PendingHeal
    | IllusionDeCritique
    | PendingSurgery
    | PorteurDuFlow
    | PosteDuBord
    | QueueDuCoup
    | OptionAuJet
    | Readonly<Record<string, number>>
    | import('../engine/contacts').RefDeContact
    | import('../data/schemas/grammaire/lieu').RefDeLieu
    | RenvoiDuCoup
    | RepartitionEnCours
    | import('./restFlow').RepriseDuRepos
    | RituelEnCours
    | import('./rumeursDeCommerce').RumeurATirer
    | SortGaranti
    | SouffleDeSort
    | (SoupconDObjet & { parmi: string[] })
    | string
    | string[]
    | [import('../data/schemas/grammaire/reference').TrappingRef]
    | readonly (readonly string[])[]
    | import('./combatEffects').TestSocialEnAttente
    | TirAuHasardDu
    | TirsDeBordee
    | [import('../engine/flowCore').TriggeredEffect]
    | import('../engine/croissances').OrigineDAmenagement
    | undefined;
  /** Le lancer garanti qui attend le dé de la durée de son Sort. */
  sortGaranti?: SortGaranti;
  /** Le Test ne coûte aucune Action à qui le tente. HEPG 42 l.151 */
  sansAction?: true;
  /** La clé du dé que tire l'étape `deDuSort` (`DesDuSort`). */
  cleDuDe?: string;
  /** La jauge (id) et son facteur (id) que tire l'étape `echeance-de-jauge`, ou celle d'un facteur du bord. MDG 14 l.143 ; SWC 03 l.418 */
  jaugeRecalculee?: string;
  facteurDeJauge?: string;
  /** L'échéance de ce recalcul, et la somme de ses facteurs sans dé. MDG 14 l.143 */
  echeanceDuRecalcul?: number;
  acquisDuRecalcul?: number;
  /** Le temps d'une maladie que tire l'étape `temps-de-maladie`. LDB 20 l.10-14 */
  tempsDe?: import('../engine/disease').TempsDu['sur'];
  /** Ce que la règle qui impose la Blessure critique ajoute au jet de son tableau. AA 12 l.57 */
  severite?: number;
  /** La Blessure critique que la règle nomme, sans jet. AA 10 l.397 */
  entree?: string;
  /** La Blessure critique ne brise aucun os. PDTC 27 l.113 */
  sansFracture?: true;
  /** La Blessure critique n'est qu'une illusion. RM 48 l.403-405 */
  illusion?: IllusionDeCritique;
  /** La mise de chaque payeur du Commerce d'opportunité, sous de cuivre. MDG 15 l.276 */
  mises?: Readonly<Record<string, number>>;
  /** DÉCLARE que cette étape fait ATTENDRE sa conséquence à un jet ou à un choix (#1508, #4011) : le lot, la pile,
   *  le coup ou l'étape dont l'application l'a poussée lui confie SA SUITE (`apresSuite`) au lieu de continuer
   *  par-dessus. Posé par les mints (`operationsDe`, les dés de monde de `pousserUnDeDuMonde`, `chuteDe`, `nombreDAttaquesSubies`, `ciblesDeLEffet`, `testDeclenche`,
   *  `choixDeclenche`, `personneChoisie`, `cibleRepartie`, `piegeALame`, `crochetDeLaFrayeur`) ; lu par les walkers de Flow, `combat/enchainement.applyAttackResult`
   *  et `cascade.commitStep` (`combatEffects.comptePorteursDeSuite`), qui n'ont ainsi aucune liste de `kind` à tenir —
   *  un kind de plus déclare le même champ et il est servi. */
  differeLaSuite?: boolean;
  /** La saison d'Étape (`weather.json › seasons[]`) dont l'étape `etape-meteo` tire la table, relue par son applier. EDOC 08 l.50, l.92 */
  saison?: SaisonDeMeteo['id'];
  /** Le temps de l'Étape dont l'étape joue l'épreuve (`etapeEpreuve`). EDOC 08 l.86 */
  temps?: Weather;
  /** Le facteur environnemental de la bataille que joue l'étape. ADE II 08 l.315-316 */
  alea?: string;
  /** La température (`weather.json › temperatures[]`) qui impose le Test d'Exposition de l'étape, dont un échec joue la
   *  suite (`appliquerLEchecDExposition`). EDOC 08 l.90, l.92 ; LDB 18 l.328 */
  temperature?: Id<'temperature'>;
  /** Le Rituel dont l'étape pose un choix (`rituelFlow.ts`). VDM 02 l.129-141 */
  rituel?: RituelEnCours;
  /** La naissance dont l'étape pose un choix (`lienDeLaBete.ts`). ADE3 68 l.33-41 */
  naissance?: NaissanceEnCours;
  /** Le volet de l'échec d'Exposition que joue le dé de l'étape `expositionDe` (`appliquerLeDeDExposition`), et les
   *  minutes déjà écoulées depuis cet échec. LDB 18 l.330, l.334 */
  volet?: import('../engine/exposure').ExposureKind;
  minutesEcoulees?: number;
  /** La privation que joue le dé de l'étape `privationDe` (`appliquerLeDeDePrivation`) : le besoin, les jours imposés
   *  restants, celui-ci compris (0 pour un Test raté), et l'Endurance que l'affamé tombé à zéro perd. LDB 18 l.340, l.342 ;
   *  CRB 037 l.65-67 */
  besoin?: import('../engine/provisions').Besoin;
  joursImposes?: number;
  enduranceEnJeu?: true;
  /** CRB 021 l.203 */
  defuntId?: string;
  /** Les Ambitions accomplies dont l'étape `choixDeRetraite` tranche la paie. LDB 05 l.797-800, l.839-842 */
  ambitionIds?: string[];
  /** LDB 14 l.142-151 ; CRB 021 l.195 */
  dispersion?: DispersionDifferee;
  /** VDM 02 l.78-97 */
  vortex?: EtapeDeVortex;
  /** La zone du tourbillon où est le navire `hullId`. MDG 13 l.514-537 */
  zoneId?: string;
  /** CRB 021 l.195 */
  desarmement?: DesarmementEnSuspens;
  /** Le décor ou le bâtiment qui surgit ailleurs hors combat, les écarts en cases où il tient, celui d'Est en Ouest une fois retenu. VDM 08 l.403 */
  arriveeDuDecor?: ArriveeDuDecor;
  /** La Qualité dont l'étape renomme la Cible. DPG 34 l.53 */
  cibleARenommer?: CibleARenommer;
  /** La zone dont l'étape guide l'impact (`BattleZone.id`). CRB 071 l.237-239 */
  zoneDImpact?: string;
  /** La queue du coup dont l'étape tire le nombre de projectiles de la volée, ou choisit la cible du suivant. ADE II 04 l.287 */
  volee?: QueueDuCoup;
  /** La queue du coup dont l'étape tire le jet de la 2ᵉ frappe. LDB 10 l.773 */
  secondeFrappe?: QueueDuCoup;
  /** La bordée dont l'étape tire le dé de la première pièce. MDG 14 l.128 */
  bordee?: TirsDeBordee;
  /** Le Critique que l'étape tire sur la Structure. AA 10 l.112-127 */
  critiqueDeStructure?: CritiqueDeStructureDu;
  /** Le tir dont le dé `victimeDuTir` désigne la victime. LDB 14 l.106, l.116 ; CRB 036 l.203 */
  tirAuHasard?: TirAuHasardDu;
  /** La Charge que l'étape fait attendre : renverser ou écarter, la réponse d'une créature, la cible au bout. AA 09 l.86-90 */
  chargeDeChoc?: ChargeDeChoc;
  /** La munition magique qui a manqué sa cible, et la case où elle tombe si l'étape la retrouve. ADE II 04 l.278 */
  munitionPerdue?: MunitionPerdue;
  /** LDB 18 l.53 ; AA 07 l.32 */
  coupALocaliser?: CoupALocaliser;
  /** LDB 14 l.3 ; LDB 46 l.30 */
  critiqueSansTouche?: CritiqueSansTouche;
  /** La file dont l'étape tire un dé. MDG 13 l.664 */
  critiquesDeNavire?: import('./critiqueDeNavire').FileDeCritiques;
  /** Le Critique, par sa clé, dont l'étape tire le risque de la montée. MDG 13 l.709 */
  critiqueDeLaMontee?: string;
  /** Le feu dont l'étape tire un dé. MDG 13 l.590-601 */
  incendie?: import('./incendieDeCoque').Incendie;
  /** Ce que répare le Test de l'étape. EER 014 l.115 ; DPG 28 l.25 */
  reparation?: import('./reparationEnRoute').GesteDeReparation;
  /** Le choix de réparer se tient avant la Progression du jour en mer, qui le suit. MDG 13 l.692 */
  duJour?: true;
  /** Le jet d'un Round écoulé hors bataille : le Round suivant suit de lui-même (`secourirAuRound`). MDG 13 l.670-692 */
  auRound?: true;
  /** Combien de membres du bord la rangée du monde représente : ce que leur Test ôte se compte pour chacun. MDG 14 l.39 */
  hommes?: number;
  /** Le repérage réussi répare à l'heure, sans Test étendu. MDG 13 l.692, l.709 */
  aLHeure?: true;
  /** L'Explosion que les Tests de l'étape évitent. EER 014 l.85 */
  souffleDeCoque?: import('./combatArea').SouffleDeCoque;
  /** L'exposition que le d100 de l'étape décide. LDB 66 l.5 ; ACE 04 l.247 */
  expositionDue?: import('./contagion').ContagionSpec;
  /** LDB 47 l.509 ; LDB 51 l.17 */
  souffleDeSort?: SouffleDeSort;
  /** VDM 11 l.288 */
  amortiDuCoup?: PendingAmorti;
  renvoiDuCoup?: RenvoiDuCoup;
  /** Le coup que l'étape retient, et la main gatée qu'elle teste : ce qui suit le coup attend son issue, comme sous
   *  `differeLaSuite`. LDB 41 l.76, l.142 ; AA 07 l.117 */
  coupRetenu?: CoupRetenu;
  /** Le Sort que le Test de l'étape `protection` retient, repris réussi ; `enZone`, l'incantation figée qui couvre `adversaire`, que
   *  l'issue y compte ou non (`PendingCast.gardes`). TOS 28 l.13, l.190 */
  sortRetenu?: { spellId: string; supportUid?: string; libre?: true; enZone?: true };
  /** Ce que l'échec de l'étape `protection` ou `testDAgir` applique à qui se teste, et l'entité qui l'exige. TOS 28 l.13, l.89 */
  echec?: EchecDuTestDAgir;
  /** L'option de Surincantation que tranche le Test de l'étape `epreuveDOption` (`CleDOption`). HEPG 42 l.247 */
  optionDuSort?: string;
  /** L'incantation que retient l'étape (`noyau/contactDuSort.ts`), et la cible qu'elle tranche. LDB 46 l.105 ; CRB 071 l.65, l.444 */
  lancerRetenu?: LancerRetenu;
  cibleDuSort?: string;
  /** L'arme (`Weapon.uid`) qui prolonge ce contact ; absente : la main. VDM 02 l.103 */
  armeDuContact?: string;
  mainGatee?: Main;
  /** L'arme que le Test de l'étape pointe, et ce que chaque DR d'échec retire à son tir. DPG 27 l.133 */
  armePointee?: string;
  malusParDR?: number;
  /** L'uid de la séquelle dont l'étape tire l'échéance (`Trauma.joursDus`). LDB 18 l.180, l.202 */
  sequelleUid?: string;
  /** Le rang, dans les jets de carrière du brouillon, du jet dont l'étape tire le second lancer. AA 02 l.109-113 */
  jetDeCarriere?: number;
  optionDeCreation?: OptionAuJet;
  /** La demeure céleste (`id`) dont l'étape tire le signe. ADE II 03 l.514 */
  demeure?: string;
  /** Le jet du Tableau des Signes astrologiques dont l'étape tire le sous-tirage. ADE II 03 l.63 */
  jetDuSigne?: number;
  /** Le tirage de Talent d'espèce dont l'étape tombe le jet. LDB 05 l.484 */
  tirageDeTalent?: import('../engine/adresseDeCreation').AdresseDeCreation;
  /** Le Talent du brouillon dont l'étape tire la spécialisation. LDB 10 l.17 */
  specialisationDe?: 'talentDeCarriere' | import('../engine/adresseDeCreation').AdresseDeCreation;
  /** La dotation du brouillon dont l'étape tire les dés. LDB 05 l.552 */
  jetDeDotation?: import('../engine/adresseDeCreation').AdresseDeCreation;
  /** La dotation du héros engagé dont l'étape jette un dé (`partyFlow.ts`). LDB 05 l.552, l.574 */
  dotationDeLEngage?: [import('../data/schemas/grammaire/reference').TrappingRef];
  /** La levée dont l'étape tire le lieu où elle se cache (`tourDeCampagne.ts`). MyEdO/game#7467 */
  leveeCachee?: [Extract<Cloture, { verbe: 'leverDesCompagnies' }>];
  /** Le plan de carrière que l'étape reprend à la chute de son dé, dont `opsDeCle` est la clé (`delegationDuPlan.ts`).
   *  #7589 */
  planSuivi?: [Extract<Cloture, { verbe: 'suivreLePlan' }>];
  /** Le jet du plan de carrière du brouillon que l'étape tire (`CreatorDraft.desDuPlan`). #7589 */
  jetDuPlan?: string;
  /** Le dé de naissance que l'étape tire (`naissances.ts`). #7589 */
  deDeNaissance?: DeDeNaissance;
  /** Le trait du physique du brouillon dont l'étape tire les dés. LDB 05 l.701-768 */
  traitDuPhysique?: keyof import('../engine/creation').JetsDuPhysique;
  /** L'op dont l'étape choisit l'objet. LSS 41 l.113 */
  reparerUnObjet?: [Extract<GameOp, { op: 'reparerUnObjet' }>];
  /** La table et le jet d'intermède tombés dont l'étape offre l'inversion. Lustria 86 l.100 */
  tableDInterlude?: string;
  jetDInterlude?: number;
  /** La colonne de la table de chaque nature que désigne le dé de la mutation à l'entrée d'un Niveau. EDOC 13 l.143 */
  colonnes?: ColonnesDeMutation;
  /** L'effondrement en cours (`noyau/integrite.ts`) : la règle du lieu, ceux dont la fuite reste à offrir (ou le Destin d'une
   *  chute, `noyau/ecrasement.ts`), ceux que leur
   *  Destin a mis à l'abri, les ensevelis. LSS 38 l.102-106 ; EER 014 l.109 */
  regleDuLieu?: string;
  restants?: string[];
  epargnes?: string[];
  ensevelis?: string[];
  /** La bande, par son camp, dont l'étape de déroute teste le chef. MSRC 14 l.163-165 */
  bande?: import('../engine/relations').Camp;
  /** Ce qui a admis le geste dont l'étape jette le Test ou choisit l'issue. LDB 40 l.25-31 */
  passe?: LaissezPasser;
  /** Le geste que retient l'étape `infraction`, et ce que persister consent (`cleDuConsentement`). LDB 40 l.25-31 */
  geste?: GesteRetenu;
  consentements?: string[];
  /** Ce que le Test raté de la garde ferme à son auteur, par clé (`cleDuConsentement`). LDB 41 l.76 */
  gestesFermes?: string[];
  /** Le lieu de la carte que vise l'étape : le rivage d'un naufrage (MDG 13 l.674), le Lieu d'une rumeur commerciale
   *  (MSRC 13 l.180). */
  lieu?: IdDeLieu;
  /** Le héros dont l'étape avance ou achève l'artefact, et l'uid de cet ouvrage (`Combatant.ouvrages`). ADE II 04 l.94-104 */
  ouvrageDe?: string;
  chantier?: string;
  /** L'uid de l'artefact commandé dont l'étape jette le produit fini (`EtatDeJeu.pendingOrders`) ; absent, celui que le
   *  héros fabrique. ADE II 04 l.102 */
  objetCommande?: string;
  /** L'établissement d'un héros dont l'étape tire l'Événement (`evenementDInterlude`), et la rangée d'une autre table
   *  jouée à la suite de la tirée. DSLF 060 l.5, l.51 */
  bien?: import('../data/schemas/grammaire/lieu').RefDeLieu;
  /** Le choix d'aménagement que fait l'étape à l'établissement `bien` (`noyau/amenagements.ts`). ADE3 06 l.42 */
  amenagement?: import('../engine/croissances').OrigineDAmenagement;
  rangeeDeSuite?: string;
  /** Le travail payé dont l'étape tire la Conscience professionnelle de l'employé, ou teste l'ordre que l'employeur lui
   *  donne (`interludeFlow.ouvrirLeTravailPaye`), et le modificateur de l'employé qui le bâcle faute d'ordre.
   *  AA 09 l.450-471 */
  travail?: Extract<Effect, { type: 'confierUneActivite' | 'seFaireAider' }>;
  malus?: number;
  /** Le compte de l'exploitation du bien que l'étape chiffre (`deDeLExploitation`). Salzenmund 65 l.76 */
  compte?: number;
  /** Le Contact d'un héros dont l'étape tire l'évolution (`evolutionDuContact`). DSLF 053 l.9 */
  contact?: import('../engine/contacts').RefDeContact;
  /** Les compagnies du camp dont l'étape jette le Test : un camp d'un bras de fer du tour (`tourDeCampagne.ts`).
   *  MyEdO/game#7191 ; ou la bande qui choisit à un croisement (`noyau/croisement.ts`), et celles qui viennent d'y vaincre côte à côte. MyEdO/game#7875 */
  compagnies?: string[];
  allies?: string[];
  /** Le Round de bataille dont l'étape jette le Test de Puissance (`ouvrirLeRound`, `tourDeCampagne.ts`). ADE II 08 l.124 */
  roundDeBataille?: number;
  /** L'acte de la chasse à l'homme que juge la paire de l'étape (`noyau/chasse.ts`). MyEdO/game#7467 */
  traque?: import('./chasse').ActeDeTraque;
  /** Le captif de guerre que l'étape tente d'enrôler (`noyau/sortDesCaptifs.ts`). MyEdO/game#7707 */
  captif?: string;
  /** Le chef à qui parle la compagnie de l'étape (`noyau/chefs.ts`). MyEdO/game#7711 */
  chef?: string;
  /** La condition à laquelle l'étape somme une place de se rendre (`noyau/siegesDuTour.ts`). MyEdO/game#7708 */
  reddition?: import('../engine/siegeDUnePlace').ConditionDeReddition;
  /** L'accord que propose la compagnie de l'étape, à qui, et si elle en devrait le dû (`noyau/accords.ts`). MyEdO/game#7712 */
  accord?: string;
  faction?: string;
  doit?: boolean;
  /** L'acte de l'embuscade que juge la paire de l'étape (`noyau/embuscade.ts`). MyEdO/game#7467 */
  embuscade?: import('./embuscade').ActeDEmbuscade;
  /** La compagnie qui piste et sa proie (`noyau/pistage.ts`). MyEdO/game#7875 */
  pistage?: { compagnie: IdDeCompagnie; proie: IdDeCompagnie };
  /** La créature qui transmet la maladie que juge l'étape. MSRC 04 l.227 */
  transmetteur?: import('../engine/types').TransmetteurDeMaladie;
  /** La journée dont l'étape joue la récupération (`journeesDeRepos`). CRB 038 l.13 */
  journee?: import('../engine/rest').JourneeVecue;
  repriseDuRepos?: import('./restFlow').RepriseDuRepos;
  /** La dépense en cours d'une récolte. MSRC 04 l.63 */
  recolte?: import('./recolte').EtatDeRecolte;
  /** La chasse dont l'étape choisit le gibier du prochain Test. DSLF 121 l.17 */
  chasse?: import('./recolte').Chasse;
  /** La visite d'une compagnie de l'IA que l'étape de sa fouille porte d'un jour au suivant ; `sitesVisites` ne la
   *  reçoit qu'à sa fin (`sites.finirLaVisite`). Lustria 84 l.50 ; MyEdO/game#7129 */
  visite?: Pick<import('./sites').EtatDuSite, 'closes' | 'vague' | 'voieLibre' | 'jour'>;
  /** Les candidats au Contre-sort de l'incantation figée, déclarés ou non, que la chaîne des déclarations transmet
   *  jusqu'à la bande des jeteurs. LDB 46 l.156, l.162 */
  contreSort?: readonly DeclarationDeContreSort[];
  /** La chute volontaire que la chaîne des déclarations transmet jusqu'à la bande des tombants qui tentent le Test.
   *  LDB 15 l.82 ; EDO 01 l.231 */
  chute?: ChuteVolontaire;
  /** Donnée de la rangée de l'incident de bête (LDB 22 l.24, l.103). */
  incidentDeBete?: [Extract<GameOp, { op: 'incidentDeBete' }>];
  /** UID de la possession de la bête liée à l'étape : celle que vise le Test d'incident, celle dont la table des suites
   *  de la négligence tire le sort (AA 09 l.15). */
  beteLiee?: string;
  /** L'autre Test qui retire l'État (`recover.autrement`). EDOC 07 l.182 */
  autrement?: boolean;
  rangeeDeLIncident?: string;
  /** LDB 85 l.106 ; CRB 115 l.338 */
  apprentissageDeDressage?: import('./verdictsDInterlude').CibleDeDressage;
  /** Le soin ou la passe dont le Test est validé, et dont la conséquence attend son d10. CRB 038 l.19 ; LDB 10 l.184 */
  soinEnAttente?: PendingHeal | PendingSurgery;
  /** L'étude d'un objet dont l'étape `qualiteDObjet` désigne `parmi` la prochaine Particularité soupçonnée à tort.
   *  ADE II 04 l.51-52 */
  etude?: SoupconDObjet & { parmi: string[] };
  /** La suite dont l'étape `valeurLieeDe` tire un dé de valeur liée (`combatEffects.lierLaSuite`), NON liée, jouée liée
   *  à la chute du dernier dé de sa grappe par `jouerLesClotures`. MDG 15 l.245 */
  valeursALier?: [ClotureALier];
  /** L'effet déclenché dont l'étape `ciblesDeLEffet` tire un dé de ciblage (`triggeredEffects.ouvrirLeDeDuCiblage`), et les
   *  ids que départage celui de sa cible au hasard. */
  effetDeclenche?: [import('../engine/flowCore').TriggeredEffect];
  candidats?: string[];
  /** Le don dont l'étape `possessionDe` tire la chance, l'espèce ou l'âge (`EFFECT_HANDLERS.givePossession`). ADE3 69 l.5-11 */
  possessionATirer?: Flow;
  /** Les Revenus dont l'étape `gainDesRevenus` tire le dé. LDB 08 l.105-120 */
  revenusATirer?: import('./gainDesRevenus').GainATirer;
  /** La rumeur dont les étapes `rumeurLieu` et `rumeurRangee` tirent le lieu et la rangée. MSRC 13 l.180 */
  rumeurATirer?: import('./rumeursDeCommerce').RumeurATirer;
  /** La compagnie qui cotise pour l'op du monde dont l'étape `operationsDuMondeDe` tire le dé (`ContexteDuMonde.cotisation`).
   *  MyEdO/game#5251 */
  mondeCompagnie?: IdDeCompagnie;
  /** L'effet de scène que l'étape `effetDe` rejoue, son dé tombé (`combatEffects.ouvrirLeDeDeLEffet`). MDG 15 l.145, l.164 ; LDB 25 l.24 */
  effetATirer?: [import('./combatEffects').EffetATirer];
  /** L'op `attaquesSubies` dont l'étape `nombreDAttaquesSubies` tire le dé `nombre` (`combat/attaque.ouvrirLeNombreDAttaquesSubies`),
   *  relue par son applier pour ouvrir la série. */
  attaquesSubies?: [Extract<GameOp, { op: 'attaquesSubies' }>];
  /** Le membre du bord sans fiche que vise l'étape (`shipCrew.posteDuMembre`). */
  posteDuMembre?: PosteDuBord;
  /** SUITE confiée à cette étape (#2689, `combatEffects.confierLaSuite`), rejouée APRÈS sa conséquence
   *  à la DERNIÈRE étape de la grappe : si un maillon rouvre un dé, les maillons restants repartent avec
   *  lui. */
  apresSuite?: Suite;
  /** CONTEXTE PORTÉ de la feuille d'ops ou de la branche différée (`combatEffects.porterOpsCtx`) — étapes
   *  `operationsDe`, `testDeclenche`, `choixDeclenche`, `personneChoisie`. Sans lui, une reprise appliquait la feuille avec un
   *  contexte AMPUTÉ — `{woundsDealt}` (EDO 11 l.222) y tombait à 0. */
  opsDeCtx?: OpsCtxPorte;
  /** Modificateur PLAT au total d'une étape batch sommée — NEUTRE : le flux propriétaire y verse ses
   *  paramètres DÉJÀ chiffrés (le naval : bande de Moral + Manque de bras + sabotage, MDG 14). */
  aggregateFlatDR?: number;
  /** MDG 13 l.148 */
  foulingDay?: number;
  /** Lignes nommées appliquées en DR au total de la bande avant plafond. */
  aggregateDRMods?: LigneDeDR[];
  /** Plafond CHIFFRÉ du total sommé, versé par le flux propriétaire (naval : « jamais mieux qu'un
   *  Succès Minime », Manque de bras MDG 14 l.55 — `capToSuccesMinime`). Absent = aucun plafond. */
  aggregateCapTo?: number;
  /** Id du prédicat de SUCCÈS du total sommé (table `reglesDeSucces`, naval : `crew-test` →
   *  `crewTestSuccess`, MDG 14 l.13). Chaîne, jamais une closure : le pending est snapshoté en JSON. */
  aggregateSuccessRule?: RegleDeSucces;
  /** Type de Test d'équipage (`crew-test-types.json`) d'une étape de voyage à participants (`buildVoyageCrewStep`) : ce
   *  que sa résolution lit de son type (`moraleOnNegativeDR`). */
  crewTestType?: string;
  /** Marge adverse soustraite du total (`aggregate:'opposed'` — contresort). */
  aggregateOpposeSl?: number;
  /** Branche de réussite d'une étape `testDeclenche` (exécutée via `applyTriggeredTestBranch`). */
  onSuccess?: Flow;
  /** Branche d'échec d'une étape `testDeclenche`. */
  onFail?: Flow;
  /** Ops d'échec d'un Test de cycle de maladie (`maladie-test-quotidien`, `engine/disease.ts`), appliquées à plat par
   *  `applyOps` dans l'applier de leur genre. */
  opsEchec?: GameOp[];
  /** Les options d'une étape `choixDeclenche`, `choixDeFlux` ou `volontaireDeFlux`, par la clé de `options` : leurs effets,
   *  leur coût d'Avantage et leur prix, débités avant eux (`offreDesOptions`, `noyau/noeudDeChoix.ts`). */
  optionsDuChoix?: readonly import('./noeudDeChoix').OptionPortee[];
  /** Libellé et issue du Test du Flow de SCÈNE qu'une étape `choixDeFlux` reprend (`combatEffects.ouvrirLeChoixDuFlow`). */
  flowLabel?: string;
  issue?: IssueDeTest;
  /** Le porteur du Flow que l'étape reprend. */
  flowPorteur?: PorteurDuFlow;
  /** Le vote d'une série `volontaireDeFlux` est unanime : sa dernière étape joue l'option que tous ont prise, sinon la
   *  dernière ; absent, la feuille de la première option se joue sur chacun de ceux qui l'ont prise. ADE3 09 l.139 */
  flowUnanime?: true;
  /** Le gain que pare une étape `paradeDeLaCorruption`. HEPG 48 l.33 */
  gainPare?: GainPare;
  /** Chaque votant d'une série `volontaireDeFlux` décide pour lui seul et porte l'option qu'il a prise. HEPG 49 l.45 */
  flowDeChacun?: true;
  /** L'Effet dont l'étape `etapeDuTirage` tire une étape, celle que nomme `opsDeCle` (`engendrer.ts`). MyEdO/game#7489 */
  engendrer?: Extract<Effect, { type: 'engendrer' }>;
  /** L'acte d'intrigue que l'étape joue (`intrigueFlow.ts`). MyEdO/game#7489 */
  intrigue?: import('./intrigueFlow').ActeEnJeu;
  /** Trait psy qu'acquiert le porteur d'une étape `cibleAcquise` (ADE II 09 l.9, l.15), envers la Cible choisie
   *  (`noyau/cibleAcquise.ts`). */
  psychAcquis?: TypeAcquis;
  /** Les Cibles de l'Animosité qu'un Calme raté fait acquérir (étape `calmeDAnimosite`). ADE II 09 l.15 */
  ciblesAcquises?: CiblesAcquises;
  /** Le total jusqu'où le dé d'une étape `agonie` tue. LDB 16 l.105 ; CRB 042 l.55 */
  seuilDAgonie?: number;
  /** Le Test social qu'attend le dé `cle` d'une étape `deDuTestSocial`, ses testeurs et ses dés déjà tombés
   *  (`combatEffects.ouvrirLeTestDuFlow`). LDB 08 l.38-46 ; MSRC 15 l.160-170 */
  testSocial?: import('./combatEffects').TestSocialEnAttente;
  /** Semaine du train de vie (`SemaineJugee.semaine`) qu'une étape `reglementDuTrainDeVie` offre de régler
   *  (`noyau/trainDeVie.ts`). LDB 08 l.97-99 */
  semaineARegler?: number;
  /** Feuille d'ops SUSPENDUE d'une étape `personneChoisie` (VDM 10 l.327) : jouée, Traits psy `envers` la
   *  personne désignée (`noyau/personneChoisie.fluxDEnvers`), quand le décideur a choisi. */
  feuilleEnvers?: Flow;
  /** La répartition que désigne l'étape `cibleRepartie` : son nœud, la désignation en cours et ce qui reste désignable
   *  (`combat/triggeredTest.jouerLaRepartition`). VDM 06 l.427 */
  repartition?: RepartitionEnCours;
  /** Ids des personnes indexés par rang d'option et scène d'origine du choix (VDM 10 l.327, #4017). */
  personnesEnOption?: IdentitesDuChoix;
  /** Le nœud dont une étape `quantiteDeclenchee` pose le nombre. #7491 */
  quantite?: Extract<Flow, { kind: 'quantite' }>;
  /** CIBLE de la branche d'un `choixDeclenche`, ou des ops d'un `operationsDe`, quand elle DIFFÈRE du porteur de
   *  l'étape (`on:'victime'` : le décideur est le porteur/attaquant `caster`, mais la branche `yes` vise la VICTIME —
   *  Déstabilisante : Test opposé contre la cible touchée ; un dé posé par l'auteur, `DemandeDe.posee`). Id
   *  sérialisable, restauré en `ctx.target` par l'applier. Absent ⇒ la cible = le porteur (Frappe réactive : Test sur
   *  soi, le tiers voyage dans `freeAttack`). */
  choiceTargetId?: string;
  /** Le dé que vaut l'étape, sans jet (`FlowTest.deImpose`). SWC 05 l.125 */
  deImpose?: 100;
  /** CONTINUATION reprise APRÈS la branche d'un `testDeclenche`/`choixDeclenche` enfoui dans un Flow (le
   *  reste du `seq` qui suivait le nœud). Pur-donnée (voyage en coop) ; rejouée par l'applier via
   *  `runCombatFlow`. Absent (= EMPTY_FLOW) pour un nœud top-level (Mâchoires) → aucune suite. */
  after?: Flow;
  /** Jet ATTAQUANT FIGÉ d'un `testDeclenche` OPPOSÉ — présent ⇒ l'issue du défenseur vient de
   *  `resolveOpposed(jetDéfenseur, aT)` au lieu de `roll ≤ target` (Assommante). Absent ⇒ Test simple. */
  opposed?: OpposedFreeze;
  /** Contexte d'attaque gratuite (Frappe réactive : la branche success porte `grantFreeAttack`) — la frappe
   *  vise le tiers `targetId` ; sans lui, elle entre en file à sa seule clé (`FileDeFrappes`). Reconstruit l'`exec` impur
   *  de l'applier. Absent ⇒ branche purement data. */
  freeAttack?: FreeAttackFreeze | FrappesDeManoeuvre;
  /** Ce que porte une étape `cibleChoisie`. */
  designation?: DesignationEnCours;
  /** La frappe dont l'étape `corpsAFrapper` choisit le corps. #7491 */
  frappe?: FileDeFrappes['frappes'][number];
  /** L'acte reconnu que paie le OUI d'un `choixDeclenche` (`prendreLActe`). LDB 40 l.100 */
  acteOffert?: ActeReconnu;
  /** Contexte de Piège-lame GAGNÉ (la branche success porte `breakBlade`) — désarme/brise la lame de
   *  l'attaquant ciblé. Reconstruit l'`exec` impur de l'applier. Absent ⇒ branche purement data. */
  piegeALame?: BladeTrapFreeze;
  /** Le Domaine et le risque, en %, du dé de `surmenage` (`risquerLeSurmenage`). HEPG 39 l.13 */
  domaineDuSurmenage?: string;
  chanceDeSurmenage?: number;
  /** Le jet de surmenage que le lanceur peut relancer (`surmenageARelancer`). HEPG 40 l.13 */
  jetDuSurmenage?: number;
  /** L'intimidation que le Test de l'opposant attend (applier `defenseDIntimidation`). LDB 09 l.273 ; CRB 037 l.33 */
  intimidation?: import('./combatManeuvers').IntimidationEngagee;
  /** Contexte d'une DÉFENSE de manœuvre de zone (applier `defenseDeManoeuvre`) : l'attaquant + la manœuvre +
   *  l'indice/l'Avantage. Le jet d'attaquant FIGÉ voyage à côté dans `opposed.aT`. */
  defenseDeManoeuvre?: ManeuverDefenseFreeze;
  /** Ce que prend chaque rangée qui n'esquive pas un jet (applier `esquiveDuJet`) ; le jet d'attaque voyage dans `opposed.aT`. */
  esquiveDuJet?: ToucheDuJet;
  /** L'éperonnage que joue ce Test de Conduite. */
  eperonnage?: EperonnageEnRoute;
  /** RÉFÉRENT des Formules de la branche (« votre Force Mentale » — Forêt d'épines LDB 48 l.749) quand
   *  il DIFFÈRE du combattant qui jette (`hero`) — le LANCEUR d'un effet posé par un tiers (zone de
   *  Sort, Trait déclenché d'un attaquant). Id sérialisable : la bande (`testDeclencheEnBande`) le résout
   *  (`actorIn`, combat OU groupe) → `applyTriggeredTestBranch` ; l'étape mono le porte dans `opsDeCtx`
   *  seulement. Lu par `referentDeLEtape`. Absent ⇒ référent = `hero` lui-même (Mâchoires/Contrôle de
   *  la Frénésie : effet auto-porté). */
  casterId?: string;
  /** COQUE dont le Critique a ouvert cette bande (coup à l'ÉQUIPAGE, `MDG 13`) : les ops de la branche
   *  la lisent (`OpsCtx.hull` — la Taille du bateau donne la hauteur de chute, `MDG 13 l.684`). Id
   *  sérialisable, jumeau de `casterId`, résolu par l'applier (`coqueParId` : file de combat OU véhicule
   *  du trajet). Absent ⇒ la bande n'est pas née d'une coque, et une op qui l'exige le NOMME. */
  hullId?: string;
  /** L'entité qui applique le lot d'ops de la bande (`OpsCtx.source`) : l'applier la rend à chaque rangée, dont les
   *  lignes nomment le geste. */
  source?: EffectSource;
  /** « Sans Peur (Ennemi) » (LDB 10 l.1051) sur CETTE rangée : son Test est allégé (Accessible +20) et
   *  une réussite ignore la Peur d'emblée. Divergence PAR HÉROS d'une bande, jamais de l'étape. */
  sansPeur?: boolean;
  /** RANGÉE RÉSOLUE D'OFFICE (#1281) : aucune fenêtre ne s'ouvrira sur elle. POSÉE par le seul pilote
   *  qui roule sans surface — `cascade.runCascadeImmediate` (moitié auto d'une bande scindée par
   *  pilote, cadence rapide, reprise commandée). Le socle (`cascade.commitStep`) en émet la ligne de
   *  trace — porteur, libellé, dé/cible, issue — le journal étant SA SEULE surface. Étampe de RANGÉE
   *  (`BatchParticipant.meta`), jamais d'étape. */
  autoResolved?: boolean;
}
/** Le jet d'UNE étape de cascade (slot du flux multi SÉQUENTIEL `FLOWS.cascade`). */
export interface CascadeRoll extends JetPose {
  /** Test OPPOSÉ tranché sur une ÉGALITÉ PARFAITE (`LDB 12 l.160`) : arbitrage STATU QUO — la branche
   *  porteuse de la conséquence n'est pas prise, et ce n'est PAS un Test raté (aucun `onOwnTestFailed`).
   *  Posé par `opposedCascadeRoll` seul ; absent partout ailleurs. */
  statuQuo?: true;
}
/** Sentinel d'owner d'une étape `worldOwner` (seam de jet #275 Décision 3 — désertion, Moral) : aucun
 *  `actorId` à router — `sieges.seatOwns` le reconnaît pour router au siège du monde
 *  (`worldSeat`). Vit ICI (neutre) pour que `modalArbiter.ts` et `sieges.ts` le lisent sans cycle. */
export const WORLD_STEP_OWNER = '__world-step__';

/** Agrégation d'une étape À PARTICIPANTS (batch multi — Test d'équipage, seam de jet #275 Décision 4
 *  cran 1). Canonique ICI (neutre, comme `WORLD_STEP_OWNER` ci-dessus) : `rollSeam.ts` importe déjà
 *  `CascadeStep` depuis ce module — la définir là-bas et l'importer ICI créerait un cycle.
 *  `'none'` (#351) : jets INDÉPENDANTS — aucun `CascadeRoll` scalaire n'est calculé/posé sur `step.result`,
 *  chaque `part.result` porte SEULE sa conséquence (patron `etapePosteEnBande`, arbitrage
 *  user 2026-07-11 : « jets INDÉPENDANTS, un par héros posté »). Sans cette valeur, `summed-dr` (le défaut)
 *  se calcule quand même — un calcul MORT, jamais lu par l'applier ni affiché (aucun `step.outcome`).
 *  `'tous'` : le Test que chaque participant fait, réussi si chacun réussit (EDOC 08 l.227) ; `'compter'` : de même, au nombre de réussites (LSS 35 l.77) ; `'unSuffit'` : réussi si l'un
 *  d'eux réussit (Lustria 83 l.127). */
export type CascadeAggregate = 'best' | 'opposed' | 'summed-dr' | 'tous' | 'compter' | 'unSuffit' | 'none';

/**
 * SECONDE LECTURE d'un jet — Test COMBINÉ (`LDB 12 l.202-208`, verbatim l.206 : « Faire un seul Test,
 * en comparant donc un unique jet de pourcentage avec la valeur de ces deux Compétences »). Le jet est
 * celui de l'étape/de la rangée ; cette déclaration porte l'AUTRE valeur à laquelle le MÊME dé se
 * compare, et son nom. Aucun second tirage n'existe et le type l'interdit : il n'y a ici ni `roll` ni
 * `result` — l'issue est celle que le dé a mesurée (`secondReadOf`, `noyau/cascade.ts`).
 *
 * GÉNÉRIQUE : toute étape/rangée dont un dé unique tranche deux valeurs (le Cerevis en hérite,
 * `NADJ 16 l.90`). La CIBLE est EFFECTIVE (Difficulté déjà appliquée, comme `target`) — la
 * Difficulté déclarée n'est là que pour se LIRE sur la ligne.
 */
export interface CascadeSecondRead extends Omit<CibleMesuree, 'forcee' | 'drDAvantage' | 'secondeLecture'> {
  /** Libellé de la seconde lecture — la Compétence/Caractéristique comparée, jamais la situation. */
  label: string;
  /** Ce que teste la seconde lecture : son jet le nomme (`jeterLEtape`, `TestJete`). */
  teste: TestDesigne;
  /** Valeur NUE de la seconde lecture (`skillBaseValue`, `LDB 09 l.17`) — même contrat que `base`. */
  base?: number;
  /** Difficulté du Test combiné, telle qu'elle se lit sur la ligne (elle est déjà dans `target`). */
  difficulty?: Difficulty;
}

/** Un CONTRIBUTEUR à une étape À PARTICIPANTS de cascade (batch multi). GÉNÉRIQUE, kind-agnostique : sa
 *  PRÉSENTATION (`label`/`base`/`mods`) et sa cible EFFECTIVE (`target`) sont RÉSOLUES à la CONSTRUCTION
 *  de l'étape par le flux propriétaire (le naval `buildVoyageCrewStep` dérive tout depuis `crewRoleValue`
 *  — le séquenceur et la modale n'y lisent QUE ces champs neutres, aucun concept de domaine). Le jet est
 *  un Test « déjà +0 » sur `target` (`evaluateTest`), lu par `drDuJetDeCascade`. `essential` = contribue DOUBLE à l'agrégat sommé (générique). */
export interface BatchParticipant extends RollParticipant {
  /** Niveau de Compétence NU du contributeur (`skillBaseValue`, `LDB 09 l.17`) — MÊME contrat que
   *  `CascadeStepBase.base` : la ligne d'une rangée batch se lit comme celle d'un jet mono. */
  base: number;
  /** Cible EFFECTIVE (difficulté déjà appliquée) — l'auto-roll générique évalue le d100 contre elle. */
  target: number;
  /** Détail additif de la rangée (affichage) : Soutien, États, passifs — toutes NOMMÉES. */
  mods?: ModLine[];
  modsDR?: LigneDeDR[];
  /** ÉCRÊTAGE réellement subi par `target` aux bornes de `TestPolicy` (`engine/tests.clampTarget`),
   *  mesuré à la construction — la rangée le NOMME (« plafond 99 ») au lieu de l'avouer « autres ». */
  clamped?: number;
  /** CE QUE TESTE ce contributeur, Compétence ou Caractéristique (résolu à la construction par le flux
   *  propriétaire — naval : `crewRoleValue().used`) : son jet le nomme (#4848), la ligne de jet NOMME la
   *  Compétence (Z5), le rôle tenu n'étant que la PROVENANCE. */
  teste: TestDesigne;
  /** Le nom de ce qui jette sans fiche (`CascadeStep.porteurDuMonde`) : l'équipage. */
  porteurDuMonde?: string;
  /** Difficulté du Test de la rangée : elle est dans `target`, la ligne la dit (`RollParticipant.difficulty`). */
  difficulty: Difficulty;
  /** Le Soutien que reçoit la rangée, déjà compris dans sa cible (`CascadeStep.support`). LDB 12 l.187-200 */
  support?: SupportDetail;
  /** RÔLE tenu (id stable de `crew-roles`) — PROVENANCE de la rangée, jamais son libellé de ligne. */
  roleId?: string;
  /** Contribue DOUBLE à l'agrégat sommé (rôle essentiel MDG 14 l.19 — « compte double », générique). */
  essential?: boolean;
  /** Cumul AVANT ce jet d'un Test étendu porté par la rangée. EDOC 8 l.161 ; LDB 12 l.174 */
  extendedDrDone?: number;
  /** Le cumul est COMMUN aux rangées de la bande qui le déclarent (cartographie de groupe, EDOC 8 l.161) :
   *  leurs jets s'enchaînent dans l'ordre des rangées. Absent : le cumul est propre à la rangée (Peur). */
  extendedDrPartage?: boolean;
  /** Conséquence appliquée à CETTE rangée (dérivée des ops, #295 ; ligne STRUCTURÉE #349) — rendue
   *  comme note de la rangée (le portrait porte l'attribution), PERSISTE dans les rangées-témoins/bilan. */
  outcome?: RecapLine[];
  /** Les faits appliqués dont `outcome` est la lecture (#4574), posés avec lui. */
  faits?: FaitApplique[];
  /** Le dé de la rangée, ou l'issue CONSTANTE d'une ligne que son porteur ne peut pas tenter
   *  (`EchecSansJet`, posée par le monteur `rollStep` avec `refus`) : aucun dé, aucune influence. */
  result: CascadeRoll | EchecSansJet | null;
  /** Refus NOMMÉ d'une ligne non tentable (LDB 09 l.30) — présent ssi `result` est `EchecSansJet`. */
  refus?: RefusNonTentable;
  /** Relance par Chance déjà effectuée (1 max/Test, LDB 12 l.40). */
  rerolled?: boolean;
  /** Réussite forcée par Résilience (LDB 17 l.68). */
  forcee?: true;
  /** Paramètres CHIFFRÉS et SÉRIALISABLES de la conséquence de CETTE rangée (jamais de closure — coop),
   *  jumeau du `meta` d'étape (`CascadeStepMeta`) : une bande dont l'applier diverge PAR HÉROS
   *  (Psychologie : type, source, indice, DR déjà cumulé, difficulté allégée) porte ici ce qui lui est
   *  propre, l'étape gardant ce qui est COMMUN. Aucune BRANCHE ici (`onSuccess`/`onFail`/`opposed`
   *  restent à l'ÉTAPE : aucun lecteur PAR RANGÉE n'existe, un `Flow` versé ici serait silencieux).
   *  Aucun `stake` non plus : la CLÉ d'une bande EST l'entrée de règle mise en jeu (une fenêtre par
   *  règle), donc l'enjeu — et la fiche ⓘ — restent ceux de l'ÉTAPE (#1117). */
  meta?: CascadeStepMeta;
  /** DÉTERMINATION (LDB 17 l.59) dépensée SUR CETTE RANGÉE : l'applier de bande lit le flag DE LA RANGÉE
   *  pour ne pas lui appliquer la conséquence, les autres rangées de la bande gardant la leur. */
  immune?: boolean;
  /** SECONDE LECTURE du MÊME dé pour CETTE rangée (Test combiné, `LDB 12 l.202-208`) — cf.
   *  `CascadeSecondRead` : la rangée dit ses deux cibles, un seul jet les tranche. */
  second?: CascadeSecondRead;
}

/**
 * LE DÉ D'UNE ÉTAPE DE CASCADE — la DÉCLARATION, sérialisable (coop) : quel
 * modificateur appliqué au naturel (`mod`), quel dé IMPOSÉ (`forcedRoll` — dé posé par
 * un siège, ou injection d'un résolveur moteur). `result` absent = dé non jeté (interaction `'de'`).
 *
 * FORME UNIQUE des deux LECTURES du dé : nue (le total EST la conséquence — hauteur de chute, unités
 * d'une amputation, dés de dégâts) et en TABLE (`CascadeTableDecl` ci-dessous, qui l'ÉTEND d'un
 * `tableId`). Le tirage est le même geste ; seule la lecture diffère.
 */
export interface CascadeDeTirage {
  mod?: number;
  /** Le dé tombé se divise par lui, arrondi au supérieur, avant `mod` (`deDivise`). ADE II 04 l.293 */
  diviseur?: number;
  forcedRoll?: number;
  /** UNITÉ du total, pour la rangée qui le montre (« m », « jours », « Blessures ») — AFFICHAGE pur :
   *  aucune logique ne la lit. Absente = le total se lit nu. */
  unite?: string;
  /** Seul le siège MJ voit ce que le dé a donné. MyEdO/game#7472 */
  auMJ?: true;
}

/** LE DÉ NU comme déclaration d'ÉTAPE : le tirage, plus SA lecture — ici la plus pauvre, aucune (le
 *  total EST la conséquence). `CascadeTableDecl` ci-dessous est l'autre lecture du MÊME tirage ; les
 *  deux ne divergent que par leur `result`, ce qui interdit une intersection naïve (le socle prend
 *  donc `CascadeDeTirage` en paramètre partout où il ROULE, jamais la déclaration complète). */
export interface CascadeDeDecl extends CascadeDeTirage {
  /** Les DÉS du tirage (`engine/dice.DiceSpec`) : un dé NU n'a aucune table où les prendre, sa
   *  déclaration les porte (`rollSeam.DieStepSpec.spec`). Une TABLE porte les siens
   *  (`cascade.TableStepDef.die`), seul porteur du dé d'une étape à table (#1667). */
  spec: DiceSpec;
  result?: CascadeDeResult | null;
  /** LECTURE EN SEUIL de ce tirage (#1508) — troisième lecture du MÊME dé, à côté de la nue (le total EST
   *  la conséquence) et de la table : le total est comparé à un INDICE. Déclaré SUR l'étape, comme
   *  `tableId` l'est pour une table, pour que la rangée MONTRE contre quoi le dé est tombé. */
  seuil?: SeuilDeSauvegarde;
  /** LECTURE DÉ PAR DÉ d'un lot (« lancez 1d100 pour chaque membre d'équipage », MDG 14 l.187-202) : chaque dé de `spec`
   *  se compare à ce nombre, et le total compte ceux qui ne le dépassent pas (`CascadeDeResult.rangs`). */
  chacunSous?: number;
}

/** Issue d'un dé NU (posée par `roulerDe`) : le dé NATUREL (celui qu'un siège pose, celui que la
 *  rangée montre) et le TOTAL qui fait la conséquence (`totalDuDe(spec, naturel) + mod`). */
export interface CascadeDeResult {
  roll: number;
  total: number;
  /** Les rangs, dans le lot, des dés sous le nombre de `CascadeDeDecl.chacunSous`. */
  rangs?: number[];
}

/** TIRAGE SUR TABLE d'une étape de cascade — le MÊME dé (`CascadeDeDecl`), LU en table : le total
 *  sert de dé EFFECTIF au lookup de `tableId` (lecteur `tableStepDef` de `noyau/cascade.ts`).
 *  `result` absent = dé non jeté (interaction `'table'`). */
export type CascadeTableDecl = CascadeDeTirage & {
  tableId: string;
  /** La borne du dé effectif, au lieu de lever hors de la table : `'minimum'` le ramène à la PREMIÈRE ligne (Blessures
   *  critiques, LDB 18 l.17 : « avec un résultat minimum de 01 »), `'plage'` à la première ou à la dernière (le jet de
   *  météo d'étape décalé par la région, MyEdO/game#5490). Sans borne, un dé effectif hors de la table est un fail-fast. */
  clamp?: 'minimum' | 'plage';
  /** Les dizaines et les unités du dé NATUREL s'échangent avant le lookup. Lustria 83 l.80 */
  inverse?: true;
  result?: CascadeTableResult | null;
};

/** Issue d'un tirage sur table (posée par `rollTableStep`) : le dé NATUREL, le dé EFFECTIF qui a servi
 *  au lookup (`roll + mod`, le dé inversé sous `inverse`), l'id STABLE de la ligne trouvée (toute logique s'y attache — jamais le
 *  libellé) et les lignes de l'entrée (la 1ʳᵉ va sur la rangée `TableRollLine`). */
export interface CascadeTableResult {
  roll: number;
  die: number;
  id: string;
  lines: string[];
}

/** Déclaration de tirage DÉJÀ RÉSOLU — `result` requis (et non nul). Ce que RAPPORTE une surface qui
 *  montre un dé tombé (`revealToStep`), par opposition à la déclaration ouverte `CascadeTableDecl`
 *  qu'une étape à table fait JETER par sa fenêtre (`tableStep`). La distinction est au TYPE : une
 *  déclaration sans résultat passée à une surface de rapport rendrait `stepInteraction` `'table'` —
 *  un tirage à faire, ouvert par une porte qui n'en est pas une, et sans enjeu (#1262 V2 L6). */
export type CascadeTableDone = CascadeTableDecl & { result: CascadeTableResult };

/** Les deux LECTURES d'un dé d'étape (#1426) — cf. `LectureDuDe`. */
export type StepEvaluation = 'test' | 'seuil';

/** VERDICT d'un dé lu en `'seuil'` (#2389) : ce que dit la rangée selon que `dé ≤ cible` ou non. */
export interface SeuilVerdict { reussite: PlayerText; echec: PlayerText }

/**
 * COMMENT le dé d'une étape se LIT (#1426). Absente = `'test'` : la lecture WFRP complète (LDB 12 l.28).
 *
 * `'seuil'` = POURCENTAGE PUR (`dé ≤ nombre visé`, MSRC 13 l.146, MDG 15 l.362) : aucune bande, aucun
 * DR, aucun écrêtage, aucune Difficulté — et un VERDICT exigé ici (#2389), que la rangée rend tel quel.
 */
export type LectureDuDe =
  | { evaluation?: 'test'; verdict?: undefined }
  | { evaluation: 'seuil'; verdict: SeuilVerdict; difficulty?: undefined };

/**
 * Une ÉTAPE influençable d'une CASCADE séquentielle (bilan de nuit, journée de voyage…). Le `kind`
 * détermine la CONSÉQUENCE (appliée à la validation par `applierDe(kind)`, cf. noyau/cascade.ts) ;
 * le jet lui-même est kind-agnostique (Test de `base`+difficulté sur `target`). `meta` porte les
 * paramètres sérialisables de la conséquence (ex. `days`, `count`) — PAS de closure (coop : le pending
 * est snapshoté/transmis). Une étape SANS `target` est un simple passage (rare).
 *
 * Étend `RollParticipant` : une étape MONO est le jet d'un porteur, avec les mêmes drapeaux d'influence
 * qu'une rangée, SAUF `interactive` (#1262 V2 L4) : un slot d'étape est passif quand son jet est POSÉ et que
 * son porteur n'est pas SURFACÉ (`rollSeam.surfaceOf`), définition DÉRIVÉE que nul producteur ne déclare. La
 * surface d'une étape se décide par sa POSSESSION (`modalArbiter`) et son INTERACTION (`stepInteraction`).
 * Les RANGÉES gardent le leur (`BatchParticipant`, homonyme mais autre champ : il dit qui JOUE, et
 * c'est `surfaceRow` qui le pose).
 */
interface CascadeStepCore extends Omit<RollParticipant, 'interactive'> {
  /** Sous-titre de l'étape — CHAMP PILOTE du murage du texte joueur (#1318 V8a₀). RESSERRÉ ici et non
   *  sur `RollParticipant` : la marque entre par l'ÉTAPE de cascade, pas par toutes les rangées de tous
   *  les flux multi d'un coup.
   *
   *  LE MURAGE EST AUX PORTES : la voie canonique passe par les 7 constructeurs du seam (`rollSeam` :
   *  `monoStep`/`tableStep`/`choiceStep`/`quantityStep`/`displayStep`/`bandStep`/`hostStep`), dont le
   *  `label` des SPECS est marqué lui aussi : la marque est exigée EN AMONT, au paramètre, et le cast
   *  interne `as BuiltCascadeStep` ne blanchit aucun libellé. Restent murés par le lint les deux voies de
   *  CONTENEUR (`Object.assign` sur une étape, `x as CascadeStep`).
   *
   *  `PlayerText` ne sort que de ses minteurs (leur liste : en-tête de `i18n/playerText.ts`) — un
   *  littéral ne s'y pose pas ; le cliquet `player-text-ratchet.test.ts` reste en tripwire. */
  label?: PlayerText;
  /** Genre de l'étape : clé de la table `appliers` (`GenreDEtape`), ou genre que l'hôte ou le jet traite
   *  (`GenreHote`). */
  kind: GenreDeCascade;
  /** Héros qui lance (résolu via `actorIn`). Absent → étape de groupe (rare). */
  actorId?: string;
  icon?: IconId;
  /** Étape-JET : le jet d'attaque/défense/magie/Test/désengagement/porte EST l'étape 0 de
   *  la séquence, rendu dans la fenêtre de la cascade → une seule fenêtre. Les données vivent dans `pendingAttack`/
   *  `pendingDefense`/`pendingCast`/`pendingTest`/`pendingExtendedTest`/`pendingDisengage`/
   *  `pendingForceDoor` (coexistants — comme l'attaque), résolus par leur `jetValider(flux)` qui ferme la cascade. */
  jet?: 'attaque' | 'defense' | 'incantation' | 'test' | 'testEtendu' | 'desengagement' | 'enfoncerLaPorte';
  /** Étape de GROUPE (action collective : enfoncer une porte à plusieurs) — l'arbitre coop lui donne
   *  l'owner '*' (chacun pilote ses héros) au lieu de `actorId` (une étape forceDoor n'a pas d'acteur
   *  unique). Absent sur les autres `kind` → repli sur `actorId` (identique à aujourd'hui). */
  groupOwner?: boolean;
  /** La scène où la conséquence de l'étape se joue (`worldStep`) : la séquence parquée derrière elle ne reprend pas hors
   *  de cette scène, ses étapes restantes tombent (`resumeSuspendedCascade`). #4115 */
  sceneDeLEtape?: Scene['id'];
  /** Étape tenue par le siège MONDE (#275 Décision 3 — désertion, Moral, périls sans acteur unique, Test
   *  d'un navire ; posée par `worldStep`, `monoStep` porteur `monde`, `displayStep`, `tableStep`) : aucun `actorId`, l'arbitre route l'owner au siège du monde
   *  (`sieges.seatOwns` via le sentinel `WORLD_STEP_OWNER`). */
  worldOwner?: boolean;
  /** Le nom de ce qui jette au siège MONDE sans fiche : un navire (MDG 12 l.60), une armée (ADE II 08 l.120), un artisan. */
  porteurDuMonde?: string;
  /** Étape de COUTURE (`rollSeam.coutureStep`) : aucun appel de la partie ne rend la main dessus
   *  (`cascade.franchirLesEtapesSansSiege`). MyEdO/game#7557 */
  couture?: true;
  /** Les membres qui peuvent jeter le Test de groupe de l'étape, quand plus d'un peut y participer, le porteur `actorId`
   *  étant l'un d'eux : les joueurs retiennent les participants par le réglage `participants`. Absent d'un Test à
   *  `voies`, dont les candidats sont ceux de sa voie retenue (`candidatsDeLEtape`). #6561 */
  candidats?: CandidatDuTest[];
  /** La voie retenue du Test de groupe à `voies` de l'étape : les joueurs la règlent (réglage `voie`). LDB 12 l.195 ;
   *  EDOC 08 l.27 */
  voie?: IdDeVoie;
  /** Chaque voie du Test de groupe de l'étape qu'au moins un membre peut tenter, quand plus d'une le peut : ses candidats
   *  sur cette seule voie et l'équipe que la porte y propose (`candidatsDuTest`). LDB 12 l.195 ; EDOC 08 l.27 */
  voies?: Record<IdDeVoie, { candidats: CandidatDuTest[]; equipe: string[] }>;
  /** Le Soutien que reçoit le porteur d'un Test de groupe, ses aidants nommés : les participants retenus le remplacent avec la ligne.
   *  LDB 12 l.187-200 ; #6561 */
  support?: SupportDetail;
  /** Libellé du Test affiché (« Résistance », « Calme », « Survie en extérieur »…) — la COMPÉTENCE
   *  lancée, pas la situation. LIÉ À `target` par le TYPE (cf. `CascadeStep` en fin d'interface) : une
   *  étape qui lance en porte un, une étape sans jet n'en porte pas. */
  rollLabel?: string;
  /** CONTEXTE du Test de l'étape (LDB 12 l.42), déclaré par son producteur (Psychologie, péril des eaux)
   *  — lu par l'inversion, qui n'offre une source qu'au Test que son passage vise. */
  contexte?: ContexteDeTest;
  /** Le Trait Psychologique que le Test de l'étape résiste (`rollStep`). CRB 028 l.220 */
  psych?: string;
  /** Le Statut de qui jette le Test adverse, et la Compétence de ce Test (`JetDeTest`). DSLF 024 l.27 */
  vsStatus?: Status;
  competenceAdverse?: string;
  /** L'autre partie du Test (`JetDeTest.autrePartie`). LDB 43 l.200 */
  autrePartie?: string;
  /** Le Test de l'étape défend son porteur (`JetDeTest.enDefense`). CRB 036 l.175 */
  enDefense?: true;
  /** Le DR exigé du Test de l'étape (`FlowTest.requireSL`), lu par la suite (`auDRRequis`) ; le verdict du d100 reste
   *  l'issue du jet. LDB 12 l.92-94 ; ZI 02 l.176 */
  requireSL?: number;
  /** ENJEU de l'étape (#331/#1117) : ce que le jet met en jeu — une RÉFÉRENCE de donnée (`StakeRef` :
   *  clé de dataset + valeurs calculées), JAMAIS un texte. Le résolveur UNIQUE (`resolveStake`) rend
   *  le texte ET la fiche de règle au moment de l'affichage : un producteur ne peut ni écrire l'enjeu
   *  ni nommer sa règle (arbitrage Z5 appliqué à sa propre zone). */
  stake?: StakeRef;
  /** Fiche de RÈGLE d'une étape SANS enjeu (choix de voie : la règle encadre le choix, aucun jet n'est
   *  encore mis en jeu). Une étape POURVUE d'un `stake` dérive sa règle du dataset — jamais ici. */
  stakeRule?: { category: string; id: string };
  /** Niveau de Compétence NU du Test (`skillBaseValue`, `LDB 09 l.17`) — affichage ET grandeur du
   *  départage à DR égal (`LDB 12 l.160`, `engine/tests.openValues`). CONTRAT UNIQUE : tout producteur
   *  d'étape (porte du seam `rollSeam.buildMonoStep` comme flux qui bâtit ses étapes à la main) y pose
   *  la NUE par l'accesseur, jamais une valeur fondue ni une soustraction ; les modificateurs — États,
   *  Encombrement, passifs, SOUTIEN (`soutienMod`) — vivent en lignes NOMMÉES de `mods`, et la
   *  Difficulté dans `difficulty`. La CIBLE (`target`), elle, dérive de la valeur fondue. */
  base?: number;
  /** Modificateurs circonstanciels NOMMÉS de la ligne (compris dans `target`) — un malus RAW qui n'est
   *  PAS une Difficulté (dérive MSRC 7 l.38, hors de contrôle l.41, −5 cumulatif du redressement l.40)
   *  se nomme ICI : aucun +N anonyme dans la cible. La Difficulté, elle, voyage dans `difficulty`. */
  mods?: ModLine[];
  modsDR?: LigneDeDR[];
  /** Cible EFFECTIVE (difficulté déjà appliquée → Test « +0 » sur `target`). Absent → étape sans jet. */
  target?: number;
  /** ÉCRÊTAGE réellement subi par `target` aux bornes de `TestPolicy` (`engine/tests.clampTarget`) —
   *  une base SOUTENUE peut dépasser le plafond, et l'écart doit se NOMMER (« plafond 99 ») au lieu
   *  d'être avoué « autres » par le réconciliateur de `RollLine`. Mesuré à la construction. */
  clamped?: number;
  /** Le dé de l'étape, ou l'issue CONSTANTE d'une ligne que son porteur ne peut pas tenter (`EchecSansJet`,
   *  posée par `monoStep` depuis `rollStep` avec `refus`) : l'étape mono est le cas N=0 d'une bande. */
  result?: CascadeRoll | EchecSansJet | null;
  /** Refus NOMMÉ d'une ligne non tentable (LDB 09 l.30) — présent ssi `result` est `EchecSansJet`. */
  refus?: RefusNonTentable;
  /** Étape à TABLE (#942 L2) : un TIRAGE SUR TABLEAU est l'interaction `'table'` — le dé de l'étape se
   *  jette sur `table.tableId` (lecteur `tableStepDef`), `rollTableStep` pose `table.result` (dé
   *  naturel + dé effectif + id de ligne + lignes). Résolue → l'étape s'affiche comme les autres
   *  (rangée `TableRollLine` + lignes de l'entrée). Une étape peut porter `table` ET `reveal` (charge
   *  riche du Critique) : la déclaration du tirage et son rendu détaillé sont deux choses. */
  table?: CascadeTableDecl;
  /** Étape à DÉ NU (#1508) : un TIRAGE dont le TOTAL est la conséquence (hauteur d'une chute, unités
   *  d'une amputation, magnitude d'un effet, distance d'une dispersion) est l'interaction `'de'` —
   *  MÊME dé, MÊME pose, MÊME rangée qu'une table, sans lecture en table. `roulerDe` pose `de.result`
   *  (dé naturel + total). Le porteur du dé est UNIQUE sur l'étape : `de` et `table` sont deux
   *  LECTURES du même geste, jamais deux dés à jeter dans la même fenêtre. */
  de?: CascadeDeDecl;
  /** PROVENANCE du dé de cette étape : SAISI par le joueur (option de confort « Dés fixés »,
   *  `engine/fixedDie.ts`) et non tiré. Écrit par la fabrique de flux (`commit(..,{fixed:true})`) pour une
   *  étape-JET (flux `cascade`) comme pour une étape à TABLE ou à dé nu (flux `cascadeTirage`). Lu par la
   *  rangée (`RollRow.fixedMark`) et par le marquage du journal (`fixedDieMark.slotFixed`, qui parcourt
   *  les `participants` des slots ouverts). */
  fixed?: boolean;
  /** Paramètres sérialisables de la conséquence (jamais de closure — coop) ; cf. `CascadeStepMeta`
   *  (primitives + Flows `onSuccess`/`onFail` de l'étape générique `testDeclenche`). */
  meta?: CascadeStepMeta;
  /** Étape déjà validée (conséquence appliquée). */
  committed?: boolean;
  /** L'étape reste due quand on quitte le combat où elle s'est ouverte (`dropBattleSequences`). */
  survitAuCombat?: true;
  /** L'étape s'annule avant son dé (`annulerLEtapeCourante`) : elle se valide sans jet, son applier n'y faisant rien,
   *  et les étapes de `remplacement` prennent sa place. */
  annulable?: { remplacement?: readonly CascadeStep[] };
  /** Conséquence appliquée à la validation (journal) — gardée pour rester lisible dans la pile.
   *  Ligne STRUCTURÉE (#349) : `RecapLine[]`. */
  outcome?: RecapLine[];
  /** Les faits appliqués dont `outcome` est la lecture (#4574), posés avec lui à la validation. */
  faits?: FaitApplique[];
  /** Charge RICHE d'une étape d'affichage (Coup Critique, entretien de Round, mutation, effet
   *  d'auteur, entrée de zone) — rendue par un panneau partagé, routé par `kind`. */
  reveal?: RevealEntry;
  /** Étape de CHOIX « déviation » (folding P3a) : porte le Critique pré-tiré + le contexte d'attaque
   *  (JSON-sérialisable) ; l'applier appelle `resolveDeviation(step.deviation, chosen)`. */
  deviation?: PendingDeviation;
  /** Étape à TABLE « sévérité du Critique » (#942 L4) : le d100 de la table de Blessures est resté à
   *  poser ; l'applier construit le Critique sur le dé posé et rejoue `applyAttackResult`. */
  critSeverity?: PendingCritSeverity;
  /** Étape de SAUVEGARDE « 1d10 ≥ Indice » (#1508) : les seuils restants + la suite du coup suspendu.
   *  L'applier lit le dé (`seuilAtteint`) puis RÉ-ENTRE dans le site d'origine — patron de
   *  `critSeverity`, dont la charge rejoue `applyAttackResult` avec le Critique construit. */
  wardSave?: PendingWardSave;
  /** Étape d'ABSORPTION : l'objet qui retranche son dé des Blessures du coup, et la suite de ce coup, que l'applier
   *  ré-entre. ADE II 04 l.481 */
  absorption?: PendingAbsorption;
  /** Étape de la GRAPPE de dés d'une CASSE D'ARME (#1508 T3b-4) — Sauvegarde Solide (étape à DÉ lu en
   *  SEUIL) ou table des Incidents par Salve (étape à TABLE) : même charge pour les deux lectures, et
   *  l'applier ré-entre dans `applyOups`/`applyBladeTrap` avec le dé tombé — patron `wardSave`. */
  casse?: PendingCasseDArme;
  /** Étapes à TABLE de la MUTATION de Corruption (#942 L5) : les d100 des tirages chaînés (nature →
   *  Tableau → sous-table) sont restés à poser ; l'applier de chaque étape lit le dé posé, INSÈRE
   *  l'étape suivante s'il en reste une, et applique la mutation au dernier niveau. */
  mutation?: PendingMutationStep;
  /** Étape à TABLE de l'INCANTATION IMPARFAITE / Colère des dieux (#942 L6) : le d100 de la table est
   *  resté à poser ; l'applier lit le dé posé, INSÈRE l'étape de la relance prescrite s'il y en a une
   *  (LDB 46 l.54-55), et applique le contrecoup sur une ligne terminale. */
  incantationImparfaite?: PendingMiscastStep;
  /** Étape de CHOIX « piège-lame » (folding P3b) : contexte du Test opposé ; l'applier appelle
   *  `resolveBladeTrap(step.piegeLame, chosen === 'piege')`. */
  piegeLame?: PendingBladeTrap;
  /** Étape de CHOIX « deux jets, en garder un » (`rollSeam.gardeDeDeuxJets`) : l'étape doublée et ses deux jets
   *  tirés au montage ; l'applier insère l'étape doublée au jet gardé (`chosen`). MSRC 17 l.307 */
  deuxJets?: PendingDeuxJets;
  /** Étape de REPRISE « fuite » (LDB 15 l.68) : le coup dans le dos a SUSPENDU son application (choix
   *  de Déviation Critique du fuyard) ; une fois le Critique tranché, l'applier `mouvementDeFuite` complète la
   *  fuite (États Brisés + libération des Engagements + budget de Course) — jamais avant. */
  fuite?: { moverId: string; foeId: string; broken: number };
  /** DÉCLARATION d'une BANDE de Psychologie À LA RENCONTRE (LDB 21) : l'entrée de règle mise en jeu
   *  — type psy + source + cible + Indice — face à laquelle les héros appelés à l'entrée de scène sont
   *  les RANGÉES (`participants`, `aggregate:'none'`). L'applier 'psychologieDeRencontre' pose le `psychState`
   *  RANGÉE PAR RANGÉE ; Détermination (LDB 17 l.59) jouée par rangée (`BatchParticipant.immune`). */
  psychologieDeRencontre?: { kind: string; sourceId: string; sourceName: PlayerText; indice: number; cible?: CiblePsy };
  /** DÉCLARATION d'une BANDE de Psychologie EN COMBAT (LDB 21) : l'entrée de règle mise en jeu — type
   *  psy + source + cause + cible + Indice — face à laquelle les héros appelés sont les RANGÉES
   *  (`participants`, `aggregate:'none'`), et le Round que sa passe concerne (`round`, repère de
   *  `lastTestRound`). Moments : LDB 21 l.9, l.19, l.25, l.39, l.48. Le DR déjà cumulé (`extendedDrDone`)
   *  et l'allègement Sans Peur (`meta.sansPeur`) vivent PAR RANGÉE.
   *  Distinct d'`psychologieDeRencontre` (simple) car la Peur de combat est ÉTENDUE. Détermination = immunité
   *  (LDB 17 l.59), jouée par rangée (`BatchParticipant.immune`). */
  psychologieDeCombat?: { kind: string; sourceId: string; cause?: Id<'action'>; sourceName: PlayerText; indice: number; cible?: CiblePsy; round: number };
  /** Étape « choix » : options présentées au joueur (l'option retenue pilote la conséquence). Leur
   *  `label` est du TEXTE JOUEUR marqué (#1318 V8a₁), comme celui de l'étape qui les porte. `refus` =
   *  la CAUSE d'indisponibilité de CETTE option (coût d'Avantage hors de portée…), rendue au survol/
   *  focus/tap par `OptionChooser`/`GatedAction` — jamais en texte inline (arbitrage 2026-08-24). `exige` = le Test que l'option coûte. */
  options?: { key: string; label: PlayerText; detail?: string; exige?: string; refus?: RaisonDuRefus }[];
  /** Option retenue (clé) — analogue de `result` pour une étape « choix ». */
  chosen?: string;
  /** Clé consommée par `runCascadeImmediate` (résolution immédiate) SEUL — SANS elle, une cascade
   *  immédiate s'arrête PENDANTE sur ce choix (#351) ; « Tout résoudre » (`resolveRemainingCascade`)
   *  s'arrête TOUJOURS sur un choix depuis 249e931f, ignore ce champ. */
  defaultChoice?: string;
  /** Étape « quantité » (6ᵉ interaction, #1279 Sf) : SAISIE NUMÉRIQUE BORNÉE — le joueur pose un
   *  NOMBRE entre `min` et `max` (pas `step`, défaut 1). Elle existe parce qu'une décision à plage
   *  large n'est pas une décision à options : « autant de points que vous le souhaitez, entre 1 et
   *  100 » (`NADJ 16 l.97`) sort en 100 boutons, complet et illisible. GÉNÉRIQUE : la plage est
   *  DÉCLARÉE par l'étape, aucun domaine n'est nommé ici. `unit` (pluriel, affichage) nomme ce qui se
   *  compte quand ce n'est pas évident. */
  quantity?: { min: number; max: number; step?: number; unit?: string };
  /** Nombre posé — analogue de `chosen` pour une étape « quantité ». Le mint (`rollSeam.quantityStep`)
   *  le pose À LA CONSTRUCTION à sa valeur d'ouverture : un compteur n'a pas d'état « vide », et une
   *  étape prête d'emblée reste jouable en résolution immédiate sans second champ de défaut. */
  amount?: number;
  /** SECONDE LECTURE du MÊME dé (Test combiné, `LDB 12 l.202-208`) — cf. `CascadeSecondRead`. */
  second?: CascadeSecondRead;
  /** Étape À PARTICIPANTS (batch multi, seam de jet #275 Décision 4 cran 1) : UNE rangée par
   *  contributeur GÉNÉRIQUE (`BatchParticipant`, résolu via le flux `cascadeEnBande`), influençable
   *  INDÉPENDAMMENT. Prête quand tous les participants INTERACTIFS ont `result` (`stepReady`) ;
   *  `commitStep` agrège alors (`aggregate`, défaut `summed-dr` ; `'none'` = jets INDÉPENDANTS, RIEN
   *  d'agrégé, #351) dans `step.result` avant d'invoquer l'applier — l'applier lit `step.result` comme
   *  une étape mono, kind-agnostique (sauf `'none'` : chaque `participants[i].result`). `target`/`base` de
   *  l'ÉTAPE restent absents (le jet vit sur chaque participant). Les paramètres de la formule d'agrégat
   *  (`aggregateFlatDR`/`aggregateCapTo`/`aggregateOpposeSl`) sont posés en `meta` NEUTRE à la
   *  construction par le flux propriétaire (le naval y verse Moral/Manque de bras/sabotage déjà chiffrés). */
  participants?: BatchParticipant[];
  /** Agrégation de `participants` (défaut `summed-dr`, Test d'équipage MDG 14 l.13 ; `'none'` = jets
   *  indépendants, #351). */
  aggregate?: CascadeAggregate;
  /** MÉMO du PLI post-dé de CETTE étape, keyé par la valeur du dé (`cascade.tableStepResolved`) : ce que
   *  le `kind` a dérivé la PREMIÈRE fois que ce dé est tombé sur cette étape. Existe parce qu'un pli peut
   *  être IMPUR (la sévérité d'un Critique consomme du RNG) : sans mémo, re-poser le MÊME dé rendrait une
   *  AUTRE conséquence. Porté par l'ÉTAPE (jamais un cache global) — il naît et meurt avec elle, et
   *  survit au snapshot JSON (sauvegarde, coop) comme le reste de l'étape. */
  foldMemo?: Record<string, CascadeStep>;
}

export type CascadeStepBase = CascadeStepCore & LectureDuDe;

/** Étape qui LANCE un dé : `target` (cible effective) et `rollLabel` (compétence lancée) vont
 *  ENSEMBLE — la ligne de jet a besoin des deux (`RollLine`, contrat d'affichage `docs/ajouter-un-flux-de-jet.md`). */
export type CascadeRollStep = CascadeStepCore & { target: number; rollLabel: string } & (
  /** CE QUE TESTE l'étape, Compétence, Caractéristique ou Puissance d'une armée (`CeQueTeste`, #4848), et à quelle Difficulté : son jet le nomme, l'inversion
   *  (Talent, jeton) le lit, comme `BatchParticipant.teste`. Un pourcentage pur (`'seuil'`) n'est pas un Test : son
   *  libellé nomme ce qui se joue. */
  | (Extract<LectureDuDe, { evaluation?: 'test' }> & { teste: CeQueTeste; difficulty: Difficulty })
  | (Extract<LectureDuDe, { evaluation: 'seuil' }> & { teste?: undefined; label: PlayerText }));

/** Étape qui lance un dé LU EN TEST (`LectureDuDe` `'test'`, LDB 12 l.28). */
export type CascadeTestStep = Extract<CascadeRollStep, { evaluation?: 'test' }>;

/**
 * UNE étape de cascade : elle LANCE (cible + libellé de ligne) ou elle ne lance pas (affichage, choix,
 * table, batch — ni l'un ni l'autre). Le lien est porté par le TYPE, pas par un repli d'affichage :
 * l'hôte n'a pas de « Jet » de secours à écrire quand un constructeur oublie le libellé —
 * l'oubli ne compile pas (#1078 LOT C1).
 */
export type CascadeStep = CascadeRollStep | (CascadeStepBase & { target?: undefined; rollLabel?: undefined; teste?: undefined });

/** SURFACE des dés d'une séquence résolue par un pilote sans fenêtre, DÉCLARÉE par ce pilote : `'tirages'`, chaque dé
 *  entre à l'entrée unique que la séquence écrit à sa clôture (#7589) ; `'pv'`, les rangées de ses bandes : le
 *  procès-verbal structuré d'une traversée (`TravelPlan.procesVerbal`, écrit au commit de la bande par
 *  `voyageCadence.noterAuProcesVerbal`) montre chaque dé, ligne par ligne — le journal ne les redit pas
 *  (#1291). Absente = le journal est la seule surface, il porte les dés. */
export type RowSurface = 'pv' | 'tirages';

/** Contexte de lancement d'un pilote immédiat PARQUÉ, rejoué tel quel à sa reprise : `sansContexte` = lancé
 *  sans `ctx` (un combat ouvert en plein vol arrête la boucle sans rien empiler) ; `rowSurface` = la
 *  surface de rangées qu'il avait déclarée, que chaque commit de bande de la suite honore ; `arret` = l'étape où il
 *  rend la main à la fenêtre : `'vraisChoix'`, chaque vrai choix d'un siège (`cascade.jouerLaJournee`, #3534) ;
 *  `'tenues'`, chaque étape qu'un siège humain tient (`rollSeam.openSequence`, #5042) ; `'horsOrdres'`, chaque étape
 *  qu'un siège humain tient et qu'aucun ordre ne commande (`meta.horsOrdres`, traversée commandée). */
export type ReprisePilote = { sansContexte?: true; rowSurface?: RowSurface; arret?: 'vraisChoix' | 'tenues' | 'horsOrdres' };

/** Une séquence que le pilote immédiat a parquée, et qu'il reprend (`reprendreLePilote`). */
export type SequenceDuPilote = PendingCascade & { piloteImmediat: ReprisePilote };

/**
 * CASCADE séquentielle influençable (régime choisi par l'utilisateur pour les jets de NUIT et de
 * VOYAGE — cf. docs/superpowers/specs/2026-06-14-multi-roll-modal-design.md, Étape 3) : on présente
 * UNE étape à la fois, chacune avec son cycle Chance/+1 DR/Pacte/Résilience, on valide, on enchaîne.
 * `participants` = les étapes de la séquence. `cursor` =
 * l'étape courante. À la validation d'une étape, sa conséquence est appliquée (`applierDe`) et
 * elle peut INSÉRER des étapes suivantes (dépendance : abri → nombre de jets d'Exposition). `purpose`
 * pilote la FINALISATION (reprise de voyage…). Même fabrique que le Test Étendu — seule la sémantique
 * d'étape (conséquence par `kind` au lieu d'un cumul de DR) change. */
export interface PendingCascade extends MultiPending<CascadeStep> {
  title: string;
  icon?: IconId;
  /** Index de l'étape courante dans `participants`. */
  cursor: number;
  /**
   * COMPTEUR MONOTONE de poussées de cette séquence (#1508) — la source de l'IDENTITÉ des étapes
   * appendues (`cascade.pushStep` le sert à la fabrique, `rollSeam.pushDie` en fait son id).
   *
   * Un compteur, jamais `participants.length` : la longueur RECULE (troncature `stopSequence`, préfixe
   * d'une séquence suspendue), et un id déjà porté par un survivant serait re-servi — deux étapes de
   * même id, et la suite d'un dé accrochée au mauvais porteur. Sérialisé avec la cascade : il traverse
   * la sauvegarde et le réseau, comme les ids qu'il produit.
   *
   * Il vit chez le PILOTE pendant qu'une séquence se joue (`cascade.PiloteDuCommit.seq`) et revient ici
   * à chaque écriture du slot : le goulot ne le relit pas du store, qu'un pilote peut n'avoir pas encore
   * écrit — c'est ce qui le garde monotone sur les trois pilotes.
   */
  seq: number;
  /** Finalisation : 'night' (bilan de repos ; sa halte reprend la route, borne `travelHalt`), 'travelDay' (jets du JOUR de
   *  voyage — fluvial/… : à la clôture, le store recalcule la progression du jour puis enchaîne halte/
   *  arrivée via le handler du domaine), 'test' (autonome), 'combat' (conséquences d'un jet de combat —
   *  fermeture simple, pas de reprise), 'sequence' (manche d'une SÉQUENCE — poursuite terrestre, jeu de
   *  taverne opposé… : à la clôture le store passe la manche au réducteur du socle, qui rouvre ou dénoue,
   *  cf. noyau/sequenceCore) ; 'seaScorbut'/
   *  'seaExhaustion' : les BANDES de l'entretien-survie maritime (Scorbut MDG 14 l.230, Épuisement
   *  MDG 13 l.109-111) — une rangée par héros appelé, surfacée dès qu'un siège humain tient l'un d'eux
   *  (`rollSeam.surfaceDesEtapes`, #1479) ; à la clôture, le store enchaîne la phase suivante de la
   *  journée (`continueSeaDayAfterScorbut`/`continueSeaDayAfterExhaustion`) ;
   *  'seaActivities' (MDG 15 l.268) — `continueSeaActivitiesAfterCascade` enchaîne les Activités.
   *  En mer, la halte de nuit reprend après la dernière. Au port, la fenêtre se ferme.
   *  'riverExposure' (MSRC 16 : le dé d'Exposition hydrique de
   *  la descente fluviale et ses Tests, puis les Tests de Contraction, joués APRÈS le jour, avant la halte — la
   *  clôture enchaîne `continueRiverDayAfterExposure`, `riverVoyageFlow.ts`, pour DIFFÉRER la halte de nuit le
   *  temps de ces Tests, cf. #344) ; 'airHealth' : les Tests de santé d'un jour de vol, avant sa halte
   *  (`continueAirDayAfterHealth`, `airVoyageFlow.ts`). 'upkeep' (entretien quotidien d'une AVANCE D'HORLOGE hors repos/voyage
   *  — Faim/Soif/maladie/convalescence/dessoûlage différés ; clôture sans suite propre, `dispatchCascadeDone`
   *  n'a qu'à vérifier l'anéantissement). 'interlude' (#942 L7 : les d100 d'Événement « Entre deux
   *  aventures » restés à poser, un par héros, puis le dénouement de GROUPE des bourses en étape
   *  FINALE — la phase 'tirage' de `InterludeState` dure le temps de cette séquence ; clôture sans
   *  suite propre, le dénouement vit dans l'applier de sa dernière étape). 'affichage' (#942 L8 :
   *  séquence d'AFFICHAGE PUR — étapes sans jet ni choix, poussées hors combat par `pushReveal` quand
   *  aucune séquence n'est en vol ; clôture sans AUCUNE suite propre, `dispatchCascadeDone` n'a qu'à
   *  reprendre une éventuelle séquence parquée) ;
   *  'seaHealth' : Contraction avant le pas d'horloge en mer, puis entretien avant le pas rapide suivant
   *  (`continuerLeTempsEnMer`). */
  purpose: 'night' | 'travelDay' | 'test' | 'combat' | 'sequence' | 'seaScorbut' | 'seaExposure' | 'seaExhaustion' | 'seaHealth' | 'seaActivities' | 'riverExposure' | 'airHealth' | 'upkeep' | 'interlude' | 'affichage';
  /** HALTE de voyage : la finalisation REPREND la route (continueTravelAfterNight). */
  travelHalt?: boolean;
  /** Reprend le passage au combattant suivant à la clôture des Tests de fin de Tour. */
  turnBoundary?: boolean;
  /** La fin du Round `round` attend les dés ou les Tests qu'un crochet a ouverts, et reprend après lui (`apres`), les
   *  lignes des héros déjà dites gardées pour la révélation. CRB 042 l.53-55 */
  repriseDuRound?: { round: number; lignes: EntreeDuJournal[]; apres?: string };
  /** Phase d'Initiative d'une ouverture de combat : à sa clôture, l'ordre se calcule et l'ouverture reprend, la Surprise
   *  `surprise` comprise (`combatSlice.reprendreLOuverture`). LDB 13 l.31 ; CRB 033 l.29 */
  ouvertureDuCombat?: { surprise?: 'groupe' | 'ennemis' };
  /** Relance de l'Initiative au Round `round` : à sa clôture, l'ordre se calcule, ou suit son départage s'il est déjà posé
   *  (`ordonnee`), et le Round reprend (`combat/enchainement.reprendreLaRelance`). LDB 13 l.43 */
  relanceDInitiative?: { round: number; ordonnee?: true };
  /** Cascade de PEUR de FIN de Round (combat) : à sa fermeture, le store ré-appelle `resolveRoundBoundary`
   *  pour enchaîner sur la pause de début de Round (la Peur est marquée testée ce Round). */
  roundBoundary?: boolean;
  /** Cascade de FIN DE COMBAT (Tests de maladie et `influences-corruptrices` des héros survivants, LDB 18/19/20)
   *  ouverte AVANT l'écran de fin : à sa fermeture, le store enchaîne sur `finishCombatEnd` (writeback
   *  + écran de victoire/défaite) au lieu de reprendre l'IA, sur l'issue qu'elle porte. */
  combatEndBoundary?: IssueDuGroupe;
  /** Cascade de DÉFENSE à une MANŒUVRE de zone IA (Souffle/Vomi/Regard/Étreinte/Langue, LDB 85) : chaque
   *  héros ciblé y jette sa réaction INFLUENÇABLE. À la fermeture, le store REPREND le tour de la créature
   *  `attackerId` (attaques gratuites restantes puis avance) au lieu du `resumeSuspendedAI` générique. */
  maneuverResume?: { attackerId: string };
  /** Séquence PARQUÉE par le pilote IMMÉDIAT (`cascade.runCascadeImmediate`) sur un choix sans défaut,
   *  ou derrière ce que l'applier d'une étape a ouvert (séquence ou combat) : le choix validé, ou ce qui
   *  a été ouvert clos, la suite reprend par ce même pilote (`cascade.avanceUnPas`,
   *  `cascade.resumeSuspendedCascade`), jamais en fenêtre, avec le CONTEXTE de son lancement
   *  (`ReprisePilote`). */
  piloteImmediat?: ReprisePilote;
  /** ACCOSTAGE à finaliser À LA CLÔTURE (MDG 15 l.245) : une cascade dont la fermeture doit résoudre
   *  l'événement de port puis transitionner vers la scène du lieu — porté par la désertion à la relâche
   *  (choix `relacheATerre.accorder`), surfacée au siège MJ (`travelPlan` déjà nul à l'accostage, hors de la branche
   *  générique `purpose:'test' && travelPlan.sea`). La clôture (`dispatchCascadeDone`) enchaîne
   *  `finalizePortArrival` — `finalizePortArrivalTo` peut ouvrir SA propre cascade (le tirage de l'événement)
   *  sans garde de synchro puisque `pendingCascade` est DÉJÀ null post-`advanceCascade` (#387, patron #383).
   *  `evenementTire` : la cascade est CELLE du tirage de l'événement de port (`finalizePortArrivalTo`) — sa clôture fait seulement l'arrivée au lieu. */
  portArrival?: { toPlaceId: IdDeLieu; allow: boolean; evenementTire?: boolean };
  /** Repos MULTI-JOURS authoré (#347, `noyau/restFlow.ts`) : nuits ENCORE à enchaîner après CETTE
   *  cascade + le contexte de repos (couchage/pitance par héros) nécessaire pour reconstruire la nuit
   *  suivante. La clôture ('night' purpose) enchaîne `continueRestNights` tant que `nightsLeft > 0` —
   *  CHAQUE nuit reste sa PROPRE cascade influençable (patron #253, jamais un jet pré-résolu) ; la nuit
   *  N+1 ne peut PAS être pré-construite avant que la nuit N soit validée (l'entretien du jour N+1 lit
   *  l'état MUTÉ par la nuit N — compteurs de faim/soif, jours de maladie…). */
  restNights?: { p: import('./restFlow').PendingRest; nightsLeft: number; auCoucher?: import('./contagion').ContagionSpec[] };
  /** SUITE confiée à la séquence quand aucune de ses étapes ne la fait attendre (#5904, `combatEffects.confierLaSuite`) :
   *  jouée à sa clôture (`dispatchCascadeDone`), slot libre, avant la reprise de la pile ; elle voyage avec ses bornes
   *  (`cascade.fusionnerLesBornes`). */
  apresSequence?: Suite;
}

/** Soin de Guérison en attente (LDB 09-Compétences) : flux modale — « Lancer » (jetLancer('soins')) → Chance
 *  (relance / +1 DR) → Résilience → « Appliquer » (jetValider('soins')). Soigneur/cible résolus par `actorIn`
 *  (combat ⇄ groupe, cf. combatOrParty). `intBonus` figé à l'ouverture. La CHIRURGIE n'est pas un
 *  mode de pendingHeal : c'est une opération « armée » sur l'infirmerie (noyau/medicFlow). */
export interface PendingHeal extends Pick<CibleMesuree, 'sources'> {
  healerId: string;
  healerName: PlayerText;
  targetId: string;
  /** L'acte (réglage `soins.mode`). Hors combat, `chirurgie`/`reeducation` : le brouillon de l'opération que
   *  `jetLancer('soins')` arme (`acteDeSoin.ts`). */
  mode: HealMode;
  intBonus: number; // Bonus d'Intelligence du soigneur
  /** Test déclaré (`refusDuTestDeSoin`, réglage `soins.test`). */
  test: TestDeSoin;
  /** L'uid de l'objet engagé, Bandages ou remède (réglage `soins.fourniture`, `refusDeLaFourniture`) ; `null` : aucun. */
  fourniture: string | null;
  skillValue: number; // valeur du Test déclaré — Soutien FONDU (Guérison)
  /** SOUTIEN (LDB 12) des assistants de soin, déjà fondu dans `skillValue` — porté pour l'affichage. */
  support?: SupportDetail;
  difficulty: Difficulty; // 'intermediaire' (+0, LDB 09 l.243)
  /** Ligne du jet montée à l'ouverture (`rollLine`) — lue par la fenêtre. */
  ligne: RollLineParts;
  target: number; // cible effective (affichage)
  /** Écrêtage de `target`, mesuré avec elle (`engine/tests.cibleMesuree`). */
  clamped?: number;
  roll: number | null; // null tant que pas lancé (Chance possible ensuite)
  success: Verdict;
  sl: DR; // DR
  rerolled?: boolean;
  /** La Blessure Critique visée par le brouillon d'une opération (choix `infirmerie.plaie`, `plaiesDeLOperation`). */
  plaie?: IdDePlaieDeLOperation;
}

/** CRB 038 l.27+88 ; LDB 10 l.184. Le Test simple n’a pas de cumul. */
export interface PendingSurgery extends PendingBase, Pick<CibleMesuree, 'sources'> {
  test?: TestDeSoin;
  healerId: string; // chirurgien (héros → influence ; PNJ → no-op)
  targetId: string; // patient opéré
  /** La ligne de la passe, figée à son ouverture sur l'opération armée (`rollLine`, Soutien LDB 12 compris) : ce que
   *  la fenêtre annonce et ce que le résolveur jette. */
  ligne: RollLineParts;
  intBonus: number; // Bonus d'Intelligence du chirurgien
  target: number; // cible effective d'une passe
  /** Écrêtage de `target`, mesuré avec elle (`engine/tests.cibleMesuree`). */
  clamped?: number;
  roll: number | null; // null tant que pas lancé (Chance possible ensuite)
  success: Verdict;
  sl: DR; // DR de la passe
  drCible?: number; // DR cumulé cible (LDB 10) — recopié de medic.surgery (DrBar)
  cumDR?: number; // DR cumulé courant — recopié de medic.surgery (DrBar)
}
