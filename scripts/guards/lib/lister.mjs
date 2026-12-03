// Lecteur de disque à ORDRE TOTAL — source UNIQUE des listings de répertoire des générateurs de
// dérivés et des libs qu'ils atteignent (#1679 L3b, incident #1620). Trois fonctions, aucune option
// de comparateur : l'ordre est une PROPRIÉTÉ du lecteur, pas une décision de chaque site.
//
// Pourquoi ici et pas dans chaque générateur : un doc dérivé généré sous Windows peut différer de sa
// régénération sur le runner Linux — NTFS rend un listing trié sans tenir compte de la casse, ext4
// rend l'ordre d'un hash — et le rouge de CI est alors MUET (le `.md` committé est simplement
// périmé). L'ordre des racines décide de l'ordre des sites cités par un rapport : sans ordre total,
// le même dépôt rend deux `.md` différents selon la machine.

import { readdirSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { exigerLaPorte } from './serrureDesProjets.mjs'

/** Les comparateurs d'ordre total vivent dans `src/lib/ordre.mjs`, module pur ; ce lecteur les
 *  ré-exporte pour ses consommateurs. */
export { parUnitesDeCode, parLibelle } from '../../../src/lib/ordre.mjs'

/** Erreur d'une lecture de chemin ABSENT du disque, nom impossible compris (`ENAMETOOLONG`, #2603) :
 *  la définition UNIQUE d'« absent » des lecteurs de chemin. */
export const cheminAbsent = (erreur) => ['ENOENT', 'ENOTDIR', 'ENAMETOOLONG'].includes(erreur?.code)

/**
 * Noms des enfants DIRECTS de `dir`, triés par unités de code.
 * @param {string} dir
 * @param {{ absent?: 'lever' | 'vide', porte?: object }} [options] `absent: 'vide'` rend `[]` quand le dossier est
 *   `cheminAbsent` ; toute AUTRE erreur lève (une lecture refusée n'est pas un dossier vide). `porte` : la passe
 *   (`porteDesProjets.mjs`) qu'exige un dossier sous `projets/` (`exigerLaPorte`).
 * @returns {string[]}
 */
export function listerDossier(dir, { absent = 'lever', porte } = {}) {
  exigerLaPorte(resolve(dir), porte, 'listerDossier')
  let noms
  try {
    noms = readdirSync(dir)
  } catch (err) {
    if (absent === 'vide' && cheminAbsent(err)) return []
    throw err
  }
  return noms.sort()
}

/**
 * Enfants DIRECTS de `dir` avec leur `nature` (lue du `Dirent`), triés par nom en unités de code.
 * @param {string} dir
 * @param {{ absent?: 'lever' | 'vide', porte?: object }} [options] `absent: 'vide'` rend `entrees: []` quand le
 *   dossier est `cheminAbsent` — nature `other` pour un chemin qui n'est pas un dossier (ENOTDIR),
 *   `absent` sinon ; toute AUTRE erreur lève. `porte` : comme `listerDossier`.
 * @returns {{ nature: 'directory' | 'absent' | 'other', entrees: { nom: string, nature: 'file' | 'directory' | 'link' | 'other' }[] }}
 */
export function listerEntrees(dir, { absent = 'lever', porte } = {}) {
  exigerLaPorte(resolve(dir), porte, 'listerEntrees')
  let entrees
  try {
    entrees = readdirSync(dir, { withFileTypes: true })
  } catch (err) {
    if (absent === 'vide' && cheminAbsent(err)) return { nature: err.code === 'ENOTDIR' ? 'other' : 'absent', entrees: [] }
    throw err
  }
  return { nature: 'directory', entrees: entrees.map((e) => ({ nom: e.name, nature: e.isSymbolicLink() ? 'link' : e.isFile() ? 'file' : e.isDirectory() ? 'directory' : 'other' })).sort((a, b) => a.nom < b.nom ? -1 : a.nom > b.nom ? 1 : 0) }
}

/**
 * MOTIF de chemin de dépôt → expression régulière, aux règles de `.gitattributes` :
 *   · `*` ne traverse JAMAIS `/` ;
 *   · `**` entre deux `/` vaut ZÉRO ou PLUSIEURS dossiers : le motif atteint la page posée à la
 *     racine comme celle posée sous un dossier de cœur ;
 *   · `{a,b}` dans un segment vaut l'une de ses alternatives, sans imbrication (motif d'`import.meta.glob`
 *     de Vite, `src/test-setup.ts`).
 * C'est la grammaire que ce dépôt ÉCRIT (le motif des catalogues de l'Atlas,
 * `scripts/raw/motif-catalogues.mjs`, en aiguillage de fusion et en cible de générateur). Le PATHSPEC
 * git nu ne la partage PAS — il est en `fnmatch` sans `FNM_PATHNAME`, où `*` traverse `/` et où
 * `**` suivi d'un `/` exige un dossier réel ; seule la magie `:(glob)` la lui donne.
 * SEUL site du dépôt qui sait lire un motif.
 * @param {string} motif @returns {RegExp}
 */
export function motifDeGlob(motif) {
  const segments = String(motif).split('/')
  let corps = ''
  segments.forEach((seg, i) => {
    const suivi = i < segments.length - 1
    // `**` MÉDIAN consomme son propre `/` (d'où zéro dossier possible) ; FINAL, il prend tout le
    // reste du chemin, dossiers compris.
    if (seg === '**') { corps += suivi ? '(?:[^/]+/)*' : '.*'; return }
    corps += seg.split(/(\\.|\{(?:\\.|[^{}\\])*\})/).map((morceau) => /^\{.*\}$/.test(morceau)
      ? `(?:${morceau.slice(1, -1).split(',').map(litteralDeMotif).join('|')})`
      : litteralDeMotif(morceau)).join('') + (suivi ? '/' : '')
  })
  return new RegExp(`^${corps}$`)
}

/** #4981 */
export const litteralPourGlob = (chemin) => chemin.replace(/[*?[\]{}\\]/g, '\\$&')

const litteralDeMotif = (morceau) => morceau.replace(/\\([*?[\]{}\\])|[*.+?^${}()|[\]\\]/g,
  (jeton, echappe) => jeton === '*' ? '[^/]*' : '\\' + (echappe ?? jeton))

const motifsCompiles = new Map()
/** Ce chemin est-il visé par ce motif ? Séparateurs POSIX, quelle que soit la plateforme. */
export const correspondGlob = (chemin, motif) => {
  const cle = String(motif)
  let expression = motifsCompiles.get(cle)
  if (!expression) {
    expression = motifDeGlob(cle)
    if (motifsCompiles.size >= 256) motifsCompiles.delete(motifsCompiles.keys().next().value)
    motifsCompiles.set(cle, expression)
  }
  return expression.test(String(chemin ?? '').replace(/\\/g, '/'))
}

/** Ce chemin est-il couvert par ce PATHSPEC git nu (sans magie, sans `?` ni `[…]`) ? `fnmatch` sans
 *  `FNM_PATHNAME` : `*` traverse `/` ; un dossier couvre ce qu'il contient ; `''` couvre tout. */
export const couvertParPathspec = (chemin, spec) =>
  new RegExp(`^${spec.split('*').map((morceau) => morceau.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('.*')}${spec === '' ? '' : '(?:/|$)'}`).test(chemin)

/**
 * Chemins RELATIFS POSIX des FICHIERS sous `dir`, à toute profondeur : dossiers parcourus dans
 * l'ordre trié ET résultat trié (le tri final décide, la marche ne fait que le rendre lisible).
 * Le type d'une entrée est sa `nature` dans `listerEntrees` (le `Dirent`) :
 * seul un `directory` est descendu ; un lien (jonction NTFS comprise, lien mort compris) et une
 * entrée `other` sont rendus comme un fichier. Un `DT_UNKNOWN` est typé par Node d'un `lstatSync`
 * (`getDirent`, `lib/internal/fs/utils.js`).
 * @param {string} dir
 * @param {{ filtre?: (rel: string) => boolean, descendre?: (rel: string) => boolean,
 *           absent?: 'lever' | 'vide', porte?: object }} [options] `filtre` retient les FICHIERS, `descendre`
 *   autorise l'entrée dans un DOSSIER — les deux reçoivent le chemin relatif POSIX. `porte` : la passe qu'exige
 *   une racine DANS une zone gardée, refusée sans elle ; une zone gardée sous la racine que la passe n'admet pas
 *   entière n'est pas descendue (`exigerLaPorte`).
 * @returns {string[]}
 */
export function listerArbre(dir, { filtre, descendre, absent = 'lever', porte } = {}) {
  const exclues = new Set(exigerLaPorte(resolve(dir), porte, 'listerArbre', { ancetres: true }).map(({ sous }) => sous))
  const out = []
  const marcher = (rel) => {
    for (const { nom, nature } of listerEntrees(rel ? join(dir, rel) : dir, { absent, porte }).entrees) {
      const enfant = rel ? `${rel}/${nom}` : nom
      if (nature === 'directory') {
        if (!exclues.has(enfant) && (!descendre || descendre(enfant))) marcher(enfant)
      } else if (!filtre || filtre(enfant)) out.push(enfant)
    }
  }
  marcher('')
  return out.sort()
}

/** Racine du dépôt, déduite de l'emplacement de ce module (`scripts/guards/lib`). */
const RACINE_DU_DEPOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..')

/**
 * Les documents d'un corpus en DESCRIPTEUR (dossier relatif à `racine`, suffixe, récursivité), en chemins RELATIFS à
 * `racine` (`<dossier>/<rel>`), séparateur `/`, triés par unités de code (`listerArbre`). Un dossier absent LÈVE.
 * @param {{ readonly dossier: string, readonly suffixe: string, readonly recursif: boolean }} corpus
 * @param {string} [racine] racine du dépôt (le dépôt par défaut).
 * @param {{ porte?: object }} [options] la passe qu'exige un dossier sous `projets/` (`listerArbre`).
 * @returns {string[]}
 */
export const cheminsDuCorpus = (corpus, racine = RACINE_DU_DEPOT, { porte } = {}) =>
  listerArbre(join(racine, corpus.dossier), { descendre: () => corpus.recursif, filtre: (rel) => rel.endsWith(corpus.suffixe), porte })
    .map((rel) => `${corpus.dossier}/${rel}`)
