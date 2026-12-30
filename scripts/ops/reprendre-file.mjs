import { appendFileSync, readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { DEPOT, appelGhRunner, pagesRest, poserCommentaire } from '../guards/lib/ticketsGh.mjs'
import { numerosCites } from '../guards/lib/fermetures.mjs'
import { TRONC, estShaComplet } from '../guards/lib/git/reperes.mjs'
import { PORTE, SUITE } from '../gates/workflowsDuDepot.mjs'
import { estPrDuTrain, etatFileDePr } from '../guards/lib/fusionPr.mjs'
import {
  ANNULEE,
  PLAFOND_RELANCES,
  WORKFLOW,
  WORKFLOW_DE_SUITE,
  jobsJuges,
  lireCoursesRest,
  motifDAnnulation,
  phraseDesJobs,
  projeterCourseRest,
  verdictJuge,
} from '../guards/lib/coursesCi.mjs'

/** #2392 */
export const DELAI_RELANCE_MS = 10 * 60_000
const route = (suffixe) => `repos/${DEPOT}/${suffixe}`
const prDePublication = (pr) => estPrDuTrain(pr?.body)
  && pr?.base?.ref === TRONC.nom && pr.base?.repo?.full_name === DEPOT
  && pr.head?.repo?.full_name === DEPOT && /^chantier\/.+/.test(pr.head?.ref ?? '') && estShaComplet(pr.head?.sha)
export const prEligible = (pr) => pr?.state === 'open' && !pr.draft && !pr.merged_at && prDePublication(pr)

function lire(chemin, appel) {
  const vu = appel(['api', chemin])
  if (!vu.ok) throw new Error(vu.raison)
  return JSON.parse(vu.stdout)
}

/** La dernière course de `workflow` sur la tête de `pr`, déclenchée par `evenement`, ou `null`. */
function courseDe(pr, { workflow, evenement }, appel) {
  const pages = lireCoursesRest({ workflow, commit: pr.head.sha, branche: pr.head.ref, evenement, appel })
  if (!pages.ok) throw new Error(pages.raison)
  const course = pages.entrees.filter((r) => r.head_sha === pr.head.sha && r.head_branch === pr.head.ref
    && r.event === evenement && r.repository?.full_name === DEPOT)
    .sort((a, b) => Number(b.id) - Number(a.id))[0]
  return course ? { ...projeterCourseRest(course), updatedAt: course.updated_at } : null
}

/** Le motif d'annulation du job `id` (`motifDAnnulation`) ; une lecture refusée se dit. */
function motifDuJob(id, appel) {
  try {
    return motifDAnnulation(lire(route(`check-runs/${id}/annotations`), appel))
  } catch (e) { return `motif illisible : ${e.message}` }
}

/** Les jobs de l'essai `attempt` de la course `id`, EXHAUSTIFS, jugés (`jobsJuges`) avec le motif du premier
 *  job annulé : une union de la forme de `jobsEnEchecDe`. */
function jobsDeLEssai(id, attempt, appel) {
  try {
    const lu = lire(route(`actions/runs/${id}/attempts/${attempt}/jobs?per_page=100`), appel)
    if (!Array.isArray(lu.jobs) || lu.total_count !== lu.jobs.length)
      throw new Error(`jobs non exhaustifs : ${lu.jobs?.length ?? 0} lus pour ${lu.total_count} annoncés`)
    const annule = lu.jobs.find((j) => j?.conclusion === ANNULEE)
    return { disponible: true, valeur: { ...jobsJuges(lu.jobs), motif: annule ? motifDuJob(annule.id, appel) : null } }
  } catch (e) { return { disponible: false, raison: e.message } }
}

/**
 * La relance d'une course de branche terminée sans succès et jugée ANNULÉE (`verdictJuge`, sur sa projection
 * REST), ou `null` : course rouge, ou annulée depuis moins de `DELAI_RELANCE_MS`. Au plafond
 * (`PLAFOND_RELANCES`), le geste revient à l'humain (#2392).
 */
function relanceDe(pr, course, { appel, maintenant, lectureSeule }) {
  const essai = course.attempt
  const ci = verdictJuge([course], pr.head.sha, (id, attempt) => jobsDeLEssai(id, attempt, appel))
  if (ci.etat !== 'annulee' || !(maintenant() - Date.parse(course.updatedAt) >= DELAI_RELANCE_MS)) return null
  const annulee = `course annulée — ${phraseDesJobs(ci) || `conclusion ${course.conclusion}`}`
  if (essai >= PLAFOND_RELANCES)
    return { statut: 'plafond', raison: `${annulee} ; essai ${essai}/${PLAFOND_RELANCES}, plafond de relances atteint : \`gh run rerun ${course.databaseId} --failed\`` }
  const relance = `${annulee} ; relance ${essai + 1}/${PLAFOND_RELANCES}`
  if (lectureSeule) return { statut: 'candidate', raison: `lecture seule — ${relance}` }
  const vu = appel(['api', '-X', 'POST', route(`actions/runs/${course.databaseId}/rerun-failed-jobs`)])
  return vu.ok ? { statut: 'relancee', raison: relance } : { statut: 'refusee', raison: `${relance} refusée : ${vu.raison}` }
}

function reprendrePr(pr, course, { appel, maintenant }) {
  const actuelle = () => {
    const relue = lire(route(`pulls/${pr.number}`), appel)
    if (prDePublication(relue) && relue.head?.sha === pr.head.sha && relue.merged_at && estShaComplet(relue.merge_commit_sha))
      return { statut: 'merged', raison: `fusion confirmée ${relue.merge_commit_sha}` }
    return prEligible(relue) && relue.head.sha === pr.head.sha
  }
  let etat = actuelle()
  if (etat?.statut === 'merged') return etat
  if (!etat) return { statut: 'ignoree', raison: 'tête ou éligibilité changée' }
  const ci = lire(route(`actions/runs/${course.databaseId}`), appel)
  if (ci.id !== course.databaseId || ci.run_attempt !== course.attempt)
    return { statut: 'ignoree', raison: 'identité de la course ou de l’essai changée' }
  if (ci.status !== 'completed' || ci.conclusion !== 'success' || ci.head_sha !== pr.head.sha
    || ci.head_branch !== pr.head.ref || ci.event !== 'push' || ci.repository?.full_name !== DEPOT)
    return { statut: 'ignoree', raison: 'CI actuelle non verte' }
  etat = actuelle()
  if (etat?.statut === 'merged') return etat
  if (!etat) return { statut: 'ignoree', raison: 'tête changée avant demande' }
  const vue = etatFileDePr({ depot: DEPOT, numero: pr.number, sha: pr.head.sha, appel, maintenant })
  if (!vue.ok) return { statut: 'indeterminee', raison: vue.raison, entree: vue.entree?.id }
  if (vue.statut === 'anomalie') return { statut: 'anomalie', raison: vue.raison, entree: vue.entree.id }
  if (vue.statut === 'merged') return { statut: 'merged', raison: 'fusion confirmée' }
  if (vue.statut === 'enqueued') return { statut: 'enqueued', raison: `déjà en file (compte « ${vue.compte} »)`, entree: vue.entree.id }
  if (vue.statut === 'armed') return { statut: 'armed', raison: `auto-merge armé (compte « ${vue.compte} »)` }
  return { statut: 'a-enfiler', raison: `PR verte à enfiler par le train local (compte « ${vue.compte} ») : npm run ops:publier -- --detache` }
}

function signaler(pr, course, resultat, appel, veille) {
  let messages = []
  try {
    const detail = lire(route(`pulls/${pr.number}`), appel)
    if (!prDePublication(detail) || detail.head.sha !== pr.head.sha) throw new Error('identité ou tête de PR changée')
    if (!Number.isSafeInteger(detail.commits) || detail.commits < 0) throw new Error('total de commits inconnu')
    if (detail.commits > 250) throw new Error(`total ${detail.commits} supérieur au plafond REST de 250 commits`)
    const commits = pagesRest(route(`pulls/${pr.number}/commits`), appel)
    if (!commits.ok) throw new Error(commits.raison)
    if (commits.entrees.length !== detail.commits)
      throw new Error(`liste de commits incohérente : ${commits.entrees.length} lus pour ${detail.commits} annoncés`)
    messages = commits.entrees.map((c) => c.commit?.message ?? '')
  } catch (e) {
    resultat.collecte = 'refusee'
    resultat.raison += ` — collecte des tickets des commits refusée : ${e.message} ; seuls les tickets du titre et du corps sont connus`
  }
  const tickets = numerosCites([pr.title, pr.body, ...messages].join('\n'))
  const identite = ['relancee', 'plafond', 'candidate'].includes(resultat.statut)
    ? `${course.databaseId}:${course.attempt}` : resultat.entree ?? ''
  const empreinte = createHash('sha256').update(`${resultat.statut}:${identite}`).digest('hex').slice(0, 16)
  const marque = `<!-- reprise-file:${pr.number}:${pr.head.sha}:${empreinte} -->`
  const lienCi = `https://github.com/${DEPOT}/actions/runs/${course.databaseId}/attempts/${course.attempt}`
  const lienVeille = veille.id ? `[veille ${veille.id}](${veille.serveur}/${DEPOT}/actions/runs/${veille.id})` : 'veille locale'
  const geste = resultat.statut === 'relancee' || (['enqueued', 'merged'].includes(resultat.statut) && !resultat.collecte) ? ''
    : resultat.statut === 'plafond' ? `Reprise : \`gh run rerun ${course.databaseId} --failed\`.`
      : 'Reprise : `npm run ops:publier -- --detache`.'
  const corps = `${marque}\nPR #${pr.number}, SHA \`${pr.head.sha}\`, [CI run ${course.databaseId}/attempt ${course.attempt}](${lienCi}), ${lienVeille} : **${resultat.statut}** — ${resultat.raison}.\n\n${geste}`
  for (const numero of new Set([String(pr.number), ...tickets])) {
    const commentaires = pagesRest(route(`issues/${numero}/comments`), appel)
    if (!commentaires.ok) throw new Error(commentaires.raison)
    if (commentaires.entrees.some((c) => String(c.body ?? '').includes(marque))) continue
    const pose = poserCommentaire({ depot: DEPOT, numero, corps, appel })
    if (!pose.ok) throw new Error(`signal #${numero} refusé : ${pose.raison}`)
  }
}

export async function reprendreFile({ appel, evenement = {}, lectureSeule = false,
  veille = { serveur: process.env.GITHUB_SERVER_URL ?? 'https://github.com', depot: process.env.GITHUB_REPOSITORY ?? DEPOT, id: process.env.GITHUB_RUN_ID ?? null },
  maintenant = Date.now } = {}) {
  if (veille.serveur !== 'https://github.com' || veille.depot !== DEPOT || (veille.id !== null && !/^[1-9]\d*$/.test(String(veille.id))))
    throw new Error('identité du run de veille invalide')
  if (evenement.workflow_run && (evenement.workflow_run.status !== 'completed'
    || ![WORKFLOW, WORKFLOW_DE_SUITE].includes(evenement.workflow_run.name)
    || evenement.workflow_run.repository?.full_name !== DEPOT)) return []
  const prs = pagesRest(route(`pulls?state=open&base=${encodeURIComponent(TRONC.nom)}`), appel)
  if (!prs.ok) throw new Error(prs.raison)
  const resultats = []
  for (const pr of prs.entrees.filter(prEligible)) {
    if (evenement.workflow_run && evenement.workflow_run.head_sha !== pr.head.sha) continue
    const branche = courseDe(pr, { workflow: PORTE, evenement: 'push' }, appel)
    const suite = courseDe(pr, { workflow: SUITE, evenement: 'pull_request' }, appel)
    if ([branche, suite].some((c) => c?.status !== 'completed') || suite.conclusion === 'skipped') continue
    const course = suite.conclusion === 'success' ? branche : suite
    const resultat = course.conclusion !== 'success' ? relanceDe(pr, course, { appel, maintenant, lectureSeule })
      : reprendrePr(pr, course, { appel, maintenant })
    if (!resultat) continue
    if (!lectureSeule && !['ignoree', 'armed', 'enqueued', 'merged'].includes(resultat.statut)) signaler(pr, course, resultat, appel, veille)
    const mesure = { pr: pr.number, sha: pr.head.sha, run: course.databaseId, attempt: course.attempt, ...resultat }
    resultats.push(mesure)
  }
  return resultats
}

if (import.meta.main) {
  try {
    const evenement = process.env.GITHUB_EVENT_PATH ? JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH, 'utf8')) : {}
    const resultats = await reprendreFile({ appel: appelGhRunner({ cwd: process.cwd() }), evenement,
      lectureSeule: process.argv.includes('--lecture-seule') })
    const resume = resultats.map((r) => `PR #${r.pr} SHA ${r.sha} run ${r.run}/attempt ${r.attempt} : ${r.statut} — ${r.raison}`).join('\n')
    console.log(resume || 'Aucune PR de chantier à reprendre.')
    if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY,
      `${resume || 'Aucune PR de chantier à reprendre.'}\n\nReprise en cas de refus ou indétermination : \`npm run ops:publier -- --detache\`.\n`)
  } catch (e) { console.error(e.message); process.exitCode = 1 }
}
