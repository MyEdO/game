/** Les ÉCRIVAINS d'un dépôt git : refs, index, commits, fusions, worktrees, distant. L'hôte : `gitPorte.mjs`. */
import { etatDuDemiRetire, mesurerProtectionWorktree, relierFichierGit, retirerResiduelVide } from '../protectionWorktree.mjs'
import { natureDuChemin } from '../natureDuChemin.mjs'
import { Buffer } from 'node:buffer'
import { spawn as spawnAsync, spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { estObjet } from '../../../../src/lib/objet.mjs'
import { ecrire, environnementDe, feinteDeGit, lancer, lanceurDe, revisionsDe } from './commande.mjs'
import { classer, estEchecDeLecture, GitIndisponible, indisponible, reussi } from './verdict.mjs'
import { estShaComplet, INDEX, TRONC } from './reperes.mjs'
import { depotDe, dossierGitCommun, TIMEOUT_DU_DISTANT_MS } from '../gitPorte.mjs'
import { etatDeLArbre, listerImage } from './images.mjs'

/** git-scm.com/docs/git-apply */
export function appliquerCorrectif(depot, { patch, include }) {
  const chemin = (valeur) => typeof valeur === 'string' && valeur.length > 0 && !valeur.startsWith('-')
    && !Array.from(valeur).some(caractere => caractere.charCodeAt(0) < 32 || caractere.charCodeAt(0) === 127 || '\\:*?[]{}'.includes(caractere))
    && valeur.split('/').every(segment => segment && segment !== '.' && segment !== '..')
  if (!chemin(patch) || !chemin(include)) throw new TypeError('appliquerCorrectif : patch et include doivent être des chemins relatifs littéraux bornés')
  const { cwd, env, spawn, attendre } = lanceurDe(depot)
  const executer = (phase, options) => {
    const argv = ['-c', 'core.autocrlf=false', 'apply', '--whitespace=error', `--include=${include}`, ...options, '--', patch]
    let vu
    try {
      vu = feinteDeGit(env ?? process.env, argv, `git apply ${phase}`)
        ?? lancer('git', argv, { cwd, env, spawn, attendre, site: `git apply ${phase}` })
    } catch (error) {
      if (!estEchecDeLecture(error)) throw error
      vu = { error }
    }
    if (!vu || vu.error || vu.signal) {
      const diagnostic = classer(vu, { cwd })
      throw Object.assign(new GitIndisponible(diagnostic), {
        cause: vu?.error, phase, signal: vu?.signal, status: vu?.status,
        stdout: String(vu?.stdout ?? ''), stderr: String(vu?.stderr ?? ''),
      })
    }
    const resultat = { status: vu.status, stdout: String(vu.stdout ?? ''), stderr: String(vu.stderr ?? '') }
    const faute = () => Object.assign(new Error(`Correctif refusé (${phase}, status ${resultat.status}) : ${resultat.stderr || 'raison non dite'}`), { name: 'CorrectifRefuse', phase, ...resultat })
    if (resultat.status !== 0 && (phase === 'application' || resultat.status !== 1)) throw faute()
    return { ...resultat, faute }
  }
  const initial = executer('vérification', ['--check'])
  if (initial.status === 1) {
    const inverse = executer('vérification inverse', ['--reverse', '--check'])
    if (inverse.status === 1) {
      const erreurs = [initial.faute(), inverse.faute()]
      throw new AggregateError(erreurs, 'Correctif inapplicable', { cause: erreurs[1] })
    }
    return false
  }
  executer('application', [])
  return true
}

// ÉCRIVAINS : chacun fixe sa commande et rend l'union (`interroger`) ; aucun ne pose d'option de
// l'hôte, la configuration de l'utilisateur (identité, signature, proxy, identifiants) fait foi.

/**
 * Acquiert `objets` sans refs ni FETCH_HEAD, ou met `refs/remotes/origin/<branche>` à jour
 * par refspec explicite. Une panne réseau rend `indisponible`.
 * @param {Depot} depot @param {{ branche?: string, objets?: never } | { objets: readonly string[], branche?: never }} [opts]
 */
export function fetchOrigin(depot, opts = {}) {
  if (!estObjet(opts) || Object.keys(opts).some((cle) => cle !== 'branche' && cle !== 'objets')) throw new TypeError('fetchOrigin : options invalides')
  if ('objets' in opts) {
    if ('branche' in opts || !Array.isArray(opts.objets) || !opts.objets.length || !Array.from(opts.objets).every((sha) => typeof sha === 'string' && estShaComplet(sha)))
      throw new TypeError('fetchOrigin : objets exige un lot non vide de SHA complets, exclusif de branche')
    return ecrire(depot, ['fetch', '--quiet', '--no-tags', '--no-write-fetch-head', '--refmap=', 'origin', ...new Set(opts.objets)], { timeout: TIMEOUT_DU_DISTANT_MS })
  }
  const { branche = TRONC.nom } = opts
  return ecrire(depot, ['fetch', '--quiet', '--no-tags', 'origin', `+refs/heads/${revisionsDe([branche])[0]}:refs/remotes/origin/${branche}`], { timeout: TIMEOUT_DU_DISTANT_MS })
}

/** L'histoire complète d'un clone superficiel (`fetch --unshallow origin`). @param {Depot} depot @param {{ timeout?: number }} [opts] */
export const approfondir = (depot, { timeout } = {}) => ecrire(depot, ['fetch', '--unshallow', 'origin'], { timeout })

/** Un dépôt NEUF sur `branche` (`init -q -b`). @param {Depot} depot @param {{ branche: string }} opts */
export const initialiserDepot = (depot, { branche }) => ecrire(depot, ['init', '-q', '-b', ...revisionsDe([branche])])

/** Un réglage LOCAL du dépôt (`config <cle> <valeur>`). @param {Depot} depot @param {string} cle @param {string} valeur */
export const reglerDepot = (depot, cle, valeur) => ecrire(depot, ['config', '--local', '--', ...revisionsDe([cle]), valeur])

/** L'origine du dépôt (`remote add origin`). @param {Depot} depot @param {string} url */
export const ajouterOrigine = (depot, url) => ecrire(depot, ['remote', 'add', '--', 'origin', url])

/** La ref `nom` posée sur le commit `sha` (`update-ref`). @param {Depot} depot @param {string} nom @param {string} sha */
export const poserRef = (depot, nom, sha) => ecrire(depot, ['update-ref', '--', ...revisionsDe([nom, sha])])

/**
 * Un COMMIT des FICHIERS `chemins`, stagés puis committés seuls (`add --`, `commit -- <chemins>`),
 * sous `--literal-pathspecs` (`git help git`) : un chemin est un nom de fichier, jamais un motif. Un
 * chemin vide, `.`, terminé par `/` ou qui nomme un RÉPERTOIRE — sur le disque, ou, absent du disque,
 * dans l'index (une entrée sous `<chemin>/`, `listerImage`) — est refusé avant toute écriture. `vide`
 * accepte un commit sans changement, et seul lui accepte `chemins` vide : il joue alors `commit
 * --allow-empty --only` (`git help commit`, `--only`), qui laisse l'index hors du commit. Le message
 * passe par l'entrée standard (`commit -F -`). L'union de l'étape qui échoue, ou celle du commit.
 * @param {Depot} depot @param {{ message: string, chemins: readonly string[], vide?: boolean }} p
 * @throws {Error} `chemins` absent, vide hors `vide`, ou qui ne nomme pas un fichier.
 */
export function commitDe(depot, { message, chemins, vide = false }) {
  if (!Array.isArray(chemins) || (!chemins.length && !vide)) throw new Error('commitDe : un commit porte des `chemins` explicites (vides sous `vide` seulement)')
  const { cwd } = lanceurDe(depot)
  const nomUnRepertoire = (c) => {
    const nature = natureDuChemin(join(cwd, c))
    return nature === 'repertoire' || (nature === 'absent' && listerImage(depot, INDEX, c).some((e) => e.startsWith(`${c}/`)))
  }
  const refuses = chemins.filter((c) => typeof c !== 'string' || c === '' || c === '.' || c.endsWith('/') || nomUnRepertoire(c))
  if (refuses.length) throw new Error(`commitDe : un chemin nomme un FICHIER, jamais un répertoire ni l'arbre — refusés : ${JSON.stringify(refuses)}`)
  const commit = { entree: message, timeout: 600_000 }
  if (!chemins.length) return ecrire(depot, ['commit', '-q', '--allow-empty', '--only', '-F', '-'], commit)
  const ajout = ecrire(depot, ['--literal-pathspecs', 'add', '--', ...chemins])
  if (!reussi(ajout)) return ajout
  return ecrire(depot, ['--literal-pathspecs', 'commit', '-q', ...(vide ? ['--allow-empty'] : []), '-F', '-', '--', ...chemins], commit)
}

/**
 * FUSION de `de` dans la branche courante, toujours par un commit de fusion (`merge --no-ff`), sous
 * le `message` donné (`-m`) : la porte du commit exige un `#N` que le message par défaut ne porte pas.
 * @param {Depot} depot @param {{ de: string, message: string }} p
 */
export const fusionner = (depot, { de, message }) =>
  ecrire(depot, ['merge', '--no-ff', '-m', String(message), ...revisionsDe([de])], { timeout: 600_000 })

/** La fusion entamée, abandonnée (`merge --abort`). @param {Depot} depot */
export const abandonnerFusion = (depot) => ecrire(depot, ['merge', '--abort'])

/**
 * La fusion entamée, CONCLUE en retirant `chemins` de l'index (`rm --cached`, le fichier reste sur le
 * disque), puis commit de fusion sous `message`.
 * @param {Depot} depot @param {{ chemins: string[], message: string }} p
 */
export function conclureFusionSansChemins(depot, { chemins, message }) {
  if (!Array.isArray(chemins) || !chemins.length) throw new Error('conclureFusionSansChemins : des `chemins` explicites')
  const retrait = ecrire(depot, ['--literal-pathspecs', 'rm', '-q', '--cached', '--', ...chemins])
  if (!reussi(retrait)) return retrait
  return ecrire(depot, ['commit', '-q', '-F', '-'], { entree: String(message), timeout: 600_000 })
}

/**
 * HEAD poussé vers la branche `vers` de l'origine. `bail` = `--force-with-lease`, qui n'écrase que ce
 * que le dépôt vient de lire. Jamais vers le tronc : `main` n'avance que par la file de fusion
 * (scripts/ops/ruleset-main.mjs).
 * @param {Depot} depot @param {{ vers: string, bail?: false | string }} p
 * @throws {Error} `vers` = `TRONC`.
 */
export function pousser(depot, { vers, bail = false }) {
  if ([TRONC.nom, TRONC.branche].includes(vers)) throw new Error('`git push` vers `main` : main n’avance que par la file de fusion (`npm run ops:publier`)')
  const ref = revisionsDe([vers])[0]
  if (bail !== false && typeof bail !== 'string') throw new Error('pousser : bail SHA explicite requis')
  const attendu = typeof bail === 'string' ? bail : null
  if (attendu !== null && attendu !== '' && !estShaComplet(attendu)) throw new Error('pousser : bail SHA explicite invalide')
  const lease = attendu !== null ? [`--force-with-lease=${ref.startsWith('refs/') ? ref : `refs/heads/${ref}`}:${attendu}`] : []
  const args = ['push', ...lease, 'origin', `HEAD:${ref}`]
  const { spawn } = lanceurDe(depot)
  if (spawn && spawn !== spawnSync) return ecrire(depot, args, { timeout: 600_000 })
  const cwd = lanceurDe(depot).cwd
  const env = environnementDe(depot)
  const feinte = feinteDeGit(env ?? process.env, args, 'git push')
  if (feinte) return classer(feinte, { cwd })
  const options = Buffer.from(JSON.stringify({ commande: 'git', args, cwd, timeout: 600_000 })).toString('base64')
  const superviseur = lancer(process.execPath, [fileURLToPath(new URL('../superviserProcessus.mjs', import.meta.url)), options], { cwd, env })
  if (superviseur.status !== 0) return classer(superviseur, { cwd })
  try {
    const vu = JSON.parse(superviseur.stdout)
    if (vu.error) vu.error = Object.assign(new Error(vu.error.message), { code: vu.error.code })
    return classer(vu, { cwd })
  } catch (e) { return indisponible('superviseur push illisible : ' + e.message) }
}

/** Un worktree neuf en `chemin`, depuis `depuis`, détaché ou sur une branche neuve ; `sansHooks` ne lance
 *  aucun hook (`core.hooksPath=/dev/null`, git help config : un conteneur cloud n'a pas posé les siens).
 *  @param {Depot} depot @param {{ chemin: string, branche?: string, depuis: string, detache?: boolean, sansHooks?: boolean }} p */
export const ajouterWorktree = (depot, { chemin, branche, depuis, detache = false, sansHooks = false }) => {
  if (detache && branche) throw new Error('ajouterWorktree : détaché sans branche')
  const [base] = revisionsDe([depuis])
  return ecrire(depot, [...(sansHooks ? ['-c', 'core.hooksPath=/dev/null'] : []), 'worktree', 'add', ...(detache ? ['--detach'] : ['-b', revisionsDe([branche])[0]]), '--', chemin, base])
}

/**
 * Le worktree À DEMI RETIRÉ `chemin` (dossier présent, fichier `.git` parti : un `worktree remove`
 * interrompu), mesuré par son dossier d'administration, RELIÉ (`relierFichierGit`), puis ses seuls
 * suivis SUPPRIMÉS restaurés (`checkout-index -u --stdin`, sans `-f` : rien d'existant n'est écrasé ;
 * `-u` y réinscrit leur stat, `git help checkout-index` : sans lui l'index garde la taille d'avant la
 * perte, et une conversion d'extraction autre que celle de la création, `core.autocrlf` système
 * absent alors, la fait mentir : git le dit modifié sans relire son contenu).
 * Une modification que l'index ne restaure pas (`etatDuDemiRetire`), apparue après la mesure, refuse encore une fois relié. Rend
 * `null` relié, sinon le refus.
 * @param {Depot} depot @param {string} chemin
 */
function relierArbreADemiRetire(depot, chemin, mesurer) {
  const commun = dossierGitCommun(depot)
  if (!commun.disponible) return commun
  const { porte } = lanceurDe(depot)
  const avant = mesurer(chemin, { commun: commun.valeur, porte })
  if (!avant.ok) return indisponible(avant.refus.join(' ; '), { issue: 'refus' })
  let id
  try { id = relierFichierGit(chemin, commun.valeur) } catch (e) { return indisponible('arbre à demi retiré non relié : ' + chemin + ' — ' + (e.code ?? e.message), { issue: 'refus' }) }
  if (id === null) return indisponible('arbre à demi retiré non relié : aucun dossier unique de ' + commun.valeur + '/worktrees ne nomme ' + chemin + '/.git', { issue: 'refus' })
  const relie = dossierGitCommun(depotDe(chemin, { porte }))
  if (relie.valeur !== commun.valeur) return indisponible('arbre à demi retiré relié à ' + id + ', mais git n’y lit pas ' + commun.valeur + ' — ' + (relie.raison ?? relie.valeur), { issue: 'refus' })
  const arbre = depotDe(chemin, { porte })
  const etat = etatDeLArbre(arbre, { strict: true })
  const autres = etatDuDemiRetire(chemin, commun.valeur, etat, { porte }).filter((e) => e.etat !== '!!')
  if (autres.length) return indisponible('arbre à demi retiré relié, mais modifié hors suppressions : ' + autres.map((e) => e.etat + ' ' + e.chemins[0]).slice(0, 5).join(', '), { issue: 'refus' })
  const supprimes = etat.filter((e) => e.etat === ' D')
  if (!supprimes.length) return null
  const restaure = ecrire(arbre, ['checkout-index', '-u', '--stdin', '-z'], { entree: supprimes.map((e) => e.chemins[0] + '\0').join('') })
  return reussi(restaure) ? null : restaure
}

/** Le worktree `chemin`, retiré sans forcer (`worktree remove`) ; À DEMI RETIRÉ, il est relié
 *  d'abord (`relierArbreADemiRetire`). Sa protection se mesure sous la passe de `depot` (`depotDe(cwd, { porte })`).
 *  @param {Depot} depot @param {string} chemin */
export function retirerWorktree(depot, chemin, { mesurer = mesurerProtectionWorktree, residu = retirerResiduelVide } = {}) {
  const refusDeReliure = existsSync(chemin) && !existsSync(join(chemin, '.git')) ? relierArbreADemiRetire(depot, chemin, mesurer) : null
  if (refusDeReliure) return refusDeReliure
  const protection = mesurer(chemin, { porte: lanceurDe(depot).porte })
  if (!protection.ok) return indisponible(protection.refus.join(' ; '), { issue: 'refus' })
  const vu = ecrire(depot, ['worktree', 'remove', '--', chemin])
  if (!reussi(vu)) return vu
  try { residu(chemin) }
  catch (e) { return indisponible('résidu ' + chemin + ' : ' + (e.code ?? e.message) + ' — branche conservée', { issue: 'refus' }) }
  return vu
}

/** La branche `branche`, supprimée si elle est fusionnée (`branch -d`). @param {Depot} depot @param {string} branche */
export const supprimerBranche = (depot, branche) => ecrire(depot, ['branch', '-d', '--', ...revisionsDe([branche])])

/** Les worktrees disparus du disque, oubliés (`worktree prune`). @param {Depot} depot */
export const elaguerWorktrees = (depot) => ecrire(depot, ['worktree', 'prune'])

/** Un blob écrit tel quel dans la base d'objets (`hash-object -w --no-filters --stdin`) : son SHA.
 *  @param {Depot} depot @param {Buffer | string} contenu */
export const ecrireBlob = (depot, contenu) => ecrire(depot, ['hash-object', '-w', '--no-filters', '--stdin'], { entree: contenu })

/** Le SHA nul de la forme `--index-info` qui RETIRE une entrée (`git help update-index`, « USING
 *  --INDEX-INFO » : mode 0). */
const SHA_NUL = '0'.repeat(40)

/**
 * Les ENTRÉES `entrees` posées dans l'index `index` (`GIT_INDEX_FILE` de cette commande seule) par
 * `update-index --index-info` : `{ chemin, mode, sha }` pose l'entrée, `{ chemin, retirer: true }` la
 * retire.
 * @param {Depot} depot @param {{ index: string, entrees: readonly ({ chemin: string, mode: string, sha: string } | { chemin: string, retirer: true })[] }} p
 */
export function poserDansIndex(depot, { index, entrees }) {
  const lignes = entrees.map((e) => ('retirer' in e ? `0 ${SHA_NUL}\t${e.chemin}\n` : `${e.mode} ${e.sha}\t${e.chemin}\n`))
  return ecrire(depot, ['update-index', '--index-info'], { index, entree: lignes.join('') })
}

/**
 * Les chemins `chemins` de l'arbre de travail portés dans l'index `index` comme `git add` les poserait :
 * ajoutés, modifiés ou retirés (`update-index --add --remove -z --stdin`, `git help update-index`).
 * @param {Depot} depot @param {{ index: string, chemins: readonly string[] }} p
 */
export const stagerDuTravail = (depot, { index, chemins }) =>
  ecrire(depot, ['update-index', '--add', '--remove', '-z', '--stdin'], { index, entree: chemins.map((c) => `${c}\0`).join('') })

/** L'arbre de l'index `index` écrit dans la base d'objets (`write-tree`) : son SHA en `stdout`.
 *  @param {Depot} depot @param {{ index: string }} p */
export const ecrireArbre = (depot, { index }) => ecrire(depot, ['write-tree'], { index })

/**
 * Un commit SANS REF (`commit-tree`, `git help commit-tree`) de l'arbre `arbre` sur `parents`, sous `message`
 * (entrée standard) : son SHA en `stdout`. Aucune ref ni aucun index n'est écrit.
 * @param {Depot} depot @param {{ arbre: string, parents: readonly string[], message: string }} p
 */
export const commitSansRef = (depot, { arbre, parents, message }) =>
  ecrire(depot, ['commit-tree', ...revisionsDe([arbre]), ...parents.flatMap((p) => ['-p', ...revisionsDe([p])]), '-F', '-'], { entree: message })

/** Borne d'un `read-tree -m -u` (`avancerArbre`), en millisecondes. */
export const TIMEOUT_READ_TREE_MS = 600_000

/**
 * L'ARBRE DE TRAVAIL et l'index `index` avancés de l'arbre `de` à l'arbre `vers` (`read-tree -m -u`,
 * `git help read-tree`, « Two Tree Merge ») ; `index` est le `GIT_INDEX_FILE` de CETTE commande seule.
 * @param {Depot} depot @param {{ index: string, de: string, vers: string }} p
 */
export const avancerArbre = (depot, { index, de, vers }) =>
  ecrire(depot, ['read-tree', '-m', '-u', ...revisionsDe([de, vers])], { index, timeout: TIMEOUT_READ_TREE_MS })

/**
 * Les entrées de l'index `index` dont seules les stats ont bougé, RAFRAÎCHIES (`update-index -q --refresh`,
 * `git help update-index`) : `read-tree -m -u` juge « not uptodate » une entrée aux stats périmées
 * (`git help read-tree`, « Two Tree Merge »).
 * @param {Depot} depot @param {{ index: string }} p
 */
export const rafraichirIndex = (depot, { index }) => ecrire(depot, ['update-index', '-q', '--refresh'], { index })

/** Borne d'un hook joué par `lancerHook`, en millisecondes. */
export const TIMEOUT_DU_HOOK_MS = 3_600_000

/** Le hook `nom` du dépôt joué sur `args` (`hook run --ignore-missing`, `git help hook`) ; son code
 *  de sortie est le `status` de l'union. @param {Depot} depot @param {string} nom @param {readonly string[]} args */
export const lancerHook = (depot, nom, args) => ecrire(depot, ['hook', 'run', '--ignore-missing', ...revisionsDe([nom]), '--', ...args], { timeout: TIMEOUT_DU_HOOK_MS })

/**
 * Une TRANSACTION de refs gardée OUVERTE (`update-ref --stdin`, `git help update-ref` : `start`,
 * `update`, `prepare`, `commit`, `abort`), sous le message de reflog `message`. Chaque ordre qui
 * répond (`start`, `prepare`, `commit`, `abort`) rend `{ ok: true }` à la ligne `<ordre>: ok`, ou
 * `{ ok: false, raison }` quand git sort : sa sortie d'erreur ; `commit` et `abort` rendent la main
 * processus fermé. Le processus mort sans `commit`, git
 * ABANDONNE la transaction : `detached` le tient hors de l'objet job qui tue les enfants avec leur parent
 * sous win32 (libuv, `uv_spawn`) ; mesuré le 2026-10-07 sans lui, `HEAD.lock` reste après la mort du parent.
 * @param {Depot} depot @param {{ message: string }} p
 */
export function transactionDeRefs(depot, { message }) {
  const { cwd, env } = lanceurDe(depot)
  const environnement = typeof env === 'function' ? env() : env
  const enfant = spawnAsync('git', ['update-ref', '-m', String(message), '--stdin'], { cwd, env: environnement, stdio: ['pipe', 'pipe', 'pipe'], detached: true, windowsHide: true })
  let sortie = ''
  let erreur = ''
  /** @type {{ attendu: string, fini: (r: { ok: true } | { ok: false, raison: string }) => void } | null} */
  let enAttente = null
  /** @type {{ ok: false, raison: string } | null} */
  let fin = null
  const regler = () => {
    if (!enAttente) return
    const ligne = sortie.split('\n').find((l) => l.trim() === `${enAttente.attendu}: ok`)
    if (ligne !== undefined) {
      sortie = sortie.slice(sortie.indexOf(ligne) + ligne.length + 1)
      const { fini } = enAttente
      enAttente = null
      fini({ ok: true })
    } else if (fin) {
      const { fini } = enAttente
      enAttente = null
      fini(fin)
    }
  }
  enfant.stdout.setEncoding('utf8').on('data', (d) => { sortie += d; regler() })
  enfant.stderr.setEncoding('utf8').on('data', (d) => { erreur += d })
  enfant.stdin.on('error', () => {})
  const sortir = (raison) => { fin ??= { ok: false, raison }; regler() }
  enfant.on('error', (e) => sortir(`update-ref --stdin non lancé : ${e.message}`))
  const ferme = new Promise((fini) => enfant.on('close', (code) => {
    sortir(erreur.trim() || `update-ref --stdin sorti en ${code}`)
    fini(undefined)
  }))
  /** @param {string} ligne @param {string | null} attendu @returns {Promise<{ ok: true } | { ok: false, raison: string }>} */
  const ordre = (ligne, attendu) => new Promise((fini) => {
    if (fin) return fini(fin)
    if (attendu) enAttente = { attendu, fini }
    enfant.stdin.write(`${ligne}\n`)
    if (!attendu) fini({ ok: true })
  })
  return {
    pid: enfant.pid,
    start: () => ordre('start', 'start'),
    /** @param {string} ref @param {string} nouveau @param {string} ancien */
    update: (ref, nouveau, ancien) => ordre(`update ${revisionsDe([ref, nouveau, ancien]).join(' ')}`, null),
    prepare: () => ordre('prepare', 'prepare'),
    commit: async () => {
      const vu = await ordre('commit', 'commit')
      enfant.stdin.end()
      await ferme
      return vu
    },
    abort: async () => {
      const vu = fin ?? await ordre('abort', 'abort')
      enfant.stdin.end()
      await ferme
      return vu
    },
  }
}
