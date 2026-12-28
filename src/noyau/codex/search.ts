/** Recherche du Codex — filtre substring sur le repli des noms (`replier` : casse, accents, ligatures), + FACETTES
 *  (chips multi-sélection par catégorie : livre source, classe/famille/dossier…). Pur, testé. */
import type { CodexItem } from './fiche';
import type { CodexFacet } from './registry';
import { replier } from '../../lib/ordre.mjs';


/** Vrai si `term` (vide = tout) apparaît dans le nom de l'entrée. */
export function codexMatch(item: CodexItem, term: string): boolean {
  const t = replier(term.trim());
  return !t || replier(item.label).includes(t);
}

/** Sélection de facettes : clé de facette → valeurs cochées (vide/absente = facette inactive). */
export type FacetSelection = Record<string, string[]>;

/** Vrai si l'item passe TOUTES les facettes actives (multi-sélection = OU à l'intérieur d'une
 *  facette, ET entre facettes). Un item SANS valeur est écarté par une facette active. */
export function facetMatch(item: CodexItem, facets: CodexFacet[], sel: FacetSelection): boolean {
  for (const f of facets) {
    const picked = sel[f.key];
    if (!picked?.length) continue;
    const v = f.valueOf(item);
    if (!v || !picked.includes(v)) return false;
  }
  return true;
}

/** Valeurs d'une facette DÉRIVÉES des items (jamais une liste en dur), avec compte, triées FR. */
export function facetValues(items: CodexItem[], facet: CodexFacet): { value: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const it of items) {
    const v = facet.valueOf(it);
    if (v) counts.set(v, (counts.get(v) ?? 0) + 1);
  }
  return [...counts.entries()]
    .map(([value, count]) => ({ value, count }))
    .sort((a, b) => a.value.localeCompare(b.value, 'fr'));
}

export const filterItems = (items: CodexItem[], term: string, facets: CodexFacet[] = [], sel: FacetSelection = {}): CodexItem[] =>
  items.filter((it) => codexMatch(it, term) && facetMatch(it, facets, sel));

/** Facettes UTILES d'une liste, avec COMPTEUR LIVE : chaque compte se calcule sous la recherche et les
 *  AUTRES facettes (faceting standard) ; une valeur cochée reste, même à zéro, et une facette à valeur unique sans
 *  rien de coché, qui n'apporte rien, est omise. */
export const facetRows = (items: CodexItem[], term: string, facets: CodexFacet[], sel: FacetSelection): { facet: CodexFacet; values: { value: string; count: number }[] }[] =>
  facets
    .map((facet) => {
      const values = facetValues(filterItems(items, term, facets, { ...sel, [facet.key]: [] }), facet);
      const cochees = (sel[facet.key] ?? []).filter((v) => !values.some((x) => x.value === v));
      return { facet, values: [...values, ...cochees.map((value) => ({ value, count: 0 }))] };
    })
    .filter((r) => r.values.length > 1 || sel[r.facet.key]?.length);
