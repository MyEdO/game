/** Le dépôt forgé des bancs du périmètre. */
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { gitDe } from './gitDeBanc.mjs'
import { envDeDepotForge } from '../guards/lib/depotGabarit.mjs'
import { perimetreDuDepot } from './perimetre.mjs'
import DureesVitest from './dureesVitest.mjs'

// #2586
export function bancDeCloture(t, fichier, familles) {
  const racine = mkdtempSync(join(tmpdir(), 'perimetre-cloture-'))
  t.after(() => rmSync(racine, { recursive: true, force: true }))
  const lancements = familles.map((famille, i) => ({
    famille, sortie: famille ? join(racine, i + '.json') : null,
    args: famille ? [fichier] : ['scripts/docs/build-all.mjs', '--check'],
  }))
  const journal = [], ecritures = [], spawns = []
  let retenues = 0
  const options = {
    lancements, racine, cache: racine, node: [fichier], env: {}, mesures: {
      lire: () => ({}), ecrire: (...args) => { ecritures.push(args) },
    }, workers: { node: 1, vitest: 1 }, code: 0,
    journal: (texte) => { journal.push(texte) }, retenir: () => { retenues++ },
  }
  const rapport = JSON.stringify({ workers: 1, durees: { [join(racine, fichier)]: 42 }, echecs: [] })
  const lancer = (resultat) => async () => {
    const charge = lancements[spawns.length]
    spawns.push(charge.famille)
    if (charge.sortie) writeFileSync(charge.sortie, rapport)
    return resultat
  }
  return { options, journal, ecritures, spawns, rapport, lancer, retenues: () => retenues }
}

const TEMOIN = { 'scripts/temoin.test.mjs': "import './seul.mjs'\n", 'scripts/seul.mjs': 'export const seul = 1\n' }

/** Un dépôt jetable : `base` commité, puis `apres` (texte, `null` = supprimé, `{ de }` = renommé) commité
 *  si `commiter`, laissé dans l'arbre de travail sinon. */
export function forger(t, base, apres, { commiter = true } = {}) {
  const racine = mkdtempSync(join(tmpdir(), 'perimetre-'))
  t.after(() => rmSync(racine, { recursive: true, force: true }))
  const git = gitDe(racine)
  git('init', '-q', '-b', 'main')
  git('config', 'user.email', 'perimetre@example.test')
  git('config', 'user.name', 'Perimetre fixture')
  const ecrire = (rel, texte) => {
    mkdirSync(dirname(join(racine, rel)), { recursive: true })
    writeFileSync(join(racine, rel), texte)
  }
  for (const [rel, texte] of Object.entries({ ...TEMOIN, ...base })) ecrire(rel, texte)
  git('add', '-A')
  git('commit', '-q', '-m', 'base')
  for (const [rel, texte] of Object.entries(apres)) {
    if (texte === null) git('rm', '-q', '--', rel)
    else if (typeof texte === 'object') {
      mkdirSync(dirname(join(racine, rel)), { recursive: true })
      git('mv', '--', texte.de, rel)
    } else ecrire(rel, texte)
  }
  if (commiter) {
    git('add', '-A')
    git('commit', '-q', '-m', 'apres')
  }
  return racine
}

export const deriver = (racine, bornes = { base: 'HEAD~1', tete: 'HEAD' }) =>
  perimetreDuDepot(racine, bornes, { dossierDesMemos: join(racine, '.git', 'perimetre'), env: envDeDepotForge() })

export const lienDe = (perimetre, test) => {
  const lien = perimetre.retenus.get(test)
  assert.ok(lien, `${test} non retenu ; retenus : ${[...perimetre.retenus.keys()].join(', ')}`)
  assert.equal(perimetre.retenus.has('scripts/temoin.test.mjs'), false, 'le témoin sans lien est retenu')
  return lien
}

/** Un module Vitest de durée `ms` (`TestModule.diagnostic()`), sans test au bord de son délai, pour `DureesVitest`. */
export const moduleVitest = (moduleId, ms, etat = 'passed') => ({ moduleId, state: () => etat, children: { allTests: () => [] }, diagnostic: () => ({ environmentSetupDuration: 0, prepareDuration: 0, collectDuration: 0, setupDuration: 0, duration: ms }) })

/** Le reporter Vitest réel d'un lancement sous `maxWorkers` résolus : il écrit le rapport `sortie` des modules `modules`. */
export const lancerVitest = (sortie, modules, maxWorkers = 2) => {
  const reporter = new DureesVitest()
  reporter.onInit({ config: { outputFile: { durees: sortie }, maxWorkers } })
  reporter.onTestRunEnd(modules)
}
