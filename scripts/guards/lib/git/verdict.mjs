/** Le VERDICT d'une lecture git : la forme d'union à trois issues, ses levées et son classement. L'hôte : `gitPorte.mjs`. */
import { natureDuChemin } from '../natureDuChemin.mjs'
import { Buffer } from 'node:buffer'
import { coupeAuMot } from '../../../../src/lib/coupeAuMot.mjs'

/** Borne de présentation de `raisonCourte`. */
const RAISON_MAX = 200

/** git a répondu. @param {*} valeur */
export const fait = (valeur) => ({ disponible: true, valeur })

/** L'objet demandé n'existe pas — un fait, pas une panne. */
const absent = (diagnostic) => ({ disponible: true, absent: true, ...(diagnostic ? { diagnostic } : {}) })

/** Un échec de mesure ou de commande, avec son diagnostic lorsqu'un processus a répondu. */
export const indisponible = (raison, { issue = 'mesure', diagnostic } = {}) => ({
  disponible: false, raison: String(raison ?? 'raison non dite'), issue,
  ...(diagnostic ? { diagnostic } : {}),
})

/** L'indisponibilité, JETÉE — la seule façon pour un prédicat BOOLÉEN de ne pas répondre « non »
 *  quand il n'a rien lu. Se rattrape par son type, et l'appelant NOMME ce qu'il ne peut pas juger. */
export class GitIndisponible extends Error {
  constructor(cause) {
    const vu = typeof cause === 'string' ? indisponible(cause) : cause
    super(`git ${vu.issue === 'refus' ? 'refusé' : 'indisponible'} : ${vu.raison}`)
    this.name = 'GitIndisponible'
    this.raison = vu.raison
    this.issue = vu.issue
    this.diagnostic = vu.diagnostic
  }
}

/**
 * Ce que git a IMPRIMÉ dans une union de `scripts/guards/lib/gitPorte.mjs` : la `raison` d'une
 * indisponibilité, puis `stderr`, puis `stdout`, sans répéter la raison identique à stderr. PURE.
 * @param {object} vu union git
 * @returns {string} '' quand git n'a rien imprimé
 */
export const sortieDe = (vu) => {
  const diagnostic = vu?.diagnostic ?? vu?.valeur
  return [vu?.raison === diagnostic?.stderr ? '' : vu?.raison, diagnostic?.stderr, diagnostic?.stdout]
    .filter((texte) => typeof texte === 'string' && texte.trim())
    .join('\n')
}

/** Ce que DIT un échec de git, jamais vide : sa sortie, ou son code de sortie nommé. PURE. */
export const refusDeGit = (vu) => {
  const diagnostic = vu?.diagnostic ?? vu?.valeur
  const issue = vu?.issue ?? (vu?.absent ? 'objet absent' : 'refus')
  const code = diagnostic?.signal ? `signal ${diagnostic.signal}` : `status ${diagnostic?.status ?? '?'}`
  return `${issue} (${code}) — ${sortieDe(vu) || "git n'a rien imprimé"}`
}

/** Une BORNE de question (révision, arbre, commit) qu'aucun objet du dépôt ne porte : une faute de
 *  l'appelant, NOMMÉE (en-tête, « La BORNE d'une question »). */
export class BorneAbsente extends Error {
  constructor(question, bornes) {
    super(`${question} : borne absente du dépôt — ${bornes.join(', ')}`)
    this.name = 'BorneAbsente'
    this.bornes = bornes
  }
}

/**
 * Première ligne SIGNIFICATIVE d'une sortie d'erreur, coupée au mot vers `RAISON_MAX` (`coupeAuMot`). PURE.
 * @param {string} brut @returns {string}
 */
export function raisonCourte(brut) {
  const ligne = String(brut ?? '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .find(Boolean) ?? 'raison non dite'
  return coupeAuMot(ligne, RAISON_MAX)
}

/**
 * Ce que git écrit quand l'OBJET demandé n'existe pas. Une seule liste, ici, testée contre git RÉEL
 * (`gitPorte.test.mjs`, dépôt jetable) : une seconde liste ailleurs re-classerait le cas normal de la
 * porte de stock en panne de dépôt.
 */
const MOTIFS_ABSENT = [
  /does not exist/i,
  /exists on disk, but not in/i,
  /Not a valid commit name/i,
  /Not a valid object name/i,
  /bad object/i,
  /bad revision/i,
  /Invalid revision range/i,
  /unknown revision or path not in the working tree/i,
  /ambiguous argument/i,
  /no such path/i,
  /No such remote/i,
  /not a tree object/i,
  /expected commit type, but the object dereferences to (?:blob|tree) type/i,
  /Invalid symmetric difference expression/i,
  /unable to parse object/i,
]

/** `true` si ce stderr dit « l'objet demandé n'existe pas ». PUR. */
const ditAbsent = (stderr) => MOTIFS_ABSENT.some((re) => re.test(String(stderr ?? '')))

/**
 * L'erreur dit-elle qu'une LECTURE n'a pas eu lieu ? Les seules nommées : git (`GitIndisponible`,
 * `BorneAbsente`), le SYSTÈME (fs, spawn : `errno` numérique et `syscall`, que Node ne pose que sur
 * une erreur système — jamais sur une erreur interne `ERR_*`, qui porte pourtant un `code`), un
 * sous-processus sorti en échec (`status`, `signal` : `execFileSync`). Toute autre est une erreur de
 * PROGRAMME, qui remonte. PUR.
 * @param {unknown} e @returns {boolean}
 */
export const estEchecDeLecture = (e) => e instanceof GitIndisponible || e instanceof BorneAbsente
  || (typeof e?.errno === 'number' && typeof e?.syscall === 'string')
  || typeof e?.status === 'number' || typeof e?.signal === 'string'

/**
 * Un fait qui peut manquer : sa valeur OU sa raison d'absence, jamais un silence. Enveloppe les
 * lectures qui JETTENT (fs, sous-processus de mesure) dans la même union que les lectures git ; une
 * erreur de programme (`estEchecDeLecture`) remonte.
 */
export function tenter(fn) {
  try {
    return fait(fn())
  } catch (e) {
    if (!estEchecDeLecture(e)) throw e
    const stdout = String(e?.stdout ?? '')
    const stderr = String(e?.stderr ?? '')
    const diagnostic = e instanceof GitIndisponible ? e.diagnostic : e !== null && (typeof e === 'object' || typeof e === 'function') &&
      ['stdout', 'stderr', 'status', 'signal'].some((cle) => cle in e)
      ? {
          status: typeof e.status === 'number' ? e.status : null,
          stdout,
          stderr,
          error: e,
          ...(e.signal ? { signal: e.signal } : {}),
        }
      : undefined
    const raison = e?.message ?? String(e)
    const sortie = [diagnostic?.stdout, diagnostic?.stderr].filter((texte) => texte && !raison.includes(texte)).join('\n')
    return indisponible(`${raison}${sortie ? ` — ${sortie}` : ''}`, { issue: e instanceof GitIndisponible ? e.issue : 'mesure', diagnostic })
  }
}

/**
 * Un SPAWN QUI N'A PAS DÉMARRÉ (`error` posé, `status` nul) : TROIS causes, que le message de node
 * confond — le `cwd` demandé est absent du disque (cible d'un `git worktree add`, que git crée
 * lui-même ; chemin porteur d'une variable non expansée), il existe sans être un répertoire, ou le
 * binaire git manque au PATH.
 *
 * LE VERDICT PART DE LA NATURE DU `cwd`, JAMAIS DU CODE D'ERREUR : un cwd-FICHIER rend
 * `spawnSync git ENOENT` sur Windows et `spawnSync git ENOTDIR` sur POSIX (#1729).
 * « git introuvable » ne se dit donc que si le `cwd` est un RÉPERTOIRE existant : là, il ne reste que
 * le binaire.
 * @param {string} message @param {string|undefined} cwd @param {(p:string)=>'repertoire'|'fichier'|'absent'} nature
 */
function raisonDuSpawn(message, cwd, nature) {
  if (!cwd) return message
  const quoi = nature(cwd)
  if (quoi === 'absent') return `cwd inexistant : ${cwd}`
  if (quoi === 'fichier') return `cwd qui n'est pas un répertoire : ${cwd}`
  // Le cwd est un répertoire réel : le démarrage n'a pu échouer que sur l'EXÉCUTABLE. Toute autre
  // erreur de spawn (permissions, limites) garde son message, qui la nomme déjà.
  return /ENOENT|ENOTDIR/.test(message) ? `git introuvable (binaire absent du PATH) — ${message}` : message
}

/**
 * Classement d'un résultat de `spawnSync` en union à trois issues. PURE hors la SONDE du `cwd`
 * (injectable par `nature`), qui distingue les trois causes d'un spawn qui n'a pas démarré.
 * @param {{cwd?:string, nature?:(p:string)=>'repertoire'|'fichier'|'absent'}} [opts]
 * @returns {import('./verdict.mjs').ResultatGit}
 */
export function classer(vu, { cwd, nature = natureDuChemin } = {}) {
  if (!vu) return indisponible('aucun résultat de processus')
  const stderr = String(vu.stderr ?? '')
  const stdout = Buffer.isBuffer(vu.stdout) ? vu.stdout : String(vu.stdout ?? '')
  const diagnostic = { status: vu.status ?? null, stdout, stderr,
    ...(vu.error ? { error: vu.error } : {}), ...(vu.signal ? { signal: vu.signal } : {}) }
  if (vu.signal) return indisponible(`processus tué par le signal ${vu.signal}`, { issue: 'interruption', diagnostic })
  if (vu.error) return indisponible(raisonDuSpawn(vu.error.message, cwd, nature), { issue: 'lancement', diagnostic })
  if (vu.status === 0) return fait(diagnostic)
  if (ditAbsent(stderr)) return absent(diagnostic)
  if (!stderr.trim()) return fait(diagnostic)
  return indisponible(stderr, { issue: 'refus', diagnostic })
}

/** Une écriture a-t-elle RÉUSSI (git a répondu, code 0) ? PUR. */
export const reussi = (union) => union.disponible && !union.absent && union.valeur.status === 0
