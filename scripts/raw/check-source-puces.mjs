// Garde de la PUCE IMPRIMÉE LUE COMME UN JETON. Les PDF sources impriment leurs listes avec
// un glyphe d'ornement (Core Rulebook 5e : le chiffre `0` de la police `onlyskulls`, un petit
// crâne) ; l'extraction Marker rend le CODE du glyphe, pas la puce. La ligne extraite porte alors un
// caractère que la page n'imprime nulle part, et toute fiche d'Atlas qui la cite cite un fantôme.
//
// CE QUI EST UN SITE : une LISTE dont au moins DEUX items consécutifs s'ouvrent par le MÊME jeton
// d'un seul caractère (`- 0 Texte` / `- 0 Texte`, ou sans marqueur `0 Texte` / `0 Texte` quand
// l'extraction a aussi perdu le `- `). Le jeton n'est écrit NULLE PART ici : c'est sa RÉPÉTITION qui
// le désigne — un livre dont la puce se lit `O`, `Q` ou `•` entre par la même porte, sans une ligne
// de plus.
// CE QUI N'EN EST PAS : une liste réellement NUMÉROTÉE (`0`, `1`, `2`…), dont les jetons DIFFÈRENT
// d'un item à l'autre ; c'est la contre-épreuve du banc.
// COUVERTURE DITE — deux formes restent invisibles, et le banc les DIT :
//  · l'item ISOLÉ (liste d'UN seul item, ou item sans frère portant le même jeton) : la répétition
//    EST le signal, et un item seul ne se distingue pas d'une valeur légitime en tête de ligne
//    (`0 Wounds`) ;
//  · la puce INTERNE à une ligne (colonnes de la page effondrées par l'extraction sur une seule
//    ligne, `- *Ablaze* 0 *Besmirched*`) : le jeton n'y ouvre pas la ligne.
//
// AUCUN STOCK : tout site mesuré est refusé. Le jeton PART du `Source/` si la page n'imprime qu'une
// puce (il devient `- ` là où l'extraction l'a perdu) — docs/ajouter-un-livre-source.md.
//
// Re-run : node scripts/raw/check-source-puces.mjs
import { BOOKS, livreDuDossier } from './_lib.mjs'
import { LECTEUR_DU_DISQUE } from '../source/lieux.mjs'
import { estNomDExtraction } from '../../src/data/schemas/source/decoupe/chapitre.ts'
import { normText } from '../../src/data/schemas/source/decoupe/unites.ts'
import { exigerRacineAtlas } from './lib/entree-atlas.mjs'

/** Longueur de l'ouverture citée dans la réf : assez pour nommer l'item, assez court pour survivre à
 *  une réparation de césure plus loin dans la ligne. */
const OUVERTURE = 60

// Un item de liste dont le CONTENU s'ouvre par un jeton d'UN caractère suivi d'une espace. Le
// marqueur `- ` est OPTIONNEL : l'extraction le perd là où la puce imprimée était seule sur sa
// colonne, et la classe est la même. Le jeton doit être suivi d'un contenu : `- 0 ` nu n'est rien.
// La PONCTUATION DE STRUCTURE Markdown est hors jeu (`STRUCTURE`) : un marqueur de liste, une
// rangée de table, un titre ou une citation ne sont pas des glyphes imprimés sur la page, et un
// `|` répété d'une rangée à l'autre nommerait toutes les tables du corpus.
const STRUCTURE = '-*+>|#='
const ITEM = new RegExp(`^[ \\t]*(?:- )?([^\\s${STRUCTURE.replace(/[-*+|]/g, '\\$&')}]) (\\S.*)$`)
// Le jeton est HORS DE LA PHRASE : ce qui le suit OUVRE un item (majuscule, nombre, citation ou incise,
// ou habillage Markdown d'un intitulé). Sans cette borne, toute prose anglaise ouvrant deux paragraphes par
// « A … » se lirait comme un item à jeton `A`, et aucune de ces suites n'est un glyphe.
const OUVRE_UN_ITEM = /^(?:\*|\+?\d|\p{Pi}|\p{Ps}|\p{Lu})/u
// Le jeton lui-même n'est jamais une PONCTUATION OUVRANTE. Un caractère de catégorie Unicode `Pi`
// ou `Ps` (`«`, `“`, `‹`, `(`, `[`…) ouvre une citation ou une incise dont la page IMPRIME le
// signe : ce qui suit est du texte cité, pas un item. Propriété de la catégorie, aucune liste de
// caractères ni de livre. À ne pas confondre avec `OUVRE_UN_ITEM`, qui admet `[` en position de
// CONTENU (un intitulé entre crochets), APRÈS le jeton.
const PONCTUATION_OUVRANTE = /^[\p{Pi}\p{Ps}]$/u

// Deux jetons d'un caractère sont des MOTS de la phrase, et la page les imprime : l'article anglais
// devant un nom (`A Dwarf may…`) et le nombre devant l'abréviation de son unité (`5 PX pour…`). Une
// puce dont le glyphe se lirait `A` devant une majuscule reste donc invisible.
const DANS_LA_PHRASE = /^(?:A \p{Lu}\p{Ll}|\d \p{Lu}{2,3}(?!\p{L}))/u

/** Le jeton d'ouverture d'une ligne et son contenu, ou `null` (PUR). */
export function jetonDeLigne(ligne) {
  const m = ITEM.exec(String(ligne).replace(/\r$/, ''))
  if (!m || PONCTUATION_OUVRANTE.test(m[1]) || !OUVRE_UN_ITEM.test(m[2]) || DANS_LA_PHRASE.test(`${m[1]} ${m[2]}`)) return null
  return { jeton: m[1], contenu: m[2] }
}

/** RÉF d'un site : le JETON et l'ouverture NORMALISÉE du premier item de la suite — du contenu,
 *  jamais une position. */
export const refDeSuite = (jeton, contenu) => `« ${jeton} » :: ${normText(contenu).slice(0, OUVERTURE)}`

/**
 * Sites d'UN chapitre (PUR : aucun accès disque) : les suites d'au moins DEUX items consécutifs
 * partageant le même jeton. Une ligne VIDE ne rompt pas la suite (l'extraction sépare souvent les
 * items par un blanc) ; toute autre ligne la rompt.
 * @param {string} texte @param {string} fichier @returns {import('../guards/lib/stock.mjs').Site[]}
 */
export function sitesDuChapitre(texte, fichier) {
  const out = []
  let suite = null
  const solder = () => {
    if (suite && suite.items.length >= 2) out.push({ fichier, ref: refDeSuite(suite.jeton, suite.items[0]) })
    suite = null
  }
  for (const ligne of String(texte).split('\n')) {
    if (ligne.trim() === '') continue
    const item = jetonDeLigne(ligne)
    if (!item) { solder(); continue }
    if (suite && suite.jeton === item.jeton) { suite.items.push(item.contenu); continue }
    solder()
    suite = { jeton: item.jeton, items: [item.contenu] }
  }
  solder()
  return out
}

/** Chemin POSIX d'un chapitre depuis la racine du dépôt (`Source/<livre>/<NN - X>.md`). */
const cheminDe = (dir, file) => `${String(dir).split('\\').join('/').replace(/\/$/, '')}/${file}`

/** Balaie le dossier d'un livre du registre (`livreDuDossier`), lu par `lecteur` (`lieux.mjs`) → sites de tous
 *  ses chapitres. @param {string} dir @param {import('../source/lieux.mjs').LecteurDesFolios} [lecteur] */
export function scanBookDir(dir, lecteur = LECTEUR_DU_DISQUE) {
  const livre = livreDuDossier(dir)
  const out = []
  // Toute la FORME servie est jugée, l'index compris : il porte des puces comme un chapitre.
  for (const { fichier, texte } of livre ? lecteur.textes(livre.id) : []) {
    if (estNomDExtraction(fichier)) out.push(...sitesDuChapitre(texte, cheminDe(dir, fichier)))
  }
  return out
}

/** Balaie tous les livres de `books` (BOOKS par défaut), lus par `lecteur` → sites agrégés, dans l'ordre du corpus.
 *  @param {[string, string][]} [books] @param {import('../source/lieux.mjs').LecteurDesFolios} [lecteur] */
export function scanAllBooks(books = BOOKS, lecteur = LECTEUR_DU_DISQUE) {
  const out = []
  for (const [, dir] of books) out.push(...scanBookDir(dir, lecteur))
  return out
}

function main() {
  const sites = scanAllBooks()
  for (const s of sites) console.error(`${s.fichier} — ${s.ref}`)
  console.log(`puces lues comme un jeton : ${sites.length} site(s)`)
  if (sites.length) process.exitCode = 1
}

if (import.meta.main) {
  exigerRacineAtlas()
  main()
}
