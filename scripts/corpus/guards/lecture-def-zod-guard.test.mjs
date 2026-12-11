/**
 * GARDE — la forme d'un nœud zod se lit par `defDe`, ses enfants par `enfantsDe` (#1463 R2, D10b) :
 * hors de `grammaire/descente.ts`, aucun `_zod.def` (`_def`, `_zod['def']`) écrit à la main ni champ de
 * `CHAMPS_D_ENFANTS` lu sur un `def`, un `defDe(…)` ou un alias de `defDe(…)`, dans `src` et `scripts`,
 * tests compris (`scripts/guards/lib/lectureDefZod.mjs`).
 */
import { describe, test } from 'node:test'
import assert from 'node:assert/strict'
import { corpusDesGardes } from '../../guards/lib/commentPoison.mjs'
import { lecturesDefZod } from '../../guards/lib/lectureDefZod.mjs'
import { CHAMPS_D_ENFANTS } from '../../../src/data/schemas/grammaire/descente.ts'

/** Le module qui EST la lecture. */
const DESCENTE = 'src/data/schemas/grammaire/descente.ts'

const CORPUS = corpusDesGardes()

describe('GARDE — `_zod.def` et les champs d’enfants ne se lisent que dans `descente.ts`', () => {
  test('aucune lecture hors de `descente.ts`', () => {
    const fautives = CORPUS.filter((f) => f.rel !== DESCENTE).flatMap((f) => lecturesDefZod(f.text, CHAMPS_D_ENFANTS).map((t) => `${f.rel}:${t.ligne} ${t.extrait}`))
    assert.deepEqual(fautives, [], 'lire la forme par `defDe`, les enfants par `enfantsDe` (`grammaire/descente.ts`)')
  })

  test('la garde voit `descente.ts` lui-même : le motif mord sur le corpus réel', () => {
    const descente = CORPUS.find((f) => f.rel === DESCENTE)
    assert.ok(descente && lecturesDefZod(descente.text, CHAMPS_D_ENFANTS).length > 0)
  })
})
