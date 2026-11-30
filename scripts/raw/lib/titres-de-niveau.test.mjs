// Banc du prédicat des TITRES DE NIVEAU DE CARRIÈRE (`lib/titres-de-niveau.mjs`, #5341) : chaque forme
// relevée au corpus a sa forme canonique, la forme canonique n'est pas un site, et une ligne de table
// de profil, une prose ou un statut de statbloc ne sont pas des titres.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { formeCanonique, lireTitreDeNiveau, sitesDeTitresDeNiveau, titresDeNiveau } from './titres-de-niveau.mjs'

const canon = (ligne) => formeCanonique(lireTitreDeNiveau(ligne))

test('chaque forme du corpus se rend à la forme canonique, texte du titre intact', () => {
  const cas = [
    ['h **Initié des mystères – Bronze 1**', '#### h **Initié des mystères – Bronze 1**'],
    ["<sup>h</sup> **Tireur à l'arc – Argent 1**", "#### h **Tireur à l'arc – Argent 1**"],
    ['**Archer – Argent 3**', '#### **Archer – Argent 3**'],
    ['### **Beggar King — Silver 2**', '#### **Beggar King — Silver 2**'],
    ['## **Commandant de compagnie (cercle intérieur) – Or 4**', '#### **Commandant de compagnie (cercle intérieur) – Or 4**'],
    ['#### <sup>h</sup> **Apprenti artilleur – Argent 1**', '#### h **Apprenti artilleur – Argent 1**'],
    ['### <sup>h</sup> **Chanteur – Argent 1**', '#### h **Chanteur – Argent 1**'],
    ['### h **Postillon – Argent 1**', '#### h **Postillon – Argent 1**'],
    ['### **Prophet of Doom — Brass 0**', '#### **Prophet of Doom — Brass 0**'],
  ]
  for (const [ligne, attendue] of cas) assert.deepEqual(canon(ligne), [attendue], ligne)
})

test('la forme canonique n’est pas un site, tiret ASCII compris', () => {
  const texte = ['#### **Sergent arquebusier – Argent 5**', '', '#### h **Acolyte du culte - Bronze 1**', '', '#### **Recruit — Brass 5**'].join('\n')
  assert.equal(titresDeNiveau(texte).length, 3)
  assert.deepEqual(sitesDeTitresDeNiveau(texte), [])
})

test('titre SOUDÉ : trois lignes, le titre canonique, une ligne vide, la suite en gras et son reste', () => {
  const ligne = '**Sergent Patrouilleur – Argent 4 Compétences :** Athlétisme, Charme, Commandement,'
  assert.deepEqual(canon(ligne), ['#### **Sergent Patrouilleur – Argent 4**', '', '**Compétences :** Athlétisme, Charme, Commandement,'])
})

test('titre SOUDÉ en retrait : le blanc de tête de l’extraction ne cache pas le titre (DSLF `078` l.35)', () => {
  const ligne = ' **Ranger-Priest– Brass 5 Skills:** Heal, Intimidate'
  assert.deepEqual(canon(ligne), ['#### **Ranger-Priest– Brass 5**', '', '**Skills:** Heal, Intimidate'])
})

test('l’ancre de page se garde, posée après la marque, en tête du texte qu’elle ouvre', () => {
  const ancre = '<span id="page-60-0" data-folio="58"></span>'
  assert.deepEqual(canon(`${ancre}<sup>h</sup> **Ribaud – Bronze 1**`), [`#### ${ancre}h **Ribaud – Bronze 1**`])
  assert.deepEqual(canon(`### ${ancre}**Archer – Argent 3**`), [`#### ${ancre}**Archer – Argent 3**`])
  assert.deepEqual(sitesDeTitresDeNiveau(`#### ${ancre}h **Ribaud – Bronze 1**`), [])
})

test('ni ligne de table de profil, ni statut de statbloc, ni prose ne sont des titres', () => {
  for (const ligne of [
    '| MERCENAIRE EXPÉRIMENTÉ – ARGENT 3 |    |    |    |',
    '| | ISABELLA — PROPHÈTE (BRONZE 4) | | |',
    'Le Pisteur – Argent 1 – est un niveau de carrière.',
    '**Statut :** Argent 3',
    '**Compétences :** Athlétisme – Or 2 plus loin',
  ]) assert.equal(lireTitreDeNiveau(ligne), null, ligne)
})
