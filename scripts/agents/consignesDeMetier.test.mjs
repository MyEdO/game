// node --test scripts/agents/consignesDeMetier.test.mjs
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { CONSIGNES_PAR_METIER, consignesDeMetier, entreesDeListe } from './consignesDeMetier.mjs'
import { fichesDAgent } from '../guards/lib/typesDAgent.mjs'
import { sortieSousAgent } from '../hooks/contexte-sous-agent.mjs'

const RACINE = fileURLToPath(new URL('../../', import.meta.url))

test('entreesDeListe : puces, numéros et puces citées, suites repliées, prose et tableaux hors des entrées', () => {
  const texte = ['# Titre', 'prose', '- une', '  suite', '1. **deux**', '   suite', '', '> cité :', '> - trois', '>   suite', '| a | b |', '  retrait orphelin'].join('\n')
  assert.deepEqual(entreesDeListe(texte), ['une suite', '**deux** suite', 'trois suite'])
})

test('chaque métier a son agent, chaque métier déclaré existe, et ses consignes entrent à son lancement', () => {
  const fiches = [...fichesDAgent(RACINE).values()].filter((f) => f.metier)
  assert.deepEqual([...new Set(fiches.map((f) => f.metier))].sort(), Object.keys(CONSIGNES_PAR_METIER).sort())
  for (const { name, metier } of fiches) {
    const contexte = sortieSousAgent({ agent_type: name }, { env: {} }).hookSpecificOutput.additionalContext
    assert.ok(contexte.startsWith(consignesDeMetier(metier, RACINE)), name)
  }
})

test('une tête absente ou double lève, un métier inconnu aussi', () => {
  const racine = mkdtempSync(join(tmpdir(), 'consignes-de-metier-'))
  try {
    mkdirSync(join(racine, '.claude', 'rules'), { recursive: true })
    const [[outils, tetes]] = Object.entries(CONSIGNES_PAR_METIER.lecture)
    const lignes = tetes.map((t) => `- ${t} et sa suite`)
    writeFileSync(join(racine, outils), lignes.join('\n'))
    assert.match(consignesDeMetier('lecture', racine), /et sa suite$/)
    writeFileSync(join(racine, outils), lignes.slice(1).join('\n'))
    assert.throws(() => consignesDeMetier('lecture', racine), /0 entrée/)
    writeFileSync(join(racine, outils), [...lignes, lignes[0]].join('\n'))
    assert.throws(() => consignesDeMetier('lecture', racine), /2 entrée/)
    assert.throws(() => consignesDeMetier('inconnu', racine), /métier inconnu/)
  } finally {
    rmSync(racine, { recursive: true, force: true })
  }
})
