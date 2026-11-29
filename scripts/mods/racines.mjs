// La RACINE D'UN MOD Claude Code (#2278), définie une fois : un enfant direct de `.claude/skills/` qui
// porte `.claude-plugin/plugin.json`. Lue sur le disque (garde `mods:check`, classement du push) ou sur
// une liste de chemins (miroir Codex, scripts/agents/compat-core.mjs). N'importe que `node:*` et des
// fichiers du dépôt : le classement du push la charge avant `npm ci` (scripts/gates/classerPush.mjs).
import { basename, dirname, join, resolve } from 'node:path'
import { listerEntrees } from '../guards/lib/lister.mjs'

/** Le manifeste qui fait d'une racine de `.claude/skills/` un mod, en chemin POSIX relatif à cette racine. */
export const MANIFESTE = '.claude-plugin/plugin.json'

/** Le dossier des skills, en chemin POSIX relatif à la racine du dépôt. */
export const SKILLS = '.claude/skills/'

const [DOSSIER_DU_MANIFESTE, FICHIER_DU_MANIFESTE] = MANIFESTE.split('/')
const [CLAUDE] = SKILLS.split('/')
const entrees = (dossier) => listerEntrees(dossier, { absent: 'vide' }).entrees
const contient = (dossier, nom, nature) => entrees(dossier).some((e) => e.nom === nom && e.nature === nature)
const estDossier = (chemin) => contient(dirname(chemin), basename(chemin), 'directory')
const porteManifeste = (racine) =>
  contient(racine, DOSSIER_DU_MANIFESTE, 'directory')
  && contient(join(racine, DOSSIER_DU_MANIFESTE), FICHIER_DU_MANIFESTE, 'file')

/** Le dossier nommé explicitement à `mods:check` porte-t-il le manifeste ? @param {string} dossier */
export function aUnManifesteDeMod(dossier) {
  return porteManifeste(resolve(dossier))
}

/**
 * Les racines de mod d'un dossier `.claude/skills` sur le disque : ses enfants qui portent `MANIFESTE`.
 * @param {string} dossierSkills
 * @returns {string[]} chemins absolus, triés
 */
export function racinesDeMods(dossierSkills) {
  const skills = resolve(dossierSkills)
  const parent = dirname(skills)
  if ((basename(parent) === CLAUDE && !estDossier(parent)) || !estDossier(skills)) return []
  return entrees(skills)
    .filter(({ nom, nature }) => nature === 'directory' && racineDuManifeste(`${SKILLS}${nom}/${MANIFESTE}`))
    .map(({ nom }) => join(skills, nom))
    .filter(porteManifeste)
}

/** La racine POSIX du mod que nomme un chemin de manifeste, ou `null`. @param {string} chemin */
export function racineDuManifeste(chemin) {
  if (!chemin.startsWith(SKILLS) || !chemin.endsWith(`/${MANIFESTE}`)) return null
  const racine = chemin.slice(0, -MANIFESTE.length)
  const enfant = racine.slice(SKILLS.length, -1)
  if (!enfant || enfant === '.' || enfant === '..' || enfant.includes('/') || enfant.includes('\\')) return null
  return racine
}

/**
 * Les racines de mod (`.claude/skills/<x>/`, slash final) que nomme une liste de chemins POSIX relatifs
 * à la racine du dépôt : `<x>` est un seul segment, et `.claude/skills/<x>/` + `MANIFESTE` est dans la liste.
 * @param {Iterable<string>} chemins
 * @returns {string[]} dans l'ordre de première apparition
 */
export function racinesDeModsParmi(chemins) {
  const racines = new Set()
  for (const chemin of chemins) {
    const racine = racineDuManifeste(chemin)
    if (racine !== null) racines.add(racine)
  }
  return [...racines]
}
