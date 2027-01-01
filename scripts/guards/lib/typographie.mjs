// TYPOGRAPHIE des extractions de `Source/` (#5526 #5536 #5557) : trois défauts que l'extraction pose au
// flux, le trait d'union perdu d'un mot composé (`luimême`, `sac-rée`), l'espace perdue autour d'une
// ponctuation (`l'envers!`, `«Lors`) et l'espace de trop (`parasites ,`, `l' ogre`). Consommateurs : les
// familles `compose-soude`, `espace-ponctuation` et `espace-de-trop` de
// `scripts/raw/check-source-format.mjs`, rouges nommés sans stock, et la réparation
// `scripts/raw/reparer-typographie.mjs` pour les deux premières. Module ESM pur, sans accès disque.
//
// Le texte se lit BLANCHI (`blanchir`) : ancres, URL, cibles de lien et entités n'y portent aucun mot
// ni aucune ponctuation, et les positions restent celles du texte brut.
import { stripSpans } from '../../../src/data/schemas/source/decoupe/bloc.ts'

/** Texte de même longueur que l'entrée : ancres `<span …></span>`, URL `https?://…`, cibles de lien `](…)` et entités HTML `&[a-z]+;` y sont
 *  remplacées par des espaces. Les lignes et les colonnes sont donc conservées. */
export function blanchir(texte) {
  const blanc = (m) => ' '.repeat(m.length)
  return texte
    .replace(/<[^>\n]*>/g, (m) => (stripSpans(m) === '' ? blanc(m) : m))
    .replace(/https?:\/\/\S+/g, blanc)
    .replace(/\]\([^)\n]*\)/g, blanc)
    .replace(/&[a-z]+;/g, blanc)
}

/** Clé d'un jeton de mot : sans ses traits d'union, en minuscules. */
export const cleDuJeton = (jeton) => jeton.replaceAll('-', '').toLowerCase()

/** Jeton de mot : des lettres liées par des traits d'union, borné par ni lettre, ni chiffre, ni trait d'union. */
const JETON = /(?<![\p{L}\p{N}-])\p{L}+(?:-\p{L}+)*(?![\p{L}\p{N}-])/gu

/** Les jetons d'un texte blanchi, ligne par ligne : `{ ligne (1-based), colonne, jeton }`. */
function* jetonsDe(texte) {
  const lignes = blanchir(texte).split('\n')
  for (let i = 0; i < lignes.length; i += 1) {
    for (const m of lignes[i].matchAll(JETON)) yield { ligne: i + 1, colonne: m.index, jeton: m[0] }
  }
}

/** Variantes d'un corpus de textes : clé → (variante en minuscules → nombre d'occurrences). Jetons : `\p{L}+(?:-\p{L}+)*`, bornés par
 *  ni lettre, ni chiffre, ni trait d'union. Ne garde que les groupes d'au moins 2 variantes, dont au moins une à trait d'union.
 *  @param {Iterable<string>} textes @returns {Map<string, Map<string, number>>} */
export function variantesDe(textes) {
  const groupes = new Map()
  for (const texte of textes) {
    for (const { jeton } of jetonsDe(texte)) {
      const cle = cleDuJeton(jeton)
      const variante = jeton.toLowerCase()
      const groupe = groupes.get(cle) ?? new Map()
      groupe.set(variante, (groupe.get(variante) ?? 0) + 1)
      groupes.set(cle, groupe)
    }
  }
  for (const [cle, groupe] of groupes) {
    if (groupe.size < 2 || ![...groupe.keys()].some((v) => v.includes('-'))) groupes.delete(cle)
  }
  return groupes
}

/** La variante majoritaire UNIQUE d'un groupe, ou null en cas d'égalité au sommet. */
function majoritaireDe(groupe) {
  let max = 0
  let gagnantes = []
  for (const [variante, n] of groupe) {
    if (n > max) { max = n; gagnantes = [variante] } else if (n === max) gagnantes.push(variante)
  }
  return gagnantes.length === 1 ? gagnantes[0] : null
}

/** Sites `compose-soude` d'UN texte au regard de `variantes` : chaque occurrence d'une variante qui n'est pas la majoritaire UNIQUE de son
 *  groupe ; en cas d'égalité, toutes les occurrences du groupe. `majoritaire` vaut null en cas d'égalité.
 *  → { ligne (1-based), colonne (0-based, dans la ligne brute), jeton (tel qu'écrit), majoritaire, texte (la ligne brute) }[]
 *  @param {string} texte @param {Map<string, Map<string, number>>} variantes */
export function sitesComposeSoude(texte, variantes) {
  const brutes = texte.split('\n')
  const majoritaires = new Map()
  const sites = []
  for (const { ligne, colonne, jeton } of jetonsDe(texte)) {
    const cle = cleDuJeton(jeton)
    const groupe = variantes.get(cle)
    if (!groupe) continue
    if (!majoritaires.has(cle)) majoritaires.set(cle, majoritaireDe(groupe))
    const majoritaire = majoritaires.get(cle)
    if (majoritaire === jeton.toLowerCase()) continue
    sites.push({ ligne, colonne, jeton, majoritaire, texte: brutes[ligne - 1] })
  }
  return sites
}

/** Les motifs `espace-ponctuation`, chacun avec la position, dans son jeton, du caractère de ponctuation où manque l'espace :
 *  `0` (l'espace manque APRÈS lui, il ouvre le jeton) ou `-1` (l'espace manque AVANT lui, il clôt le jeton). */
const MOTIFS = [
  [/«[*_]*[\p{L}\p{N}]/gu, 0],
  [/[\p{L}\p{N}][*_]*[?!;]/gu, -1],
  [/[\p{L}\p{N}!?…][*_]*»/gu, -1],
  [/\p{L}[*_]*:/gu, -1],
  [/\p{N}[*_]*:(?!\p{N})/gu, -1],
  [/»[*_]*[:;]/gu, -1],
  [/[:;][*_]*[\p{L}«]/gu, 0],
]

/** Sites `espace-ponctuation` d'UN texte → { ligne, colonne, jeton, texte }[]. La `colonne` est celle du caractère où manque l'espace.
 *  Le `jeton` est le texte du motif : son PREMIER caractère est la ponctuation quand l'espace manque après elle (`«L`, `:C`), son
 *  DERNIER quand elle manque avant (`s!`, `e**:`). Les sites d'une ligne vont dans l'ordre des colonnes. */
export function sitesEspacePonctuation(texte) {
  const brutes = texte.split('\n')
  const sites = []
  blanchir(texte).split('\n').forEach((l, i) => {
    const trouves = MOTIFS.flatMap(([re, cote]) =>
      [...l.matchAll(re)].map((m) => ({ ligne: i + 1, colonne: cote === 0 ? m.index : m.index + m[0].length - 1, jeton: m[0], texte: brutes[i] })))
    sites.push(...trouves.sort((a, b) => a.colonne - b.colonne))
  })
  return sites
}

/** Les motifs `espace-de-trop`, l'espace au groupe `espace` : devant `,` `.` ou `)`, après une apostrophe d'élision ou
 *  `(`, d'un côté d'un trait d'union entre deux mots. */
const MOTIFS_DE_TROP = [
  /\p{L}[*_]*(?<espace> +)[*_]*[,)]/gdu,
  /\p{L}(?<espace> +)\.(?=\s|$)(?! \.)/gdu,
  /(?<!\p{L})(?:[lsdnmtcj]|qu)['’](?<espace> +)\p{L}/gdiu,
  /\((?<espace> +)\p{L}/gdu,
  /\p{L}(?<espace> +)-\p{Ll}/gdu,
  /\p{L}-(?<espace> +)\p{Ll}/gdu,
]

/** Sites `espace-de-trop` d'UN texte → { ligne, colonne, jeton, texte }[], une ligne dans l'ordre des colonnes. La `colonne` est celle
 *  de l'espace de trop, le `jeton` le texte du motif. */
export function sitesEspaceDeTrop(texte) {
  const brutes = texte.split('\n')
  return blanchir(texte).split('\n').flatMap((l, i) =>
    MOTIFS_DE_TROP.flatMap((re) => [...l.matchAll(re)].map((m) => ({ ligne: i + 1, colonne: m.indices.groups.espace[0], jeton: m[0], texte: brutes[i] })))
      .sort((a, b) => a.colonne - b.colonne))
}
