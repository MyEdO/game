// Garde de cohérence des lignes citées par le CODE (suite #434/#487, prévention).
// `check-refs.mjs` borne les réfs des DOCS (docs/raw) ; rien ne couvrait celles du CODE — vécu :
// `<ABRÉV> NN l.X` dont X dépasse la dernière ligne du chapitre. Ici : pour chaque réf `<ABRÉV> NN l.X[-Y|+n…]`
// des CITANTS (`RACINES_CITANTES`, `lib/fichiersCitants.mjs`, hors ignorés de git), résout le
// chapitre au lecteur reçu (`texteDuChapitre`, _lib.mjs)
// et signale la réf dont la borne haute dépasse le nombre de lignes du chapitre, OU dont le chapitre
// est introuvable. Regex de réfs RÉUTILISÉE (`refRe`/`ancresDuSuffixe`/`borneHaute`/`bookOf`) — jamais réécrite.
// Cliquet NOMINATIF (`scripts/raw/dead-code-refs-stock.json`, écart calculé par `ecartDuVolet` de
// `scripts/guards/lib/stock.mjs`) : une ENTRÉE par site, et les deux
// sens échouent — un site NEUF est une régression à corriger ou à déclarer, une entrée dont le site
// a disparu est une dette SOLDÉE à retirer. Un nombre relevé dans un fichier de compte est net 0 à la
// porte de plage ; une entrée ajoutée est une croissance qui se déclare (`stocksNominatifs.mjs`).
// DEUXIÈME contrôle, même parcours (#1457 G1) : la ligne citée doit être NON VIDE. Une réf dans les
// bornes peut pointer sur du blanc après une ré-extraction / une restitution de folio (vécu : le folio
// 88 de LDB 08 a décalé la fin du chapitre de +44 lignes, 7 réfs committées tombées sur du vide ou sur
// un autre paragraphe). Stock PROPRE (`scripts/raw/empty-line-code-refs-stock.json`, même écart) pour
// que l'un des deux contrôles ne dilue pas la tolérance de l'autre.
// TROISIÈME contrôle, sans stock (#3129) : une phrase du livre que le citant met entre guillemets contre sa réf ou son
// groupe de réfs (`« … » (<ABRÉV> NN l.X ; <ABRÉV> NN l.Y)`, `« … », <ABRÉV> NN l.X`, `<ABRÉV> NN l.X : « … »`), d'une
// ligne à l'autre d'un commentaire compris, se lit à une ligne citée, ou à un titre qui la coiffe. Angles morts, où la
// réf se juge à la lecture : une réf sans phrase citée ; une phrase de moins de trois mots, entre guillemets droits ou
// anglais, ou que le chapitre n'écrit nulle part à la lettre ; une phrase et sa réf que sépare un mot, un point ou un
// point-virgule ; une phrase coupée par un saut de ligne dans un commentaire `#`.
// Les deux stocks sont soldés (#583, #1898). Soldé, le stock est un fichier ABSENT, lu comme zéro entrée
// (`lireEntreesDeSite`) : tolérance ZÉRO. Il se régénère par
// `npx tsx scripts/guards/lib/regenStock.mts scripts/raw/check-code-refs.mjs` ; un site différé y entre
// par `--lot <#N>`, et un solde total retire le fichier.
// Re-run : node scripts/raw/check-code-refs.mjs (npm run raw:check-code-refs).
import { readFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { refRe, ancresDuSuffixe, ancresVides, borneHaute, texteDuChapitre, bookOf, normalize, ELLIPSIS_SENTINEL } from './_lib.mjs'
import { LECTEUR_DU_DISQUE } from '../source/lieux.mjs'
import { ecartDuVolet } from '../guards/lib/stock.mjs'
import { SOUS_LOT, lireEntreesDeSite } from '../guards/lib/stockDeSites.mjs'
import { RACINES_CITANTES, fichiersCitants } from './lib/fichiersCitants.mjs'
import { exigerRacineAtlas } from './lib/entree-atlas.mjs'
import { allOccurrences, lineIndex, offsetToLine, porterLaLigne } from './reanchor.mjs'

export const STOCK_PATH = join(dirname(fileURLToPath(import.meta.url)), 'dead-code-refs-stock.json')
export const EMPTY_LINE_STOCK_PATH = join(dirname(fileURLToPath(import.meta.url)), 'empty-line-code-refs-stock.json')

// Réfs `<ABRÉV> NN l.X…` d'une ligne, tous livres — `{ abbr, nn, hi, ancres }` (`borneHaute`
// pour la borne du chapitre, `ancresDuSuffixe` pour ce qui est cité). Réfs de livre entier (sans numéro de chapitre) = hors sujet (aucun fichier à borner).
// Miroir de `refsInLine` de check-refs.mjs, même graphie unique `refRe` (_lib.mjs).
function* refsInLine(ln) {
  const re = refRe()
  let m
  while ((m = re.exec(ln))) {
    const nn = m[2]
    if (nn == null) continue
    const abbr = bookOf(m[1].replace(/\s+/g, ' ').trim())
    if (!abbr) continue
    yield { abbr, nn, hi: borneHaute(m[3], m[4]), ancres: ancresDuSuffixe(m[3], m[4]) }
  }
}

/** Le chapitre `(abbr, nn)` au lecteur `lecteur` : le nom de son fichier et ses lignes, ou `null` ; une coupe de
 *  lignes par chapitre lu (`texteDuChapitre` rend le même objet pour le même lecteur). */
function lignesDuLecteur(lecteur) {
  const coupes = new Map()
  return (abbr, nn) => {
    const lu = texteDuChapitre(abbr, nn, lecteur)
    if (!lu) return null
    if (!coupes.has(lu)) coupes.set(lu, { file: lu.fichier, lignes: lu.texte.split('\n') })
    return coupes.get(lu)
  }
}

/** Parcourt `racines` (`RACINES_CITANTES` par défaut) et retourne les réfs mortes du code :
 *  `{ fichier, row, ref, abbr, nn, hi, kind, chapterLines?, chapterFile? }`.
 *  `kind` ∈ `out-of-bounds` (chapitre résolu, ligne hors borne) | `chapter-not-found` (chapitre absent).
 *  Le Source se lit au lecteur `lecteur` : celui du disque par défaut, celui de la porte sous test. */
export function scanDeadCodeRefs(racines = RACINES_CITANTES, lecteur = LECTEUR_DU_DISQUE) {
  const chapitreDe = lignesDuLecteur(lecteur)
  const dead = []
  for (const f of fichiersCitants(racines)) {
    const rel = f.split('\\').join('/')
    const lines = readFileSync(f, 'utf8').split('\n')
    lines.forEach((ln, i) => {
      for (const { abbr, nn, hi } of refsInLine(ln)) {
        const cf = chapitreDe(abbr, nn)
        const ref = `${abbr} ${Number(nn)} l.${hi}`
        if (!cf) {
          dead.push({ fichier: rel, row: i + 1, ref, abbr, nn, hi, kind: 'chapter-not-found' })
          continue
        }
        const chapterLines = cf.lignes.length
        if (hi > chapterLines) {
          dead.push({ fichier: rel, row: i + 1, ref, abbr, nn, hi, kind: 'out-of-bounds', chapterLines, chapterFile: cf.file })
        }
      }
    })
  }
  return dead
}

/** Parcourt `racines` et retourne les réfs dont la ligne (ou TOUTE la plage) citée est VIDE dans le
 *  chapitre résolu : `{ fichier, row, ref, abbr, nn, lo, hi, chapterFile }`. Une réf dans les bornes qui
 *  tombe sur du blanc ne cite RIEN — symptôme d'une dérive de lignes (ré-extraction, restitution de
 *  folio). Les réfs hors borne / à chapitre introuvable sont l'affaire de `scanDeadCodeRefs`. */
export function scanEmptyLineCodeRefs(racines = RACINES_CITANTES, lecteur = LECTEUR_DU_DISQUE) {
  const chapitreDe = lignesDuLecteur(lecteur)
  const vides = []
  for (const f of fichiersCitants(racines)) {
    const rel = f.split('\\').join('/')
    const lines = readFileSync(f, 'utf8').split('\n')
    lines.forEach((ln, i) => {
      for (const { abbr, nn, ancres } of refsInLine(ln)) {
        const cf = chapitreDe(abbr, nn)
        if (!cf) continue
        for (const [lo, hi] of ancresVides(cf.lignes, ancres)) {
          const ref = `${abbr} ${Number(nn)} l.${lo === hi ? lo : `${lo}-${hi}`}`
          vides.push({ fichier: rel, row: i + 1, ref, abbr, nn, lo, hi, chapterFile: cf.file })
        }
      }
    })
  }
  return vides
}

/** Le nombre de mots sous lequel une phrase citée est un mot du livre, que son chapitre écrit partout. */
const MOTS_D_UNE_PHRASE = 3
/** Ce qui sépare une phrase citée de la réf qui la suit, une réf de la suivante du même groupe, puis une réf de la phrase
 *  qu'elle annonce. */
const PUIS_LA_REF = /^[\s,*`]*[—–]?\s*\(?(?:(?:cf\.|voir)\s+)?`?$/
const PUIS_UNE_AUTRE_REF = /^`?\s*[,;/+]?\s*(?:et\s+)?`?$/
const PUIS_LA_PHRASE = /^`?\)?\s*[:—–]?\s*$/
/** Le saut de ligne d'un bloc de commentaire et la marque de la ligne suivante. */
const SUITE_DE_COMMENTAIRE = /\n[ \t]*(?:\*(?!\/)|\/\/+)/g
/** Un titre de chapitre extrait : `# …`, ou une ligne entière en gras, titre du plus bas niveau. */
const TITRE = /^(?:<span[^>]*><\/span>)?(?:(#+) |\*\*[^*]+\*\*:?$)/
const NIVEAU_DU_GRAS = 7

/** Les phrases citées du texte `texte` contre leurs réfs : `{ index, phrase, refs }`, `refs` réunissant le groupe de réfs
 *  qui les suit (`(LDB 14 l.3 ; MDG 58 l.27)`) et celui qui les annonce, continuations comprises : dans une suite de
 *  phrases et de réfs, la même réf suit l'une et annonce l'autre. PUR. */
function* phrasesCitees(texte) {
  if (!texte.includes('»')) return
  const refs = porterLaLigne(texte, () => ({ change: false })).sites.map(({ s }) => s).sort((a, b) => a.index - b.index)
  const entre = (de, a) => texte.slice(de.index + de.full.length, a)
  const groupe = (i, pas) => {
    let [de, a] = [i, i]
    const suit = (k) => refs[k] && refs[k + 1] && PUIS_UNE_AUTRE_REF.test(entre(refs[k], refs[k + 1].index))
    if (pas > 0) while (suit(a)) a++
    else while (suit(de - 1)) de--
    return refs.slice(de, a + 1)
  }
  for (const m of texte.matchAll(/«([^«»]+)»/g)) {
    const fin = m.index + m[0].length
    const apres = refs.findIndex((r) => r.index >= fin)
    const avant = refs.findLastIndex((r) => r.index < m.index)
    const lues = [
      ...(apres >= 0 && PUIS_LA_REF.test(texte.slice(fin, refs[apres].index)) ? groupe(apres, 1) : []),
      ...(avant >= 0 && PUIS_LA_PHRASE.test(entre(refs[avant], m.index)) ? groupe(avant, -1) : []),
    ]
    if (lues.length) yield { index: m.index, phrase: m[1], refs: lues }
  }
}

/** Parcourt `racines` et retourne les phrases citées qu'un chapitre de leurs réfs écrit, mais à aucune ligne citée :
 *  `{ fichier, row, ref, phrase, trouvees }`, `trouvees` étant les lignes qui la portent au chapitre de `ref`. */
export function scanPhrasesMalAncrees(racines = RACINES_CITANTES, lecteur = LECTEUR_DU_DISQUE) {
  const chapitreDe = lignesDuLecteur(lecteur)
  const mal = []
  for (const f of fichiersCitants(racines)) {
    const rel = f.split('\\').join('/')
    const texte = readFileSync(f, 'utf8')
    let debut = 0
    for (const bloc of texte.replace(SUITE_DE_COMMENTAIRE, (s) => ' '.repeat(s.length)).split('\n')) {
      for (const { index, phrase, refs } of phrasesCitees(bloc)) {
        const segments = normalize(phrase).split(ELLIPSIS_SENTINEL).map((s) => s.trim()).filter((s) => s.split(' ').length >= MOTS_D_UNE_PHRASE)
        const lues = refs.map((r) => ({ r, trouvees: segments.flatMap((s) => plagesDe(r, s, lecteur)) })).filter(({ trouvees }) => trouvees.length)
        if (!lues.length || lues.some(({ r, trouvees }) => porteUnePlage(r, trouvees, chapitreDe(r.abbr, r.ch).lignes))) continue
        const [{ r, trouvees }] = lues
        mal.push({ fichier: rel, row: texte.slice(0, debut + index).split('\n').length, ref: `${r.abbr} ${r.ch} l.${r.depart}${r.suffix ?? ''}`, phrase: phrase.replace(/\s+/g, ' ').trim(), trouvees: [...new Set(trouvees.map(([a]) => a))] })
      }
      debut += bloc.length + 1
    }
  }
  return mal
}

/** Les plages de lignes où le chapitre de la réf `r` écrit `segment`. */
function plagesDe({ abbr, ch }, segment, lecteur) {
  const index = lineIndex(abbr, ch, lecteur)
  return !index ? [] : allOccurrences(index.joined, segment)
    .map((i) => [offsetToLine(i, index.lineStartOffset), offsetToLine(i + segment.length - 1, index.lineStartOffset)])
}

/** Une des `trouvees` tombe-t-elle à une ligne que cite la réf `r`, ou à un titre qui la coiffe ? PUR. */
function porteUnePlage(r, trouvees, lignes) {
  const lues = ancresDuSuffixe(r.depart, r.suffix).flatMap(([lo, hi]) => [[lo, hi], ...titresDe(lignes, lo)])
  return trouvees.some(([a, b]) => lues.some(([lo, hi]) => a <= hi && b >= lo))
}

/** Les titres qui coiffent la ligne `l` de `lignes`, du plus proche au plus haut, chacun d'un niveau au-dessus du
 *  précédent, en plages d'une ligne. PUR. */
function titresDe(lignes, l) {
  const niveauDe = (ligne) => { const m = TITRE.exec(ligne ?? ''); return m && (m[1]?.length ?? NIVEAU_DU_GRAS) }
  const out = []
  let niveau = niveauDe(lignes[l - 1]) ?? Infinity
  for (let k = l - 2; k >= 0; k--) {
    const n = niveauDe(lignes[k])
    if (n && n < niveau) { out.push([k + 1, k + 1]); niveau = n }
  }
  return out
}

/** Les SITES de réfs du code : le fichier et la réf, rien d'autre (la mesure porte aussi la ligne, le
 *  livre, le chapitre et la cause, qui ne sont pas l'identité du site).
 * @param {readonly import('../guards/lib/stock.mjs').Site[]} refs
 * @returns {import('../guards/lib/stock.mjs').Site[]}
 */
export const sitesDeCode = (refs) => refs.map(({ fichier, ref }) => ({ fichier, ref }))

const QUOI = {
  mortes:
    'Réfs MORTES du CODE (`scripts/raw/check-code-refs.mjs`, #434 #487) : une réf `<ABRÉV> NN l.X[-Y|+n…]` ' +
    'des citants (`RACINES_CITANTES`, scripts/raw/lib/fichiersCitants.mjs) dont la borne haute dépasse le nombre de lignes du chapitre résolu, ou dont ' +
    'le chapitre est introuvable. Une ENTRÉE par SITE, clé `fichier :: ref :: occurrence` (régime #1711) ; ' +
    '`fichier` = le fichier citant, `ref` = la réf, borne haute comprise. Une entrée se solde ' +
    'en lisant le `Source/` et en réancrant la réf ; le fichier se régénère par ' +
    '`npx tsx scripts/guards/lib/regenStock.mts scripts/raw/check-code-refs.mjs`, et un solde total le retire.',
  vides:
    'Réfs du CODE sur une ligne VIDE (`scripts/raw/check-code-refs.mjs`, #1457) : une réf dans les bornes ' +
    'de son chapitre dont la ligne (ou toute la plage) citée est blanche. Une ENTRÉE par SITE, clé ' +
    '`fichier :: ref :: occurrence` (régime #1711) ; `fichier` = le fichier citant, `ref` = la ' +
    'réf. Une entrée se solde en lisant le `Source/` et en repointant la réf ; le fichier se régénère par ' +
    '`npx tsx scripts/guards/lib/regenStock.mts scripts/raw/check-code-refs.mjs`, et un solde total le retire.',
}

/** Les RÉGÉNÉRATIONS des deux stocks (`RegenerationDeStock`, `stockDeSites.mjs`), sur des réfs mortes
 *  et des réfs sur ligne vide (par défaut, celles des `RACINES_CITANTES`).
 * @returns {import('../guards/lib/stockDeSites.mjs').RegenerationDeStock[]}
 */
export const regenerations = (mortes = scanDeadCodeRefs(), vides = scanEmptyLineCodeRefs()) => [
  { chemin: STOCK_PATH, politique: SOUS_LOT, horsCollections: QUOI.mortes, collections: [{ nom: 'entrees', sites: sitesDeCode(mortes) }] },
  { chemin: EMPTY_LINE_STOCK_PATH, politique: SOUS_LOT, horsCollections: QUOI.vides, collections: [{ nom: 'entrees', sites: sitesDeCode(vides) }] },
]

function main() {
  const dead = scanDeadCodeRefs()
  const { neuves, perimees } = ecartDuVolet({
    sites: sitesDeCode(dead), stock: lireEntreesDeSite(STOCK_PATH), ou: 'dead-code-refs-stock.json',
  })

  console.log(`réfs de code mortes (ligne hors borne du chapitre, ou chapitre introuvable) : ${dead.length} site(s)`)

  if (neuves.length) {
    console.log('RÉGRESSION — site(s) de réf morte hors du stock :')
    for (const o of neuves) console.log(`  ${o}`)
  }
  if (perimees.length) {
    console.log('Entrée(s) SOLDÉE(s) (réfs réparées) :')
    for (const s of perimees) console.log(`  ${s}`)
  }
  if (neuves.length || perimees.length) {
    console.log('Détail (fichier:ligne — réf, cause) :')
    for (const d of dead) {
      const cause = d.kind === 'out-of-bounds' ? `${d.chapterFile} a ${d.chapterLines} lignes` : 'chapitre introuvable'
      console.log(`${d.fichier}:${d.row} — ${d.ref} (${cause})`)
    }
    process.exitCode = 1
  }

  const vides = scanEmptyLineCodeRefs()
  const { neuves: neuvesV, perimees: perimeesV } = ecartDuVolet({
    sites: sitesDeCode(vides), stock: lireEntreesDeSite(EMPTY_LINE_STOCK_PATH), ou: 'empty-line-code-refs-stock.json',
  })

  console.log(`réfs de code sur ligne VIDE (dans les bornes, mais la ligne citée est blanche) : ${vides.length} site(s)`)
  if (neuvesV.length) {
    console.log('RÉGRESSION — site(s) de réf sur ligne vide hors du stock :')
    for (const o of neuvesV) console.log(`  ${o}`)
  }
  if (perimeesV.length) {
    console.log('Entrée(s) SOLDÉE(s) (réfs repointées) :')
    for (const s of perimeesV) console.log(`  ${s}`)
  }
  if (neuvesV.length || perimeesV.length) {
    console.log('Détail (fichier:ligne — réf, chapitre) :')
    for (const v of vides) console.log(`${v.fichier}:${v.row} — ${v.ref} (${v.chapterFile} : ligne(s) blanche(s))`)
    process.exitCode = 1
  }

  const mal = scanPhrasesMalAncrees()
  console.log(`phrases du livre citées contre une ligne qui ne les porte pas : ${mal.length} site(s)`)
  for (const p of mal) {
    console.log(`  ${p.fichier}:${p.row} — ${p.ref} : « ${p.phrase} » se lit l.${p.trouvees.join(', l.')}`)
    process.exitCode = 1
  }

  if (!mal.length && !neuves.length && !perimees.length && !neuvesV.length && !perimeesV.length) console.log('OK — cliquets alignés, aucune régression.')
}

if (import.meta.main) {
  exigerRacineAtlas()
  main()
}
