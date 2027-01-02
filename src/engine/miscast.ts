/**
 * Incantations Imparfaites & Colère des dieux — Livre de base, « Les règles
 * magiques » (Tableaux des Incantations Imparfaites Mineures p.234 / Majeures
 * p.235, LDB 46 l.34-83) et « Les prières » (Tableau de la Colère des dieux
 * p.221, LDB 40 l.52-86).
 *
 * Conception : table-driven et FIDÈLE. Le moteur lit la rangée du dé posé sur sa table (+10 par Point
 * de Péché pour la Colère), rend la relance qu'elle prescrit (`relance`) à
 * l'appelant, qui la pose en étape, puis émet des `GameOp` (engine/ops) — États nommés, Blessures ignorant BE+PA,
 * Points de Corruption, pénalités/blocages d'incantation temporisés, réduction à 0
 * PB + Inconscient — et, pour les entrées « Résistance ou Sonné », un nœud de Flow
 * `test` (`engine/flowCore`, noyau pur partagé avec la couche state) résolu CADENCE-AWARE
 * par `applyMiscast`→`runCombatFlow` (héros manuel = jet INFLUENÇABLE ; ennemi =
 * inline) — plus de jet imbriqué silencieux, plus d'op `test`. Une rangée sans op ni Test
 * n'applique rien : le tirage se journalise, et le tri de ces rangées au Source est inventorié à #5332.
 *
 * La DONNÉE vit dans `src/data/miscast.json` (éditable) ; ce module = types +
 * chargement + résolution. Ajouter/régler une entrée = éditer le JSON, jamais ce fichier.
 */
import { findTableEntry, tableOuverte, type DeDeTable } from './tables';
import {
  coeurDeLaPartie,
  entreeDe,
  entreeDeLEdition,
  type Catalogue,
} from '../data/schemas/catalogue/catalogue';
import { combatStakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import { dureeDuCtx, type OpsCtx } from './ops/contexte';
import { resolveFormula } from './formule';
import type { Formula } from './ops/formules';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { opDeContrecoupSchema } from '../data/schemas/grammaire/mecanique/opsRecursives';
import { parserSousCatalogue } from '../data/schemas/catalogue/references';
import {
  CATEGORY_BY_SOURCE_KIND,
  type Combatant,
  type EffectSource,
} from './types';
import { conditionCtx, poserEnjeu, tableQuiRemplace, type Flow } from './flowCore';
import { deDeTirageDe, type RangeeDe } from '../data/schemas/rangees';
import { datasetDe } from '../data/schemas/datasets';
import type { EntreeDe } from '../data/schemas/datasets';
import type * as miscastDef from '../data/schemas/defs/magie/miscast';
import { garanti } from '../lib/garanti';
import { memoParIdentite } from '../lib/memoParIdentite';
import type { MsgKey } from '../i18n';
import type { CodexTarget } from './ruleRefs';
import type { Surmenage } from './surmenage';

/** TOS 27 l.19 : `complication`, ce que Dhar fait au monde. VDM 76 l.36 : `grimoire`, ce qu'une Maladresse fait au livre où le Sort est lu, en plus de
 *  l'Imparfaite normale. */
export type MiscastSeverity = 'mineure' | 'majeure' | 'colere' | 'complication' | 'grimoire';

/** Le nom de la table d'une gravité, celui de l'étape qui la tire et du tirage au journal. LDB 46 l.34-83 ; LDB 40 l.52-86 ; VDM 76 l.34 */
export const LIBELLE_DE_GRAVITE: Readonly<Record<MiscastSeverity, MsgKey>> = {
  mineure: 'step.incantationImparfaiteMineure',
  majeure: 'step.incantationImparfaiteMajeure',
  colere: 'step.colereDesDieux',
  complication: 'step.complicationMagique',
  grimoire: 'step.incantationImparfaiteDeGrimoire',
};

/** Un tirage sur une table d'Incantation Imparfaite ou de Colère des dieux : sa gravité, son jet effectif (Péché compris),
 *  la rangée atteinte, désignée dans la catégorie Codex des rangées. LDB 46 l.34-83 ; LDB 40 l.46 */
export interface TirageDeFiasco { gravite: MiscastSeverity; jet: number; rangee: CodexTarget }

/** Un Contrecoup tiré, avec ce que sa rangée applique au lanceur. */
export interface MiscastResult {
  /** Le tirage. Sa rangée est l'AUTORITÉ de ligne : un appelant qui a déjà tiré ce dé par le résolveur d'étape y compare
   *  l'id qu'il a AFFICHÉ, et refuse d'appliquer autre chose que la ligne montrée. */
  tirage: TirageDeFiasco;
  /** Effets mécaniques IMMÉDIATS à appliquer au lanceur (applyOps) — Blessures/États/Corruption/
   *  pénalités. Le Test imbriqué éventuel vit dans `testFlow` (résolu cadence-aware, pas en silence). */
  ops: GameOp[];
  /** Effets IMMÉDIATS à appliquer à chaque CIBLE de l'incantation qui a déclenché le tirage, le lanceur
   *  en contexte (`OpsCtx.caster`). LDB 40 l.64 */
  targetOps: GameOp[];
  /** Flow de l'entrée, son Test imbriqué (« Résistance Accessible ou Sonné ») ou l'issue du surmenage, résolu CADENCE-AWARE
   *  par `applyMiscast`→`runCombatFlow` APRÈS les `ops` immédiats. Absent si l'entrée n'a pas de Test. */
  testFlow?: Flow;
  /** Durée commune des ops et du Test de la rangée. CRB 070 l.177 */
  duration?: { [U in keyof NonNullable<JsonRow['duration']>]?: Formula };
  /** L'aire autour du lanceur où jouent les ops et le Test. CRB 070 l.173, l.196, l.207, l.209 */
  autour?: Omit<NonNullable<JsonRow['autour']>, 'radiusM'> & { radiusM: Formula };
  /** Le Sort du contrecoup se lance sur l'un de ceux qui se tiennent dans cette aire, tiré au hasard. TT 11 l.70 */
  sortAuHasard?: JsonRow['sortAuHasard'];
  /** RELANCE prescrite par la ligne tirée : le tirage s'ARRÊTE avant de relancer (`ops` vide, rien
   *  d'appliqué), et l'appelant pilote la relance niveau par niveau. LDB 46 l.56-57 ; VDM 10 l.239-241 */
  relance?: JsonRow['relance'];
}

/** Une rangée de table telle que la donnée la porte. */
type JsonRow = RangeeDe<typeof miscastDef>;
type Row = JsonRow & { min: number; max: number };
type NestedTest = NonNullable<JsonRow['test']>;

/** Une op de rangée telle que la donnée la porte, ses formules au dialecte du Péché (`opsAuPecheSchema`). */
export type OpAuPeche = NonNullable<JsonRow['ops']>[number];

/** `valeur` où chaque terme `{sinPoints:true}` est remplacé par `sin`, à toute profondeur. */
export function lierLePeche(valeur: unknown, sin: number): unknown {
  if (Array.isArray(valeur)) return valeur.map((v) => lierLePeche(v, sin));
  if (valeur === null || typeof valeur !== 'object') return valeur;
  if ('sinPoints' in valeur) return sin;
  return Object.fromEntries(Object.entries(valeur).map(([k, v]) => [k, lierLePeche(v, sin)]));
}

/**
 * Les ops d'une rangée, le Péché lié à `sin`, lues par le vocabulaire canonique (`opDeContrecoupSchema`) sous `cat`. C'est le SEUL
 * endroit où le Péché entre dans la chaîne des ops : la liaison se fait à l'EXPANSION de la rangée
 * (`rollMiscast`), et non à l'application de l'op, car `noyau/combat/` expie le Péché avant `applyOps`.
 * LDB 40 l.46
 */
function lierLesOps(ops: readonly OpAuPeche[], sin: number, cat: Catalogue): GameOp[] {
  return ops.map((op) => {
    const lu = parserSousCatalogue(opDeContrecoupSchema, lierLePeche(op, sin), cat);
    if (!lu.success) throw lu.error;
    return lu.data;
  });
}

const FICHIER_DES_MISCAST: typeof miscastDef.file = 'miscast.json';
/** Les tables de Contrecoup du catalogue `cat`. */
export const miscastTables = (cat: Catalogue) => datasetDe<typeof miscastDef>(cat[FICHIER_DES_MISCAST] ?? []);

/** La table que tire la gravité `severity` parmi celles de l'édition de la partie (`entreeDeLEdition`) : celle qui la
 *  déclare (`gravite`) sans en remplacer aucune, ou la table qui la remplace (`tableQuiRemplace`), les tables `levees` n'en
 *  remplaçant aucune ; `duDomaine`, la table qu'un Domaine tire à la place de la Mineure et de la Majeure.
 *  LDB 46 l.34-83 · LDB 40 l.52-86 · VDM 10 l.218-267 · CRB 070 l.161-209 · TT 11 l.23 */
export function miscastTableId(severity: MiscastSeverity, cat: Catalogue, levees?: readonly string[], duDomaine?: string): string {
  if (duDomaine !== undefined) return duDomaine;
  const toutes: EntreeDe<typeof miscastDef>[] = cat[FICHIER_DES_MISCAST] ?? [];
  const tables = toutes.filter((table) => entreeDeLEdition(table, toutes, coeurDeLaPartie(cat), cat));
  const { id } = garanti(tables.find((table) => table.gravite === severity && !table.remplace), severity, 'table de la gravité');
  return tableQuiRemplace(tables, id, conditionCtx({ flags: {}, gameTime: 0 }), cat, levees) ?? id;
}

/** Le dé de tirage d'une table déclarée — le `die` VIVANT de son document. */
export function miscastDie(tableId: string, cat: Catalogue): DeDeTable {
  return deDeTirageDe<typeof miscastDef>(cat['miscast.json'] ?? [], tableId);
}

/** ENTITÉ SOURCE des effets posés par la rangée tirée `rowId` (`OpsCtx.source` → `ActiveEffect.source`) : la rangée
 *  elle-même, dont la fiche Codex se lit par son id. */
export const miscastRowSource = (rowId: string): EffectSource => ({ kind: 'imparfaite', id: rowId });

/** Ligne atteinte par un dé EFFECTIF sur une table déclarée (lookup partagé `findTableEntry`) —
 *  SOURCE UNIQUE du texte rendu par l'étape à table. */
export function miscastRowAt(tableId: string, die: number, cat: Catalogue): Row {
  return findTableEntry(miscastTableRows(tableId, cat), die);
}

const rangeesLues = memoParIdentite((cat: Catalogue) =>
  new Map<string, Row[]>(miscastTables(cat).map((table) => [table.id, tableOuverte(table.entries)])));

/** LDB 40 l.86 */
export function miscastTableRows(tableId: string, cat: Catalogue): Row[] {
  return garanti(rangeesLues(cat).get(tableId), tableId, 'table d’incantation imparfaite');
}

// ---------------------------------------------------------------------------
// mkTest — résolution par FABRIQUE (du code, pas de la donnée)
// ---------------------------------------------------------------------------

/** Enveloppe une liste de GameOps en une feuille de Flow `effet` appliquée au lanceur (`on:'target'` =
 *  le combattant qui subit la maladresse — c'est lui la « cible » du sous-Flow joué par `applyMiscast`). */
const doOps = (ops: GameOp[]): Flow => ({ kind: 'effet', effet: { type: 'ops', on: 'target', ops } });

/** Construit le nœud de Flow `test` d'une entrée (« Test de X Difficulté ou echec » ; palier
 *  `onFailHard` via Condition Flow `slThreshold ≤ dr` dans la branche d'échec, en plus d'`echec` ou à sa place, `remplace`). La
 *  branche `reussite` est vide (le Test réussi = aucun effet). L'ENJEU (#1117) descend à la LIGNE qui
 *  exige ce Test : sa fiche est le foyer, et l'issue se lit aux chips d'ops de la branche d'échec —
 *  l'entrée de catalogue ne porte donc aucun gabarit. Forme DÉJÀ EMPLOYÉE par d'autres entrées de
 *  `stakes.json` (incantation-imparfaite-ligne-test, embuscade-reperer, embuscade-surprise-ignoree). */
function mkTest(t: NestedTest, rowId: string, cat: Catalogue): Flow {
  const aggrave = t.onFailHard && { kind: 'si' as const, condition: { kind: 'slThreshold' as const, op: '<=' as const, value: t.onFailHard.dr }, alors: doOps(t.onFailHard.ops) };
  const fail: Flow = !aggrave ? doOps(t.echec)
    : t.onFailHard?.remplace ? { ...aggrave, sinon: doOps(t.echec) }
      : { kind: 'sequence', etapes: [doOps(t.echec), aggrave] };
  const test: Flow = {
    kind: 'test',
    test: poserEnjeu(t.test, combatStakeRef('incantation-imparfaite-ligne-test', { entryId: rowId, entryCategory: CATEGORY_BY_SOURCE_KIND.imparfaite }, cat)),
    reussite: { kind: 'sequence', etapes: [] },
    echec: fail,
  };
  return t.when ? { kind: 'si', condition: t.when, alors: test } : test;
}

// ---------------------------------------------------------------------------
// API PUBLIQUE du module
// ---------------------------------------------------------------------------

/**
 * Composant d'incantation (LDB 46 l.114, règle optionnelle) — transformation PURE de la sévérité
 * d'une Incantation Imparfaite quand le lanceur a sacrifié un composant adapté au Sort :
 * « toute Incantation Imparfaite Majeure devient Mineure, et aucune Incantation Imparfaite Mineure
 * n'a d'effet ». `null` = annulée (aucun effet). N'affecte PAS la Colère des dieux (l.116 : les
 * composants ne concernent que les Sorts d'Arcane et de Domaine, pas les Prières).
 */
export function componentDowngrade(severity: MiscastSeverity): MiscastSeverity | null {
  if (severity === 'majeure') return 'mineure'; // Majeure → Mineure
  if (severity === 'mineure') return null; // Mineure → aucun effet
  return severity; // Colère, complication, grimoire : hors périmètre des composants (RAW)
}

/**
 * Table que le DOMAINE du lanceur déclare sous la clé de rôle de la rangée (`domains.json` →
 * `tables`). `undefined` : la rangée n'en demande aucune, ou la tradition du lanceur ne la déclare pas,
 * et la `relance` de la rangée se joue. VDM 10 l.239
 */
function domainRowTable(row: Row, domainId: string | undefined, cat: Catalogue) {
  return row.domainTable && entreeDe('domains', domainId, cat)?.tables?.[row.domainTable];
}

/** Ops d'une rangée : ses ops IMMÉDIATS, puis — quand le Domaine du lanceur déclare la table de la
 *  clé de la rangée — un `rollTable` sur cette table, dont le lanceur garde la rangée. */
function rowOps(row: Row, sin: number, tableId: ReturnType<typeof domainRowTable>, cat: Catalogue): GameOp[] {
  const ops = lierLesOps(row.ops ?? [], sin, cat);
  return tableId ? [...ops, { op: 'rollTable', table: { id: tableId }, memoriser: 'marque' }] : ops;
}

/**
 * Lit le dé POSÉ `pose.roll` sur la table `pose.tableId` d'Incantation Imparfaite / Colère des dieux et
 * renvoie les ops mécaniques et le tirage. `sinPoints` ajoute +10 par point au jet de Colère
 * (LDB 40 l.46) ; `pose.mod`, le modificateur de l'étape, à toute gravité (CRB 070 l.63). `domainId` = Domaine du Sort/de la Focalisation à l'origine du contrecoup, qui résout les
 * rangées à `domainTable`. `surmenage` : celui que court le lanceur (`surmenageEncouru`), dont l'issue `marque` prend la
 * place d'une telle rangée (HEPG 41 l.21). Une rangée à RELANCE n'applique rien : elle rend `relance`, et l'appelant
 * insère l'étape suivante, chaque niveau pilotable.
 */
export function rollMiscast(
  severity: MiscastSeverity, sinPoints: number, domainId: string | undefined,
  pose: { tableId: string; roll: number; mod?: number }, cat: Catalogue, surmenage?: Surmenage,
): MiscastResult {
  const { tableId } = pose;
  const roll = pose.roll + (pose.mod ?? 0) + (severity === 'colere' ? sinPoints * 10 : 0);
  const row = miscastRowAt(tableId, roll, cat);
  const tirage: TirageDeFiasco = { gravite: severity, jet: roll, rangee: { category: CATEGORY_BY_SOURCE_KIND.imparfaite, id: row.id } };
  if (row.domainTable && surmenage) return { tirage, ops: [], targetOps: [], testFlow: surmenage.marque };
  const tableDuDomaine = domainRowTable(row, domainId, cat);

  // La table de Marques du Domaine prime sur la relance de sa rangée. VDM 10 l.239
  if (row.relance && !tableDuDomaine) return { tirage, ops: [], targetOps: [], relance: row.relance };

  const ops = rowOps(row, sinPoints, tableDuDomaine, cat);
  const targetOps = lierLesOps(row.targetOps ?? [], sinPoints, cat);
  const testFlow = row.test ? mkTest(row.test, row.id, cat) : undefined;
  const lie = <V>(v: V): V => lierLePeche(v, sinPoints) as V;
  return { tirage, ops, targetOps, ...(testFlow ? { testFlow } : {}), ...(row.duration ? { duration: lie(row.duration) as MiscastResult['duration'] } : {}), ...(row.autour ? { autour: lie(row.autour) as MiscastResult['autour'] } : {}), ...(row.sortAuHasard ? { sortAuHasard: row.sortAuHasard } : {}) };
}

/** Le contrecoup `m`, la durée commune et le rayon de sa rangée posés en valeurs liées (`lierLesTirages`) : leurs dés
 *  tombent une fois pour toute la rangée. CRB 070 l.177, l.196 */
export function contrecoupALier<M extends { duration?: object; autour?: { radiusM: unknown } }>(m: M): M {
  return {
    ...m,
    ...(m.duration ? { duration: Object.fromEntries(Object.entries(m.duration).map(([unite, de]) => [unite, { tire: 'duree', de }])) } : {}),
    ...(m.autour ? { autour: { ...m.autour, radiusM: { tire: 'rayon', de: m.autour.radiusM } } } : {}),
  };
}

/** Le contexte `ctx` sous la durée commune du contrecoup `m`, et le rayon de son aire en mètres (0 sans aire), leurs dés
 *  déjà tombés (`contrecoupALier`). CRB 070 l.177, l.196 */
export function cadrerLeContrecoup(m: Pick<MiscastResult, 'duration' | 'autour'>, caster: Combatant, ctx: OpsCtx): { ctx: OpsCtx; metres: number } {
  return {
    ctx: m.duration ? { ...ctx, ...dureeDuCtx(m.duration, caster, ctx) } : ctx,
    metres: m.autour ? resolveFormula(m.autour.radiusM, caster, undefined, undefined, undefined, undefined, undefined, undefined, ctx.catalogue) : 0,
  };
}
