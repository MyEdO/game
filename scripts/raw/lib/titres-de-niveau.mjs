// TITRE DE NIVEAU DE CARRIÈRE d'un livre extrait (#5341) : `<Nom> – <Métal> <N>`, un seul style
// imprimé par livre, que l'extraction a rendu sous plusieurs formes. Feuillet PUR ; ses consommateurs
// partagent UNE définition — la réparation (`scripts/raw/reparer-titres-de-niveau.mjs`) et la famille
// `titre-de-niveau` de la garde de format (`scripts/raw/check-source-format.mjs`).
//
// Règle utilisateur, verbatim (2026-09-20) : « Il est interdit de réécrire le texte. On peut réparer
// le texte s'il est tronqué/mélangé car l'extraction n'est pas parfaite. »

import { GLYPHES_DE_NIVEAU, MARQUES_DE_NIVEAU_1 } from '../../../src/data/schemas/source/glyphes-de-niveau.ts'
import { defautDeSchema, niveauDeCellule, tablesDeSchema } from './schema-de-progression.mjs'

/** Marque de titre de la forme canonique. */
export const MARQUE = '####'

const ANCRES = '((?:<span [^>]*>\\s*</span>)*)'
const TITRE = '([^*]*?\\S\\s*[–—-]\\s*(?:Bronze|Argent|Or|Brass|Silver|Gold)\\s+\\d+)'
/** Glyphes de niveau d'un titre (`src/data/schemas/source/glyphes-de-niveau.ts`), et le `<sup>h</sup>` d'une extraction. */
const GLYPHE = `(${[...MARQUES_DE_NIVEAU_1, '<sup>h</sup>', ...Object.values(GLYPHES_DE_NIVEAU)].join('|')})`
/** Le glyphe d'une tête lue, le `<sup>h</sup>` d'une extraction rendu `h`. PURE. */
const glypheLu = (g) => (g === '<sup>h</sup>' ? 'h' : (g ?? null))
const TETE = `^\\s*${ANCRES}(?:#{1,6}\\s+)?${ANCRES}(?:${GLYPHE}\\s*)?${ANCRES}`
/** Titre seul : la ligne entière est le titre en gras, sous sa tête. */
const SEUL = new RegExp(`${TETE}\\*\\*${TITRE}\\*\\*\\s*$`)
/** Titre SOUDÉ : le gras ouvre sur le titre et se poursuit d'une suite (`**T Compétences :** …`). */
const SOUDE = new RegExp(`${TETE}\\*\\*${TITRE}\\s+([^*]+)\\*\\*(.*)$`)

/**
 * Lecture d'une ligne qui porte un titre de niveau de carrière, ou `null`. PURE.
 * @param {string} ligne
 * @returns {{ ancres: string, glyphe: string | null, titre: string, suite: string | null } | null}
 */
export function lireTitreDeNiveau(ligne) {
  const m = SEUL.exec(ligne) ?? SOUDE.exec(ligne)
  if (!m) return null
  const [, a1, a2, glyphe, a3, titre, suite, reste] = m
  return { ancres: a1 + a2 + a3, glyphe: glypheLu(glyphe), titre, suite: suite == null ? null : `**${suite}**${reste}` }
}

/** Titre ATX dont la ligne est un gras seul, glyphe compris : forme d'un titre de niveau SANS statut
 *  imprimé (familiers, VDM `13` l.574). */
const EN_GRAS = new RegExp(`^${ANCRES}#{1,6}\\s+${ANCRES}(?:${GLYPHE}\\s*)?${ANCRES}\\*\\*([^*]*?\\S)\\*\\*\\s*$`)

/**
 * Lecture d'un titre ATX en gras seul, ou `null` — la forme de `lireTitreDeNiveau` sans le statut. Seul
 * un relevé PDF en fait un titre de niveau (`scripts/raw/reparer-schemas-de-progression.mjs`). PURE.
 * @param {string} ligne
 */
export function lireTitreEnGras(ligne) {
  const m = EN_GRAS.exec(ligne)
  if (!m) return null
  const [, a1, a2, glyphe, a3, titre] = m
  return { ancres: a1 + a2 + a3, glyphe: glypheLu(glyphe), titre, suite: null }
}

/** La forme canonique d'un titre lu : `#### <ancres>[<glyphe> ]**<titre>**` (glyphe `h`, `H`, ou
 *  `②` à `⑤`), suivie, pour un titre soudé, d'une ligne vide et de sa suite. PURE. */
export function formeCanonique({ ancres, glyphe, titre, suite }) {
  const tete = `${MARQUE} ${ancres}${glyphe ? `${glyphe} ` : ''}**${titre}**`
  return suite == null ? [tete] : [tete, '', suite]
}

/**
 * Les titres de niveau d'un texte, chacun avec sa forme canonique et s'il en est un SITE (sa ligne
 * n'est pas déjà cette forme). PURE.
 * @returns {{ ligne: number, texte: string, canonique: string[], site: boolean }[]}
 */
export function titresDeNiveau(texte) {
  const out = []
  texte.split('\n').forEach((l, i) => {
    const lu = lireTitreDeNiveau(l)
    if (!lu) return
    const canonique = formeCanonique(lu)
    out.push({ ligne: i + 1, texte: l, canonique, site: canonique.length !== 1 || canonique[0] !== l })
  })
  return out
}

/** Les SITES d'un texte : ses titres de niveau hors forme canonique. PURE. */
export const sitesDeTitresDeNiveau = (texte) => titresDeNiveau(texte).filter((t) => t.site)

/** Le niveau (1 à 5) que dit le glyphe d'un titre. */
const NIVEAU_DU_GLYPHE = new Map([...MARQUES_DE_NIVEAU_1.map((g) => [g, 1]), ...Object.entries(GLYPHES_DE_NIVEAU).map(([n, g]) => [g, Number(n)])])

/** La phrase qui annonce un NIVEAU DE RECHANGE et dit lequel (*Dwarf Player's Guide* folios 56 à 61). La même
 *  règle au relevé PDF : `scripts/raw/releve-schemas-de-progression.py#RECHANGE`. */
const RECHANGE = /\breplaces?\s+the\s+([1-5])(?:st|nd|rd|th)\s+level\b/

/**
 * Les ruptures du CYCLE des titres de niveau d'un texte (LDB 07 l.41), dans l'ordre du fichier : chaque
 * titre porte le glyphe de son niveau ; une table de schéma de progression (`tablesDeSchema`)
 * ramène l'attendu à son premier niveau et borne le cycle à son dernier (1 à 4 sans schéma, ou sous un
 * schéma hors de sa forme) ; une phrase de `RECHANGE` ouvre de même le cycle du seul niveau qu'elle dit, et
 * le titre qui la suit ramène l'attendu à 1 ; sinon l'attendu est le successeur du titre précédent. La même règle juge le relevé PDF (`scripts/raw/releve-schemas-de-progression.py`). PURE.
 * @param {string} texte
 * @returns {{ ligne: number, texte: string, motif: string }[]}
 */
export function rupturesDeCycle(texte) {
  const out = []
  const schemas = new Map(tablesDeSchema(texte).map(({ debut, table }) => {
    const niveaux = defautDeSchema(table) == null ? table.rows[0].map(niveauDeCellule).filter((n) => n != null) : [1, 4]
    return [debut, [Math.min(...niveaux), Math.max(...niveaux)]]
  }))
  let [premier, dernier] = [1, 4]
  let attendu = premier
  texte.split('\n').forEach((l, i) => {
    if (schemas.has(i)) {
      [premier, dernier] = schemas.get(i)
      attendu = premier
    }
    const rechange = RECHANGE.exec(l)
    if (rechange) attendu = premier = dernier = Number(rechange[1])
    const lu = lireTitreDeNiveau(l)
    if (!lu) return
    const n = NIVEAU_DU_GLYPHE.get(lu.glyphe)
    if (n == null) out.push({ ligne: i + 1, texte: l, motif: 'sans glyphe de niveau' })
    else if (n !== attendu) out.push({ ligne: i + 1, texte: l, motif: `niveau ${n} où le cycle attend le niveau ${attendu}` })
    if (premier === dernier) {
      [premier, dernier] = [1, 4]
      attendu = premier
    } else attendu = (n ?? attendu) >= dernier ? premier : (n ?? attendu) + 1
  })
  return out
}
