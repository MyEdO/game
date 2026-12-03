// Garde de cohérence des lignes citées par l'Atlas RAW (#454, défaut C).
// Pour chaque réf `<ABRÉV> NN l.X[-Y|+n…]` de docs/raw/*.md, résout le fichier-chapitre
// (`texteDuChapitre`, _lib.mjs, au lecteur reçu) et vérifie que la borne haute de la plage ne dépasse pas le nombre
// de lignes du fichier. Un livre/chapitre INTROUVABLE n'est pas le sujet ici (Sens A de
// reconcile.mjs) — seul un chapitre TROUVÉ dont la ligne est HORS BORNE est une réf morte.
// Cliquet NOMINATIF PAR SITE (`scripts/raw/dead-refs-stock.json`, écart `ecartDuVolet` de
// `scripts/guards/lib/stock.mjs`, clé `fiche :: réf citée :: occurrence`) : un site NEUF est une régression à
// corriger ou à déclarer, une entrée dont le site a disparu est une dette SOLDÉE à retirer. Soldé, le
// stock est un fichier ABSENT, lu comme zéro entrée (`lireEntreesDeSite`) : tolérance ZÉRO. Il se
// régénère par `npx tsx scripts/guards/lib/regenStock.mts scripts/raw/check-refs.mjs` ; un site
// différé y entre par `--lot <#N>`, et un solde total retire le fichier.
// Re-run : node scripts/raw/check-refs.mjs
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { refRe, borneHaute, texteDuChapitre, bookOf } from './_lib.mjs'
import { LECTEUR_DU_DISQUE } from '../source/lieux.mjs'
import { cataloguesRendus, pagesDeLAtlasRendues } from './build-catalogs.mjs'
import { ecartDuVolet } from '../guards/lib/stock.mjs'
import { SOUS_LOT, lireEntreesDeSite } from '../guards/lib/stockDeSites.mjs'
import { exigerRacineAtlas } from './lib/entree-atlas.mjs'

export const RAWDIR = 'docs/raw'
// Acceptation DÉCLARÉE à la couture : tout sauf les rapports générés — une réf morte est une réf
// morte, qu'elle soit lue dans une fiche, un catalogue, une page d'auteur ou une épreuve datée.
export const CLASSES = ['fiche', 'catalogue', 'auteur', 'epreuve']
export const STOCK_PATH = join(dirname(fileURLToPath(import.meta.url)), 'dead-refs-stock.json')
/** Les sites nomment la fiche depuis la racine du dépôt et la réf citée, borne haute comprise.
 * @param {readonly (import('../guards/lib/stock.mjs').Site & { hi: number })[]} dead
 * @returns {import('../guards/lib/stock.mjs').Site[]}
 */
export const sitesMorts = (dead) => dead.map((d) => ({ fichier: d.fichier, ref: `${d.ref} l.${d.hi}` }))

// Réfs `<ABRÉV> NN l.X…` d'une ligne, tous livres — génère `{ abbr, nn, hi }` (`borneHaute`). Graphie UNIQUE `refRe` (_lib.mjs).
function* refsInLine(ln) {
  const re = refRe()
  let m
  while ((m = re.exec(ln))) {
    const nn = m[2]
    if (nn == null) continue // pas de chapitre → hors sujet (réf de livre entier, pas de fichier à borner)
    const abbr = bookOf(m[1].replace(/\s+/g, ' ').trim())
    yield { abbr, nn, hi: borneHaute(m[3], m[4]) }
  }
}

/** Parcourt `rawDir` (docs/raw par défaut) et retourne les réfs mortes : `{ fichier, row, ref, hi, chapterLines, file }`.
 *  Le Source se lit au lecteur `lecteur` (`texteDuChapitre`, et les catalogues rendus sans `catalogues` reçus) : celui
 *  du disque par défaut, celui de la porte sous test. */
export function scanDeadRefs(rawDir = RAWDIR, classes = CLASSES, catalogues, lecteur = LECTEUR_DU_DISQUE) {
  const dead = []
  const compte = new Map() // chapitre lu (objet mémoïsé par lecteur) -> nombre de lignes
  const rendus = catalogues ?? (() => cataloguesRendus(lecteur))
  for (const { relatif: doc, texte } of pagesDeLAtlasRendues(rawDir, { classes }, rendus)) {
    const lines = texte.split('\n')
    lines.forEach((ln, i) => {
      for (const { abbr, nn, hi } of refsInLine(ln)) {
        const lu = texteDuChapitre(abbr, nn, lecteur)
        if (!lu) continue // livre/chapitre introuvable : hors sujet (Sens A de reconcile.mjs)
        if (!compte.has(lu)) compte.set(lu, lu.texte.split('\n').length)
        const chapterLines = compte.get(lu)
        if (hi > chapterLines) dead.push({ fichier: `${rawDir}/${doc}`, row: i + 1, ref: `${abbr} ${Number(nn)}`, hi, chapterLines, file: lu.fichier })
      }
    })
  }
  return dead
}

const QUOI =
  'Réfs MORTES de l’Atlas RAW (`scripts/raw/check-refs.mjs`, #454) : une réf `<ABRÉV> NN l.X[-Y|+n…]` ' +
  'dont la borne HAUTE dépasse le nombre de lignes du chapitre résolu. Une ENTRÉE par SITE, clé ' +
  '`fichier :: ref :: occurrence` (régime #1711) ; `fichier` = la page `docs/raw/<x>.md` où la réf ' +
  'est lue, `ref` = la réf citée, borne haute comprise. Une entrée se solde en lisant le `Source/` et ' +
  'en réancrant la réf ; le fichier se régénère par ' +
  '`npx tsx scripts/guards/lib/regenStock.mts scripts/raw/check-refs.mjs`, et un solde total le retire.'

/** La RÉGÉNÉRATION du stock des réfs mortes (`RegenerationDeStock`, `stockDeSites.mjs`), sur des réfs
 *  mortes (par défaut, celles de l'Atlas).
 * @returns {import('../guards/lib/stockDeSites.mjs').RegenerationDeStock[]}
 */
export const regenerations = (dead = scanDeadRefs()) => [{
  chemin: STOCK_PATH,
  politique: SOUS_LOT,
  horsCollections: QUOI,
  collections: [{ nom: 'entrees', sites: sitesMorts(dead) }],
}]

function main() {
  const dead = scanDeadRefs()
  const { neuves, perimees } = ecartDuVolet({
    sites: sitesMorts(dead), stock: lireEntreesDeSite(STOCK_PATH), ou: 'dead-refs-stock.json',
  })

  console.log(`refs mortes (ligne hors borne du chapitre résolu) : ${dead.length} site(s)`)

  if (neuves.length) {
    console.log('RÉGRESSION — site(s) de réf morte hors du stock :')
    for (const o of neuves) console.log(`  ${o}`)
  }
  if (perimees.length) {
    console.log('Entrée(s) SOLDÉE(s) (réfs réparées) :')
    for (const s of perimees) console.log(`  ${s}`)
  }
  if (!neuves.length && !perimees.length) {
    console.log('OK — cliquet aligné, aucune régression.')
    return
  }
  console.log('Détail (fichier:ligne — réf morte, le chapitre a N lignes) :')
  for (const d of dead) console.log(`${d.fichier}:${d.row} — ${d.ref} l.${d.hi} (${d.file} a ${d.chapterLines} lignes)`)
  process.exitCode = 1
}

if (import.meta.main) {
  exigerRacineAtlas()
  main()
}
