// Mécanique de mesure « le FOLIO déclaré tombe-t-il sur la LIGNE citée ? » (#1318 E8).
//
// Une entrée de `src/data/*.json` peut citer sa source DEUX fois : par `source: {book, page}` (le
// folio IMPRIMÉ) et par une citation à la LIGNE de l'extraction Marker (`source.note` ou le champ
// `ref` frère, forme `<ABRÉV> <chapitre> l.<ligne>`). Chaque item `alsoIn[]` se cite de même, par
// `{book, page}` et les réfs à la ligne de sa `note`. Les deux doivent désigner le même endroit :
// l'extraction sème des ancres `<span … data-folio="N">`, donc la ligne citée tombe sous une ancre,
// et cette ancre EST le folio de l'entrée. Quand les deux divergent, l'un des deux ment — et le
// mensonge est indétectable à la lecture (les deux ont l'air d'une citation).
//
// Frontière avec `folioIntegrity.mjs` (#536, voie A/B/C) : celle-là part de la `desc` VERBATIM et
// cherche où elle vit ; celle-ci ne lit aucun texte d'entrée — elle confronte deux MÉTADONNÉES
// entre elles. Elle mord donc les datasets sans `desc` (`stakes`, `reglesOptionnelles`…),
// invisibles de la voie A/B/C.
//
// Module ESM pur (`node` nu), consommé par `src/data/folio-line-align.test.ts` et `src/data/criticals-folio.test.ts`, et prouvé par
// `scripts/guards/lib/folioLineAlign.test.mjs`. Le Source se lit par un LECTEUR reçu (`LecteurDesFolios`,
// `lieux.mjs`) : celui du disque par défaut (`LECTEUR_DU_DISQUE`), celui que la porte bâtit sous
// test (`violationsDuLecteur`, `scripts/source/porteDuSource.mjs`), ou un corpus forgé.
import { readFileSync } from 'node:fs'
import { listerDossier } from './lister.mjs'
import { livreDuSigle, sigleDe } from '../../raw/_lib.mjs'
import { LECTEUR_DU_DISQUE } from '../../source/lieux.mjs'
// Le NUMÉRO DE CHAPITRE (prédicat, motif, résolution) vient de sa maison PURE, jamais de la couche
// `scripts/raw` — `guards/lib` n'en dépend pas.
import { fichierDuChapitre, plageDeLigne1, plageEnTexte } from '../../../src/data/schemas/source/decoupe/chapitre.ts'
import { FOLIO_ATTR, sansTexte } from '../../../src/data/schemas/source/ancre-vide.ts'
import { join } from 'node:path'
import { estObjet } from '../../../src/lib/objet.mjs'

/** FORME d'un sigle de livre dans une citation : lettres puis lettres ou chiffres (`LDB`, `AU1`, `ADE3`), suivi
 *  éventuellement d'un tome romain (`ADE II`). Forme seule, aucun registre : le livre se juge à part (`abbrOf`). */
export const SIGLE_DE_CITATION = '[A-Za-zÀ-ÿ][A-Za-zÀ-ÿ0-9]*(?:\\s+I{1,3})?'
/** Citation à la ligne : `LDB 12 l.28`, `ADE II 30 l.3`, `AA 46 l.3-113`, `ADE3 33 l.31`… Le numéro de chapitre y
 *  est de LARGEUR QUELCONQUE, comme dans `refRe` (`scripts/raw/_lib.mjs`). */
const citationRe = () => new RegExp(`(?<![A-Za-zÀ-ÿ0-9])(${SIGLE_DE_CITATION})\\s+(\\d+)\\s+l\\.(\\d+)`, 'g')

/** Les citations à la ligne d'un texte, dans l'ordre : `{abbr, chapter, line, index}`, `index` = position dans le
 *  texte. SEULE lecture de la forme `<ABRÉV> NN l.X` (gardes, tests, migrations). PUR.
 *  @param {unknown} texte @returns {{abbr:string,chapter:number,line:number,index:number}[]} */
export function citationsALaLigne(texte) {
  if (typeof texte !== 'string') return []
  return [...texte.matchAll(citationRe())].map((m) => ({ abbr: m[1].trim(), chapter: Number(m[2]), line: Number(m[3]), index: m.index }))
}

/** Découpe une citation à la ligne en `{abbr, chapter, line}` — `null` si la chaîne ne S'OUVRE pas sur une.
 *  PUR (aucun disque). @param {unknown} cite @returns {{abbr:string,chapter:number,line:number}|null} */
export function parseLineCitation(cite) {
  if (typeof cite !== 'string') return null
  const [c] = citationsALaLigne(cite.trim())
  return c?.index === 0 ? { abbr: c.abbr, chapter: c.chapter, line: c.line } : null
}

/** Les réfs à la ligne d'une `note` d'item `alsoIn[]`, une par segment séparé de `;` qui en est une
 *  (« MDG 95 l.44 ; MDG 95 l.62 » → deux réfs). PUR. @param {unknown} note @returns {string[]} */
export function refsALaLigne(note) {
  if (typeof note !== 'string') return []
  return note.split(';').map((r) => r.trim()).filter((r) => parseLineCitation(r))
}

/** Toutes les ancres `data-folio` d'un chapitre, dans l'ordre. PUR.
 *  @param {string[]} lines @returns {number[]} */
export function folioAnchors(lines) {
  return anchorsAt(lines).map((a) => a.folio)
}

/** Ancres `data-folio` d'un chapitre AVEC la première ligne (1-based) qu'elles gouvernent, dans l'ordre : la leur, ou la
 *  suivante pour une ancre posée en queue d'un texte ; `pdf`, la page du PDF que dit l'`id` de l'ancre. PUR.
 *  @param {string[]} lines @returns {{folio:number,line:number,pdf?:number}[]} */
export function anchorsAt(lines) {
  const out = []
  lines.forEach((l, i) => {
    for (const m of l.matchAll(FOLIO_ATTR)) {
      const debut = l.lastIndexOf('<span', m.index)
      const enQueue = !sansTexte(l.slice(0, debut)) && sansTexte(l.slice(debut))
      const id = /^<span[^>]*\sid="page-(\d+)/.exec(l.slice(debut))
      out.push({ folio: Number(m[1]), line: i + (enQueue ? 2 : 1), ...(id ? { pdf: Number(id[1]) + 1 } : {}) })
    }
  })
  return out
}

/** `plage` de pages du PDF, resserrée autour de la ligne `line` par les ancres d'`id` `page-N` du chapitre : la dernière
 *  à cette ligne ou avant, la première après. Deux ancres dans le désordre ne disent rien. PUR.
 *  @param {string[]} lines @param {{page:number,pageFin:number}} plage @param {number} line */
export function plageALaLigne(lines, plage, line) {
  const pages = lines.flatMap((l, i) => [...l.matchAll(/<span[^>]*\sid="page-(\d+)/g)].map((m) => ({ ligne: i + 1, page: Number(m[1]) + 1 })))
  const page = pages.findLast((p) => p.ligne <= line)?.page ?? plage.page
  const pageFin = pages.find((p) => p.ligne > line)?.page ?? plage.pageFin
  return plage.page <= page && page <= pageFin && pageFin <= plage.pageFin ? { page, pageFin } : plage
}

/**
 * Folio gouvernant une (chapitre, ligne) AVEC le motif du verdict — `folio: null` dès que
 * l'extraction ne permet PAS de trancher. C'est la couverture du détecteur qui est rendue ici :
 * elle se lit, se compte et se verrouille (`src/data/folio-line-align.test.ts`).
 *
 * Une ligne qui porte une ancre UNIQUE est mesurée par elle, quel que soit le span qu'elle ouvre.
 * Trois refus, tous MESURÉS sur le dépôt :
 * - `span-a-trou` — la ligne tombe entre deux ancres qui ne se SUIVENT pas (ancre 150 puis 153 :
 *   les folios 151 et 152 n'ont pas d'ancre). Le span porte plusieurs folios imprimés et rien ne
 *   dit lequel ; 29 chapitres sur 215 sont dans ce cas (résidu #522).
 * - `queue-trouee` — la ligne est au-delà de la DERNIÈRE ancre du chapitre, le chapitre suivant
 *   ne REPREND pas la numérotation (`folio` ou `folio+1`), et la page de cette ancre n'est pas la dernière du
 *   chapitre (`plageDeLigne1`) : même trou, en bout de fichier. Ex. la fixture `troue` de `folioLineAlign.test.mjs`.
 * - `sans-ancre` — aucune ancre avant la ligne, ni dans le chapitre ni en amont. Un chapitre qui n'en porte aucune rend
 *   sa `plage` de pages du PDF (`plageALaLigne`), seul folio d'un livre sans pagination imprimée.
 *
 * Le seul REPORT accepté : la ligne précède la première ancre de son chapitre et le folio a été
 * ouvert dans le fichier-chapitre précédent (`LDB 63 l.30` vit sur le folio 299, ouvert dans
 * `62 - Les armes.md`) — à condition que la première ancre du chapitre d'arrivée continue bien la
 * numérotation.
 * PUR : `chapterLines(ch)` fournit les lignes d'un chapitre, ou `null` s'il n'existe pas.
 * @param {(ch:number)=>string[]|null} chapterLines @param {number} chapter @param {number} line
 * @returns {{folio:number|null, plage?:{page:number,pageFin:number}, reason:'ok'|'span-a-trou'|'queue-trouee'|'sans-ancre'|'chapitre-absent'}}
 */
export function folioGoverningWhy(chapterLines, chapter, line) {
  const own = chapterLines(chapter)
  if (!own) return { folio: null, reason: 'chapitre-absent' }
  const anchors = anchorsAt(own)
  let k = -1
  for (let i = 0; i < anchors.length && anchors[i].line <= line; i++) k = i
  if (k >= 0) {
    const folio = anchors[k].folio
    // La ligne qui PORTE son unique ancre s'ouvre sur ce folio : aucun trou à sa droite ne la touche.
    if (anchors[k].line === line && [...own[line - 1].matchAll(FOLIO_ATTR)].length === 1) return { folio, reason: 'ok' }
    if (k + 1 < anchors.length) {
      // Borné à DROITE : le span n'est jugeable que si l'ancre suivante enchaîne (+1).
      return anchors[k + 1].folio === folio + 1 ? { folio, reason: 'ok' } : { folio: null, reason: 'span-a-trou' }
    }
    const clot = anchors[k].pdf !== undefined && plageDeLigne1(own[0])?.pageFin === anchors[k].pdf
    return clot || continues(chapterLines, chapter + 1, folio) ? { folio, reason: 'ok' } : { folio: null, reason: 'queue-trouee' }
  }
  for (let ch = chapter - 1; ch >= 0; ch--) {
    const prev = chapterLines(ch)
    if (!prev) continue
    const prevAnchors = anchorsAt(prev)
    if (!prevAnchors.length) continue
    const carried = prevAnchors[prevAnchors.length - 1].folio
    // Le report n'est fiable que si le chapitre d'arrivée REPREND la numérotation là où elle s'est
    // arrêtée : sa première ancre vaut le folio reporté ou le suivant.
    if (!anchors.length) return { folio: null, reason: 'queue-trouee' }
    return anchors[0].folio === carried || anchors[0].folio === carried + 1
      ? { folio: carried, reason: 'ok' }
      : { folio: null, reason: 'queue-trouee' }
  }
  const plage = anchors.length ? null : plageDeLigne1(own[0])
  return { folio: null, reason: 'sans-ancre', ...(plage ? { plage: plageALaLigne(own, plage, line) } : {}) }
}

/** Vue « folio seul » de `folioGoverningWhy` — `null` = non jugeable. PUR.
 *  @param {(ch:number)=>string[]|null} chapterLines @param {number} chapter @param {number} line
 *  @returns {number|null} */
export function folioGoverning(chapterLines, chapter, line) {
  return folioGoverningWhy(chapterLines, chapter, line).folio
}

/** Le chapitre `ch` (ou le premier suivant qui porte des ancres) reprend-il la numérotation à
 *  `folio` ou `folio + 1` ? `true` aussi quand plus aucun chapitre n'a d'ancre (fin de livre :
 *  rien ne contredit). PUR. */
function continues(chapterLines, ch, folio) {
  for (let c = ch; c < ch + 12; c++) {
    const lines = chapterLines(c)
    if (!lines) continue
    const anchors = folioAnchors(lines)
    if (!anchors.length) continue
    return anchors[0] === folio || anchors[0] === folio + 1
  }
  return true
}

/** Visite chaque objet d'un dataset avec son id ; une sous-entrée sans `id` se nomme depuis l'id de son ancêtre le plus
 *  proche, jamais par un index (MyEdO/game#6550). @param {unknown} data @param {(node: any, id: string) => void} voir */
function visiter(data, voir) {
  const walk = (node, path) => {
    if (Array.isArray(node)) return node.forEach((v, i) => walk(v, `${path}[${i}]`))
    if (!node || typeof node !== 'object') return
    const id = typeof node.id === 'string' ? node.id : path
    voir(node, id || '(racine)')
    for (const [k, v] of Object.entries(node)) if (k !== 'source') walk(v, `${id}.${k}`)
  }
  walk(data, '')
}

/** La source `{book, page}` d'un nœud, ou `null`. */
const sourceDe = ({ source: s }) => (estObjet(s) && typeof s.book === 'string' && typeof s.page === 'number' ? s : null)
/** La citation d'un nœud sourcé : `source.note`, à défaut le champ `citation` frère, ou `null`. */
const citationDe = (node) => [node.source.note, node.citation].find((c) => typeof c === 'string') ?? null

/** Toute entrée d'un dataset qui porte À LA FOIS `source:{book,page}` et une citation
 *  (`source.note` ou le champ `citation` frère), et une citation par réf à la ligne de chaque item
 *  `alsoIn[i]` à `{book, page}`, d'id `<id>.alsoIn[i]` ; une sous-entrée sans id, `<id de l'ancêtre>.<clé>`. PUR (aucun disque) — `data` est le JSON
 *  déjà parsé.
 *  @param {unknown} data @param {string} file
 *  @returns {{file:string,id:string,book:string,page:number,cite:string}[]} */
export function citedEntries(data, file) {
  const out = []
  visiter(data, (node, id) => {
    const s = sourceDe(node)
    const cite = s && citationDe(node)
    if (cite) out.push({ file, id, book: s.book, page: s.page, cite })
    if (Array.isArray(node.alsoIn)) {
      node.alsoIn.forEach((a, i) => {
        if (!estObjet(a) || typeof a.book !== 'string' || typeof a.page !== 'number') return
        for (const c of refsALaLigne(a.note)) out.push({ file, id: `${id}.alsoIn[${i}]`, book: a.book, page: a.page, cite: c })
      })
    }
  })
  return out
}

/** Pose, dans le dataset `data` du fichier `file`, la page que `folioDe(entree)` rend à chaque entrée sourcée, ses items `alsoIn[]` compris
 *  (`undefined` : elle garde la sienne) ; rend le nombre de pages posées. N'écrit rien au disque.
 *  @param {unknown} data @param {string} file
 *  @param {(entree: {file:string,id:string,book:string,page:number,cite:string|null}) => number|undefined} folioDe @returns {number} */
export function recopierLesFolios(data, file, folioDe) {
  let poses = 0
  const poser = (s, id, cites) => {
    const folio = cites.map((cite) => folioDe({ file, id, book: s.book, page: s.page, cite })).find((f) => f !== undefined)
    if (folio === undefined || folio === s.page) return
    s.page = folio
    poses++
  }
  visiter(data, (node, id) => {
    const s = sourceDe(node)
    if (s) poser(s, id, [citationDe(node)])
    if (!Array.isArray(node.alsoIn)) return
    node.alsoIn.forEach((a, i) => { if (sourceDe({ source: a })) poser(a, `${id}.alsoIn[${i}]`, refsALaLigne(a.note)) })
  })
  return poses
}

/** `texte` cite-t-il une ligne du livre `abbr`, par son sigle ? PUR. @param {unknown} texte @param {string} abbr */
export const citeSonLivre = (texte, abbr) =>
  citationsALaLigne(texte).some((c) => c.abbr.toUpperCase() === abbr.toUpperCase())

/**
 * Les entrées sourcées d'un livre EXTRAIT (`abbrOf` non nul) dont rien ne prouve la page : ni citation à la ligne de ce
 * livre, ni renvoi à l'illustration de la page déclarée (`l’illustration p.N`), ni prose (`desc`, `descRef`), que
 * `folioIntegrity.mjs` juge. PUR.
 * @param {unknown} data @param {string} file @param {(bookId:string)=>string|null|undefined} abbrOf
 * @returns {{key:string,book:string,page:number}[]}
 */
export function entreesSansPreuve(data, file, abbrOf) {
  const out = []
  visiter(data, (node, id) => {
    const s = sourceDe(node)
    const abbr = s && abbrOf(s.book)
    if (!abbr || typeof node.desc === 'string' || node.descRef) return
    const cite = citationDe(node)
    if (citeSonLivre(cite, abbr) || Number(/illustration p\.(\d+)/.exec(cite ?? '')?.[1]) === s.page) return
    out.push({ key: `${file}#${id}`, book: s.book, page: s.page })
  })
  return out
}

/** Confronte les entrées à leur folio mesuré. `abbrOf(bookId)` donne l'abréviation du livre,
 *  `chapterLines(abbr, ch)` ses lignes (ou `null` : livre non extrait / chapitre absent).
 *  `ignored` rend la COUVERTURE du détecteur : chaque entrée non jugée y figure avec SON motif
 *  (`folioGoverningWhy`), pour être comptée et verrouillée plutôt que perdue en silence. La citation jugée est la
 *  première du livre déclaré : un titre, ou le renvoi à un autre livre, peut l'ouvrir. PUR.
 *  @param {{file:string,id:string,book:string,page:number,cite:string}[]} entries
 *  @param {(bookId:string)=>string|undefined} abbrOf
 *  @param {(abbr:string,ch:number)=>string[]|null} chapterLines
 *  @returns {{scanned:number, violations:{key:string,file:string,id:string,cite:string,page:number,folio:number|string}[], ignored:{key:string,file:string,id:string,cite:string,page:number,reason:string}[]}} */
export function auditAlignment(entries, abbrOf, chapterLines) {
  const violations = []
  const ignored = []
  let scanned = 0
  for (const e of entries) {
    const key = `${e.file}#${e.id}`
    const abbr = abbrOf(e.book)
    // La citation doit désigner LE livre de l'ancre : une `note` qui ne renvoie qu'à un AUTRE livre
    // ne dit rien du folio déclaré ici.
    const parsed = abbr && citationsALaLigne(e.cite).find((c) => c.abbr.toUpperCase() === abbr.toUpperCase())
    if (!parsed) {
      ignored.push({ key, file: e.file, id: e.id, cite: e.cite, page: e.page, reason: 'hors-forme' })
      continue
    }
    const { folio, reason, plage } = folioGoverningWhy((ch) => chapterLines(abbr, ch), parsed.chapter, parsed.line)
    if (plage) {
      scanned++
      if (e.page < plage.page || e.page > plage.pageFin) violations.push({ key, file: e.file, id: e.id, cite: e.cite, page: e.page, folio: plageEnTexte(plage.page, plage.pageFin) })
      continue
    }
    if (folio === null) {
      ignored.push({ key, file: e.file, id: e.id, cite: e.cite, page: e.page, reason })
      continue
    }
    scanned++
    if (folio !== e.page) violations.push({ key, file: e.file, id: e.id, cite: e.cite, page: e.page, folio })
  }
  return { scanned, violations, ignored }
}

/** Les lignes des chapitres d'un livre, lues au `lecteur` (`textes`, cache par livre puis par (abbr, chapitre)).
 *  @param {{ id: string, abbr: string }[]} books
 *  @param {import('../../source/lieux.mjs').LecteurDesFolios} [lecteur] */
export function makeChapterReader(books, lecteur = LECTEUR_DU_DISQUE) {
  const textesParLivre = new Map()
  const cache = new Map()
  return (abbr, ch) => {
    const key = `${abbr}|${ch}`
    if (cache.has(key)) return cache.get(key)
    const id = livreDuSigle(abbr, books)?.id
    let res = null
    if (id) {
      if (!textesParLivre.has(id)) textesParLivre.set(id, lecteur.textes(id))
      const textes = textesParLivre.get(id)
      const f = fichierDuChapitre(textes.map((t) => t.fichier), ch)
      if (f) res = textes.find((t) => t.fichier === f).texte.split('\n')
    }
    cache.set(key, res)
    return res
  }
}

/** Audit complet de `src/data/*.json`, le Source lu au `lecteur` : l'alignement, et les entrées sans preuve. @param {string} dataDir
 *  @param {import('../../source/lieux.mjs').LecteurDesFolios} [lecteur] */
export function auditDataDir(dataDir, lecteur = LECTEUR_DU_DISQUE) {
  const books = JSON.parse(readFileSync(join(dataDir, 'books.json'), 'utf8'))
  const chapterLines = makeChapterReader(books, lecteur)
  const abbrOf = (id) => sigleDe(id, books)
  const entries = []
  const sansPreuve = []
  for (const f of listerDossier(dataDir).filter((x) => x.endsWith('.json'))) {
    const data = JSON.parse(readFileSync(join(dataDir, f), 'utf8'))
    entries.push(...citedEntries(data, f))
    sansPreuve.push(...entreesSansPreuve(data, f, abbrOf))
  }
  return { ...auditAlignment(entries, abbrOf, chapterLines), sansPreuve }
}
