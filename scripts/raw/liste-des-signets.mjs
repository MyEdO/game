// PROPOSE la liste de découpe d'un livre (#7482) à partir des SIGNETS de son PDF (`pdf_geometrie.py#signets`) et
// de son extraction Marker : un signet n'ouvre un fichier que si une ligne de titre de sa page, ou d'une page
// voisine, porte le même intitulé (`couperAuxTitres`). Un signet sans titre se NOMME, avec les titres de sa
// page : l'entrée s'ajoute à la main, au titre imprimé ; aucune coupe n'est devinée.
//
// PROFONDEUR : `--niveau N` retient les signets de niveau 1 à N. Par défaut, celle dont la plus grande part des
// signets a son titre, la plus fine à part égale ; la mesure de chaque profondeur s'imprime.
//
// Usage : node scripts/raw/liste-des-signets.mjs <id | description.json> [--niveau N] [--sortie <json>]
//   La liste sort sur stdout, ou dans le fichier NEUF de `--sortie` (un fichier présent se garde : il peut porter
//   des entrées ajoutées à la main ; hors du dépôt pour un livre décrit) ; la mesure et les signets sans titre, sur stderr.
import { execFileSync } from 'node:child_process'
import { writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { livreExtraitDe, pdfRequisDe, sortieMarkerDe } from './_lib.mjs'
import { estUneDescription, exigerHorsDepot } from '../source/registre-livres.mjs'
import { couperAuxTitres, mdsDeMarker, mdsDeRestitutions, pagesDeMarker, racineDExtraction, restituerPages } from './lib/marker-pages.mjs'
import { estLigneDeTitre } from './lib/titres.mjs'

const PDF_GEOMETRIE = fileURLToPath(new URL('./lib/pdf_geometrie.py', import.meta.url))

const enUneLigne = (titre) => titre.replace(/\s+/g, ' ').trim()

/** Le titre d'un signet en titre de FICHIER : sans les caractères qu'un nom de fichier refuse. */
const titreDeFichier = (titre) => titre.replace(/[\\/:*?"<>|]/g, '-').replace(/^[ .-]+|[ .-]+$/g, '')

/**
 * La liste de découpe que donnent les signets de niveau 1 à `niveau`, cherchés dans l'ordre du plan. PURE.
 * @param {[number, string, number | null][]} signets `[niveau, titre, page PDF 1-based]`
 * @param {Map<number, string>} pages texte Marker par page PDF
 * @param {number} niveau @param {string} couverture titre du fichier des pages d'avant le premier signet
 * @returns {{ fichiers: { titre: string, ouverture?: string, page: number, pageFin: number }[],
 *   sansTitre: { titre: string, page: number | null }[], retenus: number }}
 */
export function listeDesSignets(signets, pages, niveau, couverture) {
  const retenus = signets.filter(([n]) => n <= niveau)
  const numeros = [...pages.keys()].sort((a, b) => a - b)
  const lignesDe = (page) => pages.get(page).split('\n')
  const ouvreSaPage = ({ page, ligne }) => !lignesDe(page).slice(0, ligne).some((l) => l.trim())
  const coupes = []
  const sansTitre = []
  let curseur = { page: 0, ligne: 0 }
  for (const [, brut, page] of retenus) {
    const ouverture = enUneLigne(brut)
    const trouvee = (page === null ? [] : [page, page + 1, page - 1])
      .filter((p) => pages.has(p) && p >= curseur.page)
      .flatMap((p) => couperAuxTitres(lignesDe(p), [{ cle: p, ouverture, depuis: p === curseur.page ? curseur.ligne : 0 }]).coupes)[0]
    if (!trouvee) { sansTitre.push({ titre: ouverture, page }); continue }
    coupes.push({ titre: titreDeFichier(ouverture), ouverture, page: trouvee.cle, ligne: trouvee.ligne })
    curseur = { page: trouvee.cle, ligne: trouvee.ligne + 1 }
  }
  const premiere = coupes[0]
  if (premiere && !(premiere.page === numeros[0] && ouvreSaPage(premiere))) coupes.unshift({ titre: couverture, page: numeros[0], ligne: 0 })
  const fichiers = coupes.map(({ ligne: _ligne, ...entree }, i) => {
    const suivante = coupes[i + 1]
    const fin = suivante ? suivante.page - (ouvreSaPage(suivante) ? 1 : 0) : numeros.at(-1)
    return { ...entree, pageFin: Math.max(entree.page, fin) }
  })
  return { fichiers, sansTitre, retenus: retenus.length }
}

/** La PROFONDEUR par défaut : la plus grande part de signets à titre retrouvé, la plus fine à part égale. PURE.
 *  @param {{ niveau: number, retenus: number, sansTitre: unknown[] }[]} mesures par niveau croissant */
export const profondeurParDefaut = (mesures) => {
  const part = (m) => (m.retenus - m.sansTitre.length) / m.retenus
  return mesures.reduce((meilleure, m) => (part(m) >= part(meilleure) ? m : meilleure)).niveau
}

function main() {
  const args = process.argv.slice(2)
  const opt = (nom) => (args.includes(nom) ? args[args.indexOf(nom) + 1] : null)
  const cle = args.find((a, i) => !a.startsWith('--') && !['--niveau', '--sortie'].includes(args[i - 1]))
  if (!cle) throw new Error('usage : node scripts/raw/liste-des-signets.mjs <id | description.json> [--niveau N] [--sortie <json>]')
  const livre = livreExtraitDe(cle)
  if (!livre) throw new Error(`LIVRE INCONNU AU REGISTRE : ${cle}`)
  const sortie = opt('--sortie')
  if (sortie && estUneDescription(cle)) exigerHorsDepot([['`--sortie`', resolve(sortie)]])
  const signets = JSON.parse(execFileSync('python', [PDF_GEOMETRIE, pdfRequisDe(cle)], { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 }))
  if (!signets.length) throw new Error(`AUCUN SIGNET dans le PDF de ${cle} : la liste se tire du sommaire imprimé`)
  const racine = racineDExtraction(sortieMarkerDe(cle))
  const pages = restituerPages(pagesDeMarker(mdsDeMarker(racine)), pagesDeMarker(mdsDeRestitutions(racine)))
  const niveaux = [...new Set(signets.map(([n]) => n))].sort((a, b) => a - b)
  const mesures = niveaux.map((niveau) => ({ niveau, ...listeDesSignets(signets, pages, niveau, livre.language === 'VF' ? 'Couverture' : 'Cover') }))
  for (const m of mesures) console.error(`niveau ${m.niveau} : ${m.retenus - m.sansTitre.length}/${m.retenus} signets à titre retrouvé, ${m.fichiers.length} fichiers`)
  const niveau = opt('--niveau') === null ? profondeurParDefaut(mesures) : Number(opt('--niveau'))
  const choisie = mesures.find((m) => m.niveau === niveau)
  if (!choisie) throw new Error(`NIVEAU ABSENT DU PLAN : ${opt('--niveau')} (niveaux : ${niveaux.join(', ')})`)
  if (!choisie.fichiers.length) throw new Error(`AUCUN SIGNET À TITRE RETROUVÉ au niveau ${niveau}`)
  console.error(`niveau retenu : ${niveau}`)
  for (const { titre, page } of choisie.sansTitre) {
    const titres = (pages.get(page) ?? '').split('\n').filter(estLigneDeTitre)
    console.error(`SIGNET SANS TITRE : « ${titre} » (${page === null ? 'sans page' : `p.${page}`})${titres.length ? ` — titres de la page : ${titres.join(' | ')}` : ''}`)
  }
  const texte = `${JSON.stringify({ book: livre.id, fichiers: choisie.fichiers }, null, 2)}\n`
  if (sortie) writeFileSync(sortie, texte, { flag: 'wx' })
  else process.stdout.write(texte)
}

if (import.meta.main) {
  try { main() } catch (e) {
    console.error(e.message)
    process.exitCode = 1
  }
}
