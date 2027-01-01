// Lecteur de chapitres du `Source/` sur le DISQUE : la seule entrée/sortie de la chaîne de découpe.
// Le parsing lui-même vient de `src/data/schemas/source/decoupe/chapitre.ts` (source unique, pure) — ce module ne fait
// que résoudre `bookId → dossier → fichier de chapitre`, lire le texte (CRLF-robuste, `readText`) et
// mémoriser le chapitre parsé. Le `dir` d'un livre est relatif à la racine du dépôt (`books.json`) :
// listages et lectures s'y résolvent, d'où que le processus soit lancé (#3120).
// PASSERELLE de la serrure (`serrureDesProjets.mjs`, #5573) : toute lecture ou tout listage sous une zone gardée se juge
// (`exigerLaPorte`) AVANT les mémos `_cache` et `_chemins` ; la passe `porte`, que seule la porte du Source
// (`porteDuSource.mjs`) frappe, se transmet à `listerDossier`. `racine` (la racine du dépôt par défaut) est celle où se
// résout le `dir` d'un livre : un corpus de fixture (#5573, D8) est un paramètre, jamais une passe — une racine qui couvre
// `Source/` y est jugée comme le dépôt, et chaque mémo est indexé par sa racine.
import { readFileSync } from 'node:fs'
import { basename, join, resolve } from 'node:path'
import { listerDossier } from '../guards/lib/lister.mjs'
import { exigerLaPorte } from '../guards/lib/serrureDesProjets.mjs'
import { livreExtraitDe } from './registre-livres.mjs'
import { fichierDuChapitre, parseChapitre, prefixesDeChapitres } from '../../src/data/schemas/source/decoupe/chapitre.ts'
import { RACINE_DEPOT } from './adresses.mjs'

// Lecture CRLF-robuste (#604) -- SOURCE UNIQUE de lecture texte pour tout fichier Source/**/docs/raw/** :
// une copie de travail peut porter des fins de ligne CRLF ou mixtes sur un index git en LF.
// sectionsOf (coverage.mjs) decoupe les headings avec une regex de fin de ligne ancree sans flag m --
// or le '.' de regex exclut TOUT LineTerminator (dont \r, ECMA-262), donc le heading pattern echoue
// net des qu'une ligne se termine par \r (repro mesure : sectionsOf('# A\r\n## B\r\ntexte', 2)
// -> un seul '(integral)', la boundary H2 jamais vue). readText normalise \r\n/\r isole -> \n AU POINT
// DE LECTURE -- jamais dans les parseurs eux-memes (une seule couture, pas un remede par regex disperse).
// N'affecte pas JSON.parse (deja tolerant aux fins de ligne) ni les fichiers deja en LF (no-op).
// `porte` : la passe qu'exige un chemin d'une zone gardée (`exigerLaPorte`).
export const readText = (path, porte) => {
  exigerLaPorte(resolve(path), porte, 'readText')
  return readFileSync(path, 'utf8').replace(/\r\n|\r/g, '\n')
}

const _cache = new Map()
const _chemins = new Map()
const cleDe = (racine, bookId, ch) => `${resolve(racine)}|${bookId}|${ch}`

/** Juge par `passerelle` le dossier du livre extrait `bookId` sous `racine` et la passe `porte` (`exigerLaPorte`), s'il en a un. */
function jugerLeLivre(bookId, porte, passerelle, racine) {
  const dir = livreExtraitDe(bookId)?.dir
  if (dir) exigerLaPorte(resolve(racine, dir), porte, passerelle)
}

/** Les fichiers du dossier d'un livre extrait sous `racine`, ou `null` pour un livre sans dossier. */
function fichiersDuLivre(bookId, porte, racine) {
  const dir = livreExtraitDe(bookId)?.dir
  return dir ? { dir, fichiers: listerDossier(resolve(racine, dir), { absent: 'vide', porte }) } : null
}

/** Numéros de chapitre d'un livre, dans leur GRAPHIE de fichier, triés par ENTIER — l'index n'en est
 *  pas un (`prefixesDeChapitres`). @param {string} bookId @param {object} [porte] @param {string} [racine] @returns {string[]} */
export function chapitresDe(bookId, porte, racine = RACINE_DEPOT) {
  return prefixesDeChapitres(fichiersDuLivre(bookId, porte, racine)?.fichiers ?? [])
}

/** Le TEXTE BRUT (`readText`) de chaque `.md` du dossier d'un livre extrait sous `racine`, sommaire compris, dans l'ordre
 *  du listage ; `[]` pour un livre sans dossier. @param {string} bookId @param {object} [porte] @param {string} [racine]
 *  @returns {{ fichier: string, texte: string }[]} */
export function textesDuLivre(bookId, porte, racine = RACINE_DEPOT) {
  const livre = fichiersDuLivre(bookId, porte, racine)
  return (livre?.fichiers ?? []).filter((nom) => nom.endsWith('.md'))
    .map((fichier) => ({ fichier, texte: readText(resolve(racine, /** @type {{ dir: string }} */ (livre).dir, fichier), porte) }))
}

/**
 * Chemin du fichier de chapitre d'un livre, ou `null` — l'adresse d'un `descRef` ramenée au disque.
 * RELATIF à `racine` (celle du dépôt par défaut), composé depuis le `dir` de `books.json` par `path.join`, donc au
 * SÉPARATEUR DE LA PLATEFORME : `Source/Warhammer v4 - Livre de base version corrigee/21 - Psychologie.md`
 * sous POSIX, le même chemin à l'antislash sous Windows. C'est la clé de l'index de dépendance du plugin
 * Vite et la forme qu'un `git show <rév>:<chemin>` attend ; une lecture la passe par `cheminDuDepot`.
 * @param {string} bookId @param {string|number} ch @param {object} [porte] @param {string} [racine] @returns {string|null}
 */
export function cheminChapitre(bookId, ch, porte, racine = RACINE_DEPOT) {
  jugerLeLivre(bookId, porte, 'cheminChapitre', racine)
  const key = cleDe(racine, bookId, ch)
  if (!_chemins.has(key)) {
    const livre = fichiersDuLivre(bookId, porte, racine)
    const fichier = livre ? fichierDuChapitre(livre.fichiers, ch) : null
    _chemins.set(key, fichier ? join(livre.dir, fichier) : null)
  }
  return _chemins.get(key)
}

/** Nom du fichier d'un chapitre, ou `null`. @param {string} bookId @param {string|number} ch @param {object} [porte] @param {string} [racine] */
export function fichierChapitre(bookId, ch, porte, racine = RACINE_DEPOT) {
  const chemin = cheminChapitre(bookId, ch, porte, racine)
  return chemin ? basename(chemin) : null
}

/**
 * Chapitre PARSÉ (avec cache), ou `null` si le livre ou le fichier n'existe pas.
 * @param {string} bookId @param {string|number} ch @param {object} [porte] @param {string} [racine]
 * @returns {import('../../src/data/schemas/source/decoupe/bloc.ts').ChapitreParse | null}
 */
export function lireChapitre(bookId, ch, porte, racine = RACINE_DEPOT) {
  jugerLeLivre(bookId, porte, 'lireChapitre', racine)
  const key = cleDe(racine, bookId, ch)
  if (_cache.has(key)) return _cache.get(key)
  const chemin = cheminChapitre(bookId, ch, porte, racine)
  const out = chemin ? parseChapitre(readText(resolve(racine, chemin), porte)) : null
  _cache.set(key, out)
  return out
}

/**
 * OUBLIE le chapitre mémorisé : un `Source/` réécrit sous un processus qui dure (serveur de dev)
 * doit être relu, sans quoi le lecteur resservirait l'ancien texte. @param {string} bookId
 * @param {string|number} ch @param {string} [racine] @returns {boolean} `true` si un chapitre était mémorisé.
 */
export function oublierChapitre(bookId, ch, racine = RACINE_DEPOT) {
  _chemins.delete(cleDe(racine, bookId, ch))
  return _cache.delete(cleDe(racine, bookId, ch))
}
