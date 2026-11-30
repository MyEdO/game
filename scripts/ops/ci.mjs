// LA CI D'UN SHA, ATTENDUE PAR UN PROCESSUS QUI SORT (#2280, V1) — le symétrique, pour la CI d'une
// branche, de la veille du train (`veillerLeTrain`, publierTrain.mjs) : une session le suit par l'outil Monitor (#2603)
// et lit sa sortie quand il sort, sans aucun `sleep` ni `gh run` de sa part.
//
// `--attendre [<sha>]` attend la course `CI` du sha (défaut : le sha POUSSÉ de la branche de son
// arbre, `shasDistants`), relue toutes les `PERIODE_SONDE_MS`, et sort sur un verdict, un code par
// verdict (`CODES_DE_CI`). Une course rouge ou annulée se juge sur ses jobs (`verdictJuge`) : sans job rouge et
// avec un job annulé, elle est annulée ; avec un job rouge, elle est rouge et nomme, par job rouge (`jobsEnEchecDe`), ses lignes de test
// en échec (`echecsDuLog`). `--echecs <run>` rend la même extraction pour une course nommée.
//
// Usage : node scripts/ops/ci.mjs --attendre [<sha>] | --echecs <run>
import { fileURLToPath } from 'node:url'
import { GitIndisponible, brancheDe, depotDe, estShaComplet, shasDistants } from '../guards/lib/gitPorte.mjs'
import { coursesCi, derniereTentativeDe, echecsDuLog, jobsEnEchecDe, journalDe, phraseDesJobs, verdictDesRuns, verdictJuge } from '../guards/lib/coursesCi.mjs'
import { DEPOT } from '../guards/lib/ticketsGh.mjs'
import { PERIODE_SONDE_MS, refusDeBranche } from './etapesDuTrain.mjs'
import { attendreSync } from '../guards/lib/spawnResilient.mjs'
import { texteDeCi } from '../gates/gatesDeCi.mjs'
import { DOSSIER, PORTE, branchesDePush } from '../gates/workflowsDuDepot.mjs'
import { DELAI_DE_REPONSE_MINUTES } from './ruleset-main.mjs'
import { CODE_BORNE_DEPASSEE } from './publicationDonnee.mjs'

/** L'arbre où VIT ce script : sa branche est celle dont on attend la CI. */
const RACINE = fileURLToPath(new URL('../..', import.meta.url))

/** Borne de l'attente, en minutes : le délai de réponse d'un check de la file (`DELAI_DE_REPONSE_MINUTES`). */
export const BORNE_ATTENTE_MIN = DELAI_DE_REPONSE_MINUTES

/** Borne, en minutes, au-delà de laquelle un sha sans AUCUNE course est jugé `absente` : valeur maison,
 *  une course de `push` paraît en secondes ; son absence prolongée dit un push qu'aucun filtre ne déclenche. */
export const BORNE_ABSENTE_MIN = 5

/** Code de sortie de chaque issue de l'attente ; `CODE_BORNE_DEPASSEE` est celui de la veille du train. */
export const CODES_DE_CI = Object.freeze({ verte: 0, rouge: 1, annulee: 6, absente: 7, borne: CODE_BORNE_DEPASSEE })

/** Code de sortie d'une panne (arguments, git, gh) : rien n'a été jugé. */
export const CODE_PANNE = 2

/**
 * Les options. PURE. `{ attendre: true, sha: string|null }`, `{ echecs: number }`, ou `null` (refusées).
 * @param {string[]} argv arguments APRÈS `node ci.mjs`
 */
export function optionsDe(argv) {
  const [geste, valeur, ...reste] = (argv ?? []).map(String)
  if (reste.length) return null
  if (geste === '--attendre' && (valeur === undefined || estShaComplet(valeur))) return { attendre: true, sha: valeur ?? null }
  if (geste === '--echecs' && /^[1-9]\d*$/.test(String(valeur ?? ''))) return { echecs: Number(valeur) }
  return null
}

/** `true` si ces arguments ATTENDENT une course (`--attendre`) : la garde `commande-piege` la refuse en fond (#2603).
 *  PURE. @param {string[]} argv */
export const estUneAttente = (argv) => optionsDe(argv)?.attendre === true

/** L'URL d'une course. PURE. */
export const urlDeCourse = (id) => `https://github.com/${DEPOT}/actions/runs/${id}`

/**
 * L'ATTENTE de la course `CI` de `sha` : relit les courses (`lire`, une union de `coursesCi`) toutes les
 * `periodeMs`, émet une ligne par changement d'état, et rend le verdict qui la termine. PURE hors des
 * fonctions qu'on lui donne. `absente` passé `borneAbsenteMs` sans qu'AUCUNE course n'ait été vue, `borne`
 * passé `borneMs` sans verdict ; une course vue puis absente de la liste, ou une lecture indisponible, se
 * dit, et l'attente continue (#2392).
 * @param {{sha:string, lire:() => {disponible:boolean, valeur?:object[], raison?:string}, ecrire:(ligne:string) => void,
 *          maintenant?:() => number, dormir?:(ms:number) => void, periodeMs?:number, borneMs?:number, borneAbsenteMs?:number}} p
 * @returns {{etat:'verte'|'rouge'|'annulee'|'absente'|'borne', course?:object}}
 */
export function attendreLaCi({
  sha, lire, ecrire, maintenant = Date.now, dormir = attendreSync,
  periodeMs = PERIODE_SONDE_MS, borneMs = BORNE_ATTENTE_MIN * 60_000, borneAbsenteMs = BORNE_ABSENTE_MIN * 60_000,
}) {
  const debut = maintenant()
  let dit = null
  let vue = false
  for (;;) {
    const vues = lire()
    const verdict = vues.disponible ? verdictDesRuns(vues.valeur, sha) : null
    vue ||= Boolean(verdict?.course)
    const etat = verdict?.etat === 'absente' && vue ? 'course vue puis absente de la liste' : verdict?.etat
    const ligne = verdict
      ? `[ci] ${sha.slice(0, 9)} ${etat}${verdict.course ? ` — ${urlDeCourse(verdict.course.databaseId)} (essai ${verdict.course.attempt ?? 1})` : ''}`
      : `[ci] ${sha.slice(0, 9)} courses illisibles : ${vues.raison}`
    if (ligne !== dit) ecrire(ligne)
    dit = ligne
    if (verdict && ['verte', 'rouge', 'annulee'].includes(verdict.etat)) return verdict
    const ecoule = maintenant() - debut
    if (verdict?.etat === 'absente' && !vue && ecoule >= borneAbsenteMs) return { etat: 'absente' }
    if (ecoule >= borneMs) return { etat: 'borne' }
    dormir(Math.max(0, Math.min(periodeMs, borneMs - ecoule)))
  }
}

/**
 * Les lignes qui NOMMENT un rouge : par job rouge, son étape fautive et ses lignes d'échec (`echecsDuLog`) ;
 * un job rouge que le journal en échec ne porte pas se dit tel. PURE.
 * @param {{jobs:string[], echecs:{job:string, etape:string|null, lignes:string[], tues:number}[]}} p
 * @returns {string[]}
 */
export function lignesDuRouge({ jobs, echecs }) {
  return jobs.flatMap((job) => {
    const vu = echecs.find((e) => e.job === job)
    if (!vu) return [`  ${job} : absent du journal en échec de la tentative`]
    return [
      `  ${job}${vu.etape ? ` — ${vu.etape}` : ''} :`,
      ...vu.lignes.map((l) => `    ${l}`),
      ...(vu.tues ? [`    (+${vu.tues} autres tests en échec)`] : []),
    ]
  })
}

/**
 * Les jobs en échec de la course `id` (`jobsEnEchecDe`) et leurs `lignes` : par job rouge, ses lignes
 * d'échec (`journalDe`, `lignesDuRouge`, lu seulement s'il y a un job rouge) ; par job annulé, son nom,
 * puis le motif de l'annulation ; sans l'un ni l'autre, la phrase qui le dit (`phraseDesJobs`). En union.
 * @param {{cwd:string, id:number, attempt?:number|null, spawn?:Function}} p `attempt` : l'essai jugé, sinon le
 *   dernier ; `spawn` va aux deux lectures `gh`
 * @returns {{disponible:true, valeur:{rouges:string[], annules:string[], motif:string|null, lignes:string[]}}|{disponible:false, raison:string}}
 */
export function echecsDeLaCourse({ cwd, id, attempt = null, spawn }) {
  const essai = attempt === null ? derniereTentativeDe({ cwd, id, spawn }) : { disponible: true, valeur: attempt }
  if (!essai.disponible) return essai
  const jobs = jobsEnEchecDe({ cwd, id, attempt: essai.valeur, spawn })
  if (!jobs.disponible) return jobs
  const { rouges, annules, motif } = jobs.valeur
  let rougesNommes = []
  if (rouges.length) {
    const journal = journalDe({ cwd, id, attempt: essai.valeur, echecsSeuls: true, spawn })
    if (!journal.disponible) return journal
    rougesNommes = lignesDuRouge({ jobs: rouges, echecs: echecsDuLog(journal.valeur) })
  }
  const lignes = [...rougesNommes, ...annules.map((job) => `  ${job} : annulé`), ...(motif ? [`  motif : ${motif}`] : [])]
  return { disponible: true, valeur: { rouges, annules, motif, lignes: lignes.length ? lignes : [`  ${phraseDesJobs({ ...jobs.valeur, sansJobEnEchec: true })}`] } }
}

/** La ligne finale `CI:` d'un verdict. PURE. */
export function ligneDeCi(verdict, sha) {
  const url = verdict.course ? ` ${urlDeCourse(verdict.course.databaseId)}` : ''
  if (verdict.etat === 'absente') return `CI: absente ${sha} — aucune course en ${BORNE_ABSENTE_MIN} min`
  if (verdict.etat === 'borne') return `CI: borne de ${BORNE_ATTENTE_MIN} min dépassée sans verdict pour ${sha}`
  if (verdict.etat === 'annulee') return `CI: annulee ${sha}${url} — personne n’a jugé ce contenu : relancer la course`
  return `CI: ${verdict.etat} ${sha}${url}`
}

/**
 * Le sha POUSSÉ de la branche du dépôt, ou le refus nommé : HEAD détaché, branche qu'aucun filtre
 * `push.branches` de `ci.yml` ne déclenche (`refusDeBranche`, `filtres` = `branchesDePush`), origine
 * illisible, branche non poussée.
 * @param {{depot: import('../guards/lib/gitPorte.mjs').Depot, filtres: string[]|null}} p
 * @returns {{sha: string}|{refus: string}}
 */
export function shaPousse({ depot, filtres }) {
  const branche = brancheDe(depot)
  if (!branche) return { refus: `${depot.cwd} : HEAD détaché, aucune branche dont attendre la CI — nommer le sha` }
  const horsCi = refusDeBranche(branche, filtres)
  if (horsCi) return { refus: horsCi }
  const ref = `refs/heads/${branche}`
  const distants = shasDistants(depot, [ref])
  if (!distants) return { refus: `origine illisible : \`git ls-remote origin ${ref}\` n’a pas répondu` }
  const sha = distants.get(ref)
  return sha ? { sha } : { refus: `${branche} n’est pas poussée sur origin — rien à attendre` }
}

/**
 * Le geste entier de la ligne de commande, ses lectures injectables : `lire(sha)` (les courses du sha),
 * `echecs({id, attempt})` (`echecsDeLaCourse`), `pousse()` (`shaPousse` de l'arbre). Rend le code de sortie.
 * @param {{argv:string[], ecrire:(ligne:string) => void, panne:(motif:string) => number, lire:Function, echecs:Function, pousse:Function}} p
 * @returns {number}
 */
function principal({ argv, ecrire, panne, lire, echecs, pousse }) {
  const options = optionsDe(argv)
  if (!options) return panne('usage : node scripts/ops/ci.mjs --attendre [<sha complet>] | --echecs <run>')
  if (options.echecs) {
    const vu = echecs({ id: options.echecs })
    if (!vu.disponible) return panne(`course ${options.echecs} illisible : ${vu.raison}`)
    ecrire(`échecs de ${urlDeCourse(options.echecs)}`)
    vu.valeur.lignes.forEach(ecrire)
    return 0
  }
  let sha = options.sha
  if (!sha) {
    const vu = pousse()
    if (vu.refus) return panne(vu.refus)
    sha = vu.sha
  }
  const verdict = attendreLaCi({ sha, lire: () => lire(sha), ecrire })
  const juge = verdict.course ? verdictJuge([verdict.course], sha, (id, attempt) => echecs({ id, attempt })) : verdict
  ecrire(ligneDeCi(juge, sha))
  if (juge.jobsIllisibles) {
    ecrire(`  jobs illisibles : ${juge.jobsIllisibles} — \`node scripts/ops/ci.mjs --echecs ${juge.course.databaseId}\``)
    return CODES_DE_CI.rouge
  }
  for (const ligne of juge.lignes ?? []) ecrire(ligne)
  return CODES_DE_CI[juge.etat]
}

/**
 * `principal` sur les lectures RÉELLES de `RACINE` (les injectées pour la mesure), dont TOUTE exception
 * sort en `CODE_PANNE` nommée par `erreur` : jamais en 1, le code du rouge.
 * @param {{argv:string[], sortie?:(texte:string) => void, erreur?:(texte:string) => void, lire?:Function, echecs?:Function, pousse?:Function}} p
 * @returns {number}
 */
export function executer({
  argv,
  sortie = (texte) => process.stdout.write(texte),
  erreur = (texte) => process.stderr.write(texte),
  lire = (sha) => coursesCi({ cwd: RACINE, commit: sha, limit: 30 }),
  echecs = (p) => echecsDeLaCourse({ cwd: RACINE, ...p }),
  pousse = () => shaPousse({ depot: depotDe(RACINE), filtres: branchesDePush(texteDeCi({ cwd: RACINE }), `${DOSSIER}/${PORTE}`) }),
}) {
  const panne = (motif) => {
    erreur(`[ci] ${motif}\n`)
    return CODE_PANNE
  }
  try {
    return principal({ argv, ecrire: (ligne) => sortie(`${ligne}\n`), panne, lire, echecs, pousse })
  } catch (e) {
    return panne(e instanceof GitIndisponible ? `git indisponible : ${e.raison}` : `ARRÊT INATTENDU : ${e?.stack ?? e}`)
  }
}

if (import.meta.main) process.exit(executer({ argv: process.argv.slice(2) }))
