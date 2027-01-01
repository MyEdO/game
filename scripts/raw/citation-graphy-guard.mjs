// Garde de graphie des citations RAW (#487, #585, #454 DoD, #1898).
// Dans les CITANTS (`RACINES_CITANTES`, `lib/fichiersCitants.mjs`), une réf au livre s'écrit
// `<ABRÉV> <chap> l.<ligne>` (AGENTS.md règle 1). Deux classes y lisent TOUTE ligne — commentaire en
// tête ou en fin de ligne de code, titre de test, chaîne affichée, champ JSON :
// - (a′) graphie chapitre-relative `NN-Nom l.X` (bancs : `citation-graphy-guard.test.mjs`) : INVISIBLE de
//   `refRe` (_lib.mjs — il exige le livre AVANT le numéro de chapitre), donc jamais comptée par
//   `reconcile.mjs`, jamais ré-ancrée. Zéro tolérance, PAS de stock ;
// - (k) SÉPARATEUR ÉTRANGER au suffixe de ligne (`SEPARATEUR_ETRANGER_RE`, _lib.mjs) : `l.651,710`, `l.417–422` —
//   le nombre qu'il porte n'est ni borné ni ré-ancré. Une liste s'écrit `/` (#1318), une plage `-`. Zéro
//   tolérance, PAS de stock ; lit aussi les fiches ;
// - (l) RÉF COUPÉE par un saut de ligne en tout point de la réf (`detecteRefCoupee`) : une réf tient sur UNE
//   ligne, sinon `refRe` ne la voit pas, et ni les bornes ni le ré-ancrage ne la lisent. Zéro tolérance, PAS de
//   stock ; lit aussi les fiches ;
// - (m) RÉF SANS SIGLE (`detecteSansSigle`) : `(NN l.X)`, `; NN l.X`, `Middenheim NN l.X` — ni les bornes ni le
//   ré-ancrage ne lisent une réf dont le livre n'est pas nommé par son sigle. Zéro tolérance, PAS de stock ; les fiches
//   gardent leurs continuations, que `reanchor.mjs` rattache ;
// - (j) réf au FOLIO `<ABRÉV> [<chap>] p.<folio>` (`refFolioRe`, _lib.mjs, chapitre présent ou non).
//   Invariant zéro ; cliquet NOMINATIF à double sens dans `graphy-stock.json`, qui ne porte que des
//   sites différés ; soldé, il est ABSENT, lu comme zéro entrée (`lireEntreesDeSite`). Les graphies
//   du folio que `refFolioRe` ne voit pas relèvent de #1912.
// - (n) numéro de chapitre autrement écrit que le nom du fichier de `Source/` (`LDB 5 l.X` pour `05 - …`) : une recherche
//   par chaîne ne trouve qu'une des deux graphies. Zéro tolérance, PAS de stock ; lit aussi les fiches.
// Les fiches `docs/raw/*.md` ont leurs classes propres (b/c/d/f/h/i) ; (b), (e), (g), (k), (l) et (n) lisent
// les deux corpus. Toute occurrence hors stock fait échouer le run avec la liste `fichier:ligne`.
// Re-run : node scripts/raw/citation-graphy-guard.mjs
import { tableTotale } from '../../src/lib/tableTotale.ts'
import { join, dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { fieldBlockMask } from './build-implemente.mjs'
import {
  BOOKS,
  SEPARATEUR_ETRANGER_RE,
  SUFFIXE_DE_LIGNE,
  allAbbrAlternation,
  bookOf,
  chapterFile,
  chapterBoundaryRiskFor,
  folioRange,
  pagesDeLAtlas,
  readText,
  refFolioRe,
  refFolioReDe,
  refRe,
  refReDe,
  REGISTRE_LIVRES,
} from './_lib.mjs'
import { porteDeTousLesProjets } from '../guards/lib/porteDesProjets.mjs'
import { ecartDuVolet } from '../guards/lib/stock.mjs'
import { LECTEUR_DU_DISQUE } from '../source/lieux.mjs'
import { EXTS_CITANTES, RACINES_CITANTES, fichiersCitants } from './lib/fichiersCitants.mjs'
import { SOUS_LOT, lireEntreesDeSite } from '../guards/lib/stockDeSites.mjs'
import { exigerRacineAtlas } from './lib/entree-atlas.mjs'

export const RAWDIR = 'docs/raw'
export const STOCK_PATH = join(dirname(fileURLToPath(import.meta.url)), 'graphy-stock.json')

// Acceptations DÉCLARÉES à la couture. Scans de fiche (a/b/c/e/f/g/h/i) : tout sauf les rapports
// générés et les épreuves de ré-ancrage, dont les graphies sont libres. Scan (d) « prose d'état d'implémentation » :
// les pages d'AUTEUR (index, conventions de sourcing) en sortent aussi — leurs réfs sont
// illustratives, pas de la prose d'état à juger.
export const CLASSES = ['fiche', 'catalogue', 'auteur']
export const CLASSES_PROSE = ['fiche', 'catalogue']

// (b) Réf de livre SANS chapitre : `<ABRÉV> l.<n>` — le chapitre manquant, ni `check-refs` ni
// `check-code-refs` n'ont de fichier à borner : la réf n'est jamais comptée. TOUS les livres de
// `BOOKS`, les livres de cœur compris : la graphie est UNE (`refRe`, _lib.mjs), la classe l'est aussi.
// Alternation DÉRIVÉE de `_lib.mjs` (#434 défaut 10 : une alternation écrite à la main ici se
// désynchronisait dès qu'un livre s'ajoutait à BOOKS). Les réfs irrésolues au `Source/` sont des
// entrées NOMINATIVES du stock, jamais une exclusion de classe.
export const BOOK_NO_CHAPTER_RE = () => new RegExp(`\\b(${allAbbrAlternation()}) l\\.\\d`, 'g')
// (c) Nom de FICHIER de chapitre en backticks entre le livre et les lignes : `` `NN - Titre.md` l.X ``
// (ex. `ADE II \`08 - Le theatre de la guerre.md\` l.89-131`) — invisible de `refRe` (numéro de
// chapitre attendu NU, pas un nom de fichier). Forme canonique : `<ABRÉV> NN l.X`.
export const BACKTICK_FILE_RE = () => /`\d+ - [^`]*\.md` l\.\d/g

// `\b\d+-[A-Za-zÀ-ÿ]+ l\.\d+` : un numéro de chapitre (de LARGEUR QUELCONQUE, comme partout où un
// chapitre est lu) collé par un tiret à un nom (lettres accentuées comprises — `\w` seul EXCLUT les
// accents hors mode Unicode, d'où la classe explicite), suivi d'une réf `l.<ligne>` — nom entier
// ou abrégé. Les dates (`2026-07-15`) et ids
// (`ticket-42`) ne matchent pas : le motif exige des chiffres puis un TIRET puis une LETTRE (jamais
// un second groupe de chiffres, jamais un id nu sans " l.<n>" collé juste après le nom).
export const GRAPHY_RE = () => /\b\d+-[A-Za-zÀ-ÿ]+ l\.\d+/g

// (d) Prose d'état d'implémentation dans une fiche, HORS bloc de champ généré `**Implémente**`
// (frontière via `fieldBlockMask`, source unique). Verrouille à zéro toute réapparition de « X n'est
// pas câblé / ne sont pas implémentés » — la graphie PLURIELLE (`ne sont pas implémentés`) échappait
// à l'ancien NONIMPL_RE. Fabrique FRAÎCHE (état /g non partagé). Insensible à la casse.
export const NONIMPL_RE = () => new RegExp(
  '(?:' + [
    'non[- ]impl[ée]ment[ée]?e?s?',
    "n['’](?:est|étaient?|était) pas (?:encore )?impl[ée]ment[ée]?e?s?",
    'ne sont pas (?:encore )?impl[ée]ment[ée]?e?s?',
    'non c[âa]bl[ée]?e?s?',
    'pas (?:encore )?c[âa]bl[ée]?e?s?',
  ].join('|') + ')\\b',
  'iu',
)

// (e) `ch.` cosmétique devant un numéro de chapitre — TOLÉRÉ par `refRe` (#434 défaut 3),
// mais graphie DÉVIANTE au sens de #585 (le numéro de fichier n'a pas besoin du préfixe `ch.` depuis
// la convention 2ed2acff/a5eddf80) : cliqueté par site, citants (`RACINES_CITANTES`) et fiches.
export const CH_DOT_RE = () => new RegExp(`\\b(${allAbbrAlternation()}) ch\\.\\d+`, 'g')
// (f) Folio NU sans chapitre en fiche : `<ABRÉV> p.<n>` (chapitre absent → invérifiable contre les
// data-folio bakés). Toute ligne des fiches scannées ; chez les citants, la classe (j) le voit.
export const BARE_FOLIO_RE = () => new RegExp(`\\b(${allAbbrAlternation()}) p\\.\\d+`, 'g')
// (g) Réf `ABRÉV NN l.X` / `ABRÉV NN p.X` dont l'abréviation N'EST PAS un livre connu de `_lib.mjs`
// (`bookOf` couvre BOOKS + les variantes tolérantes) — inversion : l'inconnu échoue NOMINATIVEMENT,
// zéro tolérance, PAS de baseline (une abréviation inconnue est toujours un typo/une invention, jamais
// un stock à geler).
export const UNKNOWN_ABBR_RE = () => /\b[A-Z]{2,6}(?:\s+I{1,2})? \d+ [lp]\.\d+/g
/** Un mot de titre nu : sans élision, accent ni casse. */
const motNu = (mot) => mot.replace(/^[dl]['’]/i, '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
/** Les mots des titres de `BOOKS` (cinq lettres au moins, hors des sigles) : devant `NN l.X`, le livre s'écrit par son titre, non par
 *  son sigle, et `refRe` ne lit pas la réf. */
const MOTS_DES_TITRES = new Set(BOOKS.flatMap(([, dossier]) => dossier.split('/').at(-1).split(/[^\p{L}'’]+/u).map(motNu)).filter((mot) => mot.length >= 5))
const TITRE_RE = () => /(?<![\p{L}'’])([\p{L}'’]+) \d+ l\.\d+/gu
/** La ligne porte un chapitre et sa ligne : ce que (g) et (n) lisent. */
const AVEC_LIGNE_RE = /\d l\.\d/

// (h) MULTI-FOLIOS d'une fiche dont un folio tombe dans un chapitre DIFFÉRENT du chapitre écrit (#522
// juge adversarial) : `<ABRÉV> NN p.X` suivi d'un ou plusieurs folios supplémentaires (`/Y`, `-Y`,
// `,Z`). Un seul chapitre N est écrit dans la réf — si un des folios listés ne résout PAS dans CE
// chapitre (`folioRange(abbr, folio).ch !== N`), le folio appartient à un AUTRE chapitre, jamais
// écrit : violation. Zéro tolérance, PAS de stock. Remède : une réf par chapitre. Chez les citants, la
// classe (j) voit toute réf au folio.
export const MULTI_FOLIO_RE = () => new RegExp(`\\b(${allAbbrAlternation()}) (\\d+) p\\.(\\d+)((?:[/,-]\\d+)+)`, 'g')

// (i) Folio SIMPLE `<ABRÉV> N p.X` d'une fiche cité au DERNIER folio du chapitre N alors que le
// chapitre N+1 s'ouvre sur X ou X+1 (#454 juge adversarial, cas prouvé `LDB 48`, folio 255 — voir
// `chapterBoundaryRisk`, _lib.mjs). Négation `(?!\d|[/,-]\d)` : un folio suivi d'un autre (`p.X/Y`,
// `p.X-Y`, `p.X,Y`) n'est pas un folio simple : la classe (h) le juge ; le `\d` interdit au retour
// arrière de relire un multi-folio en folio simple TRONQUÉ (`p.2550/2551` lu `p.255`). AVERTISSEMENT cliqueté (jamais bloquant à l'aveugle) :
// la position structurelle rend le débordement PLAUSIBLE, mais seule une relecture verbatim tranche
// si le sujet cité vit réellement en N ou en N+1 — non automatisable ici. Chez les citants, la classe (j)
// voit toute réf au folio, en fin de chapitre ou non.
export const CHAPTER_BOUNDARY_FOLIO_RE = () => new RegExp(`\\b(${allAbbrAlternation()}) (\\d+) p\\.(\\d+)(?!\\d|[/,-]\\d)`, 'g')

// (n) Réf à la ligne : le sigle et le chapitre écrits, que `chapitresMalEcrits` compare au nom du fichier.
const CHAPITRE_RE = () => new RegExp(`\\b(${allAbbrAlternation()}) (\\d+) l\\.\\d`, 'g')

// --- PASSE UNIQUE : un corpus lu une fois, une itération par (fichier, ligne), tous les détecteurs
// nourris au passage. Chaque CLASSE est une fonction PURE d'une LIGNE vers ses occurrences
// (`detecte*`) ; chaque `scan*Violations` lit sa famille dans le résultat de la passe, qui est
// mémoïsé par clé (dossiers + extensions). Ce qui coûtait n'était pas l'I/O (~2 s) mais le RE-SCAN
// du même corpus par famille, sept fois (mesure #1709 : 18,9 s pour 3 743 fichiers de `src/`).
// MÉMO : il porte le RÉSULTAT de la passe, pas le texte lu (`readCorpus`, scripts/guards/lib) ;
// même condition de licéité — l'arbre scanné est STATIQUE pendant un run (aucune gate n'écrit dans
// l'arbre, `photoArbre` de `scripts/gates/toutes.mjs` le vérifie). Les familles
// rendues sont GELÉES, comme le corpus de `readCorpus` (`sourceCorpus.mjs`) : un `push`/`sort`
// d'appelant ne peut pas s'écrire dans le mémo.
// LECTEUR : la marche reste `fichiersCitants` (sur `listerArbre`) et non `readCorpus`, parce que ce garde
// scanne des corpus que ce dernier ne sait pas dire — une base à 0 fichier (il la refuse, par base)
// et un arbre dont les ignorés de git sont exclus (il n'expose pas `descendre` ; le contrat est verrouillé
// par le test « node_modules, ignoré de git, non lu » de `citation-graphy-guard.test.mjs`).

/** Occurrences de la fabrique de RegExp `/g` dans `ln` (fabrique FRAÎCHE : état `lastIndex` jamais
 *  partagé d'une ligne à l'autre). Pur. */
const occurrences = (fabrique, ln) => { const re = fabrique(); let n = 0; while (re.exec(ln)) n++; return n }

/** Ce que porte toute réf de toute classe des citants : ` l.<n>`, ` p.<n>` ou ` ch.<n>`. Une ligne sans elle n'a rien à lire. */
const AMORCE_DE_REF_RE = / (?:[lp]|ch)\.\d/

/** Classe chapitre-relative (`GRAPHY_RE`) : la ligne porte-t-elle la graphie ? Pur. */
export const detecteGraphy = (ln) => GRAPHY_RE().test(ln)

/** Graphies de FICHE d'une ligne, dans l'ordre du rapport : (b) réf de livre sans chapitre, (c) nom
 *  de fichier de chapitre en backticks. Une occurrence AU PLUS par `kind` et par ligne. Pur. */
export function detecteFiche(ln) {
  const kinds = []
  if (BOOK_NO_CHAPTER_RE().test(ln)) kinds.push('book-no-chapter')
  if (BACKTICK_FILE_RE().test(ln)) kinds.push('backtick-file')
  return kinds
}

/** (k) SÉPARATEURS ÉTRANGERS au suffixe de ligne (`SEPARATEUR_ETRANGER_RE`, _lib.mjs) : le texte de chaque
 *  correspondance. La ligne se lit depuis sa première réf de livre (`refRe`), d'où partent ses continuations nues
 *  (`continuations`, reanchor.mjs) : un `l.N` d'un fichier de code qui la précède n'est pas une réf au livre. Pur. */
export function detecteSeparateurEtranger(ln) {
  const debut = refRe().exec(ln)?.index
  return debut === undefined ? [] : [...ln.slice(debut).matchAll(SEPARATEUR_ETRANGER_RE())].map((m) => m[0])
}

// Marque de tête d'une ligne suivante : commentaire, puce, citation, cellule de table, liste numérotée.
const MARQUE_DE_SUITE_RE = /^\s*(?:\/\*\*|\/\/\/?|\*|#+|-|>|\||\d+\.(?=\s))?\s*/
// Fin de ligne À L'INTÉRIEUR d'un mot de réf : après `l.`, `p.`, `ch.`, ou un séparateur de suffixe pendant.
const COUPE_DANS_LE_MOT_RE = /(?:\b[lp]\.|\bch\.|\d[-+/])$/

/** (l) RÉF COUPÉE : `ln` recollée à `suivante` (marque de tête ôtée, `MARQUE_DE_SUITE_RE`) — par une espace, ou bout
 *  à bout quand la coupure tombe dans un mot de réf (`COUPE_DANS_LE_MOT_RE`) — porte une réf (`refReDe`,
 *  `refFolioReDe`) qui ENJAMBE la coupure et diffère de celle que `ln` tient seule : la réf est sa part tenue par
 *  `ln`. Pur. */
export function detecteRefCoupee(ln, suivante = '') {
  const tete = ln.trimEnd()
  const suite = suivante.replace(MARQUE_DE_SUITE_RE, '')
  const alt = allAbbrAlternation()
  for (const colle of COUPE_DANS_LE_MOT_RE.test(tete) ? [' ', ''] : [' ']) {
    const joint = `${tete}${colle}${suite}`
    if (!AMORCE_DE_REF_RE.test(joint)) continue
    for (const re of [refReDe(alt), refFolioReDe(alt)]) {
      const seules = new Map([...tete.matchAll(re)].map((m) => [m.index, m[0]]))
      for (const m of joint.matchAll(re)) {
        if (m.index < tete.length && m.index + m[0].length > tete.length + colle.length && seules.get(m.index) !== m[0]) return [joint.slice(m.index, tete.length)]
      }
    }
  }
  return []
}

/** (d) Prose d'état d'implémentation (`NONIMPL_RE`) — la frontière du bloc de champ généré
 *  `**Implémente**` est portée par l'appelant (`fieldBlockMask`, source unique). Pur. */
export const detecteImplProse = (ln) => NONIMPL_RE().test(ln)

/** (e) `ch.` cosmétique : nombre d'occurrences de la ligne. Pur. */
export const detecteChDot = (ln) => occurrences(CH_DOT_RE, ln)

/** (j) Réfs au FOLIO de la ligne (`refFolioRe`, _lib.mjs), chapitre présent ou non : le texte de
 *  chaque correspondance, dans l'ordre. Toute ligne est en scope. Pur. */
export const detecteFolioSrc = (ln) => [...ln.matchAll(refFolioRe())].map((m) => m[0])

/** (f) Folio NU `<ABRÉV> p.X` : nombre d'occurrences. Pur. */
export const detecteBareFolio = (ln) => occurrences(BARE_FOLIO_RE, ln)

/** (b) Réf de livre SANS chapitre `<ABRÉV> l.<n>` : nombre d'occurrences. Pur. */
export const detecteBookNoChapter = (ln) => occurrences(BOOK_NO_CHAPTER_RE, ln)

/** (g) Abréviations de la ligne INCONNUES de `_lib.mjs` (`bookOf` → null) : une abréviation hors
 *  `books.json` est une citation qui ne mène nulle part — zéro tolérance, pas de baseline. Pur. */
export function detecteUnknownAbbr(ln) {
  const abbrs = []
  const re = UNKNOWN_ABBR_RE()
  let m
  while ((m = re.exec(ln))) {
    const abbr = m[0].replace(/ \d+ [lp]\.\d+$/, '')
    if (!bookOf(abbr)) abbrs.push(abbr)
  }
  return abbrs
}

/** (g) Les livres qu'une ligne de FICHE écrit par leur titre ; dans les citants, (m) lit la même réf. Pur. */
export const detecteLivreParSonTitre = (ln) => (AVEC_LIGNE_RE.test(ln)
  ? [...ln.matchAll(TITRE_RE())].map(([, mot]) => mot).filter((mot) => !bookOf(mot.replace(/^[dl]?['’]/i, '')) && MOTS_DES_TITRES.has(motNu(mot)))
  : [])

/** Le numéro que porte le nom de fichier du chapitre `ch` de `abbr`, par lecteur du Source. */
const NUMEROS = new WeakMap()
function numeroDuChapitre(abbr, ch, lecteur) {
  if (!NUMEROS.has(lecteur)) NUMEROS.set(lecteur, new Map())
  return memoise(`${abbr} ${Number(ch)}`, () => chapterFile(abbr, ch, undefined, lecteur)?.file.match(/^\d+/)?.[0] ?? null, NUMEROS.get(lecteur))
}

/** (n) Le sigle et le chapitre de chaque réf à la ligne que porte `ln`. Pur, sans lecture du Source. */
export const detecteChapitresCites = (ln) => (AVEC_LIGNE_RE.test(ln) ? [...ln.matchAll(CHAPITRE_RE())].map(([, abbr, ch]) => ({ abbr, ch })) : [])

/** (n) Les réfs de `cites` dont le chapitre n'est pas écrit comme au nom de son fichier : la réf, et le numéro attendu. */
export function chapitresMalEcrits(cites, lecteur = LECTEUR_DU_DISQUE) {
  return cites.flatMap(({ abbr, ch, ...site }) => {
    const attendu = numeroDuChapitre(abbr, ch, lecteur)
    return attendu === null || attendu === ch ? [] : [{ ...site, ref: `${abbr} ${ch}`, attendu }]
  })
}

// Un numéro de chapitre ou de folio suivi d'une ligne, quel que soit le mot qui le précède.
const REF_DE_LIGNE_RE = () => new RegExp(`(?<![\\w#-])\\d{1,3} l\\.\\d+${SUFFIXE_DE_LIGNE}`, 'g')
// Un texte d'exactement une réf, dont le livre est un autre champ de l'objet (`{ adresse: { book }, ref: '029 l.11' }`).
const CHAMP_ENTIER_RE = /^(['"])\1$/
/** Les titres VO déclarés au registre (`books.json`, champ `titresCites`), sauf ceux qui ouvrent aussi le titre français : ces
 *  derniers ne disent pas quel texte est lu. Une réf à la VO d'un livre lu en VF s'écrit par ce titre. */
const titresVO = REGISTRE_LIVRES.flatMap((b) => (b.titresCites ?? []).filter((t) => !b.label.startsWith(t)))

/** (m) RÉFS SANS SIGLE de la ligne : le texte de chaque réf `<chap> l.<ligne>` que ni `refRe` ni la classe (g) ne lit. Un
 *  sigle interpolé (`${sigle} 13 l.6`), un titre VO (`titresVO`) et un champ entier passent. Pur. */
export function detecteSansSigle(ln) {
  const lues = [refRe(), UNKNOWN_ABBR_RE()].flatMap((re) => [...ln.matchAll(re)].map((m) => [m.index, m.index + m[0].length]))
  return [...ln.matchAll(REF_DE_LIGNE_RE())].filter((m) => {
    const fin = m.index + m[0].length
    const avant = ln.slice(0, m.index).trimEnd()
    return !lues.some(([a, b]) => m.index < b && fin > a) && !CHAMP_ENTIER_RE.test(`${ln[m.index - 1]}${ln[fin]}`)
      && !avant.endsWith('}') && !titresVO.some((t) => avant.endsWith(t))
  }).map((m) => m[0])
}

/** (h) Multi-folios de la ligne dont un folio RÉSOUT dans un chapitre différent du chapitre écrit.
 *  Un folio NON RÉSOLVABLE (`folioRange` → `null`/`'ambiguous'`, ancre absente — résidus #522) est
 *  INDÉTERMINÉ, jamais une violation (silence, pas de faux positif sur les trous de la ré-extraction
 *  Marker). Retourne `{ folios }[]` — une entrée par multi-folio fautif, `folios` = les folios
 *  fautifs avec leur chapitre résolu. `lecteur` (`LecteurDesFolios`) dit où lire les folios. Pur. */
export function detecteMultiFolioSplit(ln, lecteur = LECTEUR_DU_DISQUE) {
  const hits = []
  const re = MULTI_FOLIO_RE()
  let m
  while ((m = re.exec(ln))) {
    const [, abbr, chStr, folioStr, suffix] = m
    const ch = Number(chStr)
    const extraFolios = (suffix.match(/\d+/g) || []).map(Number)
    const folios = []
    for (const folio of [Number(folioStr), ...extraFolios]) {
      const res = folioRange(abbr, folio, ch, lecteur)
      if (!res || res === 'ambiguous') continue // indéterminé, jamais une violation
      if (res.ch !== ch) folios.push({ folio, ch: res.ch })
    }
    if (folios.length) hits.push({ folios })
  }
  return hits
}

/** (i) Folios SIMPLES de la ligne cités au DERNIER folio de leur chapitre alors que le chapitre
 *  suivant s'ouvre sur X ou X+1 (`chapterBoundaryRiskFor`, _lib.mjs). Retourne
 *  `{ abbr, ch, folio }[]`. `lecteur` (`LecteurDesFolios`) dit où lire les folios. Pur. */
export function detecteChapterBoundary(ln, lecteur = LECTEUR_DU_DISQUE) {
  const hits = []
  const re = CHAPTER_BOUNDARY_FOLIO_RE()
  let m
  while ((m = re.exec(ln))) {
    const [, abbr, chStr, folioStr] = m
    const ch = Number(chStr)
    const folio = Number(folioStr)
    if (chapterBoundaryRiskFor(abbr, ch, folio, lecteur)) hits.push({ abbr, ch, folio })
  }
  return hits
}

/** Pages SCANNÉES de `rawDir`, lues : `prose` dit si la page entre aussi au scan (d). */
function fichesScannees(rawDir) {
  const prose = new Set(CLASSES_PROSE)
  return pagesDeLAtlas(rawDir, { classes: CLASSES, absent: 'vide' }).map((p) => ({
    fichier: p.chemin.replace(/\\/g, '/'),
    prose: prose.has(p.classe),
    lignes: readText(p.chemin).split('\n'),
  }))
}

const FAMILLES = ['graphy', 'separateurEtranger', 'refCoupee', 'folioSrc', 'docsRaw', 'implProse', 'chDot', 'bareFolio', 'bookNoChapterSrc', 'unknownAbbr', 'sansSigle', 'chapitreCite', 'multiFolioSplit', 'chapterBoundaryFolio']
const vide = () => tableTotale(FAMILLES, () => [])
/** Gèle les familles et leur porteur : ce que rend une passe est IMMUABLE. */
const geler = (familles) => {
  for (const f of FAMILLES) Object.freeze(familles[f])
  return Object.freeze(familles)
}
const MEMO = new Map()
const memoise = (cle, calcul, memo = MEMO) => {
  const vu = memo.get(cle)
  if (vu) return vu
  const fait = calcul()
  memo.set(cle, fait)
  return fait
}
/** Mémo des passes sur les fiches, par lecteur du Source PUIS par Atlas : une passe lue par un lecteur ne se sert
 *  jamais à un autre. */
const MEMO_FICHES = new WeakMap()

/** Passe unique sur les citants (`RACINES_CITANTES`) : chaque fichier lu UNE fois, chaque ligne ENTIÈRE offerte à tous les
 *  détecteurs dont la classe couvre ce corpus. Pur. */
function passeSrc(racines, exts) {
  return memoise(JSON.stringify(['src', [racines].flat().map((r) => resolve(r)), exts]), () => {
    const out = vide()
    for (const f of fichiersCitants(racines, exts)) {
      const fichier = f.replace(/\\/g, '/')
      readText(f, porteDeTousLesProjets).split('\n').forEach((ln, i, lignes) => {
        const row = i + 1
        const text = ln.trim().slice(0, 160)
        for (const ref of detecteRefCoupee(ln, lignes[i + 1])) out.refCoupee.push({ fichier, row, ref, text })
        if (!AMORCE_DE_REF_RE.test(ln)) return
        if (detecteGraphy(ln)) out.graphy.push({ fichier, row, text })
        for (const ref of detecteSeparateurEtranger(ln)) out.separateurEtranger.push({ fichier, row, ref, text })
        for (let n = detecteChDot(ln); n > 0; n--) out.chDot.push({ fichier, row, text })
        for (let n = detecteBookNoChapter(ln); n > 0; n--) out.bookNoChapterSrc.push({ fichier, row, text })
        for (const abbr of detecteUnknownAbbr(ln)) out.unknownAbbr.push({ fichier, row, abbr, text })
        for (const cite of detecteChapitresCites(ln)) out.chapitreCite.push({ fichier, row, ...cite })
        for (const ref of detecteSansSigle(ln)) out.sansSigle.push({ fichier, row, ref, text })
        for (const ref of detecteFolioSrc(ln)) out.folioSrc.push({ fichier, row, ref, text })
      })
    }
    return geler(out)
  })
}

/** Passe unique sur les fiches `docs/raw/*.md` : TOUTE ligne est en scope (prose de citation, pas
 *  de notion de « commentaire ») ; seul le scan (d) masque le bloc de champ généré. Les folios se lisent au lecteur
 *  `lecteur` (`LecteurDesFolios`). Pur. */
function passeFiches(rawDir, lecteur = LECTEUR_DU_DISQUE) {
  if (!MEMO_FICHES.has(lecteur)) MEMO_FICHES.set(lecteur, new Map())
  return memoise(resolve(rawDir), () => {
    const out = vide()
    for (const { fichier, prose, lignes } of fichesScannees(rawDir)) {
      const inFieldBlock = prose ? fieldBlockMask(lignes).inFieldBlock : null
      lignes.forEach((ln, i) => {
        const row = i + 1
        const text = ln.trim().slice(0, 160)
        for (const kind of detecteFiche(ln)) out.docsRaw.push({ fichier, row, kind, text })
        for (const ref of detecteSeparateurEtranger(ln)) out.separateurEtranger.push({ fichier, row, ref, text })
        for (const ref of detecteRefCoupee(ln, lignes[i + 1])) out.refCoupee.push({ fichier, row, ref, text })
        if (prose && !inFieldBlock[i] && detecteImplProse(ln)) out.implProse.push({ fichier, row, text })
        for (let n = detecteChDot(ln); n > 0; n--) out.chDot.push({ fichier, row, text })
        for (let n = detecteBareFolio(ln); n > 0; n--) out.bareFolio.push({ fichier, row, text })
        for (let n = detecteBookNoChapter(ln); n > 0; n--) out.bookNoChapterSrc.push({ fichier, row, text })
        for (const abbr of [...detecteUnknownAbbr(ln), ...detecteLivreParSonTitre(ln)]) out.unknownAbbr.push({ fichier, row, abbr, text })
        for (const cite of detecteChapitresCites(ln)) out.chapitreCite.push({ fichier, row, ...cite })
        for (const { folios } of detecteMultiFolioSplit(ln, lecteur)) out.multiFolioSplit.push({ fichier, row, folios, text })
        for (const { abbr, ch, folio } of detecteChapterBoundary(ln, lecteur)) out.chapterBoundaryFolio.push({ fichier, row, abbr, ch, folio, text })
      })
    }
    return geler(out)
  }, MEMO_FICHES.get(lecteur))
}

/** Les familles du garde, citants (`RACINES_CITANTES`) PUIS fiches `docs/raw/*.md` (l'ordre des deux passes
 *  décide de l'ordre du rapport). Pur (aucune écriture). */
export function scanTout(racines = RACINES_CITANTES, exts = EXTS_CITANTES, rawDir = RAWDIR, lecteur = LECTEUR_DU_DISQUE) {
  const src = passeSrc(racines, exts)
  const fiches = passeFiches(rawDir, lecteur)
  return geler(tableTotale(FAMILLES, (f) => [...src[f], ...fiches[f]]))
}

/** Scan (h) : multi-folios d'une fiche à cheval sur des chapitres différents (#522 juge
 *  adversarial), zéro tolérance. Retourne `{ fichier, row, folios, text }[]`. */
export function scanMultiFolioSplitViolations(rawDir = RAWDIR, lecteur = LECTEUR_DU_DISQUE) {
  return passeFiches(rawDir, lecteur).multiFolioSplit
}

/** Scan (i) : folio simple `<ABRÉV> N p.X` d'une fiche au DERNIER folio du chapitre N, chapitre
 *  N+1 s'ouvrant sur X/X+1 (#454 juge adversarial). AVERTISSEMENT cliqueté (non bloquant sur le stock
 *  EXISTANT, cf. `main()`) — un candidat structurel n'est PAS une preuve verbatim.
 *  Retourne `{ fichier, row, abbr, ch, folio, text }[]`. */
export function scanChapterBoundaryFolioViolations(rawDir = RAWDIR, lecteur = LECTEUR_DU_DISQUE) {
  return passeFiches(rawDir, lecteur).chapterBoundaryFolio
}

/** Scan (j) : réfs au FOLIO de `racines` (défaut `RACINES_CITANTES`), toute ligne. Retourne
 *  `{ fichier, row, ref, text }[]`, UNE entrée par correspondance — `ref` = le texte de la réf. */
export function scanFolioSrcViolations(racines = RACINES_CITANTES, exts = EXTS_CITANTES) {
  return passeSrc(racines, exts).folioSrc
}

/** Scan (a′) : graphie chapitre-relative de `racines` (défaut `RACINES_CITANTES`). Retourne `{ fichier, row, text }[]`
 *  — `text` = la ligne tronquée (160c) pour le diagnostic. */
export function scanGraphyViolations(racines = RACINES_CITANTES, exts = EXTS_CITANTES) {
  return passeSrc(racines, exts).graphy
}

/** Scans (b)/(c) des fiches `docs/raw/*.md` (hors rapports/épreuves) : réf de livre sans chapitre, nom de
 *  fichier de chapitre en backticks. Retourne `{ fichier, row, kind, text }[]` (`kind` ∈ `book-no-chapter` |
 *  `backtick-file`). */
export function scanDocsRawViolations(rawDir = RAWDIR, lecteur = LECTEUR_DU_DISQUE) {
  return passeFiches(rawDir, lecteur).docsRaw
}

/** Scan (d) : prose d'état d'implémentation des fiches (hors rapports/épreuves, hors fiches
 *  d'auteur), HORS bloc de champ généré `**Implémente**`. Retourne `{ fichier, row, text }[]`. */
export function scanImplProseViolations(rawDir = RAWDIR, lecteur = LECTEUR_DU_DISQUE) {
  return passeFiches(rawDir, lecteur).implProse
}

/** Scan (e) : `ch.` cosmétique — les citants (`RACINES_CITANTES`) ET docs/raw/*.md (mêmes fiches que (b)/(c)).
 *  Retourne `{ fichier, row, text }[]`, UNE entrée par OCCURRENCE — cliquet par SITE (cf. `ecartDuVolet`). */
export function scanChDotViolations(racines = RACINES_CITANTES, exts = EXTS_CITANTES, rawDir = RAWDIR, lecteur = LECTEUR_DU_DISQUE) {
  return scanTout(racines, exts, rawDir, lecteur).chDot
}

/** Scan (f) : folio NU `<ABRÉV> p.X` sans chapitre des fiches scannées, toute ligne.
 *  Retourne `{ fichier, row, text }[]`. */
export function scanBareFolioViolations(rawDir = RAWDIR, lecteur = LECTEUR_DU_DISQUE) {
  return passeFiches(rawDir, lecteur).bareFolio
}

/** Scan (b) étendu aux citants (`RACINES_CITANTES`) ET docs/raw/*.md (fiches scannées, patron `chDot`) — réf de livre sans
 *  chapitre `<ABRÉV> l.<n>` (`BOOK_NO_CHAPTER_RE`). Retourne `{ fichier, row, text }[]`. */
export function scanBookNoChapterSrcViolations(racines = RACINES_CITANTES, exts = EXTS_CITANTES, rawDir = RAWDIR, lecteur = LECTEUR_DU_DISQUE) {
  return scanTout(racines, exts, rawDir, lecteur).bookNoChapterSrc
}

/** Scan (g) : réf `ABRÉV NN l.X`/`ABRÉV NN p.X` dont l'abréviation est INCONNUE de `_lib.mjs`
 *  (`bookOf` retourne null). Zéro tolérance, PAS de baseline. Retourne `{ fichier, row, abbr, text }[]`. */
export function scanUnknownAbbrViolations(racines = RACINES_CITANTES, exts = EXTS_CITANTES, rawDir = RAWDIR, lecteur = LECTEUR_DU_DISQUE) {
  return scanTout(racines, exts, rawDir, lecteur).unknownAbbr
}

/** Scan (m) : réfs sans sigle de `racines` (défaut `RACINES_CITANTES`), toute ligne, zéro tolérance. Retourne
 *  `{ fichier, row, ref, text }[]`. */
export function scanSansSigleViolations(racines = RACINES_CITANTES, exts = EXTS_CITANTES) {
  return passeSrc(racines, exts).sansSigle
}

/** RÉF NOMINATIVE d'un site, par famille : ce qui identifie la citation fautive indépendamment de sa
 *  ligne. Les familles de graphie de fiche n'ont que le TEXTE de la ligne ; les familles au folio
 *  portent la réf elle-même. */
const REF_DU_SITE = {
  chDot: (v) => v.text.trim(),
  folioSrc: (v) => v.ref,
  bareFolio: (v) => v.text.trim(),
  bookNoChapterSrc: (v) => v.text.trim(),
  chapterBoundaryFolio: (v) => `${v.abbr} ${v.ch} p.${v.folio}`,
}

/** Les familles CLIQUETÉES dans `graphy-stock.json`, dans l'ordre du rapport. `avertissement` : le
 *  rapport liste aussi chaque candidat (famille non bloquante sur ses sites déclarés). */
export const FAMILLES_CLIQUETEES = Object.freeze([
  { famille: 'chDot', label: 'ch. cosmétique (citants+docs/raw)' },
  { famille: 'folioSrc', label: 'réf au folio (citants)' },
  { famille: 'bareFolio', label: 'folio nu (docs/raw)' },
  { famille: 'bookNoChapterSrc', label: 'réf sans chapitre (citants+docs/raw)' },
  { famille: 'chapterBoundaryFolio', label: 'folio en fin de chapitre (docs/raw, AVERTISSEMENT)', avertissement: true },
])

/** Les SITES de toutes les familles cliquetées d'une passe (`scanTout`), chacun sous sa famille.
 * @returns {(import('../guards/lib/stock.mjs').Site & { famille: string })[]}
 */
export const sitesCliquetes = (passe) =>
  FAMILLES_CLIQUETEES.flatMap(({ famille }) => passe[famille].map((v) => ({ famille, fichier: v.fichier, ref: REF_DU_SITE[famille](v) })))

/** Les familles cliquetées d'une passe (`scanTout`), jugées en UN écart à un stock
 *  (`lireEntreesDeSite`) : `juges` par famille, et `neuves` et `perimees`, qui, non vides, font échouer
 *  le run. La FAMILLE est un champ de l'entrée, jamais une rubrique : un seul stock, une seule forme, et
 *  la porte de plage compte une ligne ajoutée où qu'elle tombe. Pur. */
export function cliquets(passe, stock) {
  const juges = FAMILLES_CLIQUETEES.map(({ famille, label, avertissement = false }) => ({ famille, label, violations: passe[famille], avertissement }))
  const { neuves, perimees } = ecartDuVolet({ sites: sitesCliquetes(passe), stock, ou: 'graphy-stock.json' })
  return { juges, neuves, perimees }
}

const QUOI =
  "STOCK NOMINATIF des graphies de citation cliquetées par scripts/raw/citation-graphy-guard.mjs " +
  "(FAMILLES_CLIQUETEES) : une DETTE à drainer vers ZÉRO. Familles : `folioSrc` = réf au folio " +
  "`<ABRÉV> [<chap>] p.<folio>` sur TOUTE ligne des citants (RACINES_CITANTES) " +
  "(scripts/raw/lib/fichiersCitants.mjs), invariant zéro, le stock ne porte que des sites DIFFÉRÉS ; " +
  "`chDot` et `bookNoChapterSrc` = citants (RACINES_CITANTES) et fiches docs/raw ; `bareFolio` et `chapterBoundaryFolio` " +
  "(AVERTISSEMENT) = fiches docs/raw seules. Une entrée = un SITE (famille de graphie, fichier, réf " +
  "ou texte de la citation, occurrence dans ce fichier) — jamais un numéro de ligne, qui dérive à " +
  "chaque édition. La FAMILLE est un champ de l'entrée, jamais une rubrique : une famille vidée " +
  "disparaît sans laisser de coquille. Le lot et la date d'une entrée sont ceux du geste qui l'a " +
  "DIFFÉRÉE. Se " +
  "solde en corrigeant la citation, " +
  "PUIS en régénérant ce fichier (`npx tsx scripts/guards/lib/regenStock.mts " +
  "scripts/raw/citation-graphy-guard.mjs`), qui en retire l'entrée ; un site DIFFÉRÉ y entre par " +
  "`--lot <#N>` : la garde refuse tout site NEUF et toute entrée devenue caduque (cliquet à double " +
  "sens), et la porte de plage compte toute croissance de ce fichier " +
  "(scripts/guards/lib/stocksNominatifs.mjs). COÛT DU RÉ-RANGEMENT D'ORDINAL : l'occurrence est " +
  "l'ordinal du site parmi ceux qui partagent la même (famille, fichier, réf) — corriger le premier " +
  "de N sites homonymes renumérote les N-1 autres : la garde rend alors N-1 périmées et N-1 neuves " +
  "pour un seul geste, et le stock se réécrit d'un bloc. ANGLE MORT de la porte de plage : un échange " +
  "EN PLACE à total constant rend net 0 — la dette ne peut pas croître, mais un solde et un neuf du " +
  "même commit ne se déclarent pas ; la garde, elle, les voit toujours."

/** La RÉGÉNÉRATION de `graphy-stock.json` (`RegenerationDeStock`, `stockDeSites.mjs`), sur une passe
 *  (par défaut, celle de tout le corpus).
 * @returns {import('../guards/lib/stockDeSites.mjs').RegenerationDeStock[]}
 */
export const regenerations = (passe = scanTout()) => [{
  chemin: STOCK_PATH,
  politique: SOUS_LOT,
  horsCollections: QUOI,
  collections: [{ nom: 'entrees', sites: sitesCliquetes(passe) }],
}]

function main() {
  const passe = scanTout()
  const src = passe.graphy
  const separateurs = passe.separateurEtranger
  const coupees = passe.refCoupee
  const docs = passe.docsRaw
  const implProse = passe.implProse
  const unknownAbbr = passe.unknownAbbr
  const chapitres = chapitresMalEcrits(passe.chapitreCite)
  const sansSigle = passe.sansSigle
  const multiFolioSplit = passe.multiFolioSplit
  const { juges, neuves, perimees } = cliquets(passe, lireEntreesDeSite(STOCK_PATH))

  if (src.length) {
    console.log(`citation-graphy-guard : ${src.length} graphie(s) chapitre-relative(s) (citants) :`)
    for (const { fichier, row, text } of src) console.log(`  ${fichier}:${row}  ${text}`)
  } else {
    console.log('citation-graphy-guard : 0 graphie chapitre-relative (citants) — classe verrouillée à zéro.')
  }
  if (separateurs.length) {
    console.log(`citation-graphy-guard : ${separateurs.length} séparateur(s) étranger(s) au suffixe de ligne (citants+docs/raw, zéro tolérance) :`)
    for (const { fichier, row, ref } of separateurs) console.log(`  ${fichier}:${row}  [${ref}]`)
  } else {
    console.log('citation-graphy-guard : 0 séparateur étranger au suffixe de ligne (citants+docs/raw) — classe verrouillée à zéro.')
  }
  if (coupees.length) {
    console.log(`citation-graphy-guard : ${coupees.length} réf(s) coupée(s) par un saut de ligne (citants+docs/raw, zéro tolérance) :`)
    for (const { fichier, row, ref } of coupees) console.log(`  ${fichier}:${row}  [${ref} ⏎]`)
  } else {
    console.log('citation-graphy-guard : 0 réf coupée par un saut de ligne (citants+docs/raw) — classe verrouillée à zéro.')
  }
  if (docs.length) {
    console.log(`citation-graphy-guard : ${docs.length} graphie(s) de fiche (docs/raw/) :`)
    for (const { fichier, row, kind, text } of docs) console.log(`  ${fichier}:${row}  [${kind}]  ${text}`)
  } else {
    console.log('citation-graphy-guard : 0 graphie de fiche (docs/raw/) — deux classes verrouillées à zéro.')
  }
  if (implProse.length) {
    console.log(`citation-graphy-guard : ${implProse.length} prose(s) d'état d'implémentation (docs/raw/, hors champ généré) :`)
    for (const { fichier, row, text } of implProse) console.log(`  ${fichier}:${row}  ${text}`)
  } else {
    console.log('citation-graphy-guard : 0 prose d\'état d\'implémentation (docs/raw/) — classe verrouillée à zéro.')
  }

  // (#454 juge adversarial) La famille AVERTISSEMENT n'est PAS bloquante à l'aveugle sur ses sites
  // déclarés : un candidat structurel (dernier folio de N, N+1 s'ouvre sur X/X+1) n'est PAS une preuve
  // verbatim (cas prouvé unique `LDB 48`, folio 255 sur 48 candidats structurels du repo). Un site NEUF ou
  // une entrée SOLDÉE échoue quand même, même cliquet que les autres familles.
  for (const { label, violations, avertissement } of juges) {
    console.log(`citation-graphy-guard : ${label} — ${violations.length} site(s) mesuré(s).`)
    if (avertissement) {
      for (const { fichier, row, abbr, ch, folio } of violations) console.log(`  ${fichier}:${row}  [${abbr} ${ch} p.${folio}]`)
    }
  }
  if (neuves.length) {
    console.log(`  RÉGRESSION — site(s) hors du stock :`)
    for (const o of neuves) console.log(`    ${o}`)
  }
  if (perimees.length) {
    console.log(`  Entrée(s) SOLDÉE(s) :`)
    for (const e of perimees) console.log(`    ${e}`)
  }
  const stockFail = neuves.length > 0 || perimees.length > 0

  if (unknownAbbr.length) {
    console.log(`citation-graphy-guard (#585) : ${unknownAbbr.length} abréviation(s) INCONNUE(S) (zéro tolérance) :`)
    for (const { fichier, row, abbr, text } of unknownAbbr) console.log(`  ${fichier}:${row}  [${abbr}]  ${text}`)
  } else {
    console.log('citation-graphy-guard (#585) : 0 abréviation inconnue — classe verrouillée à zéro.')
  }

  if (chapitres.length) {
    console.log(`citation-graphy-guard (#5097) : ${chapitres.length} chapitre(s) autrement écrit(s) que leur fichier (zéro tolérance) :`)
    for (const { fichier, row, ref, attendu } of chapitres) console.log(`  ${fichier}:${row}  [${ref} → ${attendu}]`)
  } else {
    console.log('citation-graphy-guard (#5097) : 0 chapitre autrement écrit que son fichier — classe verrouillée à zéro.')
  }
  if (sansSigle.length) {
    console.log(`citation-graphy-guard (#3129) : ${sansSigle.length} réf(s) sans le sigle de leur livre (citants, zéro tolérance) :`)
    for (const { fichier, row, ref, text } of sansSigle) console.log(`  ${fichier}:${row}  [${ref}]  ${text}`)
  } else {
    console.log('citation-graphy-guard (#3129) : 0 réf sans le sigle de son livre (citants) — classe verrouillée à zéro.')
  }

  if (multiFolioSplit.length) {
    console.log(`citation-graphy-guard (#522) : ${multiFolioSplit.length} multi-folio(s) à cheval sur un AUTRE chapitre (docs/raw/, zéro tolérance) :`)
    for (const { fichier, row, folios, text } of multiFolioSplit) {
      const bad = folios.map((f) => `p.${f.folio}→ch${f.ch}`).join(', ')
      console.log(`  ${fichier}:${row}  [${bad}]  ${text}`)
    }
  } else {
    console.log('citation-graphy-guard (#522) : 0 multi-folio à cheval sur un autre chapitre (docs/raw/) — classe verrouillée à zéro.')
  }

  if (src.length || separateurs.length || coupees.length || docs.length || implProse.length || stockFail || unknownAbbr.length || sansSigle.length || chapitres.length || multiFolioSplit.length) process.exitCode = 1
}

if (import.meta.main) {
  exigerRacineAtlas()
  main()
}
