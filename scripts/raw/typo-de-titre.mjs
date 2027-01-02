/** La typographie d'un titre imprimé : sa clé, son glyphe, sa casse, son gras. */
import { normalize } from './_lib.mjs'
import { cellulesDe } from '../../src/data/schemas/source/decoupe/table.ts'
import { estLigneDeTable, stripSpans } from '../../src/data/schemas/source/decoupe/bloc.ts'
import { sansGlypheDeNiveau } from '../../src/data/schemas/source/glyphes-de-niveau.ts'

/** Forme de comparaison : `normalize` (emphase, tirets, apostrophes, casse), plus le glyphe de
 *  remplacement que l'extraction PDF rend pour l'apostrophe, l'échappement Markdown, les préfixes de
 *  ligne (`#`, `>`, puce `-`) et les séparateurs de cellule de tableau (`|`). PURE. */
export const cle = (s) =>
  normalize(stripSpans(String(s)).replace(/^(?:#{1,6}|>|-)\s+/, '').replace(/\\(.)/g, '$1').replace(/[\ufffd‘]/g, "'").replace(/\|/g, ' '))

const cleDeTitre = (s) => cle(s).replace(/:$/, '')

/** Clé d'un titre IMPRIMÉ : sans préfixe Markdown à ôter (`# Tentacles` est le titre). PURE. */
export const cleDuPdf = (s) => normalize(String(s).replace(/[\ufffd‘]/g, "'")).replace(/:$/, '')

export const memeTypo = (s, t) => s.police === t.police && (t.taille == null || Math.abs(s.taille - t.taille) < 0.5)

/** Les RÔLES d'une police d'ornement (`gabarit.glyphes[].role`), mesurés au PDF : `titre` (ouvre un
 *  intertitre, CRB, pages 43-108), `puce` (item de liste), `onglet` (chiffre d'onglet de chapitre). */
export const ROLES_DE_GLYPHE = ['titre', 'puce', 'onglet']

/** Le GLYPHE d'ornement qui OUVRE la ligne (entrée de `gabarit.glyphes`, avec son `role`), ou null. PURE. */
export const glypheDeTete = (l, gabarit) => (l.spans[0] && gabarit.glyphes.find((t) => memeTypo(l.spans[0], t))) ?? null

/** Le texte d'une ligne sans son glyphe de TÊTE (vide : la ligne n'était que ce glyphe) ; un glyphe en
 *  milieu de ligne reste. PURE. */
export const sansGlyphe = (l, gabarit) => (glypheDeTete(l, gabarit) ? l.texte.trimStart().slice(l.spans[0].texte.length).trim() : l.texte)

/** Le texte porte-t-il une LETTRE ? Une ligne qui n'en porte aucune (glyphe seul, chiffres d'appel
 *  isolés) n'est pas un corps. PURE. */
export const aDesLettres = (texte) => /\p{L}/u.test(texte)

/** Position de `k` dans `c` sur FRONTIÈRE DE MOT (bord ou espace de part et d'autre), -1 sinon. PURE. */
export const surMot = (c, k) => {
  for (let i = c.indexOf(k); i >= 0; i = c.indexOf(k, i + 1)) if ((i === 0 || c[i - 1] === ' ') && (i + k.length === c.length || c[i + k.length] === ' ')) return i
  return -1
}

/**
 * Les TITRES imprimés d'une page, dans l'ordre de lecture : une ligne dont le RUN de tête (spans
 * consécutifs aux typographies du gabarit) CONTIENT la typographie `titre` (entrée), COMMENCE par
 * `encadre` (encadré ou tableau), par `capitales` ou par `intertitre`, et dont aucun span n'est d'une typographie
 * `exclusions`. Un span d'une police GLYPHE (`gabarit.glyphes`) en TÊTE de ligne est un ornement : hors
 * du run et du texte ; en milieu de ligne, il reste ; de rôle `titre`, il ouvre un intertitre dans la
 * POLICE d'intertitre à toute taille (CRB, page 76). Un span de la police de tête à taille MOINDRE, suivi
 * de la typographie de tête ou de la fin de ligne, appartient au run (CRB, page 7). `texte` = la ligne quand
 * le run la couvre (espacement lu par pdfminer : `T`+`roll` = `Troll`), sinon les spans du run séparés
 * d'une espace. Un titre imprimé sur DEUX lignes (lignes de
 * titre consécutives, même gabarit, même colonne, interligne < 1,4 × la taille) est UN titre ; `fin` =
 * l'indice de sa dernière ligne. PURE.
 * @returns {{ index: number, fin: number, texte: string, gabarit: 'entree' | 'encadre' | 'capitales' | 'intertitre' }[]}
 */
export function titresDeLaPage(lignesDeLaPage, gabarit) {
  const out = []
  const familles = [
    ['entree', [gabarit.titre, ...gabarit.accompagnement], gabarit.titre],
    ['encadre', [gabarit.encadre], gabarit.encadre],
    ['capitales', [gabarit.capitales], gabarit.capitales],
    ['intertitre', [gabarit.intertitre], gabarit.intertitre],
  ]
  lignesDeLaPage.forEach((l, index) => {
    if (l.spans.some((s) => gabarit.exclusions.some((t) => memeTypo(s, t)))) return
    const glyphe = glypheDeTete(l, gabarit)
    const g = glyphe ? 1 : 0
    for (const [nom, typosDuGabarit, teteDuGabarit] of familles) {
      const aToutCorps = nom === 'intertitre' && glyphe?.role === 'titre'
      const tete = aToutCorps ? { police: teteDuGabarit.police } : teteDuGabarit
      const typos = aToutCorps ? [tete] : typosDuGabarit
      let n = g
      const reduit = (k) => k > g && tete.taille != null && l.spans[k].police === tete.police && l.spans[k].taille < tete.taille - 0.5 && (k + 1 === l.spans.length || memeTypo(l.spans[k + 1], tete))
      while (n < l.spans.length && (typos.some((t) => memeTypo(l.spans[n], t)) || reduit(n))) n++
      const run = l.spans.slice(g, n)
      if (run.some((s) => memeTypo(s, tete))) {
        const texte = n === l.spans.length ? sansGlyphe(l, gabarit) : run.map((s) => s.texte).join(' ')
        const p = out.at(-1)
        const q = lignesDeLaPage[index - 1]
        if (p && p.fin === index - 1 && p.gabarit === nom && q.colonne === l.colonne && q.y0 - l.y0 > 0 && q.y0 - l.y0 < 1.4 * l.spans[g].taille) {
          Object.assign(p, { fin: index, texte: `${p.texte} ${texte}` })
        } else out.push({ index, fin: index, texte, gabarit: nom })
        return
      }
    }
  })
  return out
}

/** Clés de CORPS d'un titre, une par ligne qui le suit dans l'ordre de lecture (3 au plus) : ses 8
 *  premiers mots, sans le dernier au-delà de 3 (césure possible), 2 mots au moins. Une ligne du PDF ne
 *  déborde jamais sur la suivante : le `.md` peut couper là où le PDF enchaîne. PURE. */
export function clesDeCorps(suivantes) {
  const cles = []
  for (const l of suivantes) {
    const m = cle(l).split(' ').filter(Boolean)
    const k = (m.length > 3 ? m.slice(0, -1) : m).slice(0, 8)
    if (k.length >= 2) cles.push(k.join(' '))
    if (cles.length === 3) break
  }
  return cles
}

/** Ligne de titre Markdown : `{ niveau, texte, groupes }` (groupes gras), glyphe de niveau ôté
 *  (`sansGlypheDeNiveau` : l'icône imprimée, que le titre du PDF ne compte pas dans son texte), ou null. PURE. */
export function enTete(ligne) {
  const m = /^(#{1,6})\s+(.*)$/.exec(stripSpans(ligne))
  if (!m) return null
  const corps = sansGlypheDeNiveau(m[2])
  return { niveau: m[1].length, texte: cleDeTitre(corps), groupes: [...corps.matchAll(/\*\*([^*]+)\*\*/g)].map((g) => cleDeTitre(g[1])) }
}

/** BANNIÈRE d'une ligne de table (≥ 2 cellules, une seule pleine) : sa clé de titre, ou null. PURE. */
export const banniereDe = (ligne) => {
  if (!estLigneDeTable(ligne ?? '')) return null
  const cellules = cellulesDe(stripSpans(ligne))
  const pleines = cellules.filter(Boolean)
  return cellules.length >= 2 && pleines.length === 1 ? cleDeTitre(pleines[0]) : null
}

/** Ligne FAITE d'un seul groupe gras (titre sans `#`) : son texte, ou null. PURE. */
export const grasSeul = (ligne) => {
  const m = /^\*\*([^*]+)\*\*\s*$/.exec(stripSpans(ligne).trimStart())
  return m ? cleDeTitre(m[1]) : null
}

/** Ligne du `.md` faite d'un caractère de glyphe `titre` (`gabarit.glyphes[].caracteres`, mesurés au PDF),
 *  d'une espace et d'un gras seul : `{ glyphe, texte }` (texte = clé du gras), ou null. PURE. */
export const glypheFuite = (ligne, gabarit) => {
  const m = /^(\S) \*\*([^*]+)\*\*\s*$/u.exec(stripSpans(ligne).trimStart())
  return m && gabarit.glyphes.some((g) => g.role === 'titre' && g.caracteres.includes(m[1])) ? { glyphe: m[1], texte: cleDeTitre(m[2]) } : null
}

/** La ligne EST un titre de clé `k` — ligne de titre, gras seul (légende `**X**`), ou gras à glyphe
 *  FUITÉ (`glypheFuite`) : jamais son propre corps. PURE. */
export const estLeTitre = (ligne, k, gabarit) => enTete(ligne)?.texte === k || grasSeul(ligne) === k || glypheFuite(ligne, gabarit)?.texte === k

/** Groupe gras de TÊTE d'une ligne (après `#` éventuels) : `{ texte, reste, etiquette }` —
 *  `etiquette` : le groupe finit par `:` (étiquette en ligne, `**Combat Reflexes:** …`) —, ou null. PURE. */
export const grasDeTete = (ligne) => {
  const m = /^(?:#{1,6}\s+)?\*\*([^*]+)\*\*\s*(.*)$/.exec(stripSpans(ligne).trimStart())
  return m ? { texte: cleDeTitre(m[1]), reste: m[2], etiquette: /:\s*$/.test(m[1]) } : null
}

/** Le texte EXACT d'un titre de clé `k` dans sa ligne `.md` : le plus court préfixe (`#` compris)
 *  de clé `k`, sinon le groupe gras de clé `k` (titre composite), sinon null. PURE. */
export function texteExact(ligne, k) {
  for (const m of ligne.matchAll(/\s|$/g)) {
    const p = ligne.slice(0, m.index).trim()
    if (p && cleDeTitre(p) === k) return p
  }
  return [...ligne.matchAll(/\*\*[^*]+\*\*/g)].find((g) => cleDeTitre(g[0]) === k)?.[0] ?? null
}

/** La casse d'un titre du `.md` : `titre` (chaque mot capitalisé), `majuscules`, ou `autre`. PURE. */
export const casseDe = (texte) => {
  const mots = texte.match(/\p{L}+/gu) ?? []
  if (mots.length && mots.every((m) => m === m.toUpperCase()) && mots.some((m) => m.length > 1)) return 'majuscules'
  return mots.length && mots.every((m) => m[0] === m[0].toUpperCase() && m.slice(1) === m.slice(1).toLowerCase()) ? 'titre' : 'autre'
}

/** Le texte `texte` dans la casse `casse` (`casseDe`), ou null pour `autre`. PURE. */
export const enCasse = (texte, casse) =>
  casse === 'majuscules' ? texte.toUpperCase() : casse === 'titre' ? texte.toLowerCase().replace(/(^|[\s(-])(\p{L})/gu, (_, a, b) => a + b.toUpperCase()) : null

/** Indices de la plus longue sous-suite croissante de `vals` (ordre du PDF tenu par le `.md`). PURE. */
export function plusLongueCroissante(vals) {
  const pred = new Array(vals.length).fill(-1)
  const fins = []
  vals.forEach((v, i) => {
    let lo = 0
    let hi = fins.length
    while (lo < hi) {
      const mid = (lo + hi) >> 1
      if (vals[fins[mid]] < v) lo = mid + 1
      else hi = mid
    }
    if (lo > 0) pred[i] = fins[lo - 1]
    fins[lo] = i
  })
  const garde = new Set()
  for (let i = fins.at(-1) ?? -1; i >= 0; i = pred[i]) garde.add(i)
  return garde
}
