/** Les tables d'une section et les lignes qu'une clé y désigne. */
import type { Bloc, Fragment, Section } from './bloc.ts';
import { parseTable, type TableParse } from './table.ts';
import { normText } from './unites.ts';

/** Une table d'une section : le bloc qui la porte, sa lecture, le bloc de sa LÉGENDE `**X**` quand son
 *  titre en vient, et, TITRÉE, sa CLÉ d'adresse `titre#occ` — titre normalisé, `occ` = rang 1-based parmi
 *  les tables de même titre de la section. Sans titre, aucune clé : une position ne départage rien (#1739). */
export interface TableDeSection { block: Bloc; table: TableParse; legende?: Bloc; cle?: string }

/** Paragraphe LÉGENDE : un seul span gras, tout le bloc (#1739). */
export const LEGENDE = /^\*\*([^*]+)\*\*$/;

/** Une rangée qui porte une norme (`normText`) : sa table, son rang, et les colonnes de ses cases à cette norme. */
interface RangeeALaNorme { table: number; rangee: number; cols: readonly number[] }
/** Les tables d'une section et, par norme de case, les rangées qui la portent, dans l'ordre du document. */
interface TablesLues { tables: readonly TableDeSection[]; rangees: ReadonlyMap<string, readonly RangeeALaNorme[]> }

/** Mémo par IDENTITÉ de la section parsée : chaque chercheur de case (`rowsMatching`) relit toutes les
 *  tables de la section, et un balayage de livre en joue des milliers. Partagé par tous les appelants,
 *  il est GELÉ en profondeur (tableau des tables, chacune, sa lecture, ses en-têtes, ses rangées). */
const _tables = new WeakMap<Section, TablesLues>();

/** Gèle une table lue : sa lecture, ses en-têtes, ses rangées et chacune. */
const tableGelee = (t: TableDeSection): TableDeSection => {
  Object.freeze(t.table.headers);
  for (const r of t.table.rows) Object.freeze(r);
  Object.freeze(t.table.rows);
  Object.freeze(t.table);
  return Object.freeze(t);
};

function tablesLues(section: Section): TablesLues {
  const memo = _tables.get(section);
  if (memo) return memo;
  const tables = Object.freeze(lireTables(section).map(tableGelee));
  const rangees = new Map<string, RangeeALaNorme[]>();
  tables.forEach((t, table) => t.table.rows.forEach((row, rangee) => {
    const normes = row.map(normText);
    for (const norme of new Set(normes)) {
      const portees = rangees.get(norme) ?? [];
      rangees.set(norme, portees);
      portees.push({ table, rangee, cols: normes.flatMap((n, i) => (n === norme ? [i] : [])) });
    }
  }));
  const lues = { tables, rangees };
  _tables.set(section, lues);
  return lues;
}

/** Tables d'une section, dans l'ordre du document. Le `titre` est la bannière absorbée, sinon la
 *  légende `**X**` du bloc qui précède immédiatement la table. Copie du tableau gelé (`_tables`), tables partagées. */
export const tablesOf = (section: Section): TableDeSection[] => [...tablesLues(section).tables];

function lireTables(section: Section): TableDeSection[] {
  const vus = new Map<string, number>();
  return section.blocks.flatMap((b, i) => {
    const lue = parseTable(b.md);
    if (!lue) return [];
    const legende = lue.titre == null ? LEGENDE.exec(section.blocks[i - 1]?.md ?? '')?.[1] : undefined;
    const table = legende == null ? lue : { ...lue, titre: legende };
    const porte = legende == null ? { block: b, table } : { block: b, table, legende: section.blocks[i - 1] };
    const titre = normText(table.titre ?? '');
    if (!titre) return [porte];
    const occ = (vus.get(titre) ?? 0) + 1;
    vus.set(titre, occ);
    return [{ ...porte, cle: `${titre}#${occ}` }];
  });
}

/** Les noms des colonnes d'une table : ses en-têtes ; sans aucun en-tête imprimé, leurs rangs (`#1`, `#2`…). LDB 46 l.36 ; VDM 10 l.220 */
export const colonnesDe = ({ headers }: Pick<TableParse, 'headers'>): string[] =>
  headers.some((h) => normText(h)) ? headers : headers.map((_, i) => `#${i + 1}`);

/** Ligne de table dont une cellule vaut la clé cherchée, les noms de ses colonnes (`colonnesDe`), et son rang parmi les rangées de sa table. */
export interface LigneTrouvee { block: Bloc; table?: string; headers: string[]; row: string[]; rangee: number; cols: number[] }

/** Recherche d'une CLÉ DÉJÀ NORMALISÉE : la case (ou l'en-tête) brute vaut-elle `cle` ? La clé ne se
 *  renormalise pas à chaque case. Préfiltre par égalité de chaîne, #2253. */
export const caseVautCle = (brute: string, cle: string): boolean => normText(brute) === cle;

/**
 * Lignes d'une section dont une cellule vaut `target` (déjà normalisé ; rangées par norme : `tablesLues`), dans la table
 * de clé `table` si elle est donnée. Une ligne qui répond dans plusieurs de ses colonnes ne compte
 * qu'une fois. Préfiltre des chercheurs, #2253.
 */
export function rowsMatching(section: Section, target: string, table?: string): LigneTrouvee[] {
  const { tables, rangees } = tablesLues(section);
  return (rangees.get(target) ?? []).flatMap(({ table: k, rangee, cols }) => {
    const t = tables[k];
    if (table != null && t.cle !== table) return [];
    return [{ block: t.block, ...(t.cle == null ? {} : { table: t.cle }), headers: colonnesDe(t.table), row: t.table.rows[rangee], rangee, cols: [...cols] }];
  });
}

/** Nombre de lignes de la section que la clé `target` (normalisée) désigne, dans la table de clé `table`
 *  si elle est donnée — le critère d'adresse de `celluleBrute` et de `cellRefFor`. */
export const lignesDesignees = (section: Section, target: string, table?: string): number =>
  rowsMatching(section, target, table).length;

/** Les tables de la section qui portent la clé de ligne `row` (brute), dans la table de clé `table` si elle
 *  est donnée — celles des lignes de `rowsMatching`. */
export function tablesDeLaLigne(section: Section, row: string, table?: string): TableDeSection[] {
  const blocs = new Set(rowsMatching(section, normText(row), table).map((h) => h.block));
  return tablesOf(section).filter((t) => blocs.has(t.block));
}

/** Désignation lisible d'un fragment, portée par ses erreurs et par les rapports de l'outillage. */
export const ouDe = (frag: Fragment): string =>
  frag.kind === 'cellule'
    ? `§${frag.sec}#${frag.secOcc}${frag.table == null ? '' : ` table[${frag.table}]`} [${frag.row}]×[${frag.col}]`
    : frag.finSec == null
      ? `§${frag.sec}#${frag.secOcc} blocs ${frag.b0}-${frag.b1}`
      : `§${frag.sec}#${frag.secOcc} bloc ${frag.b0} → §${frag.finSec}#${frag.finSecOcc} bloc ${frag.b1}`;
