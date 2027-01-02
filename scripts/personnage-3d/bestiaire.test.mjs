import test from 'node:test'
import assert from 'node:assert/strict'
import { inventaire } from './bestiaire.mjs'

const source = { book: 'livre', page: 1 }
const profil = (id, species) => ({ id, source, appearance: { species } })

test('deux fiches et une variante sur la même base restent deux porteurs, même avec des ids différents du fichier et du plan', () => {
  const plan = { id: 'canide', corps: { id: 'loup' }, echelle: 1.25 }
  const autre = { book: 'livre-bis', page: 5 }
  const profils = [
    { ...profil('a', 'grand-loup'), variants: [{ when: { coeur: '5e' }, source: autre }] },
    profil('b', 'grand-loup'),
  ]
  const base = { base: 'loup', id: 'canis', etat: 'base-valide' }
  const r = inventaire(profils, [plan, { id: 'autre' }], (id) => id === 'grand-loup' ? plan : undefined, [base])
  assert.equal(r.bilan.profils, 2)
  assert.equal(r.bilan.variantes, 1)
  assert.deepEqual(r.profils[0].variantes, [{ condition: { coeur: '5e' }, source: autre }])
  assert.deepEqual(r.bilan.plansSansPorteur, ['autre'])
  assert.deepEqual(r.bilan.etatParModeleDeBase, { 'base-valide': 1 })
  assert.deepEqual(r.profils.map((p) => [p.id, p.plan, p.corps, p.modele, p.echelleDArt, p.etat]), [
    ['a', 'canide', 'loup', 'canis', 1.25, 'base-valide'],
    ['b', 'canide', 'loup', 'canis', 1.25, 'base-valide'],
  ])
})

test('la base humanoïde garde la race demandée et ne comble aucune lacune du plan ou des modèles', () => {
  const plans = [
    { id: 'commun', race: { id: 'humain' } },
    { id: 'absent', omis: 'sans corps' },
    ...['dessin', 'manifeste', 'invalide', 'doublon'].map((id) => ({ id, corps: { id } })),
  ]
  const profils = [
    { ...profil('a', 'commun'), appearance: { species: 'commun', rendu: { id: 'mutant' } } },
    { id: 'b' }, profil('c', 'inconnu'),
    ...plans.slice(1).map(({ id }) => profil(id, id)),
  ]
  const r = inventaire(profils, plans, (id) => plans.find((p) => p.id === id), [
    { base: 'humanoide', id: 'humanoide', etat: 'base-valide' },
    { base: 'manifeste', id: 'd', etat: 'glb-absent' },
    { base: 'invalide', id: 'e', etat: 'refuse' },
    { base: 'doublon', id: 'f', etat: 'base-valide' },
    { base: 'doublon', id: 'g', etat: 'base-valide' },
  ])
  assert.equal(r.profils[0].race, 'mutant')
  assert.deepEqual(r.profils.map((p) => p.etat), [
    'base-valide', 'sans-espece', 'sans-plan', 'omis', 'sans-manifeste', 'glb-absent', 'refuse', 'base-ambigue',
  ])
})

test('un assemblage spécifique prime sur la base de son anatomie sans couvrir les autres fiches', () => {
  const plan = { id: 'canide', corps: { id: 'loup' } }
  const profils = ['a', 'b', 'c'].map((id) => profil(id, 'canide'))
  const rapport = inventaire(profils, [plan], () => plan, [
    { base: 'loup--profil--a', id: 'premier', etat: 'base-valide' },
    { base: 'loup--profil--b', id: 'second', etat: 'refuse' },
    { base: 'loup', id: 'commun', etat: 'base-valide' },
  ])
  assert.equal(rapport.bilan.corpsDemandes, 1)
  assert.deepEqual(rapport.profils.map((p) => [p.modele, p.etat]), [
    ['premier', 'base-valide'], ['second', 'refuse'], ['commun', 'base-valide'],
  ])
})
