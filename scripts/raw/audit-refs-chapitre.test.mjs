// Banc de `triageDuChapitre` (`audit-refs-chapitre.mjs`, #5573) : le chapitre se lit au lecteur reçu, sur un livre
// FORGÉ sous le dossier que le registre déclare pour LDB (`avecLivresForges`), à un numéro qu'aucun chapitre réel ne
// porte ; les réfs triées sont données au banc, sans balayage du dépôt.
import test from 'node:test'
import assert from 'node:assert/strict'
import { join } from 'node:path'
import { livreDuSigle } from './_lib.mjs'
import { avecLivresForges } from './lib/livreForge.testkit.mjs'
import { triageDuChapitre } from './audit-refs-chapitre.mjs'

const DIR_LDB = livreDuSigle('LDB').dir
const site = (row) => ({ file: 'site-forge.md', row, cite: `citation ${row}` })
const REFS = new Map([
  ['LDB 901 l.9', { anchors: [[9, 9]], sites: [site(3)] }],
  ['LDB 901 l.1-2', { anchors: [[1, 2]], sites: [site(1), site(2)] }],
])

test('triageDuChapitre : chaque ancre confrontée au texte du chapitre lu au lecteur reçu — ligne pleine, VIDE!!, HORS BORNE!! ; null sans chapitre', () => {
  avecLivresForges({ [DIR_LDB]: { '901 - Chapitre forgé.md': 'Ligne forgée une\n\nLigne forgée trois' } }, (lecteur) => {
    assert.deepEqual(triageDuChapitre('LDB', '901', () => REFS, { lecteur, largeur: 12 }), [
      `# LDB 901 — ${join(DIR_LDB, '901 - Chapitre forgé.md')} (3 lignes)`,
      '# 2 réf(s) distincte(s), 3 site(s)',
      '# VIDE!! = la ligne citée ne porte RIEN · HORS BORNE!! = au-delà du chapitre',
      '# Le reste se juge À L\'ŒIL : une ligne PLEINE mais étrangère au sujet est une dérive, aucune garde ne la voit.',
      '\n=== LDB 901 l.1-2   (2 site(s))',
      '  L1: Ligne forgée',
      '  L2: VIDE!!',
      '   @ site-forge.md:1  citation 1',
      '   @ site-forge.md:2  citation 2',
      '\n=== LDB 901 l.9   (1 site(s))',
      '  L9: HORS BORNE!!',
      '   @ site-forge.md:3  citation 3',
      '\n2 ancre(s) VIDE!!/HORS BORNE!! — triage, pas un verdict.',
    ])
    assert.equal(triageDuChapitre('LDB', '85', () => REFS, { lecteur }), null, 'un chapitre absent du lecteur reçu est introuvable')
  })
})
