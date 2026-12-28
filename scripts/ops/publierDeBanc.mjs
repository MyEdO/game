// Ce que les bancs du train de publication partagent : étapes factices, journaux en mémoire et clôture d'imports de la CLI.
import assert from 'node:assert/strict'
import { copyFileSync, cpSync, mkdirSync, rmSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { clotureDImports } from '../guards/lib/importGraph.mjs'
import { envGitFeint, instanceDeDepot } from '../guards/lib/depotGabarit.mjs'
import { journalVide } from './publicationDonnee.mjs'
import { RACINE, veillerLeTrain } from './publierTrain.mjs'
import { ETAPES } from './etapesDuTrain.mjs'

export const NOMS = ETAPES.map((e) => e.nom)

/** Étape factice : `jouer` rend ce qu'on lui dit, et NOTE son passage. */
export const factice = (nom, verdict, { deja = false, joues } = {}) => ({
  nom,
  dejaFaite: () => deja,
  jouer: () => {
    joues?.push(nom)
    return typeof verdict === 'function' ? verdict() : verdict
  },
})

/** La clôture d'imports de `publier.mjs`, marchée une fois pour tous les bancs du fichier. */
let clotureDuCli

export function implantationDuCli(params) {
  const depot = instanceDeDepot(params)
  const { racine } = depot
  try {
    cpSync(join(RACINE, 'node_modules/semver'), join(racine, 'node_modules/semver'), { recursive: true })
    copyFileSync(join(RACINE, 'package.json'), join(racine, 'package.json'))
    for (const rel of (clotureDuCli ??= clotureDImports(['scripts/ops/publier.mjs'], { racine: RACINE, typesEffaces: true }))) {
      const cible = join(racine, rel)
      mkdirSync(dirname(cible), { recursive: true })
      copyFileSync(join(RACINE, rel), cible)
    }
    return depot
  } catch (e) {
    rmSync(racine, { recursive: true, force: true })
    throw e
  }
}

export const journalPush = () => ({ ...journalVide('b'), base: 'aaa', tete: 'ttttttttt', publication: { bail: 'b'.repeat(40) } })

export const REST = (plus = {}) => ({ number: 7, state: 'open', merged_at: null, merge_commit_sha: null, head: { sha: 'ttttttttt' }, mergeable_state: 'clean', ...plus })

export const LANCEMENT_DU_RUN = 1790000000000

export const RUN = `4242-${LANCEMENT_DU_RUN}`

/** La veille sur une suite de lectures (la dernière se répète), horloge, sommeil et identité (indéterminée) injectés ; l'horloge
 *  part du LANCEMENT_DU_RUN du run, sauf `depart`. Sa première ligne (#2493) est vérifiée, puis retirée. */
export function veille(lectures, { depart = LANCEMENT_DU_RUN, ...o } = {}) {
  const lignes = []
  let i = 0
  let horloge = depart
  const code = veillerLeTrain({
    run: RUN,
    fileTimeoutMin: 10,
    lire: () => lectures[Math.min(i++, lectures.length - 1)],
    ecrire: (l) => lignes.push(l),
    journal: 'j.json',
    pid: 99,
    vivant: () => true,
    identite: { lireCreation: () => null, toleranceMs: 0 },
    maintenant: () => horloge,
    dormir: (ms) => {
      horloge += ms
    },
    ...o,
  })
  assert.equal(lignes[0], `[veille] PID 99 veille le run ${RUN} (journal j.json)`)
  return { code, lignes: lignes.slice(1), lectures: i, horloge }
}

/** Le git feint d'une CLI réelle sur `racine`, à la branche `branche` : racine et branche, rien d'autre. */
export const gitDeLaCli = (racine, branche) => envGitFeint([
  { si: ['--show-toplevel'], stdout: racine, status: 0 },
  { si: ['symbolic-ref', '--quiet', '--short', 'HEAD'], stdout: branche, status: 0 },
  { si: [], status: 97, stderr: 'GARDE CLI : commande interdite' },
])
