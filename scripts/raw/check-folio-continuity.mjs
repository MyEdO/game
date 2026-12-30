// Garde de continuité des folios extraits (#397, item conditionnel du DoD « garde de complétude
// d'ancres si exprimable »). Chaque fichier `.md` de `Source/**` porte des ancres
// `<span id="page-N-0" data-folio="M"></span>` posées par l'extraction Marker. Le défaut #397
// (folios 235-236 sans ancre dans LDB 46) était INVISIBLE : rien ne vérifiait la CONTINUITÉ de la
// séquence des `data-folio`. Dans un fichier donné, la séquence doit être STRICTEMENT CROISSANTE
// ET CONSÉCUTIVE (delta 1) — tout delta ≠ 1 est un saut : une ou plusieurs pages n'ont reçu aucune
// ancre lors de l'extraction. La séquence seule est AVEUGLE aux frontières de fichier : trois volets
// au niveau du LIVRE, sur les fichiers-chapitre (index exclu), le complètent (#5451, cf. `scanBookDir`) :
// `kind:'jonction'` (un folio manquant ENTRE deux chapitres : VDM 15, folio 224), `kind:'doublon'`
// (un folio ancré dans deux chapitres, dont l'ANTÉRIEUR n'ouvre aucun contenu) et `kind:'ligne1'`
// (l'en-tête `*Pages PDF a[-b]*` ne borne pas exactement les pages ancrées).
// SECONDE PASSE sur le même parcours (#1457) : une séquence peut être parfaitement consécutive et
// la page tout de même PERDUE — deux ancres adjacentes sans un octet utile entre elles (LDB 08,
// folios 88/89 collés : la carrière de Juriste manque). Cf. `emptyFolioAnchorsInText` et ses DEUX
// stocks nominatifs triés au PDF (`empty-folios-perdues-stock.json`, `empty-folios-benignes-stock.json`,
// générés par `lib/empty-folios-stock.mjs`).
// Passe 1 SANS stock (#4397, #5451) : tout site mesuré est une régression nominative
// (`<chapitre extrait> :: <ABBR NN> …`, folios du PDF, suivie du geste) et la sortie est non nulle.
// Re-run : node scripts/raw/check-folio-continuity.mjs
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { BOOKS, NOTE_DE_PAGE_PARTAGEE, livreDuDossier } from './_lib.mjs'
import { LECTEUR_DU_DISQUE } from '../source/lieux.mjs'
// Cet instrument juge la FORME de tout ce qui est servi, l'index COMPRIS : son stock le nomme sous
// son numéro d'extraction (`AA 0 folio -2`). D'où `estNomDExtraction` / `numeroDExtraction`, et non
// le prédicat de CHAPITRE. Les volets ENTRE fichiers, eux, ne lisent que les chapitres (`numeroDuFichier`).
import { estNomDExtraction, ligne1DePlage, numeroDExtraction, numeroDuFichier, plageDeLigne1 } from '../../src/data/schemas/source/decoupe/chapitre.ts'
import { cleDeSite, sitesEnEntrees } from '../guards/lib/stock.mjs'
import { lireEntreesDeSite } from '../guards/lib/stockDeSites.mjs'
import { exigerRacineAtlas } from './lib/entree-atlas.mjs'

const ICI = dirname(fileURLToPath(import.meta.url))
export const EMPTY_PERDUES_PATH = join(ICI, 'empty-folios-perdues-stock.json')
export const EMPTY_BENIGNES_PATH = join(ICI, 'empty-folios-benignes-stock.json')
// Ancre de page complète : `page` = K + 1 (id `page-K-0`, K compté depuis 0), `folio` = folio imprimé.
const ANCRE_DE_PAGE_RE = /<span[^>]*\bid="page-(\d+)-0"[^>]*\bdata-folio="(-?\d+)"[^>]*>\s*<\/span>/g

// Retourne les sauts de la séquence de `data-folio` d'un texte (PUR, aucun accès fichier) :
// `[{ from, to, delta }]` pour chaque paire consécutive dont le delta ≠ 1 (saut ou régression).
export function folioGapsInText(text) {
  const re = /data-folio="(\d+)"/g
  const folios = []
  let m
  while ((m = re.exec(text))) folios.push(Number(m[1]))
  const gaps = []
  for (let i = 1; i < folios.length; i++) {
    const delta = folios[i] - folios[i - 1]
    if (delta !== 1) gaps.push({ from: folios[i - 1], to: folios[i], delta })
  }
  return gaps
}

// Fichiers-chapitre `NN - *.md` du dossier d'un livre du registre (`livreDuDossier`), lus par `lecteur`
// (`lieux.mjs`), dans l'ordre du listage, avec leur texte. HELPER de lecture partagé par les deux passes de
// l'instrument (folios ET ancres sans contenu) : chacune l'appelle pour son propre compte, le corpus est donc lu
// DEUX fois par exécution du CLI (312 fichiers, coût mesuré négligeable devant la CI). Dossier d'aucun livre → Map
// vide (hors sujet). @param {string} dir @param {import('../source/lieux.mjs').LecteurDesFolios} [lecteur] @returns {Map<string, string>}
export function chapterTexts(dir, lecteur = LECTEUR_DU_DISQUE) {
  const livre = livreDuDossier(dir)
  return new Map((livre ? lecteur.textes(livre.id) : []).filter(({ fichier }) => estNomDExtraction(fichier)).map(({ fichier, texte }) => [fichier, texte]))
}

/** Fichiers-CHAPITRE (index exclu, `numeroDuFichier`) dans l'ordre de leurs numéros, chacun avec ses
 *  ancres de page `{ page, folio, debut, fin }` dans l'ordre du texte (PUR). */
function chapitresAncres(texts) {
  return [...texts]
    .filter(([file]) => numeroDuFichier(file) != null)
    .sort(([a], [b]) => numeroDuFichier(a) - numeroDuFichier(b))
    .map(([file, text]) => ({
      file,
      text,
      ancres: [...text.matchAll(new RegExp(ANCRE_DE_PAGE_RE))]
        .map((m) => ({ page: Number(m[1]) + 1, folio: Number(m[2]), debut: m.index, fin: m.index + m[0].length })),
    }))
}

/** L'ancre ouvre-t-elle un contenu (texte ou titre) avant l'ancre suivante du fichier (PUR) ? Un
 *  fichier BOUCHON, qui porte la note de page partagée (`NOTE_DE_PAGE_PARTAGEE`), n'en ouvre aucun. */
export function ancreOuvreUnContenu(text, ancre) {
  if (NOTE_DE_PAGE_PARTAGEE.test(text)) return false
  const re = new RegExp(ANCHOR_SPAN_RE)
  re.lastIndex = ancre.fin
  const suivante = re.exec(text)
  return text.slice(ancre.fin, suivante ? suivante.index : text.length).replace(BLANKS_RE, '') !== ''
}

// Balaie un dossier de livre (fichiers `NN - *.md`) → `[{ abbr, nn, file, fichier, ref, kind, … }]`.
// `ref` = le chapitre cité (`ABBR NN`) ; `fichier` = le CHEMIN du chapitre extrait depuis la racine du
// dépôt (`Source/<livre>/NN - X.md`, POSIX), même nom que `scanEmptyFoliosInBook#fichier`. Quatre familles :
//   `kind:'saut'`     — trou ENTRE deux ancres du fichier (`folioGapsInText`, index compris) ;
//   `kind:'jonction'` — le 1er folio d'un chapitre dépasse de plus de 1 le plus grand folio ancré par
//                       TOUS les chapitres précédents du livre : trou à la frontière de deux fichiers ;
//   `kind:'doublon'`  — un folio ancré dans deux chapitres, et l'ancre de l'ANTÉRIEUR n'ouvre aucun
//                       contenu (`ancreOuvreUnContenu`) ; une page réellement partagée, texte des deux
//                       côtés, est légitime (le split Marker suit les titres, pas les pages) ;
//   `kind:'ligne1'`   — l'en-tête `*Pages PDF a[-b]*` d'un chapitre ancré ne vaut pas exactement la plus
//                       petite et la plus grande page ancrée.
// Le dossier se lit par `lecteur` (`chapterTexts`).
export function scanBookDir(abbr, dir, lecteur = LECTEUR_DU_DISQUE) {
  const racine = String(dir).split('\\').join('/').replace(/\/$/, '')
  const texts = chapterTexts(dir, lecteur)
  const site = (file) => {
    const nn = numeroDExtraction(file)
    return { abbr, nn, file, fichier: `${racine}/${file}`, ref: `${abbr} ${nn}` }
  }
  const out = []
  for (const [file, text] of texts) for (const gap of folioGapsInText(text)) out.push({ ...site(file), ...gap, kind: 'saut' })
  let plusGrand = null
  const porteurs = new Map()
  for (const ch of chapitresAncres(texts)) {
    if (!ch.ancres.length) continue
    const premier = ch.ancres[0].folio
    if (plusGrand !== null && premier > plusGrand + 1) out.push({ ...site(ch.file), kind: 'jonction', from: plusGrand, to: premier })
    plusGrand = Math.max(plusGrand ?? premier, ...ch.ancres.map((a) => a.folio))
    for (const folio of new Set(ch.ancres.map((a) => a.folio))) {
      const avant = porteurs.get(folio)
      if (avant && !ancreOuvreUnContenu(avant.text, avant.ancre)) {
        const line = avant.text.slice(0, avant.ancre.debut).split('\n').length
        out.push({ ...site(avant.file), kind: 'doublon', folio, line, suivant: site(ch.file).ref, bouchon: NOTE_DE_PAGE_PARTAGEE.test(avant.text) })
      }
    }
    for (const ancre of ch.ancres) porteurs.set(ancre.folio, { file: ch.file, text: ch.text, ancre })
    const ligne1 = ch.text.split('\n')[0] || ''
    const plage = plageDeLigne1(ligne1)
    const pages = ch.ancres.map((a) => a.page)
    const [lo, hi] = [Math.min(...pages), Math.max(...pages)]
    if (plage && (plage.page !== lo || plage.pageFin !== hi)) out.push({ ...site(ch.file), kind: 'ligne1', ligne1: ligne1.trim(), attendue: ligne1DePlage(lo, hi) })
  }
  return out
}

const pagesEnTexte = (de, a) => (de === a ? `le folio ${de}` : `les folios ${de}–${a}`)

/** Sites mesurés → régressions nominatives, une par site : `<chapitre extrait> :: <ABBR NN> …`, ce qui
 *  manque et le GESTE. Liste non vide = sortie non nulle (`reportGaps`). */
export const regressionsDeFolios = (sites) => sites.map((g) => {
  const quoi = {
    saut: () => `${g.from}→${g.to} — folio ${g.from} → ${g.to} (Δ${g.delta}) : ré-extraire ${pagesEnTexte(g.from + 1, g.to - 1)}`,
    jonction: () => `${g.from}→${g.to} — 1er folio ${g.to}, quand les chapitres précédents s'arrêtent au folio ${g.from} : ré-extraire ${pagesEnTexte(g.from + 1, g.to - 1)}`,
    doublon: () => `folio ${g.folio} l.${g.line} — aussi ancré en ${g.suivant}, et l'ancre n'ouvre ici aucun contenu : la page vit en ${g.suivant}, ${g.bouchon ? 'supprimer ce bouchon de page partagée' : 'retirer l\'ancre de ce chapitre'}`,
    ligne1: () => `ligne 1 — « ${g.ligne1} » ne borne pas les pages ancrées : écrire « ${g.attendue} », et la même plage à la liste de découpe du livre s'il en a une`,
  }[g.kind]()
  return `${g.fichier} :: ${g.ref} ${quoi}`
})

/** Balaie tous les livres de `books` (BOOKS par défaut), lus par `lecteur` → sites de folios agrégés.
 *  @param {[string, string][]} [books] @param {import('../source/lieux.mjs').LecteurDesFolios} [lecteur] */
export function scanAllBooks(books = BOOKS, lecteur = LECTEUR_DU_DISQUE) {
  const out = []
  for (const [abbr, dir] of books) out.push(...scanBookDir(abbr, dir, lecteur))
  return out
}

// ---------- passe 2 : ancre SANS CONTENU (#1457) ----------
// La séquence peut être parfaitement consécutive et la PAGE tout de même perdue : deux ancres
// `data-folio` ADJACENTES sans un octet utile entre elles (87→88→89, delta 1 partout, mais la page
// 88 n'a aucun texte). C'est la vérité citable de `Source/` qui manque, invisible à la passe 1.
// Contenu UTILE = tout ce qui n'est ni une ancre, ni un blanc (espaces, sauts, insécables, largeur
// nulle) : le stock mesuré montre que la perte se présente aussi bien collée (LDB 08, 0 octet) que
// séparée par des blancs seuls.
// PÉRIMÈTRE : seules les PAIRES d'ancres d'un MÊME fichier sont jugées ici. La dernière ancre d'un
// chapitre, quand le chapitre suivant ancre le même folio, est jugée par la passe 1 (`kind:'doublon'`).
// ANGLE MORT vrai : la dernière ancre du DERNIER fichier de son livre, sans
// repreneur possible — AA folio 144, ZI folio 144, MDG folio 160, mesurés SANS contenu utile au PDF
// (cf. le test qui les nomme). Toute fin de livre qui deviendrait porteuse échapperait à la garde.
// `\s` couvre deja insecables et BOM en JS ; la largeur nulle U+200B, non.
const BLANKS_RE = /[\s\u200B]+/g
const ANCHOR_SPAN_RE = /<span[^>]*data-folio="(-?\d+)"[^>]*>\s*<\/span>/g

/** `[{ folio, line }]` : folios dont la page n'a AUCUN contenu utile dans le texte (PUR). */
export function emptyFolioAnchorsInText(text) {
  const anchors = [...text.matchAll(new RegExp(ANCHOR_SPAN_RE))]
  const out = []
  for (let i = 1; i < anchors.length; i++) {
    const prev = anchors[i - 1]
    const between = text.slice(prev.index + prev[0].length, anchors[i].index)
    if (between.replace(BLANKS_RE, '') !== '') continue
    out.push({
      folio: Number(prev[1]),
      line: text.slice(0, prev.index).split('\n').length,
    })
  }
  return out
}

/** Balaie un dossier de livre, lu par `lecteur` (`chapterTexts`) → `[{ abbr, nn, file, fichier, ref, folio, line }]`.
 *  `fichier` = le CHEMIN du chapitre extrait depuis la racine du dépôt (`Source/<livre>/NN - X.md`, POSIX) — même
 *  nom que `scanBookDir#fichier`, le seul que le stock et la porte de plage partagent. */
export function scanEmptyFoliosInBook(abbr, dir, lecteur = LECTEUR_DU_DISQUE) {
  const racine = String(dir).split('\\').join('/').replace(/\/$/, '')
  const out = []
  for (const [file, text] of chapterTexts(dir, lecteur)) {
    const nn = numeroDExtraction(file)
    for (const e of emptyFolioAnchorsInText(text)) {
      out.push({ abbr, nn, file, fichier: `${racine}/${file}`, ref: `${abbr} ${nn}`, ...e })
    }
  }
  return out
}

/** Balaie tous les livres de `books` (BOOKS par défaut), lus par `lecteur` → ancres sans contenu agrégées.
 *  @param {[string, string][]} [books] @param {import('../source/lieux.mjs').LecteurDesFolios} [lecteur] */
export function scanAllEmptyFolios(books = BOOKS, lecteur = LECTEUR_DU_DISQUE) {
  const out = []
  for (const [abbr, dir] of books) out.push(...scanEmptyFoliosInBook(abbr, dir, lecteur))
  return out
}

/** Le SITE d'une ancre sans contenu, seule écriture de sa réf : le LIEU est le chapitre extrait, le
 *  FAIT est le folio (`<ABBR NN> folio <F>`).
 * @param {import('../guards/lib/stock.mjs').Site & { folio: number }} ancre
 * @returns {import('../guards/lib/stock.mjs').Site}
 */
export const siteDAncreVide = (ancre) => ({ fichier: ancre.fichier, ref: `${ancre.ref} folio ${ancre.folio}` })

/** Ancres sans contenu MESURÉES → entrées de site (`sitesEnEntrees`, définition unique de
 *  `guards/lib/stock.mjs`) : la clé `cleDeSite` se CALCULE, elle ne se grave pas. La `line` suit
 *  l'entrée hors clé, pour l'affichage seul : elle dérive. */
export const entreesDAncresVides = (vides) => sitesEnEntrees(vides.map((a) => ({ ...siteDAncreVide(a), line: a.line })))

/**
 * Seuil de caractères utiles au-dessus duquel la page PDF est jugée PORTEUSE de texte : c'est LUI qui
 * partage `perdues` de `benignes`, et il n'en existe pas d'autre écriture. Mesuré sur le corpus
 * (rapport de `lib/empty-folios-stock.mjs`) : les pages bénignes plafonnent bas (titre courant
 * + légende, la plus haute à 114), les pages perdues sont des pages de prose (la plus basse à 263).
 * IL VIT ICI, chez la GARDE, et pas chez l'instrument qui trie au PDF : le sens de l'import est
 * garde ← instrument, et le retourner fermerait un cycle ESM (l'instrument importe déjà la garde) et
 * ferait charger à la garde CI le module d'extraction PDF (`anchor-fill.mjs`), alors que son contrat
 * est de ne lire que les JSON committés.
 * Il ne vit SURTOUT pas dans la donnée : une copie `"seuil"` au stock se relèverait dans le MÊME
 * geste que le reclassement qu'elle doit dénoncer.
 */
export const SEUIL_UTILE = 200

/** Les DEUX stocks d'ancres sans contenu, lus sur le disque (`{ perdues, benignes }`). */
export const lireStocksAncresVides = () => ({
  perdues: lireEntreesDeSite(EMPTY_PERDUES_PATH),
  benignes: lireEntreesDeSite(EMPTY_BENIGNES_PATH),
})

// Confronte les ancres sans contenu MESURÉES aux DEUX stocks triés
// (`empty-folios-perdues-stock.json`, `empty-folios-benignes-stock.json` — tri fait par la mesure PDF
// de `lib/empty-folios-stock.mjs`, jamais à la main). Quatre anomalies : `inconnues` (mesurée, absente
// des stocks — à trier au PDF), `restituees` (page perdue revenue au `.md` → l'entrée se SUPPRIME, le
// stock décroît), `benignesDisparues` (l'ancre bénigne n'est plus adjacente à du vide → entrée
// périmée), et `malClassees` : le `pdfChars` porté par l'entrée ne s'accorde pas à sa classe au regard
// de `SEUIL_UTILE` (perdue ⇔ `pdfChars > seuil`). Sans ce dernier volet, déplacer une entrée de
// `perdues` vers `benignes` — ou regarnir le stock avec un `--seuil` complaisant — ferait baisser le
// compte des PERDUES sans un mot. Le seuil est unique et vit au code (`SEUIL_UTILE`, ci-dessus) : la
// garde ne lit aucun seuil de la DONNÉE, qu'un même geste aurait relevé avec le classement qu'il doit
// dénoncer.
// Une entrée dont le `pdfChars` n'est pas un nombre est INAUDITABLE, donc mal classée : c'est le même
// contournement par une autre porte.
// CE QUE LA CI NE REJOUE PAS : l'observé de la CLASSE. Aucun PDF n'est suivi par le dépôt
// (`git ls-files "*.pdf"` = 0), donc `pdfChars` est une mesure TRANSPORTÉE, faite une fois au PDF par
// le générateur ; la garde ne la vérifie QUE contre `SEUIL_UTILE`. Ce que la CI tient : la présence
// (`inconnues`/`restituees`/`benignesDisparues`) et la cohérence classe↔mesure.
// La restitution des entrées encore au stock (les folios ≤ 1, tous dans `00 - Index.md` : pages de
// garde et sommaires) est prioritée à #1622.
export function assertEmptyFoliosAgainstStock(measured, stock) {
  const mesurees = entreesDAncresVides(measured)
  const byKey = new Map(mesurees.map((e) => [cleDeSite(e), e]))
  const known = new Map()
  for (const cls of ['perdues', 'benignes']) for (const e of stock[cls] ?? []) known.set(cleDeSite(e), { cls, e })
  const inconnues = mesurees.filter((e) => !known.has(cleDeSite(e)))
  const restituees = []
  const benignesDisparues = []
  const malClassees = []
  for (const [key, { cls, e }] of known) {
    const auditable = typeof e.pdfChars === 'number'
    if (!auditable || (e.pdfChars > SEUIL_UTILE) !== (cls === 'perdues')) malClassees.push({ ...e, cls, seuil: SEUIL_UTILE })
    if (byKey.has(key)) continue
    ;(cls === 'perdues' ? restituees : benignesDisparues).push(e)
  }
  return { inconnues, restituees, benignesDisparues, malClassees }
}

/** Passe 1 — continuité des folios des livres lus par `lecteur`, sans stock (#4397, #5451). Retourne `true` si anomalie. */
export function reportGaps(books = BOOKS, lecteur = LECTEUR_DU_DISQUE) {
  const sites = scanAllBooks(books, lecteur)
  const parFamille = ['saut', 'jonction', 'doublon', 'ligne1'].map((k) => `${k} ${sites.filter((g) => g.kind === k).length}`).join(', ')
  console.log(`continuité des folios : ${sites.length} site(s) sur ${new Set(sites.map((g) => g.ref)).size} chapitre(s)-réf (${parFamille})`)
  const regressions = regressionsDeFolios(sites)
  if (!regressions.length) {
    console.log('OK — folios continus.')
    return false
  }
  console.log('RÉGRESSION — chaque site porte son geste :')
  for (const r of regressions) console.log(`  ${r}`)
  return true
}

// Passe 2 — ancres sans contenu (stock nominatif trié). Retourne `true` si anomalie.
function reportEmptyFolios() {
  const measured = scanAllEmptyFolios()
  const stock = lireStocksAncresVides()
  const { inconnues, restituees, benignesDisparues, malClassees } = assertEmptyFoliosAgainstStock(measured, stock)
  const perdues = stock.perdues

  console.log(`ancres sans contenu (page vide entre deux ancres) : ${measured.length} mesurée(s) — stock : ${perdues.length} PERDUE(s) au PDF, ${stock.benignes.length} bénigne(s)`)
  const situe = (e) => `${e.ref} (${e.fichier})${e.line ? ` l.${e.line}` : ''}`

  if (inconnues.length) {
    console.log('RÉGRESSION — ancre sans contenu ABSENTE du stock (à trier au PDF : npx tsx scripts/guards/lib/regenStock.mts scripts/raw/lib/empty-folios-stock.mjs) :')
    for (const e of inconnues) console.log(`  ${situe(e)}`)
  }
  if (restituees.length) {
    console.log('Stock PÉRIMÉ — page restituée dans le .md : SUPPRIMER l\'entrée de empty-folios-perdues-stock.json :')
    for (const e of restituees) console.log(`  ${situe(e)}`)
  }
  if (benignesDisparues.length) {
    console.log('Stock PÉRIMÉ — entrée bénigne sans mesure correspondante : SUPPRIMER de empty-folios-benignes-stock.json :')
    for (const e of benignesDisparues) console.log(`  ${situe(e)}`)
  }
  if (malClassees.length) {
    console.log(`Stock INCOHÉRENT — classement démenti par le pdfChars mesuré (seuil ${SEUIL_UTILE}, check-folio-continuity.mjs) :`)
    for (const e of malClassees) console.log(`  ${situe(e)} — classée ${e.cls}, ${e.pdfChars} car. utiles au PDF`)
  }
  if (!inconnues.length && !restituees.length && !benignesDisparues.length && !malClassees.length) {
    console.log('OK — stock aligné, aucune régression.')
    return false
  }
  return true
}

function main() {
  const koGaps = reportGaps()
  const koEmpty = reportEmptyFolios()
  if (koGaps || koEmpty) process.exitCode = 1
}

if (import.meta.main) {
  exigerRacineAtlas()
  main()
}
