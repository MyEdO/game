#!/usr/bin/env node
// Exports sans importeur (knip, mode exports/types) : un seul échoue, nommé avec son fichier. En production, un export ou un
// fichier que seuls des essais lisent est mort lui aussi, sauf `@internal` (la prise d'un essai) ou une lecture d'un script
// par `export { … } from '/…'`.
import { readFileSync, realpathSync } from 'node:fs'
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
/** `fichier` est-il pris par ces motifs de `knip.json`, hors du mode production, à qui sont ses exclusions en `!` final. */
export function retenu(fichier, motifs) {
  const globs = motifs.filter((m) => !/^!.*!$/.test(m)).map((m) => m.replace(/!$/, ''))
  return globs.some((m) => !m.startsWith('!') && correspondGlob(fichier, m)) &&
    !globs.some((m) => m.startsWith('!') && correspondGlob(fichier, m.slice(1)))
}

/** Une seule analyse pour le rapport d'exports et ses modules TypeScript promus par une arête d'entrée. */
export function mesurerExports(racine = REPO) {
  const { error, status, signal, stdout, stderr } = spawnSync(process.execPath, [SCRIPT, MESURER], {
    cwd: racine, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024,
  })
  if (error) throw error
  if (status !== 0) throw new Error(`Knip : ${stderr.trim() || signal || status}`)
  return JSON.parse(stdout.trimEnd().split('\n').at(-1))
}

/** Les exports que l'atelier d'un script reprend par leur adresse (`export { a, b } from '/src/x.ts'`), en `fichier : nom`. */
function reprisParAdresse(graphe) {
  const repris = new Set()
  for (const [fichier] of graphe) {
    if (!/\.m[jt]s$/.test(fichier)) continue
    for (const [, noms, cible] of readFileSync(fichier, 'utf8').matchAll(/export \{([^}]*)\} from '\/([^']+)'/g)) {
      for (const nom of noms.split(',')) repris.add(`${cible} : ${nom.trim().split(' as ')[0]}`)
    }
  }
  return repris
}

export const CONTRATS_DE_DERIVATION = [{ fonction: reprisParAdresse, lectures: 'corpus' }]

/** Le passage de Knip sur la racine courante, `isProduction` sans les essais ni ce qu'eux seuls lisent. */
async function passerKnip(isProduction) {
  const { createOptions } = await import('knip/session')
  // La façade knip/session ne livre ni les arêtes d'entrée ni leur ensemble résolu.
  const { run } = await import(new URL('./run.js', import.meta.resolve('knip')).href)
  const options = await createOptions({
    cwd: realpathSync(process.cwd()),
    includedIssueTypes: isProduction ? [...TYPES_D_EXPORT, 'files'] : TYPES_D_EXPORT,
    isProduction,
    isSession: true,
    isShowProgress: false,
  })
  const { results, session } = await run(options)
  if (results.hasConfigLoadErrors) throw new Error('Knip : chargement de configuration en échec')
  return { options, results, session }
}

/** Ce que la production n'atteint pas : ses exports sans lecteur hors des essais et des adresses, et ses fichiers. */
async function lireLaProduction() {
  const { options, results, session } = await passerKnip(true)
  const repris = reprisParAdresse(session.getGraph())
  const lusParLesSeulsEssais = Object.entries(flatten(results.issues, options.cwd))
    .map(([fichier, noms]) => [fichier, noms.filter((nom) => !repris.has(`${fichier} : ${nom}`))])
    .filter(([, noms]) => noms.length > 0)
  const fichiers = Object.values(results.issues.files).flatMap((parFichier) => Object.values(parFichier))
    .map(({ filePath }) => cheminRelatif(options.cwd, filePath)).sort()
  return { lusParLesSeulsEssais: Object.fromEntries(lusParLesSeulsEssais), fichiersDEssais: fichiers }
}

async function lireGrapheKnip() {
  const { options, results, session } = await passerKnip(false)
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
  return { counts: flatten(results.issues, options.cwd), entreesImplicites: aretes.sort(), ...await lireLaProduction() }
}

function main() {
  const { counts, entreesImplicites, lusParLesSeulsEssais, fichiersDEssais } = mesurerExports()
  if (entreesImplicites.length) {
    console.error('MODULES TYPESCRIPT SOUSTRAITS À LA MESURE DES EXPORTS :\n  ' + entreesImplicites.join('\n  '))
    process.exit(1)
  }
  const enLignes = (parFichier) => Object.entries(parFichier).flatMap(([fichier, noms]) => noms.map((nom) => `${fichier} : ${nom}`))
  const morts = enLignes(counts)
  if (morts.length) console.error(`EXPORT(S) MORT(S) — supprimer l’export, ou le consommer :\n  ${morts.join('\n  ')}`)
  const dEssais = [...fichiersDEssais, ...enLignes(lusParLesSeulsEssais)]
  if (dEssais.length) {
    console.error('CODE QUE SEULS DES ESSAIS LISENT — le brancher, le supprimer, le passer dans un `.testkit.ts`, ou, prise d’un essai '
      + `sur un module qui la garde privée, le marquer \`@internal\` :\n  ${dEssais.join('\n  ')}`)
  }
  if (morts.length || dEssais.length) process.exit(1)
  console.log('exports morts : aucun')
}

if (import.meta.main) {
  if (process.argv[2] === MESURER) {
    process.env.JITI_FS_CACHE = 'false'
    console.log(JSON.stringify(await lireGrapheKnip()))
  } else main()
}
