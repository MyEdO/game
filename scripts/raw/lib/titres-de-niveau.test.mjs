// Banc du prédicat des TITRES DE NIVEAU DE CARRIÈRE (`lib/titres-de-niveau.mjs`, #5341) : chaque forme
// relevée au corpus a sa forme canonique, la forme canonique n'est pas un site, et une ligne de table
// de profil, une prose ou un statut de statbloc ne sont pas des titres ; et de leur CYCLE (#5362).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { formeCanonique, lireTitreDeNiveau, rupturesDeCycle, sitesDeTitresDeNiveau, titresDeNiveau } from './titres-de-niveau.mjs'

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

// CYCLE (#5362) : une table de schéma de progression ramène l'attendu au niveau 1, sinon l'attendu est le
// successeur du titre précédent. Titres réels du Pamphlétaire (LDB `08 - Statut.md`).
const SCHEMA = ['| CC | CT | F | E | I | Ag | Dex | Int | FM | Soc |', '|----|----|---|---|---|----|-----|-----|----|-----|', '| ③  | h  |   |   | ④ | ②  |     | h   |    | h   |']
const PROFIL = ['| CC | CT | F | E | I | Ag | Dex | Int | FM | Soc |', '|----|----|---|---|---|----|-----|-----|----|-----|', '| 35 | 30 | 30 | 30 | 30 | 30 | 30 | 30 | 30 | 30 |']
const [N1, N2, N3, N4] = ['#### h **Pamphlétaire – Bronze 1**', '#### ② **Agitateur – Bronze 2**', '#### ③ **Fauteur de Troubles – Bronze 3**', '#### ④ **Démagogue – Bronze 5**']
const ruptures = (...lignes) => rupturesDeCycle(lignes.flat().join('\n')).map((r) => `l.${r.ligne} ${r.motif}`)

test('cycle : chaque schéma ouvre un cycle, ancres comprises ; un cycle tronqué avant un schéma ne rougit pas', () => {
  assert.deepEqual(ruptures(SCHEMA, N1, N2, N3, N4, SCHEMA, N1, N2, N3, N4), [])
  assert.deepEqual(ruptures(SCHEMA, N1, SCHEMA, N1, N2), [])
  assert.deepEqual(ruptures([`<span id="page-55-0" data-folio="53"></span>${SCHEMA[0]}`, ...SCHEMA.slice(1)], N1, N2, N3, N4, N1), [])
})

test('cycle : sans schéma, l’attendu est le successeur — un ④ réécrit en `h` rougit, une table de profil n’ouvre rien', () => {
  assert.deepEqual(ruptures(SCHEMA, N1, N2, N3, N1), ['l.7 niveau 1 où le cycle attend le niveau 4'])
  assert.deepEqual(ruptures(SCHEMA, N1, N2, PROFIL, N1), ['l.9 niveau 1 où le cycle attend le niveau 3'])
})

test('cycle : un niveau 2 juste après un schéma, ou en tête de fichier, rougit ; un titre sans glyphe aussi', () => {
  assert.deepEqual(ruptures(SCHEMA, N2), ['l.4 niveau 2 où le cycle attend le niveau 1'])
  assert.deepEqual(ruptures(N2), ['l.1 niveau 2 où le cycle attend le niveau 1'])
  assert.deepEqual(ruptures(SCHEMA, '#### **Pamphlétaire – Bronze 1**', N2), ['l.4 sans glyphe de niveau'])
})

test('cycle : cinq niveaux, ou une Carrière ouverte au niveau 3 — le schéma pose le premier et le dernier attendu', () => {
  const schema = (rangee) => [...SCHEMA.slice(0, 2), rangee]
  const CINQ = schema('| ③  |    |   |   | ⑤ | ④  | ②   | h   | h  | h   |')
  const DE_TROIS = schema('| ③  |    |   |   | ④ | ⑤  | ③   | ③   | ③  | ③   |')
  const N5 = '#### ⑤ **Tribun – Or 6**'
  assert.deepEqual(ruptures(CINQ, N1, N2, N3, N4, N5, DE_TROIS, N3, N4, N5), [])
  assert.deepEqual(ruptures(CINQ, N1, N2, N3, N4, N1), ['l.8 niveau 1 où le cycle attend le niveau 5'])
  assert.deepEqual(ruptures(DE_TROIS, N1), ['l.4 niveau 1 où le cycle attend le niveau 3'])
  assert.deepEqual(ruptures(SCHEMA, N1, N2, N3, N4, N5), ['l.8 niveau 5 où le cycle attend le niveau 1'])
})

// NIVEAU DE RECHANGE : une phrase imprimée dit le niveau du titre qui la suit. Prose et titres forgés.
const RECHANGE = (rang) => `Forgeurs d’essai replace the ${rang} level of the Essai (**LIVRE**) Career.`

test('rechange : le titre qui suit la phrase porte le niveau qu’elle dit, et le cycle d’après repart à 1', () => {
  assert.deepEqual(ruptures(RECHANGE('2nd'), '', N2, RECHANGE('4th'), N4, RECHANGE('3rd'), N3, 'Un Essai replaces the 2nd level of the Essai Career.', N2), [])
  assert.deepEqual(ruptures(RECHANGE('3rd'), N3, N1, N2, N3, N4, N1), [])
  assert.deepEqual(ruptures(SCHEMA, N1, N2, RECHANGE('2nd'), N2, SCHEMA, N1, N2, N3, N4), [])
  assert.deepEqual(ruptures(RECHANGE('2nd'), N2, N3), ['l.3 niveau 3 où le cycle attend le niveau 1'])
})

test('rechange : un glyphe qui contredit la phrase rougit, un titre sans glyphe aussi, et l’attendu revient à 1', () => {
  assert.deepEqual(ruptures(RECHANGE('2nd'), N3, N1), ['l.2 niveau 3 où le cycle attend le niveau 2'])
  assert.deepEqual(ruptures(RECHANGE('2nd'), '#### **Agitateur – Bronze 2**', N1), ['l.2 sans glyphe de niveau'])
})

test('rechange : une phrase qu’aucun titre ne suit avant un schéma, ou qui ne dit pas de rang, est sans effet', () => {
  assert.deepEqual(ruptures(SCHEMA, N1, N2, N3, N4, RECHANGE('3rd')), [])
  assert.deepEqual(ruptures(RECHANGE('3rd'), SCHEMA, N1, N2, N3, N4), [])
  assert.deepEqual(ruptures('They replace their Career level’s corresponding Characteristic.', N2), ['l.2 niveau 2 où le cycle attend le niveau 1'])
})
