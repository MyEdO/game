// RÉPARATION des PARAGRAPHES COUPÉS d'un livre extrait (#5395) : les deux moitiés que nomme `lib/paragraphes.mjs` se
// recollent (`lib/titres-soudes.mjs#recoller`), sans changer un mot.
// PREUVE : au PDF, la fin de la 1re moitié et le début de la 2e se suivent sur la page, ou de la fin d'une page au début
// de la suivante. Une coupure que la page ne montre pas est NOMMÉE et ne s'écrit pas : à relire, puis
// `--sites <fichier.md:ligne>` (répétable) l'admet. Le PDF ne se lit que s'il reste une coupure à prouver.
// L'ANCRE de page qui ouvrait la 2e moitié passe au bloc suivant, 1er à s'ouvrir sur sa page ; si ce bloc porte déjà
// une ancre, ou s'il n'y en a pas, elle reste où la page tourne, dans le paragraphe.
//
// Usage : node scripts/raw/reparer-paragraphes.mjs <clé du livre> [--sites <fichier.md:ligne>]… [--apply]
// Deux lignes partent par coupure : après `--apply`, § 7 de `docs/ajouter-un-livre-source.md`. Idempotent.
import { writeFileSync } from 'node:fs'
import { coupeAuMot } from '../../src/lib/coupeAuMot.mjs'
import { livreExtraitDe, pdfRequisDe } from './_lib.mjs'
import { pagesEnLignes } from './anchor-fill.mjs'
import { cheminDe, lireDossier } from './check-source-format.mjs'
import { lettresDe, lettresDesPages } from './lib/lettres.mjs'
import { exigerRacineAtlas } from './lib/entree-atlas.mjs'
import { coupuresDeParagraphe } from './lib/paragraphes.mjs'
import { recoller } from './lib/titres-soudes.mjs'

/** Lettres lues de chaque côté de la coupure. */
const BORD = 25
/** Lettres tolérées entre les deux bords quand la page tourne : folio, titre courant, onglet. */
const ENTRE_PAGES = 120
const ANCRES_DE_TETE = /^(?:<span [^>]*><\/span>)+/
const MARQUE_DE_BLOC = /^(#{1,6} |> ?|[-*] |\d+\. )?/

/** Les deux moitiés se suivent-elles au PDF ? PURE. @param {Map<number, string>} pages `lettresDesPages` */
export function seSuivent(avant, apres, pages) {
  const [fin, debut] = [lettresDe(avant).slice(-BORD), lettresDe(apres).slice(0, BORD)]
  return [...pages].some(([k, t]) => {
    if (t.includes(fin + debut)) return true
    const suivante = pages.get(k + 1)
    const [iFin, iDebut] = [t.lastIndexOf(fin), suivante?.indexOf(debut) ?? -1]
    return iFin >= 0 && iDebut >= 0 && t.length - iFin - fin.length <= ENTRE_PAGES && iDebut <= ENTRE_PAGES
  })
}

/** Le `.md`, chaque coupure que `admise(avant, apres, ligne)` admet recollée, et les autres. PURE.
 *  @returns {{ texte: string, recolles: number[], refus: number[] }} lignes 1-based, à la numérotation d'entrée */
export function reparer(texte, admise) {
  const lignes = texte.split('\n')
  const [recolles, refus] = [[], []]
  for (const i of coupuresDeParagraphe(lignes).reverse()) {
    const suite = lignes[i + 2]
    const ancre = ANCRES_DE_TETE.exec(suite)?.[0] ?? ''
    if (!admise(lignes[i], suite, i + 1)) { refus.unshift(i + 1); continue }
    let cible = i + 3
    while (cible < lignes.length && !lignes[cible].trim()) cible += 1
    const deplace = ancre !== '' && cible < lignes.length && !lignes[cible].includes('<span id="page-')
    if (deplace) lignes[cible] = lignes[cible].replace(MARQUE_DE_BLOC, (m) => `${m}${ancre}`)
    lignes.splice(i, 3, recoller(lignes[i], deplace ? suite.slice(ancre.length) : suite))
    recolles.unshift(i + 1)
  }
  return { texte: lignes.join('\n'), recolles, refus }
}

function main() {
  const args = process.argv.slice(2)
  const sites = new Set(args.flatMap((a, i) => (args[i - 1] === '--sites' ? [a] : [])))
  const id = args.find((a, i) => !a.startsWith('--') && args[i - 1] !== '--sites')
  const livre = id && livreExtraitDe(id)
  if (!livre) { console.error('usage : node scripts/raw/reparer-paragraphes.mjs <clé du livre> [--sites <fichier.md:ligne>]… [--apply]'); process.exitCode = 2; return }
  const dir = cheminDe(livre.dir)
  const fichiers = lireDossier(dir).filter(({ texte }) => coupuresDeParagraphe(texte.split('\n')).length)
  const aProuver = fichiers.some(({ nom, texte }) => coupuresDeParagraphe(texte.split('\n')).some((i) => !sites.has(`${nom}:${i + 1}`)))
  if (aProuver) pdfRequisDe(id)
  const pages = aProuver ? lettresDesPages(pagesEnLignes(id)) : new Map()
  let reste = 0
  for (const { nom, texte } of fichiers) {
    const lignes = texte.split('\n')
    const r = reparer(texte, (avant, apres, ligne) => sites.has(`${nom}:${ligne}`) || seSuivent(avant, apres, pages))
    if (r.recolles.length && args.includes('--apply')) writeFileSync(`${dir}/${nom}`, r.texte)
    const dire = (quoi, n) => console.log(`${quoi} ${nom}:${n} : …${lignes[n - 1].trimEnd().slice(-50)} ⏎ ${coupeAuMot(lignes[n + 1].replace(ANCRES_DE_TETE, ''), 50)}`)
    for (const n of r.recolles) dire('RECOLLÉ', n)
    for (const n of r.refus) dire('À RELIRE', n)
    reste += r.refus.length
  }
  console.log(`${reste} coupure(s) à relire`)
  if (reste) process.exitCode = 1
}

if (import.meta.main) {
  exigerRacineAtlas()
  main()
}
