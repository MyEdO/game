// Les fiches de l'Atlas lues pour un lecteur humain : une section `## ` par sujet, ses blocs de règle, le livre de chacun.
// Ce qui s'adresse à l'agent (sources, renvois, constats, citations en bloc, lectures maison) ne passe pas.
import { REGISTRE_LIVRES, livreDuSigle, pagesDeLAtlas, readText, refRe, texteDuChapitre } from '../../raw/_lib.mjs'
import { ancresDePage } from '../../raw/lib/ancres.mjs'
import { LECTEUR_DU_DISQUE } from '../../source/lieux.mjs'

export const ATLAS = 'docs/raw'

/** Les marques d'une règle de supplément, en fin de puce ou de paragraphe : elle redit le livre de base de la 4e, ou elle en
 *  change une règle que la 5e a réécrite. */
export const MARQUES = { '<!-- redite -->': 'redite', '<!-- réécrit en 5e -->': 'reecrit' }

/** Le livre de base de chaque édition. */
export const LIVRE_DE_COEUR = Object.fromEntries(REGISTRE_LIVRES.filter((b) => b.coeur).map((b) => [b.coeur, b]))

const TITRE_D_AGENT = /^(silence raw|écart raw|bilan|hors-taxonomie|sommaire|note raw|lecture|termes non|schéma|implémente|voir aussi|section d\b|appendix iv|note de lecture|laissé au mj|le code|hors couverture)/i
const PARAGRAPHE_D_AGENT = /^(>|⚠|---|<!--|\*\(|\*—|\*?Réf|\W*(Sources?(?: RAW)?\s*:|Sources? RAW|Preuve d.implémentation|Voir aussi|Implémente|Dépendances|Silence|Lectures? (maison|retenue|du jeu)|Écart|Constat|Contradiction|Décision d'orchestrateur|Alternatives? écartées?|Texte verbatim complet|Arbitrages?|Code|État du code|Orchestration|Note d'implémentation|Dettes?|(Texte|Note de) (verbatim|transcription))\b|Chaque étape porte|.*bornes de la plage :|.*\(arbitrages? maison|.*\*\*complète\*\* les règles)/i
const LECTURE_REVISABLE = /lectures? [^.:]*révisables?/i
const PUCE = /^\s*([-*] |\d+\. )/

/** @typedef {{ genre: 'titre' | 'table' | 'puce' | 'texte' | 'citation', md: string, marque: 'redite' | 'reecrit' | null }} Bloc */
/** @typedef {{ id: string, coeur: string, domaine: string, aire: string, titre: string, regle?: string, blocs: Bloc[] }} Section */

const genreDe = (md) => (/^#{3,5} /.test(md) ? 'titre' : md.startsWith('|') ? 'table' : PUCE.test(md) ? 'puce' : 'texte')

/** Les morceaux d'un corps de section : titres, tables, puces et paragraphes, chacun seul. */
const morceaux = (corps) => corps
  .replace(/^(#{3,5} .+)$/gm, '\n$1\n')
  .replace(/^(\|.*)\n(?!\|)/gm, '$1\n\n')
  .replace(/^((?!>).*\S.*)\n(?=>)/gm, '$1\n\n')
  .split(/\n\s*\n/)
  .flatMap((b) => (/^\s*\|/.test(b) ? [b] : b.split(/\n(?=\s*(?:[-*] |\d+\. ))/)))
  .map((b) => b.trim())
  .filter(Boolean)

/** Les blocs de règle d'un corps de section. PURE. @param {string} corps @returns {Bloc[]} */
export function blocsDeRegle(corps) {
  const blocs = []
  let titreDAgent = false
  let suite = false
  let annonce = false
  for (const brut of morceaux(corps)) {
    const annoncee = annonce && brut.startsWith('>')
    annonce = false
    const [balise, marque = null] = Object.entries(MARQUES).find(([m]) => brut.includes(m)) ?? []
    const md = brut.replace(balise ?? '', '').trim()
    const genre = genreDe(md)
    if (genre === 'titre') {
      titreDAgent = TITRE_D_AGENT.test(md.replace(/^#+ /, ''))
      suite = false
    }
    if (titreDAgent) continue
    if (annoncee) {
      blocs.push({ genre: 'citation', md: md.replace(/^> ?/gm, ''), marque })
      continue
    }
    if (suite && genre === 'puce') continue
    suite = false
    if (genre !== 'table' && genre !== 'titre' && (PARAGRAPHE_D_AGENT.test(md) || LECTURE_REVISABLE.test(md))) {
      suite = md.endsWith(':')
      continue
    }
    blocs.push({ genre, md, marque })
    annonce = md.endsWith(':')
  }
  return blocs.filter((b, i) => b.genre !== 'titre' || (blocs[i + 1] && blocs[i + 1].genre !== 'titre'))
}

/** La partie écrite pour un lecteur, au format de `regles.mjs` : elle seule passe quand la section en a une. */
const PARTIE_REGLE = /^### Règle\n(.*?)(?=^#{2,3} |^---$|(?![^]))/ms

/** Les sections d'une fiche. PURE. @param {{ coeur: string, domaine: string, texte: string }} fiche @returns {Section[]} */
export function sectionsDe({ coeur, domaine, texte }) {
  const lignes = texte.split('\n')
  const titres = ancresDePage(texte).filter((a) => a.niveau === 2)
  const aire = lignes[0].replace(/^# Atlas RAW — /, '').replace(/ \(.*$/, '')
  return titres.flatMap(({ ancre, titre, ligne }, i) => {
    if (TITRE_D_AGENT.test(titre)) return []
    const corps = lignes.slice(ligne, (titres[i + 1]?.ligne ?? lignes.length + 1) - 1).join('\n')
    const regle = PARTIE_REGLE.exec(corps)?.[1]
    if (regle) return [{ id: `${coeur}/${domaine}#${ancre}`, coeur, domaine, aire, titre, regle, blocs: [] }]
    const blocs = blocsDeRegle(corps)
      .filter((b) => b.genre !== 'citation' || LIVRE_DE_COEUR[coeur].language === 'VF')
    return blocs.length ? [{ id: `${coeur}/${domaine}#${ancre}`, coeur, domaine, aire, titre, blocs }] : []
  })
}

/** Toutes les sections de règle de l'Atlas, fiche par fiche. @returns {Section[]} */
export const sectionsDeLAtlas = () => pagesDeLAtlas(ATLAS, { classes: ['fiche'] })
  .flatMap(({ coeur, nom, chemin }) => sectionsDe({ coeur, domaine: nom.replace(/\.md$/, ''), texte: readText(chemin) }))

const FICHIER_DU_DEPOT = /`[^`]*(?:\b(?:src|scripts|docs)\/|\.(?:ts|mjs|json)\b)[^`]*`/
const PARENTHESE_DE_CODE = /\s*\((?=[^()]*`(?:[^`]*(?:[a-z][A-Z]|[a-z]-[a-z]))[^`]*`)[^()]*(?:\([^()]*\)[^()]*)*\)/g

/** Une phrase qui ne parle que de l'Atlas : un renvoi à une autre fiche, une lecture maison. */
const PHRASE_D_AGENT = /\b(?:topics?|(?<!à )aires?|arbitrages?|non retranscrit\w*|n['’]est inventée)\b|\bportée?s? par \[|^\W*(?:Lecture|Silence)\b/i

/** Une parenthèse qui renvoie à une autre fiche ou à un ticket ne garde que ses réfs. */
const PARENTHESE_DE_RENVOI = /\s*\((?=[^()]*(?:\([^()]*\)[^()]*)*(?:\]\(|\b(?:topics?|aires?|fiches?)\b|#\d{3}))[^()]*(?:\([^()]*\)[^()]*)*\)(?!\])/g
const sansRenvoi = (parenthese) => {
  const refs = refsDe(parenthese)
  return refs.length ? ` (${refs.map(({ sigle, ch, ligne }) => `\`${sigle} ${ch} l.${ligne}\``).join(', ')})` : ''
}

/** Le nom d'une autre fiche accolé à une règle : « — aire `combat` », « , topic [ATTACKING](#attacking) ». */
const FICHE = '(?:`[^`]+`|\\[[^\\]]+\\]\\([^)]*\\))(?: \\(fiche à extraire\\))?'
const FICHE_ACCOLEE = new RegExp(`(?: —|[,;]) (?:aires?|topics?|fiches?) ${FICHE}(?:(?: /|,| et) ${FICHE})*`, 'g')

/** Une table sans la colonne qui dit dans quelle fiche vit chaque ligne. */
function sansColonneDAire(md) {
  const lignes = md.split('\n').map((l) => l.split(/(?<!\\)\|/))
  const aire = lignes[0].findIndex((c) => c.trim() === 'Aire')
  return aire < 0 ? md : lignes.map((l) => l.toSpliced(aire, 1).join('|')).join('\n')
}

/** Un texte sans ses phrases qui renvoient ailleurs ou nomment un fichier du dépôt, ni ses parenthèses qui nomment un symbole. */
const sansCode = (md) => (genreDe(md) === 'table'
  ? sansColonneDAire(md)
  : md.replace(PARENTHESE_DE_RENVOI, sansRenvoi).replace(FICHE_ACCOLEE, '')
    .split(/(?<=[.!?])\s+(?=[\p{Lu}*«`])/u).filter((phrase) => !FICHIER_DU_DEPOT.test(phrase) && !PHRASE_D_AGENT.test(phrase)).join(' ').replace(PARENTHESE_DE_CODE, ''))

const ancresDesPages = new Map()
/** Les pages imprimées d'un chapitre : `[ligne de l'ancre, folio]`, dans l'ordre. */
function pagesDuChapitre(sigle, ch) {
  const cle = `${sigle} ${ch}`
  if (!ancresDesPages.has(cle)) {
    const texte = texteDuChapitre(sigle, ch, LECTEUR_DU_DISQUE)?.texte ?? ''
    ancresDesPages.set(cle, texte.split('\n').flatMap((l, i) => [...l.matchAll(/data-folio="(\d+)"/g)].map((m) => [i + 1, Number(m[1])])))
  }
  return ancresDesPages.get(cle)
}

/** La page imprimée d'une ligne du Source, ou `null` : avant la première ancre du chapitre, la page précédente. */
export function pageDe(sigle, ch, ligne) {
  const pages = pagesDuChapitre(sigle, ch)
  if (!pages.length) return null
  return pages.findLast(([l]) => l <= ligne)?.[1] ?? pages[0][1] - 1
}

/** Les réfs d'un texte, `{ sigle, ch, ligne }`. */
export const refsDe = (texte) => [...texte.matchAll(refRe())].map(([, sigle, ch, ligne]) => ({ sigle, ch, ligne: Number(ligne) }))

const PARENTHESE_DE_REF = new RegExp(`\\s*\\((?:[^()]*?${refRe().source}[^()]*?)\\)`, 'g')
const CODE_DE_REF = new RegExp(`\\s*\`[^\`]*?${refRe().source}[^\`]*\``, 'g')

/** Les pages d'un groupe de réfs, `⟦5e p. 164⟧`, un livre de cœur par son édition. */
function pagesEcrites(texte) {
  const parLivre = new Map()
  for (const { sigle, ch, ligne } of refsDe(texte)) {
    const page = ch && pageDe(sigle, ch, ligne)
    if (!page) continue
    const nom = livreDuSigle(sigle).coeur ?? sigle
    parLivre.set(nom, (parLivre.get(nom) ?? new Set()).add(page))
  }
  const ecrit = [...parLivre].map(([nom, pages]) => `${nom} p. ${[...pages].sort((a, b) => a - b).join(', ')}`).join(' · ')
  return ecrit ? ` ⟦${ecrit}⟧` : ''
}

/** Une parenthèse à réfs : ce qu'elle explique reste, la citation qu'elle prouve et les réfs deviennent des pages. */
function parentheseEcrite(parenthese) {
  const glose = parenthese.trim().slice(1, -1)
    .replace(/« [^»]*»(?: ?—)?/g, '').replace(/`[^`]*`/g, '').replace(refRe(), '')
    .replace(/,? ?\baires?\b *$/, '').replace(/(?:^|[,;]) ?(?:voir|cf\.?|dont|et|[lv]\.[\d/, -]*)(?= ?(?:[,;]|$))/g, '')
    .replace(/\s*[—,;:](?=\s*(?:[—,;:]|$))/g, '').replace(/^[\s—,;:]+|[\s—,;:]+$/g, '')
  const pages = pagesEcrites(parenthese)
  return !/^(?:voir|cf|suite|renvoi|règle voisine|pages? \d|p\.\s?\d|LDB|WFJDR)/.test(glose) && /\p{Ll}{3,}.* .*\p{Ll}{2,}/u.test(glose) ? ` (${glose})${pages}` : pages
}

/** Des renvois au même livre qui se suivent n'en font qu'un. */
function reunies(suite, livre) {
  const pages = new Set([...suite.matchAll(/p\. ([^⟧]+)⟧/g)].flatMap(([, p]) => p.split(', ')))
  return `⟦${livre} ${[...pages].sort((a, b) => Number.parseInt(a, 10) - Number.parseInt(b, 10)).join(', ')}⟧`
}

/** Le Markdown d'un bloc pour un humain : les réfs deviennent des pages, les liens et les tickets disparaissent. */
export const pourHumain = (md) => sansCode(md)
  .replace(/^Hors du chapitre(?: — | ?: ?|, )/, '')
  .replace(PARENTHESE_DE_REF, parentheseEcrite)
  .replace(CODE_DE_REF, pagesEcrites)
  .replace(/\s*\(`?l\.[^)]*\)/g, '')
  .replace(/ ?\*\*\[au MJ\]\*\*/g, '')
  .replace(/\s*\([^()]{0,40}\bverbatim\b[^()⟦]{0,40}\)|(?: —|,)? ?\bverbatim\b/gi, '')
  .replace(/\b([Ll]e|[Dd]u|[Aa]u) RAW\b/g, '$1 livre')
  .replace(/ \(RAW\)| RAW\b/g, '')
  .replace(/,? ?\[`[^`\]]+\.md`\]\([^)]*\)/g, '')
  .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
  .replaceAll('`', '')
  .replace(/\s*\((?:LDB|CRB)[ \w./]*\)/g, '')
  .replace(/à (?:LDB|CRB)\b/g, 'au LDB')
  .replace(/\b(?:LDB|CRB)(?: \d+)?(?: p\. ?(\d+))?\b/g, (_, page) => `Livre de base${page ? ` p. ${page}` : ''}`)
  .replace(/,? ?\bl\.\d+(?:[-–]\d+)?(?:, l\.\d+(?:[-–]\d+)?)*/g, '')
  .replace(/#\d{3,5}/g, '')
  .replace(/\(\s*[,;]?\s*\)/g, '')
  .replace(/\([\s,;—]+/g, '(')
  .replace(/\(\)/g, '')
  .replace(/ — ?(?=[;.,)]|$)/gm, '')
  .replace(/ +([.,)])/g, '$1')
  .replace(/⟦([^⟧·]+ p\.) ([^⟧·]+)⟧(?: ⟦\1 ([^⟧·]+)⟧)+/g, reunies)
  .trim()
