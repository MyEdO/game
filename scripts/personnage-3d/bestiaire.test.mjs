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

test('les fiches sur race restent à assembler avec ou sans base humanoïde valide', () => {
  const plan = { id: 'commun', race: { id: 'humain' }, echelle: 1.1 }
  const profils = [
    profil('a', 'commun'),
    { id: 'b', source, appearance: { species: 'commun', rendu: { id: 'mutant' } } },
  ]
  const ancienne = { base: 'humanoide', id: 'humanoide', etat: 'base-valide' }
  for (const bases of [[], [ancienne]]) {
    const r = inventaire(profils, [plan], () => plan, bases)
    assert.equal(r.bilan.surRace, 2)
    assert.equal(r.bilan.corpsDemandes, 0)
    assert.deepEqual(r.bilan.etatParModeleDeBase, bases.length ? { 'base-valide': 1 } : {})
    assert.deepEqual(r.profils.map((p) => [p.id, p.plan, p.race, p.echelleDArt, p.base, p.modele, p.etat]), [
      ['a', 'commun', 'humain', 1.1, undefined, undefined, 'a-assembler'],
      ['b', 'commun', 'mutant', 1.1, undefined, undefined, 'a-assembler'],
    ])
  }
})

test('les lacunes du plan et des modèles restent distinctes', () => {
  const plans = [
    { id: 'absent', omis: 'sans corps' },
    ...['dessin', 'manifeste', 'invalide', 'doublon'].map((id) => ({ id, corps: { id } })),
  ]
  const profils = [
    { id: 'b' }, profil('c', 'inconnu'),
    ...plans.map(({ id }) => profil(id, id)),
  ]
  const r = inventaire(profils, plans, (id) => plans.find((p) => p.id === id), [
    { base: 'manifeste', id: 'd', etat: 'glb-absent' },
    { base: 'invalide', id: 'e', etat: 'refuse' },
    { base: 'doublon', id: 'f', etat: 'base-valide' },
    { base: 'doublon', id: 'g', etat: 'base-valide' },
  ])
  assert.deepEqual(r.profils.map((p) => p.etat), [
    'sans-espece', 'sans-plan', 'omis', 'sans-manifeste', 'glb-absent', 'refuse', 'base-ambigue',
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
