// Banc de la RÉPARATION des profils à plat (`reparer-profils.mjs`, #7482), sur des textes FABRIQUÉS : les
// formes d'extraction (nom, en-têtes et valeurs sur une ligne ou deux, capitales, gras refermé avant ou après
// les valeurs, texte soudé devant le nom), l'idempotence, les refus nommés.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { ecartDeMots, motsDe } from './reparer-mobilier.mjs'
import { reparer } from './reparer-profils.mjs'

const TABLE = [
  '| M | WS | BS | S  | T  | I  | Ag | Dex | Int | WP | Fel | W  |',
  '|---|----|----|----|----|----|----|-----|-----|----|-----|----|',
  '| 4 | 41 | 32 | 33 | 34 | 35 | 36 | 37  | 38  | 39 | 40  | 12 |',
]
const EN_TETE = 'M WS BS S T I Ag Dex Int WP Fel W'
const VALEURS = '4 41 32 33 34 35 36 37 38 39 40 12'

/** Le texte réparé, ses mots inchangés et la réparation idempotente. */
function repare(...lignes) {
  const avant = lignes.join('\n')
  const { texte, refus } = reparer(avant)
  assert.deepEqual(refus, [])
  assert.deepEqual(ecartDeMots(motsDe(avant), motsDe(texte)), { retires: new Map(), ajoutes: new Map() })
  assert.deepEqual(reparer(texte), { texte, sites: [], refus: [] })
  return texte.split('\n')
}

test('nom, en-têtes et valeurs sur une ligne : le nom devient un titre, les rubriques gardent leur gras', () => {
  assert.deepEqual(repare('Prose.', `**GARDE DU PONT ${EN_TETE}** ${VALEURS} **Traits:** Arme +7 **Skills:** Calme 40`, 'Suite.'),
    ['Prose.', '', '#### **GARDE DU PONT**', '', ...TABLE, '', '**Traits:** Arme +7 **Skills:** Calme 40', '', 'Suite.'])
})

test('titre à dièses et ancre : le niveau du titre et l’ancre restent ; sans nom sur la ligne, aucun titre ne naît', () => {
  const ancre = '<span id="page-9-0" data-folio="7"></span>'
  assert.deepEqual(repare(`### ${ancre}**GARDE ${EN_TETE}** ${VALEURS}`), [`### ${ancre}**GARDE**`, '', ...TABLE])
  assert.deepEqual(repare(`#### ${ancre}**${EN_TETE}**`, '', `${VALEURS} **Traits:** Arme +7`), [`${ancre}${TABLE[0]}`, ...TABLE.slice(1), '', '**Traits:** Arme +7'])
})

test('gras refermé après les valeurs, ou au milieu d’une rubrique : la rubrique reste en gras, rien ne traîne', () => {
  assert.deepEqual(repare(`#### **GARDE ${EN_TETE} ${VALEURS}**`), ['#### **GARDE**', '', ...TABLE])
  assert.deepEqual(repare(`**${EN_TETE} ${VALEURS} Traits:** Arme +7`), [...TABLE, '', '**Traits:** Arme +7'])
})

test('en-têtes en capitales et `Agi` : la table les garde tels qu’imprimés', () => {
  assert.deepEqual(repare(`**M WS BS S T I AG DEX INT WP FEL W** ${VALEURS}`), [TABLE[0].replace('Ag ', 'AG ').replace('Dex', 'DEX').replace('Int', 'INT').replace('Fel', 'FEL'), ...TABLE.slice(1)])
  assert.match(repare(`**M WS BS S T I Agi Dex Int WP Fel W** ${VALEURS}`)[0], /\| Agi \|/)
})

test('en-têtes d’un livre français : la même réparation, `B` pour les Blessures', () => {
  assert.deepEqual(repare('### **M CC CT F E I Ag Dex Int FM Soc B**', '', VALEURS),
    [TABLE[0].replace('WS', 'CC').replace('BS', 'CT').replace('| S  | T ', '| F  | E ').replace('WP', 'FM').replace('Fel', 'Soc').replace('W ', 'B '), ...TABLE.slice(1)])
})

test('valeurs signées, tirets, fraction, parenthèse et appel de note : douze cellules, telles quelles', () => {
  const rangee = repare(`**${EN_TETE}** – +10 -1/2 – 1(50) -5 - 0\\* 0\\* 0* – 20 **Traits:** x`)[2]
  assert.deepEqual(rangee.split('|').slice(1, -1).map((c) => c.trim()), ['–', '+10', '-1/2', '–', '1(50)', '-5', '-', '0\\*', '0\\*', '0*', '–', '20'])
})

test('un texte soudé devant le gras du nom reste un paragraphe ; une puce devant lui tombe', () => {
  assert.deepEqual(repare(`**Talents:** Robuste **GARDE ${EN_TETE}** ${VALEURS}`), ['**Talents:** Robuste', '', '#### **GARDE**', '', ...TABLE])
  assert.deepEqual(repare(`- **GARDE ${EN_TETE}** ${VALEURS}`), ['#### **GARDE**', '', ...TABLE])
})

test('refus nommés : cases vides, deux rangées de valeurs, texte qui n’est pas un nom — le profil reste, le voisin se répare', () => {
  const trous = `**ÉCLAIREUR ${EN_TETE}** +15 +10 +15 +10`
  const r = reparer([trous, '', `**GARDE ${EN_TETE}** ${VALEURS}`].join('\n'))
  assert.deepEqual(r.refus, ['l.1 « ÉCLAIREUR » : 4 valeur(s) pour 12 colonnes : +15 +10 +15 +10'])
  assert.deepEqual(r.sites, [{ ligne: 3, nom: 'GARDE' }])
  assert.deepEqual(r.texte.split('\n'), [trous, '', '#### **GARDE**', '', ...TABLE])
  assert.match(reparer(`**${EN_TETE}** ${VALEURS} ${VALEURS}`).refus[0], /^l\.1 « sans nom sur sa ligne » : 24 valeur\(s\) pour 12 colonnes/)
  assert.match(reparer(`**Traits:** Arme +7 ${EN_TETE} ${VALEURS}`).refus[0], /n’est pas un nom$/)
})

test('une table de profil n’est pas un profil à plat', () => {
  assert.deepEqual(reparer(TABLE.join('\n')), { texte: TABLE.join('\n'), sites: [], refus: [] })
  assert.deepEqual(reparer(`| ${EN_TETE} |`).sites, [])
})
