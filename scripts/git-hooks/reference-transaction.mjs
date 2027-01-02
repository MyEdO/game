// Porte de RÉÉCRITURE, jugée par le hook git `reference-transaction` à l'état `prepared` (#5396 B) : un
// commit que la porte du commit accepte, le pre-push l'accepte aussi. La porte du commit
// (`porte-du-commit.mjs`) mesure l'index contre HEAD ; sous `git commit --amend`, HEAD est le commit
// AMENDÉ, et elle ne juge que l'incrément de l'amend, quand le pre-push juge le commit contre son vrai
// parent : un amend qui retire la ligne `CLIQUET:` d'un commit dont le stock grandit passait la première
// et tombait au second (#4397, 2026-11-30). Aucun hook ne dit à `commit-msg` qu'il juge un amend ; la
// transaction de refs, elle, porte le commit écrit et la ref qu'il remplace.
//
// QUESTION : un `git commit` REMPLACE-t-il la tête par un commit FRÈRE (même parent unique) dont la plage
// `parent..commit` porte un stock nominatif ou un reclassement CSS non déclaré ? Le juge est celui du
// pre-push, `croissancesDeLaPlage` (`scripts/guards/lib/plageStock.mjs`), et son refus le même texte
// (`raisonDeRefusDePlage`, `raisonDeRefusDeReclassement`). Refuser à `prepared` annule la transaction :
// la ref ne bouge pas, l'index reste tel quel.
//
// PÉRIMÈTRE : les lignes `HEAD` et `refs/heads/*` sous un `git commit`, reconnu à `GIT_AUTHOR_DATE` que
// `git commit` exporte à ses hooks (le stub `reference-transaction` ne lance rien sans elle). Un
// `reset`, un `checkout`, un `branch -f` vers un frère ne l'exportent pas : ils ne sont pas jugés.
// ANGLES MORTS : un amend de FUSION (deux parents) n'est pas jugé ici, le pre-push le juge ; une
// `GIT_AUTHOR_DATE` posée à la main dans l'environnement fait juger un `reset` vers un frère. Un
// `rebase` (`fixup`, `squash`, `--autosquash`, `pick`) réécrit par le séquenceur, sans `GIT_AUTHOR_DATE`
// ni `GIT_REFLOG_ACTION` exportées au hook, et sans passer par la porte du commit : il n'est pas jugé
// ici, le pre-push le juge (mesuré : fixup qui fait grandir `exemptions.mjs` de 2, refusé au pre-push).
// Un `reword` de `rebase -i` passe par `git commit` et l'est.
import '../node-requis.mjs'
import { readFileSync } from 'node:fs'
import { depotDe } from '../guards/lib/gitPorte.mjs'
import { parentsDe } from '../guards/lib/git/histoire.mjs'

const NUL = /^0+$/
/** Une ref qui porte une tête : `HEAD` ou une branche locale. */
const TETE = /^(?:HEAD|refs\/heads\/.+)$/

/**
 * Les commits FRÈRES que la transaction `stdin` (`<ancien> <nouveau> <ref>` par ligne, githooks(5)) pose
 * à la place d'une tête, chacun avec son parent unique. `parentsDe(sha)` rend les parents, ou `null`.
 * @param {string} stdin @param {(sha: string) => string[] | null} parents
 * @returns {{ commit: string, parent: string }[]}
 */
export function commitsFreres(stdin, parents) {
  const freres = new Map()
  for (const ligne of stdin.split('\n')) {
    const [ancien, nouveau, ref] = ligne.trim().split(' ')
    if (!TETE.test(ref ?? '') || ancien === nouveau
      || NUL.test(ancien) || NUL.test(nouveau) || freres.has(nouveau)) continue
    const [deLAncien, duNouveau] = [parents(ancien), parents(nouveau)]
    if (deLAncien?.length === 1 && duNouveau?.length === 1 && deLAncien[0] === duNouveau[0]) {
      freres.set(nouveau, duNouveau[0])
    }
  }
  return [...freres].map(([commit, parent]) => ({ commit, parent }))
}

/**
 * Les refus de la transaction `stdin` dans `cwd` : ceux du pre-push sur chaque commit frère, contre son
 * parent. Une plage illisible est un refus nommé, comme au pre-push.
 * @param {{ cwd: string, stdin: string }} p @returns {Promise<string[]>}
 */
export async function jugerLaTransaction({ cwd, stdin }) {
  const depot = depotDe(cwd)
  const freres = commitsFreres(stdin, (sha) => parentsDe(depot, sha))
  if (!freres.length) return []
  const { croissancesDeLaPlage, raisonDeRefusDePlage } = await import('../guards/lib/plageStock.mjs')
  const { raisonDeRefusDeReclassement } = await import('../guards/lib/reclassementCss.mjs')
  const refus = []
  for (const { commit, parent } of freres) {
    const vu = await croissancesDeLaPlage({ cwd, debut: parent, fin: commit })
    if (vu.indisponible) refus.push(`${commit.slice(0, 9)} : plage \`${vu.plage}\` illisible : ${vu.indisponible}`)
    if (vu.refus.length) refus.push(raisonDeRefusDePlage(vu.refus))
    if (vu.reclassements.length) refus.push(raisonDeRefusDeReclassement(vu.reclassements))
  }
  return refus
}

if (import.meta.main) {
  const refus = await jugerLaTransaction({ cwd: process.cwd(), stdin: readFileSync(0, 'utf8') })
  if (refus.length) {
    process.stderr.write(`reference-transaction REFUSÉ (le commit remplace la tête, jugé contre son parent comme au pre-push) :\n${refus.map((r) => `  ${r}`).join('\n')}\n`)
    process.exit(1)
  }
}
