/** Le contrat d'un flux de jet : ce qu'une fenêtre range, ce qu'une spec déclare, ce que la fabrique en rend. */
import type { Jeu } from '../etat';
import type { CatalogueDeLaPartie } from '../machinerieDuNoyau';
import type { RollLineParts } from '../ligneDeJet';
import type { Combatant, ContexteDeTest, Difficulty, LigneDeSource, ReverseQuery } from '../../engine/types';
import {
  type CadreDuTest,
  type CeQueTeste,
  type Cible,
  type CibleMesuree,
  type JetDeTest,
  type MalusDuJet,
  type TestResult,
  cibleDe,
} from '../../engine/tests';
import { type IssueDecidee, type VerdictDuJet } from '../../engine/paliersDeTest';
import type { SourceDUsage } from '../../engine/issueDeSeance';
import type { MenaceId } from '../../engine/menace';
import type { DiceSpec } from '../../engine/dice';
import type { Get, PatchDeFlux, Set } from '../flowTypes';
import type { CascadeStep, PendingCascade } from '../pendings/cascade';
import type { FermetureDuJet, RaisonDuRefus } from '../../engine/journal';
import type { TestOutcome } from '../../engine/testOutcome';
import type { IssueDuDe } from '../../engine/reverseToken';
import type { TestPolicy } from '../../engine/testPolicy';
import type { JetRelance } from '../../engine/relanceTenue';
import type { Cloture } from '../pendings/cloture';
import type { FermeturesDuJet } from './fermetures';

/** L'état que lisent les fenêtres d'un jet, sous le catalogue de sa partie. */
export type JeuLu = Jeu & Partial<CatalogueDeLaPartie>;

/** Ce qu'un slot, ou le pending entier, range de la ligne de son jet. */
export type LigneRangee = Partial<Pick<RollLineParts, 'mods' | 'modsDR' | 'difficulty' | 'difficultyParts' | 'difficultyCombined'>>;

/** Champs communs à tous les objets `pending*` gérés par la fabrique. */
export interface PendingBase {
  rerolled?: boolean;
  /** Le lanceur qui a payé la relance imposée au jet du slot, ou au jet figé qui lui fait face. LDB 48 l.195 */
  relanceImposee?: string;
  /** Le jet posé vient d'une relance dont le résultat tient (op `relanceTenue`) : il ne se relance plus. TT 11 l.96 */
  relanceTenue?: true;
  /** Avantage acheté par la Chance avant le jet, posé par `gagnerUnAvantage` : il vaut pour chaque jet du porteur de ce
   *  Test, relances comprises (`avecLaSourceDuPorteur`), et meurt avec lui. CRB 025 l.9-10 ; CRB 024 l.52-54 */
  avantageAchete?: true;
  /** Le Test se joue sans modificateur négatif, posé par `jouerSansMalus` avant le jet : il vaut pour chaque jet du porteur
   *  de ce Test, relances comprises, et meurt avec lui. CRB 021 l.652 */
  sansMalus?: true;
  /** Le bonus qu'un effet laissait au choix du porteur, posé par `jouerLeModificateur` avant le jet : il vaut pour chaque jet du
   *  porteur de ce Test, relances comprises, et meurt avec lui. PDTC 27 l.363 */
  modificateurJoue?: LigneDeSource;
  /** L'Avantage de la réserve du camp dépensé en Effort supplémentaire, réglé avant le jet et payé à son lancer (`payerLEffort`) : il vaut
   *  pour chaque jet du porteur de ce Test, relances comprises, et meurt avec lui. AA 84 l.35 */
  effort?: number;
  /** Dé qu'un objet du porteur impose à ce Test, décidé avant le jet : il vaut pour chaque jet du porteur, relances comprises
   *  (`avecLeDeImpose`). DPG 34 l.219, l.437 */
  deImpose?: number;
  /** Le jet posé a pris le DR du Chef de guerre en vue (`chefDeGuerreRound`) : le jet qui le remplace le lui rend. LDB 10 l.1081 */
  chefDeGuerrePris?: true;
  /** Réussite forcée, posée par `forcerLaReussite`, qui ouvre `imposerLeResultat`. LDB 17 l.68 ; CRB 025 l.32 */
  forcee?: true;
  /** Issue que le porteur a décidée (`deciderLIssue`), et la source de l'usage pris (`null` : aucun) : elle ferme toute influence.
   *  LDB 10 l.1012-1016 ; CRB 021 l.514 ; HEPG 17 l.21 */
  decidee?: { issue: VerdictDuJet; de: SourceDUsage | null };
  /** MENACE à laquelle ce Test résiste, posée par le site qui ouvre le pending ou l'étape ; lue par le verbe
   *  `deciderLIssue`. LDB 10 l.1012-1016 */
  menace?: MenaceId;
  /** Le jet qu'un pending porte à plat est pris d'office (`TestResult.sansDe`) : son `forcee` n'est pas une réussite
   *  achetée, dont le joueur choisit le dé. LDB 10 l.1016 ; LDB 17 l.68 */
  sansDe?: true;
  /** DÉ FIXÉ à la main (option de confort « Dés fixés », `engine/fixedDie.ts`) — PROVENANCE, pas une
   *  règle : distingue le dé saisi par le joueur (aucun coût, jet évalué au naturel) du dé CHOISI de la
   *  Résilience (`forcee`, réussite garantie). Lu par l'UI (mention « dé fixé » sur la rangée). */
  fixed?: boolean;
}

/**
 * Résolution FORCÉE, 5ᵉ argument de `resolve` : `{}` pour `forcerLaReussite` (dé par défaut du flux), `{ roll: n }`
 * pour `imposerLeResultat` (dé choisi), `{ decidee }` pour `deciderLIssue` (issue et DR posés). Absent : jet normal (RNG).
 * LDB 17 l.68 ; CRB 025 l.32 ; LDB 10 l.1012-1016
 */
export interface ForcedResolve {
  roll?: number;
  /** Issue décidée d'office — seulement via le verbe `deciderLIssue` (`caps.deciderLIssue`) ; les flux qui ne le
   *  déclarent pas ne la reçoivent jamais. */
  decidee?: IssueDecidee;
  /** Le dé `roll` est FIXÉ par le joueur (option « Dés fixés »), pas choisi au titre de la Résilience :
   *  le résolveur l'évalue AU NATUREL (`evaluateTest`) — réussite, DR et double se dérivent du dé, aucune
   *  réussite garantie ni plancher de DR. Jamais posé par `forcerLaReussite`/`deciderLIssue`. */
  fixed?: boolean;
}

/**
 * Props du sélecteur de dé PARTAGÉ (« Je ne faillirai pas ! », LDB 17 l.68). Renvoyé par
 * `caps.picker` quand le Test forcé offre un CHOIX du dé (attaque/défense/incantation/piétinement/
 * Peur) — `null` = pas de picker (flux binaire, ou avant `forcerLaReussite`). Le dé choisi pilote le DR,
 * le Critique (11) ET la localisation inversée. Co-localisé avec `resolve` : un seul endroit connaît
 * la forme du résultat du flux.
 */
export interface ForcedPick {
  roll: number;
  /** Cible du dé (`cibleDe` du jet posé) : le constructeur qui réévalue le dé (`evaluateTest`/`forcedTR`) la borne
   *  et en mesure l'écrêtage lui-même. */
  cible: Cible;
  /** Valeur NUE testée (avant Difficulté et modificateurs), quand le slot la porte : le `TestResult`
   *  reconstruit sur un dé CHOISI ou FIXÉ la reconduit, faute de quoi le départage d'un Test opposé
   *  (LDB 12 l.160) retombe sur les cibles modifiées des deux camps. */
  base?: number;
  /** Le double (11) a un effet (Coup/Incantation Critique) → bouton « 11 · Critique ». */
  critable?: boolean;
  /** Les dés du jet, la plage de ce qu'ils sortent, et le nombre d'un lot lu dé par dé (`CascadeDeDecl.chacunSous`), et
   *  s'il se lit au seul siège MJ (`auMJ`, GMI 01 l.38-64) ; absent : un d100. */
  tirage?: { des: Pick<DiceSpec, 'n' | 'sides'>; plage: { min: number; max: number }; chacunSous?: number; auMJ?: true };
}

/** Dé LU sur un jet posé (`TestResult`, `RollBreakdown`, ou sa projection stockée) : la cible d'un dé qui le remplace
 *  (`cibleDe`) et sa valeur nue. SEULE forme de lecture des accesseurs de dé. */
export function deDuJet(t: CibleMesuree & { roll: number; base?: number }, critable = false): ForcedPick {
  return { roll: t.roll, cible: cibleDe(t), ...(t.base != null ? { base: t.base } : {}), critable };
}

/**
 * Lentille de DÉRIVATION des verbes d'influence (Chance +1 DR / Résilience « Je ne faillirai pas ! » /
 * Résistance Menace). Ces règles sont GLOBALES (LDB 17 l.24/68) : quand un flux fournit sa lentille,
 * la fabrique compose `ajouterUnDR`/`forcerLaReussite`/`imposerLeResultat`/`deciderLIssue` DEPUIS elle — la mécanique vit
 * seulement ICI, le flux ne déclare que SA FORME. Un flux sans lentille retombe sur le chemin `resolve(forced)`
 * / `bonus.derive` (repli). Le `+1 DR` passe TOUJOURS par `bumpSL`, qui n'écrit jamais `success`
 * (LDB 17 l.24 ; succès du Test : LDB 12 l.11).
 */
export interface RollFlowLens<P extends PendingBase, Slot extends PendingBase = P> {
  /** TestResult ACTEUR courant du slot (post-jet), ou `null` (pas encore lancé / rien à re-dériver). */
  actorTR: (slot: Slot) => TestResult | null;
  /** Re-dérive le patch du slot depuis un TestResult acteur canonique — FINISHER PUR (aucun RNG) : re-oppose
   *  contre le figé si opposé, projette vers la forme concrète. `null` = cas interdit (pas de dépense). */
  applyRoll: (s: JeuLu, slot: Slot, actor: Combatant, get: Get, tr: TestResult, p: P) => Partial<Slot> | null;
  /** Cible du dé de l'acteur (valeur ≤ = réussite) → source de `maxForcedRoll`/`evaluateTest`. ABSENT ⇒ le
   *  flux ne construit jamais de dé forcé (opposé binaire → `forceWin` ; pas de picker → pas de setForcedRoll). */
  dieTarget?: (slot: Slot, actor: Combatant, s?: JeuLu) => Cible | null;
  /** Plancher de DR d'une réussite forcée (défaut 1 ; opposé attaque/défense : DR de l'opposant + 1). */
  floorSL?: (slot: Slot, actor: Combatant) => number;
  /** forceSuccess « sans re-dériver le dé » : opposé BINAIRE (→ issue « success ») ou flip-success simple.
   *  PRÉSENT ⇒ forceSuccess l'utilise au lieu de `applyRoll(forcedTR(…))`. `null` = interdit / déjà réussi. */
  forceWin?: (slot: Slot, actor: Combatant, tr: TestResult | null) => Partial<Slot> | null;
  /** Ce que teste le dé de l'acteur (#4848), le sujet qui calcule sa cible : le jet que la fabrique construit
   *  (`forcedTR`, `jeterLeDe`) le nomme. */
  teste: (s: JeuLu, slot: Slot, actor: Combatant, p: P) => CeQueTeste;
}

/** Le jet que porte l'étape au curseur de la séquence, tant que rien ne l'a validée : ce qui l'y lit, `null` quand elle n'en
 *  porte pas, et l'étape qui le porte réécrit. */
export interface AttenteDeLEtape<P> {
  lire: (etape: CascadeStep) => P | null;
  ranger: (etape: CascadeStep, p: P) => CascadeStep;
}

export interface RollFlowSpec<P extends PendingBase, Slot extends PendingBase = P> {
  /** Où le flux attend dans la séquence ouverte (`pendingCascade`), seul hôte d'un jet : la séquence elle-même, ou le jet que
   *  porte son étape courante. */
  attente: [P] extends [PendingCascade] ? 'sequence' : AttenteDeLEtape<P>;
  /**
   * MULTI (N jets dans une modale) : énumère les SLOTS de jet du pending, leur id, et les ré-injecte.
   * ABSENT ⇒ MONO : le pending EST le slot unique (`pid` ignoré par les handlers). Une SEULE fabrique
   * pour les deux — le mono est le cas dégénéré N=1 (plus de `makeMultiRollFlow` recopié).
   */
  multi?: {
    slots: (p: P, s: JeuLu) => Slot[];
    idOf: (slot: Slot) => string;
    replace: (p: P, slots: Slot[]) => P;
    /** Flux SÉQUENTIEL : le refus du slot `pid` qui ne se joue pas maintenant, `null` s'il se joue. Un verbe refusé
     *  le dit (`refuserGeste`) et ne fait rien ; une lecture (`reverseAvailable`) n'en écrit rien. Absent : tout slot
     *  se joue. */
    refusDuSlot?: (s: JeuLu, pid: string, enFace?: boolean) => RaisonDuRefus | null;
    /** Le jet sans rangée de la fenêtre, quand il n'est pas celui de chaque rangée à lancer (`rangeesALancer`) : la
     *  séquence entière (« Tout résoudre », `cascade`). Absent : chaque rangée à lancer. */
    sansRangee?: (get: Get, set: Set) => void;
    /** Ce qui ferme les verbes de jet du slot `pid` dont le jet n'est pas le sien (affichage, bande), ses réglages suivant leur
     *  phase ; `null` : le slot jette le sien, ou n'a pas la main. */
    fermetureSansJet?: (p: P, pid: string) => FermetureDuJet | null;
  };
  /** Le jet du slot porte une attaque. PDTC 35 l.13 */
  attaque?: true;
  /** Le jet a-t-il déjà été lancé ? (`slot.result != null` / `slot.roll != null`). */
  rolled: (slot: Slot, s: JeuLu) => boolean;
  /** L'acteur qui dépense Chance/Résilience. `undefined` → l'action de dépense est ignorée. */
  actor: (s: JeuLu, slot: Slot, p: P) => Combatant | undefined;
  /**
   * Patch du SLOT qui pose le jet (appelle le moteur + RNG). `null` → abandon silencieux
   * (précondition manquante : cible disparue, sort introuvable…) — AVANT toute dépense de point.
   * `actor` peut être `undefined` au premier jet (certains flux n'en ont pas besoin pour lancer).
   * `get` : accès au store pour les résolveurs qui lisent l'environnement (resolveAttack). `forced`
   * (seulement si `caps.forcer`) : Résilience — cf. `ForcedResolve`. Absent → jet normal. `p` (dernier
   * arg) : le pending parent, pour un flux multi qui lit un contexte partagé (MONO : `slot === p`).
   */
  resolve: (s: JeuLu, slot: Slot, actor: Combatant | undefined, get: Get, forced?: ForcedResolve, p?: P) => Partial<Slot> | null;
  /** Les modificateurs négatifs du jet du slot avant son dé (`malusDeLaLigne`), quand il ne range pas la ligne qui les nomme.
   *  CRB 021 l.652 */
  malus?: (s: JeuLu, slot: Slot, actor: Combatant | undefined, p: P, get: Get) => MalusDuJet | undefined;
  /** Patch de RELANCE (défaut : `resolve`) — utile en Test opposé où l'adversaire garde son jet figé. */
  reresolve?: (s: JeuLu, slot: Slot, actor: Combatant, get: Get, p?: P) => Partial<Slot> | null;
  /**
   * ISSUE CANONIQUE du slot, SCELLÉE (#275 Décision 2 : seul `TestOutcome.seal` la construit) : SOURCE UNIQUE de « réussi + de combien ». La fabrique
   * DÉRIVE d'elle le gating de la Chance/Pacte/Résistance (`failed = !outcome(slot).won`), sans
   * prédicat `failed` séparé qui pourrait DIVERGER de l'issue réelle du flux. `won` lit un jet EXISTANT ;
   * le « a-t-il été lancé ? » reste porté par `rolled(slot)` (Chance : LDB 12, jet propre raté, 1× max).
   */
  outcome: (slot: Slot, s: JeuLu) => TestOutcome;
  /** Chance « +1 DR » (absent → le flux ne l'offre pas). `guard` → cas interdits (ex. Test binaire). */
  bonus?: { guard?: (slot: Slot) => boolean; derive: (s: JeuLu, slot: Slot, actor: Combatant, p?: P) => Partial<Slot> | null };
  /**
   * Inversion de Test (LDB 23 l.207/216, jeton d'Activité ; LDB 10, Talents « vous pouvez inverser ») :
   * un CHOIX du joueur (jamais automatique, #558). Deux gates DISTINCTES (`engine/reverseToken.ts`,
   * #508 réfutation) : le Talent seulement sur un jet RATÉ qu'elle transformerait en réussite ; le
   * jeton d'Activité SANS restriction (réussi ou raté — le choix, et son issue possiblement dégradée,
   * appartiennent au joueur). Absent → le flux n'offre pas l'inversion.
   */
  reverse?: {
    /** Test de CE jet (Compétence `{skill, spec}` et contexte), matché STRUCTURÉ contre Talent/jeton.
     *  `null` → non concerné. */
    skillOf: (s: JeuLu, slot: Slot, actor: Combatant, get: Get<Jeu>, p: P) => ReverseQuery | null;
    /** Le jet POSÉ de l'acteur (avant inversion), que son dé inversé garde pour cible, DR du porteur compris
     *  (`cibleBrute`). `null` → rien à inverser. */
    current: (slot: Slot, p: P, s: JeuLu) => (CibleMesuree & { roll: number }) | null;
    /** ÉVALUATION de la rangée pour le Test naturel `tr` (dé contre la cible du jet de `current`) : l'issue,
     *  lue sans tirer de dé, et le `patch` du slot, que le seul verbe joué appelle. SOURCE UNIQUE de l'offre du Talent (« si cela entraîne un succès »),
     *  de l'aperçu et de l'application — `success` REFLÈTE le jet réel, jamais forcé. */
    evaluate: (s: JeuLu, slot: Slot, actor: Combatant, get: Get<Jeu>, tr: TestResult, p: P) => { patch: () => Partial<Slot>; issue: IssueDuDe } | null;
  };
  /** Lentille de dérivation des verbes d'influence (cf. `RollFlowLens`). PRÉSENTE ⇒ la fabrique compose
   *  bonusSL/forceSuccess/setForcedRoll/resist depuis elle (le `bonus` et la branche `if(forced)` de
   *  `resolve` deviennent inutiles pour ce flux). ABSENTE ⇒ repli byte-identique sur le chemin actuel. */
  lens?: RollFlowLens<P, Slot>;
  /**
   * ACCESSEUR DE DÉ — la SEULE chose qu'un flux déclare pour recevoir, du socle : le sélecteur de dé
   * (Résilience « vous choisissez le résultat », LDB 17 l.68), l'ÉVALUATION d'un dé FIXÉ (option de
   * confort) et son marquage. Aucune logique locale : `read` dit OÙ vivent `{roll, target}` du slot,
   * `write` PROJETTE un `TestResult` re-dérivé sur la forme de ce slot.
   *
   * Un flux à `lens` l'obtient GRATUITEMENT (`actorTR` → `read`, `applyRoll` → `write`) : ne le déclarer
   * que si la forme du résultat est propre au flux (attaque, incantation, étape de cascade…). Ajouter un
   * flux demain = déclarer cet accesseur, rien d'autre — l'évaluation, elle, vit dans `makeRollFlow`.
   *
   * `write` reçoit un `TestResult` NATUREL (issu d'`evaluateTest`) sans plancher de DR :
   * les planchers (DR +1 d'un Test opposé, NI d'une incantation) appartiennent au chemin RÉSILIENCE, pas
   * au dé fixé, dont l'issue est celle du dé, échec compris.
   */
  die?: {
    read: (slot: Slot, actor: Combatant | undefined, p?: P, s?: JeuLu) => ForcedPick | null;
    write: (s: JeuLu, slot: Slot, actor: Combatant | undefined, get: Get, tr: TestResult, p: P) => Partial<Slot> | null;
    /** LDB 12 l.28, l.77, l.102 */
    policy?: (s: JeuLu, p: P) => TestPolicy | undefined;
    /** POLITIQUE Résilience : plancher de DR d'une réussite forcée (défaut 1). Un Test OPPOSÉ le porte à
     *  « DR de l'opposant + 1 » — LDB 17 l.68 : « vous l'emportez avec au moins DR +1 ». PARAMÈTRE, pas
     *  une branche : il ne concerne QUE le dé choisi au titre de la Résilience (un dé FIXÉ n'a aucun
     *  plancher, son issue est celle du dé). */
    floorSL?: (slot: Slot, actor: Combatant | undefined, p: P) => number;
    /** ÉCRIVAIN de la seule voie RÉSILIENCE, quand la réussite achetée entraîne plus qu'une projection
     *  (incantation : DR de Talent, doublement de malepierre, plancher de NI). Absent = `write`. */
    resilience?: (s: JeuLu, slot: Slot, actor: Combatant | undefined, get: Get, tr: TestResult, p: P) => Partial<Slot> | null;
    /** Ce que teste le dé du slot (#4848), le sujet qui calcule sa cible : le jet que la fabrique construit sur un dé
     *  choisi ou fixé le nomme. `undefined` : un dé qui n'est pas un Test (pourcentage, dé de table, dé d'étal). */
    teste: (s: JeuLu, slot: Slot, actor: Combatant | undefined, p: P) => CeQueTeste | undefined;
    /** Le jet compose les DR de son porteur (`JetDeTest.composeSonDR`). LDB 46 l.176 */
    composeSonDR?: true;
    /** Le genre du jet, hors d'une défense que dit `enDefense`, pour la relance que garde son porteur (`relanceTenueDe`). TT 11 l.96, l.104 */
    jetRelance?: JetRelance;
    /** Le contexte du Test que jette le dé du slot, quand le slot ne le porte pas (`contexteDuJet`). */
    contexte?: (s: JeuLu, slot: Slot, actor: Combatant | undefined, p: P) => Pick<JetDeTest, 'contexte' | 'domaine' | 'chaosMagic' | 'enDefense' | 'relanceOfferte'>;
    /** Le dé est au choix de l'acteur par la règle, sans l'option « Dés fixés » ni dépense : cible sans défense
     *  (`deAuChoixContre`). CRB 036 l.183 */
    auChoix?: (s: JeuLu, p: P) => boolean;
  };
  /**
   * Traits déclaratifs du flux. `forcer` : ce flux offre la Résilience (LDB 17 l.68, GLOBALE),
   * résolue DANS `resolve(…, forced)` — un seul résolveur porte les trois cas (jet normal,
   * `forcerLaReussite` = dé par défaut, `imposerLeResultat` = dé choisi). Un flux qui NE pose PAS `forcer`
   * n'offre simplement pas la Résilience (`forcerLaReussite`/`imposerLeResultat` y sont des no-op : reload,
   * marchandage, évaluation…). Aucune dérive `force`/`forceRoll` séparée — cf. `ForcedResolve`.
   * OÙ vit le dé du flux se déclare par l'ACCESSEUR (`die`) ou la lentille (`lens`), jamais ici.
   */
  caps?: {
    forcer?: boolean;
    /** Ce flux accepte une issue décidée d'office : son `resolve` (ou sa lentille) porte `forced.decidee`. Offerte
     *  selon la menace et le contexte du slot (`issuesOffertes`). LDB 10 l.1012-1016 ; CRB 021 l.514 ; HEPG 17 l.21 */
    deciderLIssue?: boolean;
  };
  /**
   * Undo MÉTIER optionnel de l'annulation (ex. défaire-charge de l'attaque…).
   * Il OWN la fermeture (il fait lui-même tous les `set`) : `annuler` lui délègue tout. REQUIS d'un flux qui offre `annuler`. */
  onCancel?: (get: Get, set: Set, p: P) => void;
  /** Refus de l'annulation, dit au joueur (`refuserGeste`), `null` quand elle se joue. Lu avant
   *  `onCancel`. */
  refusDAnnuler?: (s: Jeu, p: P) => RaisonDuRefus | null;
  /** Jet INITIAL métier (garde de phase, effets avant le jet, journal), symétrique d'`onCancel`.
   *  PRÉSENT ⇒ il OWN le jet tant qu'il n'est pas lancé : `lancer` lui délègue tout. ABSENT ⇒ `lancer` résout par
   *  `spec.resolve`. */
  onRoll?: (get: Get, set: Set, p: P) => void;
  /** Le crochet du PREMIER jet d'un slot, joué au seul point d'écriture des ops (`Commit`) par tout geste qui le pose
   *  (lancer, dé choisi, Résilience, Résistance), avant la dépense du geste : `false` arrête l'écriture (refus dit, ou
   *  une autre voie que le crochet a prise). Absent : tout premier jet s'écrit. */
  premierJet?: (get: Get, set: Set, p: P) => boolean;
  /** Patch de re-rendu après mutation en place de l'acteur. Défaut : `touchActors` (combat ⇄ groupe). */
  touch?: (s: Jeu) => PatchDeFlux;
  /** Le jet du slot est IMPOSÉ (2ᵉ frappe du Maniement de deux armes, LDB 10 l.763-769 ; dé que l'étape vaut, SWC 05 l.125) : ni relance, ni Pacte, ni
   *  inversion, ni annulation. Absent : aucun jet imposé. */
  jetImpose?: (slot: Slot) => boolean;
  /** Le jet du pending est FIGÉ par une réaction déjà jouée contre lui : ce qui le change (relance, +1 DR, Pacte,
   *  Résilience, dé choisi, inversion) et son annulation se ferment ; sa clôture et ses réglages restent. Absent :
   *  jamais figé. */
  jetFige?: (p: P) => boolean;
  /** MULTI : le jet de la FENÊTRE est posé, quand ce ne sont pas tous ses slots (une rangée déclarée sans Test, un
   *  Test du fuyard qui n'est pas dû). Absent : chaque slot est lancé. */
  jetPose?: (p: P) => boolean;
  /** QUAND la fenêtre se clôt (`valider`) et s'annule (`annuler`) : par défaut, la clôture une fois le jet posé
   *  (`jetPose`) et l'annulation tant qu'aucun jet n'est lancé ; `toujours`, à tout moment de la fenêtre ; un prédicat,
   *  l'annulation aussi tant qu'il tient, jet lancé, figé ou action engagée (`refusDAnnuler`). Les gardes
   *  de `annuler` et de `valider` (`fermetures(…)`) lisent cette déclaration. */
  clotures?: { valider?: 'toujours'; annuler?: 'toujours' | ((p: P) => boolean) };
  /** Ce qui ferme l'annulation du pending au-delà de son jet, lu sur l'état `s` (`null` : rien). Absent : rien. */
  annulation?: (p: P, s: Jeu) => FermetureDuJet | null;
  /** Ce qui ferme la clôture (`valider`) du jet posé, lu sur l'état `s` (`null` : rien). Absent : rien. */
  cloture?: (p: P, s: JeuLu) => FermetureDuJet | null;
  /** L’acte déclaré se valide sans jet. Il reste réglable et annulable selon les règles de la fenêtre. */
  sansJet?: (p: P, s: JeuLu) => boolean;
  /** Le jet FIGÉ qui fait face au slot : son porteur, ce qui ferme déjà sa relance (`null` : rien), et le patch du slot, ce jet
   *  rejeté (`rejeter`), ou celui de la fenêtre quand ce jet fait face à tous ses slots, son `payeur` posé
   *  (`rejeterPourTous`). `null` : aucun. Absent : le flux n'en porte pas. LDB 48 l.195 */
  jetEnFace?: (s: JeuLu, slot: Slot, p: P, get: Get) => ({ porteur: string; fermeture: FermetureDuJet | null } & JetARejeter<P, Slot>) | null;
  /** Test OPPOSÉ : le slot PERD l'opposition, jet propre réussi compris (`RollInfluenceView.lost`, LDB 17 l.68). */
  perdu?: (slot: Slot, s: JeuLu) => boolean;
  /** Les slots dont l'issue du Test (`jouerLIssueDuTest`) se joue ailleurs qu'à la clôture de la fenêtre : au corps de
   *  cette clôture, ou à une clôture passée. Absent : aucun. */
  issueDejaJouee?: (slot: Slot, p: P) => boolean;
  /** Le corps de la clôture joue la Colère de ses Tests de Prière (`jouerLaColereDuTest`), sous ses cibles. Absent : leur issue la
   *  joue. LDB 40 l.36, l.64 */
  colereAuCorps?: true;
  /** Test OPPOSÉ à l'adversaire figé : l'issue des deux Tests, à la place de celle de chaque slot ; vide à l'égalité.
   *  LDB 12 l.160 */
  issuesOpposees?: (s: JeuLu, p: P) => Extract<Cloture, { verbe: 'issueDuTest' }>[];
}

/** Ce que le jet d'en face rejeté change : le slot qu'il affronte, ou la fenêtre dont il affronte tous les slots. */
export type JetARejeter<P, Slot> = { rejeter: () => Partial<Slot> | null } | { rejeterPourTous: (payeur: string) => Partial<P> | null };

export interface RollFlowHandlers {
  /** `pid` : id du slot ciblé (MULTI). Absent ⇒ MONO (le pending est le slot unique). */
  lancer: (get: Get, set: Set, pid?: string) => void;
  /** Chance « Gagner un Avantage » avant le jet (CRB 025 l.9). */
  gagnerUnAvantage: (get: Get, set: Set, pid?: string) => void;
  /** Joue le Test du slot sans aucun modificateur négatif : l'usage de séance d'un Talent, avant le jet, sous
   *  `fermetureDuSansMalus`. CRB 021 l.652 */
  jouerSansMalus: (get: Get, set: Set, pid?: string) => void;
  /** Joue au Test du slot le bonus qu'un effet laisse au choix de son porteur (`modificateurAuChoix`), avant le jet, sous
   *  `fermetureDuModificateur`. PDTC 27 l.363 */
  jouerLeModificateur: (get: Get, set: Set, pid?: string) => void;
  /** Le porteur du slot `pid` et les sources qu'il y a prises avant le jet, levée des malus, bonus joué et avantage de la Chance, que comptera son dé
   *  à venir ; `null` sans elles. */
  prisesEnAttente: (get: Get<JeuLu>, pid?: string) => { porteur: string; sources: LigneDeSource[] } | null;
  relancer: (get: Get, set: Set, pid?: string) => void;
  /** Le lanceur d'un Sort paie de sa Chance la relance du jet que lui livre son porteur : celui qui fait face au slot
   *  (`jetEnFace`), sinon celui du slot, sous `relanceDuTiers`. LDB 48 l.195 */
  imposerLaRelance: (get: Get, set: Set, pid?: string) => void;
  ajouterUnDR: (get: Get, set: Set, pid?: string) => void;
  /** Résilience (LDB 17 l.68). Avant le jet, `auJet` encadre le geste pré-jet (`creerVerbesDeJet`) : `forcer` se passe
   *  du dé quand le flux le sait (vrai : un point dépensé), sinon le jet du flux tombe d'abord, puis il est forcé. */
  forcerLaReussite: (get: Get, set: Set, pid?: string, auJet?: (forcer: () => boolean) => void) => void;
  /** Choix du dé d'un Test forcé (no-op sans `caps.forced` ou avant `forcerLaReussite`). */
  imposerLeResultat: (get: Get, set: Set, roll: number, pid?: string) => void;
  /** Décide l'issue `issue` du Test du slot, une fois par séance et par source (`issuesOffertes`). LDB 10 l.1012-1016 ;
   *  CRB 021 l.514 ; HEPG 17 l.21 */
  deciderLIssue: (get: Get, set: Set, issue: VerdictDuJet, pid?: string) => void;
  /** Ce qui ferme la décision de `issue` sur le slot `pid` maintenant (`null` : ouverte). PUR. */
  fermetureDeLIssue: (get: Get<JeuLu>, issue: VerdictDuJet, pid?: string) => FermetureDuJet | null;
  /** Ce flux sait-il RÉÉVALUER un dé saisi (option « Dés fixés ») ? Vrai ssi son ACCESSEUR DE DÉ est
   *  complet (lire où vit le dé ET réécrire l'issue re-dérivée). Faux ⇒ aucune affordance côté UI et
   *  verbe inerte côté store — jamais une réussite gratuite. */
  fixable: boolean;
  /** Où vit le dé du slot (l'ACCESSEUR `read`). `slot` est le pending/participant CONCRET ; `s` (l'état)
   *  permet au socle de retrouver le pending PARENT — certaines formes multi y rangent la cible (Test
   *  Étendu). `any` ici : les handlers ne portent pas `Slot`. */
  picker?: (slot: any, actor: Combatant | undefined, s?: Jeu) => ForcedPick | null;
  /** Slot CONCRET visé (MONO : le pending ; MULTI : le participant `pid`, ou le premier). Accesseur
   *  PUR en LECTURE SEULE — extraction de `locate` sans son `commit`. Il ouvre à l'UI la provenance du
   *  slot (`forcee`/`fixed`) et sa forme, sans qu'elle ait à connaître la clé de pending du flux :
   *  c'est ce qui permet à `RollShell` de dériver le sélecteur de dé pour TOUT flux. `null` si le
   *  pending est fermé ou le `pid` inconnu. */
  slotOf: (get: Get, pid?: string) => PendingBase | null;
  /** Le verbe `relancer` ne coûte-t-il rien au slot visé (`RollActorView.freeReroll`). */
  relanceGratuite: (get: Get<Jeu>, pid?: string) => boolean;
  /** Les ids des rangées du flux ouvert (`multi.idOf` de chaque slot) ; vide : un flux à un jet, ou fermé. */
  rangees: (get: Get<Jeu>) => string[];
  /** Le jet sans rangée d'un flux multi : son corps propre (`multi.sansRangee`), sinon chaque rangée à lancer, sans jet
   *  et que le flux ne refuse pas ; `duSiege` (la rangée est son acteur, `pidIsActor`), les seules rangées `interactive`
   *  que le siège qui décide influence (`influencesLocally`). */
  lancerSansRangee: (get: Get, set: Set, duSiege: boolean) => void;
  /** ACTEUR du slot visé — celui que les verbes d'influence DÉBITENT (`spec.actor`, l'entrée de
   *  `opReroll`/`opBonusSL`/`opForceSuccess`/`opDarkPact`). Accesseur PUR en LECTURE SEULE, même
   *  patron que `slotOf` ci-dessus (extraction de `locate` sans son `commit`). Il ouvre le PORTEUR
   *  du jet sans connaître la clé de pending du flux — `undefined` si le pending est fermé,
   *  le `pid` inconnu, ou l'acteur absent de l'état. */
  actorOf: (get: Get, pid?: string) => Combatant | undefined;
  /** ISSUE CANONIQUE du slot visé (`spec.outcome`) — accesseur PUR en LECTURE SEULE, même patron que
   *  `slotOf`/`actorOf`. Elle porte le VERDICT (`won`) **et les chiffres qui le fondent**
   *  (`roll`/`target`) : c'est ce qui rend CONFRONTABLE le ✓/✗ que la rangée imprime et la fenêtre
   *  que le seam ouvre (`isFailed = !won`). Un flux dont le `won` contredit ses propres chiffres ne
   *  peut avoir de ligne à la fois VRAIE et alignée sur le seam — d'où la garde
   *  `rollflow-outcome-invariant`. `null` si le pending est fermé ou le `pid` inconnu. */
  outcomeOf: (get: Get, pid?: string) => TestOutcome | null;
  /** L'issue de chaque Test lancé de la fenêtre que sa clôture ne joue pas (`issueDejaJouee`) et sa décision
   *  (`issueDecideeDe`) : un dé qui n'est pas un Test n'en a pas.
   *  MSRC 56 l.9 ; LDB 17 l.81 ; HEPG 17 l.21 */
  issuesDesTests: (get: Get) => Cloture[];
  annuler: (get: Get, set: Set) => void;
  /** Sombre Pacte (LDB 19 l.17) : +1 Point de Corruption pour RELANCER un Test déjà jeté, répétable
   *  (chaque usage corrompt). Héros only. */
  pactiser: (get: Get, set: Set, pid?: string) => void;
  /** Inversion de Test (LDB 23/LDB 10, `spec.reverse`) : CHOIX du joueur. Talent = jet raté qu'elle
   *  transformerait en réussite ; jeton = libre (réussi ou raté). No-op sans `spec.reverse`, jet non
   *  lancé, ou aucune voie applicable. */
  inverser: (get: Get, set: Set, pid?: string) => void;
  /** Le verbe `inverser` est-il OFFERT (Talent ET/OU jeton applicable) ? Pure (aucune consommation) —
   *  pilote l'affichage du bouton « Inverser » dans la rangée d'influence. `false` sans `spec.reverse`. */
  reverseAvailable: (get: Get<Jeu>, pid?: string) => boolean;
  /** Le dé que le verbe `inverser` compte au lieu d'inverser (`deCompte`), `undefined` sinon. PUR. DPG 34 l.447 */
  compteLeDe: (get: Get<JeuLu>, pid?: string) => number | undefined;
  /** Prévisualisation PURE de l'issue de l'inversion (dé renversé, DR, succès) — rend le choix LISIBLE
   *  avant le clic. `null` sans `spec.reverse`, jet non lancé, ou aucune voie applicable (miroir de
   *  `reverseAvailable`, jamais appelé sans elle en pratique). */
  reversePreview: (get: Get<Jeu>, pid?: string) => IssueDuDe | null;
  /** Ce qui FERME chaque verbe du cycle sur le slot `pid` maintenant (`null` : ouvert), d'après les gardes des ops
   *  (`opRoll`, `gagnerUnAvantage`, `opReroll`, `opBonusSL`, `opDarkPact`, `opForceSuccess`, `opSetForcedRoll`, `offreDeLIssue`, inversion,
   *  annulation) et la clôture `valider`. Sans `pid`, un flux MULTI se juge en fenêtre : son jet posé (`jetPose`), son
   *  annulation tant qu'aucun slot n'est lancé. PUR, lu par `verbesOuverts.ts`. */
  fermetures: (get: Get<JeuLu>, pid?: string) => FermeturesDuJet;
}

// Plomberie d'influence PARTAGÉE (mono ET multi). Chaque opération agit sur un « slot » de jet
// (`PendingBase` : le pending entier en mono, un participant en multi) et écrit son patch via un
// `commit` qui sait OÙ ranger le résultat. Les résolveurs métier sont passés PRÉ-LIÉS (closures sur
// s/p/actor/get) → le même corps sert les deux fabriques sans rien recopier (garde-fou :
// `roll-modal-invariant.hors-store.test.ts`).

/** L'écriture d'un patch sur le slot — SEUL point d'écriture des ops. Rend `false` quand le premier jet du slot est
 *  arrêté par le crochet du flux (`RollFlowSpec.premierJet`) : rien ne s'écrit, et la dépense `depense` (la ressource
 *  que le geste brûle) n'est jouée qu'une fois l'écriture admise. */
export type Commit<P> = (patch: Partial<P>, opts?: { rerolled?: boolean; tenue?: true; forced?: boolean; fixed?: boolean; touch?: boolean; depense?: () => void }) => boolean;

// ── Multi-participants : types des SLOTS d'un flux multi (le câblage vit dans `makeRollFlow` via
//    `spec.multi`). Cf. docs/superpowers/specs/2026-06-14-multi-roll-modal-design.md. ──

/** État d'UN jet dans un groupe (mêmes drapeaux d'influence que le mono). Les flux concrets
 *  l'ÉTENDENT pour porter leur résultat. */
export interface RollParticipant extends PendingBase {
  /** Combattant qui lance ce jet. */
  id: string;
  /** Libellé de rangée (sinon le nom du combattant). */
  label?: string;
  /** Rangée TÉMOIN (lecture seule, façon `MultiRollList`) si faux/absent → pas d'influence. */
  interactive?: boolean;
  /** Difficulté du Test de CE jet — donnée de LIGNE (#1072) : `RollLine` la rend en texte + valeur,
   *  elle n'est JAMAIS une chip de `mods` (réservées au circonstanciel). Sa valeur reste comprise
   *  dans la cible déjà calculée par le flux. */
  difficulty?: Difficulty;
  /** Le cadre du Test de CE jet (`JetDeTest.cadre`). LDB 10 l.19 */
  cadreDuTest?: CadreDuTest;
  /** Valeur cible d'un Test ÉTENDU : sa présence fait de ce jet un Test étendu. LDB 12 l.174 */
  extendedDrTarget?: number;
  /** Cumul AVANT ce jet d'un Test étendu. EDOC 053 l.35 ; LDB 12 l.174 */
  extendedDrDone?: number;
  /** Contexte du Test de CE jet (`rollStep`), lu par la porte des jets (`JetDeTest`). LDB 09 l.126 */
  contexte?: ContexteDeTest;
  /** Sous le contexte `psych`, le Trait Psychologique que CE jet résiste (`rollStep`). CRB 028 l.220 */
  psych?: string;
  /** Le Domaine où CE jet lance ou focalise un Sort (`JetDeTest.domaine`). */
  domaine?: string;
  /** CE jet défend son porteur (`JetDeTest.enDefense`). CRB 036 l.175 */
  enDefense?: true;
  /** Ce Sort est d'un Domaine du Chaos (`JetDeTest.chaosMagic`). */
  chaosMagic?: true;
}

/** Le pending d'un flux multi (parallèle ou séquentiel) porte SES slots. Le câblage vit dans
 *  `makeRollFlow` via `spec.multi = { slots: (p) => p.participants, idOf, replace }`. Étend
 *  `PendingBase` pour satisfaire la contrainte de la fabrique (ses drapeaux d'influence restent
 *  inutilisés au niveau conteneur — l'influence vit sur chaque participant). */
export interface MultiPending<Part extends RollParticipant = RollParticipant> extends PendingBase {
  participants: Part[];
}
