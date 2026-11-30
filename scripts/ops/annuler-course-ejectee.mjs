// LA COURSE DE FILE D'UNE PR SORTIE DE FILE S'ANNULE (#5041) — lancé par `.github/workflows/file-ejectee.yml`
// sur `pull_request: dequeued`. GitHub éjecte une PR de la file au premier check requis rouge et laisse courir sa
// course `merge_group` : ses jobs restants tiennent les runners qu'attendent les entrées reconstruites derrière elle
// (course 46382251740 : éjectée à 08:44:32, conclue à 08:52:49). Le rouge déjà conclu reste lu : une course annulée
// dont un job est rouge se juge `rouge` (`verdictDesJobs`, scripts/guards/lib/coursesCi.mjs).
//
// Seules les courses nées AVANT la sortie de file s'annulent, l'heure de ce run la datant : le train peut ré-enfiler
// la PR avant que ce job trouve un runner, et sa course neuve doit courir.
//
// Usage : PR=<numéro> RUN_ID=<run de ce workflow> node scripts/ops/annuler-course-ejectee.mjs — sortie 1 sur une
// lecture ou une annulation refusée.
import { env, exit, stderr, stdout } from 'node:process'
import { DEPOT, appelGhRunner } from '../guards/lib/ticketsGh.mjs'
import { lireCoursesRest, prefixeDeFile, projeterCourseRest } from '../guards/lib/coursesCi.mjs'

/** Les dernières courses de file lues : l'entrée qui sort de file a bâti la sienne il y a quelques minutes. */
const BORNE_COURSES = 50

/** Les courses NON CONCLUES de l'entrée de file de la PR `numero`, nées avant l'instant ISO `avant`, parmi `courses`
 *  (`projeterCourseRest`). PUR. */
export const coursesEnCoursDeLEntree = (courses, numero, avant) => courses.filter((c) => c.status !== 'completed'
  && c.headBranch.startsWith(prefixeDeFile(numero)) && Date.parse(c.createdAt) < Date.parse(avant))

if (import.meta.main) {
  const numero = Number(env.PR)
  if (!Number.isSafeInteger(numero) || numero < 1) {
    stderr.write(`[annuler-course-ejectee] PR invalide : « ${env.PR ?? ''} »\n`)
    exit(1)
  }
  const appel = appelGhRunner({ cwd: process.cwd() })
  const run = appel(['api', `repos/${DEPOT}/actions/runs/${env.RUN_ID}`, '--jq', '.created_at'])
  const sortie = run.ok ? run.stdout.trim() : ''
  if (!Number.isFinite(Date.parse(sortie))) {
    stderr.write(`[annuler-course-ejectee] heure du run ${env.RUN_ID ?? ''} illisible : ${run.raison ?? sortie}\n`)
    exit(1)
  }
  const lu = lireCoursesRest({ evenement: 'merge_group', limite: BORNE_COURSES, appel })
  if (!lu.ok) {
    stderr.write(`[annuler-course-ejectee] courses de file illisibles : ${lu.raison}\n`)
    exit(1)
  }
  const refus = []
  const aAnnuler = coursesEnCoursDeLEntree(lu.entrees.map(projeterCourseRest), numero, sortie)
  for (const { databaseId, headBranch } of aAnnuler) {
    const vu = appel(['api', '-X', 'POST', `repos/${DEPOT}/actions/runs/${databaseId}/cancel`])
    if (vu.ok) stdout.write(`[annuler-course-ejectee] course ${databaseId} (${headBranch}) annulée\n`)
    else if (/HTTP 409/.test(vu.raison)) stdout.write(`[annuler-course-ejectee] course ${databaseId} conclue avant l’annulation\n`)
    else refus.push(`course ${databaseId} : ${vu.raison}`)
  }
  if (!aAnnuler.length) stdout.write(`[annuler-course-ejectee] PR #${numero} : aucune course de file en cours\n`)
  if (refus.length) {
    stderr.write(`[annuler-course-ejectee] annulation refusée :\n${refus.map((r) => `  ${r}`).join('\n')}\n`)
    exit(1)
  }
}
