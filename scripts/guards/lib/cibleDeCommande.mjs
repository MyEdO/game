/** Où une commande agit : ses redirections, ses chemins, son répertoire. */
import { tmpdir } from 'node:os'
import path from 'node:path'
import { estRepertoire } from './natureDuChemin.mjs'
import { basenameExecutable, valeurParametre } from './enrobeursDeCommande.mjs'
import { lireRedirections, segmentsLus } from './commandeShell.mjs'
import { estGit, GLOBAL_VALUE_FLAGS } from './commandeGit.mjs'

/** Les CIBLES d'écriture des redirections d'un segment à partir de `depart` — le complément de
 *  `sansRedirections` : le fichier qu'ouvre en écriture chaque opérateur nu `>`, `>>`, `>|`, `2>`, `&>` ; une
 *  duplication (`2>&1`) et une entrée (`<`, `<<MOT`) n'en ont pas. */
export function ciblesDeRedirection(jetons, depart = 0) {
  return lireRedirections(jetons, depart).redirections
    .filter((r) => r.cible !== null && r.operateur.includes('>'))
    .map((r) => r.cible)
}

export function ciblesDeRedirectionAvecProvenance(jetons, depart = 0) {
  return lireRedirections(jetons, depart).redirections
    .filter((r) => r.cibleJeton && r.operateur.includes('>'))
    .map((r) => r.cibleJeton)
}

// ── Répertoire CIBLE de la commande (#587) ─────────────────────────────────────────────────────────
// La cible se lit sur les segments PROFONDS : un `cd` ou un `git -C` posé dans un sous-shell
// (`sh -c "cd wt && git commit …"`) désigne le même répertoire réel qu'en surface.

// Chemin POSIX de disque Windows (`/c/Users/…`, graphie Git Bash / MSYS) : sur win32 `resolve()` le
// prend pour un relatif du disque courant (`C:\c\Users\…`). Hors win32, `/c/...` est un vrai chemin
// absolu — aucune conversion.
const DISQUE_POSIX_RE = /^\/([A-Za-z])\/(.*)$/

/** Le module `node:path` de `platform` (`path.win32` ou `path.posix`), jamais celui de l'hôte : un juge qui reçoit
 *  sa plateforme en paramètre résout comme elle. */
export const cheminsDe = (platform) => (platform === 'win32' ? path.win32 : path.posix)

/** Chemin de commande rendu natif pour la plateforme (`/c/Users/x` → `C:/Users/x` sur win32) ; `/tmp` de Git
 *  Bash est le répertoire temporaire `tmp` (montage MSYS de `%TEMP%`). */
export function versCheminNatif(chemin, platform = process.platform, tmp = tmpdir()) {
  if (platform !== 'win32') return chemin
  const m = DISQUE_POSIX_RE.exec(chemin)
  if (m) return `${m[1].toUpperCase()}:/${m[2]}`
  const t = /^\/tmp(?=\/|$)(.*)$/s.exec(chemin)
  return t ? `${tmp}${t[1]}` : chemin
}

/** Les valeurs des flags globaux `git -C <path>` d'un segment, dans l'ordre ; `[]` hors git. Git les
 *  compose (`git help git`, `-C` : « each subsequent non-absolute -C <path> is interpreted relative to
 *  the preceding -C <path> ») et laisse le répertoire inchangé sous `-C ""` ; la forme collée `-Cx`
 *  est refusée par git (« unknown option », mesuré git 2.51, #2224). */
function valeursGitDashC(segment) {
  const start = segment[0] === '&' ? 1 : 0
  if (segment.length <= start || !estGit(segment[start])) return []
  const valeurs = []
  for (let k = start + 1; k < segment.length && segment[k].startsWith('-'); k++) {
    if (segment[k] === '-C' && segment[k + 1]) valeurs.push(segment[k + 1])
    if (GLOBAL_VALUE_FLAGS.has(segment[k])) k += 1
  }
  return valeurs
}

/** Commandes qui NOMMENT le répertoire où elles mènent, dans les deux shells où ce hook est câblé : POSIX (`cd`,
 *  `pushd`) et PowerShell (`Set-Location` et ses alias `sl`/`chdir`, `Push-Location`). #1729 sonde 5. */
const VERS_UN_CHEMIN = ['cd', 'chdir', 'pushd', 'set-location', 'sl', 'push-location']
/** Commandes qui CHANGENT le répertoire courant : celles de `VERS_UN_CHEMIN`, et `popd`/`Pop-Location`, qui dépilent
 *  un lieu que la commande ne dit pas. */
export const CHANGEMENTS_DE_REPERTOIRE = new Set([...VERS_UN_CHEMIN, 'popd', 'pop-location'])

/** Chemin de commande NON EXPANSÉ (`$M`, `${M}`, `%M%`) : la variable vit dans le shell, pas dans le
 *  hook — le texte ne désigne aucun répertoire. */
const VARIABLE_NON_EXPANSEE_RE = /[$%]/

/** Chemin que la COMMANDE nomme, TEL QU'ÉCRIT (`brut` ; un relatif hérite de la variable non expansée
 *  du lieu qu'il prolonge) et résolu (`resolu`) : le lieu du premier `git -C <path>` en priorité, ses `-C` composés
 *  depuis le répertoire où tourne SON segment, sinon le dernier `cd`/`Set-Location`. `null` si aucun.
 *  Les `cd` se PLIENT dans l'ordre : chacun se résout contre le répertoire où le précédent a mené. */
function cheminNommeParLaCommande(command, cwd, platform) {
  const { isAbsolute, resolve } = cheminsDe(platform)
  const pas = (depuis, brut) => {
    if (brut === null) return { brut: '', resolu: null }
    const natif = versCheminNatif(brut, platform)
    if (!isAbsolute(natif) && (depuis ? depuis.resolu === null : cwd === null)) return { brut, resolu: null }
    const herite = !isAbsolute(natif) && VARIABLE_NON_EXPANSEE_RE.test(depuis?.brut ?? '')
    return { brut: herite ? depuis.brut : brut, resolu: resolve(depuis?.resolu ?? cwd, natif) }
  }
  let lieu = null
  for (const segment of segmentsLus(command)) {
    const dashC = valeursGitDashC(segment)
    if (dashC.length) return dashC.reduce(pas, lieu)
    if (VERS_UN_CHEMIN.includes(basenameExecutable(segment[0]))) {
      const args = segment.slice(1)
      const noms = ['Path', 'LiteralPath', 'PassThru', 'StackName']
      const nomme = valeurParametre(args, 'Path', noms) || valeurParametre(args, 'LiteralPath', noms)
      const marqueur = args[0] === '--' || args[0]?.toLowerCase() === '/d'
      const brut = nomme || (marqueur ? args[1] : args[0])
      lieu = pas(lieu, brut && (!brut.startsWith('-') || marqueur) ? brut : null)
    }
  }
  return lieu
}

/**
 * Répertoire CIBLE prouvé par la commande, et ce qu'elle nomme sans qu'il puisse servir de cwd.
 * `dir` n'est retenu que s'il désigne un répertoire RÉEL : un chemin porteur d'une variable non
 * expansée (`git -C "$M"`) et un chemin ABSENT du disque donnent au spawn de git un ENOENT
 * impossible à distinguer d'un git absent : la porte refuserait pour une lecture git indisponible un
 * geste que git exécute très bien (#1729 sondes 1-2). La cible d'un `git worktree add <cible>`
 * n'est JAMAIS un cwd : ce n'est pas un `-C`, et c'est git qui la crée.
 * `ignore` (`null` ou `{ chemin, raison }`) est DIT dans le message quand la porte refuse : sinon le
 * refus juge un autre répertoire que celui que l'utilisateur lit.
 * @returns {{ dir: string|null, ignore: { chemin: string, raison: string }|null }}
 */
export function cibleDeLaCommande(command, cwd = process.cwd(), platform = process.platform, { existe = estRepertoire } = {}) {
  if (!command) return { dir: null, ignore: null }
  const nomme = cheminNommeParLaCommande(command, cwd, platform)
  if (!nomme) return { dir: null, ignore: null }
  if (nomme.resolu === null) return { dir: null, ignore: { chemin: nomme.brut, raison: 'répertoire de départ indéterminé' } }
  if (VARIABLE_NON_EXPANSEE_RE.test(nomme.brut)) {
    return { dir: null, ignore: { chemin: nomme.brut, raison: 'variable de shell non expansée' } }
  }
  if (!existe(nomme.resolu)) {
    return { dir: null, ignore: { chemin: nomme.resolu, raison: 'répertoire inexistant au moment du contrôle' } }
  }
  return { dir: nomme.resolu, ignore: null }
}
