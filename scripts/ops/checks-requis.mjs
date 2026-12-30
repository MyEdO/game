// CHECKS REQUIS DU SHA POUSSÉ SUR `main` (#2178) — premier step du workflow
// `.github/workflows/fermetures.yml`, avant toute fermeture de ticket.
//
// `fermetures.yml` ne joue que sur `push` de `main`, où `ci.yml` ne court pas : les checks requis du
// sha poussé sont les JOBS de la course de file (`merge_group`) de `ci.yml` sur ce commit (`checksDeFile`) : le job
// d'un autre workflow, ou d'une autre course de `ci.yml`, n'y entre pas (#8030). Les contextes attendus sont
// ceux du ruleset que joue la course de file, lus au `ci.yml` de ce sha (`contextesDeFile`) : le job de la
// course de branche y est sauté.
//
// Usage : SHA=<sha> node scripts/ops/checks-requis.mjs — sortie 1, chaque check manquant ou non vert
// NOMMÉ : aucun ticket ne se ferme alors, et le step « Se nommer en rougissant » du workflow le signale.
import { env, exit, stderr, stdout } from 'node:process'
import { contextesDuJob, courseDuJob, jobsRequis } from '../gates/gatesDeCi.mjs'
import { lireCoursesRest, lireJobsRest, projeterCourseRest, triees } from '../guards/lib/coursesCi.mjs'
import { appelGhRunner } from '../guards/lib/ticketsGh.mjs'

/**
 * Les REFUS des checks requis d'un sha, `[]` quand chacun a une course TERMINÉE et `success`. PUR.
 * @param {{ checks: readonly {name:string, status?:string, conclusion?:string|null, html_url?:string}[],
 *   contextes: readonly string[], sha: string }} p
 * @returns {string[]}
 */
export function refusDesChecks({ checks, contextes, sha }) {
  const court = String(sha).slice(0, 9)
  const refus = []
  for (const contexte of contextes) {
    const vus = checks.filter((c) => c?.name === contexte)
    if (!vus.length) {
      refus.push(`check requis « ${contexte} » ABSENT sur ${court} : aucun commit de file ne l’a jugé`)
      continue
    }
    const nonVerts = vus.filter((c) => c.status !== 'completed' || c.conclusion !== 'success')
    for (const c of nonVerts)
      refus.push(`check requis « ${contexte} » ${c.status !== 'completed' ? `EN VOL (${c.status})` : `de conclusion « ${c.conclusion ?? '(vide)'} »`} sur ${court}${c.html_url ? ` — ${c.html_url}` : ''}`)
  }
  return refus
}

/** Les contextes requis que juge la course de FILE, lus au `ci.yml` de `source` (`blocsDeJobs`). PUR sur `texte`. */
export const contextesDeFile = (source) =>
  jobsRequis(source).filter((b) => courseDuJob(b.job) !== 'branche').flatMap(contextesDuJob)

/** Les jobs du dernier essai de la dernière course de file de `ci.yml` sur `sha`, `[]` sans course. */
export function checksDeFile({ sha, appel }) {
  const courses = lireCoursesRest({ commit: sha, evenement: 'merge_group', appel })
  if (!courses.ok) return courses
  const [course] = triees(courses.entrees.map(projeterCourseRest))
  return course ? lireJobsRest({ id: course.databaseId, attempt: course.attempt, appel }) : { ok: true, jobs: [] }
}

if (import.meta.main) {
  const sha = env.SHA
  if (!sha) {
    stderr.write('[checks-requis] SHA absent : le step lit `github.sha`\n')
    exit(1)
  }
  const lu = checksDeFile({ sha, appel: appelGhRunner({ cwd: process.cwd() }) })
  if (!lu.ok) {
    stderr.write(`[checks-requis] course de file de ${sha} illisible : ${lu.raison}\n`)
    exit(1)
  }
  const contextes = contextesDeFile({ cwd: process.cwd() })
  const refus = refusDesChecks({ checks: lu.jobs, contextes, sha })
  if (refus.length) {
    stderr.write(`[checks-requis] REFUS — aucun ticket ne se ferme :\n${refus.map((r) => `  ${r}`).join('\n')}\n`)
    exit(1)
  }
  stdout.write(`[checks-requis] ${sha} : ${contextes.join(', ')} verts\n`)
}
