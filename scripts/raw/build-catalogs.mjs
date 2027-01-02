// Construit les catalogues de l'Atlas (docs/raw/<coeur>/catalogue-*.md) en CONCATÉNANT verbatim les chapitres
// de DONNÉES de la SOURCE Marker propre (tables intactes). Chaque chapitre est cité
// `<ABBR> NN` → crédité au niveau chapitre par `coverage.mjs` et `reconcile.mjs`. #1825 : l'APPARTENANCE
// d'un chapitre à un catalogue est de la DONNÉE (`enCatalogue` de `scripts/raw/chapitres.json`, lue par
// `livresDeCatalogue`) — ne restent ici que le fichier, le cœur, le titre et la fiche de règles du CATALOGUE,
// jamais une liste de livres. Une entrée de chapitre porte `ch` ; ses `from`/`to`/`title` optionnels
// n'en transcrivent qu'une PLAGE DE SOUS-SECTION (ancres `chapterFile`, cf. `_lib.mjs`) — même
// mécanisme, pour un chapitre trop large pour son catalogue.
// Re-run après toute ré-extraction.
// node scripts/raw/build-catalogs.mjs [--check]   (`--check` : compare chaque catalogue au disque)
import { join } from 'node:path'
import { BOOKS, chapterFile, coeursDuRegistre, livreDuSigle, livresDeCatalogue, pagesDeLAtlas, readText, classeDePage, texteDuChapitre } from './_lib.mjs'
import { LECTEUR_DU_DISQUE } from '../source/lieux.mjs'
import { titreDuFichier } from '../../src/data/schemas/source/decoupe/chapitre.ts'
import { lancerDepuisCLI } from '../docs/lib/ecriture-derives.mjs'
import { exigerRacineAtlas } from './lib/entree-atlas.mjs'

export const RAWDIR = 'docs/raw'

/** Le chemin d'un catalogue de l'Atlas, sous son cœur DÉCLARÉ (`coeur` de `CATALOGUES`). LÈVE en
 *  nommant la cause quand ce cœur n'est pas un cœur du registre des livres : un défaut choisirait un
 *  cœur en silence, là où un catalogue porte des blocs de livres qui n'en déclarent AUCUN. */
export function cheminDeCatalogue({ file, coeur }, coeurs = coeursDuRegistre()) {
  if (coeurs.includes(coeur)) return `${RAWDIR}/${coeur}/${file}`
  throw new Error(
    `build-catalogs: le catalogue « ${file} » déclare le cœur « ${coeur} », absent du registre des livres `
    + `(src/data/books.json) ; cœurs du registre : ${coeurs.join(', ') || '(aucun)'}`)
}

// Les CATALOGUES de l'Atlas : leur identité (`id`, clé que les entrées de chapitre citent), leur fichier,
// leur cœur, leur titre et la fiche de règles qui les traite. Quels chapitres de quel livre y entrent
// est de la DONNÉE (`enCatalogue` de `scripts/raw/chapitres.json`) — l'ordre des blocs suit donc l'ORDRE DU REGISTRE.
export const CATALOGUES = [
  { id: 'creatures', file: 'catalogue-creatures.md', coeur: '4e', titre: 'Bestiaire — profils de créature', rules: 'bestiaire.md' },
  { id: 'sorts', file: 'catalogue-sorts.md', coeur: '4e', titre: 'Sorts — listes complètes', rules: 'magie.md' },
  { id: 'divin', file: 'catalogue-divin.md', coeur: '4e', titre: 'Religion — dieux, bénédictions & miracles', rules: 'religion.md' },
  { id: 'equipement', file: 'catalogue-equipement.md', coeur: '4e', titre: 'Équipement — objets, prix & Encombrement', rules: 'equipement.md' },
  { id: 'carrieres', file: 'catalogue-carrieres.md', coeur: '4e', titre: 'Carrières — détails par niveau', rules: 'carrieres.md' },
  { id: 'divers', file: 'catalogue-divers.md', coeur: '4e', titre: 'Règles diverses des suppléments', rules: '00-index.md' },
]
export const idsDeCatalogue = () => CATALOGUES.map((c) => c.id)

/** Le titre et le texte du chapitre `abbr nn` (de sa plage `range`) au lecteur `lecteur` (`chapterFile`), ou `null`. */
function chapitreDuCatalogue(abbr, nn, range, lecteur) {
  const c = chapterFile(abbr, nn, range, lecteur)
  if (!c) return null
  return { title: titreDuFichier(c.file), text: c.text ?? texteDuChapitre(abbr, nn, lecteur).texte.trim() }
}

/** Les extractions Source/ sans chapitre au lecteur `lecteur` : sans elles, `chapterFile` rend null pour TOUT
 *  chapitre et chaque catalogue se rendrait VIDE. */
const extractionsVides = (lecteur) => BOOKS.filter(([abbr]) => lecteur.chapitres(livreDuSigle(abbr).id).length === 0)

/**
 * Chaque catalogue rendu au lecteur du Source `lecteur` (`LecteurDesFolios`, `lieux.mjs`), le disque par
 * défaut, avec sa ligne de journal. LÈVE sur une extraction Source/ absente, avant le moindre rendu.
 */
function rendu(lecteur = LECTEUR_DU_DISQUE) {
  const dirsVides = extractionsVides(lecteur)
  if (dirsVides.length)
    throw new Error([
      `build-catalogs — ${dirsVides.length} extraction(s) Source/ absente(s) ou vide(s) : aucun catalogue écrit.`,
      ...dirsVides.map(([abbr, dir]) => `  ${abbr} → ${dir}`),
    ].join('\n'))
  return CATALOGUES.map((dom) => {
    const parts = [], refs = [], missing = []
    for (const [abbr, chaps] of livresDeCatalogue(dom.id)) for (const spec of chaps) {
      const { ch: nn, from, to, title } = spec
      const c = chapitreDuCatalogue(abbr, nn, from ? { from, to } : undefined, lecteur)
      if (!c) { missing.push(`${abbr} ${nn}`); continue }
      refs.push(`\`${abbr} ${nn}\``)
      parts.push(`\n\n## [${abbr} ${nn}] ${title ?? c.title}\n\n${c.text}`)
    }
    const header = `# Atlas RAW — Catalogue : ${dom.titre}\n\n` +
      `> **Catalogue mécanique RAW**, consolidé verbatim depuis la source **Marker** (propre, tables intactes)\n` +
      `> des livres autorisés. Système & règles : voir [\`${dom.rules}\`](${dom.rules}).\n>\n` +
      `> **Chapitres source :** ${refs.join(' · ')}.\n\n---\n`
    const path = cheminDeCatalogue(dom)
    const body = header + parts.join('\n') + '\n'
    const log = `${dom.file} : ${refs.length} ch., ${Math.round(body.length / 1024)} Ko${missing.length ? ' · MANQUE ' + missing.join(', ') : ''}`
    return { path, body, log }
  })
}

/** Contrat `rendre()` de `GENERATORS` (scripts/docs/build-all.mjs) : chaque catalogue → son texte, sans écrire, au
 *  lecteur du Source `lecteur` (`rendu`). */
export function rendre(lecteur) {
  return new Map(rendu(lecteur).map(({ path, body }) => [path, body]))
}

/** Les catalogues rendus au lecteur du Source `lecteur` (`rendu`), keyés par chemin RELATIF à l'Atlas
 *  (`<coeur>/catalogue-*.md`) : la source de catalogues par défaut de `pagesDeLAtlasRendues`. */
export const cataloguesRendus = (lecteur) => new Map([...rendre(lecteur)].map(([chemin, texte]) => [chemin.slice(RAWDIR.length + 1), texte]))

/**
 * Les pages de l'Atlas `rawDir` que `options.classes` accepte, chacune avec son `texte` : les pages
 * au disque (`pagesDeLAtlas`), sauf les catalogues, pris à la source `catalogues` (fonction qui rend
 * chemin relatif à l'Atlas → texte), jamais au disque.
 */
export function pagesDeLAtlasRendues(rawDir, options, catalogues = cataloguesRendus, rendus = new Map()) {
  const autres = options.classes.filter((c) => c !== 'catalogue')
  const pages = (autres.length ? pagesDeLAtlas(rawDir, { ...options, classes: autres }) : [])
    .filter((p) => !rendus.has(p.relatif))
    .map((p) => ({ ...p, texte: readText(p.chemin) }))
  for (const [relatif, texte] of rendus) {
    const nom = relatif.slice(relatif.lastIndexOf('/') + 1)
    const classe = classeDePage(nom)
    if (options.classes.includes(classe)) pages.push({ relatif, nom, chemin: join(rawDir, relatif), coeur: relatif.includes('/') ? relatif.split('/')[0] : null, classe, texte })
  }
  if (autres.length === options.classes.length) return pages
  for (const [relatif, texte] of catalogues()) {
    const coupe = relatif.lastIndexOf('/')
    pages.push({ coeur: relatif.slice(0, coupe), nom: relatif.slice(coupe + 1), relatif, chemin: join(rawDir, relatif), classe: 'catalogue', texte })
  }
  return pages.sort((a, b) => (a.relatif < b.relatif ? -1 : a.relatif > b.relatif ? 1 : 0))
}

export function* produire() {
  exigerRacineAtlas()
  let catalogues
  try {
    catalogues = rendu()
  } catch (e) {
    console.error(String(e?.message ?? e))
    process.exit(1)
  }
  for (const { path, body } of catalogues)
    yield {
      out: body,
      path,
      staleMsg: `build-catalogs — ${path} est PÉRIMÉ (chapitre source ou registre des catalogues changé).`,
      rerunMsg: '  → relancer `npm run raw:catalogs` (dérivé jamais commité, #2203).',
    }
  console.log(catalogues.map((c) => c.log).join('\n'))
}

if (import.meta.main) await lancerDepuisCLI(import.meta, produire)
