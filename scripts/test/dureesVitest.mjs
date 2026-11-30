// Reporter Vitest des DURÉES par fichier (#2400) : environnement, préparation, collecte, setup et exécution de
// chaque module (`TestModule.diagnostic()`), et les workers SERVIS du lancement (#2497) : le `maxWorkers` résolu de
// la config (node_modules/vitest/dist/chunks/index.DpLw24bj.js:14431, lu par `resolveMaxWorkers` l.11849-11851),
// `null` sans lui, et les modules en ÉCHEC (`TestModule.state()`, index.DpLw24bj.js:19026). En JSON
// `{ workers, durees: { [chemin absolu]: ms }, echecs: [chemin absolu] }` sous `--outputFile.durees`. Lu par
// `scripts/test/perimetre.mjs`. Il imprime aussi `[bord] vitest {json}`, les tests dont la durée atteint la moitié de
// leur délai (#5416).
import { writeFileSync } from 'node:fs'
import { relative, sep } from 'node:path'

/** La durée d'un module de test : la somme des phases de son `diagnostic()`. PURE. */
export const dureeDuModule = ({ environmentSetupDuration, prepareDuration, collectDuration, setupDuration, duration }) =>
  environmentSetupDuration + prepareDuration + collectDuration + setupDuration + duration

/** Les durées `{ [chemin absolu]: ms }` des modules d'un run (`dureeDuModule`). PURE. */
export const dureesDesModules = (modules) => Object.fromEntries(modules.map((m) => [m.moduleId, dureeDuModule(m.diagnostic())]))

/** Les chemins absolus des modules d'un run à l'état `failed`. PURE. */
export const echecsDesModules = (modules) => modules.filter((m) => m.state() === 'failed').map((m) => m.moduleId)

/** Les tests d'un run dont la durée atteint la moitié de leur délai :
 *  `{ "<module relatif POSIX> > <nom complet>": [ms, délai] }`, du plus proche de son délai au plus loin. PURE. */
export function testsAuBord(modules, racine) {
  const bord = []
  for (const m of modules) {
    for (const t of m.children.allTests()) {
      const duree = t.diagnostic()?.duration, delai = t.options.timeout
      if (duree === undefined || !delai || duree * 2 < delai) continue
      bord.push([`${relative(racine, m.moduleId).split(sep).join('/')} > ${t.fullName}`, [Math.round(duree), delai]])
    }
  }
  return Object.fromEntries(bord.sort(([, [a, da]], [, [b, db]]) => b / db - a / da))
}

export default class DureesVitest {
  onInit(vitest) {
    this.sortie = vitest.config.outputFile?.durees
    this.workers = vitest.config.maxWorkers ?? null
    this.racine = vitest.config.root
  }

  onTestRunEnd(modules) {
    if (this.sortie) writeFileSync(this.sortie, JSON.stringify({ workers: this.workers, durees: dureesDesModules(modules), echecs: echecsDesModules(modules) }))
    const bord = testsAuBord(modules, this.racine)
    if (Object.keys(bord).length) process.stdout.write(`[bord] vitest ${JSON.stringify(bord)}\n`)
  }
}
