/** Le banc de la fraîcheur des docs. */
import assert from 'node:assert/strict'
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { instanceDeDepot } from '../../guards/lib/depotGabarit.mjs'
import { gitDe, lancerGit } from '../../test/gitDeBanc.mjs'
import { ciblesPures, ciblesSurDisque, estCiblePure, generateurDe, SOURCES_LUES } from '../build-all.mjs'
import { avantGenerateur, certifierGenerateur, copierDocsFrais, enregistrerPreuve, preparerPreuves } from './fraicheur-docs.mjs'

export const doc = (nom) => ['docs', `${nom}.md`].join('/')
export const code = ['src', 'banc.generated.ts'].join('/')
export const options = {
  generateurs: [
    { runner: 'node', script: 'g/a.mjs', targets: [doc('a')] },
    { runner: 'node', script: 'g/b.mjs', targets: [doc('b')] },
    { runner: 'node', script: 'g/code.mjs', targets: [code] },
  ],
  verificateurs: [],
  ciblesPures, ciblesSurDisque, estCiblePure, generateurDe, sourcesLues: SOURCES_LUES,
}
export const poser = (racine, rel, bytes) => {
  mkdirSync(path.dirname(path.join(racine, rel)), { recursive: true })
  writeFileSync(path.join(racine, rel), bytes)
}

export function certifier(racine, mesure, opts = options) {
  const preparation = preparerPreuves(racine, opts)
  const records = new Map()
  for (const g of opts.generateurs) {
    const vu = certifierGenerateur(racine, g, mesure[g.script], opts, avantGenerateur(racine, g, opts, preparation))
    assert.equal(vu.ok, true, vu.raison)
    records.set(g.script, vu.record)
  }
  enregistrerPreuve(racine, opts, preparation, records)
}

export function banc() {
  const { racine } = instanceDeDepot({ fichiers: {
    '.gitignore': 'node_modules/\n/docs/\n*.generated.ts\n.wt-banc/\n',
    'data/a/source.txt': 'a',
    'data/b/source.txt': 'b',
    'data/code/source.txt': 'code',
    'g/a.mjs': 'export const a = 1\n',
    'g/b.mjs': 'export const b = 1\n',
    'g/code.mjs': 'export const code = 1\n',
  } })
  const mesure = Object.fromEntries(options.generateurs.map((g) => {
    const nom = path.posix.basename(g.script, '.mjs')
    return [g.script, { fichiers: [g.script, `data/${nom}/source.txt`], dossiers: [`data/${nom}`], cibles: g.targets.filter((r) => r.endsWith('.md')), git: [], sondes: [], incomplet: [] }]
  }))
  poser(racine, SOURCES_LUES, JSON.stringify(mesure))
  poser(racine, doc('a'), '# A\n')
  poser(racine, doc('b'), '# B\n')
  poser(racine, code, 'export const genere = 1\n')
  certifier(racine, mesure)
  const cible = path.join(racine, '.wt-banc')
  lancerGit(['worktree', 'add', '-q', '-b', 'chantier/banc', cible, 'HEAD'], { cwd: racine })
  poser(cible, code, readFileSync(path.join(racine, code)))
  return { racine, cible, mesure, jeter: () => rmSync(racine, { recursive: true, force: true }) }
}

export const copier = (b, extra = {}) => copierDocsFrais({ principal: b.racine, cible: b.cible, ...options, ...extra })

export function engagerLaCible(b, chemin, contenu) {
  const git = gitDe(b.cible, { net: true })
  poser(b.cible, chemin, contenu)
  git('add', chemin)
  git('commit', '-q', '-m', 'variation cible')
  assert.notEqual(git('rev-parse', 'HEAD'), gitDe(b.racine, { net: true })('rev-parse', 'HEAD'))
}
