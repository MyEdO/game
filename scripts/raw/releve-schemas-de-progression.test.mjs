// RELEVÉ des marqueurs du schéma de progression (#5362) : `releve-schemas-de-progression.py` joué sur
// LDB pages PDF 48-55 (l'exemple du folio 46, la prose du folio 47, l'Agitateur du folio 53).
// Le PDF n'est pas suivi : sans lui (CI), le test se saute en le disant.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { pdfDe } from './_lib.mjs'

const SCRIPT = fileURLToPath(new URL('./releve-schemas-de-progression.py', import.meta.url))
const PYTHON = process.platform === 'win32' ? 'python' : 'python3'

const pdfAbsent = () => {
  try {
    return pdfDe('livre-de-base') ? null : 'livre-de-base sans PDF déclaré'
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
        { page: 55, folio: 53, texte: 'Pamphlétaire – Bronze 1', niveau: 1 },
        { page: 55, folio: 53, texte: 'Agitateur – Bronze 2', niveau: 2 },
        { page: 55, folio: 53, texte: 'Fauteur de Troubles – Bronze 3', niveau: 3 },
        { page: 55, folio: 53, texte: 'Démagogue – Bronze 5', niveau: 4 },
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
