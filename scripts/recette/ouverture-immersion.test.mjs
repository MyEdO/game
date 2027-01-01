import assert from 'node:assert/strict'
import { test } from 'node:test'
import { bilan } from './ouverture-immersion.mjs'

const ouverture = {
  origine: 1_000_000, progressionMs: 20, commandesMs: 800, deuxRafMs: 860, toucheMs: 810,
  depart: { x: 8, z: 3 }, arrivee: { x: 8, z: 3.001 }, premierDessinMs: 870, dessinMs: 900, taches: [],
}
const film = [5, 23, 100, 860, 894, 926, 954, 990].map(ms => ouverture.origine + ms)

test('les captures encadrent le dessin déplacé, indépendamment du double rappel', () => {
  assert.deepEqual(bilan(ouverture, film).captures, { jauge: 23, avant: 894, mouvement: 926, suivante: 954 })
})

test('deux rappels et un film animé ne prouvent aucun pas sans déplacement horizontal après la touche', () => {
  for (const arrivee of [undefined, ouverture.depart, { x: 8.00000001, z: 3.00000001 }]) {
    assert.throws(() => bilan({ ...ouverture, arrivee }, film), /Aucun pas/)
  }
  assert.throws(() => bilan({ ...ouverture, toucheMs: 910 }, film), /Chronologie/)
})

test('refuse le film absent, sans jauge, sans pose initiale, sans mouvement ou sans image suivante', () => {
  for (const images of [[], film.slice(3), film.slice(0, 5), film.slice(0, 6), [23, 950, 1400].map(ms => ouverture.origine + ms)]) {
    assert.throws(() => bilan(ouverture, images), /Film incomplet/)
  }
})

test('compte les tâches de plus de 200 ms qui recouvrent le trajet du clic à la capture', () => {
  const taches = [[-400, 300], [-10, 201], [300, 200], [910, 430], [926, 310], [1200, 800]]
    .map(([debutMs, dureeMs]) => ({ debutMs, dureeMs }))
  const mesure = bilan({ ...ouverture, taches }, film)
  assert.deepEqual(mesure.blocages, [taches[1], taches[3]])
  assert.equal(mesure.nombre, 2)
  assert.equal(mesure.pireMs, 430)
  assert.deepEqual(mesure.jusquALaSuivante, { nombre: 3, blocages: [taches[1], taches[3], taches[4]] })
  assert.equal(bilan(ouverture, film).nombre, 0)
})
