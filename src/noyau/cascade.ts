/**
 * CASCADE séquentielle influençable — cœur générique (régime choisi par l'utilisateur pour les jets
 * de NUIT et de VOYAGE : un jet à la suite de l'autre, chacun influençable par la Chance/Résilience/
 * Pacte, AVANT que sa conséquence ne soit validée). Cf. docs/superpowers/specs/2026-06-14-multi-roll-
 * modal-design.md, Étape 3.
 *
 * Le JET d'une étape est kind-agnostique (Test « +0 » sur `step.target`, géré par `FLOWS.cascade`).
 * La CONSÉQUENCE d'une étape dépend de son `kind` et vit dans la table des appliers (`applierDe`, code,
 * identique hôte/invité — jamais une closure dans le pending, qui est snapshoté/transmis en coop).
 * Une conséquence peut INSÉRER des étapes suivantes (dépendance : un abri réussi réduit le nombre de
 * jets d'Exposition des campeurs).
 *
 * Deux pilotes du MÊME plan d'étapes (zéro duplication de la logique de conséquence) :
 *  - INTERACTIF (`advanceCascade` au fil de la fenêtre de la cascade) — nuit d'une journée, halte ;
 *  - IMMÉDIAT (`runCascadeImmediate`) — repos de plusieurs jours, reprise auto, triche de recette :
 *    on lance chaque étape (RNG, sans influence) et on applique sa conséquence, sans modale.
 */
import { campDuJet, entreeDeRefus, type AttenteDEtape, type EntreeDuJournal, type RaisonDuRefus } from '../engine/journal';
import { nomDe, nomOuAbsence } from '../engine/nom';
import { nomDeLAidant } from './entreprises';
import type { PlayerText } from '../i18n/playerText';
import type { IconId } from '../data/schemas/icons';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { catalogueDu } from '../engine/catalogueDu';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import type { Get, PatchDeFlux, Set } from './flowTypes';
import type { Jeu } from './etat';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import type { ActionsDuNoyau } from './actionsDuNoyau';
import type { Applique, FaitApplique } from '../engine/faits';
import { garderLesFichesDesPnj } from './combatPlacement';
import { testeDeLaCle } from '../engine/skills';
import type { IdDeVoie } from './designations';
import { sommeDesModificateursDR, type Combatant, type Difficulty } from '../engine/types';
import { roll, d100, plageNaturelle, totalDuDe, type RNG, type DiceSpec } from '../engine/dice';
import { deDivise, findTableEntry, type DeDeTable } from '../engine/tables';
import type {
  CascadeStep,
  PendingCascade,
  ReprisePilote,
  SequenceDuPilote,
  RowSurface,
  CascadeRoll,
  BatchParticipant,
  CascadeAggregate,
  CascadeSecondRead,
  CascadeDeDecl,
  CascadeDeTirage,
  CascadeDeResult,
  CascadeTableDecl,
  CascadeTableResult,
  StepEvaluation,
} from './pendings/cascade';
import type { CascadeRollStep, CascadeTestStep, CascadeStepMeta } from './pendings/etape';
import type { OpposedRowFreeze } from './pendings/gels';
import type { Cloture, Suite } from './pendings/cloture';
import type { ForcedPick, RollParticipant } from './rollFlowFactory';
import { refuserGeste } from './refusVisible';
import { libelleDuReglage } from './libelles';
import { gesteDuReglage, type ChoixNomme, type SelectionNommee } from './reglages';
import type { StakeRef } from '../data';
import type { BuiltCascadeStep } from './stepBrand';
import type { SujetDuJet } from '../data/schemas/grammaire/mecanique/valeursDOp';
import { malusDeLaLigne } from './ligneDeJet';
import {
  avecLesRangeesDe,
  avecLaLigneDe,
  candidatsDeLEtape,
  composerLeJet,
  libelleDuTeste,
  entreeDOppositionFigee,
  participantsDuJet,
  surfaceDesEtapes,
  surfaceDeLEtapeA,
  deNuDOffice,
} from './rollSeam';
import { garanti } from '../lib/garanti';
import { getTestPolicy } from '../engine/testPolicy';
import { dataLabel } from '../data/schemas/dataLabel';
import { aiDriven, canFixDie, decidingSeat, influencesLocally, intentAllowedFor, withActingSeat } from './netOwnership';
import { WORLD_STEP_OWNER } from './pendings/cascade';
import type { PendingBase } from './rollFlowFactory';
import { hoteOrphelin, hoteEnAttente, PENDING_BY_JET, slotHote } from './slotsDeJet';
import { attaqueOrpheline, enchainementOuvert } from './etapeDAttaque';
import { modaleActive } from './modalArbiter';
import { recapDe, type RecapLine } from './recapLine';
import { inBattleId, porteurParId } from './monde/combatants';
import { voileDuLieu } from './meteoDuLieu';
import { drDuChefDeGuerreEnVue } from './monde/commandTeam';
import { touchActors } from './combatOrParty';
import { pnjDeSceneHorsRencontre } from './monde/sceneNpc';
import {
  jeterLeD100,
  jeterLeDe,
  type DeJete,
  jeterLeCombine,
  bumpSL,
  cibleBrute,
  cibleDe,
  lireLeSeuil,
  issueAgregee,
  evaluateTest,
  combinerLesTests,
  bestForcedRoll,
  resolveOpposed,
  opposedBranchSuccess,
  estJete,
  hydrateTR,
  refusSansJet,
  cibleMesuree,
  type CeQueTeste,
  type Cible,
  type CibleMesuree,
  type EchecSansJet,
  type JetDeTest,
  type JetPose,
  type TestResult,
  contexteDuJet,
  reverseRoll,
  drCompte,
  forcedTR,
  deciderLeTest,
  jetPose,
  type IssueDecidee,
  auDRRequis,
  sommeDesDRComptes,
} from '../engine/tests';
import { issueDeTest } from '../engine/issueDeTest';
import { trancherParLaTaille } from '../engine/size';
import { battleRng } from './battleRng';
import { laisserPartirLesSortants, piloteInterrompu } from './partyWipe';
import { type AuteurDuGeste, journaliser } from './combatLog';
import { tablesPosees } from './tablesPosees';
import { cloturer, comptePorteursDeSuite, confierAuGeste, confierLaSuite, gesteOuvert } from './effets/suites';
import { MAIN_RENDUE, type SignalDeSuite } from './effets/marche';
import { rendreALEquipage } from './effets/equipage';
import { siegeDe, tenuParUnHumain } from './sieges';
import { voyageursDuMeta } from './voyageursDuTrajet';
import { FENETRE_DU_JET, jouerLaPaireDuJet, jouerLeDrive, jouerLeJetDeLEtape, TOUT_RESOUDRE } from './combatAuto';
import { declarationDuReglageNomme, estFluxRegle } from './reglagesDuJet';
import { fermetureDuReglage } from './rollFlowSpecs';
import { SEQUENCE_HARD_MAX_ROUNDS } from './sequenceContract';
import { noterAuProcesVerbal } from './voyageCadence';
import { faitsDe } from '../engine/faits';
import { infirmerieDuRound, testDeSortie } from './sortieDeLEtat';

/**
 * Conséquence d'une étape, appliquée à la VALIDATION. Mute le héros (via get/set), renvoie ce qu'il a
 * appliqué (`applique`, #295 Lot 0, #4574) et d'éventuelles étapes à INSÉRER juste après
 * l'étape courante (dépendance). Vit dans les tables du jeu — pas dans le pending (coop). `step.result` est
 * garanti non-null si `step.target != null`. `ctx` donne les étapes DÉJÀ jouées
 * (`ctx.steps[0..index-1]` committées) : une escalade cumulative (Exposition au froid : 1ᵉʳ échec →
 * −10 CT/Ag/Dex, 2ᵉ → reste, 3ᵉ → Blessures) lit le nombre d'échecs précédents de CE héros — c'est
 * cette dépendance qui rend la séquence séquentielle.
 *
 * `hero` : le porteur de l'étape (`step.actorId`), lu par `porteurParId` comme sa possession et sa surface (#1426).
 *
 * `applique` (`Applique` : ses entrées de journal et ses faits : la conséquence, jamais le jet que sa rangée dit, `cascade-consequence-guard.test.ts`) est la SEULE voie de dénouement,
 * écrite par le seul goulot `commitStep` — aucun canal de chaîne libre n'existe dans ce type, le compilateur interdit
 * toute réapparition.
 *
 * `insert` est MURÉ (#1262 V2) : une étape insérée porte la marque `BuiltCascadeStep`, donc elle sort
 * d'un constructeur de la porte (`rollSeam`/`revealStep`) — un littéral d'étape monté à la main dans
 * une conséquence ne compile pas. C'est le second canal d'entrée d'étapes du moteur, après la file
 * (`openSequence`) : les deux sont fermés par le type.
 *
 * `stopSequence` (#1426) — LE VERBE SYMÉTRIQUE D'`insert` : la conséquence a repris la main sur la
 * suite du monde (un péril d'auteur ouvre un combat, une transition de scène), et les étapes qui
 * RESTAIENT n'ont plus lieu d'être. Le séquenceur TRONQUE alors la séquence à l'étape courante, au
 * goulot UNIQUE (`commitStep`) que partagent les trois pilotes.
 *
 * C'est la troncature — et non l'ouverture du combat — qui garantit la PARITÉ DE FLUX RNG avec la
 * boucle `for … break` qu'elle remplace : sans elle, les périls suivants rejoueraient leurs dés
 * (au retour du combat pour le pilote interactif, immédiatement pour les deux autres), là où la
 * boucle d'origine sortait sans les tirer.
 *
 * `dejaDites` : l'applier DÉCLARE avoir déjà écrit les entrées de son `applique` au journal, par la voie unique
 * (`journaliser`), et le goulot ne les ré-écrit pas — elles restent AFFICHÉES sur l'étape (`outcome`).
 * Il EXIGE des lignes à désigner (`assertDejaDitesPorteSesLignes`).
 * La classe : un applier qui déclenche LUI-MÊME une continuation écrivante (une reprise) doit dire ce
 * que son dé a DÉCIDÉ avant ce que la continuation en FAIT ; le goulot, qui journalise après l'applier,
 * arriverait derrière. Sépare « affiché sur l'étape » de « journalisé », sans second canal de texte.
 *
 * `suite` : la suite que le goulot joue À LA PLACE de celle de l'étape (`meta.apresSuite`). `nombreDAttaquesSubies` rend
 * une suite vide : il a remis la sienne à la série qu'il ouvre (`SerieSubie.apresSuite`, jouée par `fermerLaSerieSubie`),
 * dont aucun dé ne porte de suite. `operationsDe` rend la sienne au fait de la touche que ses ops ont écrite.
 *
 * `faitsDesEtapesValidees` : les faits que l'application de l'étape a produits pour des étapes DÉJÀ validées de la
 * séquence, par id ; chacune les reçoit au commit. Un seul cas réel : la reprise d'une fenêtre de Blessure critique
 * applique aussi les Blessures subies aux fenêtres d'avant, validées sans rien appliquer (#4574).
 */
export type CascadeApplier = (
  get: Get,
  set: Set,
  step: CascadeStep,
  hero: Combatant | undefined,
  ctx: { steps: CascadeStep[]; index: number },
) => {
  applique?: Applique; dejaDites?: true; insert?: readonly BuiltCascadeStep[]; stopSequence?: true; suite?: Suite;
  faitsDesEtapesValidees?: Readonly<Record<string, FaitApplique[]>>;
} | void;

/** Ce qu'une étape dira en se validant, quand son monteur ne pouvait pas le poser d'avance, lu sur l'état que les
 *  étapes d'avant ont laissé : pour une étape d'AFFICHAGE, à l'arrivée du curseur, ses lignes posées en `outcome` ;
 *  pour une étape à dé, une fois son jet ou sa table tirés. Ses faits sont prévus à la lecture (`faitsAnnonces`).
 *  Déclarer une annonce engage le `kind` à appliquer le MÊME calcul, sans tirer de dé : la fenêtre annonce ce que
 *  « Continuer » applique. */
export type AnnonceDEtape = (s: Jeu, step: CascadeStep, cat: Catalogue) => Applique;

/** Les faits que l'annonce d'une étape prévoit (`AnnonceDEtape`) : une étape d'affichage, ou une étape dont le jet ou la
 *  table est tiré ; aucun pour une autre étape. */
export function faitsAnnonces(s: Jeu, step: CascadeStep, cat: Catalogue = catalogueDuProcessus()): FaitApplique[] {
  const lisible = stepInteraction(step) === 'affichage' || estJete(step.result) || !!step.table?.result;
  return lisible ? faitsDe(tablesPosees().annonces[step.kind]?.(s, step, cat) ?? []) : [];
}

/** La conséquence d'un `kind`, lue aux tables posées (`TablesDuJeu.appliers`). L'affichage de
 *  l'issue de modale a pour source UNIQUE l'`Applique` de l'applier (#295 Lot 2 : sans entrée, la rangée ✓/✗ ±DR
 *  porte alors seule le verdict), sans repli de secours. Ajouter un kind ne touche JAMAIS l'UI. */
export function applierDe(kind: string): CascadeApplier | undefined {
  return tablesPosees().appliers[kind];
}

/**
 * PLI « APRÈS LE DÉ » d'une étape à table — ce que le `kind` dérive du tirage AU MOMENT où il tombe,
 * et qui ne peut PAS être re-dérivé plus tard : la sévérité d'une Blessure critique consomme du RNG
 * même sous dé posé (`engine/critical.resolveCritique`, Sauvagerie/relances), donc la recalculer au rendu
 * donnerait une autre Blessure à chaque redessin. Le pli pose sur l'étape ce que la fenêtre montre
 * (charge de l'applier + `reveal`) : le dé, la ligne et la conséquence parlent d'UN SEUL tirage.
 *
 * Il est appliqué par le SITE UNIQUE de pose d'un `table.result` (`tableStepResolved`), donc par les
 * CINQ pilotes de tirage sans exception (modale, dé posé, curseur posé, « Tout lancer », immédiat) —
 * un pilote qui l'oublierait rendrait une étape à table résolue mais SANS sa dérivée.
 *
 * Un pli PEUT être impur (RNG) : le site unique le MÉMORISE donc par valeur de dé sur l'étape, et ne
 * le rappelle que pour une valeur jamais vue — cf. `tableStepResolved` pour le contrat exact.
 */
export type CascadeTableFold = (step: CascadeStep, get: Get) => CascadeStep;

/** La clôture de cascade (`dispatchCascadeDone`, `combatSlice`), qui ferme sur le propriétaire de
 *  l'état : `brancherLeJeu` la pose. Lue par la reprise d'une séquence que le pilote immédiat a
 *  parquée (`resumeSuspendedCascade`), par « Tout résoudre » (`toutResoudre`), par la journée de
 *  route allée au bout (`jouerLaJournee`) et par la sortie d'hôte (`sortirDeLHote`), qui la joue comme la
 *  validation d'une étape : `null` quand la séquence n'a pas de dénouement à rendre. */
type ClotureDeCascade = (done: PendingCascade | null) => void;
let clotureInjectee: ClotureDeCascade | undefined;
export function setClotureDeCascade(fn: ClotureDeCascade | undefined): void { clotureInjectee = fn; }
function clotureDeCascade(done: PendingCascade | null): void {
  if (!clotureInjectee) throw new Error('[cascade] clôture de cascade non posée (`brancherLeJeu`)');
  clotureInjectee(done);
}

/** L'issue de domaine d'un Test étendu clos (`TestEtendu.outcome`, table `issuesDeTestEtendu`) : il a `atteint` sa cible, ou
 *  ses Rounds sont épuisés. MDG 15 l.274-286 */
export type ExtendedTestOutcomeApplier = (get: Get, set: Set, clos: import('./pendings/testEtendu').TestEtenduClos, atteint: boolean) => { applique?: Applique } | void;

/**
 * TABLES tirables par une étape (`CascadeStep.table.tableId`, `TablesDuJeu.tablesTirables` et
 * `famillesTirables`) — déclarées par les modules de DOMAINE : le cœur générique ne nomme aucune table. `rows` porte les fourchettes `[min,max]` + l'id STABLE de
 * chaque ligne (le lookup est `findTableEntry`, brique partagée) ; `lines` rend les lignes
 * d'affichage de la ligne tirée, formatées par le MOTEUR du domaine (source unique du texte).
 *
 * Distinct des tables d'EFFETS (`data/effectTables.ts`, `findEffectTableById`) : celui-là
 * résout des lignes `{min,max,ops}` — un `GameOp[]` appliqué à une cible, sans id de ligne stable ni
 * issue hors-ops (Effondrement, note verbatim). Les deux partagent la brique de lookup, pas la forme.
 */
export interface TableStepRow {
  min: number;
  max: number;
  /** id STABLE de la ligne (toute logique s'y attache — jamais le libellé). */
  id: string;
  /** Libellé de la ligne — AFFICHAGE seul (picker de lignes). Les `rows` sont la table du domaine, telle que
   *  son module la lit (`tableDesCritiquesDeStructure` porte déjà son `label`) : zéro duplication. */
  label?: string;
}

/** CONTEXTE d'un tirage sur table — ce que le résolveur transmet au formateur de lignes quand son
 *  pilote en dispose. Un seul membre : l'accès à l'état, en LECTURE. */
export interface TableStepCtx {
  get: Get;
}

export interface TableStepDef {
  /** Libellé de la table (rangée `TableRollLine`). */
  label: string;
  /** Le dé de la table, LU SUR SA DONNÉE (`engine/tables.deDeLaTableTiree`) — seul porteur du dé d'une
   *  étape à table : la déclaration n'en porte aucun (#1667). */
  die: DeDeTable;
  rows: TableStepRow[];
  /** Modificateur VIVANT, lu sur l'état et le porteur de l'étape à l'instant du TIRAGE (`liveTableDecl`) : celui
   *  que la règle date du LANCER. LDB 40 l.46 ; LSS 38 l.86 */
  modVivant?: (s: Jeu, porteur: Combatant, step: CascadeStep) => number;
  /** Lignes d'affichage de la ligne atteinte par le dé EFFECTIF (formatage du moteur de domaine).
   *
   *  `ctx` — CONTEXTE DU TIRAGE, transmis par le résolveur quand son pilote en a un (`{ get }`).
   *  Il existe parce qu'une ligne de table ne dit pas toujours la même chose selon l'ÉTAT au moment
   *  du dé : une même fourchette peut porter deux issues (atteindre un nombre cible, ou le passer au
   *  joueur suivant — `NADJ 16 l.17`), et un libellé figé à la DÉCLARATION annoncerait la
   *  fourchette au lieu de ce qui vient d'arriver. Le socle ne connaît toujours aucun domaine : il
   *  transmet l'accès, il ne lit rien. Absent (résolveur PUR, moteur hors store) : la table rend son
   *  libellé de fourchette — toute implémentation doit rester correcte sans `ctx`. */
  lines: (effectiveRoll: number, ctx?: TableStepCtx) => string[];
  /** Catégorie Codex où vivent les LIGNES de cette table (`criticalsTete`, `mutations`,
   *  `artilleryMisfire`…). Déclarée ICI parce que la table est le seul endroit qui la connaisse : un
   *  même `kind` d'étape tire sur N tables (une Blessure critique se joue sur celle de SA
   *  Localisation). C'est elle qui fait DESCENDRE l'enjeu à la ligne jouée après le tirage
   *  (`stakeAtTableRow`) ; absente, l'enjeu reste au foyer du `kind`. */
  entryCategory?: string;
  /** Sa rangée ne se lit qu'à la fenêtre qui l'a tirée : nulle révélation ne la suit. Tirée d'office (`deNuDOffice`), elle s'y arrête. */
  seLit?: true;
}

/**
 * FAMILLE de tables DÉRIVÉES d'un dataset (#1692) — ses ids ET ses defs se redemandent à CHAQUE
 * lecture, la famille portant son mémo (`memoParVersion`, `src/data/versionDataset.ts`). Une saison
 * retirée au Codex quitte les tables tirables, une saison ajoutée y entre sans rechargement : la
 * reprise d'une cascade sauvegardée lit la même chose que la fenêtre qui a ouvert l'étape.
 *
 * La famille EST son mémo : un accesseur qui rend la table des defs à cet instant. Une famille de
 * plus coûte donc UNE entrée de `famillesTirables`, pas une paire `ids`/`def` recopiée.
 */
export type TableStepFamily = (cat: Catalogue) => ReadonlyMap<string, TableStepDef>;

/** LECTURE UNIQUE des tables tirables posées — celles écrites au code d'abord (Critiques par
 *  Localisation, Incantations imparfaites, Incidents de Tir par Salve…), les familles ensuite. */
export function tableStepDef(tableId: string, cat: Catalogue = catalogueDuProcessus()): TableStepDef | undefined {
  const { tablesTirables, famillesTirables } = tablesPosees();
  const statique = tablesTirables[tableId];
  if (statique) return statique;
  for (const famille of famillesTirables) {
    const def = famille(cat).get(tableId);
    if (def) return def;
  }
  return undefined;
}

/** TOUS les ids tirables à cet instant — écrits au code + familles, sans doublon. */
export function tableStepIds(cat: Catalogue = catalogueDuProcessus()): string[] {
  const { tablesTirables, famillesTirables } = tablesPosees();
  return [...new Set([...Object.keys(tablesTirables), ...famillesTirables.flatMap((f) => [...f(cat).keys()])])];
}

/**
 * DÉCLARATION RÉSOLUE à l'instant du tirage — SITE UNIQUE qui compose une `CascadeTableDecl` : le
 * modificateur VIVANT de la table (`TableStepDef.modVivant`, lu au porteur de l'étape) est versé dans
 * `mod`, qui reste additif. Tout pilote de tirage passe par ici, et la surface qui OFFRE la pose
 * (mode table) aussi : sinon la ligne montrée et la ligne appliquée divergeraient dès que l'état
 * bouge entre l'ouverture de l'étape et le dé (rafale de Colères, LDB 40 l.46).
 */
export function liveTableDecl(s: Jeu & Partial<CatalogueDeLaPartie>, step: CascadeStep): CascadeTableDecl {
  const decl = step.table as CascadeTableDecl;
  const { modVivant } = tableDuTirage(decl, catalogueDu(s));
  const porteur = modVivant && step.actorId !== undefined ? porteurParId(s, step.actorId) : undefined;
  return modVivant && porteur ? { ...decl, mod: (decl.mod ?? 0) + modVivant(s, porteur, step) } : decl;
}

/** LA TABLE d'un tirage déclaré — refus NOMMÉ quand elle manque, jamais un repli sur une autre table ni
 *  un dé deviné. Une table RETIRÉE de la donnée rend IRRÉSOLUBLE toute cascade persistée sur son id ;
 *  aucune migration de sauvegarde (`.claude/memory/user-arbitrage-saves-reset-pas-migration.md`). */
function tableDuTirage(decl: CascadeTableDecl, cat: Catalogue): TableStepDef {
  const def = tableStepDef(decl.tableId, cat);
  if (!def) {
    throw new Error(
      `table d'étape « ${decl.tableId} » introuvable — jamais déclarée (tablesTirables) ou table retirée de la donnée.`,
    );
  }
  return def;
}

/** LES DÉS d'un tirage sur TABLE : ceux de la table (#1667), lus par le résolveur comme par les bornes
 *  de saisie. */
export function tableSpec(decl: CascadeTableDecl, cat: Catalogue = catalogueDuProcessus()): DeDeTable {
  return tableDuTirage(decl, cat).die;
}

/**
 * LE ROULAGE d'un dé d'étape (#1508) — GESTE UNIQUE de tout tirage de la porte, quelle que soit sa
 * LECTURE (nue ou en table) : `forcedRoll` FIGE le naturel (dé posé par un siège, injection d'un
 * résolveur moteur), sinon `n` dés de `sides` faces sont totalisés. Deux jets dont l'un se garde passent par la
 * porte de garde (`rollSeam.gardeDeDeuxJets`), jamais par ce geste.
 *
 * Le TOTAL est `totalDuDe(spec, naturel)`, divisé (`deDivise`), `+ mod` : c'est lui que la conséquence consomme (dé nu) ou que le
 * lookup lit (table, où il est le dé EFFECTIF). Le modificateur vivant d'une table a déjà été versé dans
 * `mod` par le site unique de composition (`liveTableDecl`). PUR (RNG injecté), aucun concept de domaine.
 */
export function roulerDe(decl: CascadeDeTirage, spec: DiceSpec, rng: RNG): CascadeDeResult {
  // FAIL-FAST, jamais un plancher SILENCIEUX : une déclaration à `n`/`sides` non positifs ne tire
  // rien, et la caler à 1 rendrait un dé que personne n'a déclaré. La porte, elle, REFUSE la
  // déclaration en amont (`rollSeam.dieStep`) ; ici c'est le dernier verrou, pour les deux porteurs.
  if (!(spec.n > 0) || !(spec.sides > 0)) {
    throw new Error(`roulerDe : dés non tirables (${spec.n}d${spec.sides}) — aucun dé à jeter.`);
  }
  const natural = decl.forcedRoll ?? roll(spec.n, spec.sides, rng);
  return { roll: natural, total: deDivise(totalDuDe(spec, natural), decl.diviseur) + (decl.mod ?? 0) };
}

/** PLAGE de ce qu'un siège pose à un dé NU : son naturel, ou le compte des dés d'un lot lu dé par dé. PURE. */
const plageDuDeNu = (de: CascadeDeDecl): { min: number; max: number } =>
  (de.chacunSous === undefined ? plageNaturelle(de.spec) : { min: 0, max: de.spec.n });

/** LE ROULAGE d'un dé NU selon sa lecture : le total de ses dés (`roulerDe`), ou un lot lu dé par dé (`chacunSous`), dont
 *  le compte posé par un siège va aux premiers rangs. PUR (RNG injecté). */
export function roulerLeDeNu(de: CascadeDeDecl, rng: RNG): CascadeDeResult {
  const { chacunSous, spec, forcedRoll } = de;
  if (chacunSous === undefined) return roulerDe(de, spec, rng);
  const rangs = Array.from({ length: spec.n }, (_, i) => i).filter((i) => (forcedRoll === undefined ? roll(1, spec.sides, rng) <= chacunSous : i < forcedRoll));
  return { roll: rangs.length, total: rangs.length, rangs };
}

/**
 * RÉSOLVEUR UNIQUE d'un tirage sur table (#942 L2) — la COMPOSITION des deux gestes que #1508 a
 * séparés : `roulerDe` (le dé, commun à toutes les lectures) puis `lireEnTable` (la lecture). Rien de
 * propre à la table ne subsiste dans le tirage lui-même. PUR (RNG injecté), aucun concept de domaine.
 */
export function rollTableStep(decl: CascadeTableDecl, rng: RNG, ctx?: TableStepCtx): CascadeTableResult {
  const def = tableDuTirage(decl, ctx?.get().catalogue ?? catalogueDuProcessus());
  return lireLaTable(def, decl, roulerDe(decl, def.die, rng), ctx);
}

/**
 * LA LECTURE EN TABLE d'un dé déjà tombé (#1508) — le TOTAL sert de dé EFFECTIF au lookup (convention
 * de l'op `rollTable`, `engine/ops.ts`), `findTableEntry` (brique partagée) trouve la ligne, et
 * l'issue porte son id stable + ses lignes. PURE.
 *
 * Une table absente est signalée par son `tableId`. `clamp` borne le dé effectif des tables qui le
 * déclarent. Un dépassement des bornes nomme la table, le dé naturel et le modificateur.
 * À l'intérieur des bornes, `findTableEntry` signale un jet qui n'a aucune rangée.
 */
export function lireEnTable(decl: CascadeTableDecl, de: CascadeDeResult, ctx?: TableStepCtx): CascadeTableResult {
  const def = tableDuTirage(decl, ctx?.get().catalogue ?? catalogueDuProcessus());
  return lireLaTable(def, decl, de, ctx);
}

/** LA LECTURE d'un dé tombé sous la def `def` de sa table (`tableStepDef`), lue au catalogue de l'appelant. PURE. */
export function lireLaTable(def: TableStepDef, decl: CascadeTableDecl, de: CascadeDeResult, ctx: TableStepCtx | undefined): CascadeTableResult {
  const lo = def.rows[0].min;
  const hi = def.rows[def.rows.length - 1].max;
  const total = decl.inverse ? reverseRoll(de.roll) + (decl.mod ?? 0) : de.total;
  const die = decl.clamp === undefined ? total : Math.max(decl.clamp === 'plage' ? Math.min(total, hi) : total, lo);
  if (die < lo || die > hi) {
    throw new Error(
      `rollTableStep : dé effectif ${die} hors de la plage [${lo}, ${hi}] de la table « ${decl.tableId} » (dé naturel ${de.roll}, mod ${decl.mod ?? 0}).`,
    );
  }
  const row = findTableEntry(def.rows, die);
  return { roll: de.roll, die, id: row.id, lines: def.lines(die, ctx) };
}

/**
 * RE-POSE POST-TIRAGE de l'enjeu d'une étape à TABLE (#1117 L2) — l'étape énonce son enjeu à la
 * CONSTRUCTION, mais la LIGNE jouée n'existe qu'APRÈS le dé : tant que le tirage n'est pas tombé,
 * l'enjeu ne peut parler que du `kind` (« une Blessure critique »), jamais de ce qui vient d'arriver
 * (« Blessure majeure à l'œil »). Cette fonction fait descendre la clé à l'entrée tirée, en versant
 * la catégorie Codex DÉCLARÉE PAR LA TABLE (`TableStepDef.entryCategory`) — le pilote de tirage n'a
 * donc rien à nommer, et un `kind` qui tire sur N tables descend chaque fois dans la bonne.
 *
 * SANS enjeu posé, table sans catégorie, ou enjeu AUTHORÉ par un document (aucune clé de dataset où
 * descendre) : la référence est rendue TELLE QUELLE (repli déclaré sur le foyer du `kind`, jamais un
 * renvoi fabriqué). PURE.
 */
export function stakeAtTableRow(
  stake: StakeRef | undefined, decl: CascadeTableDecl, result: CascadeTableResult, cat: Catalogue = catalogueDuProcessus(),
): StakeRef | undefined {
  const category = tableStepDef(decl.tableId, cat)?.entryCategory;
  if (!stake || !category || !('key' in stake)) return stake;
  return { ...stake, key: { ...stake.key, entryId: result.id, entryCategory: category } };
}

/**
 * Étape à table RÉSOLUE : la déclaration qui a tiré + son résultat + l'enjeu redescendu à la ligne
 * jouée + le PLI post-dé du `kind` (table `plis`). SITE UNIQUE de la pose d'un `table.result`
 * sur une étape — les CINQ pilotes de tirage (modale, dé posé, curseur posé, résolution forcée,
 * cascade immédiate) passent par ici, sinon l'un d'eux laisserait l'enjeu au `kind` pendant que les
 * autres l'ont fait descendre, et rendrait une étape tirée sans sa dérivée.
 *
 * CE QUI EST GARANTI — pour UNE étape donnée, un dé posé rend TOUJOURS la même conséquence : la
 * dérivée est MÉMORISÉE sur l'étape (`step.foldMemo`, keyée par la valeur du dé) et re-servie
 * telle quelle, le pli n'étant rappelé que pour une valeur jamais vue sur cette étape. Un pli IMPUR
 * (la sévérité d'un Critique consomme du RNG même sous dé posé) rendrait sinon une Blessure
 * différente à chaque re-pose de la même valeur, et la fenêtre mentirait sur son propre dé.
 *
 * CE QUI N'EST PAS GARANTI — l'ORDRE des dés SUIVANTS après une exploration de poses : la valeur
 * re-servie ne consomme PAS de RNG, celle qui est découverte en consomme. Explorer 76 → 20 → 76
 * rend bien deux fois le même Critique sur 76, mais le flux d'aléa a avancé d'un tirage de plus que
 * si le joueur avait posé 76 d'emblée. Le mémo est un contrat de CONSÉQUENCE, pas de séquence.
 */
export function tableStepResolved(step: CascadeStep, decl: CascadeTableDecl, result: CascadeTableResult, get: Get): CascadeStep {
  const fold = tablesPosees().plis[step.kind];
  const posee = tableStepPosee(step, decl, result, get().catalogue);
  if (!fold) return posee;
  const memo = step.foldMemo;
  const cle = String(result.roll);
  const deja = memo?.[cle];
  if (deja) return { ...deja, foldMemo: memo };
  const { foldMemo: _sansMemo, ...plie } = fold(posee, get);
  return { ...plie, foldMemo: { ...(memo ?? {}), [cle]: plie } };
}

/** LA PART PURE de la pose ci-dessus — la déclaration qui a tiré, son résultat, l'enjeu redescendu, et RIEN d'autre. */
export function tableStepPosee(step: CascadeStep, decl: CascadeTableDecl, result: CascadeTableResult, cat: Catalogue): CascadeStep {
  const stake = stakeAtTableRow(step.stake, decl, result, cat);
  return { ...step, table: { ...decl, result }, ...(stake ? { stake } : {}) };
}

/** Type d'INTERACTION d'une étape, inféré de ses champs (zéro migration des étapes-jet existantes) :
 *  un Test (`target`, ou l'attaque déclarée `meta.coup`), un TIRAGE SUR TABLE non résolu (`table` sans `result`, #942 L2), un DÉ NU non
 *  résolu (`de` sans `result`, #1508 — même dé, même pose, lecture nue), un batch multi
 *  (`participants` — seam de jet #275 Décision 4 cran 1, UNE rangée par contributeur), une SAISIE
 *  NUMÉRIQUE bornée (`quantity`, #1279 Sf), un choix du joueur (`options`), ou un pur affichage
 *  (aucun des six). */
export function stepInteraction(step: CascadeStep): 'jet' | 'table' | 'de' | 'batch' | 'quantite' | 'choix' | 'affichage' {
  if (step.target != null || step.meta?.coup) return 'jet';
  if (step.table != null && step.table.result == null) return 'table';
  if (step.de != null && step.de.result == null) return 'de';
  if (step.participants != null) return 'batch';
  if (step.quantity != null) return 'quantite';
  if (step.options != null) return 'choix';
  return 'affichage';
}

/** L'étape est-elle prête à être validée ? jet → lancée (`result`, celui de l'attaque sous `meta.coup`) ; table → tirée (`table.result`) ;
 *  batch → TOUS les participants INTERACTIFS ont un `result` ; quantité → un nombre est posé
 *  (`amount` — le mint en pose un d'ouverture, cf. `rollSeam.quantityStep`) ; choix → tranchée
 *  (`chosen`) ; affichage → toujours, sauf une étape HÔTE dont la fenêtre n'a pas rendu sa donnée
 *  (`slotsDeJet.hoteEnAttente`, #1765), l'offre de frappe suivante d'un enchaînement ouvert (`enchainementOuvert`, #5636) et une
 *  étape qui attend ce qu'un réglage engage (`aEngager`).
 *
 *  CONTRAT d'une rangée TÉMOIN (`interactive:false`) : elle NAÎT avec son `result` — c'est son
 *  PRODUCTEUR qui le roule à la construction (`coureurs.rangeeDeCourse`). Rien ne
 *  roule les rangées d'une étape ouverte : `rollBatchParticipants` n'est appelé QUE par les pilotes
 *  « tout résoudre »/immédiat (`resolveRemainingCascade`/`runCascadeImmediate`). Une témoin sans
 *  `result` n'en obtiendrait donc jamais — et comme elle ne freine pas ce prédicat, son jet serait
 *  simplement PERDU à la validation. */
export function stepReady(step: CascadeStep, s: Partial<Jeu>): boolean {
  if (step.committed) return true;
  switch (stepInteraction(step)) {
    case 'jet': return !!(step.meta?.coup ? step.meta.coup.result : step.result);
    case 'table': return !!step.table!.result;
    case 'de': return !!step.de!.result;
    case 'batch': return step.participants!.every((p) => p.interactive === false || !!p.result);
    case 'quantite': return step.amount != null;
    case 'choix': return step.chosen != null;
    case 'affichage': return !step.aEngager && !hoteEnAttente(s, step) && !enchainementOuvert(s, step);
  }
}

export function fermetureHoteDeToutResoudre(s: Jeu, etape: CascadeStep): 'etapeHoteEnAttente' | 'horsSiege' | null {
  if (stepInteraction(etape) !== 'affichage' || stepReady(etape, s)) return null;
  const { verbe, flux } = TOUT_RESOUDRE;
  return intentAllowedFor(s, decidingSeat(s), verbe, [flux]) ? 'etapeHoteEnAttente' : 'horsSiege';
}

/**
 * BORNE d'une saisie de quantité — SITE UNIQUE : la valeur est ramenée dans `[min, max]` et calée sur
 * le pas déclaré depuis `min` (une étape qui compte de 5 en 5 ne rend pas 7). Le poseur d'état
 * (`setCascadeAmount`) et le mint (`rollSeam.quantityStep`) l'appellent tous deux : la valeur
 * d'OUVERTURE et la valeur SAISIE obéissent à la même règle, sinon l'ouverture pourrait porter un
 * nombre que le compteur ne sait plus atteindre. PURE.
 */
export function clampStepAmount(q: NonNullable<CascadeStep['quantity']>, n: number): number {
  // TOTALE : un champ numérique vidé rend `NaN` (`Number('')`), qui traverserait toute comparaison
  // (`NaN < min` est faux, `Math.min` le propage) et poserait un `amount` illisible. Seul `NaN` est
  // hors domaine — un infini, lui, tombe naturellement sur la borne qu'il vise.
  if (Number.isNaN(n)) return q.min;
  const pas = Math.max(1, Math.floor(q.step ?? 1));
  const cale = q.min + Math.round((Math.round(n) - q.min) / pas) * pas;
  return Math.min(q.max, Math.max(q.min, cale));
}

/** La SECONDE LECTURE du jet `result` d'un Test combiné, sous la déclaration `second` de son étape : celle que son dé a
 *  mesurée (`TestResult.secondeLecture`). `undefined` sans déclaration ni jet. LDB 12 l.202-208 */
export function secondReadOf(second: CascadeSecondRead | undefined, result: CascadeRoll | null | undefined):
{ label: string; target: number; base?: number; difficulty?: Difficulty; roll: number; sl: number; success: boolean; sansDe?: true } | undefined {
  if (!second || !result) return undefined;
  const b = garanti(result.secondeLecture, second.teste.skill?.id ?? second.teste.characteristic, 'seconde lecture du jet');
  return {
    label: second.label,
    target: second.target,
    ...(second.base != null ? { base: second.base } : {}),
    ...(second.difficulty ? { difficulty: second.difficulty } : {}),
    roll: b.roll,
    sl: b.sl,
    success: b.success,
    ...(result.sansDe && b.success ? { sansDe: true as const } : {}),
  };
}

/** Le jet `jet` de l'étape `step`, tel qu'une opposition le lit : une issue décidée l'y tranche (`dOffice`). LDB 12 l.160 ;
 *  HEPG 17 l.21 */
export const jetDeLOpposition = (step: Pick<CascadeStep, 'base' | 'decidee'>, jet: CascadeRoll, cat: Catalogue): TestResult =>
  ({ ...hydrateTR({ ...jet, base: step.base }, cat), ...(step.decidee ? { dOffice: true as const } : {}) });

/** Le Test opposé de deux étapes jetées, `attaque` contre `defense`, chacune son issue entière (`issueEntiere`) : le juge
 *  (`resolveOpposed`) et les deux Tests qu'il a lus. LDB 12 l.160 ; CRB 024 l.83 */
export function issueOpposee(attaque: CascadeStep, defense: CascadeStep, cat: Catalogue) {
  const [a, d] = [attaque, defense].map((etape) => {
    const r = issueEntiere(etape);
    return jetDeLOpposition(etape, garanti(estJete(r) ? r : undefined, etape.id, 'Test opposé jeté'), cat);
  });
  return { ...resolveOpposed(a, d, getTestPolicy(cat), 'attaquant'), a, d };
}

/** L'issue ENTIÈRE du jet d'une étape ou d'une rangée `p` : un Test combiné (`second`) n'est réussi que si ses deux
 *  lectures le sont, au DR de la plus faible ; une issue décidée vaut pour les deux. LDB 12 l.206 */
export function issueEntiere<P extends Pick<PendingBase, 'decidee'> & { second?: CascadeSecondRead; result?: CascadeRoll | EchecSansJet | null }>(p: P): P['result'] {
  const r = p.result;
  const b = estJete(r) && !p.decidee ? secondReadOf(p.second, r) : undefined;
  return (b && estJete(r) ? { ...r, success: r.success && b.success, sl: Math.min(r.sl, b.sl) } : r) as P['result'];
}

/**
 * ISSUE d'un jet de cascade OPPOSÉ à un jet d'adversaire FIGÉ — SOURCE UNIQUE (étape MONO du flux
 * `cascade`, rangée d'une étape BATCH) : `resolveOpposed` est le SEUL juge (LDB 12 l.160) et
 * `opposedBranchSuccess` la SEULE lecture de branche (statu quo à l'égalité parfaite). `bonusSL`
 * s'ajoute au DR du défenseur AVANT l'opposition (Piège-lame, LDB 62 l.280) sans entrer dans le `sl`
 * reporté ; `selonLaTaille` impose l'issue d'un Test opposé de Force (LDB 85 l.378) ; `statuQuo` marque l'égalité parfaite — rien ne s'est passé, ce n'est pas un Test raté.
 *
 * `defBase` = le Niveau de Compétence NU du défenseur, quand l'émetteur l'a posé : il n'entre QUE
 * dans l'opposition. Absent ⇒ les deux camps retombent sur leurs cibles (tout-ou-rien d'`openValues`) :
 * le dé est jeté sur une cible DÉJÀ modifiée, l'opposer à un `base` d'attaquant comparerait deux
 * grandeurs distinctes. PURE.
 */
export function resoudreOppositionDeCascade(def: TestResult, opp: OpposedRowFreeze, defBase?: number) {
  const initiateur = opp.sansInitiateur ? null : opp.defenderMustWin ? 'defenseur' : 'attaquant';
  const issue = resolveOpposed(opp.aT, { ...bumpSL(def, opp.bonusSL ?? 0), base: defBase }, undefined, initiateur);
  return opp.selonLaTaille ? trancherParLaTaille(issue, opp.selonLaTaille) : issue;
}

/** L'opposition d'une étape mono jetée `jet` contre le jet figé de son `meta.opposed` (`resoudreOppositionDeCascade`) ;
 *  `undefined` pour une étape non opposée. LDB 12 l.160 */
export function oppositionDeLEtape(step: CascadeStep, jet: CascadeRoll) {
  const fige = stepOpposedFreeze(step);
  return fige && resoudreOppositionDeCascade(hydrateTR({ ...jet, base: step.base }), fige, step.base);
}

export function opposedCascadeRoll(def: TestResult, opp: OpposedRowFreeze, target: number, defBase?: number): CascadeRoll {
  const o = resoudreOppositionDeCascade(def, opp, defBase);
  return {
    ...cibleMesuree(def), roll: def.roll, target, sl: def.sl,
    success: opposedBranchSuccess(o, opp.defenderMustWin),
    ...(o.winner === 'egalite' ? { statuQuo: true as const } : {}),
  };
}

/**
 * LA LECTURE D'UN DÉ D'ÉTAPE (#1426) — expression UNIQUE des deux évaluations (`CascadeStep.evaluation`),
 * lue par les TROIS pilotes (interactif `FLOWS.cascade`, « tout résoudre », immédiat) et par les
 * rangées batch. Deux lectures, jamais une troisième :
 *  - `'test'` (défaut) : la lecture WFRP complète, déléguée à `evaluateTest` (bandes LDB 12 l.28 + DR) ;
 *  - `'seuil'` : `dé ≤ nombre visé`, DR nul, aucune bande — le pourcentage tel que le RAW l'écrit.
 * La CIBLE n'est jamais écrêtée en mode seuil : un nombre visé de 100 vaut 100 %.
 */
export function lireDeEtape(roll: number, target: number, evaluation?: StepEvaluation): CascadeRoll {
  if (evaluation === 'seuil') return { roll, target, ...lireLeSeuil(roll, target) };
  const ev = evaluateTest(roll, cibleDe({ target }));
  return { roll, target, sl: ev.sl, success: ev.success };
}

/** Les modificateurs négatifs que nomme une étape, une rangée ou une seconde lecture, pour son jet (`malusDeLaLigne`). */
const malusNomme = (l: Parameters<typeof malusDeLaLigne>[0]): Pick<JetDeTest, 'malus'> => {
  const malus = malusDeLaLigne(l);
  return malus ? { malus } : {};
};

/** Le cadre que range une étape ou une rangée, pour son jet. LDB 10 l.19 */
const cadreRange = (p: Pick<RollParticipant, 'cadreDuTest'>): Pick<JetDeTest, 'cadre'> => (p.cadreDuTest ? { cadre: p.cadreDuTest } : {});

/** Le jet de Test d'une étape (#4848) : son porteur (`null` pour une étape du MONDE), ce qu'elle teste, son cadre, ses malus
 *  nommés et l'Avantage que son geste dépense (`meta.avantage`). */
export function jetDeLEtape(st: CascadeTestStep): JetDeTest {
  const elanEngage = st.meta?.avantage;
  return {
    porteur: st.actorId ?? null, teste: st.teste, ...cadreRange(st), ...contexteDuJet(st), ...malusNomme(st),
    ...(typeof elanEngage === 'number' && elanEngage ? { elanEngage } : {}),
  };
}

/** Le jet de Test d'une rangée de bande (#4848) : son porteur (`null` pour le MONDE), ce qu'elle teste et son cadre. */
export function jetDeLaRangee(p: BatchParticipant): JetDeTest {
  return { porteur: p.id === WORLD_STEP_OWNER ? null : p.id, teste: p.teste, ...cadreRange(p), ...contexteDuJet(p), ...malusNomme(p) };
}

/** Le jet de la seconde lecture `second` du Test combiné de `jet`, au même cadre. LDB 12 l.206 */
const jetDuSecond = ({ malus: _malus, ...jet }: JetDeTest, second: CascadeSecondRead): JetDeTest => ({ ...jet, teste: second.teste, ...malusNomme(second) });

/** Le dé `roll` jeté pour `jet`, celui d'une étape ou d'une rangée `p` : un Test combiné (`second`) jette sa seconde
 *  lecture sur le même dé (`jeterLeCombine`), chacune observée. `force` : la réussite forcée (Résilience ;
 *  `forcedTR`), que la seconde lecture suit à son propre DR. LDB 12 l.206 ; LDB 17 l.68 */
export function jeterLEtape(
  jet: JetDeTest, p: CibleMesuree & { second?: CascadeSecondRead }, tire: number | DeJete, force?: { plancher: number },
  cat: Catalogue = catalogueDuProcessus(),
): TestResult {
  const cible = cibleDe(p);
  const roll = typeof tire === 'number' ? tire : tire.roll;
  if (force) return avecLaSeconde(jet, p, forcedTR(jet, roll, cible, force, undefined, undefined, cat), (j, r, c) => forcedTR(j, r, c, { plancher: 0 }, undefined, undefined, cat));
  return p.second ? jeterLeCombine(jet, jetDuSecond(jet, p.second), roll, cible, cibleDe(p.second), undefined, cat) : jeterLeDe(jet, tire, cible, undefined, undefined, cat);
}

/** Le jet `t` d'une étape ou d'une rangée `p`, sa seconde lecture jugée par `lire` sur le même dé quand elle en déclare
 *  une. LDB 12 l.206 */
export function avecLaSeconde(jet: JetDeTest, p: { second?: CascadeSecondRead }, t: TestResult, lire: (jet: JetDeTest, roll: number, cible: Cible) => TestResult): TestResult {
  return p.second ? combinerLesTests(t, lire(jetDuSecond(jet, p.second), t.roll, cibleDe(p.second))) : t;
}

/** Le jet `t`, inversé depuis le jet posé `avant`, sa seconde lecture relue sur le dé inversé contre la cible qu'elle avait
 *  mesurée. LDB 12 l.42, l.206 */
export function avecLaSecondeInversee(t: TestResult, avant: JetPose): TestResult {
  return avant.secondeLecture ? combinerLesTests(t, evaluateTest(t.roll, cibleBrute(avant.secondeLecture))) : t;
}

/** Le jet d'une étape ou d'une rangée `p` à l'issue décidée d'office, sans ré-opposition : la réussite prend le DR de
 *  l'étape (`drDuJetDeCascade`) ; un Test combiné suit la décision à ses deux lectures. LDB 10 l.1016-1020 ; CRB 021 l.514 ; HEPG 17 l.21 */
export function deciderLEtape(jet: JetDeTest, p: Parameters<typeof drDuJetDeCascade>[0] & CibleMesuree & { second?: CascadeSecondRead }, decidee: IssueDecidee): CascadeRoll {
  const t = deciderLeTest(jet, cibleDe(p), decidee);
  if (p.second) deciderLeTest(jetDuSecond(jet, p.second), cibleDe(p.second), decidee);
  return t.success ? drDuJetDeCascade(p, t) : { ...jetPose(t), target: p.target };
}

/**
 * LE ROULAGE d'un dé d'étape — UN d100 dans les deux modes (parité de flux RNG garantie), aucun quand l'étape
 * porte son dé (`meta.deImpose`), puis `lireDeEtape`. En mode `'test'` la cible passe par `rollTest` (qui l'écrête aux bornes de
 * `TestPolicy`) ; en mode `'seuil'` le dé est NU et la cible intacte.
 */
export function roulerDeEtape(st: CascadeRollStep, rng: RNG): CascadeRoll {
  if (st.evaluation === 'seuil') return lireDeEtape(d100(rng), st.target, st.evaluation);
  const jet = jetDeLEtape(st);
  return drDuJetDeCascade(st, jeterLEtape(jet, st, st.meta?.deImpose ?? jeterLeD100(jet, cibleDe(st), rng)), stepOpposedFreeze(st));
}

/** Jet d'UN participant batch — GÉNÉRIQUE : d100 contre sa cible EFFECTIVE (`target`, difficulté déjà
 *  appliquée à la construction), au DR que rend `drDuJetDeCascade`. PUR (RNG injecté), aucun
 *  concept de domaine.
 *
 *  `opposed` — jet d'adversaire FIGÉ de l'étape (`meta.opposed`) : la rangée est alors un Test OPPOSÉ
 *  et son issue vient d'`opposedCascadeRoll`, pas de `roll ≤ cible`. UNE opposition figée vaut pour
 *  TOUTES les rangées de l'étape (LDB 13 l.67) — c'est le producteur qui l'a jetée, une seule fois. */
export function rollBatchParticipant(p: BatchParticipant, rng: RNG, opposed?: OpposedRowFreeze, cat: Catalogue = catalogueDuProcessus()): CascadeRoll {
  const jet = jetDeLaRangee(p);
  return drDuJetDeCascade(p, jeterLEtape(jet, p, jeterLeD100(jet, cibleDe(p), rng, cat), undefined, cat), opposed);
}

/** L'issue `t` de l'étape `p` avec les DR que l'outil du jeteur ajoute à un Test raté au DR exigé (`CascadeStep.drSiRate`),
 *  ceux qu'elle comptait déjà retirés d'abord. LDB 60 l.22, l.58 */
export function avecLeDRSiRate<T extends TestResult | CascadeRoll>(p: Pick<CascadeStep, 'drSiRate' | 'requireSL'>, t: T): T & Pick<CascadeRoll, 'drSiRate'> {
  const compte = ('drSiRate' in t && t.drSiRate) || 0;
  const nu = compte ? { ...bumpSL(t, -compte), drSiRate: undefined } : t;
  const dr = p.drSiRate && !auDRRequis(nu, p.requireSL ?? 0) ? sommeDesDRComptes(nu, p.drSiRate) : 0;
  return dr ? { ...bumpSL(nu, dr), drSiRate: dr } : nu;
}

/** LE DR d'un jet de cascade `t` (dé naturel, saisi, fixé, forcé ou inversé), étape mono comme rangée de bande `p` :
 *  `meta.modificateurDR` sur tout jet, `drSiRate` sur un Test raté (`avecLeDRSiRate`), puis la ré-opposition au jet figé
 *  `opposed` de l'étape. Un dé lu en seuil n'est pas un Test (`lireDeEtape`). PUR. LDB 12 l.160, l.206 ; CRB 024 l.58-63 */
export function drDuJetDeCascade(
  p: { target: number; base?: number; meta?: CascadeStepMeta; evaluation?: StepEvaluation } & Pick<CascadeStep, 'drSiRate' | 'requireSL'>,
  t: TestResult,
  opposed?: OpposedRowFreeze,
): CascadeRoll {
  if (p.evaluation === 'seuil') return lireDeEtape(t.roll, p.target, p.evaluation);
  const mod = p.meta?.modificateurDR;
  const b = avecLeDRSiRate(p, typeof mod === 'number' ? bumpSL(t, drCompte(t, mod)) : t);
  if (opposed) return opposedCascadeRoll(b, opposed, p.target, p.base);
  return { ...cibleMesuree(b), roll: b.roll, target: p.target, sl: b.sl, success: b.success, ...(b.drSiRate ? { drSiRate: b.drSiRate } : {}) };
}

/** Résilience « Je ne faillirai pas ! » (LDB 17 l.68) pour UN participant batch : DR MAXIMAL policy-aware
 *  sur sa cible, la plus basse des deux d'un Test combiné (LDB 12 l.206) (réussite forcée), au moins `plancher`. PUR,
 *  générique. */
export function forceBatchParticipant(p: BatchParticipant, plancher: number): CascadeRoll {
  const die = bestForcedRoll(Math.min(p.target, p.second?.target ?? p.target));
  return drDuJetDeCascade(p, jeterLEtape(jetDeLaRangee(p), p, die, { plancher }));
}

/** Agrège les jets d'une étape À PARTICIPANTS PRÊTE en un `CascadeRoll` scalaire — GÉNÉRIQUE (aucun
 *  concept de domaine) : `best` = le meilleur DR l'emporte ; `tous` = réussi si chaque participant réussit, au
 *  pire DR ; `compter` = réussi si chaque participant réussit, au nombre de réussites ; `unSuffit` = réussi si l'un d'eux réussit, au meilleur DR ; `summed-dr` (défaut) = Σ des DR (les
 *  participants `essential` comptent DOUBLE, MDG 14 l.19) + `flatDR` (modificateur plat versé par le
 *  flux), plafonné à `capTo` s'il est fourni (plafond CHIFFRÉ par le flux — Manque de bras l.55) ;
 *  `opposed` = ce total net d'`opposeSl`. Le SEUIL de succès du total sommé est `successOf`, injecté par
 *  le flux propriétaire (naval : `crewTestSuccess`) ; absent = ≥ 1. PUR, aucun concept de domaine.
 *  SOURCE UNIQUE pour `CascadeStep.participants` (`BatchParticipant[]`, flag `essential`) — le même
 *  « essentiel ×2 » (l.19) est ré-implémenté sur une forme DISTINCTE par `maneuverCrewTotal`
 *  (`noyau/shipManeuver.ts`, pending MULTI de COMBAT `ShipManeuverParticipant[]`, `roleId` matché) : NON
 *  convergentes VOLONTAIREMENT, deux pendings de forme différente (#351). */
export function aggregateBatchRolls(
  parts: BatchParticipant[],
  aggregate: CascadeAggregate = 'summed-dr',
  opts: { flatDR?: number; capTo?: number; opposeSl?: number; successOf?: (sl: number) => boolean } = {},
): { sl: number; success: boolean } {
  if (aggregate === 'best') {
    const sl = parts.reduce((m, p) => (p.result && p.result.sl > m ? p.result.sl : m), -Infinity);
    const best = Number.isFinite(sl) ? sl : 0;
    return { sl: best, success: best > 0 };
  }
  if (aggregate === 'tous') {
    const sl = parts.reduce((m, p) => Math.min(m, p.result?.sl ?? 0), Infinity);
    return { sl, success: parts.every((p) => p.result?.success === true) };
  }
  if (aggregate === 'compter') {
    const reussites = parts.filter((p) => p.result?.success === true).length;
    return { sl: reussites, success: reussites === parts.length };
  }
  if (aggregate === 'unSuffit') {
    const sl = parts.reduce((m, p) => Math.max(m, p.result?.sl ?? 0), -Infinity);
    return { sl, success: parts.some((p) => p.result?.success === true) };
  }
  let total = opts.flatDR ?? 0;
  for (const p of parts) if (p.result) total += p.essential ? p.result.sl * 2 : p.result.sl;
  if (opts.capTo != null && total > opts.capTo) total = opts.capTo;
  if (aggregate === 'opposed') { const sl = total - (opts.opposeSl ?? 0); return { sl, success: sl > 0 }; }
  return { sl: total, success: (opts.successOf ?? ((n: number) => n >= 1))(total) };
}

/** Agrège une étape « batch » PRÊTE (`stepReady`) en un `CascadeRoll` scalaire — même vocabulaire
 *  `result` qu'une étape mono, pour que l'applier `applierDe(kind)` reste kind-agnostique du
 *  nombre de contributeurs (seam de jet #275 Décision 4 cran 1). Les paramètres de formule vivent en
 *  `meta` NEUTRE (`aggregateFlatDR`/`aggregateDRMods`/`aggregateCapTo`/`aggregateOpposeSl`/`aggregateSuccessRule`), versés
 *  à la construction. L'étape porte l'ID du prédicat (`TablesDuJeu.reglesDeSucces`), jamais la
 *  fonction : un pending est snapshoté en JSON (sauvegarde, coop). Un id de règle de succès INCONNU
 *  jette (fail-closed) : retomber en silence sur le seuil générique appliquerait à un domaine un seuil
 *  qui n'est pas le sien. */
function aggregateBatchStep(step: CascadeStep, cat: Catalogue): CascadeRoll {
  const meta = step.meta;
  const flatDR = (typeof meta?.aggregateFlatDR === 'number' ? meta.aggregateFlatDR : 0) + sommeDesModificateursDR(meta?.aggregateDRMods);
  const capTo = typeof meta?.aggregateCapTo === 'number' ? meta.aggregateCapTo : undefined;
  const opposeSl = typeof meta?.aggregateOpposeSl === 'number' ? meta.aggregateOpposeSl : 0;
  const ruleId = typeof meta?.aggregateSuccessRule === 'string' ? meta.aggregateSuccessRule : undefined;
  const regleDeSucces = ruleId ? tablesPosees().reglesDeSucces[ruleId] : undefined;
  if (ruleId && !regleDeSucces) throw new Error(`aggregateBatchStep : règle de succès « ${ruleId} » absente des tables (\`reglesDeSucces\`).`);
  const successOf = regleDeSucces ? (sl: number) => regleDeSucces(sl, cat) : undefined;
  const { sl, success } = aggregateBatchRolls(step.participants!, step.aggregate ?? 'summed-dr', { flatDR, capTo, opposeSl, successOf });
  return { roll: 0, target: 0, ...issueAgregee(sl, success) };
}

/**
 * OPPOSITION FIGÉE d'une étape, telle que la lisent les résolveurs de rangée (`meta.opposed`) —
 * SOURCE UNIQUE de la lecture : le jet d'adversaire est jeté UNE fois par le producteur et vaut pour
 * toutes les rangées. `undefined` = étape non opposée (jet simple sur la cible).
 *
 * CONTRAT d'une étape OPPOSÉE : sa `base` est NUE (Niveau de Compétence, `LDB 09 l.17`) — c'est elle
 * qui DÉPARTAGE à DR égal (`LDB 12 l.160`, `engine/tests.openValues`), et une valeur SOUTENUE y
 * comparerait deux grandeurs distinctes. `CascadeStepBase` ne peut plus porter de Soutien FONDU : le
 * Soutien est une ligne NOMMÉE de `mods` (`soutienMod`) pour TOUT producteur d'étape.
 */
export function stepOpposedFreeze(step: Pick<CascadeStep, 'meta'> | undefined): OpposedRowFreeze | undefined {
  const opp = step?.meta?.opposed;
  if (!opp) return undefined;
  return {
    aT: opp.aT,
    ...(opp.bonusSL != null ? { bonusSL: opp.bonusSL } : {}),
    ...(opp.defenderMustWin ? { defenderMustWin: true } : {}),
    ...(opp.sansInitiateur ? { sansInitiateur: true } : {}),
    ...(opp.selonLaTaille ? { selonLaTaille: opp.selonLaTaille } : {}),
  };
}

/**
 * Lance d'office les participants SANS influence (pilotes automatiques — `resolveRemainingCascade`/
 * `runCascadeImmediate`) : même Test générique que la modale (`rollBatchParticipant`), même opposition
 * figée, simplement sans le cycle Chance/Résilience du flux `cascadeEnBande`.
 *
 * `autoResolved` — la rangée est roulée SANS FENÊTRE (`runCascadeImmediate` : bande de témoins d'une
 * fin de combat, cadence auto) : elle porte l'étampe `meta.autoResolved`, que `commitStep` lit pour
 * émettre SA ligne de trace (#1281). « Tout lancer » (`resolveRemainingCascade`) ne la pose PAS : sa
 * modale reste ouverte sur le BILAN, où chaque rangée montre son dé.
 *
 * `resout` — les rangées que le pilote roule (« Tout résoudre » : `resoutLaRangeeIci`) ; les autres gardent leur attente.
 */
function rollBatchParticipants(step: CascadeStep, autoResolved = false, resout: (id: string) => boolean = () => true) {
  const opp = stepOpposedFreeze(step);
  // Une rangée née sans jet (ligne non tentable) n'a aucun dé à tirer, mais son refus a le journal pour
  // SEULE surface quand aucune fenêtre ne s'ouvre : elle reçoit la même étampe de trace.
  return step.participants!.map((p) => (p.result || !resout(p.id) ? (autoResolved && refusSansJet(p) != null ? { ...p, meta: { ...p.meta, autoResolved: true } } : p) : {
    ...p,
    ...(autoResolved ? { meta: { ...p.meta, autoResolved: true } } : {}),
    result: rollBatchParticipant(p, battleRng(), opp),
  }));
}

/** L'entrée d'un Test qu'aucune surface n'a montré : ce qu'il teste à sa Difficulté, précisé de `precision`. */
function entreeDuTest(nom: PlayerText | null, test: { teste: CeQueTeste; difficulty: Difficulty }, jet: CascadeRoll, precision?: PlayerText): EntreeDuJournal {
  const sujet = { teste: test.teste, difficulte: test.difficulty, ...(precision ? { precision: { libelle: precision } } : {}) };
  return { sorte: 'jet', camp: campDuJet(nom, sujet, jet), reussi: jet.success };
}

/** L'entrée du jet d'une étape mono selon la LECTURE du dé (`LectureDuDe`, #2389) : un seuil pur nomme sa situation, ne
 *  porte aucun DR, et son issue est le VERDICT de l'étape ; un Test opposé à jet figé porte ses DEUX camps
 *  (`entreeDOppositionFigee`) ; un Test sans porteur (siège MONDE) est précisé du libellé de l'étape, seul à nommer QUI
 *  lance (#1595). LDB 12 l.160 */
function entreeDuJetMono(step: CascadeRollStep, nom: PlayerText | null, jet: CascadeRoll, cat: Catalogue): EntreeDuJournal {
  if (step.evaluation === 'seuil') {
    const verdict = step.verdict[jet.success ? 'reussite' : 'echec'];
    return { sorte: 'jet', camp: campDuJet(nom, { libelle: step.label }, { roll: jet.roll, target: jet.target }), reussi: jet.success, contexte: { id: 'seuil', verdict } };
  }
  const opp = step.meta?.opposed;
  const opposition = oppositionDeLEtape(step, jet);
  if (!opp || !opposition) return entreeDuTest(nom, step, jet, nom ? undefined : step.label);
  const defenseur = campDuJet(garanti(nom, step.id, 'défenseur d’une étape opposée'), { teste: step.teste, difficulte: step.difficulty }, jet);
  return entreeDOppositionFigee(opp, defenseur, opposition.winner, cat);
}

/** La TRACE du jet d'une rangée de bande qu'aucune surface n'a montré, que l'hôte rédige : la ligne de son refus sans
 *  jet, l'entrée `jet` de son dé précisée de la situation de sa bande (`situation`, son libellé), rien pour une rangée non
 *  jetée. #5790 */
export function traceDeLaRangee(get: Get, row: BatchParticipant, situation?: PlayerText): EntreeDuJournal | null {
  const refus = refusSansJet(row);
  if (refus != null) return entreeDeRefus(refus);
  if (!estJete(row.result)) return null;
  return entreeDuTest(nomDuPorteurDeTrace(get(), row.id), row, row.result, situation);
}

/** Le nom du porteur `id` d'une trace : un porteur de la partie (`porteurParId`), sinon le PNJ de scène hors rencontre
 *  (`pnjDeSceneHorsRencontre`) ; `null` sans porteur (siège MONDE). */
function nomDuPorteurDeTrace(s: Jeu, id: string): PlayerText | null {
  const porteur = porteurParId(s, id) ?? pnjDeSceneHorsRencontre(s, id, null);
  return porteur ? nomDe(porteur) : null;
}

/** La trace d'un jet, et l'id de la rangée de bande qui la porte ; sans lui, l'étape la porte. */
type TraceDeJet = { entree: EntreeDuJournal; porteur?: string };

/** L'entrée du dé nu `result` de l'étape `step`, porté par `nom`. */
function entreeDuDeNu(step: CascadeStep, { roll, total }: NonNullable<CascadeDeDecl['result']>, { unite, seuil, auMJ }: CascadeDeDecl, nom: PlayerText | null): EntreeDuJournal {
  return { sorte: 'de', nom, ...(step.label ? { libelle: step.label } : {}), roll, total, ...(unite ? { unite } : {}), ...(seuil ? { seuil } : {}), ...(auMJ ? { auMJ } : {}) };
}

/** Écrit l'entrée unique (`tirages`) des dés nus de la séquence finie `steps`, jouée sous `rowSurface: 'tirages'`, loin de
 *  la vue du groupe, ceux qu'un siège a saisis marqués (`deFixe`). #7589 */
function ecrireLesTirages(get: Get, steps: readonly CascadeStep[]): void {
  const entrees = steps.flatMap((x) => (x.de?.result ? [{ ...entreeDuDeNu(x, x.de.result, x.de, null), ...(x.fixed ? { deFixe: true as const } : {}) }] : []));
  get().ecrireAuJournal({ sorte: 'tirages', qui: null, entrees, ailleurs: true, ...(entrees.some((e) => e.deFixe) ? { deFixe: true } : {}) });
}

/**
 * TRACES des jets d'une étape qu'AUCUNE SURFACE n'a montrés — une entrée par jet, que l'hôte rédige :
 * porteur — libellé : dé/cible → issue (DR). Deux formes :
 *  - BANDE : les rangées étampées `meta.autoResolved` (posée par `rollBatchParticipants(step, true)`), et sous un pilote
 *    SANS fenêtre (`unwitnessed`) celles nées roulées (`surfaceRow`) d'un porteur de la partie ou de la scène : un
 *    figurant sans fiche se compte dans son flux ;
 *  - MONO : l'étape à jet résolue par un pilote SANS fenêtre — le pilote le DÉCLARE (`unwitnessed`,
 *    `runCascadeImmediate` ; `advanceCascade` le RE-DÉRIVE de `surfaceOf(porteurDe)` pour le dé que le
 *    curseur a posé lui-même), il n'est pas déduit d'un champ d'étape (rien n'entre dans la sauvegarde) ; le jet d'un
 *    coup se lit à l'entrée de ce coup (`meta.jetAuCoup`).
 *
 * PARTITION : « Tout lancer » (`resolveRemainingCascade`) n'étampe rien — sa modale reste ouverte sur le
 * BILAN, où chaque rangée montre son dé. Et le journal n'est pas la SEULE surface possible d'une rangée
 * sans fenêtre : le pilote qui rend ses bandes sur un PROCÈS-VERBAL structuré (traversée de mer,
 * `rowSurface: 'pv'`) le DÉCLARE, et chaque verbe qui commet une de ses bandes, « Tout lancer » compris,
 * l'y écrit (`noterAuProcesVerbal`) — chaque dé sur EXACTEMENT une surface durable, jamais deux (#1291). Une séquence
 * dont les dés entrent à sa seule entrée de clôture (`rowSurface: 'tirages'`) n'en trace aucun. #7589
 *
 * Là où il l'est, le journal est la SEULE surface de ces jets — le cas nominatif que la doctrine #295
 * réserve (cf. `cascade-consequence-guard.test.ts`). Règle de CADENCE : une cadence qui réduit les
 * interruptions ne réduit jamais les TRACES.
 */
function unwitnessedTraceLines(get: Get, step: CascadeStep, unwitnessed: boolean, rowSurface?: RowSurface): TraceDeJet[] {
  if (rowSurface === 'tirages') return [];
  const out: TraceDeJet[] = [];
  for (const row of rowSurface ? [] : step.participants ?? []) {
    if (!(row.meta?.autoResolved || (unwitnessed && row.interactive === false && nomDuPorteurDeTrace(get(), row.id) != null)) || !row.result) continue;
    const trace = traceDeLaRangee(get, row, step.label);
    if (trace) out.push({ entree: trace, porteur: row.id });
  }
  const refusMono = refusSansJet(step);
  const nomDuPas = step.actorId ? nomDuPorteurDeTrace(get(), step.actorId) : null;
  if (unwitnessed && !step.participants && refusMono != null) out.push({ entree: entreeDeRefus(refusMono) });
  if (unwitnessed && !step.participants && !step.meta?.jetAuCoup && estJete(step.result) && step.target != null && stepInteraction(step) === 'jet') {
    out.push({ entree: entreeDuJetMono(step, nomDuPas, step.result, get().catalogue) });
  }
  // DÉ NU (#1508) : même règle, même déclaration du pilote — le dé qu'aucune fenêtre n'a montré a le
  // journal pour SEULE surface. Le total (et son unité) y figure : c'est lui qui fait la conséquence.
  if (unwitnessed && !step.participants && step.de?.result) {
    out.push({ entree: entreeDuDeNu(step, step.de.result, step.de, nomDuPas) });
  }
  return out;
}

/** Le nom de l'étape `st` : son libellé, à défaut son id. */
const nomDeLEtape = (st: CascadeStep): PlayerText => st.label ?? dataLabel(st.id);

/**
 * GARDE D'ÉTAPE des verbes d'étape (`jetRegler('cascade', 'choix' | 'quantite')`, `jetLancer('cascadeTirage')` et
 * `jetImposerLeResultat('cascadeTirage')`) : un verbe joue l'étape COURANTE (`stepId`) dans l'interaction qu'il sert (`sert`, ordre de
 * `stepInteraction`), ou, pour une re-pose de dé (`repose`), une étape dont ce dé est déjà tombé. Rend le refus qui
 * nomme l'étape attendue et ce qu'elle attend, `null` si l'étape est servie.
 */
function refusDEtape(p: PendingCascade | null | undefined, stepId: string, sert: AttenteDEtape, repose?: (cur: CascadeStep) => boolean): RaisonDuRefus | null {
  if (!p) return { motif: 'aucuneSequence' };
  const cur = p.participants[p.cursor];
  if (!cur) return { motif: 'sequenceAuBilan' };
  const attendue = { etape: nomDeLEtape(cur), id: cur.id, attendu: stepInteraction(cur) };
  if (cur.id !== stepId) return { motif: 'autreEtape', vise: stepId, ...attendue };
  if (stepInteraction(cur) !== sert && !repose?.(cur)) return { motif: 'pasCetteInteraction', ...attendue, sert };
  return null;
}

/** L'étape servie (`refusDEtape`), ou `null` après avoir refusé le geste (`refuserGeste`). */
function etapeServie(get: Get, set: Set, stepId: string, sert: AttenteDEtape, repose?: (cur: CascadeStep) => boolean): CascadeStep | null {
  const p = get().pendingCascade;
  const refus = refusDEtape(p, stepId, sert, repose);
  if (refus) {
    refuserGeste(get, set, refus);
    return null;
  }
  return p!.participants[p!.cursor];
}

/** Le refus du jet de l'étape `stepId` (`refusDEtape`), `null` s'il se joue maintenant ; `enFace` : celui du jet figé auquel elle
 *  répond, qu'elle ait un dé à jeter ou non. Garde des verbes du flux `cascade`. */
export function refusDuJetDEtape(s: Pick<Jeu, 'pendingCascade'>, stepId: string, enFace = false): RaisonDuRefus | null {
  return refusDEtape(s.pendingCascade, stepId, 'jet', (cur) => enFace && !!cur.meta?.defense);
}

/** Remplace l'étape COURANTE de la séquence. */
export function poserLaCourante(get: Get, set: Set, etape: CascadeStep): void {
  const p = get().pendingCascade!;
  set({ pendingCascade: { ...p, participants: p.participants.map((x, k) => (k === p.cursor ? etape : x)) } });
}

/** L'étape courante refaite en `refaite`, à son id, ce qu'on a réglé avant son dé : elle garde la suite qu'on lui a confiée et,
 *  à son même porteur, ce qu'il a pris pour ce jet. */
export function reposerLaCourante(get: Get, set: Set, refaite: CascadeStep): void {
  const { participants, cursor } = get().pendingCascade!;
  const { actorId, avantageAchete, sansMalus, modificateurJoue, meta } = participants[cursor];
  const prises = refaite.actorId === actorId ? { ...(avantageAchete ? { avantageAchete } : {}), ...(sansMalus ? { sansMalus } : {}), ...(modificateurJoue ? { modificateurJoue } : {}) } : {};
  poserLaCourante(get, set, { ...refaite, ...prises, meta: { ...meta, ...refaite.meta } });
}

/** Pose le choix du joueur sur l'étape « choix » COURANTE, ou sur l'étape-jet jetée qui porte ses issues
 *  (`MonoSpec.issues`) (`etapeServie`, `key ∈ options`). Analogue de `jetLancer('cascade', id)` côté jet : prépare
 *  l'étape ; la VALIDATION (conséquence) reste à `advanceCascade`. */
export function setCascadeChoice(get: Get, set: Set, stepId: string, key: string): void {
  const cur = etapeServie(get, set, stepId, 'choix', (c) => !!c.options && !!c.result);
  if (!cur) return;
  const option = cur.options?.find((o) => o.key === key);
  if (!option) {
    refuserGeste(get, set, { motif: 'choixInconnu', cle: key, etape: nomDeLEtape(cur), voies: (cur.options ?? []).map((o) => o.key) });
    return;
  }
  // Une option que l'étape refuse (`refus`) ne se choisit pas, et le refus se dit.
  if (option.refus) {
    refuserGeste(get, set, option.refus);
    return;
  }
  poserLaCourante(get, set, { ...cur, chosen: key });
}

/** Pose le NOMBRE saisi sur l'étape « quantité » COURANTE — jumeau exact de `setCascadeChoice` : la
 *  valeur est ramenée dans la plage DÉCLARÉE par l'étape (`clampStepAmount`, site unique de la borne),
 *  jamais crue telle quelle ; la VALIDATION (conséquence) reste à `advanceCascade`. */
export function setCascadeAmount(get: Get, set: Set, stepId: string, n: number): void {
  const cur = etapeServie(get, set, stepId, 'quantite');
  if (!cur?.quantity) return;
  poserLaCourante(get, set, { ...cur, amount: clampStepAmount(cur.quantity, n) });
}

/** Le porteur du dé de l'étape `cur` : sa table ou son dé nu (une étape n'a jamais les deux), `null` sans dé. */
const porteurDuDe = (cur: CascadeStep): 'table' | 'de' | null => (cur.de ? 'de' : cur.table ? 'table' : null);

/** Le refus du dé de l'étape `stepId` (`refusDEtape`) : l'étape COURANTE attend son dé, ou l'a déjà tiré (un dé posé
 *  se re-pose tant que l'étape est courante) ; `null` s'il se joue. Garde des verbes du flux `cascadeTirage`. */
export function refusDuDeDEtape(s: Pick<Jeu, 'pendingCascade'>, stepId: string): RaisonDuRefus | null {
  const p = s.pendingCascade;
  const cur = p?.participants[p.cursor];
  const sert = (cur && porteurDuDe(cur)) ?? 'table';
  return refusDEtape(p, stepId, sert, (c) => !!c[sert]?.result);
}

/** Tire le dé de l'étape `cur` par le résolveur unique de son porteur (`rollTableStep`, `roulerDe`), RNG de bataille,
 *  sur la déclaration RÉSOLUE (`liveTableDecl`) : le `mod` qui a servi reste lisible sur l'étape. `null`
 *  sans dé. */
export function tirerLeDeDEtape(s: Jeu, get: Get, cur: CascadeStep): CascadeStep | null {
  if (cur.de) {
    const de = cur.de;
    return deStepResolved(cur, de, roulerLeDeNu(de, battleRng()));
  }
  if (!cur.table) return null;
  const table = liveTableDecl(s, cur);
  return tableStepResolved(cur, table, rollTableStep(table, battleRng(), { get }), get);
}

/** Le total NATUREL tombé de l'étape `cur` (`null` avant le tirage) et ses dés (`ForcedPick.tirage`) ; `null` sans dé. */
export function deDEtape(cur: CascadeStep, cat: Catalogue = catalogueDuProcessus()): { roll: number | null; tirage: NonNullable<ForcedPick['tirage']> } | null {
  const desDe = ({ n, sides }: DiceSpec) => ({ n, sides });
  if (cur.de) {
    const { spec, chacunSous, auMJ, result } = cur.de;
    return { roll: result?.roll ?? null, tirage: { des: desDe(spec), plage: plageDuDeNu(cur.de), ...(chacunSous === undefined ? {} : { chacunSous }), ...(auMJ ? { auMJ } : {}) } };
  }
  if (!cur.table) return null;
  const { auMJ, result } = cur.table;
  return { roll: result?.roll ?? null, tirage: { des: desDe(tableSpec(cur.table, cat)), plage: tableStepNaturalRange(cur.table, cat), ...(auMJ ? { auMJ } : {}) } };
}

/** Étape à dé NU RÉSOLUE : la déclaration qui a tiré + son résultat. Jumeau PUR de `tableStepPosee`
 *  (aucun enjeu à faire redescendre — un dé nu n'a pas de ligne où descendre, aucun pli non plus :
 *  rien ne se dérive d'un total qui EST la conséquence). */
export function deStepResolved(step: CascadeStep, decl: CascadeDeDecl, result: CascadeDeResult): CascadeStep {
  return { ...step, de: { ...decl, result } };
}

/** PLAGE des dés NATURELS que CE tirage sur table peut sortir — `plageNaturelle` appliquée aux dés
 *  résolus de la déclaration (`tableSpec`). */
export function tableStepNaturalRange(decl: CascadeTableDecl, cat: Catalogue = catalogueDuProcessus()): { min: number; max: number } {
  return plageNaturelle(tableSpec(decl, cat));
}

/**
 * MODE TABLE (#942 L3) — dé NATUREL à poser pour atteindre la ligne `row` : le lookup se fait sur le
 * dé EFFECTIF (`naturel + mod`, cf. `rollTableStep`), donc le naturel est `min − mod`, ramené dans les
 * faces du dé et inversé sous `inverse`. `null` = ligne HORS D'ATTEINTE (aucune face n'y atterrit avec ce `mod`) — l'affordance
 * est alors désactivée, jamais un dé qui glisse en silence sur la ligne voisine. PUR.
 */
export function naturalRollForTableRow(decl: CascadeTableDecl, row: TableStepRow, cat: Catalogue = catalogueDuProcessus()): number | null {
  const mod = decl.mod ?? 0;
  const plage = tableStepNaturalRange(decl, cat);
  const { min, max } = naturelsDuTotal(decl, row.min - mod, row.max - mod);
  const lo = Math.max(plage.min, min);
  const hi = Math.min(plage.max, max);
  if (lo > hi) return null;
  return decl.inverse ? reverseRoll(lo) : lo;
}

/** Les rangées que la table de l'étape `cur`, encore à tirer, laisse poser : chacune son libellé, sa plage au dé de la
 *  table et le dé naturel qui y mène (`naturalRollForTableRow`) ; aucune hors d'une table, ni une fois tirée. PUR. */
export function rangeesAPoser(s: Jeu & Partial<CatalogueDeLaPartie>, cur: CascadeStep): { id: string; libelle: string; de: DeDeTable; min: number; max: number; naturel: number }[] {
  if (!cur.table || cur.table.result) return [];
  const cat = catalogueDu(s);
  const decl = liveTableDecl(s, cur);
  const { die: de, rows, lines } = tableDuTirage(decl, cat);
  return rows.flatMap((r) => {
    const naturel = naturalRollForTableRow(decl, r, cat);
    return naturel === null ? [] : [{ id: r.id, libelle: r.label ?? lines(r.min)[0] ?? r.id, de, min: r.min, max: r.max, naturel }];
  });
}

/** Les dés qui, divisés (`deDivise`), tombent de `min` à `max`. ADE II 04 l.293 */
const naturelsDuTotal = ({ diviseur = 1 }: CascadeDeTirage, min: number, max: number) => ({ min: (min - 1) * diviseur + 1, max: max * diviseur });

/** Ramène une SAISIE libre aux naturels que CETTE table peut résoudre (faces du dé ∩ plage couverte,
 *  `mod` compris) — sans quoi une saisie extrême sous `mod` sortirait de la plage et ferait lever
 *  `rollTableStep` en pleine modale. */
function clampTableNatural(decl: CascadeTableDecl, roll: number, cat: Catalogue): number {
  const def = tableDuTirage(decl, cat);
  const mod = decl.mod ?? 0;
  const plage = plageNaturelle(def.die);
  const { min, max } = naturelsDuTotal(decl, def.rows[0].min - mod, def.rows[def.rows.length - 1].max - mod);
  const lo = Math.max(plage.min, min);
  const hi = Math.min(plage.max, max);
  return Math.min(Math.max(Math.floor(roll), lo), hi);
}

/**
 * POSE LE DÉ NATUREL `roll` de l'étape `cur` (#942 L3, #1508) : le `mod` s'applique après, dans le résolveur UNIQUE de
 * son porteur. La saisie est ramenée dans les faces du dé (et, pour une table, dans sa plage couverte) ; le dé posé EST
 * le tirage. Le champ « Fixer le dé » et le clic sur une ligne de table posent tous deux ici, par `jetImposerLeResultat`.
 * `null` sans dé, ou sur une étape déjà validée.
 */
export function poserLeDeDEtape(s: Jeu, get: Get, cur: CascadeStep, roll: number): CascadeStep | null {
  if (cur.committed) return null;
  if (cur.de) {
    const live = cur.de;
    const { min, max } = plageDuDeNu(live);
    const de: CascadeDeDecl = { ...live, forcedRoll: Math.min(Math.max(Math.floor(roll), min), max) };
    return deStepResolved(cur, de, roulerLeDeNu(de, battleRng()));
  }
  if (!cur.table) return null;
  const live = liveTableDecl(s, cur);
  const table: CascadeTableDecl = { ...live, forcedRoll: clampTableNatural(live, roll, get().catalogue) };
  return tableStepResolved(cur, table, rollTableStep(table, battleRng(), { get }), get);
}

// DOCTRINE UNIQUE du slot `pendingCascade` — partagée par `pushStep` et `startCascade` (#942 L1) :
// il porte UNE séquence, et **rien n'y est jamais écrasé**.
//  - slot LIBRE → la séquence s'ouvre ;
//  - slot de MÊME `purpose` (en cours OU en BILAN, curseur en fin) → les étapes sont APPENDUES : le
//    mono est le cas N=1 d'une séquence, pas un cycle distinct. Appender sur un bilan le RÉOUVRE, donc
//    son dénouement (`travelHalt`/`combatEndBoundary`/… → `dispatchCascadeDone`) se joue au « Terminer »
//    de la séquence FUSIONNÉE, jamais perdu — c'est pourquoi les bornes des deux fragments sont RÉUNIES
//    et pourquoi ce dispatch est CUMULATIF (combatSlice.ts) ;
//  - slot d'un AUTRE `purpose` → il est SUSPENDU (pile LIFO `suspendedCascades`) avant que la nouvelle
//    séquence n'ouvre ; sa reprise est portée par la couture de CLÔTURE de cascade (`dispatchCascadeDone`,
//    slot libre et hors combat) et par le teardown de combat.

/**
 * L'ÉTAPE COURANTE pendant qu'un applier (et sa continuation) tournent — `null` hors de ce temps.
 * `apres` = l'id de l'étape en cours de validation ; `inseres` = les étapes que CE même applier a
 * poussées derrière elle ; `seqBase` = le compteur d'identité au moment de l'ouverture ; `dernier` =
 * l'id du dernier poussé (lu par la couture de continuation, qui doit confier sa suite à CETTE
 * étape-là et non à la dernière du tableau) ; `englobante` = la fenêtre de l'application qui a lancé celle-ci ;
 * `pile` = les séquences déjà parquées à son ouverture.
 *
 * Les étapes poussées pendant ce temps n'entrent PAS dans le store : elles sont COLLECTÉES ici, et
 * `commitStep` les fusionne sur SON tableau, par le chemin déjà honoré du retour d'applier
 * (`insert`). C'est ce qui les rend visibles des TROIS pilotes — l'interactif, « Tout résoudre » et
 * l'immédiat commitent sur un tableau LOCAL, et une écriture au store leur passait à côté (elle était
 * écrasée par « Tout résoudre », et jouée trop tard par l'immédiat).
 */
let fenetreInsertion: { apres: string; inseres: CascadeStep[]; retires: string[]; seqBase: number; purpose?: PendingCascade['purpose']; dernier: string | null; bornes: BornesDuFragment | null; englobante: typeof fenetreInsertion; pile: number; immediat: boolean } | null = null;

/**
 * Ce qu'un fragment APPENDU apporte à la séquence OUTRE ses étapes (doctrine du slot) : ses bornes de
 * dénouement. SOURCE UNIQUE des règles de fusion : les bornes booléennes
 * s'ADDITIONNENT (`||`), l'issue du combat et le `restNights` déjà en place l'emportent (`??`), les suites de séquence
 * (`apresSequence`) se CONCATÈNENT, celle en place d'abord.
 */
type BornesDuFragment = Pick<PendingCascade, 'travelHalt' | 'turnBoundary' | 'repriseDuRound' | 'ouvertureDuCombat' | 'relanceDInitiative' | 'roundBoundary' | 'combatEndBoundary' | 'restNights' | 'apresSequence'>;

function fusionnerLesBornes(cur: BornesDuFragment, f: Partial<BornesDuFragment>): BornesDuFragment {
  const travelHalt = cur.travelHalt || f.travelHalt;
  const turnBoundary = cur.turnBoundary || f.turnBoundary;
  const repriseDuRound = cur.repriseDuRound ?? f.repriseDuRound;
  const ouvertureDuCombat = cur.ouvertureDuCombat ?? f.ouvertureDuCombat;
  const relanceDInitiative = cur.relanceDInitiative ?? f.relanceDInitiative;
  const roundBoundary = cur.roundBoundary || f.roundBoundary;
  const combatEndBoundary = cur.combatEndBoundary ?? f.combatEndBoundary;
  const restNights = cur.restNights ?? f.restNights;
  const apresSequence = [...(cur.apresSequence ?? []), ...(f.apresSequence ?? [])];
  return {
    ...(travelHalt !== undefined ? { travelHalt } : {}),
    ...(turnBoundary !== undefined ? { turnBoundary } : {}),
    ...(repriseDuRound ? { repriseDuRound } : {}),
    ...(ouvertureDuCombat ? { ouvertureDuCombat } : {}),
    ...(relanceDInitiative ? { relanceDInitiative } : {}),
    ...(roundBoundary !== undefined ? { roundBoundary } : {}),
    ...(combatEndBoundary !== undefined ? { combatEndBoundary } : {}),
    ...(restNights !== undefined ? { restNights } : {}),
    ...(apresSequence.length ? { apresSequence } : {}),
  };
}

/**
 * L'APPEND SOUS FENÊTRE (#1508) — UNIQUE, pour les deux portes d'entrée (`pushStep`, `startCascade`) :
 * les étapes sont COLLECTÉES derrière l'étape en cours de validation, jamais écrites au store ; les
 * bornes du fragment voyagent avec elles jusqu'au pilote, qui les fusionne à SON écriture du slot.
 */
function collecterSousFenetre(f: NonNullable<typeof fenetreInsertion>, steps: readonly CascadeStep[], bornes?: Partial<BornesDuFragment>): void {
  assertIdsUniques(steps, f.inseres);
  f.inseres.push(...steps);
  f.dernier = steps[steps.length - 1].id;
  if (bornes) f.bornes = fusionnerLesBornes(f.bornes ?? {}, bornes);
}

/**
 * LA BORNE QUI ATTEND LA SÉQUENCE QUI TIENT LA MAIN (#5167, #7587) : une halte de voyage (`travelHalt`) ou la reprise du
 * Round (`repriseDuRound`) ou de la phase d'Initiative (`ouvertureDuCombat`, `relanceDInitiative`) rejoint la séquence en cours de validation (la fenêtre d'insertion), sinon celle du slot, et se
 * joue à sa clôture (`dispatchCascadeDone`). Rend `false` quand aucune séquence ne tient la main : l'appelant poursuit sur
 * place.
 */
export function confierLaBorne(get: Get, set: Set, borne: Pick<BornesDuFragment, 'travelHalt' | 'repriseDuRound' | 'ouvertureDuCombat' | 'relanceDInitiative'>): boolean {
  if (fenetreInsertion) {
    fenetreInsertion.bornes = fusionnerLesBornes(fenetreInsertion.bornes ?? {}, borne);
    return true;
  }
  const ouverte = get().pendingCascade;
  if (ouverte) set({ pendingCascade: { ...ouverte, ...fusionnerLesBornes(ouverte, borne) } });
  return !!ouverte;
}

/** La BORNE de dénouement porte sur la séquence RÉELLEMENT ouverte, quels que soient son `purpose` et le site
 *  qui l'a ouverte (`startCascade` renonce sur `steps` vide, une révélation a pu l'ouvrir seule). Rend `false` quand
 *  aucune séquence n'est ouverte. */
export function bornerLaSequenceOuverte(get: Get, set: Set, borne: Pick<BornesDuFragment, 'combatEndBoundary' | 'roundBoundary'>): boolean {
  const ouverte = get().pendingCascade;
  if (ouverte) set({ pendingCascade: { ...ouverte, ...fusionnerLesBornes(ouverte, borne) } });
  return !!ouverte;
}

/** Les étapes COLLECTÉES par la fenêtre en cours — la couture de continuation doit pouvoir les COMPTER
 *  et les ANNOTER avant qu'elles n'entrent dans le tableau du pilote (#1508). */
export function etapesDeLaFenetre(): readonly CascadeStep[] {
  return fenetreInsertion?.inseres ?? [];
}

/** L'étape qui attend, à jouer ou jetée, que rien n'a validée et que `retenue` désigne : dans la séquence ouverte, poussée par
 *  l'étape en cours de validation, ou dans une séquence parquée. L'étape en cours de validation n'attend plus. */
export function etapeEnAttente({ pendingCascade, suspendedCascades }: Pick<Jeu, 'pendingCascade' | 'suspendedCascades'>, retenue: (st: CascadeStep) => boolean): CascadeStep | null {
  const validee = idDeLEtapeEnValidation();
  const aJouer = [
    ...(pendingCascade ? pendingCascade.participants.slice(pendingCascade.cursor) : []),
    ...etapesDeLaFenetre(),
    ...suspendedCascades.flatMap((pc) => pc.participants.slice(pc.cursor)),
  ];
  return aJouer.find((st) => !st.committed && st.id !== validee && retenue(st)) ?? null;
}

/** ANNOTE une étape collectée (son `meta` de continuation) — rend `false` si elle n'est pas dans la
 *  fenêtre, auquel cas l'appelant passe par le store. */
export function annoterEtapeDeLaFenetre(id: string, meta: CascadeStepMeta): boolean {
  const f = fenetreInsertion;
  const k = f ? f.inseres.findIndex((x) => x.id === id) : -1;
  if (!f || k < 0) return false;
  f.inseres[k] = { ...f.inseres[k], meta };
  return true;
}

/** CONFIE `suite` à la séquence dont une étape est en cours de validation, si c'est celle du slot, ou si le slot est
 *  libre et qu'aucune séquence n'a été parquée depuis (#5904) : elle entre aux bornes de la fenêtre (`apresSequence`), que le pilote fusionne à SON écriture du slot
 *  — une écriture au store serait écrasée par lui. Rend `false` hors fenêtre, ou quand une autre
 *  séquence tient la main, au slot ou parquée pendant cette application, auquel cas l'appelant passe par le store. */
export function confierALaSequenceDeLaFenetre({ pendingCascade: slot, suspendedCascades }: Pick<Jeu, 'pendingCascade' | 'suspendedCascades'>, suite: Suite): boolean {
  const f = fenetreInsertion;
  if (!f || (slot ? fenetrePour(slot, slot.purpose) !== f : suspendedCascades.length > f.pile)) return false;
  f.bornes = fusionnerLesBornes(f.bornes ?? {}, { apresSequence: suite });
  return true;
}

/** L'id de l'étape en cours de validation (#5904), ou `null` hors fenêtre : sa suite se rend à son commit, rien
 *  ne lui est plus confié. */
export function idDeLEtapeEnValidation(): string | null {
  return fenetreInsertion?.apres ?? null;
}

/**
 * ID de la DERNIÈRE étape poussée pendant l'application en cours (#1508), ou `null` hors fenêtre. La
 * couture de continuation (`noyau/effets/suites.confierLaSuite`) confie sa suite à CELLE-LÀ : « la
 * dernière étape ouverte » est un fait de POUSSÉE, pas de position — depuis que les étapes s'insèrent,
 * la dernière du tableau peut être une étape ANTÉRIEURE d'un autre porteur.
 */
export function idDeLaDernierePoussee(): string | null {
  return fenetreInsertion?.dernier ?? null;
}

/** La séquence du pilote immédiat qui applique son étape, `undefined` hors de lui : le slot ne la porte pas. */
export const sequenceDuPiloteImmediat = (): PendingCascade['purpose'] | undefined => (fenetreInsertion?.immediat ? fenetreInsertion.purpose : undefined);

/** Ancre d'une réaction qui rejoint la séquence de l'étape ou du geste en cours. */
export function ancreDeLaCascade(s: Pick<Jeu, 'pendingCascade'>): PendingCascade['purpose'] | undefined {
  return fenetreInsertion?.purpose ?? s.pendingCascade?.purpose;
}

/** L'accueil d'une étape du monde : la séquence en cours, sinon celle de l'arène en bataille, sinon une séquence neuve. MyEdO/game#7138 */
export const accueilDuMonde = (s: Pick<Jeu, 'pendingCascade' | 'battle'>): PendingCascade['purpose'] =>
  ancreDeLaCascade(s) ?? (s.battle ? 'combat' : 'sequence');

/**
 * La FENÊTRE qui accueille une poussée, ou `null` si elle doit aller au STORE (#1508). DEUX formes
 * d'ancrage, parce que le tableau en cours de validation n'est pas toujours dans le slot :
 *  - la séquence du STORE porte l'étape courante (pilotes interactif et « Tout résoudre ») ;
 *  - le tableau est LOCAL au pilote immédiat (`runCascadeImmediate`) : rien à trouver dans le store, et
 *    c'est le `purpose` déclaré par ce pilote qui reconnaît sa propre séquence.
 * Hors de ces deux cas il n'y a pas d'ancre, et la poussée s'appende en FIN de séquence : les dés
 * ouverts HORS applier (`ouvrirChute` d'un effondrement de passerelle, d'une chute de selle), et une
 * poussée d'un AUTRE `purpose` faite pendant une application (elle ouvre sa propre séquence, elle
 * n'est la suite de personne).
 */
function fenetrePour(same: PendingCascade | null, purpose: PendingCascade['purpose']): typeof fenetreInsertion {
  const f = fenetreInsertion;
  if (!f) return null;
  if (same?.participants.some((x) => x.id === f.apres)) return f;
  return f.purpose !== undefined && f.purpose === purpose ? f : null;
}

export function purposeDeLaCascadeEnCours(s: Pick<Jeu, 'pendingCascade'>): PendingCascade['purpose'] {
  return fenetreInsertion?.purpose ?? s.pendingCascade?.purpose ?? 'affichage';
}

/**
 * LE RANG D'UNE ÉTAPE À NAÎTRE (#1852) — DÉRIVATION UNIQUE du compteur de la séquence d'accueil,
 * partagée par l'APPEND (`pushStep`, patron `pushDie`) et par tout mint qui forge son id en amont
 * (`rollSeam.idDansLaSequence` : hôtes de combat, manches de poursuite/taverne, orientation…).
 *
 * FENÊTRE-AWARE : une étape mintée PENDANT l'application d'une autre (Critique, Assaut féroce `onHit`
 * → `resolveFreeAttacks` → `maybeOpenDefense`) naît dans la fenêtre d'insertion, dont le rang part de
 * `seqBase` — lire `pendingCascade.seq` y rendrait un rang PÉRIMÉ, donc un id déjà pris (collision).
 * `purpose` absent = « la séquence en place, quelle qu'elle soit » (sous-jeux à séquence unique).
 */
export function compteurDeSequence(s: Pick<Jeu, 'pendingCascade'>, purpose?: PendingCascade['purpose']): number {
  const cur = s.pendingCascade;
  const same = cur && (purpose === undefined || cur.purpose === purpose) ? cur : null;
  const p = purpose ?? same?.purpose ?? cur?.purpose;
  const fenetre = p ? fenetrePour(same, p) : null;
  if (fenetre) return fenetre.seqBase + fenetre.inseres.length;
  return same ? same.seq : 0;
}

/** La séquence de `purpose` qu'ouvrent les étapes `etapes`, la première prêtant son `label` et son `icon` à la fenêtre. */
const ouvrirSur = (get: Get, etapes: CascadeStep[], purpose: PendingCascade['purpose']): PendingCascade =>
  poserLeCurseur(get, { title: etapes[0].label ?? 'Conséquences', icon: etapes[0].icon ?? 'action/attaquer', purpose, cursor: 0, participants: etapes, seq: etapes.length });

/** Les `etapes`, la première depuis le rang `des` que `joindre` réunit à `neuve` remplacée par leur réunion ; `null` si aucune. */
function jointe(etapes: readonly CascadeStep[], des: number, neuve: CascadeStep, joindre: (tenue: CascadeStep, neuve: CascadeStep) => CascadeStep | null): CascadeStep[] | null {
  for (let i = des; i < etapes.length; i++) {
    const reunie = joindre(etapes[i], neuve);
    if (reunie) return [...etapes.slice(0, i), reunie, ...etapes.slice(i + 1)];
  }
  return null;
}

/** Les `etapes`, celles à jouer depuis le rang `des` qui attendent la fin (`CascadeStep.attendLaFin`) derrière les autres, dans leur ordre. Une étape
 *  dont un dé est tombé garde son rang. */
function enFinDeSequence(etapes: readonly CascadeStep[], des: number): CascadeStep[] {
  const entamee = etapes[des] && (!!etapes[des].result || !!etapes[des].participants?.some((r) => r.result));
  const tete = etapes.slice(0, entamee ? des + 1 : des), reste = etapes.slice(tete.length);
  return [...tete, ...reste.filter((e) => !e.attendLaFin), ...reste.filter((e) => e.attendLaFin)];
}

/** La séquence `same` et les `etapes` qui s'y ajoutent, le curseur posé sur l'étape qui y arrive. */
function ajouterALaSequence(get: Get, same: PendingCascade, etapes: readonly CascadeStep[]): PendingCascade {
  const participants = enFinDeSequence([...same.participants, ...etapes], same.cursor);
  return poserLeCurseur(get, { ...same, participants }, participants[same.cursor] !== same.participants[same.cursor]);
}

/** Pousse UNE étape déjà formée dans la séquence de `purpose` (doctrine du slot ci-dessus). Quand
 *  l'étape OUVRE la séquence, elle PRÊTE son `label`/`icon` au titre de la fenêtre (« Surprise »,
 *  « Imparfaite »…) — la situation qui l'a ouverte est le titre juste ; repli générique
 *  « Conséquences » si l'étape n'en porte pas. La variante FABRIQUE reçoit le COMPTEUR MONOTONE de la
 *  séquence (`PendingCascade.seq`), d'où elle dérive un id unique — jamais la longueur du tableau, qui
 *  recule à chaque troncature. SOURCE UNIQUE de l'append d'une étape (`pushCombatStep`
 *  = `pushStep(…, 'combat')`, `pushReveal` route par ici TOUTE révélation, #942 L8).
 *
 *  `purpose` accepte une FONCTION de l'état : un appelant qui n'a que `set` (les sites de conséquence
 *  d'attaque n'ont pas tous le `get`) doit pouvoir choisir sa séquence d'accueil SUR l'état — elle est
 *  alors évaluée DANS le même `set` atomique que l'append, donc sur l'état qui reçoit l'étape.
 *
 *  La FABRIQUE peut rendre `undefined` : un constructeur de la porte qui REFUSE sa déclaration
 *  (`rollSeam.refusePorte`) n'a aucune étape à donner, et l'index d'append n'est connu qu'ici — sans
 *  cette sortie, l'appelant devrait mimer la doctrine du slot pour décider en amont.
 *
 *  PENDANT l'application d'une étape (#1508), la poussée n'écrit PAS dans le store : elle est collectée
 *  par la fenêtre d'insertion et fusionnée par `commitStep` sur le tableau du pilote, juste derrière
 *  l'étape courante. Le store reste la destination de toute poussée faite HORS application.
 *
 *  `avantLeCurseur` : hors application, l'étape prend la place du curseur, et celle qui y attendait la suit (la porte
 *  d'un geste qu'un hôte ou une offre de la séquence tient, `infraction.ouvrirLaPorte`). MyEdO/game#7680
 *
 *  `joindre` : ce que l'étape fait, réunie à une étape qui attend déjà dans son accueil, `null` si elle ne s'y réunit pas ; elle ne
 *  prend alors aucun rang. MyEdO/game#7875
 *
 *  L'invariant de possession de bande (`assertBandeDeclarePossession`, ci-dessous) s'applique à l'APPEND
 *  comme à l'ouverture : une bande sans possession glissée par cette voie échapperait sinon à la garde. */
export function pushStep(set: Set, step: CascadeStep | ((index: number) => CascadeStep | undefined), purpose: PendingCascade['purpose'] | ((s: Jeu) => PendingCascade['purpose']), { avantLeCurseur, joindre }: { avantLeCurseur?: true; joindre?: (tenue: CascadeStep, neuve: CascadeStep) => CascadeStep | null } = {}): void {
  set((s) => {
    const p = typeof purpose === 'function' ? purpose(s) : purpose;
    const cur = s.pendingCascade;
    const same = cur && cur.purpose === p ? cur : null;
    const fenetre = fenetrePour(same, p);
    const compteur = compteurDeSequence(s, p);
    const st = typeof step === 'function' ? step(compteur) : step;
    if (!st) return {};
    assertBandeDeclarePossession([st]);
    const reunie = joindre && jointe(fenetre ? fenetre.inseres : same?.participants ?? [], fenetre ? 0 : same?.cursor ?? 0, st, joindre);
    if (reunie && fenetre) { fenetre.inseres = reunie; return {}; }
    if (reunie && same) return { pendingCascade: { ...same, participants: reunie } };
    assertIdsUniques([st], same?.participants ?? []);
    // PENDANT une application : COLLECTÉE, pas écrite — `commitStep` la fusionnera sur le tableau du
    // pilote (le store n'est pas l'hôte du tableau tant qu'une étape se valide).
    if (fenetre) { collecterSousFenetre(fenetre, [st]); return {}; }
    // L'append est une PORTE du curseur : une étape qui atterrit SOUS le curseur passe par le seam
    // (`poserLeCurseur`), comme à l'ouverture. `pushStep` n'a pas de `get` — l'état de CE `set` fait
    // office de lecture, il est celui qui reçoit l'étape.
    const g = (() => s) as Get;
    if (same && avantLeCurseur) return { pendingCascade: poserLeCurseur(g, { ...same, participants: [...same.participants.slice(0, same.cursor), st, ...same.participants.slice(same.cursor)], seq: compteur + 1 }) };
    // APPEND : le curseur ne bouge QUE s'il était en bilan (`cursor === participants.length`) — sinon
    // il reste posé sur l'étape en cours, et ce n'est pas une ARRIVÉE (cf. `franchirLesHotesOrphelins`).
    if (same) return { pendingCascade: ajouterALaSequence(g, { ...same, seq: compteur + 1 }, [st]) };
    const fresh = ouvrirSur(g, [st], p);
    // Slot occupé par un AUTRE purpose : on le SUSPEND (jamais un écrasement) — même `set` atomique
    // que `suspendActiveCascade`, dont `pushStep` n'a pas le `get`.
    return cur ? { pendingCascade: fresh, suspendedCascades: [...s.suspendedCascades, cur] } : { pendingCascade: fresh };
  });
}

/**
 * INVARIANT DE POSSESSION D'UNE BANDE (#1262 V2 L4, verdict de palier) : une étape À RANGÉES DÉCLARE
 * à qui elle appartient — plus d'UN porteur ⇒ `groupOwner` (owner `'*'` : chaque siège voit la fenêtre
 * où se tient SA rangée) ; un SEUL porteur ⇒ `actorId` = ce porteur. Sans l'un des deux, l'arbitre
 * (`modalArbiter`, entrée `cascade`) rend `undefined`, donc la fenêtre au siège du monde (`siegeDe`) — et le siège du
 * porteur ne voit jamais sa rangée (`netOwnership.ownsLocal`).
 *
 * Les mints (`rollSeam.bandStep`, `buildBatchStep`) POSENT cette possession : la garde ne corrige
 * rien, elle FERME la forme — un montage manuscrit qui la perdrait n'entre pas dans une séquence.
 *
 * PORTÉE EXACTE, dite (garde de FORME : elle lit l'étape, jamais un call-site) — les DEUX portes
 * d'ENTRÉE d'étapes dans le slot, `startCascade` et `pushStep`. Ce qu'elle ne voit PAS :
 *  - une séquence RESTAURÉE d'une sauvegarde (`chargerLaSave`) écrit le slot en direct. La save
 *    chargée est toujours à `FORMAT_SAVE` (toute autre forme est refusée, `persistance/save.ts`) : ses bandes
 *    sont donc celles que les FABRIQUES du jeu ont mintées avant la sauvegarde ;
 *  - `runCascadeImmediate` bloqué sur un CHOIX sans défaut authoré : il installe `pendingCascade` en
 *    direct pour surfacer l'impasse (#351) — les étapes qu'il porte viennent de son appelant ;
 *  - les REMPLACEMENTS d'étape courante en vol : insertion de conséquence (`commitStep`), reminte du
 *    `cast` partagé (`combat/`) et du désengagement à deux joués (`combatSlice`) — ils réécrivent
 *    une étape DÉJÀ entrée, sans repasser par une porte.
 * DEV : la violation THROW ; en PROD elle se journalise et la séquence s'ouvre (même politique).
 */
function assertBandeDeclarePossession(steps: readonly CascadeStep[]): void {
  for (const st of steps) {
    const rows = st.participants;
    if (!rows?.length) continue;
    const porteurs = new Set(rows.map((r) => r.id)).size;
    if (st.groupOwner) continue;               // possession de GROUPE : toute forme
    if (porteurs <= 1 && st.actorId) continue; // porteur UNIQUE : nommé
    const msg = `[cascade] bande « ${st.id} » (${st.kind}) : ${porteurs} porteur(s) et AUCUNE possession déclarée `
      + '(`groupOwner` au-delà d\'un porteur, `actorId` pour un seul) — la fenêtre échoirait au siège du monde, '
      + 'et le siège du porteur ne verrait jamais sa rangée.';
    console.error(msg);
    if (import.meta.env?.DEV) throw new Error(msg);
  }
}

/**
 * INVARIANT DE `dejaDites` (#1508) : le drapeau dit « ces lignes-là sont déjà au journal » — il DOIT
 * donc désigner des lignes. Sans conclusion à désigner, il ne dit plus rien : il COUPE le journal du
 * goulot pour une étape qui n'a rien écrit, et la conclusion disparaît des deux surfaces à la fois.
 * MÊME POLITIQUE que `assertBandeDeclarePossession` : DEV throw, PROD journalise et poursuit.
 */
function assertDejaDitesPorteSesLignes(step: CascadeStep, lines: readonly RecapLine[]): void {
  if (lines.length) return;
  const msg = `[cascade] étape « ${step.id} » (${step.kind}) : « dejaDites » sans conclusion à désigner — `
    + 'le drapeau COUPE le journal du goulot, il ne remplace pas une conclusion absente '
    + '(applier qui a déjà écrit ses lignes : il les rend en `applique`).';
  console.error(msg);
  if (import.meta.env?.DEV) throw new Error(msg);
}

/**
 * INVARIANT D'IDENTITÉ D'ÉTAPE (#1298, #1852) : dans UNE séquence, deux étapes ne portent jamais le
 * même `id`. L'id est l'ADRESSE de l'étape — `jetRegler('cascade', 'choix')`, les grappes de dés
 * (`effets/ops.groupeDe`), les insertions de conséquence et la recette la visent par lui. Deux
 * étapes homonymes rendent la première in-adressable : c'est ainsi qu'une seconde DÉFENSE (attaque
 * gratuite) se glissait derrière la première sans que rien ne les distingue (#1852).
 *
 * PORTÉE EXACTE, dite : les DEUX portes d'entrée d'étapes dans le slot (`startCascade`, `pushStep`) —
 * ouverture, append au fragment en place, et collecte d'insertion. Elle ne voit NI une séquence
 * restaurée d'une sauvegarde, NI les remplacements d'étape en vol (mêmes exceptions que
 * `assertBandeDeclarePossession` ci-dessus, pour les mêmes raisons).
 *
 * Une porte qui appende N étapes de même nature dérive son id du COMPTEUR MONOTONE de la séquence
 * (`rollSeam.idDansLaSequence`, patron `pushDie`) — jamais de la longueur du tableau, qui recule à
 * chaque troncature.
 *
 * COUVERTURE : TOUTE collision, quel que soit le genre d'étape — un id est une ADRESSE, jamais un
 * porteur de donnée (le rang d'une manche vit sur `meta.round`, pas dans `pursuit-N`). En DEV elle
 * JETTE, en PROD elle se journalise et la séquence s'ouvre (politique de la possession de bande).
 */
function assertIdsUniques(steps: readonly CascadeStep[], dejaLa: readonly CascadeStep[]): void {
  const vus = new Set(dejaLa.map((x) => x.id));
  for (const st of steps) {
    if (!vus.has(st.id)) { vus.add(st.id); continue; }
    const msg = `[cascade] étape « ${st.id} » (${st.kind}) : une étape de CE même id est déjà dans la `
      + 'séquence — l\'id est l\'adresse d\'une étape, deux homonymes en rendent une in-adressable '
      + '(dériver l\'id du compteur `seq` : `rollSeam.idDansLaSequence`, patron `pushDie`).';
    console.error(msg);
    if (import.meta.env?.DEV) throw new Error(msg);
  }
}

/**
 * Ouvre une séquence interactive (≥ 1 étape influençable). Le curseur démarre sur la 1ʳᵉ étape.
 * Applique la DOCTRINE DU SLOT ci-dessus (append même purpose / suspension sinon) : aucun écrasement.
 * `restNights` du fragment déjà en place l'emporte (`??`) — un séjour multi-nuits porte SON compteur,
 * un fragment appendu ne le réécrit pas ; les bornes booléennes, elles, s'ADDITIONNENT (`||`).
 */
export function startCascade(
  get: Get,
  set: Set,
  opts: BornesDuFragment & { title: string; icon?: IconId; purpose: PendingCascade['purpose']; steps: CascadeStep[] },
): void {
  const { title, icon, purpose, steps, ...bornes } = opts;
  if (!steps.length) return;
  assertBandeDeclarePossession(steps);
  const cur = get().pendingCascade;
  const same = cur && cur.purpose === purpose ? cur : null;
  assertIdsUniques(steps, same?.participants ?? []);
  // PENDANT une application : même fenêtre, même compteur que `pushStep` — collectées, pas écrites.
  const fenetre = fenetrePour(same, purpose);
  if (fenetre) { collecterSousFenetre(fenetre, steps, bornes); return; }
  if (same) {
    // APPEND au fragment en place : le curseur en BILAN (`cursor === participants.length`) se retrouve
    // POSÉ sur la première étape appendue — même porte que l'ouverture (`poserLeCurseur`).
    set({
      pendingCascade: ajouterALaSequence(get, { ...same, ...fusionnerLesBornes(same, bornes), seq: same.seq + steps.length }, steps),
    });
    return;
  }
  if (cur) suspendActiveCascade(get, set);
  set({
    pendingCascade: poserLeCurseur(get, {
      title, icon, purpose, participants: steps, seq: steps.length, cursor: 0, ...bornes,
    }),
  });
}

/** L'issue entière (`issueEntiere`) de chaque Test joué de l'étape, sous le Péché d'avant sa conséquence, et l'épreuve du moteur de
 *  la coque sur laquelle il porte (`meta.hullId`, MDG 12 l.315), puis l'issue du Test figé qui s'y oppose
 *  (`OpposedFreeze.issueDuFige`) ; un pourcentage pur (`'seuil'`) n'est pas un Test. MSRC 16 l.152-158 ; LDB 12 l.160 ; LDB 17 l.81 ; LDB 40 l.36 */
function issuesDeLEtape(get: Get, step: CascadeStep): Cloture[] {
  const coqueId = step.meta?.hullId;
  const { catalogue } = get();
  const pecheDe = (actorId: string): number => porteurParId(get(), actorId)?.sinPoints ?? 0;
  const issueDe = (actorId: string, result: CascadeStep['result'], jet: JetDeTest, tue: boolean): Cloture[] =>
    (!result ? [] : [{
      verbe: 'issueDuTest', actorId, issue: issueDeTest(result, step.requireSL && !step.meta?.opposed ? { requis: step.requireSL } : { gagne: result.success, net: result.sl }, catalogue), de: estJete(result) ? result.roll : null, jet, peche: pecheDe(actorId),
      ...(tue ? { tue } : {}), ...(estJete(result) && result.statuQuo ? { statuQuo: true as const } : {}),
    }, ...(coqueId !== undefined && jet.teste.skill && !tue && estJete(result) && !result.statuQuo
      ? [{ verbe: 'eprouverLeMoteur' as const, coqueId, teste: structuredClone(jet.teste.skill), reussi: result.success, sl: result.sl, roll: result.roll }] : [])]);
  if (stepInteraction(step) === 'batch') return (step.participants ?? []).flatMap((p) => issueDe(p.id, issueEntiere(p), jetDeLaRangee(p), (step.meta?.issueTue ?? p.meta?.issueTue) === true));
  if (step.target == null || step.evaluation === 'seuil' || !step.actorId) return [];
  const { result, meta } = step;
  const { attackerId, test, aT } = (estJete(result) && meta?.opposed?.issueDuFige && meta.opposed) || {};
  return [
    ...issueDe(step.actorId, issueEntiere(step), jetDeLEtape(step), meta?.issueTue === true),
    ...(attackerId && test && aT && result ? [{
      verbe: 'issueDuTest' as const, actorId: attackerId, issue: issueDeTest(aT, { gagne: !result.success, net: aT.sl }, catalogue), de: aT.roll, jet: { porteur: attackerId, teste: test }, peche: pecheDe(attackerId),
      ...(estJete(result) && result.statuQuo ? { statuQuo: true as const } : {}),
    }] : []),
  ];
}

/** LA conséquence d'une RANGÉE de bande, posée sur elle (`outcome`, `faits`) : le pendant, rangée par rangée, de ce
 *  que `commitStep` pose sur l'étape. Rend les lignes posées, que l'appelant journalise. */
export function denouerLaRangee(row: BatchParticipant, a: Applique): RecapLine[] {
  const lignes = recapDe(a);
  row.outcome = lignes;
  if (faitsDe(a).length) row.faits = faitsDe(a);
  return lignes;
}

/** La clôture `issueChoisie` du jet `jet` de `actorId` dont il a décidé l'issue par un usage de séance. HEPG 17 l.21 */
export const issueDecideeDe = (actorId: string, { decidee }: Pick<PendingBase, 'decidee'>): Cloture[] =>
  (decidee?.de ? [{ verbe: 'issueChoisie', actorId, de: decidee.de }] : []);

/** Les issues décidées des jets de l'étape `step`. HEPG 17 l.21 */
const issuesDecideesDeLEtape = (step: CascadeStep): Cloture[] =>
  [...(step.actorId ? issueDecideeDe(step.actorId, step) : []), ...(step.participants ?? []).flatMap((r) => issueDecideeDe(r.id, r))];

/** La suite d'une étape-hôte qui se clôt (`sortirDeLHote`) : `MAIN_RENDUE` dit que la fenêtre ou le coup qu'elle a ouvert tient
 *  la main, et que la suite confiée à l'hôte lui revient. */
type SuiteDeLHote = () => SignalDeSuite | void;

/**
 * CE QUE LE PILOTE DIT AU GOULOT (#1508) — `commitStep` ne devine rien de la séquence qu'il
 * valide : le pilote la tient, il la nomme.
 *
 * `seq` est REQUIS, et c'est le geste : le compteur d'identité vit chez le pilote (il le reçoit de
 * `commitStep` et le repose à chaque écriture du slot), donc lui seul en connaît la valeur courante.
 * Un pilote qui l'omettrait ne compile pas — mieux qu'une erreur nommée, qui se découvrirait en jeu.
 *
 * `purpose` est l'ANCRE de la fenêtre d'insertion : c'est par lui qu'une poussée faite pendant
 * l'application reconnaît la séquence à laquelle elle appartient, y compris quand cette séquence est un
 * tableau LOCAL absent du slot.
 */
interface PiloteDuCommit {
  seq: number;
  purpose?: PendingCascade['purpose'];
  /** Le slot porte le tableau du pilote (`avanceUnPas`, `resolveRemainingCascade`) : le goulot repart des participants
   *  COURANTS (post-applier) pour préserver ses appends. */
  liveMerge?: boolean;
  /** Le jet a été posé PAR le pilote : aucune fenêtre ne l'a montré, le goulot lui donne sa ligne. */
  unwitnessed?: boolean;
  /** L'appelant DÉCLARE que les rangées de ses bandes se montrent ailleurs qu'au journal (#1291) : le goulot
   *  les écrit au compte rendu du trajet (`noterAuProcesVerbal`). */
  rowSurface?: RowSurface;
  /** La SUITE d'une étape-hôte qui se clôt (`sortirDeLHote`, #3981) : sa conséquence, jouée dans la fenêtre d'insertion. */
  suiteDeLHote?: SuiteDeLHote;
}

/** Marque le Round où `jeteurId`, au combat, a réussi le Test `test` au DR d'un Chef de guerre en vue
 *  (`drDuChefDeGuerreEnVue`). LDB 10 l.1085 */
export function marquerLeChefDeGuerre(get: Get, set: Set, jeteurId: string, test: SujetDuJet): void {
  const { battle, scene, catalogue } = get();
  const jeteur = battle ? inBattleId(battle, jeteurId) : undefined;
  if (!battle || !jeteur || !drDuChefDeGuerreEnVue(battle, scene, voileDuLieu(get(), jeteur), jeteur, test, catalogue)) return;
  jeteur.chefDeGuerreRound = battle.round;
  set(touchActors(get()));
}

/** Applique la conséquence d'une étape + ses insertions ; renvoie le tableau d'étapes mis à jour, les
 *  lignes de journal, et `suspended` (l'applier a fait basculer le slot ACTIF vers un AUTRE contexte —
 *  `lancerLeCombat`, cf. `suspendActiveCascade` — PENDANT sa propre exécution), dont `parked` (la séquence du
 *  slot est en pile : l'applier l'a PARQUÉE, il n'a pas seulement vidé le slot). Partagé par les trois
 *  pilotes (interactif, « tout résoudre », immédiat).
 *
 *  `unwitnessed` : le pilote DÉCLARE qu'aucune fenêtre n'a montré le jet de cette étape (pilote
 *  immédiat) — le goulot en dérive alors la ligne de dé (`unwitnessedTraceLines`). `rowSurface` : le
 *  même pilote DÉCLARE où ses RANGÉES de bande se montrent, quand ce n'est pas le journal (#1291). */
function commitStep(get: Get, set: Set, steps: CascadeStep[], i: number, pilote: PiloteDuCommit): { steps: CascadeStep[]; suspended: boolean; parked: boolean; rangDeParcage: number; aOuvertOuEtendu: boolean; seq: number; bornes: BornesDuFragment | null } {
  const { liveMerge = false, unwitnessed = false, rowSurface } = pilote;
  const before = get().pendingCascade;
  const pileDEntree = get().suspendedCascades;
  // Étape « batch » (participants — seam de jet #275 Décision 4 cran 1) : AGRÈGE les contributeurs
  // (déjà tous résolus, `stepReady`) en UN `CascadeRoll` scalaire — l'applier lit `step.result` comme
  // n'importe quelle étape mono, kind-agnostique du nombre de rangées. `aggregate:'none'` (#351) : jets
  // INDÉPENDANTS — RIEN à agréger, l'applier lit CHAQUE `participants[i].result` lui-même.
  let step = steps[i];
  if (step.participants && !step.result && step.aggregate !== 'none') step = { ...step, result: aggregateBatchStep(step, get().catalogue) };
  const hero = step.actorId ? porteurParId(get(), step.actorId) : undefined;
  // TRACE des jets qu'aucune SURFACE n'a montrés — AVANT la conséquence : le dé se lit d'abord, l'effet
  // ensuite, comme dans la fenêtre qui ne s'est pas ouverte.
  const traces = unwitnessedTraceLines(get, step, unwitnessed, rowSurface);
  // L'auteur des lignes de l'étape, et l'entité de son geste (`meta.source`) : son jet comme sa conséquence la nomment ;
  // une étape de trajet sans acteur a pour auteur la compagnie qui marche. #5876
  const voyageurs = voyageursDuMeta(step.meta);
  const auteur: AuteurDuGeste = step.actorId ? { actorId: step.actorId, entite: step.meta?.source } : voyageurs === 'groupe' ? {} : { actorId: voyageurs.compagnie };
  for (const { entree, porteur } of traces) journaliser(get, set, [entree], 'information', porteur === undefined ? auteur : { actorId: porteur });
  if (rowSurface === 'pv') noterAuProcesVerbal(get, set, step, traces.map(({ entree }) => entree));
  // FENÊTRE D'INSERTION (#1508) ouverte le temps que l'applier — et la continuation qui le suit —
  // tournent : une étape poussée pendant ce temps est la SUITE IMMÉDIATE de celle-ci, pas la fin de la
  // séquence. Rendue à sa valeur précédente ensuite (un applier peut en déclencher un autre).
  const fenetreAvant = fenetreInsertion;
  // L'ANCRE et le COMPTEUR viennent du PILOTE, jamais d'une devinette sur le slot : le tableau en cours
  // de validation n'y est pas toujours (pilote immédiat, étape insérée sous « Tout résoudre » qui ne
  // réécrit le slot qu'à la fin). Devinés, ils redonnaient une LONGUEUR — qui recule à chaque
  // troncature — et une ancre `undefined` qui renvoyait la poussée au store, où le `set` final l'écrase.
  // Le `max` garde le compteur MONOTONE si le slot a avancé de son côté (poussée hors fenêtre), et au-dessus des rangs
  // de la séquence de même `purpose` que le tableau d'un pilote immédiat laisse au slot.
  const enSlot = get().pendingCascade;
  const seqBase = Math.max(pilote.seq, enSlot && enSlot.purpose === pilote.purpose ? enSlot.seq : 0);
  fenetreInsertion = { apres: step.id, inseres: [], retires: [], seqBase, purpose: pilote.purpose, dernier: null, bornes: null, englobante: fenetreAvant, pile: pileDEntree.length, immediat: !liveMerge };
  let out: ReturnType<CascadeApplier>;
  let lines: RecapLine[];
  let insereesParLApplier: CascadeStep[];
  let retires: string[];
  let bornes: BornesDuFragment | null;
  let quittee: boolean;
  try {
    const differesAvant = comptePorteursDeSuite(get());
    const issues = issuesDeLEtape(get, step);
    out = applierDe(step.kind)?.(get, set, step, hero, { steps, index: i });
    const signal = pilote.suiteDeLHote?.();
    // `applique` (#295 Lot 0, #4574) : rendu en LIGNES STRUCTURÉES (#349, `recapDe`) — seule voie de
    // dénouement. Le journal reçoit les mêmes entrées (`l.entree`), par le routage UNIQUE `journaliser` : combat
    // ouvert → `battle.log`, sinon `journal`.
    lines = out?.applique ? recapDe(out.applique) : [];
    if (out?.dejaDites) assertDejaDitesPorteSesLignes(step, lines);
    else journaliser(get, set, lines.map((l) => l.entree), 'information', auteur);
    const differe = signal === MAIN_RENDUE || comptePorteursDeSuite(get()) > differesAvant ? MAIN_RENDUE : undefined;
    // La CONSÉQUENCE est dite ; la CONTINUATION que l'étape porte (#1508 — le reste du lot/de la pile que
    // son dé a fait attendre) se joue MAINTENANT, jamais avant : c'est ce qui garde l'ordre de l'auteur
    // dans le journal, et ce qui laisse la conséquence se mesurer sur l'état qu'elle a elle-même produit.
    // Rejouée ICI, au goulot, et pas dans l'applier : un applier qui rejouerait lui-même sa suite le
    // ferait avant ce journal, et toute grandeur lue par différence après coup (les Blessures d'une
    // chute) serait faussée par ce que la suite a déjà changé. Un applier qui a poussé une étape qui attend
    // (`differeLaSuite`) la lui CONFIE (`cloturer`) : elle se joue à sa fermeture (#4011).
    cloturer(get, set, differe, [...issues, ...issuesDecideesDeLEtape(step), ...(out?.suite ?? step.meta?.apresSuite ?? [])]);
  } finally {
    quittee = !fenetreInsertion;
    insereesParLApplier = fenetreInsertion?.inseres ?? [];
    retires = fenetreInsertion?.retires ?? [];
    bornes = fenetreInsertion?.bornes ?? null;
    fenetreInsertion = fenetreAvant;
  }
  // LDB 17 l.32 : jouée, l'étape n'attend plus le sort de son coup.
  if (get().critiquesSuspendus.some((c) => c.etapeId === step.id)) set((s) => ({ critiquesSuspendus: s.critiquesSuspendus.filter((c) => c.etapeId !== step.id) }));
  // L'étape VALIDÉE garde sa conséquence (`outcome`) pour rester LISIBLE dans la pile à l'écran. Une
  // étape d'AFFICHAGE porte son contenu d'avance (`outcome` pré-rempli) avec un applier muet → on le
  // PRÉSERVE (sinon le journal vide l'effacerait à la validation).
  const shown = lines.length ? lines : (step.outcome ?? []);
  const faits = faitsDe(out?.applique ?? []);
  // Tableau AU SLOT (`liveMerge`) : l'applier d'une conséquence de combat FOLDÉE (déviation) re-déclenche
  // le reste de l'attaque, qui APPEND des étapes au pending (via pushReveal). On repart alors des
  // participants COURANTS (post-applier) pour préserver ces appends — le pending est EN PHASE ici. Le pilote
  // IMMÉDIAT ne l'active pas : son tableau est local, hors du slot. SUSPENDUE (slot occupé par un autre contexte) → `get().pendingCascade`
  // vaut `null`, `vive` aussi : ni fusion, ni crash. Le compteur de `vive` compte
  // ces appends : il passe au tableau rendu.
  const enVol = liveMerge ? get().pendingCascade : null;
  const vive = enVol && enVol.participants.length >= steps.length && enVol.participants[i]?.id === step.id ? enVol : null;
  const base = vive?.participants ?? steps;
  // Le MÉMO DE PLI (`foldMemo`) ne vaut que tant que l'étape est COURANTE et son dé RE-POSABLE : au
  // COMMIT, l'étape est jouée, plus rien ne se re-pose — et le mémo porte les dérivées des dés
  // EXPLORÉS PUIS ABANDONNÉS, qui n'appartiennent qu'au siège qui pose. Purgé ICI, seul site qui
  // étampe `committed` — les trois pilotes y passent.
  // La CONTINUATION (#1508) se rend au MÊME endroit et pour la MÊME raison : au commit, la suite que
  // l'étape faisait attendre vient d'être jouée — ou reportée sur le dé qu'elle a rouvert, qui en porte
  // sa propre copie. La garder ici la ferait rejouer au rechargement d'une sauvegarde.
  const validees = out?.faitsDesEtapesValidees;
  let next = base.map((x, k) => {
    if (k !== i) return validees?.[x.id] && x.committed ? { ...x, faits: [...(x.faits ?? []), ...validees[x.id]] } : x;
    const { foldMemo: _joue, ...sansMemo } = x;
    const { apresSuite: _suite, ...meta } = x.meta ?? {};
    return { ...sansMemo, ...(x.meta ? { meta } : {}), ...(step.result ? { result: step.result } : {}), committed: true, outcome: shown, ...(faits.length ? { faits } : {}) };
  });
  // LES DEUX voies d'insertion d'un applier, fusionnées ICI et nulle part ailleurs (#1508) : ce qu'il
  // DÉCLARE en rendant la main (`insert`), et ce qu'il a POUSSÉ pendant qu'il tournait (la fenêtre) —
  // dans cet ordre, tous deux derrière l'étape courante. Le tableau rendu est celui que les TROIS
  // pilotes relisent, donc l'insertion ne dépend plus de qui pilote.
  // Elles tiennent de la scène de l'étape qui les ouvre (`sceneDeLEtape`).
  const inseres = [...(out?.insert ?? []), ...insereesParLApplier]
    .map((x) => (step.sceneDeLEtape && !x.sceneDeLEtape ? { ...x, sceneDeLEtape: step.sceneDeLEtape } : x));
  if (inseres.length) next = [...next.slice(0, i + 1), ...inseres, ...next.slice(i + 1)];
  // Un hôte SORTI pendant l'application (`sortirDeLHote`, hors curseur) ne revient pas avec le tableau du pilote.
  if (retires.length) next = next.filter((x) => !retires.includes(x.id));
  // TRONCATURE (`stopSequence`) : les étapes restantes n'existent plus — aucun pilote n'a de « reste »
  // à résoudre, à préserver dans `suspendedCascades`, ni à rejouer. Lue ICI, une seule fois, pour les
  // trois. `insert` d'une même conséquence reste honoré : on tronque APRÈS lui (une conséquence peut
  // vouloir sa suite immédiate et rien d'autre) — et APRÈS les étapes que CETTE application a glissées
  // derrière elle (#1508 : le dé qu'elle vient d'ouvrir EST sa conséquence, pas le « reste » qu'elle
  // annule ; le tronquer le ferait tomber en silence). Une étape dont le groupe a quitté la scène tronque de même. #4115
  if (out?.stopSequence || horsDeSaScene(get(), step)) next = [...next.slice(0, i + 1 + inseres.length), ...next.slice(i + 1 + inseres.length).filter((x) => x.attendLaFin && !x.committed)];
  next = enFinDeSequence(next, i + 1);
  if (rowSurface === 'tirages' && i === next.length - 1) ecrireLesTirages(get, next);
  // NOTRE cascade a été PARQUÉE pendant l'exécution de l'applier — `suspendActiveCascade` (couture
  // universelle `lancerLeCombat`/`quitterLaScene`, qui vide le slot ; ou `startCascade` d'un AUTRE `purpose`,
  // #942 L1, qui le rend à la nouvelle cascade) : elle est dans `suspendedCascades`. Le retour l'expose,
  // JAMAIS écrit ici — ressusciter le slot écraserait le contexte qui l'a pris.
  // Un combat QUITTÉ (`dropBattleSequences`, qui ferme la fenêtre d'insertion) l'a levée : le slot est à la scène d'arrivée.
  // La PILE est le signe EXACT (pas la simple différence de référence du slot) : un applier qui APPEND
  // (conséquence foldée, liveMerge) ou qui rend la main à une cascade SUIVANTE de son propre flux
  // (journée de mer → jour d'après) ne parque rien et n'est pas une suspension.
  // Le pilote IMMÉDIAT, dont la séquence est un tableau local hors du slot, lit à côté le RANG où le slot
  // l'aurait parquée (`rangDeParcage`) et `aOuvertOuEtendu` : le slot actif a changé (ouverture, append ou re-pose),
  // ou la pile porte au-dessus du rang ce que l'applier a ouvert puis parqué. Un slot inchangé,
  // une insertion collectée dans les étapes du pilote ou une ouverture sans survivant ne lèvent pas ce signal.
  const after = get().pendingCascade;
  const pile = get().suspendedCascades;
  const parked = before !== null && pile.lastIndexOf(before) >= 0;
  const suspended = before !== null && (after === null || parked || quittee);
  const rangDeParcage = pile === pileDEntree ? pile.length : rangApresLesAnterieures(pile, pileDEntree, before);
  const aOuvertOuEtendu = (after !== null && after !== before) || pile.length > rangDeParcage;
  // Les BORNES des fragments collectés (`startCascade` sous fenêtre) : le pilote les fusionne à SON
  // écriture du slot, comme l'append hors fenêtre les fusionne au store (`startCascade`).
  return { steps: next, suspended, parked, rangDeParcage, aOuvertOuEtendu, seq: Math.max(seqBase, vive?.seq ?? 0) + insereesParLApplier.length, bornes };
}

/** Le RANG qui suit la dernière entrée ANTÉRIEURE à l'applier dans la pile de sortie (`0` si aucune ne l'est) :
 *  une entrée de la pile d'entrée, le slot d'entrée, ou une séquence qui porte une de leurs étapes (par
 *  référence : `dropSceneEntrySteps` et `reconcileSuspended` réécrivent une séquence sans recréer ses étapes).
 *  Sous ce rang, tout précède l'applier ; au-dessus, tout vient de lui. */
function rangApresLesAnterieures(pile: PendingCascade[], pileDEntree: PendingCascade[], slotDEntree: PendingCascade | null): number {
  const anterieures = slotDEntree ? [...pileDEntree, slotDEntree] : pileDEntree;
  const etapes = new Set(anterieures.flatMap((c) => c.participants));
  for (let k = pile.length - 1; k >= 0; k--) {
    const c = pile[k];
    if (anterieures.includes(c) || c.participants.some((st) => etapes.has(st))) return k + 1;
  }
  return 0;
}

/** Cascade EN COURS de résolution suspendue EN PLEIN VOL (`commitStep` a détecté `suspended`) : MET À
 *  JOUR dans `suspendedCascades` l'entrée poussée par `suspendActiveCascade` (référence `stale`, poussée
 *  DEPUIS le slot actif AVANT que l'applier n'y touche) — `patch` = ses étapes À JOUR (celles que
 *  `commitStep` vient de committer/insérer), `null` = on la RETIRE (séquence FINIE : plus aucune étape
 *  restante à préserver). Ne ressuscite JAMAIS le slot actif (propriété, à ce moment, d'un AUTRE contexte,
 *  ex. combat) : SEULE la pile est touchée. No-op si `stale` n'y est plus (déjà résumée entre-temps,
 *  cas extrême hors coop synchrone). */
function reconcileSuspended(get: Get, set: Set, stale: PendingCascade, patch: Partial<PendingCascade> | null): void {
  const stack = get().suspendedCascades;
  const idx = stack.lastIndexOf(stale);
  if (idx < 0) return;
  set({ suspendedCascades: patch ? stack.map((x, k) => (k === idx ? { ...x, ...patch } : x)) : stack.filter((_, k) => k !== idx) });
}

/** SUSPEND la cascade ACTIVE (si une l'est) : la pousse en tête de `suspendedCascades` (pile LIFO) et
 *  vide le slot `pendingCascade`. Primitive GÉNÉRIQUE (kind-agnostique, aucune mention de domaine) —
 *  déclenchée par la couture universelle `lancerLeCombat`/`quitterLaScene` (noyau/combatSlice.ts,
 *  noyau/entreeEnScene.ts) : un combat qui s'ouvre PENDANT une cascade active (ex. un abordage déclenché par
 *  l'applier d'une étape de voyage) ne doit ni écraser ni perdre les étapes restantes — le slot
 *  `pendingCascade` redevient disponible pour les cascades DU COMBAT (jets d'attaque…), gates d'action
 *  inchangés (`targetingModes.ts`/`combatSlice.ts` continuent de lire `pendingCascade` = la cascade
 *  ACTIVE). No-op si aucune cascade n'est active. */
export function suspendActiveCascade(get: Get, set: Set): void {
  const p = get().pendingCascade;
  if (!p) return;
  set({ pendingCascade: null, suspendedCascades: [...get().suspendedCascades, p] });
}

/** RÉSUME la tête de pile (`suspendedCascades`, LIFO) dans le slot `pendingCascade` — SEULEMENT si le
 *  slot est LIBRE (jamais un écrasement). Déclenchée par la couture universelle de teardown de combat
 *  (les sorties de la victoire et de la défaite, `sortiesDIssueDeCombat`) et, hors combat, par la reprise
 *  partagée (`reprendreLaPile`). Une séquence du pilote immédiat (`piloteImmediat`)
 *  ne revient pas au slot : son pilote la reprend (`piloterDepuisLeCurseur`). Renvoie `true` si une
 *  cascade a été résumée. Les damnés et les retraités quittent d'abord le groupe (`laisserPartirLesSortants`). */
export function resumeSuspendedCascade(get: Get, set: Set): boolean {
  if (get().pendingCascade) return false;
  laisserPartirLesSortants(get, set);
  const stack = get().suspendedCascades;
  if (!stack.length) return false;
  const parquee = stack[stack.length - 1];
  // Parquée derrière une étape dont le groupe a quitté la scène : ses étapes restantes tombent, elle se dénoue au curseur. #4115
  const top = parqueeHorsDeSaScene(get(), parquee) ? { ...parquee, participants: parquee.participants.slice(0, parquee.cursor) } : parquee;
  // Parquée par le pilote IMMÉDIAT (combat ou séquence ouverts par un applier) : CE pilote la reprend
  // depuis son curseur, et son dénouement passe par la clôture de cascade (`dispatchCascadeDone`, injectée par `combatSlice`).
  if (top.piloteImmediat) {
    reconcileSuspended(get, set, parquee, null);
    reprendreLePilote(get, set, { ...top, piloteImmediat: top.piloteImmediat });
    return true;
  }
  // La REPRISE est une porte du curseur : la séquence parquée revient peut-être SUR une table (son
  // applier a ouvert un combat en plein vol) — elle passe par le même seam que l'ouverture.
  set({ pendingCascade: poserLeCurseur(get, top), suspendedCascades: stack.slice(0, -1) });
  return true;
}

/** Le groupe a-t-il quitté la scène de l'étape (`CascadeStep.sceneDeLEtape`) ? #4115 */
function horsDeSaScene(s: Pick<Jeu, 'scene'>, st: CascadeStep | undefined): boolean {
  return st?.sceneDeLEtape !== undefined && st.sceneDeLEtape !== s.scene?.id;
}

/** La séquence est-elle parquée derrière une étape hors de sa scène (`horsDeSaScene`) ? Lu à sa reprise et à son
 *  dénouement. #4115 */
export function parqueeHorsDeSaScene(s: Pick<Jeu, 'scene'>, c: Pick<PendingCascade, 'participants' | 'cursor'>): boolean {
  return horsDeSaScene(s, c.participants[c.cursor - 1]);
}

/** Le pilote immédiat reprend la séquence qu'il a parquée, depuis son curseur ; allée au bout, son dénouement passe par
 *  la clôture de cascade (`dispatchCascadeDone`, injectée par `combatSlice`). */
export function reprendreLePilote(get: Get, set: Set, p: SequenceDuPilote): void {
  const done = piloterDepuisLeCurseur(get, set, p, p.piloteImmediat);
  if (done) clotureDeCascade(done);
}

/** Une étape de la séquence `p` est-elle en cours de validation, sous cette application ou l'une de celles qui l'englobent ? */
function enValidation(p: PendingCascade): boolean {
  for (let f = fenetreInsertion; f; f = f.englobante) if (p.participants.some((x) => x.id === f!.apres)) return true;
  return false;
}

/** La séquence que l'applier d'un pilote immédiat laisse au slot, ou qu'une révélation ouvre hors combat (`pushReveal`),
 *  qu’aucun siège ne tient jusqu’à son terme (`surfaceDesEtapes`), se joue par ce même pilote, sous la loi de son
 *  ouverture (`rollSeam.openSequence`) ; tenue, elle garde le slot, comme celle dont une étape est en cours de validation
 *  (`enValidation`), que son propre pilote mène. MyEdO/game#6612 ; MyEdO/game#7472 */
export function conduireLaSequenceSansSiege(get: Get, set: Set): void {
  const p = get().pendingCascade;
  const restantes = p?.participants.slice(p.cursor) ?? [];
  if (!p || !restantes.length || enValidation(p) || surfaceDesEtapes(get, restantes) !== 'I') return;
  set({ pendingCascade: null });
  reprendreLePilote(get, set, { ...p, piloteImmediat: { arret: 'tenues' } });
}

/** Une étape poussée maintenant ouvrirait-elle sa séquence, hors combat et hors de toute application ? */
const slotLibre = (get: Get): boolean => !get().battle && !get().pendingCascade && idDeLEtapeEnValidation() === null;

/** Pousse des étapes par `pousser`, dont le rendu est le sien ; la séquence qu'elles OUVRENT (`slotLibre`), et qu'aucun
 *  siège ne tient se joue d'office (`conduireLaSequenceSansSiege`). MyEdO/game#6612 */
export function ouvrirAuSlotLibre<T>(get: Get, set: Set, pousser: () => T): T {
  const ouvre = slotLibre(get);
  const rendu = pousser();
  if (ouvre) conduireLaSequenceSansSiege(get, set);
  return rendu;
}

/** `ouvrirAuSlotLibre` d'un travail qui cède avant sa fin (`parReprise`) : la séquence se joue à sa fin. MyEdO/game#5982 */
export function* ouvertureAuSlotLibre(get: Get, set: Set, travail: Iterable<void>): Generator<void, void> {
  const ouvre = slotLibre(get);
  yield* travail;
  if (ouvre) conduireLaSequenceSansSiege(get, set);
}

/** LA REPRISE PARTAGÉE de la pile (#942 L1, #4006) : hors combat et slot libre, la tête de `suspendedCascades`
 *  revient (`resumeSuspendedCascade`), puis les PNJ hébergés que plus rien ne porte sortent (`libererLesPnjsHeberges`). Une
 *  séquence parquée par `lancerLeCombat` reste au teardown du combat (`sortiesDIssueDeCombat`), celle que l'infirmerie
 *  d'un Round a mise de côté, à sa fermeture (`infirmerieDuRound`). Lue par la clôture de
 *  cascade (`dispatchCascadeDone`), par la sortie d'hôte (`sortirDeLHote`) et par le pilote immédiat qui vient de
 *  parquer sa séquence sous ce qu'un applier a ouvert (`piloteImmediat`). */
export function reprendreLaPile(get: Get, set: Set): void {
  if (enSortieDHote.has(get)) return;
  if (!get().battle && !get().pendingCascade && !infirmerieDuRound(get())) resumeSuspendedCascade(get, set);
  libererLesPnjsHeberges(get, set);
}

/** LA SORTIE UNIQUE des PNJ hébergés (`pnjsHeberges`) : chacun quitte les acteurs en jeu quand plus rien ne le porte —
 *  ni l'incantation (`pendingCast`), ni une étape de la séquence au slot ou en pile (`porteursDeLEtape`),
 *  Colère des dieux et Test qui la suit compris —, et sa fiche se garde telle quelle sous SA scène
 *  (`garderLesFichesDesPnj`) : héberger n'est pas une rencontre ; un membre du bord revient à l'équipage (`rendreALEquipage`). #5166 #2333 #5350 */
export function libererLesPnjsHeberges(get: Get, set: Set): void {
  const s = get();
  const etapes = [s.pendingCascade, ...s.suspendedCascades].flatMap((c) => c?.participants ?? []);
  etapes.push(...s.deferredUpkeepQueue);
  const portes = new Set([...(s.pendingCast ? [s.pendingCast.casterId, s.pendingCast.targetId] : []), ...etapes.flatMap((st) => porteursDeLEtape(st))]);
  const libres = s.pnjsHeberges.filter((h) => !portes.has(h.fiche.id));
  if (!libres.length) return;
  set({ pnjsHeberges: s.pnjsHeberges.filter((h) => !libres.includes(h)) });
  for (const h of libres) {
    if (h.sceneId === undefined) get().ecrireAuJournal(rendreALEquipage(get, set, h.fiche, h.poste));
    else garderLesFichesDesPnj(get, set, [h.fiche], h.sceneId);
  }
}

/** La séquence du slot est celle d'un pilote À CONTEXTE, hors combat (#4075) : la condition sous laquelle
 *  `piloteImmediat` parque au rang ce qu'un applier ouvre, lue sur la séquence qu'il a posée au slot
 *  (`repriseDe` : `sansContexte` marque le pilote sans contexte). Prend l'état, pas `get` : lisible dans un `set((s) => …)`. */
export function sequenceDuPiloteAContexteHorsCombat(s: Pick<Jeu, 'pendingCascade' | 'battle'>): boolean {
  const reprise = s.pendingCascade?.piloteImmediat;
  return !!reprise && !reprise.sansContexte && !s.battle;
}

/** Les stores (`Get`) dont une sortie d'hôte joue sa suite. `WeakSet` : mécanique de réentrance, jamais sérialisée. */
const enSortieDHote = new WeakSet<Get>();

/**
 * L'HÔTE AU CURSEUR REND SA DONNÉE (#1852) : son slot s'écrit tel que `libere` le porte — vidé, ou réécrit quand l'hôte
 * cède la main à des étapes qui le lisent encore (incantation figée devant le Contre-sort) — et l'étape au curseur se
 * marque validée (`committed`) dans le MÊME état — sans quoi l'état intermédiaire (slot vide, curseur encore posé
 * dessus) est un hôte orphelin (`slotsDeJet.hoteOrphelin`) pour tout lecteur.
 */
function rendreLHoteAuCurseur(set: Set, libere: PatchDeFlux): void {
  set((s) => {
    const casc = s.pendingCascade!;
    return { ...libere, pendingCascade: { ...casc, participants: casc.participants.map((st, i) => (i === casc.cursor ? { ...st, committed: true } : st)) } };
  });
}

/**
 * SORTIE D'HÔTE (#4006, #3981, #4429) : l'hôte d'un Flow qui se clôt hors de `dispatchCascadeDone` écrit son pending tel
 * que `libere` le porte — le plus souvent vidé ; réécrit quand il CÈDE la main, sa suite poussant les étapes qui le
 * lisent puis l'hôte suivant du même slot (`jetValider('incantation')` devant le Contre-sort) — et joue la `suite`
 * qu'on lui passe. L'hôte est UNE étape de sa séquence. Hors séquence (slot vide), le slot
 * se libère SANS dénouement et la suite se joue. Au curseur, dernier ou non, il est validé dans le même état que son
 * slot vidé (`rendreLHoteAuCurseur`), puis par le pilote interactif (`advanceCascade`), et sa suite se joue COMME SA
 * CONSÉQUENCE, dans la fenêtre d'insertion de son commit (`commitStep`) : ce qu'elle pousse est la suite immédiate de
 * l'hôte ; seulement ensuite le curseur passe à l'étape suivante, et la séquence allée au bout se dénoue
 * (`clotureDeCascade`). La clôture se joue comme celle d'une étape validée (`combatSlice.validerLEtape`), sans
 * dénouement quand la séquence continue (#5636). L'hôte est l'étape
 * non validée dont le slot (`PENDING_BY_JET`) est l'un de ceux que porte `libere` (`slotHote`) ; hors du curseur, aucune étape
 * n'est validée à sa place : il sort de la séquence (curseur gardé sur la même étape, et retiré du tableau d'une
 * application en cours : `retires`) et sa suite se joue, une fois. Seule la sortie la plus externe reprend la pile
 * (`reprendreLaPile`, muette tant qu'une sortie joue sa suite), après sa suite entière. La suite CONFIÉE à
 * l'étape-hôte (`meta.apresSuite`, #2689) suit toujours la sienne : au commit quand l'hôte est validé, ici sinon —
 * annulation comprise ; elle passe à ce que la suite a ouvert quand celui-ci tient la main (`SuiteDeLHote`).
 */
export function sortirDeLHote(get: Get, set: Set, libere: PatchDeFlux, suite: SuiteDeLHote): void {
  const sequence = get().pendingCascade;
  const externe = !enSortieDHote.has(get);
  enSortieDHote.add(get);
  const estLHote = (s: CascadeStep | undefined): boolean => {
    const slot = slotHote(s);
    return slot != null && slot in libere;
  };
  /** Hors `commitStep`, la suite CONFIÉE à l'étape-hôte (#2689) se joue ici, après la sienne, du bon côté de ce
   *  qu'elle a ouvert. */
  const suiviDeLaSuiteConfiee = (hote: CascadeStep | undefined): void => {
    const avant = comptePorteursDeSuite(get());
    const signal = suite();
    cloturer(get, set, signal === MAIN_RENDUE || comptePorteursDeSuite(get()) > avant ? MAIN_RENDUE : undefined, hote?.meta?.apresSuite ?? []);
  };
  try {
    const auCurseur = sequence?.participants[sequence.cursor];
    if (!sequence) {
      set(libere);
      suiviDeLaSuiteConfiee(undefined);
    } else if (auCurseur?.jet && estLHote(auCurseur)) {
      rendreLHoteAuCurseur(set, libere);
      clotureDeCascade(avancerDepuis(get, set, suite));
    } else {
      const { participants, cursor } = sequence;
      const hote = participants.findIndex(estLHote);
      // Sortie pendant l'application d'une étape de la même séquence : le commit repart de SON tableau, il en
      // retire l'hôte sorti (`retires`).
      const fenetre = fenetrePour(sequence, sequence.purpose);
      if (fenetre && hote >= 0) fenetre.retires.push(participants[hote].id);
      set(hote < 0 ? libere : { ...libere, pendingCascade: { ...sequence, participants: participants.filter((_, i) => i !== hote), cursor: hote < cursor ? cursor - 1 : cursor } });
      suiviDeLaSuiteConfiee(participants[hote]);
    }
  } finally {
    if (externe) enSortieDHote.delete(get);
  }
  if (externe) reprendreLaPile(get, set);
}

/**
 * L'ÉTAPE COURANTE SE PASSE SANS JET : comme la sortie d'hôte au curseur (`sortirDeLHote`), elle se marque validée
 * (`rendreLHoteAuCurseur`) dans le même état que `libere`, sa `suite` se joue dans la fenêtre d'insertion de son commit
 * (`avancerDepuis`), puis la séquence continue ou se dénoue (`clotureDeCascade`) et la pile reprend (`reprendreLaPile`).
 */
export function passerLEtapeCourante(get: Get, set: Set, suite?: SuiteDeLHote, libere: PatchDeFlux = {}): void {
  rendreLHoteAuCurseur(set, libere);
  clotureDeCascade(avancerDepuis(get, set, suite));
  reprendreLaPile(get, set);
}

/** L'État quitté, son Test de sortie est sans objet : il se passe sans jet, sa suite se joue. MyEdO/game#7415 */
export function passerLeTestSansObjet(get: Get, set: Set): void {
  if (testDeSortie(get())?.porte === false) passerLEtapeCourante(get, set);
}

/** L'annulation de l'étape courante avant son dé (`CascadeStep.annulable`, l'`onCancel` du flux `cascade`) :
 *  `passerLEtapeCourante`, ses étapes de remplacement derrière elle. */
export function annulerLEtapeCourante(get: Get, set: Set): void {
  const p = garanti(get().pendingCascade, 'cascade', 'séquence de l’étape annulée');
  const { remplacement } = garanti(p.participants[p.cursor]?.annulable, p.cursor, 'étape annulable');
  passerLEtapeCourante(get, set, remplacement?.length ? () => remplacement.forEach((st) => pushStep(set, st, p.purpose)) : undefined);
}

/** Les étapes `ids`, à jouer, tombent sans jet, dans le même état que `libere` : sorties de la séquence ouverte et du tableau d'une
 *  application en cours (`retires`), leur suite confiée à ce qui attend encore (`confierLaSuite`) ; l'étape courante se saute
 *  (`passerLEtapeCourante`). */
export function laisserTomberLesEtapes(get: Get, set: Set, ids: readonly string[], libere: PatchDeFlux = {}): void {
  const p = get().pendingCascade;
  if (!p) return;
  const courante = p.participants[p.cursor];
  const tombees = p.participants.filter((st) => st !== courante && ids.includes(st.id));
  if (tombees.length) {
    fenetrePour(p, p.purpose)?.retires.push(...tombees.map((st) => st.id));
    set({ ...libere, pendingCascade: { ...p, participants: p.participants.filter((st) => !tombees.includes(st)) } });
  }
  confierLaSuite(set, tombees.flatMap((st) => st.meta?.apresSuite ?? []));
  if (courante && ids.includes(courante.id)) passerLEtapeCourante(get, set, undefined, libere);
}

/**
 * LES SÉQUENCES D'UN COMBAT QU'ON QUITTE sans son issue (la retraite d'une rencontre en impasse) — couture du changement
 * de scène (`quitterLaScene`, noyau/entreeEnScene.ts), qui lève `battle` : les séquences de combat (`purpose: 'combat'`),
 * au slot comme en pile, narrent une bataille qu'on ne joue plus et partent avec elle, AVANT que sa clôture
 * (`cloreLeCombatQuitte`) n'ouvre la séquence de sa fin de rencontre, que la transition parque et que la scène
 * d'arrivée reprend. Celles d'un autre purpose (le jour de voyage qu'un combat a parqué) restent, comme les étapes encore
 * dues d'une séquence de combat qui lui survivent (`CascadeStep.survitAuCombat`), chaque séquence réduite à elles : au
 * slot, en pile, ou collectées par l'étape de combat qui le quitte. La fenêtre d'insertion de cette étape se ferme : ce
 * qu'elle pousse ensuite va au slot de la scène d'arrivée (`commitStep`).
 * #5590 #5612 ; MyEdO/game#7318
 */
export function dropBattleSequences(get: Get, set: Set): void {
  const s = get();
  const fenetre = fenetreInsertion?.purpose === 'combat' ? fenetreInsertion : null;
  const dues = (etapes: readonly CascadeStep[]): PendingCascade[] => {
    const restent = etapes.filter((st) => st.survitAuCombat && !st.committed && st.id !== fenetre?.apres);
    return restent.length ? [ouvrirSur(get, restent, 'affichage')] : [];
  };
  const pile = s.suspendedCascades.flatMap((c) => (c.purpose === 'combat' ? dues(c.participants) : [c]));
  const auSlot = s.pendingCascade?.purpose === 'combat' ? s.pendingCascade.participants : [];
  set({ ...(auSlot.length ? { pendingCascade: null } : {}), suspendedCascades: [...pile, ...dues([...auSlot, ...(fenetre?.inseres ?? [])])] });
  if (fenetre) fenetreInsertion = null;
}

/**
 * PURGE les étapes d'ENTRÉE DE ZONE des cascades PARQUÉES — couture du changement de scène
 * (`quitterLaScene`, noyau/entreeEnScene.ts). Une carte narrative d'entrée parquée (par un combat, par une
 * autre séquence) narre la scène qu'on QUITTE : reprise plus tard, elle s'afficherait par-dessus la
 * scène SUIVANTE. Les dés de naissance de ses PNJ (`naissances.ts`) partent avec elle : ceux qui attendaient encore
 * la rendent à naître (`Jeu.scenesNees`). La purge est bornée à CETTE classe d'étapes (`deLEntree`) —
 * toute autre séquence parquée (un jour de voyage suspendu par un abordage, un Test de rencontre)
 * traverse la transition INTACTE, avec son curseur. Une séquence vidée de toutes ses étapes sort de
 * la pile ; une séquence MIXTE garde son curseur POSÉ SUR LA MÊME ÉTAPE — il est décalé du nombre
 * d'étapes purgées qui le précédaient, puis borné au reste (sinon les étapes appendues DERRIÈRE la
 * carte seraient sautées : curseur en fin = état BILAN, la modale de reprise ne les jouerait jamais).
 */
export function dropSceneEntrySteps(get: Get, set: Set): void {
  const stack = get().suspendedCascades;
  const sceneNeeDe = ({ meta }: CascadeStep) => (meta?.deDeNaissance && 'sceneId' in meta.deDeNaissance ? meta.deDeNaissance.sceneId : undefined);
  const deLEntree = (s: CascadeStep) => s.reveal?.kind === 'entreeEnScene' || sceneNeeDe(s) !== undefined;
  if (!stack.some((c) => c.participants.some(deLEntree))) return;
  const aNaitre = stack.flatMap((c) => c.participants.slice(c.cursor).map(sceneNeeDe));
  const next = stack
    .map((c) => {
      if (!c.participants.some(deLEntree)) return c;
      const participants = c.participants.filter((s) => !deLEntree(s));
      const dropped = c.participants.filter((s, i) => i < c.cursor && deLEntree(s)).length;
      return { ...c, participants, cursor: Math.min(Math.max(c.cursor - dropped, 0), participants.length) };
    })
    .filter((c) => c.participants.length > 0);
  set((s) => ({ suspendedCascades: next, scenesNees: s.scenesNees.filter((id) => !aNaitre.includes(id)) }));
}

/**
 * LE PORTEUR d'une étape — l'id qui route sa possession, sa surface et son affordance d'influence.
 * Une étape sans acteur nommé est portée par la compagnie que son `meta` nomme (`voyageursDuMeta`), tenue comme elle
 * (`sieges.tenuParUnHumain`, MyEdO/game#7138), sinon par le MONDE (`WORLD_STEP_OWNER`, `worldOwner` posé au mint) :
 * c'est la MÊME convention que `netOwnership.seatInfluences`/`canFixDie`, jamais un cas à part.
 */
function porteurDe(st: CascadeStep): string {
  const voyageurs = voyageursDuMeta(st.meta);
  return st.decideur ?? st.actorId ?? (voyageurs === 'groupe' ? WORLD_STEP_OWNER : voyageurs.compagnie);
}

/**
 * LES PORTEURS d'une étape — le porteur de l'étape, ou CEUX DE SES RANGÉES quand elle en a (une bande
 * met N porteurs en jeu, et chaque siège tient la sienne). EXPORTÉ (#1479) pour la porte des jets
 * (`rollSeam.surfaceDesEtapes`) : la surface d'une séquence se dérive des MÊMES ids que sa possession.
 */
export function porteursDeLEtape(st: CascadeStep): string[] {
  return st.participants ? st.participants.map((p) => p.id) : [porteurDe(st)];
}

/**
 * L'étape est-elle un TIRAGE (table ou jet) qu'AUCUN siège ne joue ? Le seul cas où le socle tire à la
 * place d'une fenêtre (cf. `poserLeCurseur` ci-dessous) — et il se juge au MÊME appel pour TOUT
 * porteur : `rollSeam.surfaceOf(porteurDe(st))`. Un héros conduit par l'IA, un ennemi sans siège MJ,
 * un acteur inconnu ne tiennent aucune fenêtre ; le monde, lui, est toujours tenu par un siège humain
 * (`sieges.worldSeat`) — seule la cadence déférée à un automate l'en dessaisit.
 *
 * TABLE **ET** JET (#1479) : une étape MONO qu'aucun humain ne tient bloquait la séquence net — aucune
 * fenêtre ne la lançait, `stepReady` la refusait, `jetValider('cascade')` restait fermé pour toujours. Les BANDES
 * n'en sont pas (leurs rangées naissent déjà témoins-roulées, `rollSeam.surfaceRow`), les CHOIX non plus
 * (une décision ne se tire pas : `choixSansSiege`).
 */
function tirageSansSiege(get: Get, st: CascadeStep | undefined): boolean {
  if (!st) return false;
  const interaction = stepInteraction(st);
  if (interaction !== 'table' && interaction !== 'de' && interaction !== 'jet') return false;
  if (interaction === 'jet' && (st.result || st.target == null)) return false;
  return deNuDOffice(get(), st) || !surfaceDeLEtapeA(get, st, porteurDe(st));
}
/** La rangée tirée par l'étape `st` se lit-elle à sa fenêtre (`TableStepDef.seLit`) ? */
const seLit = (s: Partial<CatalogueDeLaPartie>, st: CascadeStep): boolean => !!(st.table && tableStepDef(st.table.tableId, catalogueDu(s))?.seLit);
/** L'étape `st`, tirée d'office, reste-t-elle à sa fenêtre pour qui tient son porteur : sa rangée s'y lit (`seLit`), ou elle attend encore un choix ? */
const resteALaFenetre = (get: Get, st: CascadeStep): boolean => surfaceDeLEtapeA(get, st, porteurDe(st))
  && (!stepReady(st, get()) || seLit(get(), st));
/** La fenêtre ouverte n'a-t-elle rien à faire lire ni trancher : l'étape qu'elle porte s'est tirée d'office (`deNuDOffice`) à l'ouverture
 *  de la séquence, et le journal la dit ? PUR. MyEdO/game#7875 */
export function tirageSansLecture(s: Jeu & Partial<CatalogueDeLaPartie>): boolean {
  const st = s.pendingCascade?.participants[s.pendingCascade.cursor];
  return !!st && deNuDOffice(s, st) && stepReady(st, s) && !seLit(s, st);
}

/** Le CHOIX que l'étape `st` prend d'office : son défaut authoré, quand personne ne tient son porteur, hors cadence
 *  (`rollSeam.openChoice`) ; `undefined` : il se tranche dans sa fenêtre. MyEdO/game#7452 */
function choixSansSiege(get: Get, st: CascadeStep | undefined): string | undefined {
  if (!st || st.chosen != null || stepInteraction(st) !== 'choix' || tenuParUnHumain(get(), porteurDe(st))) return undefined;
  return st.defaultChoice;
}

/**
 * HÔTE ORPHELIN AU CURSEUR (#1852) — le curseur n'arrive JAMAIS sur une étape-jet qui n'a pas de quoi
 * rendre un corps : sa fenêtre serait vide, donc invalidable, et la cadence Rapide/Auto la
 * re-conduirait sans fin (`combatAuto.JET_AUTO`).
 *
 * DEV : la violation THROW (le producteur fautif se voit au premier passage) ; en PROD elle se
 * journalise et l'étape est FRANCHIE — une partie en cours ne se fige pas sur une fenêtre morte.
 * Prédicats PURS : `slotsDeJet.hoteOrphelin` (tous les `HostJet`), `etapeDAttaque.attaqueOrpheline`.
 *
 * Joué à l'ARRIVÉE du curseur seulement (ouverture, avancée, reprise, et l'append qui tire le curseur
 * hors du bilan) : le curseur POSÉ sur l'étape dont la fenêtre vient de rendre sa donnée n'est pas un
 * orphelin — il la quittera au geste suivant (`advanceCascade`), et un append fait pendant son
 * application (Critique, Maladresse) ne le déplace pas.
 */
function franchirLesHotesOrphelins(get: Get, p: PendingCascade): PendingCascade {
  let cursor = p.cursor;
  const s = get();
  while (cursor < p.participants.length && (hoteOrphelin(s, p.participants[cursor]) || attaqueOrpheline(s, p.participants[cursor]))) {
    const st = p.participants[cursor];
    const cause = `[cascade] hôte orphelin « ${st.id} » (${st.kind}) : sa donnée manque `
      + '(slot, combattants, enchaînement) — la fenêtre n\'aurait aucun corps à rendre.';
    // DEUX messages, chacun vrai : en PROD l'étape est FRANCHIE (la partie ne se fige pas sur une
    // fenêtre morte) ; en DEV rien n'est franchi — on JETTE, au premier passage du producteur fautif.
    console.error(`${cause} Étape FRANCHIE.`); // le seam tourne DANS un `set` (`pushStep`) : la ligne va au journal technique, jamais au `battle.log` (ré-entrance)
    if (import.meta.env?.DEV) throw new Error(cause);
    cursor++;
  }
  return cursor === p.cursor ? p : { ...p, cursor };
}

/** L'étape d'affichage où le curseur ARRIVE dit ce qu'elle va appliquer (`AnnonceDEtape`, table `annonces`),
 *  quand son monteur n'a rien pu en poser d'avance : son contenu dépend des dés tombés avant elle. */
function annoncerALArrivee(get: Get, p: PendingCascade): PendingCascade {
  const st = p.participants[p.cursor];
  const annonce = st && !st.outcome?.length && stepInteraction(st) === 'affichage' ? tablesPosees().annonces[st.kind] : undefined;
  if (!annonce) return p;
  const etat = get();
  const outcome = recapDe(annonce(etat, st, etat.catalogue));
  if (!outcome.length) return p;
  return { ...p, participants: p.participants.map((x, k) => (k === p.cursor ? { ...x, outcome } : x)) };
}

/**
 * LE CURSEUR SE POSE SUR UNE ÉTAPE — seam UNIQUE du pilote INTERACTIF (#1426), joué PARTOUT où le
 * curseur atteint une étape : ouverture (`startCascade`), APPEND (`pushStep`), avancée
 * (`advanceCascade`) et REPRISE d'une séquence parquée (`resumeSuspendedCascade`).
 *
 * UNE règle, quel que soit le PORTEUR de l'étape — un héros, un ennemi, le MONDE (`worldOwner`) : une
 * table se JOUE dans la fenêtre. Sa rangée s'affiche, « Lancer » est servi au siège qui la possède
 * (`modalArbiter`, entrée `cascade`), et l'option « Dés fixés » n'y ajoute que la POSE
 * du dé (`forcedDieRow.stepForcedDie`, gate `canFixDie`). Un siège possesseur DISTANT tient la
 * fenêtre : l'hôte attend, il ne tire pas à sa place.
 *
 * EXCEPTION UNIQUE, et elle n'est pas une exception au porteur : AUCUN siège humain ne tient l'étape
 * (`tirageSansSiege`, donc `rollSeam.surfaceOf`) — cadence déférée à un automate, héros conduit par l'IA,
 * ennemi sans siège MJ, porteur introuvable. Le socle tire l'étape ICI — TABLE comme JET (#1479) —, prend le défaut
 * d'un CHOIX (`choixSansSiege`), et `advanceCascade` la FRANCHIT dans le même geste.
 *
 * Résolveur et composition sont ceux de la modale (`liveTableDecl` + `rollTableStep` +
 * `tableStepResolved`, calque `runCascadeImmediate` ; `roulerDeEtape` pour un jet) : le dé est consommé
 * au RANG de l'étape, jamais au build, et l'étape porte son résultat — le bilan le montre.
 */
function poserLeCurseur(get: Get, p: PendingCascade, arrivee = true): PendingCascade {
  const pose = arrivee ? annoncerALArrivee(get, franchirLesHotesOrphelins(get, p)) : p;
  const st = pose.participants[pose.cursor];
  const remplacee = (etape: CascadeStep): PendingCascade => ({ ...pose, participants: pose.participants.map((x, k) => (k === pose.cursor ? etape : x)) });
  const chosen = choixSansSiege(get, st);
  if (chosen !== undefined) return remplacee({ ...st, chosen });
  if (!tirageSansSiege(get, st)) return pose;
  let resolue: CascadeStep;
  const interaction = stepInteraction(st);
  if (interaction === 'table') {
    const decl = liveTableDecl(get(), st);
    resolue = tableStepResolved(st, decl, rollTableStep(decl, battleRng(), { get }), get);
  } else if (interaction === 'de') {
    const de = st.de!;
    resolue = deStepResolved(st, de, roulerLeDeNu(de, battleRng()));
  } else if (st.target != null) {
    resolue = { ...st, result: roulerDeEtape(st, battleRng()) };
  } else return pose;
  return remplacee(resolue);
}

/**
 * PORTE PUBLIQUE du curseur (#1426), rendue en VALEUR — pose le curseur d'une cascade OUVERTE sur
 * l'étape `i` : un `{ …casc, cursor: i }` écrit à la main court-circuite le pilote, et une table qu'aucun
 * siège ne joue reste alors non tirée. En valeur, le site publie `pendingCascade` DANS LE MÊME `set`
 * qu'un autre champ : le réglage `participants` d'une incantation change son Soutien ET son étape, et deux
 * `set` successifs publient entre eux un état où les deux divergent (un abonné rend cet inter-état).
 */
export function curseurPose(get: Get, casc: PendingCascade, i: number): PendingCascade {
  return poserLeCurseur(get, { ...casc, cursor: i });
}

/** Le porteur du jet de groupe de l'étape `etape` : l'incantation qu'elle héberge, le meneur du Test étendu qu'elle joue et ses
 *  aidants, sinon elle. */
export const porteurDuJetDeGroupe = (s: Pick<Jeu, 'pendingCast'>, etape: CascadeStep): Parameters<typeof participantsDuJet>[0] => {
  if (etape.jet === 'incantation' && s.pendingCast) return { actorId: s.pendingCast.casterId, support: s.pendingCast.soutien };
  const [meneur, ...aidants] = (etape.meta?.testEtendu && etape.participants) || [];
  return meneur ? { actorId: meneur.id, support: meneur.support, ...(aidants.length ? { aidants } : {}) } : etape;
};

/** Un dé de la bande `etape` est-il tombé à l'une des rangées que ses porteurs jouent ? */
export const bandeEntamee = (etape: Pick<CascadeStep, 'participants'>): boolean => !!etape.participants?.some((r) => r.interactive !== false && !!r.result);

/** L'étape `stepId` de la cascade ouverte, l'étape courante sans `stepId`, et son rang. */
function etapeDuReglage(get: Get, stepId: string | undefined): { pc: PendingCascade; i: number; etape: CascadeStep } | null {
  const pc = get().pendingCascade;
  const i = pc ? (stepId === undefined ? pc.cursor : pc.participants.findIndex((st) => st.id === stepId)) : -1;
  const etape = pc?.participants[i];
  return pc && etape ? { pc, i, etape } : null;
}

/** Les `participants` jettent le Test de groupe de l'étape `stepId` de la cascade ouverte, l'étape courante sans `stepId`
 *  (#6561), parmi les candidats de sa voie retenue (`candidatsDeLEtape`). Refus nommé d'une équipe qui ne compose pas le
 *  jet. LDB 12 l.187-200 */
export function poserLesParticipants(get: Get, set: Set, participants: readonly string[], stepId?: string): void {
  const lue = etapeDuReglage(get, stepId);
  if (!lue || !candidatsDeLEtape(lue.etape)) {
    refuserGeste(get, set, { motif: 'reglageAbsent' });
    return;
  }
  poserLeJetDuGroupe(get, set, lue, participants);
}

/** Le Test de groupe de l'étape `stepId` de la cascade ouverte, l'étape courante sans `stepId`, se jette sur la voie
 *  `voie` : l'équipe que la porte y a proposée (`CascadeStep.voies`) le jette. LDB 12 l.195 ; EDOC 08 l.27 */
export function poserLaVoie(get: Get, set: Set, voie: IdDeVoie, stepId?: string): void {
  const lue = etapeDuReglage(get, stepId);
  const equipe = lue?.etape.voies?.[voie]?.equipe;
  if (!lue || !equipe) {
    refuserGeste(get, set, { motif: 'reglageAbsent' });
    return;
  }
  poserLeJetDuGroupe(get, set, { ...lue, etape: { ...lue.etape, voie } }, equipe);
}

/** Les `participants` jettent le Test de groupe de l'étape `etape`, au rang `i` de la cascade `pc` : le jet qu'ils
 *  composent (`composerLeJet`) parmi ses candidats remplace l'étape, son outil compris, les rangées du Test étendu qu'elle joue
 *  (`avecLesRangeesDe`) ou le Soutien de l'incantation (`pendingCast`), son sujet, son libellé et le jet figé qui lui fait face (`OpposedFreeze.selonLeJeteur`) compris, et le curseur se re-pose sur le nouveau porteur par la porte
 *  du pilote (`curseurPose`) — dans le même `set`, sans quoi un abonné rendrait un état où la fenêtre suit un porteur et
 *  l'étape l'autre. Refus nommé d'une équipe qui ne compose pas le jet. LDB 12 l.187-200 */
function poserLeJetDuGroupe(get: Get, set: Set, { pc, i, etape }: { pc: PendingCascade; i: number; etape: CascadeStep }, participants: readonly string[]): void {
  const jet = composerLeJet(garanti(candidatsDeLEtape(etape), etape.id, 'candidats du Test de groupe'), participants, (id) => porteurParId(get(), id));
  if ('refus' in jet) {
    refuserGeste(get, set, jet.refus);
    return;
  }
  const { id } = jet;
  const { pendingCast } = get();
  const teste = jet.teste ? { teste: jet.teste, rollLabel: libelleDuTeste(jet.teste, get().catalogue) } : {};
  const opposed = etape.meta?.opposed;
  const aT = opposed?.selonLeJeteur?.[id];
  const face = opposed && aT ? { meta: { ...etape.meta, opposed: { ...opposed, aT } } } : {};
  const recible = etape.meta?.testEtendu ? avecLesRangeesDe(get, etape, jet) : etape.jet === undefined ? avecLaLigneDe({ ...etape, actorId: id, ...teste, ...face } as typeof etape, jet) : { ...etape, actorId: id };
  set({
    pendingCascade: curseurPose(get, { ...pc, participants: pc.participants.map((st, k) => (k === i ? recible : st)) }, pc.cursor),
    ...(etape.jet === 'incantation' && pendingCast ? { pendingCast: { ...pendingCast, soutien: jet.support } } : {}),
  });
}

/** Les réglages du Test de groupe de l'étape courante (réglages `participants` et `voie` du flux qui joue l'étape,
 *  `FENETRE_DU_JET`), chacun là où il s'offre (`fermetureDuReglage`) : la sélection de ceux qui le jettent, et pour chaque
 *  membre qui peut y participer, l'équipe que son clic pose — sans lui s'il en est, avec lui sinon, lui seul quand il ne
 *  peut que jeter seul —, refusée avec sa raison ; la voie retenue parmi celles du Test. `null` là où aucun ne s'offre.
 *  PUR. LDB 12 l.187-200 ; LDB 12 l.195 ; #6561 */
export function fenetreDesParticipants(s: Jeu & Partial<CatalogueDeLaPartie>): { participants?: SelectionNommee; voie?: ChoixNomme<IdDeVoie> } | null {
  const pc = s.pendingCascade;
  const etape = pc?.participants[pc.cursor];
  const flux = etape?.jet ? FENETRE_DU_JET[etape.jet].flux : 'cascade';
  const candidats = candidatsDeLEtape(etape);
  if (!etape || !candidats || !estFluxRegle(flux)) return null;
  const offert = (reglage: 'participants' | 'voie'): boolean =>
    !!declarationDuReglageNomme(flux, reglage) && !fermetureDuReglage(() => s, flux, reglage, etape.jet ? undefined : etape.id);
  const voie = etape.voies && etape.voie !== undefined && offert('voie') ? {
    voie: {
      geste: gesteDuReglage(flux, 'voie'), libelle: libelleDuReglage(flux, 'voie', catalogueDu(s)), choisie: etape.voie,
      options: Object.keys(etape.voies).map((cle) => ({ valeur: cle, libelle: libelleDuTeste(testeDeLaCle(cle), catalogueDu(s)) })),
    },
  } : null;
  if (!offert('participants')) return voie;
  const refus = (ids: readonly string[]): RaisonDuRefus | null => {
    const jet = composerLeJet(candidats, ids, (id) => porteurParId(s, id));
    return 'refus' in jet ? jet.refus : null;
  };
  const choisies = participantsDuJet(porteurDuJetDeGroupe(s, etape));
  const membres = [...new Set(candidats.flatMap((c) => [c.id, ...c.eligibles.map((a) => a.id)]))];
  const optionDe = (x: string): { valeur: string[]; refus: RaisonDuRefus | null } => {
    if (choisies.includes(x)) {
      const sans = choisies.filter((id) => id !== x);
      return { valeur: sans, refus: refus(sans) };
    }
    const avec = [...choisies, x];
    const refusAvec = refus(avec);
    return refusAvec === null || refus([x]) !== null ? { valeur: avec, refus: refusAvec } : { valeur: [x], refus: null };
  };
  return {
    ...voie,
    participants: {
      geste: gesteDuReglage(flux, 'participants'), libelle: libelleDuReglage(flux, 'participants', catalogueDu(s)), choisies,
      options: membres.map((x) => ({ ...optionDe(x), libelle: nomDeLAidant(s, x) ?? nomOuAbsence(porteurParId(s, x), 'heros', x) })),
    },
  };
}

/**
 * Pilote INTERACTIF : valide l'étape courante (conséquence + insertions), avance le curseur. À la
 * fin, ferme le pending et RENVOIE la cascade finalisée (pour la suite propre au `purpose` — reprise
 * de voyage, bilan… — gérée par le store). Renvoie `null` tant qu'on avance encore. L'étape courante
 * influençable doit être lancée (sinon no-op : la modale force d'abord le jet).
 */
export function advanceCascade(get: Get, set: Set): PendingCascade | null {
  return avancerDepuis(get, set, undefined);
}

/** La séquence au slot dont le curseur ouvre sur un tirage qu'aucun siège ne tient, posé d'office (`poserLeCurseur`), le
 *  franchit comme celle qui y arrive (`avanceUnPas`) ; allée au bout, son dénouement passe par la clôture de cascade. */
export function franchirLeTirageDOuverture(get: Get, set: Set): void {
  const p = get().pendingCascade;
  const cur = p?.participants[p.cursor];
  if (!cur || !(cur.result || cur.de?.result) || surfaceDeLEtapeA(get, cur, porteurDe(cur))) return;
  franchirLEtape(get, set);
}

/** Valide l'étape de couture (`CascadeStep.couture`) où se tient le curseur, puis celle qui la suit, tant qu'il s'y tient.
 *  MyEdO/game#7557 */
function franchirLesCoutures(get: Get, set: Set): void {
  const surUneCouture = () => {
    const p = get().pendingCascade;
    return !!p?.participants[p.cursor]?.couture;
  };
  while (surUneCouture()) franchirLEtape(get, set);
}

/** Valide l'étape au curseur ; allée au bout, le dénouement de la séquence passe par la clôture de cascade. */
function franchirLEtape(get: Get, set: Set): void {
  const done = advanceCascade(get, set);
  if (done) clotureDeCascade(done);
}

/** `advanceCascade`, la première étape validée portant la suite d'un hôte qui se clôt (`sortirDeLHote`). */
function avancerDepuis(get: Get, set: Set, suiteDeLHote: SuiteDeLHote | undefined): PendingCascade | null {
  // BOUCLE, jamais récursion : une séquence enchaîne autant d'étapes résolues d'office que sa donnée
  // en déclare (cadence déférée, périls d'auteur, journée de voyage) — une récursion y épuise la pile
  // (`RangeError`) et laisse la cascade OUVERTE sur son curseur, sans dénouement.
  for (let suite = suiteDeLHote; ; suite = undefined) {
    const rendu = avanceUnPas(get, set, suite);
    if (rendu !== ENCORE) return rendu;
  }
}

/** Sentinelle « le socle a franchi l'étape lui-même, il reste du chemin » — distincte de `null` (on
 *  rend la main à la fenêtre) et d'une cascade finalisée. */
const ENCORE = Symbol('cascade.encore');

function avanceUnPas(get: Get, set: Set, suiteDeLHote: SuiteDeLHote | undefined): PendingCascade | null | typeof ENCORE {
  const p = get().pendingCascade;
  if (!p) return null;
  const cur = p.participants[p.cursor];
  if (cur && !stepReady(cur, get())) return null; // jet non lancé / choix non tranché → la modale force d'abord
  let steps = p.participants;
  let suspended = false;
  let parked = false;
  const duPilote = sequenceDuPiloteAContexteHorsCombat(get()); // lu À L'ENTRÉE : l'applier peut ouvrir un combat
  let fondu: PendingCascade = p; // la séquence ET les bornes des fragments collectés par l'applier
  // Le COMPTEUR d'identité (#1508) voyage avec le tableau : `commitStep` le rend augmenté de ce que
  // l'applier a poussé, et TOUTE écriture du slot le repose — sinon la prochaine poussée re-servirait
  // un id déjà porté.
  let seq = p.seq;
  // La conséquence d'une étape vit sur l'ÉTAPE (`outcome`, affichée dans la pile) et au journal, écrite une
  // fois : par le goulot (`commitStep` → `journaliser`), ou par l'applier qui le déclare (`dejaDites`).
  // PARITÉ DE TRACE (#1479) : un dé POSÉ D'OFFICE par le curseur (`poserLeCurseur`, aucun siège ne
  // tient l'étape) n'a été montré par AUCUNE fenêtre — il reçoit donc sa ligne de journal, comme celui
  // du pilote immédiat (`runCascadeImmediate`). Le fait se RE-DÉRIVE du prédicat qui a fait poser le dé
  // (`surfaceOf(porteurDe)`), jamais d'un champ d'étape : rien n'entre dans la sauvegarde.
  // Un DÉ NU (#1508) posé d'office se lit à la MÊME condition, mais pas à la même interaction : une
  // fois tiré il n'est plus `'de'` (son `result` est là), donc c'est le PORTEUR DE DÉ qui le dit.
  const dOffice = !!cur && (stepInteraction(cur) === 'jet' || !!cur.de?.result) && (deNuDOffice(get(), cur) || !surfaceDeLEtapeA(get, cur, porteurDe(cur)));
  if (cur) {
    // Une séquence que le pilote immédiat a parquée garde la surface de rangées DÉCLARÉE à son lancement.
    const r = commitStep(get, set, steps, p.cursor, { seq, purpose: p.purpose, liveMerge: true, unwitnessed: dOffice, rowSurface: p.piloteImmediat?.rowSurface, suiteDeLHote }); // liveMerge : préserve les appends d'une conséquence foldée
    steps = r.steps; suspended = r.suspended; parked = r.parked; seq = r.seq;
    if (r.bornes) fondu = { ...p, ...fusionnerLesBornes(p, r.bornes) };
  }
  const next = p.cursor + 1;
  // SUSPENDUE en plein vol (`lancerLeCombat`/`quitterLaScene` déclenché par l'applier de l'étape courante) :
  // le slot ne nous appartient plus — jamais de ressuscite ici.
  //  - séquence d'un pilote à contexte hors combat (`sequenceDuPiloteAContexteHorsCombat`) que l'applier a PARQUÉE :
  //    la règle de son pilote (`piloteImmediat`), dernière étape comprise — l'entrée de pile est mise à jour,
  //    puis la reprise partagée ; son dénouement se joue à sa reprise, par son pilote (`resumeSuspendedCascade`) ;
  //  - sinon, étapes RESTANTES (curseur avant la fin) : met à jour l'entrée de pile (étapes/curseur À JOUR),
  //    la séquence reprendra où elle en est (couture de reprise) ;
  //  - sinon, suspendue à la DERNIÈRE étape : plus rien à préserver — la séquence est FINIE. On la RETIRE de
  //    la pile et on rend la cascade FINALISÉE, pour que l'appelant joue son dénouement (`purpose`).
  //    Sans ça, la couture de reprise la ressusciterait EN BILAN par-dessus le contexte qui a pris le
  //    slot, et le dénouement ne serait jamais joué.
  if (suspended) {
    const selonSonPilote = duPilote && parked;
    if (next >= steps.length && !selonSonPilote) { reconcileSuspended(get, set, p, null); return { ...fondu, participants: steps, seq }; }
    reconcileSuspended(get, set, p, { ...fondu, participants: steps, seq, cursor: Math.min(next, steps.length) });
    if (selonSonPilote) reprendreLaPile(get, set);
    return null;
  }
  // Séquence parquée par le pilote IMMÉDIAT sur une décision : la décision validée, la suite revient à
  // CE pilote, avec le contexte de son lancement — l'appelant l'avait lancée sans fenêtre. Parquée
  // derrière ce qu'un applier a ouvert (séquence ou combat), elle revient par `resumeSuspendedCascade`.
  const reprise = next < steps.length ? p.piloteImmediat : undefined;
  if (next >= steps.length || reprise) {
    set({ pendingCascade: null });
    if (!reprise) return { ...fondu, participants: steps, seq };
    return piloterDepuisLeCurseur(get, set, { ...fondu, participants: steps, seq, cursor: next }, reprise);
  }
  const suite = poserLeCurseur(get, { ...fondu, participants: steps, seq, cursor: next });
  set({ pendingCascade: suite });
  // Tirage résolu D'OFFICE par le seam — aucun siège humain ne le tient (`tirageSansSiege` : cadence
  // déférée, héros conduit par l'IA, ennemi sans siège MJ, porteur introuvable), donc aucune fenêtre ne
  // le joue : la séquence le FRANCHIT au même geste, comme le « Suivant » du joueur l'aurait fait. Une
  // étape d'affichage que le seam annonce (`annoncerALArrivee`) change sans être résolue : elle attend ; ce qui reste à la
  // fenêtre (`resteALaFenetre`), aussi.
  if (suite.participants[next] !== steps[next] && stepInteraction(steps[next]) !== 'affichage' && !resteALaFenetre(get, suite.participants[next])) return ENCORE;
  return null;
}

/**
 * LA REPRISE du pilote immédiat, depuis le `cursor` d'une séquence qu'il a parquée — UNE pour ses quatre
 * parcages : la décision validée (`avanceUnPas`), puis, clos, ce que l'applier d'une étape a ouvert
 * (séquence) et le combat (`resumeSuspendedCascade`), et le geste hors cascade refermé (`reprendreLePilote`). Jamais de
 * fenêtre : l'appelant l'avait lancée sans. Le pilote repart des bornes de la séquence ; ce qu'il
 * collecte, la séquence finalisée le porte au dénouement (`dispatchCascadeDone`) — c'est le porteur
 * qu'un pilote LANCÉ n'a pas, en combat comme hors combat. `null` : reparquée, ou interrompue (`piloteInterrompu`).
 */
function piloterDepuisLeCurseur(get: Get, set: Set, p: PendingCascade, reprise: ReprisePilote): PendingCascade | null {
  const ctx = reprise.sansContexte ? undefined : { title: p.title, purpose: p.purpose, rowSurface: reprise.rowSurface, arret: reprise.arret };
  const r = piloteImmediat(get, set, p.participants, ctx, p.cursor, p.seq, fusionnerLesBornes({}, p));
  if (!r) return null;
  if (!r.clos) { assertBornesPortees(r.collectees); return null; }
  return { ...p, ...fusionnerLesBornes(p, r.collectees), participants: r.steps, seq: r.seq, cursor: r.steps.length };
}

/** « Tout résoudre » roule-t-il au siège qui décide (`decidingSeat`) ? La rangée qu'aucun humain ne tient
 *  (`tenuParUnHumain`), à tout siège ; une rangée tenue, au seul siège qui l'influence (`influencesLocally`). #1273 #5287 */
export function resoutLaRangeeIci(s: Jeu, id: string): boolean {
  return !tenuParUnHumain(s, id) || influencesLocally(s, id);
}

/** « Tout lancer » : RÉSOUT d'office les étapes restantes (RNG, sans influence ; d'une bande, les rangées du siège qui
 *  décide, `resoutLaRangeeIci`, la bande dont une rangée attend arrêtant la résolution) — on ne peut pas
 *  « dé-dormir », les conséquences subies s'appliquent quand même — puis place le curseur EN FIN
 *  (`cursor === participants.length`) = état BILAN. La modale RESTE ouverte pour montrer TOUTES les
 *  conséquences ; c'est `finalizeCascade` (« Terminer ») qui ferme et enchaîne la suite — on rend alors
 *  `null`. Une étape qui SUSPEND la séquence en plein vol (`lancerLeCombat`/`quitterLaScene` depuis son
 *  applier) arrête la boucle, en deux cas (même distinction qu'`advanceCascade`) :
 *  - séquence d'un pilote à contexte hors combat (`sequenceDuPiloteAContexteHorsCombat`) que l'applier a PARQUÉE :
 *    la règle de son pilote, dernière étape comprise — l'entrée de pile est mise à jour, la reprise partagée
 *    est jouée, et son dénouement vient à sa reprise, par son pilote ; on rend `null` ;
 *  - sinon, à la DERNIÈRE étape, aucun BILAN n'est montrable (le slot appartient au nouveau contexte) et il
 *    ne reste AUCUNE étape à préserver : on retire l'entrée de la pile et on rend la cascade FINALISÉE pour
 *    que l'appelant joue son dénouement ; avant elle, l'entrée de pile est mise à jour et on rend `null`. */
export function resolveRemainingCascade(get: Get, set: Set): PendingCascade | null {
  const p = get().pendingCascade;
  if (!p) return null;
  const duPilote = sequenceDuPiloteAContexteHorsCombat(get()); // lu À L'ENTRÉE : un applier peut ouvrir un combat
  let steps = p.participants;
  let seq = p.seq;
  let fondu: PendingCascade = p; // les bornes des fragments collectés par les appliers
  for (let i = p.cursor; i < steps.length; i++) {
    const st = steps[i];
    // Le jet du coup se règle avant d'être lancé (sa réaction, son arme) : il attend son tour de main.
    if (i > p.cursor && (st.meta?.defense || st.meta?.coup)) {
      set({ pendingCascade: curseurPose(get, { ...fondu, participants: steps, seq }, i) });
      return null;
    }
    const interaction = stepInteraction(st);
    if (interaction === 'jet' || interaction === 'table' || interaction === 'de') {
      const porteur = porteurDe(st);
      if (surfaceDeLEtapeA(get, st, porteur) && !resoutLaRangeeIci(get(), porteur)) {
        set({ pendingCascade: curseurPose(get, { ...fondu, participants: steps, seq }, i) });
        return null;
      }
    }
    if (st.target != null && !st.result) {
      const result = roulerDeEtape(st, battleRng());
      steps = steps.map((x, k) => (k === i ? { ...x, result } : x));
    }
    // SÉQUENTIELS, jamais exclusifs : une étape porte une table ET un choix (la sévérité d'un Critique
    // se tire DANS la fenêtre de Déviation) — `stepInteraction` est une chaîne de PRIORITÉ, donc la
    // même étape se présente en `'table'` puis, une fois le dé tombé, en `'choix'`. Un `else if` la
    // laisserait avec son choix non tranché.
    if (stepInteraction(steps[i]) === 'table') {
      // TIRAGE SUR TABLE sans influence (« Tout lancer ») : mêmes résolveur ET composition de
      // déclaration que la modale (`liveTableDecl` — modificateur vivant au moment du jet).
      const table = liveTableDecl(get(), steps[i]);
      const rolled = rollTableStep(table, battleRng(), { get });
      steps = steps.map((x, k) => (k === i ? tableStepResolved(x, table, rolled, get) : x));
    }
    // DÉ NU sans influence (#1508) : même résolveur ET même composition de déclaration que la modale.
    if (stepInteraction(steps[i]) === 'de') {
      const de = steps[i].de!;
      steps = steps.map((x, k) => (k === i ? deStepResolved(x, de, roulerLeDeNu(de, battleRng())) : x));
    }
    if (stepInteraction(steps[i]) === 'batch') {
      steps = steps.map((x, k) => (k === i ? { ...x, participants: rollBatchParticipants(steps[i], false, (id) => resoutLaRangeeIci(get(), id)) } : x));
    }
    if (!stepReady(steps[i], get())) {
      // « Tout résoudre » ne TRANCHE pas un CHOIX du joueur (dévier/subir, piéger…) et ne joue pas une
      // FENÊTRE hôte (la défense d'un maillon, #1765) : on s'arrête dessus.
      set({ pendingCascade: { ...fondu, participants: steps, seq, cursor: i } });
      return null;
    }
    // Le slot EN PHASE avec ce pilote, curseur sur l'étape validée : une suite ou une étape que l'applier confie à la
    // séquence se lit au même curseur que sous la fenêtre (`avanceUnPas`).
    const enCours: PendingCascade = { ...fondu, participants: steps, seq, cursor: i };
    set({ pendingCascade: enCours });
    const r = commitStep(get, set, steps, i, { seq, purpose: p.purpose, liveMerge: true, rowSurface: p.piloteImmediat?.rowSurface });
    steps = r.steps;
    seq = r.seq;
    if (r.bornes) fondu = { ...fondu, ...fusionnerLesBornes(fondu, r.bornes) };
    // SUSPENDUE en plein vol (l'applier a déclenché `lancerLeCombat`/`quitterLaScene`) : le slot ne nous
    // appartient plus — jamais de ressuscite/écrase du slot actif.
    if (r.suspended) {
      const selonSonPilote = duPilote && r.parked;
      if (i + 1 >= steps.length && !selonSonPilote) { reconcileSuspended(get, set, enCours, null); return { ...fondu, participants: steps, seq }; }
      reconcileSuspended(get, set, enCours, { ...fondu, participants: steps, seq, cursor: Math.min(i + 1, steps.length) });
      if (selonSonPilote) reprendreLaPile(get, set);
      return null;
    }
  }
  set({ pendingCascade: { ...fondu, participants: steps, seq, cursor: steps.length } });
  return null;
}

/** « Tout résoudre », la rangée omise de `jetLancer('cascade')` (`RollFlowSpec.multi.sansRangee`) : les étapes restantes
 *  (`resolveRemainingCascade`), puis le dénouement de la séquence qu'elles finalisent (`clotureDeCascade`). */
export function toutResoudre(get: Get, set: Set): void {
  const s = get();
  const p = s.pendingCascade;
  const etape = p?.participants[p.cursor];
  const fermeture = etape && fermetureHoteDeToutResoudre(s, etape);
  if (fermeture) {
    refuserGeste(get, set, { motif: 'jetFerme', fermeture });
    return;
  }
  const done = resolveRemainingCascade(get, set);
  if (done) clotureDeCascade(done);
}

/** « Terminer » du BILAN (curseur en fin) : ferme la cascade et RENVOIE la cascade finalisée (suite
 *  propre au `purpose` — reprise de voyage… — gérée par le store). */
export function finalizeCascade(get: Get, set: Set): PendingCascade | null {
  const p = get().pendingCascade;
  if (!p) return null;
  set({ pendingCascade: null });
  return p;
}

/**
 * Pilote IMMÉDIAT (sans modale) : lance chaque étape (RNG) et applique sa conséquence dans l'ordre,
 * insertions comprises. Pour les repos de plusieurs jours, la reprise automatique et la triche de
 * recette. Renvoie les étapes RÉSOLUES (pour un éventuel bilan en lecture seule), ou `undefined` quand
 * le pilote est INTERROMPU — combat ouvert en plein vol, séquence ouverte ou étendue par un applier,
 * geste hors cascade (document, désignation) ouvert par une étape, choix sans défaut authoré, slot de cascade que CE pilote a écrit (un slot déjà vivant à l'entrée n'en est
 * pas un), groupe anéanti : sa sortie est `piloteInterrompu`, qui constate la
 * non-viabilité du groupe AVANT tout dénouement. `undefined` : l'appelant n'enchaîne rien ; le dénouement
 * de la séquence parquée passe par la clôture de cascade (`dispatchCascadeDone`). Allé au bout, il rend au registre
 * les PNJ hébergés que plus rien ne porte (`libererLesPnjsHeberges`). #5350
 *
 * `ctx` (optionnel) : titre/`purpose` du fragment — nécessaire pour un appelant qui résout un tableau DE
 * PLUSIEURS étapes dont un applier peut ouvrir un combat (`lancerLeCombat`) ou une séquence (Test, choix,
 * révélation) : lancé hors combat, si l'applier d'une étape ouvre ou étend une séquence qui lui survit (`commitStep`,
 * `aOuvertOuEtendu`) ou un combat, la séquence ENTIÈRE est parquée (`suspendedCascades`) au rang où le slot l'aurait
 * mise (`rangDeParcage`), curseur derrière cette étape, marquée `piloteImmediat` — jamais perdue ni résolue
 * par-dessus la séquence ouverte ou étendue ; hors combat, la reprise partagée (`reprendreLaPile`) rend ensuite le
 * slot à la tête de pile s'il est libre. À la clôture de cette séquence, CE pilote reprend depuis le curseur
 * (`resumeSuspendedCascade`) et le dénouement de la séquence (`dispatchCascadeDone`) joue la clôture de
 * l'appelant. `finSurArret` seul, sans `ctx`, la fait parquer de même devant une séquence ouverte ou étendue. Sans
 * l'un ni l'autre, rien n'est parqué : une ouverture ou un append n'arrête pas la boucle. Sans `ctx`, un combat ouvert
 * l'arrête. Lancé en combat, ni l'un ni l'autre ne l'arrête. Un geste hors cascade qu'une étape ouvre l'arrête,
 * avec ou sans `ctx`, en combat comme hors combat : la séquence se confie à sa fermeture, qui la rend à CE pilote
 * (`reprendreLePilote`).
 *
 * CHOIX sans `defaultChoice` authoré : jamais tranché en silence (`options[0]`) — la cascade s'arrête
 * PENDANTE, surfacée via `pendingCascade` (patron `resolveRemainingCascade`, #351), marquée
 * `piloteImmediat` du contexte de lancement (`ReprisePilote`) : la décision validée, la suite reprend par CE
 * pilote (`avanceUnPas`) avec CE contexte, `rowSurface` comprise.
 *
 * `ctx.rowSurface` : l'appelant DÉCLARE que les rangées de ses BANDES se montrent ailleurs qu'au
 * journal (procès-verbal structuré de traversée) — le socle n'en trace alors pas les dés (#1291) et écrit
 * chaque bande au compte rendu du trajet à son commit (`noterAuProcesVerbal`). Les étapes MONO du même
 * tableau gardent leur ligne au journal, et aux lignes du jour de mer : elles n'ont pas de rangée au PV.
 *
 * `ctx.arret` : l'étape où le pilote rend la main, parquée au curseur (`curseurPose`) avant tout jet ou défaut —
 * `'vraisChoix'` (`attendUnVraiChoix`, #3534), `'tenues'` : la surface de CETTE étape n'est pas `'I'`
 * (`rollSeam.surfaceDesEtapes`, #5042), la loi qui a jugé l'ouverture, rejouée à chaque étape de la séquence ;
 * `'horsOrdres'` : la même loi, sur les seules étapes qu'aucun ordre ne commande (`meta.horsOrdres`).
 */
export function runCascadeImmediate(
  get: Get, set: Set, steps: CascadeStep[], ctx?: ContexteDuPilote, finSurArret?: BuiltCascadeStep,
): CascadeStep[] | undefined {
  const r = piloteImmediat(get, set, steps, ctx, 0, steps.length, {}, finSurArret); // un tableau à LUI : son compteur part de sa longueur
  if (!r) return undefined;
  assertBornesPortees(r.collectees);
  if (!r.clos) return undefined;
  libererLesPnjsHeberges(get, set);
  return r.steps;
}

type ContexteDuPilote = { title: string; purpose: PendingCascade['purpose']; rowSurface?: RowSurface; arret?: ReprisePilote['arret'] };

/** Le contexte de lancement que la séquence parquée emporte (`ReprisePilote`). */
function repriseDe(ctx: ContexteDuPilote | undefined): ReprisePilote {
  if (!ctx) return { sansContexte: true };
  return { ...(ctx.rowSurface ? { rowSurface: ctx.rowSurface } : {}), ...(ctx.arret ? { arret: ctx.arret } : {}) };
}

/**
 * L'étape attend-elle un VRAI CHOIX d'un siège humain (#3534) ? Le jet qu'un siège lance (puis sa Chance, son
 * Pacte, sa Résilience), la rangée d'une bande qu'un siège tient, le tirage qu'un siège peut fixer (`canFixDie`)
 * ou qu'un siège distant tient, le choix, la quantité et l'objet à engager (`aEngager`) du porteur qu'un siège tient. Une étape d'affichage, un tirage que le siège local tient
 * sans le fixer n'en sont pas : ils s'appliquent et vont au journal. Jugé au porteur (`porteurDe`), comme toute
 * surface.
 */
export function attendUnVraiChoix(get: Get, st: CascadeStep): boolean {
  const p = porteurDe(st);
  const tirage = (tire: boolean) => !tire && surfaceDeLEtapeA(get, st, p) && (canFixDie(get(), p) || !influencesLocally(get(), p));
  switch (stepInteraction(st)) {
    case 'jet': return !stepReady(st, get()) && surfaceDeLEtapeA(get, st, p);
    case 'batch': return st.participants!.some((r) => r.interactive !== false && !r.result);
    case 'table': return tirage(!!st.table!.result);
    case 'de': return tirage(!!st.de!.result);
    case 'choix': case 'quantite': return tenuParUnHumain(get(), p);
    case 'affichage': return !!st.aEngager && tenuParUnHumain(get(), p);
  }
}

/** Le pilote rend-il la main à l'étape `st`, sous son `arret` ? */
function arreteLePilote(get: Get, st: CascadeStep, arret: NonNullable<ReprisePilote['arret']>): boolean {
  if (arret === 'vraisChoix') return attendUnVraiChoix(get, st);
  return (arret === 'tenues' || st.meta?.horsOrdres === true) && surfaceDesEtapes(get, [st]) !== 'I';
}

/**
 * LA JOURNÉE DE ROUTE (#3534) — terre, fleuve et mer : ses étapes se jouent d'un trait par le pilote immédiat,
 * qui ne s'arrête qu'aux vrais choix (`attendUnVraiChoix`) ; `commandee` (traversée sous ordres) : aux seules étapes
 * tenues qu'aucun ordre ne commande (`'horsOrdres'`). Le
 * jour allé au bout, son dénouement est la clôture de la cascade (`clotureDeCascade`), la même que celle d'une
 * journée reprise après un arrêt.
 */
export function jouerLaJournee(get: Get, set: Set, steps: CascadeStep[], ctx: ContexteDuPilote, commandee: boolean): void {
  const c: ContexteDuPilote = { ...ctx, arret: commandee ? 'horsOrdres' : 'vraisChoix' };
  const r = piloteImmediat(get, set, steps, c, 0, steps.length, {});
  if (!r?.clos) return;
  clotureDeCascade({ title: ctx.title, purpose: ctx.purpose, ...r.collectees, participants: r.steps, seq: r.seq, cursor: r.steps.length, piloteImmediat: repriseDe(c) });
}

/** Le pilote immédiat ALLÉ AU BOUT de son tableau : ses étapes, son compteur, les bornes que SES appliers
 *  ont collectées, et `clos` — faux quand il a été interrompu (`piloteInterrompu`). */
interface PiloteFini { steps: CascadeStep[]; seq: number; collectees: BornesDuFragment; clos: boolean }

/** Le pilote immédiat, à partir de l'étape `depuis` — `0` à son lancement, l'étape qui suit la décision
 *  ou le combat à sa reprise (`avanceUnPas`, séquence `piloteImmediat`). `bornesInitiales` : celles de
 *  la séquence qu'il prolonge, portées par toute séquence qu'il parque. `undefined` : il l'a parquée,
 *  ou le groupe est anéanti en vol. */
function piloteImmediat(
  get: Get, set: Set, steps: CascadeStep[], ctx: ContexteDuPilote | undefined, depuis: number, seqInitial: number,
  bornesInitiales: BornesDuFragment, finSurArret?: BuiltCascadeStep,
): PiloteFini | undefined {
  let cur = steps;
  let seq = seqInitial;
  let collectees: BornesDuFragment = {}; // celles des fragments collectés par les appliers
  const purpose = ctx?.purpose ?? 'test';
  const parquee = (cursor: number, title: string): SequenceDuPilote => ({
    title, purpose, ...fusionnerLesBornes(bornesInitiales, collectees),
    participants: finSurArret ? [...cur, finSurArret] : cur,
    seq: seq + (finSurArret ? 1 : 0), cursor, piloteImmediat: repriseDe(ctx),
  });
  // PARQUER, c'est OUVRIR le slot : la cascade qui le tient se suspend, comme à `startCascade` (#3892).
  const parquer = (casc: PendingCascade): void => { suspendActiveCascade(get, set); set({ pendingCascade: casc }); };
  // La séquence insérée dans la pile au `rang` que `commitStep` a lu.
  const parquerAuRang = (rang: number, casc: PendingCascade): void => {
    const pile = get().suspendedCascades;
    set({ suspendedCascades: [...pile.slice(0, rang), casc, ...pile.slice(rang)] });
  };
  const slotALEntree = get().pendingCascade; // un slot DÉJÀ vivant n'est pas une interruption de CE pilote
  const combatALEntree = get().battle; // un combat DÉJÀ ouvert n'est pas une interruption de CE pilote
  const gesteALEntree = gesteOuvert(get()); // un geste hors cascade DÉJÀ ouvert non plus
  const aneantiALEntree = get().partyWiped; // un groupe DÉJÀ anéanti non plus : la levée d'une recrue de secours va au bout

  for (let i = depuis; i < cur.length; i++) {
    const st = cur[i];
    if (ctx?.arret && arreteLePilote(get, st, ctx.arret)) {
      parquer(curseurPose(get, parquee(i, ctx.title), i));
      return undefined;
    }
    // Jet POSÉ PAR CE PILOTE : aucune fenêtre ne s'ouvrira dessus — le goulot (`commitStep`) en dérive
    // sa ligne de dé. Une étape qui ARRIVE déjà résolue (jet montré ailleurs) n'en reçoit pas, sauf une bande : ses rangées
    // nées roulées (`surfaceRow`) n'ont que la fenêtre de leur bande.
    let unwitnessed = !!st.participants;
    if (st.target != null && !st.result) {
      const result = roulerDeEtape(st, battleRng());
      cur = cur.map((x, k) => (k === i ? { ...x, result } : x));
      unwitnessed = true;
    }
    // SÉQUENTIELS, jamais exclusifs (même raison qu'à `resolveRemainingCascade`) : table PUIS choix
    // sur la MÊME étape, sinon la table résolue partirait au commit avec son choix non tranché.
    if (stepInteraction(cur[i]) === 'table') {
      const table = liveTableDecl(get(), cur[i]); // même composition de déclaration que la modale
      const rolled = rollTableStep(table, battleRng(), { get });
      cur = cur.map((x, k) => (k === i ? tableStepResolved(x, table, rolled, get) : x));
    }
    // DÉ NU posé PAR CE PILOTE (#1508) : aucune fenêtre ne s'ouvrira dessus — comme pour un jet, le
    // goulot (`commitStep`) en dérive sa ligne de dé.
    if (stepInteraction(cur[i]) === 'de') {
      const de = cur[i].de!;
      cur = cur.map((x, k) => (k === i ? deStepResolved(x, de, roulerLeDeNu(de, battleRng())) : x));
      unwitnessed = true;
    }
    if (stepInteraction(cur[i]) === 'batch') {
      cur = cur.map((x, k) => (k === i ? { ...x, participants: rollBatchParticipants(cur[i], true) } : x)); // résolue d'office → étampe de trace (#1281)
    }
    const choix = cur[i];
    if (stepInteraction(choix) === 'choix' && choix.chosen == null && choix.defaultChoice != null) {
      cur = cur.map((x, k) => (k === i ? { ...x, chosen: choix.defaultChoice! } : x));
    }
    // Prédicat UNIQUE de `resolveRemainingCascade` : un choix sans défaut AUTEURISÉ, une fenêtre hôte
    // vivante (#1765). On ne tranche PAS en silence — la cascade s'arrête PENDANTE, surfacée
    // (`pendingCascade`) pour que l'appelant/la modale la reprenne (devtools `advanceRiverDay`/
    // `skipToArrival`, cadence commandée, tout futur appelant immédiat) ; une étape hôte qu'aucun humain
    // ne tient s'y joue ensuite d'office (`jouerLHoteDOffice`, #3892). Affichage / quantité : rien
    // à résoudre avant la conséquence (`quantityStep` naît avec son nombre d'ouverture).
    if (!stepReady(cur[i], get())) {
      parquer(parquee(i, ctx?.title ?? choix.label ?? 'Choix'));
      jouerLHoteDOffice(get, cur[i]);
      return undefined;
    }
    const r = commitStep(get, set, cur, i, { seq, purpose, unwitnessed, rowSurface: ctx?.rowSurface });
    cur = r.steps;
    seq = r.seq;
    if (r.bornes) collectees = fusionnerLesBornes(collectees, r.bornes);
    // Un combat s'est ouvert PENDANT cette résolution immédiate (l'applier a appelé `lancerLeCombat` —
    // no-op de suspension ici puisque CE tableau n'était PAS dans le slot actif) : le reste du tableau
    // ne se résout pas pendant que le combat tourne. Avec un contexte, la séquence ENTIÈRE est parquée
    // (`suspendedCascades`) au rang où le slot l'aurait mise (`rangDeParcage`), sous ce que l'applier a
    // ouvert avant le combat — étapes déjà jouées comprises — et sa
    // reprise revient à CE pilote, dernière étape comprise : la clôture de l'appelant se joue alors au
    // dénouement de la séquence.
    if (!combatALEntree && get().battle) {
      if (ctx) parquerAuRang(r.rangDeParcage, parquee(i + 1, ctx.title));
      return undefined;
    }
    if (!aneantiALEntree && get().partyWiped) return undefined; // l'applier a constaté l'anéantissement : plus personne à qui appliquer la suite
    // Un geste hors cascade (document, désignation) que l'étape a ouvert tient la main : la séquence, curseur derrière
    // cette étape, se confie à sa fermeture, qui la rend à CE pilote (`reprendreLePilote`). Sans contexte, la reprise ne
    // lit pas le titre (`piloterDepuisLeCurseur`). #6173
    if (!gesteALEntree && gesteOuvert(get())) {
      confierAuGeste(set, [{ verbe: 'reprendreLePilote', sequence: parquee(i + 1, ctx?.title ?? '') }]);
      return undefined;
    }
    // La séquence ouverte ou étendue par l'applier passe avant la suite du pilote. La reprise partagée
    // lui rend le slot s'il est libre ; à sa clôture, le pilote reprend au curseur qu'il a parqué.
    if ((ctx || finSurArret) && !combatALEntree && r.aOuvertOuEtendu) {
      parquerAuRang(r.rangDeParcage, parquee(i + 1, ctx?.title ?? ''));
      conduireLaSequenceSansSiege(get, set);
      reprendreLaPile(get, set);
      return undefined;
    }
  }
  return { steps: cur, seq, collectees, clos: !piloteInterrompu(get, set, slotALEntree) };
}

/**
 * L'ÉTAPE HÔTE QU'AUCUN HUMAIN NE TIENT, parquée dans le slot (#3892) : elle se joue par les MÊMES verbes qu'un
 * humain sur sa fenêtre (`combatAuto.jouerLaPaireDuJet`), sur ce slot — `sieges.tenuParUnHumain` : « leur étape se
 * résout d'office et se montre au bilan ». L'attaque et la défense se jouent sur l'étape elle-même, les réglages que la décision de
 * l'IA a posés d'abord (`combatAuto.jouerLeJetDeLEtape`, #5042). Une paire par manche (porte enfoncée), tant qu'elle fait bouger l'état (le
 * slot de la cascade ou celui du jet) et que le curseur reste sur cette étape non validée ; rien ne bouge : l'étape
 * reste parquée. Borne : `SEQUENCE_HARD_MAX_ROUNDS` manches.
 */
function jouerLHoteDOffice(get: Get, st: CascadeStep): void {
  const jet = st.jet;
  if (!(jet || st.meta?.coup) || st.committed || porteursDeLEtape(st).some((id) => tenuParUnHumain(get(), id))) return;
  const slot = jet && PENDING_BY_JET[jet];
  jouerTantQueCaBouge(() => {
    const avant = get();
    if (jet) jouerLaPaireDuJet(get, jet);
    else jouerLeJetDeLEtape(get, st.id);
    const apres = get();
    if (apres.pendingCascade === avant.pendingCascade && (slot == null || apres[slot] === avant[slot])) return false;
    const p = apres.pendingCascade;
    const courante = p?.participants[p.cursor];
    return courante?.id === st.id && !courante.committed;
  });
}

/**
 * LA FENÊTRE À DRIVE qu'ouvre un geste du PILOTE IA (#5042) — `MODAL_DEFS[].auto` en `self` dont le
 * porteur est conduit par l'IA (`aiDriven`) : elle se joue d'office par ses MÊMES gestes (`jouerLeDrive`), toutes
 * cadences, comme l'étape hôte qu'aucun humain ne tient (`jouerLHoteDOffice`) ; celle d'un humain reste à lui, Rapide
 * compris. La fenêtre qu'ouvre ce drive suit la même loi ; rien ne bouge : elle reste.
 */
export function jouerLesFenetresDuPiloteIA(get: Get): void {
  jouerTantQueCaBouge(() => {
    const avant = get();
    const def = modaleActive(avant);
    const porteurId = def?.auto.mode === 'self' ? def.owner(avant) : undefined;
    const porteur = porteurId ? porteurParId(avant, porteurId) : undefined;
    if (def?.auto.mode !== 'self' || !porteur || !aiDriven(avant, porteur)) return false;
    jouerLeDrive(get, def.auto.drive);
    return get() !== avant;
  });
}

/** Joue `geste` au nom de l'IA qui conduit `acteurId` (#5042), en combat comme hors combat : au siège qui le tient
 *  (`siegeDe`), sous le PILOTE IA, puis les fenêtres que ce geste ouvre à son porteur (`jouerLesFenetresDuPiloteIA`). Le
 *  geste ne tient que les verbes du joueur (`ActionsDuNoyau`). Rend le premier refus dit au pilote, sinon `null`. */
export function jouerPourLIA(get: Get, acteurId: string, geste: (actions: ActionsDuNoyau) => void): RaisonDuRefus | null {
  let refus: RaisonDuRefus | null = null;
  withActingSeat(siegeDe(get(), acteurId), () => {
    geste(get());
    jouerLesFenetresDuPiloteIA(get);
  }, { get, refuser: (raison) => { refus ??= raison; }, pilote: acteurId });
  return refus;
}

/**
 * L'ÉTAPE RÉSOLUE QU'AUCUN SIÈGE NE TIENT, à la fin de chaque appel de la partie (`Partie`) : le curseur l'a tirée ou
 * tranchée d'office (`poserLeCurseur`) à l'ouverture de sa séquence, et sa validation, celle de la fenêtre, la franchit
 * hors combat jusqu'à l'étape qu'un siège tient (`surfaceDesEtapes`), les étapes de couture avec elle
 * (`franchirLesCoutures`). Une révélation garde la loi de `pushReveal`. #7452 ; MyEdO/game#5215
 */
export function franchirLesEtapesSansSiege(get: Get, set: Set): void {
  jouerTantQueCaBouge(() => {
    franchirLesCoutures(get, set);
    const avant = get();
    const pc = !avant.battle && modaleActive(avant)?.key === 'cascade' ? avant.pendingCascade : null;
    const st = pc?.participants[pc.cursor];
    if (!st || st.reveal || (st.chosen ?? st.table?.result ?? st.de?.result ?? st.result) == null) return false;
    if (!stepReady(st, avant) || surfaceDesEtapes(get, [st]) !== 'I') return false;
    avant.jetValider('cascade');
    return get().pendingCascade !== pc;
  });
}

/** Rejoue `manche` tant qu'elle le demande, au plus `SEQUENCE_HARD_MAX_ROUNDS` fois : la boucle du jeu d'office. */
function jouerTantQueCaBouge(manche: () => boolean): void {
  for (let i = 0; i < SEQUENCE_HARD_MAX_ROUNDS && manche(); i++);
}

/**
 * INVARIANT DU PILOTE IMMÉDIAT ALLÉ AU BOUT (#1508) : il n'écrit aucun slot — une BORNE qu'un fragment
 * collecté lui a confiée (`startCascade` sous fenêtre : fin de Round, fin de combat, halte de voyage,
 * nuits de repos) n'a donc personne pour la dénouer. Elle se DIT, nommément, au lieu de se perdre.
 * MÊME POLITIQUE que `assertDejaDitesPorteSesLignes` : DEV throw, PROD journalise et poursuit.
 */
function assertBornesPortees(bornes: BornesDuFragment): void {
  const perdues = (Object.keys(bornes) as (keyof BornesDuFragment)[]).filter((k) => !!bornes[k]);
  if (!perdues.length) return;
  const msg = `[cascade] pilote immédiat allé au bout avec des bornes collectées (${perdues.join(', ')}) — `
    + 'aucun slot ne les porte, leur dénouement serait perdu (ouvrir ce fragment hors application, ou '
    + 'arrêter le pilote sur une étape qui écrit le slot).';
  console.error(msg);
  if (import.meta.env?.DEV) throw new Error(msg);
}
