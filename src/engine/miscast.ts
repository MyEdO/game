/**
 * Incantations Imparfaites & Colère des dieux — Livre de base, « Les règles
 * magiques » (Tableaux des Incantations Imparfaites Mineures p.234 / Majeures
 * p.235, LDB 46 l.34-80) et « Les prières » (Tableau de la Colère des dieux
 * p.221, LDB 40 l.52-89).
 *
 * Conception : table-driven et FIDÈLE. Le moteur lit la rangée du dé posé sur sa table (+10 par Point
 * de Péché pour la Colère), rend la relance qu'elle prescrit (« cascade », « multiplication ») à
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
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { categorieDeLaNiche } from '../data/schemas/catalogue/libelles';
import { combatStakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import { suiteDesEntrees } from '../data/schemas/grammaire/cle-d-espace';
import { dureeDuCtx, resolveFormula, type Formula, type GameOp, type OpsCtx } from './ops';
import { opDeContrecoupSchema } from '../data/schemas/grammaire/mecanique';
import { parserSousCatalogue } from '../data/schemas/catalogue/references';
import { CATEGORY_BY_SOURCE_KIND, type Combatant, type EffectSource, type EffectSourceKind } from './types';
import { poserEnjeu, type Flow } from './flowCore';
import { deDeTirageDe, type RangeeDe } from '../data/schemas/rangees';
import { datasetDe } from '../data/schemas/datasets';
import type * as miscastDef from '../data/schemas/defs/miscast';
import { garanti } from '../lib/garanti';
import { politiqueDIncantation } from './politiqueDIncantation';
import { memoParIdentite } from '../lib/memoParIdentite';
import type { MsgKey } from '../i18n';
import type { CodexTarget } from './ruleRefs';

export type MiscastSeverity = 'mineure' | 'majeure' | 'colere';

/** Le nom de la table d'une gravité, celui de l'étape qui la tire et du tirage au journal. LDB 46 l.34-80 ; LDB 40 l.52-89 */
export const LIBELLE_DE_GRAVITE: Readonly<Record<MiscastSeverity, MsgKey>> = {
  mineure: 'step.incantationImparfaiteMineure',
  majeure: 'step.incantationImparfaiteMajeure',
  colere: 'step.colereDesDieux',
};

/** Un tirage sur une table d'Incantation Imparfaite ou de Colère des dieux : sa gravité, son jet effectif (Péché compris),
 *  la rangée atteinte, désignée dans la catégorie Codex de la table du jet. LDB 46 l.34-80 ; LDB 40 l.46 */
export interface TirageDeFiasco { gravite: MiscastSeverity; jet: number; rangee: CodexTarget }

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
  /** Nœud de Flow `test` imbriqué de l'entrée (« Résistance Accessible ou Sonné »), résolu CADENCE-AWARE
   *  par `applyMiscast`→`runCombatFlow` APRÈS les `ops` immédiats. Absent si l'entrée n'a pas de Test. */
  testFlow?: Flow;
  /** Durée commune des ops et du Test de la rangée. CRB 070 l.177 */
  duree?: { [U in keyof NonNullable<JsonRow['duree']>]?: Formula };
  /** L'aire autour du lanceur où jouent les ops et le Test. CRB 070 l.173, l.196, l.207, l.209 */
  autour?: Omit<NonNullable<JsonRow['autour']>, 'radiusMeters'> & { radiusMeters: Formula };
  /** RELANCE prescrite par la ligne tirée : le tirage s'ARRÊTE avant de relancer (`ops` vide, rien
   *  d'appliqué), et l'appelant pilote la relance niveau par niveau. `'majeure'` : « Chaos en cascade : effectuez un nouveau lancer sur le Tableau
   *  des Incantations Imparfaites Majeures » (LDB 46 l.55), et rangée à `domainTable` non déclarée par
   *  la tradition (VDM 02 l.238). `'mineure-x2'` : « Multiplication d'infortune : effectuez deux lancers
   *  sur cette table, en relançant tous les résultats entre 91-00 » (LDB 46 l.54). */
  reroll?: 'majeure' | 'mineure-x2';
}

/** Une rangée de table telle que la donnée la porte. */
type JsonRow = RangeeDe<typeof miscastDef>;
type Row = JsonRow & { min: number; max: number };
type NestedTest = NonNullable<JsonRow['test']>;

/** Une op de rangée telle que la donnée la porte, ses formules au dialecte du Péché (`opsAuPecheSchema`). */
type OpAuPeche = NonNullable<JsonRow['ops']>[number];

/** `valeur` où chaque terme `{sinPoints:true}` est remplacé par `sin`, à toute profondeur. */
function lierLePeche(valeur: unknown, sin: number): unknown {
  if (Array.isArray(valeur)) return valeur.map((v) => lierLePeche(v, sin));
  if (valeur === null || typeof valeur !== 'object') return valeur;
  if ('sinPoints' in valeur) return sin;
  return Object.fromEntries(Object.entries(valeur).map(([k, v]) => [k, lierLePeche(v, sin)]));
}

/**
 * Les ops d'une rangée, le Péché lié à `sin`, lues par le vocabulaire canonique (`opDeContrecoupSchema`) sous `cat`. C'est le SEUL
 * endroit où le Péché entre dans la chaîne des ops : la liaison se fait à l'EXPANSION de la rangée
 * (`rollMiscast`), et non à l'application de l'op, car `noyau/combatFlow.ts` expie le Péché avant `applyOps`.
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
export const miscastTables = (cat: Catalogue) => datasetDe<typeof miscastDef>(cat['miscast.json'] ?? []);

/** Catégorie Codex des LIGNES d'une table déclarée : celle de la niche `[id].entries` de son document
 *  (`categorieDeLaNiche`, dérivée de l'exposition) ; `undefined` pour une table que le Codex n'expose pas. */
export const categorieDesLignesDeLaTable = (tableId: string): string | undefined =>
  categorieDeLaNiche(FICHIER_DES_MISCAST, suiteDesEntrees(tableId));

/** La rangée `rowId` de la table `tableId`, désignée dans la catégorie Codex des lignes de cette table. */
const rangeeDe = (tableId: string, rowId: string): CodexTarget =>
  ({ category: garanti(categorieDesLignesDeLaTable(tableId), tableId, 'catégorie Codex des lignes de la table'), id: rowId });

/** LDB 46 l.34-80 · LDB 40 l.52-89 · VDM 02 l.218-263 · CRB 070 l.161-209 */
export function miscastTableId(severity: MiscastSeverity, cat: Catalogue): string {
  if (severity === 'colere') return 'miscast-colere';
  return politiqueDIncantation('tables', cat)[severity].id;
}

/** Le dé de tirage d'une table déclarée — le `die` VIVANT de son document. */
export function miscastDie(tableId: string, cat: Catalogue): DeDeTable {
  return deDeTirageDe<typeof miscastDef>(cat['miscast.json'] ?? [], tableId);
}

/** ENTITÉ SOURCE des effets posés par une rangée tirée (`OpsCtx.source` → `ActiveEffect.source`) : la
 *  RANGÉE elle-même, dans la catégorie Codex de SA table (`categorieDeLaNiche`, dérivée de
 *  l'exposition). Une table de plus n'ajoute aucune ligne ici. Absente quand la table n'expose pas ses lignes
 *  (aucune fiche à viser : une pastille reliée à rien ne promet rien, arbitrage user 2026-07-18). */
export function miscastRowSource(tableId: string, rowId: string): EffectSource | undefined {
  const categorie = categorieDesLignesDeLaTable(tableId);
  return categorie && estSourceKind(categorie) ? { kind: categorie, id: rowId } : undefined;
}

/** La catégorie déclarée est-elle un `kind` de source ? Lu dans la table TOTALE `CATEGORY_BY_SOURCE_KIND`
 *  (`engine/types.ts`), jamais dans une liste parallèle. */
function estSourceKind(categorie: string): categorie is EffectSourceKind {
  return categorie in CATEGORY_BY_SOURCE_KIND;
}

/** Ligne atteinte par un dé EFFECTIF sur une table déclarée (lookup partagé `findTableEntry`) —
 *  SOURCE UNIQUE du texte rendu par l'étape à table. */
export function miscastRowAt(tableId: string, die: number, cat: Catalogue): Row {
  return findTableEntry(miscastTableRows(tableId, cat), die);
}

const rangeesLues = memoParIdentite((cat: Catalogue) =>
  new Map<string, Row[]>(miscastTables(cat).map((table) => [table.id, tableOuverte(table.entries)])));

/** LDB 40 l.89 */
export function miscastTableRows(tableId: string, cat: Catalogue): Row[] {
  return garanti(rangeesLues(cat).get(tableId), tableId, 'table d’incantation imparfaite');
}

// ---------------------------------------------------------------------------
// mkTest — résolution par FABRIQUE (du code, pas de la donnée)
// ---------------------------------------------------------------------------

/** Enveloppe une liste de GameOps en une feuille de Flow `effet` appliquée au lanceur (`on:'target'` =
 *  le combattant qui subit la maladresse — c'est lui la « cible » du sous-Flow joué par `applyMiscast`). */
const doOps = (ops: GameOp[]): Flow => ({ kind: 'effet', effet: { type: 'ops', on: 'target', ops } });

/** Construit le nœud de Flow `test` d'une entrée (« Test de X Difficulté ou onFail » ; palier
 *  `onFailHard` via Condition Flow `slThreshold ≤ dr` dans la branche d'échec — comme Lot 4b). La
 *  branche `reussite` est vide (le Test réussi = aucun effet). L'ENJEU (#1117) descend à la LIGNE qui
 *  exige ce Test : sa fiche est le foyer, et l'issue se lit aux chips d'ops de la branche d'échec —
 *  l'entrée de catalogue ne porte donc aucun gabarit. Forme DÉJÀ EMPLOYÉE par d'autres entrées de
 *  `stakes.json` (incantation-imparfaite-ligne-test, embuscade-reperer, embuscade-vigilance). */
function mkTest(t: NestedTest, rowId: string, tableId: string, cat: Catalogue): Flow {
  const fail: Flow = t.onFailHard
    ? {
        kind: 'sequence',
        etapes: [
          doOps(t.onFail),
          { kind: 'si', condition: { kind: 'slThreshold', op: '<=', value: t.onFailHard.dr }, alors: doOps(t.onFailHard.ops) },
        ],
      }
    : doOps(t.onFail);
  return {
    kind: 'test',
    test: poserEnjeu(t.test, combatStakeRef('incantation-imparfaite-ligne-test', { entryId: rowId, entryCategory: categorieDesLignesDeLaTable(tableId) }, cat)),
    reussite: { kind: 'sequence', etapes: [] },
    echec: fail,
  };
}

// ---------------------------------------------------------------------------
// API PUBLIQUE du module
// ---------------------------------------------------------------------------

/**
 * Composant d'incantation (LDB 46 l.111, règle optionnelle) — transformation PURE de la sévérité
 * d'une Incantation Imparfaite quand le lanceur a sacrifié un composant adapté au Sort :
 * « toute Incantation Imparfaite Majeure devient Mineure, et aucune Incantation Imparfaite Mineure
 * n'a d'effet ». `null` = annulée (aucun effet). N'affecte PAS la Colère des dieux (l.113 : les
 * composants ne concernent que les Sorts d'Arcane et de Domaine, pas les Prières).
 */
export function componentDowngrade(severity: MiscastSeverity): MiscastSeverity | null {
  if (severity === 'majeure') return 'mineure'; // Majeure → Mineure
  if (severity === 'mineure') return null; // Mineure → aucun effet
  return severity; // Colère : hors périmètre des composants (RAW)
}

/**
 * Table que le DOMAINE du lanceur déclare sous la clé de rôle de la rangée (`domains.json` →
 * `tables`). `undefined` : la rangée n'en demande aucune. `null` : la rangée en demande une que la
 * tradition du lanceur ne déclare pas → relance sur le Tableau Majeur (`VDM 02 l.238`). Aucune
 * table n'est nommée ici.
 */
function domainRowTable(row: Row, domainId: string | undefined, cat: Catalogue) {
  if (!row.domainTable) return undefined;
  return entreeDe('domains', domainId, cat)?.tables?.[row.domainTable] ?? null;
}

/** Ops d'une rangée : ses ops IMMÉDIATS, puis — quand le Domaine du lanceur déclare la table de la
 *  clé de la rangée — un `rollTable` sur cette table. */
function rowOps(row: Row, sin: number, tableId: ReturnType<typeof domainRowTable>, cat: Catalogue): GameOp[] {
  const ops = lierLesOps(row.ops ?? [], sin, cat);
  return tableId ? [...ops, { op: 'rollTable', table: { id: tableId } }] : ops;
}

/**
 * Lit le dé POSÉ `pose.roll` sur la table `pose.tableId` d'Incantation Imparfaite / Colère des dieux et
 * renvoie les ops mécaniques et le tirage. `sinPoints` ajoute +10 par point au jet de Colère
 * (LDB 40 l.46) ; `pose.mod`, le modificateur de l'étape, à toute gravité (CRB 070 l.63). `domainId` = Domaine du Sort/de la Focalisation à l'origine du contrecoup, qui résout les
 * rangées à `domainTable`. Une rangée à RELANCE n'applique rien : elle rend `reroll`, et l'appelant
 * insère l'étape suivante, chaque niveau pilotable.
 */
export function rollMiscast(
  severity: MiscastSeverity, sinPoints: number, domainId: string | undefined,
  pose: { tableId: string; roll: number; mod?: number }, cat: Catalogue,
): MiscastResult {
  const { tableId } = pose;
  const roll = pose.roll + (pose.mod ?? 0) + (severity === 'colere' ? sinPoints * 10 : 0);
  const row = miscastRowAt(tableId, roll, cat);
  const tirage: TirageDeFiasco = { gravite: severity, jet: roll, rangee: rangeeDe(tableId, row.id) };
  const tableDuDomaine = domainRowTable(row, domainId, cat);

  // Cascade : 96-00 Mineure → relance sur la table Majeure. Même relance quand la rangée réclame une
  // table que la tradition du lanceur ne déclare pas (`VDM 02 l.238`).
  if (row.reroll === 'majeure' || tableDuDomaine === null) return { tirage, ops: [], targetOps: [], reroll: 'majeure' };
  // Multiplication : 91-95 Mineure → deux lancers (en relançant les 91-00).
  if (row.reroll === 'mineure-x2') return { tirage, ops: [], targetOps: [], reroll: 'mineure-x2' };

  const ops = rowOps(row, sinPoints, tableDuDomaine, cat);
  const targetOps = lierLesOps(row.targetOps ?? [], sinPoints, cat);
  const testFlow = row.test ? mkTest(row.test, row.id, tableId, cat) : undefined;
  const lie = <V>(v: V): V => lierLePeche(v, sinPoints) as V;
  return { tirage, ops, targetOps, ...(testFlow ? { testFlow } : {}), ...(row.duree ? { duree: lie(row.duree) as MiscastResult['duree'] } : {}), ...(row.autour ? { autour: lie(row.autour) as MiscastResult['autour'] } : {}) };
}

/** Le contexte `ctx` sous la durée commune du contrecoup `m`, et le rayon de son aire en mètres (0 sans aire) : leurs dés
 *  tombent une fois pour toute la rangée. CRB 070 l.177, l.196 */
export function cadrerLeContrecoup(m: Pick<MiscastResult, 'duree' | 'autour'>, caster: Combatant, ctx: OpsCtx): { ctx: OpsCtx; metres: number } {
  return {
    ctx: m.duree ? { ...ctx, ...dureeDuCtx(m.duree, caster, ctx) } : ctx,
    metres: m.autour ? resolveFormula(m.autour.radiusMeters, caster, ctx.rng, undefined, undefined, undefined, undefined, undefined, undefined, ctx.catalogue) : 0,
  };
}
