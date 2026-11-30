// Banc de la RÉPARATION des titres de niveau de carrière (`reparer-titres-de-niveau.mjs`, #5341) :
// réécriture à la forme canonique, scission du soudé, idempotence, et refus d'écrire — mot ajouté,
// mot retiré hors `sup` du glyphe, ligne hors site changée.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { infidelite, reparer } from './reparer-titres-de-niveau.mjs'

const AVANT = [
  '<sup>h</sup> **Recrue arquebusier – Argent 1**',
  '',
  '**Compétences :** Calme, Esquive',
  '',
  '**Sergent Patrouilleur – Argent 4 Compétences :** Athlétisme, Charme,',
  '',
  '### **Beggar King — Silver 2**',
].join('\n')

test('chaque site prend sa forme canonique ; le soudé gagne deux lignes, le reste ne bouge pas', () => {
  const { texte, sites } = reparer(AVANT)
  assert.equal(sites.length, 3)
  assert.equal(texte, [
    '#### h **Recrue arquebusier – Argent 1**',
    '',
    '**Compétences :** Calme, Esquive',
    '',
    '#### **Sergent Patrouilleur – Argent 4**',
    '',
    '**Compétences :** Athlétisme, Charme,',
    '',
    '#### **Beggar King — Silver 2**',
  ].join('\n'))
  assert.equal(infidelite(AVANT, texte, sites), null)
})

test('idempotente : rejouée sur un texte réparé, elle ne relève rien', () => {
  const { texte } = reparer(AVANT)
  assert.deepEqual(reparer(texte), { texte, sites: [] })
})

test('refus : un mot ajouté, un mot retiré hors `sup`, une ligne hors site changée', () => {
  const { texte, sites } = reparer(AVANT)
  assert.match(infidelite(AVANT, `${texte}\nNouveau`, sites), /mots AJOUTÉS : Nouveau×1/)
  assert.match(infidelite(AVANT, texte.replace('Calme, ', ''), sites), /mots retirés Calme×1 sup×2 ≠ sup×2/)
  assert.match(infidelite(AVANT, texte.replace('Calme, Esquive', 'Esquive, Calme'), sites), /^l\.3 hors site changée/)
})
