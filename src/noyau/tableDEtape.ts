/** La table d’une étape : son tirage, sa lecture et son enjeu. */
import type { CleCodex } from '../data/schemas/_cles-de-dataset.generated';
import { stepInteraction } from './interactionDEtape';
import type { SequencePotOutcome } from '../engine/sequenceVocab';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { catalogueDu } from '../engine/catalogueDu';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import type { Get, Set } from './flowTypes';
import type { Jeu } from './etat';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import type { Applique, FaitApplique } from '../engine/faits';
import type { CodexTarget } from '../engine/ruleRefs';
import { type Combatant } from '../engine/types';
import { roll, plageNaturelle, totalDuDe, type RNG, type DiceSpec } from '../engine/dice';
import { deDivise, findTableEntry, type DeDeTable } from '../engine/tables';
import type { CascadeStep, PendingCascade, CascadeDeDecl, CascadeDeTirage, CascadeDeResult, CascadeTableDecl, CascadeTableResult } from './pendings/cascade';
import type { StakeRef } from '../data';
import { porteurParId } from './monde/combatants';
import { estJete, reverseRoll } from '../engine/tests';
import { battleRng } from './battleRng';
import { tablesPosees } from './tablesPosees';
import { faitsDe } from '../engine/faits';

/** Ce qu'une étape dira en se validant, quand son monteur ne pouvait pas le poser d'avance, lu sur l'état que les
 *  étapes d'avant ont laissé : pour une étape d'AFFICHAGE, à l'arrivée du curseur, ses lignes posées en `outcome` ;
 *  pour une étape à dé, une fois son jet ou sa table tirés. Ses faits sont prévus à la lecture (`faitsAnnonces`).
 *  Déclarer une annonce engage le `kind` à appliquer le MÊME calcul, sans tirer de dé : la fenêtre annonce ce que
 *  « Continuer » applique. */
export type AnnonceDEtape = (s: Jeu, step: CascadeStep, cat: Catalogue) => Applique;

/** Les faits que l'annonce d'une étape prévoit (`AnnonceDEtape`) : une étape d'affichage, ou une étape dont le jet ou la
 *  table est tiré ; aucun pour une autre étape, ni pour la garde d'un Test. */
export function faitsAnnonces(s: Jeu, step: CascadeStep, cat: Catalogue = catalogueDuProcessus()): FaitApplique[] {
  const lisible = !step.meta?.retenu && (stepInteraction(step) === 'affichage' || estJete(step.result) || !!step.table?.result);
  return lisible ? faitsDe(tablesPosees().annonces[step.kind]?.(s, step, cat) ?? []) : [];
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

/** La clôture de cascade (`dispatchCascadeDone`, `combat/clotureDeLaCascade`), qui ferme sur le propriétaire de
 *  l'état : `brancherLeJeu` la pose. Lue par la reprise d'une séquence que le pilote immédiat a
 *  parquée (`resumeSuspendedCascade`), par « Tout résoudre » (`toutResoudre`), par la journée de
 *  route allée au bout (`jouerLaJournee`) et par le passage de l'étape courante (`passerLEtapeCourante`), qui la joue comme la
 *  validation d'une étape : `null` quand la séquence n'a pas de dénouement à rendre. */
type ClotureDeCascade = (done: PendingCascade | null) => void;
let clotureInjectee: ClotureDeCascade | undefined;
export function setClotureDeCascade(fn: ClotureDeCascade | undefined): void { clotureInjectee = fn; }
export function clotureDeCascade(done: PendingCascade | null): void {
  if (!clotureInjectee) throw new Error('[cascade] clôture de cascade non posée (`brancherLeJeu`)');
  clotureInjectee(done);
}

/** L'issue de domaine d'un Test étendu clos (`TestEtendu.outcome`, table `issuesDeTestEtendu`) : il a `atteint` sa cible, ou
 *  ses Rounds sont épuisés. MDG 80 l.11-23 */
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
   *  du dé, et un libellé figé à la DÉCLARATION annoncerait la fourchette au lieu de ce qui vient
   *  d'arriver. Le socle ne connaît aucun domaine : il transmet l'accès, il ne lit rien. Absent (résolveur
   *  PUR, moteur hors store) : la table rend son libellé de fourchette — toute implémentation doit rester
   *  correcte sans `ctx`. */
  lines: (effectiveRoll: number, ctx?: TableStepCtx) => string[];
  /** L'issue qu'un tour de pot donne au dé EFFECTIF, lue sur l'état au moment du dé. `NADJ 55 l.7` */
  issueDuPot?: (effectiveRoll: number, ctx: TableStepCtx) => SequencePotOutcome | undefined;
  /** Catégorie Codex où vivent les LIGNES de cette table (`criticalsTete`, `mutations`,
   *  `artilleryMisfire`…). Déclarée ICI parce que la table est le seul endroit qui la connaisse : un
   *  même `kind` d'étape tire sur N tables (une Blessure critique se joue sur celle de SA
   *  Localisation). C'est elle qui fait DESCENDRE l'enjeu à la ligne jouée après le tirage
   *  (`stakeAtTableRow`) ; absente, l'enjeu reste au foyer du `kind`. */
  entryCategory?: CleCodex;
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

/** Ce que dit la rangée `id` de la table `def` : la première de ses lignes, ou la fiche de Codex qui porte sa prose. MyEdO/game#6769 */
export const ditDeLaRangee = (def: Pick<TableStepDef, 'entryCategory'> | undefined, id: string, [ligne]: readonly string[]): string | CodexTarget =>
  ligne ?? (def?.entryCategory ? { category: def.entryCategory, id } : id);

/** LA TABLE d'un tirage déclaré — refus NOMMÉ quand elle manque, jamais un repli sur une autre table ni
 *  un dé deviné. Une table RETIRÉE de la donnée rend IRRÉSOLUBLE toute cascade persistée sur son id ;
 *  aucune migration de sauvegarde (`.claude/memory/user-arbitrage-saves-reset-pas-migration.md`). */
export function tableDuTirage(decl: CascadeTableDecl, cat: Catalogue): TableStepDef {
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
 * porte de garde (`etapesATable.gardeDeDeuxJets`), jamais par ce geste.
 *
 * Le TOTAL est `totalDuDe(spec, naturel)`, divisé (`deDivise`), `+ mod` : c'est lui que la conséquence consomme (dé nu) ou que le
 * lookup lit (table, où il est le dé EFFECTIF). Le modificateur vivant d'une table a déjà été versé dans
 * `mod` par le site unique de composition (`liveTableDecl`). PUR (RNG injecté), aucun concept de domaine.
 */
export function roulerDe(decl: CascadeDeTirage, spec: DiceSpec, rng: RNG): CascadeDeResult {
  // FAIL-FAST, jamais un plancher SILENCIEUX : une déclaration à `n`/`sides` non positifs ne tire
  // rien, et la caler à 1 rendrait un dé que personne n'a déclaré. La porte, elle, REFUSE la
  // déclaration en amont (`etapesSansTest.dieStep`) ; ici c'est le dernier verrou, pour les deux porteurs.
  if (!(spec.n > 0) || !(spec.sides > 0)) {
    throw new Error(`roulerDe : dés non tirables (${spec.n}d${spec.sides}) — aucun dé à jeter.`);
  }
  const natural = decl.forcedRoll ?? roll(spec.n, spec.sides, rng);
  return { roll: natural, total: deDivise(totalDuDe(spec, natural), decl.diviseur) + (decl.mod ?? 0) };
}

/** PLAGE de ce qu'un siège pose à un dé NU : son naturel, ou le compte des dés d'un lot lu dé par dé. PURE. */
export const plageDuDeNu = (de: CascadeDeDecl): { min: number; max: number } =>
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

/** Le tirage `decl` au dé de la partie, sa ligne lue dans la partie que rend `get`. */
export const tirageDeTable = (decl: CascadeTableDecl, get: Get): CascadeTableResult => rollTableStep(decl, battleRng(), { get });

/** Le dé nu `de` au dé de la partie. */
export const deNuJete = (de: CascadeDeDecl): CascadeDeResult => roulerLeDeNu(de, battleRng());

/**
 * LA LECTURE EN TABLE d'un dé déjà tombé (#1508) — le TOTAL sert de dé EFFECTIF au lookup (convention
 * de l'op `rollTable`, `engine/ops/durees.ts`), `findTableEntry` (brique partagée) trouve la ligne, et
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
  const issueDuPot = ctx && def.issueDuPot?.(die, ctx);
  return { roll: de.roll, die, id: row.id, lines: def.lines(die, ctx), ...(issueDuPot ? { issueDuPot } : {}) };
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
