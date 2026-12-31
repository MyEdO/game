// SONDE des ANCRES DE PAGE d'un livre extrait (#5461) : une ancre `<span id="page-K-0" …>` tient là où s'ouvre SA page.
// Chaque ligne d'un `.md` que le PDF n'imprime qu'à UNE page se confronte à l'ancre qui la précède ; une suite de lignes
// d'une autre page que son ancre est un ÉCART :
//  — `ancre-tardive` : l'ancre de leur page les suit ; `--apply` la remonte à la première d'entre elles (derrière son
//    `#`, sa puce ou son `>`), au titre de sa table si c'est une rangée ;
//  — `hors-page` : aucune ancre de leur page ne les suit : encadré ou note que l'extraction a déplacés, à relire au PDF.
// Une ligne se cherche par ses premières lettres (`LETTRES`), sans blanc, ponctuation ni césure ; plus courte que
// `LETTRES_MIN`, ou imprimée à plusieurs pages, elle ne dit rien.
//
// Usage : node scripts/raw/sonde-ancres.mjs <clé du livre> [--apply] ; après `--apply`, § 7 de
// `docs/ajouter-un-livre-source.md`. Idempotent. Sortie 1 s'il reste un écart.
import { writeFileSync } from 'node:fs'
import { estLigneDeTable, estSeparateur, stripSpans } from '../../src/data/schemas/source/decoupe.ts'
import { livreExtraitDe, pdfRequisDe } from './_lib.mjs'
import { pagesEnLignes } from './anchor-fill.mjs'
import { cheminDe, lireDossier } from './check-source-format.mjs'
import { exigerRacineAtlas } from './lib/entree-atlas.mjs'

const LETTRES = 60
const LETTRES_MIN = 25
const ANCRE = /<span id="page-(\d+)-\d+"[^>]*><\/span>/

/** Les lettres et chiffres d'un texte, sans accent ni casse ni balise. PURE. */
const lettresDe = (t) => stripSpans(t).replace(/\]\([^)]*\)/g, '').normalize('NFKD').toLowerCase().replaceAll('œ', 'oe').replaceAll('æ', 'ae').replace(/[^\p{L}\p{N}]/gu, '')

/** Le texte cherchable de chaque page : `Map<K, lettres>`. PURE. @param {Map<number, { texte: string }[]>} pagesL */
export const lettresDesPages = (pagesL) => new Map([...pagesL].map(([k, ls]) => [k, lettresDe(ls.map((l) => l.texte).join('\n'))]))

/** Les pages (K) où une ligne du `.md` est imprimée ; `[]` si elle est trop courte. PURE. */
function pagesDe(ligne, pages) {
  const cle = lettresDe(ligne).slice(0, LETTRES)
  return cle.length < LETTRES_MIN ? [] : [...pages].filter(([, t]) => t.includes(cle)).map(([k]) => k)
}

/** Les ÉCARTS d'un `.md` : `{ classe, ligne, ancre, page, lignes, texte }`, `ancre` et `page` en K, `ligne` 1-based. PURE.
 *  @param {string} texte @param {Map<number, string>} pages `lettresDesPages` */
export function ecartsDAncre(texte, pages) {
  const faits = texte.split('\n').flatMap((l, i) => {
    if (i === 0) return []
    return l.split(/(?=<span id="page-)/).flatMap((part) => {
      const ancre = ANCRE.exec(part)
      const vues = pagesDe(part, pages)
      return [...(ancre ? [{ ligne: i + 1, ancre: Number(ancre[1]) }] : []), ...(vues.length === 1 ? [{ ligne: i + 1, page: vues[0], texte: part }] : [])]
    })
  })
  const out = []
  let courante = null
  for (let k = 0; k < faits.length; k += 1) {
    const f = faits[k]
    if (f.ancre !== undefined) { courante = f.ancre; continue }
    if (courante === null || f.page === courante) continue
    let fin = k + 1
    while (faits[fin]?.page === f.page) fin += 1
    const classe = faits[fin]?.ancre === f.page ? 'ancre-tardive' : 'hors-page'
    out.push({ classe, ligne: f.ligne, ancre: courante, page: f.page, lignes: fin - k, texte: f.texte.trim().slice(0, 60) })
    k = fin - 1
  }
  return out
}

/** Le titre (indice 0-based) de la table de la ligne `i`, si `page` (lettres) l'imprime avec l'en-tête ; -1 sinon. PURE. */
function titreDeLaTable(lignes, i, page) {
  let haut = i
  while (estLigneDeTable(lignes[haut - 1] ?? '')) haut -= 1
  let titre = haut - 1
  while (titre > 0 && !lignes[titre].trim()) titre -= 1
  return /^#{1,6} /.test(lignes[titre] ?? '') && [titre, haut].every((k) => page.includes(lettresDe(lignes[k]))) ? titre : -1
}

/** Le `.md`, chaque ancre tardive remontée à la première ligne de sa page. PUR.
 *  @returns {{ texte: string, poses: number }} */
export function remonterLesAncres(texte, pages) {
  const lignes = texte.split('\n')
  let poses = 0
  for (const e of ecartsDAncre(texte, pages).filter((x) => x.classe === 'ancre-tardive')) {
    let cible = e.ligne - 1
    for (let i = cible - 1; i > 0 && !ANCRE.test(lignes[i]); i -= 1) {
      const court = lettresDe(lignes[i])
      if (!court || estSeparateur(lignes[i])) continue
      if (!pages.get(e.page).includes(court.slice(0, LETTRES)) || pages.get(e.ancre)?.includes(court.slice(0, LETTRES))) break
      cible = i
    }
    if (estLigneDeTable(lignes[cible])) {
      const titre = titreDeLaTable(lignes, cible, pages.get(e.page))
      if (titre >= 0) cible = titre
    }
    const de = lignes.findIndex((l, i) => i >= cible && ANCRE.exec(l)?.[1] === String(e.page))
    const [span] = ANCRE.exec(lignes[de])
    lignes[de] = lignes[de].replace(span, '')
    lignes[cible] = lignes[cible].replace(/^(#{1,6} |> ?|[-*] |\d+\. )?/, (m) => `${m}${span}`)
    poses += 1
  }
  return { texte: lignes.join('\n'), poses }
}

function main() {
  const [id, ...args] = process.argv.slice(2)
  const livre = id && livreExtraitDe(id)
  if (!livre) { console.error('usage : node scripts/raw/sonde-ancres.mjs <clé du livre> [--apply]'); process.exitCode = 2; return }
  pdfRequisDe(id)
  const pages = lettresDesPages(pagesEnLignes(id))
  const dir = cheminDe(livre.dir)
  let reste = 0
  for (const { nom, texte } of lireDossier(dir)) {
    const lu = args.includes('--apply') ? remonterLesAncres(texte, pages) : { texte, poses: 0 }
    if (lu.poses) { writeFileSync(`${dir}/${nom}`, lu.texte); console.log(`${nom} : ${lu.poses} ancre(s) remontée(s)`) }
    for (const e of ecartsDAncre(lu.texte, pages)) {
      reste += 1
      console.log(`${nom}:${e.ligne} ${e.classe} : ${e.lignes} ligne(s) de la p.${e.page + 1} sous l'ancre de la p.${e.ancre + 1} — ${e.texte}`)
    }
  }
  console.log(`${reste} écart(s)`)
  if (reste) process.exitCode = 1
}

if (import.meta.main) {
  exigerRacineAtlas()
  main()
}
