// LES GATES SAUTÉES D'UN PUSH (#4903 L4) — le step du prologue qui suit `npm ci` (`COMMANDE_SAUTEES`,
// `ACTION_PROLOGUE`). Il lit `ECRIT_LU` (scripts/gates/ecrit-lu.mjs), dont la fermeture d'imports atteint des paquets :
// d'où sa place après l'installation, et hors du classement (`classerPush.mjs`), qui la précède. Il écrit
// `sautees= <nom> <nom> … ` : chaque step qui saute avec une gate teste `conditionDeSaut` ; un diff illisible ne
// saute rien. Sur un commit de file dont l'arbre est celui de la tête de la PR, les gates que cette tête a jouées y sont
// aussi (`arbreDeLaTete`, `gatesDeLaTete`, #5041). Il écrit aussi `zone=<projet>` (`zoneDuPush`, #5037 L2), vide hors d'un diff d'un seul projet, et
// `ecartes=<essai> …` (`essaisEcartes`, #5041), les essais longs que la suite ne joue pas. Le diff
// est celui du dépôt du `cwd` ; les gates, celles du `ci.yml` de ce dépôt-ci.
import { env, exit, stderr, stdout } from 'node:process'
import { fileURLToPath } from 'node:url'
import { GitIndisponible, refusDeGit } from '../guards/lib/git/verdict.mjs'
import { arbreDeLaTete, classerPush, gatesDeLaTete, gatesSautees, zoneDuPush } from './classerPush.mjs'
import { gatesDeCi } from './gatesDeCi.mjs'
import { ECRIT_LU } from './ecrit-lu.mjs'
import { essaisEcartes } from '../test/essaisEcartes.mjs'

try {
  const cwd = fileURLToPath(new URL('../../', import.meta.url))
  const push = { base: env.BASE, sha: env.SHA || 'HEAD' }
  const { fichiers, mods } = classerPush(push)
  const memeArbre = arbreDeLaTete(push)
  const sautees = [...new Set([...gatesSautees(fichiers, { gates: gatesDeCi({ cwd }), ecritLu: ECRIT_LU, mods }), ...(memeArbre ? gatesDeLaTete({ cwd }) : [])])]
  const zone = zoneDuPush(fichiers, { ecritLu: ECRIT_LU, mods }) ?? ''
  const ecartes = essaisEcartes(fichiers)
  stdout.write(`sautees= ${sautees.join(' ')} \nzone=${zone}\necartes=${ecartes.join(' ')}\n`)
  stderr.write(`[sauteesDuPush] fichiers=${fichiers.length} zone=${zone || '(aucune)'} arbre de la tête=${memeArbre} essais écartés=${ecartes.length} sautées=${sautees.length}${sautees.map((n) => `\n  - ${n}`).join('')}\n`)
} catch (erreur) {
  stderr.write(`[sauteesDuPush] erreur git non prévue : ${erreur instanceof GitIndisponible ? refusDeGit(erreur) : erreur.message}\n`)
  exit(1)
}
