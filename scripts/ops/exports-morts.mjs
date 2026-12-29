#!/usr/bin/env node
// Exports sans importeur (knip, mode exports/types) : un seul échoue, nommé avec son fichier.
import { realpathSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { dirname, extname, join, relative } from 'node:path'
import { correspondGlob } from '../guards/lib/lister.mjs'

const SCRIPT = fileURLToPath(import.meta.url)
export const REPO = join(dirname(SCRIPT), '..', '..')

const MESURER = '--mesurer'
const TYPES_D_EXPORT = ['exports', 'types', 'nsExports', 'nsTypes']
const MODULES_TYPESCRIPT = new Set(['.ts', '.tsx', '.mts', '.cts'])

/** Aplatit les types d'alerte export de Knip par fichier relatif. */
function flatten(issues, racine) {
  const parFichier = {}
  for (const type of TYPES_D_EXPORT) {
    for (const issuesDuFichier of Object.values(issues[type])) {
      for (const { filePath, symbol } of Object.values(issuesDuFichier)) {
        const fichier = cheminRelatif(racine, filePath)
        const noms = parFichier[fichier] ??= []
        noms.push(symbol)
      }
    }
  }
  for (const noms of Object.values(parFichier)) noms.sort()
  return parFichier
}

const cheminRelatif = (racine, fichier) => relative(racine, fichier).replaceAll('\\', '/')
const retenu = (fichier, motifs) =>
  motifs.some(m => !m.startsWith('!') && correspondGlob(fichier, m)) &&
  !motifs.some(m => m.startsWith('!') && correspondGlob(fichier, m.slice(1)))

/** Une seule analyse pour le rapport d'exports et ses modules TypeScript promus par une arête d'entrée. */
export function mesurerExports(racine = REPO) {
  const { error, status, signal, stdout, stderr } = spawnSync(process.execPath, [SCRIPT, MESURER], {
    cwd: racine, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024,
  })
  if (error) throw error
  if (status !== 0) throw new Error(`Knip : ${stderr.trim() || signal || status}`)
  return JSON.parse(stdout.trimEnd().split('\n').at(-1))
}

async function lireGrapheKnip() {
  const { createOptions } = await import('knip/session')
  // La façade knip/session ne livre ni les arêtes d'entrée ni leur ensemble résolu.
  const { run } = await import(new URL('./run.js', import.meta.resolve('knip')).href)
  const options = await createOptions({
    cwd: realpathSync(process.cwd()),
    includedIssueTypes: TYPES_D_EXPORT,
    isSession: true,
    isShowProgress: false,
  })
  const { results, session } = await run(options)
  if (results.hasConfigLoadErrors) throw new Error('Knip : chargement de configuration en échec')
  const { entry = [], project = [] } = options.parsedConfig
  const entrees = session.getEntryPaths()
  const aretes = []
  for (const [fichier, { imports }] of session.getGraph()) {
    for (const cible of imports.entryFiles) {
      if (!entrees.has(cible) || !MODULES_TYPESCRIPT.has(extname(cible))) continue
      const rel = cheminRelatif(options.cwd, cible)
      if (retenu(rel, project) && !retenu(rel, entry)) aretes.push(`${cheminRelatif(options.cwd, fichier)} → ${rel}`)
    }
  }
  return { counts: flatten(results.issues, options.cwd), entreesImplicites: aretes.sort() }
}

function main() {
  const { counts, entreesImplicites } = mesurerExports()
  if (entreesImplicites.length) {
    console.error('MODULES TYPESCRIPT SOUSTRAITS À LA MESURE DES EXPORTS :\n  ' + entreesImplicites.join('\n  '))
    process.exit(1)
  }
  const morts = Object.entries(counts).flatMap(([fichier, noms]) => noms.map((nom) => `${fichier} : ${nom}`))
  if (morts.length) {
    console.error(`EXPORT(S) MORT(S) — supprimer l’export, ou le consommer :\n  ${morts.join('\n  ')}`)
    process.exit(1)
  }
  console.log('exports morts : aucun')
}

if (import.meta.main) {
  if (process.argv[2] === MESURER) {
    process.env.JITI_FS_CACHE = 'false'
    console.log(JSON.stringify(await lireGrapheKnip()))
  } else main()
}
