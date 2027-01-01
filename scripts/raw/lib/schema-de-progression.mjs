// SCHÉMA DE PROGRESSION d'une Carrière (LDB 07 l.41, CRB `018 - Class and Careers.md` l.41) : la table
// imprimée de ses dix Caractéristiques, chacune marquée du niveau de Carrière qui l'ouvre. SEULE
// définition de sa FORME au `Source/` (#5362) ; ses consommateurs partagent celle-ci — la réparation
// `scripts/raw/reparer-schemas-de-progression.mjs` l'écrit, la famille `schema-de-progression` de
// `scripts/raw/check-source-tables.mjs` la juge, le cycle des titres de niveau
// (`scripts/raw/lib/titres-de-niveau.mjs#rupturesDeCycle`) s'y remet au premier niveau du schéma ; `tablesDeSchema` est
// le SEUL parcours des schémas d'un texte. Module PUR, chargé tel quel par Node nu. Code du
// détecteur : `DU_DETECTEUR` (`scripts/guards/lib/corpusDesComptes.mts`).
//
// FORME CANONIQUE : la rangée des dix en-têtes, son séparateur, puis la rangée des marqueurs ; une
// bannière imprimée dans la table (titre en bandeau, VDM `16` l.19, AA `21` l.126) la précède avec son
// propre séparateur, et `parseTable` l'absorbe en `titre`. Marqueurs : `h` ou `H` tels qu'imprimés au
// Niveau 1, `②`, `③`, `④`, `⑤` aux Niveaux 2 à 5, cellule vide ailleurs.

import { GLYPHES_DE_NIVEAU, MARQUES_DE_NIVEAU_1 } from '../../../src/data/schemas/source/glyphes-de-niveau.ts'
import { estLigneDeTable, stripSpans } from '../../../src/data/schemas/source/decoupe/bloc.ts'
import { parseTable } from '../../../src/data/schemas/source/decoupe/table.ts'

/** @typedef {import('../../../src/data/schemas/source/decoupe/table.ts').TableParse} TableParse */

/** Les dix en-têtes imprimés, dans l'ordre de `CHAR_KEYS` (`src/engine/types.ts`) : VF, VO, et la VO
 *  qui imprime `Agi` (ADE III `33` l.25, `72` l.11). */
export const EN_TETES_DE_SCHEMA = /** @type {const} */ ([
  ['CC', 'CT', 'F', 'E', 'I', 'Ag', 'Dex', 'Int', 'FM', 'Soc'],
  ['CC', 'CT', 'F', 'E', 'I', 'Agi', 'Dex', 'Int', 'FM', 'Soc'],
  ['WS', 'BS', 'S', 'T', 'I', 'Ag', 'Dex', 'Int', 'WP', 'Fel'],
  ['WS', 'BS', 'S', 'T', 'I', 'Agi', 'Dex', 'Int', 'WP', 'Fel'],
])

/** Les marqueurs que porte un schéma, par niveau croissant : quatre niveaux (LDB 07 l.41), cinq, ou une
 *  Carrière ouverte au niveau 3 (guide des Hauts Elfes, folios 90 et 100). La même règle au relevé PDF :
 *  `scripts/raw/releve-schemas-de-progression.py#COMPOSITIONS`. */
const COMPOSITIONS = [
  [1, 1, 1, 2, 3, 4],
  [1, 1, 1, 2, 3, 4, 5],
  [3, 3, 3, 3, 3, 4, 5],
]

/** Un marqueur tel que le relevé PDF le rend : glyphe du Niveau 1, niveau 2 à 5, ou rien.
 * @typedef {(typeof MARQUES_DE_NIVEAU_1)[number] | 2 | 3 | 4 | 5 | null} Marque
 */

/** Le texte d'un marqueur au `Source/`. PURE.
 * @param {Marque} m
 * @returns {string}
 */
export const glypheDe = (m) => (m == null ? '' : typeof m === 'string' ? m : GLYPHES_DE_NIVEAU[m])

/** Le niveau (1 à 5) qu'un texte de cellule marque, `null` pour une cellule vide, `undefined` pour tout
 *  autre texte. PURE.
 * @param {string} cellule
 * @returns {1 | 2 | 3 | 4 | 5 | null | undefined}
 */
export function niveauDeCellule(cellule) {
  const c = cellule.trim()
  if (c === '') return null
  if (/** @type {readonly string[]} */ (MARQUES_DE_NIVEAU_1).includes(c)) return 1
  const n = Object.entries(GLYPHES_DE_NIVEAU).find(([, g]) => g === c)?.[0]
  return n == null ? undefined : /** @type {2 | 3 | 4 | 5} */ (Number(n))
}

/** Les dix en-têtes qu'OUVRE une rangée de cellules — cellules vides écartées, `<br>` ouvert —, et le
 *  DÉBORD qui les suit (texte voisin que l'extraction a versé dans la table, ADE I `40` l.138), ou
 *  `null`. Reconnaît l'en-tête soudé d'une extraction (`CT<br>F<br>…<br>FM`, AA `21` l.128). PURE.
 * @param {readonly string[]} cellules
 * @returns {{ enTetes: readonly string[], debord: string[] } | null}
 */
export function lireEnTetes(cellules) {
  const mots = cellules.flatMap((c) => c.split(/<br\s*\/?>/i)).map((c) => c.trim()).filter(Boolean)
  const enTetes = EN_TETES_DE_SCHEMA.find((e) => e.every((x, i) => x === mots[i]))
  return enTetes == null ? null : { enTetes, debord: mots.slice(enTetes.length) }
}

/**
 * Une table est-elle un schéma de progression, en forme ou cassé : ses en-têtes, ou l'une de ses rangées
 * (en-tête imprimé sous les marqueurs, VDM `15` l.23), portent les dix en-têtes ; une autre rangée ne
 * porte que des marqueurs, ou rien quand l'extraction les a tous perdus (AA `06` l.428 à `5170b8afbb^`) ;
 * aucune cellule ne porte de chiffre — le profil d'un PNJ ou d'un prétiré, aux mêmes en-têtes, porte des
 * valeurs. PURE.
 * @param {TableParse} table
 * @returns {boolean}
 */
export function estSchemaDeProgression(table) {
  const rangees = [table.headers, ...table.rows]
  return (
    rangees.some((r) => lireEnTetes(r) != null) &&
    rangees.some((r) => r.every((c) => niveauDeCellule(c) !== undefined)) &&
    !rangees.some((r) => r.some((c) => /[0-9]/.test(c)))
  )
}

/**
 * Les tables de SCHÉMA d'un texte, en forme ou cassées (`estSchemaDeProgression`), dans l'ordre du
 * fichier : index 0-based de leur première (`debut`) et dernière (`fin`) ligne de table contiguë, et la
 * table parsée sans ses ancres. PURE.
 * @param {string} texte
 * @returns {{ debut: number, fin: number, table: TableParse }[]}
 */
export function tablesDeSchema(texte) {
  const lignes = texte.split('\n')
  const out = []
  for (let i = 0; i < lignes.length; i += 1) {
    if (!estLigneDeTable(lignes[i])) continue
    let fin = i
    while (fin + 1 < lignes.length && estLigneDeTable(lignes[fin + 1])) fin += 1
    const table = parseTable(lignes.slice(i, fin + 1).map(stripSpans).join('\n'))
    if (table && estSchemaDeProgression(table)) out.push({ debut: i, fin, table })
    i = fin
  }
  return out
}

/**
 * Ce qui écarte un schéma de progression de sa forme canonique, ou `null` : dix en-têtes en en-tête, une
 * seule rangée de dix cellules, les marqueurs d'une des `COMPOSITIONS`, le reste vide. PURE.
 * @param {TableParse} table
 * @returns {string | null}
 */
export function defautDeSchema(table) {
  const lu = lireEnTetes(table.headers)
  if (lu == null || lu.debord.length || table.headers.length !== 10) return 'en-tête hors des dix colonnes'
  if (table.rows.length !== 1) return `${table.rows.length} rangée(s) au lieu d'une rangée de marqueurs`
  const [rangee] = table.rows
  if (rangee.length !== 10) return `rangée de ${rangee.length} cellules au lieu de 10`
  const niveaux = rangee.map(niveauDeCellule)
  const etrangere = rangee.find((_, i) => niveaux[i] === undefined)
  if (etrangere != null) return `cellule « ${etrangere} » hors des marqueurs`
  /** @param {number} n */
  const compte = (n) => niveaux.filter((x) => x === n).length
  const portes = niveaux.filter((n) => n != null).sort().join()
  if (!COMPOSITIONS.some((c) => c.join() === portes)) {
    return `marqueurs N1×${compte(1)} ②×${compte(2)} ③×${compte(3)} ④×${compte(4)} ⑤×${compte(5)} hors des compositions ${COMPOSITIONS.map((c) => c.join('')).join(', ')}`
  }
  return null
}

/** Une rangée de table aux largeurs données. PURE.
 * @param {readonly string[]} cellules @param {readonly number[]} largeurs
 * @returns {string}
 */
const rangee = (cellules, largeurs) => `| ${cellules.map((c, i) => c.padEnd(largeurs[i])).join(' | ')} |`

/**
 * Les lignes de la forme canonique d'un schéma : bannière et son séparateur s'il en porte une, les dix
 * en-têtes, le séparateur s'il n'a pas de bannière, la rangée des marqueurs. PURE.
 * @param {{ banniere?: string, enTetes: readonly string[], marques: readonly Marque[] }} schema
 *   `enTetes` : les dix en-têtes imprimés ; `marques` : un marqueur par colonne, dans leur ordre
 * @returns {string[]}
 */
export function lignesDeSchema({ banniere, enTetes, marques }) {
  const cellules = marques.map(glypheDe)
  const tete = banniere == null ? null : [banniere, ...Array(enTetes.length - 1).fill('')]
  const largeurs = enTetes.map((e, i) => Math.max(e.length, cellules[i].length, tete?.[i].length ?? 0))
  const separateur = `|${largeurs.map((l) => '-'.repeat(l + 2)).join('|')}|`
  const corps = [rangee(enTetes, largeurs), rangee(cellules, largeurs)]
  return tete == null ? [corps[0], separateur, corps[1]] : [rangee(tete, largeurs), separateur, ...corps]
}
