import { test } from 'node:test'
import assert from 'node:assert/strict'
import { estAtteste, reparer, sansPuce } from './reparer-puces.mjs'

const ANCRE = '<span id="page-4-0" data-folio="3"></span>'

test('item marqué : le jeton part, le marqueur, le retrait et la suite restent', () => {
  assert.equal(sansPuce('- 0 **Gras :** suite 0 PX', '0'), '- **Gras :** suite 0 PX')
  assert.equal(sansPuce('  - M Sous-item', 'M'), '  - Sous-item')
  assert.equal(sansPuce('- 0 20 points chacun', '0'), '- 20 points chacun')
  assert.equal(sansPuce('- 0 +10 par niveau', '0'), '- +10 par niveau')
  assert.equal(sansPuce('- 0 « Citation »', '0'), '- « Citation »')
})

test('item sans marqueur : `- ` se pose en tête de ligne, devant l’ancre de page', () => {
  assert.equal(sansPuce('0 Item', '0'), '- Item')
  assert.equal(sansPuce(`${ANCRE}0 Item`, '0'), `- ${ANCRE}Item`)
  assert.equal(sansPuce(`- ${ANCRE}0 Item`, '0'), `- ${ANCRE}Item`)
  assert.equal(sansPuce(`${ANCRE}- 0 Item`, '0'), `${ANCRE}- Item`)
})

test('titre : le jeton hors de l’emphase part, une valeur reste', () => {
  assert.equal(sansPuce('#### 0 **Titre**', '0'), '#### **Titre**')
  assert.equal(sansPuce('### 0 CI', '0'), null)
})

test('ce que la page imprime reste : valeur en phrase, table, autre jeton', () => {
  for (const ligne of ['0 à 9', '- 0 ou moins', '| 0 | Acide |', '**0 DR :** rien', '- Item à 0 Blessure', '- 1 Item', '']) {
    assert.equal(sansPuce(ligne, '0'), null, ligne)
  }
})

test('attestation : deux items de suite au même jeton, dans un seul des fichiers du livre', () => {
  assert.equal(estAtteste(['Prose', '- 0 Un\n- 0 Deux'], '0'), true)
  assert.equal(estAtteste(['- 0 Un\n- 0 Deux'], 'M'), false)
  assert.equal(estAtteste(['- 0 Un', '- 0 Deux'], '0'), false)
})

test('fichier : mêmes lignes en nombre, lignes changées nommées, second passage sans effet', () => {
  const avant = 'Prose\n\n- 0 Un\n0 Deux\n\nIl reste 0 Point.\n'
  const { texte, changees } = reparer(avant, '0')
  assert.equal(texte, 'Prose\n\n- Un\n- Deux\n\nIl reste 0 Point.\n')
  assert.deepEqual(changees.map((c) => c.ligne), [3, 4])
  assert.deepEqual(reparer(texte, '0'), { texte, changees: [] })
})
