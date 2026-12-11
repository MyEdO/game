/**
 * Garde de la PORTE DE SPAWN (#2097) : un `Combatant` né d'une fiche de créature ou d'un statbloc sort
 * de `spawnEnemy` (`src/noyau/monde/spawn.ts`, le foyer), qui le copie en profondeur. Hors du foyer, dans le
 * code de PRODUCTION de `src/` et `scripts/`, aucun appel à `creatureToCombatant` ni à
 * `statblockToCombatant` importés de ce foyer (`appelReserve`). Aucune exception.
 *
 * Ce que cette garde ne voit pas : la fonction passée en valeur (`xs.map(creatureToCombatant)`) ou
 * liée à un autre nom avant l'appel, et l'appel à travers un RÉEXPORT (`export { creatureToCombatant }
 * from './spawn'` dans un autre module, appelé depuis un troisième).
 */
import { describe, test } from 'node:test'
import assert from 'node:assert/strict'
import { appelReserve, constructionsReserveesDuCorpus, scanConstructionsReservees } from '../../guards/lib/canonUnique.mjs'
import { corpusDesGardes } from '../../guards/lib/commentPoison.mjs'
import { estFichierVitest, estKitDeTest } from '../../guards/lib/fichierVitest.mjs'

const FOYER = 'src/noyau/monde/spawn.ts'

const PORTE_DE_SPAWN = [{
  ...appelReserve({ nom: 'constructeur hors de la porte de spawn', fonctions: { [FOYER]: ['creatureToCombatant', 'statblockToCombatant'] } }),
  foyer: FOYER,
  domaine: (rel) => !estFichierVitest(rel) && !estKitDeTest(rel),
}]

const IMPORTE = "import { creatureToCombatant, statblockToCombatant } from './spawn';\n"

/** Les constructions reconnues dans un texte, par défaut un module voisin du foyer (`src/noyau/monde/`). */
const fixture = (text, rel = 'src/noyau/monde/fixture.ts') =>
  scanConstructionsReservees({ rel, text }, PORTE_DE_SPAWN).map((t) => t.construction)
const VUE = ['constructeur hors de la porte de spawn']

describe('porte de spawn (#2097)', () => {
  test('aucun constructeur appelé hors de `spawnEnemy` dans le code de production', () => {
    assert.deepEqual(constructionsReserveesDuCorpus(corpusDesGardes(), PORTE_DE_SPAWN), [])
  })

  test('un appel importé, renommé ou par espace de noms', () => {
    assert.deepEqual(fixture(`${IMPORTE}const c = creatureToCombatant(cr, id, pos);`), VUE)
    assert.deepEqual(fixture(`${IMPORTE}const c = statblockToCombatant(sb, id, pos);`), VUE)
    assert.deepEqual(fixture("import { creatureToCombatant as fiche } from './spawn';\nconst c = fiche(cr, id, pos);"), VUE, 'renommé')
    assert.deepEqual(fixture("import * as S from './spawn';\nconst c = S.statblockToCombatant(sb, id, pos);"), VUE, 'espace de noms')
  })

  test('la porte, les homonymes, le foyer et les tests', () => {
    assert.deepEqual(fixture("import { spawnEnemy } from './spawn';\nconst c = spawnEnemy({ ref: 'gobelin' }, id, pos);"), [])
    assert.deepEqual(fixture('const creatureToCombatant = (x) => x;\nconst c = creatureToCombatant(cr);'), [], 'homonyme local')
    assert.deepEqual(fixture(`${IMPORTE}const c = creatureToCombatant(cr, id, pos);`, FOYER), [])
    assert.deepEqual(fixture(`${IMPORTE}const c = creatureToCombatant(cr, id, pos);`, 'src/noyau/monde/fixture.test.ts'), [])
  })
})
