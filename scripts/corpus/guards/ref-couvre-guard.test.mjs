/**
 * `refCouvre` : la convention d'adressage d'une référence de Compétence ou de Talent (LDB 09 l.44),
 * et SA SOURCE UNIQUE. La garde cherche la FORME `spec == null || spec === …`, pas un nom.
 */
import { describe, test } from 'node:test'
import assert from 'node:assert/strict'
import {
  COUVERTURE_DE_SPEC,
  IDENTITE_D_INSTANCE,
  constructionsReserveesDuCorpus,
  scanConstructionsReservees,
} from '../../guards/lib/canonUnique.mjs'
import { corpusDesGardes } from '../../guards/lib/commentPoison.mjs'

const COUVERTURE = { ...COUVERTURE_DE_SPEC, foyer: 'src/data/schemas/grammaire/ref.ts' }
const IDENTITE = { ...IDENTITE_D_INSTANCE, foyer: 'src/data/schemas/grammaire/ref.ts' }
const fixture = (text) => ({ rel: 'fixture.ts', text })

describe('la COUVERTURE et l’IDENTITÉ ne s’écrivent nulle part ailleurs dans `src/` — prod ET tests', () => {
  test('un parcours du corpus pour les deux constructions', { timeout: 60_000 }, () => {
    assert.deepEqual(constructionsReserveesDuCorpus(corpusDesGardes(), [COUVERTURE, IDENTITE]), [])
  })
})

describe('refCouvre — une référence couvre une entrée du même id (LDB 09 l.44)', () => {
  test('le scan lit la FORME, pas le nom : opérandes commutés, `undefined` et `!` compris', () => {
    const vu = (text) => scanConstructionsReservees(fixture(text), [COUVERTURE]).length
    assert.equal(vu('const ok = r.id === id && (r.spec == null || r.spec === spec);'), 1, 'forme canonique')
    assert.equal(vu('const ok = s.id === id && (spec == null || s.spec === spec);'), 1, 'requête sans spec, fiche spécialisée')
    assert.equal(vu('const ok = (spec === undefined || spec === s.spec);'), 1, '`=== undefined`, égalité commutée')
    assert.equal(vu('const ok = (null == tok.spec || tok.spec === q.spec);'), 1, '`null` à gauche')
    assert.equal(vu('const ok = (!cond.spec || t.spec === cond.spec);'), 1, 'négation')
    assert.equal(vu('const ok = (r.spec == null || q.spec === s.spec);'), 0, 'égalité sans l’opérande testé')
    assert.equal(vu('const ok = (r.mode == null || r.mode === mode);'), 0, 'autre champ que `spec`')
    assert.equal(vu('const ok = (a.spec ?? \'\') === (b.spec ?? \'\');'), 0, 'identité d’instance, autre prédicat')
  })

  test('le scan lit la chaîne `||` à N opérandes, comptée UNE fois', () => {
    const vu = (text) => scanConstructionsReservees(fixture(text), [COUVERTURE]).length
    assert.equal(vu('const ok = s.id === id && (s.spec == null || spec == null || s.spec === spec);'), 1, 'trois opérandes')
    assert.equal(vu('const ok = (a || spec == null || b || s.spec === spec);'), 1, 'opérandes intercalés')
    assert.equal(vu('const ok = (s.spec == null || spec == null || q.spec === r.spec);'), 0, 'aucune égalité avec l’opérande testé')
    assert.equal(vu('const ok = a ||\n  (spec == null || s.spec === spec);'), 1, 'sous-chaîne parenthésée sur une autre ligne : la racine seule')
  })

  test('le scan lit la forme NIÉE `X && Y !== X`, comptée UNE fois', () => {
    const vu = (text) => scanConstructionsReservees(fixture(text), [COUVERTURE]).length
    assert.equal(vu('if (ref.spec && t.spec !== ref.spec) continue;'), 1, '`X && Y !== X`')
    assert.equal(vu('const hors = ref.spec != null && ref.spec != t.spec;'), 1, '`X != null && X != Y`')
    assert.equal(vu('const hors = spec !== undefined && a &&\n  s.spec !== spec;'), 1, '`X !== undefined && … && Y !== X`, multi-ligne')
    assert.equal(vu('const hors = !!spec && s.spec !== spec;'), 1, '`!!X && Y !== X`')
    assert.equal(vu('const hors = ref.spec && t.spec === ref.spec;'), 0, 'égalité, pas exclusion')
    assert.equal(vu('const hors = ref.mode && t.mode !== ref.mode;'), 0, 'autre champ que `spec`')
  })

  test('le scan lit le ternaire', () => {
    const vu = (text) => scanConstructionsReservees(fixture(text), [COUVERTURE]).length
    assert.equal(vu('const ok = cond.spec ? s.spec === cond.spec : true;'), 1, '`X ? Y === X : true`')
    assert.equal(vu('const ok = !cond.spec ? true : s.spec === cond.spec;'), 1, '`!X ? true : Y === X`')
    assert.equal(vu('const ok = cond.spec == null ? true : s.spec === cond.spec;'), 1, '`X == null ? true : Y === X`')
    assert.equal(vu('const ok = cond.spec != null ? s.spec === cond.spec : true;'), 1, '`X != null ? Y === X : true`')
    assert.equal(vu('const ok = cond.spec !== undefined ? s.spec === cond.spec : true;'), 1, '`X !== undefined ? Y === X : true`')
    assert.equal(vu('const ok = cond.spec ? s.spec === cond.spec : false;'), 0, 'branche fausse ≠ `true`')
    assert.equal(vu('const ok = cond.mode ? s.mode === cond.mode : true;'), 0, 'autre champ que `spec`')
  })
})

describe('memeSpecialisation — l’identité d’instance (LDB 09 l.44 ; LDB 10 l.17)', () => {
  test('le scan lit la FORME : égalité et inégalité, `spec` d’un seul côté suffit', () => {
    const vu = (text) => scanConstructionsReservees(fixture(text), [IDENTITE]).length
    assert.equal(vu("const ok = (a.spec ?? '') === (b.spec ?? '');"), 1, 'forme canonique')
    assert.equal(vu("const ok = s.id === id && (s.spec ?? '') === (spec ?? '');"), 1, 'requête nue')
    assert.equal(vu("const hors = (a.spec ?? '') !== (b.spec ?? '');"), 1, 'inégalité')
    assert.equal(vu("const ok = (a.spec ?? '') == (x ?? '');"), 1, '`==`, un seul `spec`')
    assert.equal(vu("const ok = String(a.spec ?? '') === String(b.spec ?? '');"), 1, '`String(X ?? \'\')`')
    assert.equal(vu("const hors = String(b.spec ?? '') !== String(a.spec ?? '');"), 1, '`String(…)`, inégalité commutée')
    assert.equal(vu("const ok = (a.spec || '') === (b.spec || '');"), 1, '`X || \'\'`')
    assert.equal(vu("const hors = (b.spec || '') != (a.spec || '');"), 1, '`X || \'\'`, inégalité commutée')
    assert.equal(vu("const ok = (x || '') === String(a.spec ?? '');"), 1, 'formes mêlées, `spec` d’un seul côté')
    assert.equal(vu("const ok = String(a.spec) === String(b.spec);"), 0, '`String(X)` sans défaut vide')
    assert.equal(vu("const ok = (a.spec || 'x') === (b.spec || '');"), 0, 'autre défaut que la chaîne vide, `||`')
    assert.equal(vu("const ok = (a.spec ?? 'x') === (b.spec ?? '');"), 0, 'autre défaut que la chaîne vide')
    assert.equal(vu("const ok = (a.mode ?? '') === (b.mode ?? '');"), 0, 'autre champ que `spec`')
    assert.equal(vu("const ok = a.spec === b.spec;"), 0, 'égalité stricte, sans confusion du vide')
  })
})
