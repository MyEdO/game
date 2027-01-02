/** Le dépôt des bancs du rejeu des gates. */
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { instanceDeDepot } from '../guards/lib/depotGabarit.mjs'
import { COEURS_SUITE_EN_LANES } from './toutes.mjs'
import { gitDe } from '../test/gitDeBanc.mjs'

/**
 * Dépôt jetable : un `ci.yml` de gates FACTICES réparties en jobs (`job` de chaque gate, `a` par
 * défaut ; un job = une lane, `lanesDeCi`), un `package.json` qui les porte, un commit.
 * `principal` y est joué pour de vrai — c'est la seule façon de mesurer la politique d'arrêt et le
 * résumé sans payer les vraies gates.
 */
export function depotDeGates(gatesFactices) {
  // Le gabarit est VIDE (donc partagé par tous les cas : les gates factices diffèrent à chaque
  // appel) ; les fichiers du cas entrent dans le MÊME et unique commit `jetable`.
  const { racine } = instanceDeDepot({ commit: false })
  const git = gitDe(racine)
  mkdirSync(join(racine, '.github', 'workflows'), { recursive: true })
  const jobs = Map.groupBy(gatesFactices, (g) => g.job ?? 'a')
  writeFileSync(
    join(racine, '.github', 'workflows', 'ci.yml'),
    [
      'name: CI',
      'jobs:',
      ...[...jobs].flatMap(([job, gates]) => [`  ${job}:`, '    steps:', ...gates.map((g) => `      - run: npm run ${g.nom}`)]),
      '',
    ].join('\n'),
  )
  // Le lanceur écrit ses sorties et ses durées sous `node_modules/.cache/gates/` (`dossierSorties` de toutes.mjs) :
  // sans cet ignore, tout run réel finirait sur « l'arbre a CHANGÉ », et le code du lanceur ne
  // discriminerait plus rien.
  writeFileSync(join(racine, '.gitignore'), 'node_modules/\n')
  const scripts = { gen: 'node gen.mjs' }
  writeFileSync(join(racine, 'gen.mjs'), '\n')
  for (const g of gatesFactices) {
    // `:` sépare un flux de données alternatif sous NTFS : un nom de fichier qui le porte y est illégal.
    const fichier = g.fichier ?? `${g.nom.replace(/:/g, '-')}.mjs`
    scripts[g.nom] = `node ${fichier}`
    mkdirSync(dirname(join(racine, fichier)), { recursive: true })
    writeFileSync(join(racine, fichier), g.corps)
  }
  writeFileSync(join(racine, 'package.json'), `${JSON.stringify({ name: 'jetable', version: '0.0.0', scripts }, null, 2)}\n`)
  git('add', '-A')
  git('commit', '-qm', 'jetable')
  return { racine, git }
}

/** Machine qui porte les lanes : les cas ci-dessous décrivent les LANES, quel que soit l'hôte du test. */
export const MACHINE_A_LANES = COEURS_SUITE_EN_LANES + 1

export const LENTE = "setTimeout(() => { console.log('fini'); process.exit(0) }, 2500)\n"

export const ROUGE = (mot, code) => `console.error(${JSON.stringify(mot)})\nprocess.exit(${code})\n`
