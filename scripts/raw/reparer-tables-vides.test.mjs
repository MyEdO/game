import { test } from 'node:test'
import assert from 'node:assert/strict'
import { reparer } from './reparer-tables-vides.mjs'

const ANCRE = '<span id="page-4-0" data-folio="3"></span>'
const doc = (...lignes) => lignes.join('\n')

test('la colonne vide jusque dans son en-tête part, séparateur compris ; celle dont l’en-tête est plein reste', () => {
  const r = reparer(doc('Avant', '| Arme |  | Enc | Notes |', '|---|---|---|---|', '| Épée |  | 1 |  |', '| Dague |  | 0 |  |', '', 'Après'))
  assert.equal(r.texte, doc('Avant', '| Arme | Enc | Notes |', '|---|---|---|', '| Épée | 1 |  |', '| Dague | 0 |  |', '', 'Après'))
  assert.deepEqual([r.colonnes, r.rangees], [1, 0])
})

test('une seule cellule pleine garde sa colonne et sa rangée', () => {
  const texte = doc('| Arme |  |', '|---|---|', '| Épée |  |', '|  | 1 |')
  assert.equal(reparer(texte).texte, texte)
})

test('l’ancre d’une rangée vide passe à la rangée suivante, ou sous la table si la rangée la ferme', () => {
  assert.equal(reparer(doc('| A | B |', '|---|---|', `${ANCRE}|  |  |`, '| 1 | 2 |')).texte, doc('| A | B |', '|---|---|', `${ANCRE}| 1 | 2 |`))
  assert.equal(reparer(doc('| A | B |', '|---|---|', '| 1 | 2 |', `${ANCRE}|  |  |`, 'Suite')).texte, doc('| A | B |', '|---|---|', '| 1 | 2 |', ANCRE, 'Suite'))
})

test('la barre échappée reste dans sa cellule ; la table toute vide et la prose sont rendues telles quelles', () => {
  assert.equal(reparer(doc('| a \\| b |  |', '|---|---|', '| c |  |')).texte, doc('| a \\| b |', '|---|', '| c |'))
  const intouche = doc('|  |  |', '|---|---|', '', '| une barre isolée', '', 'prose', '')
  assert.equal(reparer(intouche).texte, intouche)
})

test('rejoué, il ne change rien', () => {
  const une = reparer(doc('| Arme |  |', '|---|---|', '|  |  |', '| Épée |  |')).texte
  assert.equal(reparer(une).texte, une)
})
