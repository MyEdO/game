// LA RELANCE D'UNE PARTIE (#5041) : sous la file commune, une partie relancée seule ne sait pas d'avance ce que les autres ont
// joué. Elle le lit au journal des essais précédents de sa course, au même commit, et ne joue que ce qui n'y est pas vert.
import { essaiDe, lignesDuJournal } from '../guards/lib/coursesCi.mjs'
import { fichierVertDe } from './partition.mjs'

/** Le job d'une partie : `suite i/K` (`suite.yml`, `ci.yml`), `filet i/K` (`filet-de-main.yml`). */
const JOB_D_UNE_PARTIE = /^(?:suite|filet) \d+\/\d+$/

/** Le solde d'une partie dont le rouge, s'il y en a un, ne tient qu'à ses fichiers : `[verts] N`. */
const SOLDE = /^\[verts\] (\d+)$/

/** Les fichiers verts du journal d'un essai : ceux des parties au `SOLDE` exact, dont aucun autre step que `npm test` n'est rouge. PURE. */
export function vertsDuJournal(journal, jobs) {
  const sains = new Set(jobs.filter((j) => j.steps.every((s) => s.conclusion !== 'failure' || s.name === 'Run npm test')).map((j) => j.name))
  const verts = {}
  const soldes = {}
  for (const { job, texte } of lignesDuJournal(journal)) {
    if (!JOB_D_UNE_PARTIE.test(job) || !sains.has(job)) continue
    const vert = fichierVertDe(texte)
    if (vert) (verts[job] ??= []).push(vert)
    const solde = SOLDE.exec(texte)
    if (solde) soldes[job] = Number(solde[1])
  }
  return Object.entries(verts).flatMap(([job, fichiers]) => (fichiers.length === soldes[job] ? fichiers : []))
}

/** Les fichiers déjà verts aux essais précédents de cette course, au même commit : une relance ne joue que les autres. */
export function vertsDesEssaisPrecedents(env, cwd, essai = essaiDe) {
  const verts = new Set()
  for (let attempt = 1; attempt < Number(env.GITHUB_RUN_ATTEMPT ?? 1); attempt++) {
    const lu = essai({ cwd, id: Number(env.GITHUB_RUN_ID), attempt })
    const journal = lu.disponible ? lu.valeur.journal({ echecsSeuls: false, manquantsAdmis: true }) : lu
    if (journal.disponible) for (const f of vertsDuJournal(journal.valeur, lu.valeur.jobs)) verts.add(f)
  }
  return verts
}
