/** Le travail dû aux consommateurs d'une synchronisation : son registre, son verrou, son lancement. */
import { accessSync, constants as fsConstants, existsSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { GitIndisponible } from '../guards/lib/git/verdict.mjs'
import { TIMEOUT_DU_HOOK_MS } from '../guards/lib/git/ecriture.mjs'
import { cheminGit } from '../guards/lib/gitPorte.mjs'
import { ecrireJsonAtomique } from '../guards/lib/ecritureJsonAtomique.mjs'
import { lancerDetache } from '../guards/lib/lancerDetache.mjs'
import { PEREMPTION_MS, purgerPerimes } from '../guards/lib/purgerPerimes.mjs'
import { ageDe, consignant, tenantDe } from '../test/verrou.mjs'

/** L'attente bornée des verrous (`synchro.verrou`, `index.lock`, verrous de refs d'une reprise) : un essai
 *  tous les `pasMs`, une annonce au premier refus puis au plus une par `annonceMs` (`annonceEspacee`). */
export const ATTENTE = Object.freeze({ echeanceMs: 120_000, pasMs: 200, annonceMs: 5_000 })

/** L'âge (ms) au-delà duquel le tenant du verrou du consommateur est PÉRIMÉ, vivant ou non (#2493, verdict §2). */
export const BORNE_DU_CONSOMMATEUR_MS = TIMEOUT_DU_HOOK_MS + ATTENTE.echeanceMs + 60_000

/** Le dossier du consommateur : `du.json` et les logs `<pid>.log`. */
export const dossierDesConsommateurs = (commun) => join(commun, 'synchro-consommateurs')

/** La plage due `{ de, vers, du, echec }`. */
export const cheminDuDu = (commun) => join(dossierDesConsommateurs(commun), 'du.json')

/** Le verrou du consommateur, sous `.git` : `npm ci` efface `node_modules/.cache`. */
export const verrouDuConsommateur = (commun) => join(commun, 'synchro-consommateurs.verrou')

/** Le log du consommateur `pid`. */
export const logDuConsommateur = (commun, pid) => join(dossierDesConsommateurs(commun), `${pid}.log`)

/** La plage due, `null` sans plage ou illisible. @param {string} commun */
export function lireDu(commun) {
  try {
    return JSON.parse(readFileSync(cheminDuDu(commun), 'utf8'))
  } catch {
    return null
  }
}

/** La plage due FUSIONNÉE avec l'avance `journal` : `de` et `du` gardés s'ils existent, `vers` = U, `echec` effacé. */
export function enregistrerDu(ctx, journal) {
  const lu = lireDu(ctx.commun)
  ecrireJsonAtomique(cheminDuDu(ctx.commun), { de: lu?.de ?? journal.de, vers: journal.vers, du: lu?.du ?? new Date(ctx.horloge()).toISOString(), echec: null })
}

/** Le consommateur `en-cours` de la plage `du` du dossier `commun`, tenu par `tenant`, à l'`horloge`. */
export const enCours = (commun, horloge, du, tenant) => ({
  etat: 'en-cours', pid: tenant.pid, depuis: tenant.date, ageS: ageDe(tenant, horloge), de: du.de, vers: du.vers, log: logDuConsommateur(commun, tenant.pid),
})

/** Le consommateur en `echec` de la plage `du`, `null` sans échec posé. PURE. */
export const echecDe = (du) => (du.echec ? {
  etat: 'echec', code: du.echec.code, fin: du.echec.fin, de: du.de, vers: du.vers, log: du.echec.log,
  ...(du.echec.raison && { raison: du.echec.raison }),
} : null)

/**
 * Le consommateur de la plage due, appelé UNE fois par passage : aucun sans plage ; `echec` posé sans avance
 * neuve ; `ignore` quand git ignore le hook (`hookIgnore`) ; `en-cours` tenu par un vivant ; sinon LANCÉ,
 * détaché (`lancerDetache`, `--consommer`), le tenant absent de son verrou nommé dans `ctx.orphelins`.
 */
export async function lancerConsommateur(ctx) {
  const du = lireDu(ctx.commun)
  if (!du) return null
  if (du.echec) return echecDe(du)
  const ignore = hookIgnore(ctx, 'post-merge')
  if (ignore) return { etat: 'ignore', hook: ignore, de: du.de, vers: du.vers }
  const chemin = verrouDuConsommateur(ctx.commun)
  const tenant = tenantDe(chemin)
  /** @type {Map<string, Orphelin>} */
  const orphelin = new Map()
  if (tenant && consignant(chemin, BORNE_DU_CONSOMMATEUR_MS, ctx, orphelin)(tenant)) return enCours(ctx.commun, ctx.horloge, du, tenant)
  ctx.orphelins.push(...orphelin.values())
  purgerPerimes({ dossier: dossierDesConsommateurs(ctx.commun), motif: /^\d+\.log$/, ageMs: PEREMPTION_MS })
  const pid = lancerDetache({ script: ctx.consommateur, args: ['--consommer'], cwd: ctx.racine, fdLog: 'ignore', envSupplementaire: ctx.env ?? {} })
  return enCours(ctx.commun, ctx.horloge, du, { pid, date: new Date(ctx.horloge()).toISOString() })
}

/**
 * L'état `vu` et son consommateur : `avance` ou `a-jour` devient `avance-non-prete` pour un hook ignoré par git
 * ou un consommateur en échec ; tout autre état, et tout autre consommateur, porte `consommateurs`. PURE.
 */
export function avecConsommateurs(vu, consommateurs) {
  if (!consommateurs) return vu
  if (vu.etat !== 'avance' && vu.etat !== 'a-jour') return { ...vu, consommateurs }
  const { de, vers } = consommateurs
  const configuration = vu.configurationClientChangee ? { configurationClientChangee: vu.configurationClientChangee } : {}
  if (consommateurs.etat === 'ignore') {
    return { etat: 'avance-non-prete', de, vers, ...configuration, code: null, hookIgnore: consommateurs.hook, sortie: `hook présent mais non exécutable, ignoré par git : ${consommateurs.hook}` }
  }
  if (consommateurs.etat === 'echec') return { etat: 'avance-non-prete', de, vers, ...configuration, code: consommateurs.code, log: consommateurs.log, consommateurs }
  return { ...vu, consommateurs }
}

/**
 * Le chemin du hook `nom` (`rev-parse --git-path hooks/<nom>`, `core.hooksPath` compris) PRÉSENT mais que
 * git ignore sans échouer, `null` sinon : hors win32, `access(X_OK)` refusé (`hook.c`, `find_hook`).
 * Sous win32, git lance le fichier sans tester son mode, et un hook sans `#!` sort en 1 (mesuré le
 * 2026-10-07, git 2.51.0.windows.2).
 */
function hookIgnore(ctx, nom) {
  if (process.platform === 'win32') return null
  const relatif = cheminGit(ctx.depot, `hooks/${nom}`)
  if (!relatif) throw new GitIndisponible(`chemin du hook ${nom} non rendu`)
  const chemin = resolve(ctx.racine, relatif)
  if (!existsSync(chemin)) return null
  try {
    accessSync(chemin, fsConstants.X_OK)
    return null
  } catch {
    return chemin
  }
}
