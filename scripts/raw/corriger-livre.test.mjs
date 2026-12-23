// Banc de `corriger-livre.mjs` (#7482) : un livre et des pages FORGÉS, en mémoire ; seule la fonction pure `corriger` se joue.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { corriger, pagesCitees } from './corriger-livre.mjs'

const NOM = '01 - Forge.md'
const TEXTE = 'Le garde porte une halebarde lourde.\n\nLe forgeron dort.\n'
const PAGES = new Map([[3, ['Le garde porte une halle-', 'barde lourde et un bou-', 'clier.', 'Le forgeron dort.']]])
const jouer = (corrections, texte = TEXTE) => corriger(new Map([[NOM, texte]]), corrections.map((c) => ({ fichier: NOM, preuve: 'PDF p.3 : lu', ...c })), PAGES)

test('pages citées par une preuve : une page, une plage, plusieurs citations, aucune', () => {
  assert.deepEqual(['PDF p.3 : lu', 'PDF p.3-5', 'p. 3 et p.9', 'vu'].map(pagesCitees), [[3], [3, 4, 5], [3, 9], []])
})

test('correction posée : le mot coupé en fin de ligne au PDF se lit recollé', () => {
  const r = jouer([{ avant: 'halebarde lourde.', apres: 'hallebarde lourde et un bouclier.' }])
  assert.deepEqual([r.posees, r.refus, r.textes.get(NOM).split('\n')[0]], [1, [], 'Le garde porte une hallebarde lourde et un bouclier.'])
})

test('rejeu : une correction posée est dite, qu’elle remplace, abrège ou prolonge son fragment', () => {
  const corrections = [{ avant: 'halebarde lourde.', apres: 'hallebarde lourde et un bouclier.' }, { avant: 'Le forgeron dort.', apres: 'Le forgeron dort.\n\nLe garde' }]
  const une = jouer(corrections)
  const deux = jouer(corrections, une.textes.get(NOM))
  assert.deepEqual([une.posees, deux.posees, deux.deja.length, deux.refus], [2, 0, 2, []])
  assert.equal(deux.textes.get(NOM), une.textes.get(NOM))
  const abrege = [{ avant: 'Le forgeron dort. dort', apres: 'Le forgeron dort.' }]
  const abregee = jouer(abrege, 'Le forgeron dort. dort\n')
  assert.deepEqual([abregee.posees, abregee.textes.get(NOM)], [1, 'Le forgeron dort.\n'])
  assert.equal(jouer(abrege, abregee.textes.get(NOM)).deja.length, 1)
})

test('un mot ajouté que la page n’imprime pas est un refus nommé', () => {
  const { refus } = jouer([{ avant: 'halebarde lourde', apres: 'hallebarde enchantée' }])
  assert.equal(refus.length, 1)
  assert.match(refus[0], /mot\(s\) ajouté\(s\) que la page 3 n'imprime pas : enchantée/)
})

test('un mot ajouté se lit recollé de mots entiers consécutifs, jamais à cheval sur deux mots', () => {
  const pages = new Map([[3, ['Le fort er', 'a tenu ; le ma', 'nteau rouge.']]])
  const c = (mot) => corriger(new Map([[NOM, 'Fin.']]), [{ fichier: NOM, avant: 'Fin.', apres: `Fin. ${mot}`, preuve: 'p.3' }], pages).refus
  assert.deepEqual([c('forter'), c('manteau')], [[], []])
  assert.match(c('tera')[0] ?? '(aucun refus)', /mot\(s\) ajouté\(s\) que la page 3 n'imprime pas : tera$/)
  assert.match(c('eaurouge')[0] ?? '(aucun refus)', /n'imprime pas : eaurouge$/)
})

test('un mot perdu que la page imprime est un refus nommé ; un doublon ôté, un mot reposé ailleurs, non', () => {
  assert.match(jouer([{ avant: 'Le forgeron dort.', apres: 'Le dort.' }]).refus[0], /mot\(s\) perdu\(s\) que la page 3 imprime : forgeron/)
  assert.deepEqual(jouer([{ avant: 'dort. forgeron', apres: 'dort.' }], 'Le forgeron dort. forgeron\n').refus, [])
  assert.deepEqual(jouer([{ avant: 'Le forgeron dort.', apres: '' }, { avant: 'lourde.', apres: 'lourde.\n\nLe forgeron dort.' }]).refus, [])
})

test('un mot admis passe, ajouté ou perdu, pour sa seule correction ; sans objet, il est un refus nommé', () => {
  const ajout = { avant: 'halebarde lourde', apres: 'hallebarde enchantée' }
  const perte = { avant: 'Le forgeron dort.', apres: 'Le dort.' }
  const admises = jouer([{ ...ajout, admis: ['enchantée', 'lourde'] }, { ...perte, admis: ['forgeron'] }])
  assert.deepEqual([admises.posees, admises.refus], [2, []])
  const voisine = jouer([{ ...ajout, admis: ['enchantée', 'lourde'] }, perte]).refus
  assert.deepEqual([voisine.length, /perdu\(s\).* : forgeron$/.test(voisine[0])], [1, true])
  assert.match(jouer([{ ...ajout, admis: ['lourde'] }]).refus[0], /ajouté\(s\).* : enchantée$/)
  assert.match(jouer([{ ...perte, admis: ['forgeron', 'dort'] }]).refus[0], /admis sans objet : dort$/)
})

test('le code d’un glyphe de puce part quand la correction pose les `- ` ; sans eux, il est perdu', () => {
  const pages = new Map([[3, ['0 Dormir', '0 Porter']]])
  const c = (apres) => corriger(new Map([[NOM, '0 Dormir 0 Porter']]), [{ fichier: NOM, avant: '0 Dormir 0 Porter', apres, preuve: 'p.3' }], pages).refus
  assert.deepEqual(c('- Dormir\n- Porter'), [])
  assert.match(c('- Dormir Porter')[0], /mot\(s\) perdu\(s\) que la page 3 imprime : 0/)
})

test('refus nommés : champ, preuve sans page, page hors du PDF, fichier inconnu, fragment introuvable ou multiple', () => {
  const cas = [
    [{ avant: 'garde' }, /champ\(s\) absent\(s\) : apres/],
    [{ avant: 'garde', apres: 'garde.', admis: 'garde' }, /`admis` n'est pas une liste de mots/],
    [{ avant: 'garde', apres: 'garde.', preuve: 'vu' }, /ne cite aucune page p\.N/],
    [{ avant: 'garde', apres: 'garde.', preuve: 'p.8' }, /page\(s\) 8 absente\(s\) du PDF/],
    [{ avant: 'garde', apres: 'garde.', fichier: '02 - Autre.md' }, /fichier absent du livre/],
    [{ avant: 'gardien', apres: 'garde.' }, /ancre textuelle introuvable/],
    [{ avant: 'Le ', apres: 'La ' }, /ancre textuelle vue 2 fois/],
  ]
  for (const [correction, motif] of cas) assert.match(jouer([correction]).refus[0] ?? '(aucun refus)', motif)
})
