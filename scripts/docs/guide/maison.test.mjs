import test from 'node:test'
import assert from 'node:assert/strict'
import { sansMaison } from './maison.mjs'

const LIVRE = { book: 'LDB', page: 1 }
const FAITS = ['Prix', 'Enc', 'Disponibilité', 'Longueur', 'Allonge', 'Dégâts']
const objet = (maison, plus = {}) => ({ id: 'x', label: 'X', source: LIVRE, meta: FAITS.map((label) => ({ label, value: '1' })), maison, ...plus })
const lue = (e) => sansMaison({ '4e': { trappings: [e] } })['4e'].trappings[0]
const tus = (maison) => { const dits = lue(objet(maison)).meta.map((m) => m.label); return FAITS.filter((f) => !dits.includes(f)) }

test('une entrée maison sans livre, ou que son livre ne chiffre pas, n’entre pas au guide', () => {
  assert.equal(lue(objet('Une idole de plus.', { source: undefined })), undefined)
  assert.equal(lue(objet('Profil du blaireau familier, sans statbloc propre (ADE3 04 l.1).')), undefined)
})

test('un fait que le livre n’imprime pas se retire, dans chaque façon de le dire', () => {
  assert.deepEqual(tus('Encombrement posé sur le repère Amulette, Enc 0 (LDB 65 l.4).'), ['Enc'])
  assert.deepEqual(tus('Prix posé au quart de celui de la bête entière. Encombrement posé sur le repère Cape.'), ['Prix', 'Enc'])
  assert.deepEqual(tus('Le livre n’imprime ni Encombrement ni Disponibilité : Encombrement d’un Filet.'), ['Enc', 'Disponibilité'])
  assert.deepEqual(tus('Disponibilité Exotique, que le livre n’imprime pas.'), ['Disponibilité'])
  assert.deepEqual(tus('Portée et Encombrement de l’Épée, que le livre n’imprime pas.'), ['Enc', 'Allonge'])
  assert.deepEqual(tus('Possession sans prix ni disponibilité, Enc non compté.'), ['Prix', 'Enc', 'Disponibilité'])
})

test('une lecture maison qui ne pose aucune valeur laisse la fiche entière, comme une valeur imprimée', () => {
  assert.deepEqual(tus('Lecture maison : toute touche de corps à corps, sans jet.'), [])
  assert.deepEqual(tus('Encombrement imprimé au livre de base : Poulet, Enc 1. Valeur maison révisable.'), [])
  assert.deepEqual(tus('Le livre ne donne le prix qu’en repère, l’objet n’étant jamais à vendre.'), [])
})

test('les Compétences d’un dieu laissées au MJ et la Classe non imprimée d’une carrière se taisent', () => {
  const sections = [{ title: 'Miracles', rows: [] }, { title: 'Compétences associées', rows: [] }]
  assert.deepEqual(lue(objet('Compétences associées « déterminées par le MJ » (LDB 1 l.1) : liste d’adaptation.', { sections })).sections.map((s) => s.title), ['Miracles'])
  const carriere = lue(objet('Classe non imprimée (EDOC 13 l.152) : Lettrés.', { sub: 'Lettrés', group: 'Lettrés' }))
  assert.deepEqual([carriere.sub, carriere.group], [undefined, undefined])
})

test('une section maison se retire de la fiche d’un livre, avec ou sans raison à l’entrée', () => {
  const sections = [{ title: 'Supports', rows: [] }, { title: 'Supports voisins (-20 au Test)', rows: [], maison: 'Le livre laisse le malus au meneur : −20.' }]
  for (const raison of [undefined, 'Lecture maison.']) assert.deepEqual(lue(objet(raison, { sections })).sections.map((s) => s.title), ['Supports'])
})
