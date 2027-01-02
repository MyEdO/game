import assert from 'node:assert/strict'
import { test } from 'node:test'
import { bilanCombat, syntheseIA } from './bilan-ia.mjs'

const combat = {
  map: 'Porte', bandes: [['a', 2], ['b', 3]], total: 130, fil: 1,
  ds: [
    { round: 1, id: 'a', nom: 'Otto', ms: 12, temps: { mesurerLeCoup: [3, 5] } },
    { round: 1, id: 'b', nom: 'Otto', ms: 20, temps: { proposerLesSorts: [2, 8] } },
    { round: 2, id: 'a', nom: 'Otto', ms: 10, temps: { mesurerLeCoup: [1, 2] } },
    { round: 2, id: 'c', nom: 'Anna', ms: 4, temps: {} },
    { round: 2, id: 'd', nom: 'Greta', ms: 9, temps: {} },
  ],
  autres: { mesurerLeCoup: [1, 3], proposerLesSorts: [1, 7] },
  journal: [[1, 'a', 'incantation', false], [1, 'b', 'tir', false], [1, 'b', 'incantationDeZone', true]],
}

test('cumule les appels dans et hors des décisions et classe les premiers choix par identifiant', () => {
  assert.deepEqual(bilanCombat(combat), {
    round: 2, decisions: 5, consignees: 3, fins: 0, reprises: 1, incantations: 2, moyenneMs: 11,
    decider: { appels: 0, ms: 0 }, mesurerLeCoup: { appels: 5, ms: 10 }, proposerLesSorts: { appels: 3, ms: 15 },
    couteux: [
      { id: 'a', nom: 'Otto', ms: 22, nombre: 2, moyenneMs: 11 },
      { id: 'b', nom: 'Otto', ms: 20, nombre: 1, moyenneMs: 20 },
      { id: 'd', nom: 'Greta', ms: 9, nombre: 1, moyenneMs: 9 },
    ],
  })
})

test('isole la fondation et les anticipations et conserve l’attente mesurée malgré les workers parallèles', () => {
  const texte = syntheseIA({
    graine: 7919, semaines: [{ attenteMs: 150 }],
    combats: [
      { ...combat, semaine: 0, map: 'Place', horsPassage: true },
      { ...combat, semaine: 1 }, { ...combat, semaine: 1, fil: 2, map: 'Pont' },
      { ...combat, semaine: 1, map: 'Quai', horsPassage: true, ds: [], autres: {}, journal: [] },
    ],
  })
  assert.match(texte, /Fondation.*Place.*Semaine 1 — attente 150\.0 ms.*Porte.*Pont.*Envois après la dernière attente.*Quai/s)
  assert.doesNotMatch(texte, /260\.0 ms|NaN|undefined/)
})
