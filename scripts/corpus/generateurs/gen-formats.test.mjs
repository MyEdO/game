// `gen-formats.mjs` (#2404) : le format d'une donnée persistée est STABLE (entre processus, entre ordres
// de chargement, indépendant des ids internes), SENSIBLE (un champ optionnel ajouté, un type de champ
// changé le changent) et TOTAL (any/unknown et drapeau non traité échouent, chemin nommé).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { RACINES, aIdsOuverts, calculerFormats, defsDeSequence, formesPartagees } from '../../gen-formats.mjs'
import { entreeDe, readCorpus } from '../../guards/lib/sourceCorpus.mjs'
import { parConstante } from '../../test/lib/bancFormats.mjs'

const RACINE = fileURLToPath(new URL('../../..', import.meta.url))

const BASE = parConstante(calculerFormats())

test('stable entre deux processus', () => {
  const r = spawnSync(process.execPath, ['--input-type=module', '-e',
    "import { calculerFormats } from './scripts/gen-formats.mjs'; process.stdout.write(JSON.stringify(calculerFormats().map(({ constante, format }) => ({ constante, format }))))"], { cwd: RACINE, encoding: 'utf8' })
  assert.equal(r.status, 0, r.stderr)
  assert.deepEqual(parConstante(JSON.parse(r.stdout)), BASE)
})

test('stable entre deux racines de programme qui chargent les fichiers dans des ordres différents', () => {
  const autreOrdre = calculerFormats({
    racines: [...RACINES].reverse(),
    avant: ['src/noyau/edition/calque.ts', 'src/noyau/creation/brouillon.ts', 'src/engine/types.ts', 'src/noyau/persistance/save.ts'],
  })
  assert.deepEqual(parConstante(autreOrdre), BASE)
})

test('sensible : un champ optionnel ajouté, un type de champ changé', () => {
  const types = entreeDe(resolve(RACINE, 'src/engine/types.ts')).text
  assert.ok(types.includes('export interface Combatant {'))
  const avecChamp = parConstante(calculerFormats({
    recouvrement: { 'src/engine/types.ts': types.replace('export interface Combatant {', 'export interface Combatant {\n  zzNouveau?: number;') },
  }))
  for (const c of ['FORMAT_SAVE', 'FORMAT_ROSTER', 'FORMAT_EXPORT_HEROS']) assert.notEqual(avecChamp[c], BASE[c], c)
  assert.equal(avecChamp.FORMAT_CALQUES, BASE.FORMAT_CALQUES)

  const calque = entreeDe(resolve(RACINE, 'src/noyau/edition/calque.ts')).text
  assert.ok(calque.includes('  opacite: z.number().min(0).max(1),'))
  const autreType = parConstante(calculerFormats({ recouvrement: { 'src/noyau/edition/calque.ts': calque.replace('  opacite: z.number().min(0).max(1),', '  opacite: z.string(),') } }))
  assert.notEqual(autreType.FORMAT_CALQUES, BASE.FORMAT_CALQUES)
  assert.equal(autreType.FORMAT_SAVE, BASE.FORMAT_SAVE)
})

test('FORMAT_SAVE couvre CHAQUE famille de séquence de production : les `def` vus par le générateur sont les clés des tables `sequences` de src hors tests', () => {
  const corpus = readCorpus(['src'])
  const constantes = new Map(corpus.flatMap((f) => [...f.text.matchAll(/export const (\w+) = '([^']+)'/g)].map((m) => [m[1], m[2]])))
  const tables = corpus.flatMap((f) => [...f.text.matchAll(/^ {2}sequences: \{\n([\s\S]*?)^ {2}\},?$/gm)].map((m) => ({ f, corps: m[1] })))
  const ids = tables.flatMap(({ f, corps }) => [...corps.matchAll(/^ {4}(?:\[(\w+)\]|'([^']+)'): \{/gm)]
    .map((m) => m[2] ?? constantes.get(m[1]) ?? `${f.rel} : ${m[1]} non résolu`))
  assert.ok(ids.length > 0, 'aucune clé de table `sequences` lue : la garde ne mesurerait rien')
  assert.deepEqual(defsDeSequence(), [...new Set(ids)].sort())
})

test('formes partagées : un graphe commun à deux racines ne s’écrit qu’une fois, chaque racine gardant son rang', () => {
  const n = (etiquette, ...enfants) => ({ etiquette, enfants, libres: etiquette === 'U' })
  const a = [n('O{x}', 1), n('U', 2, 3), n('lit:"a"'), n('prim:number')]
  const b = [n('O{y}', 1), n('U', 3, 2), n('lit:"a"'), n('prim:number')]
  assert.deepEqual(formesPartagees({ A: a, B: b }), { racines: { A: 0, B: 1 }, noeuds: [['O{x}', 2], ['O{y}', 2], ['U', 3, 4], ['lit:"a"'], ['prim:number']] })
})

test('ids ouverts : le type qui tient tous les ids d’un espace tient toute chaîne, une énumération reste fermée', () => {
  const graphe = [
    { etiquette: 'U', enfants: [1, 2, 3], libres: true }, { etiquette: 'lit:"orc"', enfants: [], libres: false }, { etiquette: 'lit:"elfe"', enfants: [], libres: false },
    { etiquette: 'prim:undefined', enfants: [], libres: false }, { etiquette: 'U', enfants: [1, 3], libres: true }, { etiquette: 'lit:"seul"', enfants: [], libres: false },
  ]
  const ouvert = aIdsOuverts(graphe, [['orc', 'elfe'], ['seul']])
  assert.equal(ouvert[6].etiquette, 'prim:string')
  assert.deepEqual([ouvert[0].enfants, ouvert[4].enfants, ouvert[5].etiquette], [[3, 6], [1, 3], 'prim:string'])
})

test('un élément de tuple devenu facultatif change le format', () => {
  const avec = (tuple) => calculerFormats({ racines: [{ constante: 'T', module: 'src/__tuple.ts', type: 'T' }], recouvrement: { 'src/__tuple.ts': `export type T = ${tuple};\n` } })[0]
  assert.deepEqual([avec('[string, number]'), avec('[string, number?]'), avec('[string, ...number[]]')].map((f) => f.noeuds[0].etiquette), ['T..', 'T.?', 'T.*'])
  assert.notEqual(avec('[string, number]').format, avec('[string, number?]').format)
})
