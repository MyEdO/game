// RELEVÉ des marqueurs du schéma de progression (#5362) : `releve-schemas-de-progression.py` joué sur
// LDB pages PDF 48-55 (l'exemple du folio 46, la prose du folio 47, l'Agitateur du folio 53), Lustria
// folio 198 (aplat repeint, folio en CaslonAntique) et ADE III folios 14 et 46 (fonds de rangée teints
// comme l'argent, en-tête `Agi`). Le PDF n'est pas suivi : sans lui (CI), le test se saute en le disant.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { pdfDe } from './_lib.mjs'

const SCRIPT = fileURLToPath(new URL('./releve-schemas-de-progression.py', import.meta.url))
const PYTHON = process.platform === 'win32' ? 'python' : 'python3'

const pdfAbsent = (id = 'livre-de-base') => {
  try {
    return pdfDe(id) ? null : `${id} sans PDF déclaré`
  } catch (e) {
    return e.message
  }
}

const vide = { CC: null, CT: null, F: null, E: null, I: null, Ag: null, Dex: null, Int: null, FM: null, Soc: null }

test('LDB pages PDF 48-55 : bandes, titres de niveau et prose, sans échec', (t) => {
  const absent = pdfAbsent()
  if (absent) {
    t.skip(`PDF absent : ${absent}`)
    return
  }
  const r = spawnSync(PYTHON, ['-B', SCRIPT, 'livre-de-base', '--pages', '48-55'], { encoding: 'utf8', timeout: 120000 })
  assert.equal(r.status, 0, r.stderr)
  assert.deepEqual(JSON.parse(r.stdout), [
    {
      livre: 'livre-de-base',
      bandes: [
        { page: 48, folio: 46, titre: 'CARRIÈRES', colonnes: { ...vide, E: 'h', I: 3, Dex: 'h', Int: 'h', FM: 4, Soc: 2 } },
        { page: 55, folio: 53, titre: 'AGITATEUR', colonnes: { ...vide, CC: 3, CT: 'h', I: 4, Ag: 2, Int: 'h', Soc: 'h' } },
      ],
      titresDeNiveau: [
        { page: 55, folio: 53, texte: 'Pamphlétaire – Bronze 1', niveau: 1, glyphe: 'h' },
        { page: 55, folio: 53, texte: 'Agitateur – Bronze 2', niveau: 2, glyphe: null },
        { page: 55, folio: 53, texte: 'Fauteur de Troubles – Bronze 3', niveau: 3, glyphe: null },
        { page: 55, folio: 53, texte: 'Démagogue – Bronze 5', niveau: 4, glyphe: null },
      ],
      prose: [
        { page: 49, folio: 47, niveau: 2, avant: 'de', apres: 'sur' },
        { page: 49, folio: 47, niveau: 3, avant: 'un', apres: 'sur' },
        { page: 49, folio: 47, niveau: 4, avant: 'd’un', apres: 'sur' },
        { page: 49, folio: 47, niveau: 2, avant: 'de', apres: '.' },
        { page: 49, folio: 47, niveau: 3, avant: 'd’un', apres: 'devient' },
        { page: 49, folio: 47, niveau: 4, avant: 'd’un', apres: 'peut' },
      ],
      echecs: [],
    },
  ])
})

const releve = (t, id, pages) => {
  const absent = pdfAbsent(id)
  if (absent) {
    t.skip(`PDF absent : ${absent}`)
    return null
  }
  const r = spawnSync(PYTHON, ['-B', SCRIPT, id, '--pages', pages], { encoding: 'utf8', timeout: 120000 })
  assert.equal(r.status, 0, r.stderr)
  return JSON.parse(r.stdout)[0]
}

test('Lustria folio 198 : l’aplat d’argent repeint par le cuivre est caché, le folio se lit en CaslonAntique', (t) => {
  const r = releve(t, 'lustria', '198-198')
  if (!r) return
  assert.deepEqual(r.bandes, [{ page: 198, folio: 198, titre: 'SURVIVALIST', colonnes: { ...vide, F: 3, E: 'h', I: 2, Ag: 4, Int: 'h', FM: 'h' } }])
  assert.deepEqual(r.titresDeNiveau.map((x) => [x.texte, x.niveau, x.glyphe]), [
    ['Subsister — Brass 1', 1, 'h'], ['Survivalist — Brass 4', 2, null], ['Wild Whisperer — Brass 5', 3, null], ['Wilderness Instructor — Silver 3', 4, null],
  ])
  assert.deepEqual(r.echecs, [])
})

test('ADE III : les fonds de rangée du folio 14 ne sont pas une bande ; l’en-tête `Agi` du folio 46 se calibre', (t) => {
  const r14 = releve(t, 'archives-de-l-empire-3', '14-14')
  if (!r14) return
  assert.deepEqual([r14.bandes, r14.echecs], [[], []])
  const r46 = releve(t, 'archives-de-l-empire-3', '46-46')
  assert.deepEqual(r46.bandes, [{ page: 46, folio: 46, titre: 'PRIEST OF HANDRICH', colonnes: { ...vide, E: 'h', I: 3, Ag: 2, Int: 'h', FM: 4, Soc: 'h' } }])
  assert.deepEqual(r46.echecs, [])
})
