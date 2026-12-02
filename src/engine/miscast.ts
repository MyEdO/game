/**
 * Incantations Imparfaites & Colère des dieux — Livre de base, « Les règles
 * magiques » (Tableaux des Incantations Imparfaites Mineures p.234 / Majeures
 * p.235, LDB 46 l.34-80) et « Les prières » (Tableau de la Colère des dieux
 * p.221, LDB 40 l.52-89).
 *
 * Conception : table-driven et FIDÈLE. Le moteur tire la bonne table (au dé de son document, +10
 * par Point de Péché pour la Colère, relances « cascade » et « multiplication »),
 * puis émet des `GameOp` (engine/ops) — États nommés, Blessures ignorant BE+PA,
 * Points de Corruption, pénalités/blocages d'incantation temporisés, réduction à 0
 * PB + Inconscient — et, pour les entrées « Résistance ou Sonné », un nœud de Flow
 * `test` (`engine/flowCore`, noyau pur partagé avec la couche state) résolu CADENCE-AWARE
 * par `applyMiscast`→`runCombatFlow` (héros manuel = jet INFLUENÇABLE ; ennemi =
 * inline) — plus de jet imbriqué silencieux, plus d'op `test`. Tout le reste
 * (Pénitence, perte de Talents, invocation, lévitation…) n'est PAS inventé : son
 * texte canonique est journalisé et laissé à l'arbitrage du MJ.
 *
 * La DONNÉE vit dans `src/data/miscast.json` (éditable) ; ce module = types +
 * chargement + résolution. Ajouter/régler une entrée = éditer le JSON, jamais ce fichier.
 */
import { RNG, rollDice } from './dice';
import { deDeLaTableTiree, findTableEntry, tableOuverte, type DeDeTable } from './tables';
import { entreeDe, regle, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { categorieDeLaNiche } from '../data/schemas/catalogue/libelles';
import { combatStakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import { suiteDesEntrees } from '../data/schemas/grammaire/cle-d-espace';
import type { GameOp } from './ops';
import { gameOpSchema } from '../data/schemas/grammaire/mecanique';
import { parserSousCatalogue } from '../data/schemas/catalogue/references';
import { CATEGORY_BY_SOURCE_KIND, type EffectSource, type EffectSourceKind } from './types';
import { poserEnjeu, type Flow } from './flowCore';
import type { RangeeDe } from '../data/schemas/rangees';
import type * as miscastDef from '../data/schemas/defs/miscast';
import { garanti } from '../lib/garanti';
import { memoParIdentite } from '../lib/memoParIdentite';
import { ligneDeTexte, type EntreeLigne } from './journal';

export type MiscastSeverity = 'mineure' | 'majeure' | 'colere';

export interface MiscastResult {
  severity: MiscastSeverity;
  /** Jet(s) effectif(s) (avec modificateur de Péché pour la Colère). */
  rolls: number[];
  /** Nom canonique de l'entrée. */
  label: string;
  /** Effets mécaniques IMMÉDIATS à appliquer au lanceur (applyOps) — Blessures/États/Corruption/
   *  pénalités. Le Test imbriqué éventuel vit dans `testFlow` (résolu cadence-aware, pas en silence). */
  ops: GameOp[];
  /** Effets IMMÉDIATS à appliquer à chaque CIBLE de l'incantation qui a déclenché le tirage, le lanceur
   *  en contexte (`OpsCtx.caster`). LDB 40 l.64 */
  targetOps: GameOp[];
  /** Nœud de Flow `test` imbriqué de l'entrée (« Résistance Accessible ou Sonné »), résolu CADENCE-AWARE
   *  par `applyMiscast`→`runCombatFlow` APRÈS les `ops` immédiats. Absent si l'entrée n'a pas de Test. */
  testFlow?: Flow;
  /** Entrée de journal du tirage. */
  log: EntreeLigne;
  /** RELANCE prescrite par la ligne tirée — posée UNIQUEMENT quand `forcedRoll` fige le dé : le tirage
   *  s'ARRÊTE alors avant de relancer (`ops` vide, rien d'appliqué), et l'appelant pilote la relance
   *  niveau par niveau. `'majeure'` : « Chaos en cascade : effectuez un nouveau lancer sur le Tableau
   *  des Incantations Imparfaites Majeures » (LDB 46 l.55), et rangée à `domainTable` non déclarée par
   *  la tradition (VDM 02 l.238). `'mineure-x2'` : « Multiplication d'infortune : effectuez deux lancers
   *  sur cette table, en relançant tous les résultats entre 91-00 » (LDB 46 l.54). */
  reroll?: 'majeure' | 'mineure-x2';
  /** id STABLE de la ligne atteinte par le PREMIER jet (celui de `rolls[0]`) — l'AUTORITÉ de ligne :
   *  un appelant qui a déjà tiré ce dé par le résolveur d'étape y compare l'id qu'il a AFFICHÉ, et
   *  refuse d'appliquer autre chose que la ligne montrée. */
  rowId: string;
  /** Nombre de jets sur un Tableau (relances comprises, y compris les résultats 91-00
   *  relancés d'une Multiplication d'infortune). SOURCE UNIQUE du compte de jets — LDB 49 l.5 :
   *  « À chaque fois qu'un pratiquant de la Sorcellerie fait un jet sur le Tableau des Incantations
   *  Imparfaites, il gagne 1 Point de Corruption. » */
  tableRolls: number;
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
 * Les ops d'une rangée, le Péché lié à `sin`, lues par le vocabulaire canonique (`gameOpSchema`) sous `cat`. C'est le SEUL
 * endroit où le Péché entre dans la chaîne des ops : la liaison se fait à l'EXPANSION de la rangée
 * (`rollMiscast`), et non à l'application de l'op, car `noyau/combatFlow.ts` expie le Péché avant `applyOps`.
 * LDB 40 l.46
 */
function lierLesOps(ops: readonly OpAuPeche[], sin: number, cat: Catalogue): GameOp[] {
  return ops.map((op) => {
    const lu = parserSousCatalogue(gameOpSchema, lierLePeche(op, sin), cat);
    if (!lu.success) throw lu.error;
    return lu.data;
  });
}

const FICHIER_DES_MISCAST: typeof miscastDef.file = 'miscast.json';
export const miscastTables = (cat: Catalogue) => cat[FICHIER_DES_MISCAST] ?? [];

const TABLE_IDS_LDB = { mineure: 'miscast-mineure', majeure: 'miscast-majeure' } as const;
const TABLE_IDS_VDM = { mineure: 'miscast-mineure-vdm', majeure: 'miscast-majeure-vdm' } as const;

/** Catégorie Codex des LIGNES d'une table déclarée : celle de la niche `[id].entries` de son document
 *  (`categorieDeLaNiche`, dérivée de l'exposition) ; `undefined` pour une table que le Codex n'expose pas. */
export const categorieDesLignesDeLaTable = (tableId: string): string | undefined =>
  categorieDeLaNiche(FICHIER_DES_MISCAST, suiteDesEntrees(tableId));

/** LDB 46 l.34-80 · LDB 40 l.52-89 · VDM 02 l.218-263 */
export function miscastTableId(severity: MiscastSeverity, cat: Catalogue): string {
  if (severity === 'colere') return 'miscast-colere';
  return (regle('magie-vdm-incantation', cat) ? TABLE_IDS_VDM : TABLE_IDS_LDB)[severity];
}

/** Le dé de tirage d'une table déclarée — le `die` VIVANT de son document. */
export function miscastDie(tableId: string, cat: Catalogue): DeDeTable {
  const table = miscastTables(cat).find((candidate) => candidate.id === tableId);
  return deDeLaTableTiree(garanti(table, tableId, 'table d’incantation imparfaite'));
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

function label(sev: MiscastSeverity): string {
  return sev === 'colere' ? 'Colère des dieux' : sev === 'majeure' ? 'Incantation Imparfaite Majeure' : 'Incantation Imparfaite Mineure';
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

/** Ops d'une rangée destinés aux cibles de l'incantation. */
/**
 * Effectue un jet sur la table d'Incantation Imparfaite / Colère des dieux et
 * renvoie les ops mécaniques + un journal fidèle. `sinPoints` ajoute +10 par
 * point au jet de Colère (Livre de base, Péché et Colère Divine). `domainId` = Domaine du Sort/de
 * la Focalisation à l'origine du contrecoup, qui résout les rangées à `domainTable`.
 *
 * `forcedRoll` = dé NATUREL INJECTÉ (dé posé, test) : aucun dé consommé, et le modificateur de Péché
 * lui est appliqué comme à un dé tiré. Il ARRÊTE le tirage avant toute RELANCE (`reroll` posé, `ops`
 * vide) — l'appelant insère alors l'étape suivante, chaque niveau pilotable.
 */
export function rollMiscast(
  severity: MiscastSeverity, rng: RNG, sinPoints: number, domainId: string | undefined,
  forcedRoll: number | { tableId: string; roll: number } | undefined, cat: Catalogue,
): MiscastResult {
  const { tableId, roll: dePose } = typeof forcedRoll === 'object'
    ? forcedRoll : { tableId: miscastTableId(severity, cat), roll: forcedRoll };
  const base = dePose ?? rollDice(miscastDie(tableId, cat), rng);
  const roll = severity === 'colere' ? base + sinPoints * 10 : base;
  const row = miscastRowAt(tableId, roll, cat);
  const tableDuDomaine = domainRowTable(row, domainId, cat);

  // Cascade : 96-00 Mineure → relance sur la table Majeure. Même relance quand la rangée réclame une
  // table que la tradition du lanceur ne déclare pas (`VDM 02 l.238`).
  if (row.reroll === 'majeure' || tableDuDomaine === null) {
    if (forcedRoll != null) return { severity, rolls: [roll], label: row.label, ops: [], targetOps: [], reroll: 'majeure', rowId: row.id, tableRolls: 1, log: ligneDeTexte(`${label(severity)} (${roll}) : ${row.label}`) };
    const sub = rollMiscast('majeure', rng, 0, domainId, undefined, cat);
    return {
      severity,
      rolls: [roll, ...sub.rolls],
      label: `${row.label} → ${sub.label}`,
      ops: sub.ops,
      targetOps: sub.targetOps,
      ...(sub.testFlow ? { testFlow: sub.testFlow } : {}),
      rowId: row.id,
      tableRolls: 1 + sub.tableRolls,
      log: ligneDeTexte(`${label(severity)} (${roll}) : ${row.label} → ${sub.log.texte}`),
    };
  }
  // Multiplication : 91-95 Mineure → deux lancers (en relançant les 91-00).
  if (row.reroll === 'mineure-x2') {
    if (forcedRoll != null) return { severity, rolls: [roll], label: row.label, ops: [], targetOps: [], reroll: 'mineure-x2', rowId: row.id, tableRolls: 1, log: ligneDeTexte(`${label(severity)} (${roll}) : ${row.label}`) };
    const ops: GameOp[] = [];
    const targetOps: GameOp[] = [];
    const tests: Flow[] = [];
    const rolls: number[] = [roll];
    const labels: string[] = [];
    let tableRolls = 1;
    const tableMineure = miscastTableId('mineure', cat);
    const deMineure = miscastDie(tableMineure, cat);
    for (let i = 0; i < 2; i++) {
      let r = rollDice(deMineure, rng);
      tableRolls++;
      // « en relançant tous les résultats entre 91-00 » (LDB 46 l.54) : une relance EST un jet sur le
      // Tableau — elle compte au même titre (LDB 49 l.5, Corruption de Sorcellerie par jet).
      while (r > 90) { r = rollDice(deMineure, rng); tableRolls++; }
      const sub = miscastRowAt(tableMineure, r, cat);
      rolls.push(r);
      const tableDuDomaine = domainRowTable(sub, domainId, cat);
      if (tableDuDomaine === null) {
        const maj = rollMiscast('majeure', rng, 0, domainId, undefined, cat);
        rolls.push(...maj.rolls);
        tableRolls += maj.tableRolls;
        labels.push(`${sub.label} (${r}) → ${maj.label}`);
        ops.push(...maj.ops);
        targetOps.push(...maj.targetOps);
        if (maj.testFlow) tests.push(maj.testFlow);
        continue;
      }
      labels.push(`${sub.label} (${r})`);
      ops.push(...rowOps(sub, 0, tableDuDomaine, cat));
      targetOps.push(...lierLesOps(sub.targetOps ?? [], 0, cat));
      if (sub.test) tests.push(mkTest(sub.test, sub.id, tableMineure, cat));
    }
    return {
      severity,
      rolls,
      label: `${row.label} : ${labels.join(' + ')}`,
      ops,
      targetOps,
      // Deux Tests imbriqués éventuels → un `sequence` joué cadence-aware en séquence (le 2ᵉ après le 1ᵉʳ).
      ...(tests.length ? { testFlow: tests.length === 1 ? tests[0] : { kind: 'sequence', etapes: tests } } : {}),
      rowId: row.id,
      tableRolls,
      log: ligneDeTexte(`${label(severity)} (${roll}) : ${row.label} → ${labels.join(' + ')}`),
    };
  }

  const ops = rowOps(row, sinPoints, tableDuDomaine, cat);
  const targetOps = lierLesOps(row.targetOps ?? [], sinPoints, cat);
  const testFlow = row.test ? mkTest(row.test, row.id, tableId, cat) : undefined;
  const applied = ops.length || targetOps.length || testFlow ? ` [appliqué]` : ` [arbitrage MJ]`;
  return {
    severity,
    rolls: [roll],
    label: row.label,
    ops,
    targetOps,
    ...(testFlow ? { testFlow } : {}),
    rowId: row.id,
    tableRolls: 1,
    log: ligneDeTexte(`${label(severity)} (${roll}) : ${row.label}${applied}`),
  };
}
