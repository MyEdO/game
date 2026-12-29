// BALAYAGES NON RÉSOLUS (#2400) : toute valeur de site de lecture ou de listage que la dérivation du périmètre de
// tests ne rattache à aucune racine est une lecture qui échappe à la dérivation. Tolérance ZÉRO, sans stock.
//   node --test scripts/corpus-isole/guards/balayages-non-resolus.test.mjs   (gate `test:corpus-isole`)
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mesure } from '../../guards/lib/balayagesNonResolus.mjs'

test('aucun balayage NON RÉSOLU — le rendre résoluble (racine littérale, constante, `CONTRATS_DE_DERIVATION`)', async () => {
  // Les mémos de l'arbre se lisent sans s'écrire : la gate refuse toute écriture sous l'arbre (#2732).
  const { sites } = await mesure(undefined, { lectureSeule: true })
  assert.deepEqual(sites.map((s) => `[${s.famille}] ${s.fichier} — ${s.ref}`), [])
})
