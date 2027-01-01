// L'IR compacte, les lectures certifiées et le lot fermé.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { posix } from 'node:path'
import { fileURLToPath } from 'node:url'
import { readFileSync } from 'node:fs'
import { analyserTexte } from './dialecte.mjs'
import { certifierLecture, encoderLecture, decoderLecture, mesureLecture } from './racines/encodage.mjs'
import { evaluateurDuDepot } from './racinesBalayees.mjs'
import { evaluerLotDuDepot } from './racines/lot.mjs'
import { lecteurDExpressions } from './racines/expressions.mjs'
import { gelerLaConstante } from '../../../src/lib/gelerProfond.ts'
import { tableTotale } from '../../../src/lib/tableTotale.ts'
import { lire, evaluerLot, clesDuDepot, tableauCreux, evaluateurDeLecture, depotDe, sitesDesDeuxRegimes, ENTETE } from './racinesBalayeesDeBanc.mjs'

// #2586
test('pile et retours : cycles nommés, réentrées, profondeur, arguments capturés et ordre, égaux dans les deux régimes', () => {
  const pile = (corps, usage) => sitesDesDeuxRegimes({ 'p.mjs': ENTETE + corps, 't.mjs': usage }, 't.mjs')
  const cycle = (noms) => ({ non: `cycle d'appels ${noms}` })
  assert.deepEqual(pile('export function direct(d) { readdirSync(d); return direct(d) }\n',
    "import { readdirSync } from 'node:fs'\nimport { direct } from './p.mjs'\nreaddirSync(direct('src'))\n"),
  [['readdirSync', [cycle('direct')]], ['direct', [{ chemin: 'src' }, cycle('direct')]]])
  const mutuel = 'export function z(d) { readdirSync(d); return a(d) }\nexport function a(d) { return z(d) }\nexport function hors(d) { return z(d) }\n'
  for (const entree of ['z', 'hors'])
    assert.deepEqual(pile(mutuel, `import { ${entree} } from './p.mjs'\n${entree}('src')\n`), [[entree, [{ chemin: 'src' }, cycle('a, z')]]], entree)
  assert.deepEqual(pile("export function f(d) { readdirSync(d); return f(join(d, 'x')) }\n", "import { f } from './p.mjs'\nf('src')\n"),
    [['f', [{ chemin: 'src' }, { chemin: 'src/x' }, cycle('f')]]])
  assert.deepEqual(pile("export function g(d, n) { readdirSync(d); return n ? x(join(d, 'b')) : y(d) }\nexport function x(d) { return g(d, false) }\nexport function y(d) { return g(d, false) }\n",
    "import { g } from './p.mjs'\ng('a', true)\n"), [['g', [{ chemin: 'a' }, { chemin: 'a/b' }, cycle('g, x'), cycle('g, y'), cycle('g, x, y')]]])
  assert.deepEqual(pile('export function h(d) { return g(d, true) }\nexport function g(d, n) { readdirSync(d); return n ? x(d) : y(d) }\n' +
    'export function x(d) { return g(d, false) }\nexport function y(d) { return g(d, false) }\n', "import { h } from './p.mjs'\nh('a')\n"),
  [['h', [{ chemin: 'a' }, cycle('g, x'), cycle('g, y')]]])
  const anneau = Array.from({ length: 16 }, (_, i) => `export function c${i}(d) { readdirSync(d); return c${(i + 1) % 16}(d) }\n`).join('')
  assert.deepEqual(pile(anneau, "import { c0 } from './p.mjs'\nc0('src')\n"),
    [['c0', [{ chemin: 'src' }, cycle(Array.from({ length: 16 }, (_, i) => 'c' + i).sort().join(', '))]]])
  const chaine = Array.from({ length: 17 }, (_, i) => `export function n${i}(d) { return n${i + 1}(d) }\n`).join('') + 'export function n17(d) { readdirSync(d) }\n'
  assert.deepEqual(pile(chaine, "import { n0 } from './p.mjs'\nn0('src')\n"), [['n0', [{ non: "profondeur d'appels > 16 (n16)" }]]])
  const profond = Array.from({ length: 15 }, (_, i) => `export function m${i}(d) { return ${i === 14 ? 'feuille' : 'm' + (i + 1)}(d) }\n`).join('') +
    'export function feuille(d) { return id(d) }\nexport function id(x) { return x }\n'
  assert.deepEqual(pile(profond, "import { readdirSync } from 'node:fs'\nimport { feuille, m0 } from './p.mjs'\nreaddirSync(feuille('src'))\nreaddirSync(m0('src'))\n"),
    [['readdirSync', [{ chemin: 'src' }]], ['readdirSync', [{ non: "profondeur d'appels > 16 (id)" }]]])
  assert.deepEqual(pile('export function id(x) { return x }\nexport function parent(d) { readdirSync(id(d)); readdirSync(id(d)) }\n',
    "import { readdirSync } from 'node:fs'\nimport { id, parent } from './p.mjs'\nreaddirSync(id('src'))\nparent('docs')\nparent('docs')\nreaddirSync(id('src'))\n"),
  [['readdirSync', [{ chemin: 'src' }]], ['parent', [{ chemin: 'docs' }]], ['parent', [{ chemin: 'docs' }]], ['readdirSync', [{ chemin: 'src' }]]])
  assert.deepEqual(pile("export function fab(base) { return (n) => join(base, n) }\nexport function premier(a, b) { return a }\nexport function r(d) { return r(d) }\n",
    "import { readdirSync } from 'node:fs'\nimport { fab, premier, r } from './p.mjs'\nconst a = fab('src')\nconst b = fab('docs')\nreaddirSync(a('x'))\nreaddirSync(b('x'))\n" +
    "readdirSync(premier('src', 'docs'))\nreaddirSync(premier('docs', 'src'))\nreaddirSync(r('src'))\nreaddirSync(r('src'))\n"),
  [['readdirSync', [{ chemin: 'src/x' }]], ['readdirSync', [{ chemin: 'docs/x' }]], ['readdirSync', [{ chemin: 'src' }]],
    ['readdirSync', [{ chemin: 'docs' }]], ['readdirSync', [cycle('r')]], ['readdirSync', [cycle('r')]]])
})

// #2586
test('pile : une lecture qui lève sous un appel remonte, et l’évaluateur reste utilisable aux mêmes appels', () => {
  const modules = { 'p.mjs': "import { b } from './q.mjs'\nexport function a(d) { return b(d) }\n", 'q.mjs': 'export function b(d) { return d }\n',
    't.mjs': "import { readdirSync } from 'node:fs'\nimport { a } from './p.mjs'\nreaddirSync(a('src'))\n" }
  const depot = depotDe(modules)
  let lever = true
  const ev = evaluateurDuDepot({ ...depot, lecture: (g) => {
    if (g === 'q.mjs' && lever) { lever = false; throw new Error('attendue') }
    return depot.lecture(g)
  } })
  assert.throws(() => ev.sitesDe('t.mjs'), /attendue/)
  assert.deepEqual(ev.sitesDe('t.mjs').map((s) => s.valeurs), [[{ chemin: 'src' }]])
})

test('IR compacte : projection JSON, postordre, partage structurel et borne développée', () => {
  const brut = { b: [{ x: 'é\n' }, { x: 'é\n' }], a: undefined, n: [undefined, NaN, -0], z: null }
  Object.defineProperty(brut, '__proto__', { value: { propre: true }, enumerable: true })
  const pool = encoderLecture(brut)
  assert.equal(typeof pool, 'string')
  const lu = decoderLecture(JSON.parse(JSON.stringify(pool)))
  assert.equal(JSON.stringify(lu), JSON.stringify(brut))
  assert.deepEqual(Object.keys(lu), Object.keys(JSON.parse(JSON.stringify(brut))))
  assert.equal(lu.b[0], lu.b[1])
  assert.equal(Object.getPrototypeOf(lu), Object.prototype)
  assert.equal(Object.hasOwn(lu, '__proto__'), true)
  assert.equal(mesureLecture(pool), Buffer.byteLength(JSON.stringify(brut)))
  const taille = Buffer.byteLength(pool)
  assert.equal(mesureLecture(pool, taille), Buffer.byteLength(JSON.stringify(brut)))
  assert.throws(() => mesureLecture(pool, taille - 1), /IR_POOL_HORS_BORNE/)
  assert.throws(() => decoderLecture(pool, taille - 1), /IR_POOL_HORS_BORNE/)
  let dag = { k: 'lit', v: 'src' }
  for (let i = 0; i < 26; i++) dag = [dag, dag]
  const compact = encoderLecture(dag)
  assert.ok(JSON.stringify(compact).length < 2000)
  assert.equal(mesureLecture(compact), 64 * 1024 * 1024 + 1)
  assert.throws(() => decoderLecture(compact), /IR_JSON_DEVELOPPE_HORS_BORNE/)
  const faux = (pool, racine = pool.length - 1) => JSON.stringify({ format: 'lecture-ir-1', pool, racine })
  for (const ref of [-1, 1, 2, 0.5, null]) assert.throws(() => decoderLecture(faux([[1, [ref]]], 0)), /IR_REFERENCE_INVALIDE/)
  for (const valeur of [{}, JSON.parse(pool), null, 1]) {
    assert.throws(() => decoderLecture(valeur), /IR_TEXTE_ATTENDU/)
    assert.throws(() => mesureLecture(valeur), /IR_TEXTE_ATTENDU/)
  }
  assert.throws(() => decoderLecture('{'), /IR_JSON_INVALIDE/)
  assert.throws(() => mesureLecture('{'), /IR_JSON_INVALIDE/)
  assert.throws(() => decoderLecture('{é', 2), /IR_POOL_HORS_BORNE/)
  assert.throws(() => mesureLecture('{é', 2), /IR_POOL_HORS_BORNE/)
  assert.throws(() => decoderLecture('{}'), /IR_FORMAT_INVALIDE/)
  assert.throws(() => decoderLecture(faux([[8, []]])), /IR_NOEUD_INVALIDE/)
  assert.throws(() => decoderLecture(faux([[0, 'x'], [2, [['x', 0], ['x', 0]]]])), /IR_PROPRIETE_INVALIDE/)
  const cycle = {}; cycle.soi = cycle
  assert.throws(() => encoderLecture(cycle), /IR_CYCLE/)
  let hooks = 0
  assert.throws(() => encoderLecture({ get x() { hooks++; return 1 } }), /IR_DOMAINE_JSON/)
  assert.throws(() => encoderLecture({ toJSON() { hooks++; return 1 } }), /IR_DOMAINE_JSON/)
  assert.equal(hooks, 0)
  for (const prototype of [Object.prototype, Array.prototype]) {
    for (const descripteur of [{ get() { hooks++; throw new Error('hook') } }, { value() { hooks++; return [] } }]) {
      const avant = Object.getOwnPropertyDescriptor(prototype, 'toJSON')
      try {
        Object.defineProperty(prototype, 'toJSON', { configurable: true, ...descripteur })
        for (const racine of [null, 1, {}, []]) assert.throws(() => encoderLecture(racine), /IR_DOMAINE_JSON/)
        assert.equal(hooks, 0)
      } finally {
        if (avant) Object.defineProperty(prototype, 'toJSON', avant)
        else delete prototype.toJSON
      }
    }
  }
})

// #2586
test('IR compacte : clés propres inertes et membre toJSON opaque auto-ingéré', () => {
  const brut = tableTotale(['__proto__', 'constructor', 'toString', 'toJSON'], (nom) => ({ k: 'lit', v: nom }))
  assert.deepEqual(Object.keys(brut), ['__proto__', 'constructor', 'toString', 'toJSON'])
  assert.equal(Object.getPrototypeOf(brut), Object.prototype)
  const lu = decoderLecture(encoderLecture(brut))
  assert.deepEqual(lu, brut)
  assert.equal(Object.getPrototypeOf(lu), Object.prototype)
  for (const nom of Object.keys(brut)) assert.equal(Object.hasOwn(lu, nom), true)
  assert.deepEqual(decoderLecture(encoderLecture({ toJSON: undefined })), {})
  const texte = "readFileSync({toJSON(){throw new Error('jamais')}, chemin:'src/a'}.chemin)"
  const { sourceFile } = analyserTexte({ rel: 'banc.mjs', text: texte })
  const lecteur = lecteurDExpressions('banc.mjs', sourceFile)
  const expression = lecteur.expr(sourceFile.statements[0].expression.arguments[0])
  assert.deepEqual(expression.de.v.toJSON, { k: 'non', raison: 'membre opaque toJSON' })
  assert.deepEqual(decoderLecture(encoderLecture(expression)), expression)
  for (const [rel, source] of [['banc.mjs', texte], ['scripts/guards/lib/racinesBalayees.test.mjs', readFileSync(fileURLToPath(import.meta.url), 'utf8')]]) {
    const lecture = lire(rel, source)
    const decodee = decoderLecture(encoderLecture(lecture))
    assert.deepEqual(decodee, lecture)
    const sites = (valeur) => evaluateurDeLecture(valeur).sitesDe(rel)
    assert.deepEqual(sites(decodee), sites(lecture))
  }
  assert.equal(Object.hasOwn(Object.prototype, 'chemin'), false)
})

// #2586
test('IR compacte : frontière toJSON parcourue et omise sans effets', () => {
  let effets = 0
  const piege = () => { effets++; throw new Error('effet interdit') }
  const cycle = {}; cycle.soi = cycle
  const proxy = new Proxy({}, { get: piege, ownKeys: piege, getOwnPropertyDescriptor: piege, getPrototypeOf: piege })
  for (const valeur of [piege, proxy, Object.create({ externe: true }), cycle, 1n, Symbol('hostile')]) {
    for (const [cible, enumerable] of [[{}, true], [{}, false], [[], true], [[], false]]) {
      Object.defineProperty(cible, 'toJSON', { value: valeur, enumerable })
      assert.throws(() => encoderLecture(cible), /IR_DOMAINE_JSON|IR_CYCLE/)
      assert.equal(effets, 0)
    }
  }
  for (const valeur of [null, undefined, 1, { k: 'lit', v: 'inerte' }]) {
    for (const [cible, enumerable] of [[{}, false], [[], true], [[], false]]) {
      Object.defineProperty(cible, 'toJSON', { value: valeur, enumerable })
      assert.throws(() => encoderLecture(cible), /IR_DOMAINE_JSON/)
    }
  }
  for (const cible of [{}, []]) for (const enumerable of [true, false]) {
    Object.defineProperty(cible, 'toJSON', { configurable: true, enumerable, get: piege })
    assert.throws(() => encoderLecture(cible), /IR_DOMAINE_JSON/)
  }
  assert.equal(effets, 0)
})

test('API publique : le champ format additionnel reste sans effet', () => {
  const brut = lire('a.mjs', "readFileSync('src/a')")
  const attendu = evaluateurDeLecture(brut).sitesDe('a.mjs')
  let consultations = 0
  for (const lu of [Object.defineProperty({ ...brut }, 'format', { get() { consultations++; throw new Error('format') } }),
    new Proxy(brut, { get(cible, nom, receveur) { if (nom === 'format') { consultations++; throw new Error('format') } return Reflect.get(cible, nom, receveur) } }),
    { ...brut, format: 'lecture-ir-1' }]) {
    assert.deepEqual(evaluateurDeLecture(lu).sitesDe('a.mjs'), attendu)
  }
  assert.equal(consultations, 0)
})

// #2586
test('lectures certifiées : un décodage par certification, un noyau par lot que ses questions partagent, le reste refusé nommé', async () => {
  const stades = []
  const stade = (nom, module) => { stades.push([nom, module]) }
  let dag = { k: 'importe', spec: './x.mjs', nom: 'x' }
  for (let i = 0; i < 17; i++) dag = [dag, dag]
  const pool = encoderLecture({ sites: [], fonctions: {}, exports: {}, etoiles: [], lambdas: {}, dag })
  const a = certifierLecture('a.mjs', pool, stade)
  const illisible = certifierLecture('nul.mjs', null, stade)
  assert.equal(Object.isFrozen(illisible), true)
  assert.deepEqual(Reflect.ownKeys(illisible), [])
  assert.deepEqual(stades, [['décodage', 'a.mjs']])
  assert.equal(Object.isFrozen(a), true)
  assert.equal(Object.isFrozen(a.dag), true)
  assert.equal(a.dag[0], a.dag[1])
  const lot = (lectures) => evaluerLotDuDepot({ lectures, resolutions: [], lecteurs: [], questions: Array.from({ length: 3 }, () => ({ nature: 'sitesDe', f: 'a.mjs' })) }, stade)
  const premier = lot([['a.mjs', a]])
  assert.deepEqual(premier.map((r) => r.resultat), [[], [], []])
  premier[0].resultat.push('altéré')
  assert.deepEqual(lot([['a.mjs', a]]).map((r) => r.resultat), [[], [], []])
  assert.deepEqual(stades, [['décodage', 'a.mjs'], ['noyau', null], ['noyau', null]])
  const autreInstance = await import(new URL('./racines/encodage.mjs?autre-instance', import.meta.url).href)
  for (const [nom, etrangere] of [['décodée gelée', gelerLaConstante(decoderLecture(pool))], ['clone', structuredClone(a)],
    ['certifiée par une autre instance', autreInstance.certifierLecture('a.mjs', pool)]])
    assert.throws(() => lot([['a.mjs', etrangere]]), /^Error: SNAPSHOT_LECTURE_NON_CERTIFIEE:a\.mjs$/, nom)
  assert.throws(() => lot([['a.mjs', a], ['b.mjs', 'texte']]), /^Error: SNAPSHOT_LECTURE_NON_CERTIFIEE:b\.mjs$/)
  assert.throws(() => certifierLecture('x.mjs', encoderLecture('x')), /SNAPSHOT_LECTURE_NON_OBJET:x\.mjs/)
})

// #2586
test('lot fermé : une lecture certifiée n’entre que sous son module, et le domaine hors lectures se refuse nommé par forme', async (t) => {
  const c = certifierLecture('c.mjs', encoderLecture(lire('c.mjs', "import {readFileSync} from 'node:fs'; readFileSync('src')")))
  const question = { nature: 'sitesDe', f: 'c.mjs' }
  const lot = (entree) => evaluerLotDuDepot({ lectures: [['c.mjs', c]], resolutions: [['c.mjs', 'node:fs', null]], lecteurs: ['c.mjs'], questions: [question], ...entree })
  const avec = (tableau, propres) => Object.assign(tableau, propres)
  const iterant = (...valeurs) => ({ * [Symbol.iterator]() { yield* valeurs } })
  const natureAlternee = (seconde) => { let lue = 0; return { get nature() { return lue++ === 0 ? 'sitesDe' : seconde }, f: 'c.mjs' } }
  await t.test('nominal', () => assert.deepEqual(lot({}).map((r) => r.resultat.map((s) => s.valeurs)), [[[{ chemin: 'src' }]]]))
  await t.test('témoin d’illisibilité lu null sous son module', () => {
    const nul = certifierLecture('nul.mjs', null)
    assert.deepEqual(lot({ lectures: [['c.mjs', c], ['nul.mjs', nul]], questions: [{ nature: 'sitesDe', f: 'nul.mjs' }] }).map((r) => r.resultat), [[]])
  })
  for (const [nom, entree, erreur] of [
    ['c.mjs présentée b.mjs', () => ({ lectures: [['b.mjs', c]], questions: [{ nature: 'sitesDe', f: 'b.mjs' }] }), /^Error: SNAPSHOT_LECTURE_D_UN_AUTRE_MODULE:b\.mjs:c\.mjs$/],
    ['c.mjs aussi sous b.mjs', () => ({ lectures: [['c.mjs', c], ['b.mjs', c]] }), /^Error: SNAPSHOT_LECTURE_D_UN_AUTRE_MODULE:b\.mjs:c\.mjs$/],
    ['c.mjs présentée illisible (null)', () => ({ lectures: [['c.mjs', null]] }), /^Error: SNAPSHOT_LECTURE_NON_CERTIFIEE:c\.mjs$/],
    ['témoin d’illisibilité de nul.mjs présenté c.mjs', () => ({ lectures: [['c.mjs', certifierLecture('nul.mjs', null)]] }), /^Error: SNAPSHOT_LECTURE_D_UN_AUTRE_MODULE:c\.mjs:nul\.mjs$/],
    ['clé de lecture non chaîne', () => ({ lectures: [['c.mjs', c], [42, null]] }), /^Error: SNAPSHOT_LECTURE_MODULE_HORS_DOMAINE:1$/],
    ['D1 [c.mjs, null] avant [c.mjs, c]', () => ({ lectures: [['c.mjs', null], ['c.mjs', c]] }), /^Error: SNAPSHOT_LECTURE_NON_CERTIFIEE:c\.mjs$/],
    ['D2 [c.mjs, {}] avant [c.mjs, c]', () => ({ lectures: [['c.mjs', {}], ['c.mjs', c]] }), /^Error: SNAPSHOT_LECTURE_NON_CERTIFIEE:c\.mjs$/],
    ['D3 doublon avant une clé 42', () => ({ lectures: [['c.mjs', c], ['c.mjs', c], [42, c]] }), /^Error: SNAPSHOT_LECTURE_DUPLIQUEE:c\.mjs$/],
    ['lectures hors tableau', () => ({ lectures: new Map([['c.mjs', c]]) }), /^Error: SNAPSHOT_LECTURES_NON_TABLEAU$/],
    ['lecture à trois termes', () => ({ lectures: [['c.mjs', c, c]] }), /^Error: SNAPSHOT_LECTURE_NON_PAIRE:0$/],
    ['lecture en accesseur', () => ({ lectures: Object.defineProperty([], 0, { get: () => ['c.mjs', c], enumerable: true }) }), /^Error: SNAPSHOT_ACCESSEUR:lectures\[0\]$/],
    ['résolutions hors tableau', () => ({ resolutions: new Map() }), /^Error: SNAPSHOT_RESOLUTIONS_NON_TABLEAU$/],
    ['résolution à deux termes', () => ({ resolutions: [['c.mjs', 'node:fs']] }), /^Error: SNAPSHOT_RESOLUTION_NON_TRIPLET:0$/],
    ['résolution creuse', () => ({ resolutions: tableauCreux() }), /^Error: SNAPSHOT_RESOLUTION_NON_TRIPLET:0$/],
    ['module vide', () => ({ resolutions: [['', 'node:fs', null]] }), /^Error: SNAPSHOT_RESOLUTION_HORS_DOMAINE:0$/],
    ['spécificateur non chaîne', () => ({ resolutions: [['c.mjs', 1, null]] }), /^Error: SNAPSHOT_RESOLUTION_HORS_DOMAINE:0$/],
    ['cible non chaîne', () => ({ resolutions: [['c.mjs', 'node:fs', undefined]] }), /^Error: SNAPSHOT_RESOLUTION_HORS_DOMAINE:0$/],
    ['résolution dupliquée', () => ({ resolutions: [['c.mjs', 'node:fs', null], ['c.mjs', 'node:fs', 'fs.mjs']] }), /^Error: SNAPSHOT_RESOLUTION_DUPLIQUEE:\["c\.mjs","node:fs"\]$/],
    ['A3 résolutions à map propre', () => ({ resolutions: avec([['c.mjs', 'node:fs', null]], { map: () => [[JSON.stringify(['c.mjs', 'node:fs']), { pas: 'une chaîne' }]] }) }), /^Error: SNAPSHOT_RESOLUTIONS_NON_TABLEAU$/],
    ['résolution en accesseur', () => ({ resolutions: Object.defineProperty([], 0, { get: () => ['c.mjs', 'node:fs', null], enumerable: true }) }), /^Error: SNAPSHOT_ACCESSEUR:resolutions\[0\]$/],
    ['lecteurs hors tableau', () => ({ lecteurs: new Set(['c.mjs']) }), /^Error: SNAPSHOT_LECTEURS_NON_TABLEAU$/],
    ['lecteur non chaîne', () => ({ lecteurs: ['c.mjs', null] }), /^Error: SNAPSHOT_LECTEUR_HORS_DOMAINE:1$/],
    ['lecteur dupliqué', () => ({ lecteurs: ['c.mjs', 'c.mjs'] }), /^Error: SNAPSHOT_LECTEUR_DUPLIQUE:c\.mjs$/],
    ['A4 lecteurs à itérateur propre', () => ({ lecteurs: avec(['c.mjs'], { [Symbol.iterator]: iterant(42, 'c.mjs')[Symbol.iterator] }) }), /^Error: SNAPSHOT_LECTEURS_NON_TABLEAU$/],
    ['questions hors tableau', () => ({ questions: question }), /^Error: SNAPSHOT_QUESTIONS_NON_TABLEAU$/],
    ['A1 questions à itérateur propre', () => ({ questions: avec([question], { [Symbol.iterator]: iterant({ nature: 'tracer', f: 'c.mjs' })[Symbol.iterator] }) }), /^Error: SNAPSHOT_QUESTIONS_NON_TABLEAU$/],
    ['question nulle', () => ({ questions: [question, null] }), /^Error: SNAPSHOT_QUESTION_NON_OBJET:1$/],
    ['question en tableau', () => ({ questions: [['sitesDe', 'c.mjs']] }), /^Error: SNAPSHOT_QUESTION_NON_OBJET:0$/],
    ['question à clé de plus', () => ({ questions: [{ ...question, index: 0 }] }), /^Error: SNAPSHOT_QUESTION_CLES:0$/],
    ['question sans f', () => ({ questions: [{ nature: 'sitesDe' }] }), /^Error: SNAPSHOT_QUESTION_CLES:0$/],
    ['A5 question à clé symbole', () => ({ questions: [{ ...question, [Symbol('x')]: 1 }] }), /^Error: SNAPSHOT_QUESTION_CLES:0$/],
    ['nature inconnue', () => ({ questions: [question, { nature: 'siteDe', f: 'c.mjs' }] }), /^Error: SNAPSHOT_NATURE_INVALIDE:siteDe$/],
    ['nature 42', () => ({ questions: [{ nature: 42, f: 'c.mjs' }] }), /^Error: SNAPSHOT_NATURE_INVALIDE:42$/],
    ['A2 nature en accesseur', () => ({ questions: [natureAlternee('siteDe')] }), /^Error: SNAPSHOT_ACCESSEUR:questions\[0\]\.nature$/],
    ['nature hasOwnProperty en accesseur', () => ({ questions: [natureAlternee('hasOwnProperty')] }), /^Error: SNAPSHOT_ACCESSEUR:questions\[0\]\.nature$/],
    ['nature hasOwnProperty par itérateur propre', () => ({ questions: avec([question], { [Symbol.iterator]: iterant({ nature: 'hasOwnProperty', f: 'sitesDe' })[Symbol.iterator] }) }), /^Error: SNAPSHOT_QUESTIONS_NON_TABLEAU$/],
    ['f non chaîne', () => ({ questions: [{ nature: 'sitesDe', f: ['c.mjs'] }] }), /^Error: SNAPSHOT_QUESTION_F_HORS_DOMAINE:0$/],
  ]) await t.test(nom, () => assert.throws(() => lot(entree()), erreur))
  const pool = encoderLecture(lire('c.mjs', "import {readFileSync} from 'node:fs'; readFileSync('src')"))
  for (const [nom, module] of [['Symbol', Symbol('c.mjs')], ['nombre', 42], ['chaîne vide', '']])
    await t.test(`module de certifierLecture non chaîne (${nom})`, () => {
      for (const ir of [pool, null]) assert.throws(() => certifierLecture(module, ir), /^Error: SNAPSHOT_CERTIFICATION_MODULE_HORS_DOMAINE$/)
    })
})

// #2586
test('lot fermé : chaque question d’un lot rend le résultat de la question seule et au moins ses requêtes, sous-graphe partagé compris', () => {
  const sources = {
    'a.mjs': "import {base,f,boucle,lire} from './b.mjs'; import {autre} from './c.mjs'; readFileSync(base); readFileSync(f('x')); readFileSync(f('x')); readFileSync(autre); opaque(); readFileSync(null); ['src/a'].forEach(x=>readFileSync(x)); readFileSync(f()); readFileSync(boucle('src')); lire('docs/relais'); lire('docs/relais')",
    'b.mjs': "export const base='src'; export function f(x='d',...reste){return base+'/'+x} export function boucle(x){return boucle(x)} export function lire(x){readFileSync(x)}",
    'c.mjs': "export {fin as autre} from './d.mjs'",
    'd.mjs': "export const fin='docs/fin'",
    'e.mjs': "import {f,boucle,lire} from './b.mjs'; readFileSync(f('x')); readFileSync(boucle('docs')); lire('docs/relais'); lire('src/autre')",
    'vide.mjs': '', 'nul.mjs': null,
    'p.mjs': "import {racine} from './q.mjs'; readFileSync(racine())",
    'r.mjs': "import {racine} from './q.mjs'; readFileSync(racine())",
    'q.mjs': "import {base} from './s.mjs'; export function racine(){return base+'/partage'}",
    's.mjs': "export const base='src'",
  }
  const lectures = new Map(Object.entries(sources).map(([f, texte]) => [f, texte === null ? null : lire(f, texte)]))
  const resolutions = [['a.mjs', './b.mjs', 'b.mjs'], ['a.mjs', './c.mjs', 'c.mjs'], ['c.mjs', './d.mjs', 'd.mjs'], ['e.mjs', './b.mjs', 'b.mjs'],
    ['p.mjs', './q.mjs', 'q.mjs'], ['r.mjs', './q.mjs', 'q.mjs'], ['q.mjs', './s.mjs', 's.mjs']]
  const entree = { lectures: [...lectures].map(([f, lu]) => [f, certifierLecture(f, lu === null ? null : encoderLecture(lu))]), resolutions, lecteurs: [...lectures.keys()] }
  const questions = [{ nature: 'sitesDe', f: 'a.mjs' }, { nature: 'sitesDe', f: 'vide.mjs' }, { nature: 'sitesDe', f: 'nul.mjs' }, { nature: 'relaisExportes', f: 'b.mjs' },
    { nature: 'sitesDe', f: 'e.mjs' }, { nature: 'sitesDe', f: 'a.mjs' }, { nature: 'relaisExportes', f: 'a.mjs' }, { nature: 'relaisExportes', f: 'e.mjs' },
    { nature: 'sitesDe', f: 'p.mjs' }, { nature: 'sitesDe', f: 'r.mjs' }]
  const seule = (question) => evaluerLotDuDepot({ ...entree, questions: [question] })[0]
  const attendu = questions.map(seule)
  assert.ok(attendu[0].resultat.length > 1 && attendu[4].resultat.length > 1)
  for (const i of [8, 9]) {
    assert.deepEqual(attendu[i].resultat.filter((s) => !s.relais).map((s) => s.valeurs), [[{ chemin: 'src/partage' }]])
    for (const requete of [['lecture', 's.mjs'], ['cible', 'q.mjs', './s.mjs']]) assert.ok(attendu[i].requetes.includes(JSON.stringify(requete)), JSON.stringify(requete))
  }
  const couvre = (rendu, seul, contexte) => {
    assert.deepEqual({ nature: rendu.nature, f: rendu.f, resultat: rendu.resultat }, { nature: seul.nature, f: seul.f, resultat: seul.resultat }, contexte)
    const duLot = new Set(rendu.requetes)
    assert.deepEqual(seul.requetes.filter((r) => !duLot.has(r)), [], `requêtes perdues : ${contexte}`)
  }
  for (const ordre of [questions.map((_, i) => i), questions.map((_, i) => questions.length - 1 - i), [4, 0, 7, 3, 9, 5, 6, 1, 2, 8]]) {
    const rendus = evaluerLotDuDepot({ ...entree, questions: ordre.map((i) => questions[i]) })
    assert.equal(rendus.length, ordre.length)
    ordre.forEach((i, k) => couvre(rendus[k], attendu[i], `${JSON.stringify(ordre)} ${questions[i].nature}:${questions[i].f}`))
  }
  const noyaux = []
  const rendus = evaluerLotDuDepot({ ...entree, questions }, (nom) => noyaux.push(nom), 0)
  assert.ok(noyaux.filter((nom) => nom === 'noyau').length > 1, 'un noyau neuf passé `retoursParNoyau`')
  rendus.forEach((rendu, i) => couvre(rendu, attendu[i], `noyaux renouvelés ${questions[i].nature}:${questions[i].f}`))
  const augmente = structuredClone(lectures.get('a.mjs'))
  augmente.sites.push(structuredClone(augmente.sites[1]))
  const [renduPlusUn] = evaluerLotDuDepot({ ...entree, lectures: entree.lectures.map(([f, lu]) => [f, f === 'a.mjs' ? certifierLecture(f, encoderLecture(augmente)) : lu]), questions: [questions[0]] })
  couvre({ ...renduPlusUn, resultat: renduPlusUn.resultat.slice(0, -1) }, attendu[0], 'site dupliqué')
  assert.deepEqual(renduPlusUn.resultat.at(-1), attendu[0].resultat[1])
  assert.throws(() => evaluerLotDuDepot({ ...entree, questions: [{ nature: 'sitesDe', f: 'absent.mjs' }] }), /QUESTION_DU_LOT:sitesDe:absent.mjs:SNAPSHOT_QUESTION_ABSENTE:lecture/)
})

test('lot fermé : résultats et requêtes, imports transitifs, étoiles, options, captures et récursions', () => {
  const sources = {
    'a.mjs': "import {readFileSync,readdirSync} from 'node:fs'; import {choisir,base,boucle} from './b.mjs'; import {absent} from './absent.mjs'; const f=(x='a',...suite)=>base+'/'+x; if(choisir(true)) readFileSync(f()); if(choisir(false)) readFileSync(f('b')); readdirSync('src',{withFileTypes:true}).map(x=>readFileSync('src/'+x.name)); readFileSync(absent); readFileSync(boucle('src'))",
    'b.mjs': "export * from './c.mjs'; export * from './vide.mjs'",
    'c.mjs': "export function choisir(x){return x} export const base='src'; export function boucle(x){return boucle(x)}",
    'vide.mjs': 'export const autre=1',
    'absent.mjs': null,
  }
  const lectures = Object.entries(sources).map(([f, t]) => [f, t === null ? null : lire(f, t)])
  const resolutions = []
  for (const [f, lu] of lectures) {
    const specs = new Set(lu?.etoiles ?? [])
    const visiter = (v) => {
      if (!v || typeof v !== 'object') return
      if (v.k === 'importe') specs.add(v.spec)
      for (const e of Object.values(v)) visiter(e)
    }
    visiter(lu)
    for (const spec of specs) resolutions.push([f, spec, spec.startsWith('.') ? posix.join(posix.dirname(f), spec) : null])
  }
  for (const lecteurs of [Object.keys(sources), ['a.mjs'], []]) {
    const questions = Object.keys(sources).flatMap((f) => ['sitesDe', 'relaisExportes'].map((nature) => ({ nature, f })))
    const entree = { lectures: lectures.map(([f, lu]) => [f, lu === null ? null : encoderLecture(lu)]), resolutions, lecteurs, questions }
    const attendu = questions.map(({ nature, f }) => {
      const ev = evaluateurDuDepot({ lecture: (g) => new Map(lectures).get(g) ?? null,
        cible: (g, s) => resolutions.find(([h, spec]) => h === g && spec === s)?.[2] ?? null,
        peutLire: (g) => lecteurs.includes(g) })
      const { resultat, requetes } = ev.tracer(() => ev[nature](f))
      return { nature, f, resultat, requetes: [...requetes].sort() }
    })
    const certifiee = { ...entree, lectures: entree.lectures.map(([f, pool]) => [f, certifierLecture(f, pool)]) }
    const resultat = evaluerLotDuDepot(certifiee)
    assert.deepEqual(resultat.map((r) => ({ ...r, requetes: r.requetes.sort() })), attendu)
    assert.match(JSON.stringify(resultat), /cycle d'appels/)
    resultat[0].resultat.length = 0
    resultat[0].requetes.length = 0
    assert.deepEqual(evaluerLotDuDepot(certifiee).map((r) => ({ ...r, requetes: r.requetes.sort() })), attendu)
  }
  const incomplet = { lectures: [['a.mjs', encoderLecture(lire('a.mjs', "import {x} from './b.mjs'; readFileSync(x)"))]], resolutions: [], lecteurs: ['a.mjs'], questions: [{ nature: 'sitesDe', f: 'a.mjs' }] }
  assert.throws(() => evaluerLot(incomplet), /QUESTION_DU_LOT:sitesDe:a.mjs:SNAPSHOT_QUESTION_ABSENTE:cible/)
  incomplet.resolutions.push(['a.mjs', './b.mjs', 'b.mjs'])
  assert.throws(() => evaluerLot(incomplet), /SNAPSHOT_QUESTION_ABSENTE:lecture:b.mjs/)
  incomplet.lectures.push(['b.mjs', null])
  assert.doesNotThrow(() => evaluerLot(incomplet))
  const forge = decoderLecture(incomplet.lectures[0][1])
  forge.exports.forge = { k: 'lie', de: { k: 'lit', v: 'src' }, ctx: { f: 'exterieur.mjs' } }
  assert.throws(() => certifierLecture('a.mjs', encoderLecture(forge)), /SNAPSHOT_IR_NON_PRODUCTEUR:a\.mjs/)
  gelerLaConstante(forge)
  assert.throws(() => evaluerLotDuDepot({ ...incomplet, lectures: [['a.mjs', forge], ['b.mjs', null]] }), /^Error: SNAPSHOT_LECTURE_NON_CERTIFIEE:a\.mjs$/)
})

test('clés privées : partitions, références locales numériques, trois rôles, DAG et association avant clé', () => {
  const c = clesDuDepot(true)
  const vide = []
  assert.deepEqual(c.uniques(vide), [])
  assert.notEqual(c.uniques(vide), vide)
  assert.notEqual(c.uniques(vide), c.uniques(vide))
  const feuille = { texte: 'src/partage' }
  const composite = { gauche: [feuille], droite: [feuille] }
  const singleton = [composite]
  const seul = c.uniques(singleton)
  assert.equal(seul.length, 1)
  assert.equal(seul[0], composite)
  assert.notEqual(seul, singleton)
  assert.notEqual(seul, c.uniques(singleton))
  assert.doesNotThrow(() => c.formesDesArguments.set(composite, {}))
  assert.doesNotThrow(() => c.formesDesArguments.set(feuille, {}))
  const premier = { objet: { a: [{ texte: 'src/a' }] } }
  const dernier = { objet: { a: [{ texte: 'src/a' }] } }
  const autre = { objet: { a: [{ texte: 'src/b' }] } }
  const plusieurs = c.uniques([premier, autre, dernier])
  assert.equal(plusieurs.length, 2)
  assert.equal(plusieurs[0], dernier)
  assert.equal(plusieurs[1], autre)
  const sentinelle = new Error('singleton-ouvert-sentinelle')
  const piege = { objet: { get enfant() { throw sentinelle } } }
  const ouvert = clesDuDepot()
  assert.throws(() => ouvert.uniques([piege]), (erreur) => erreur === sentinelle)
  const cle = (v) => c.cleDe({ objet: v })
  const partage = { x: 'a' }
  assert.equal(cle([partage, partage]), cle([{ x: 'a' }, { x: 'a' }]))
  assert.notEqual(cle([partage]), cle([{ x: 'b' }]))
  assert.equal(cle([{ avant: 1 }, partage]), cle([{ avant: 1 }, { x: 'a' }]))
  const args = [[{ texte: 'src' }]]
  const groupe = c.cleDesArgs(args)
  assert.notEqual(cle(args), groupe)
  assert.equal(c.cleDesArgs([[{ texte: 'src' }]]), groupe)
  assert.equal(c.cleDesArgs([args]), c.cleDesArgs([[[{ texte: 'src' }]]]))
  const tardif = []
  cle(tardif)
  assert.throws(() => c.formesDesArguments.set(tardif, {}), /FORME_PRIVEE_ASSOCIEE_APRES_CLE/)
  const argumentTardif = [{ texte: 'src/tardif' }]
  const groupeTardif = [argumentTardif]
  c.cleDesArgs(groupeTardif)
  assert.throws(() => c.formesDesArguments.set(argumentTardif, {}), /FORME_PRIVEE_ASSOCIEE_APRES_CLE/)
  assert.throws(() => c.formesDesArguments.set(groupeTardif, {}), /FORME_PRIVEE_ASSOCIEE_APRES_CLE/)
})

test('tracer : un mémo de lectures chaud rend les requêtes de son calcul, rappel lié compris, ouvert et en lot', () => {
  const sources = {
    'a.mjs': "import {appel} from './b.mjs'; import {lireD} from './d.mjs'; import {RACINE} from './f.mjs'; appel((p) => lireD(RACINE))",
    'b.mjs': "export function appel(lecteur){return lecteur('x')}",
    'd.mjs': "import {scanner} from './e.mjs'; export function lireD(p){return scanner(p)}",
    'e.mjs': "import {readFileSync} from 'node:fs'; export function scanner(p){return readFileSync(p)}",
    'f.mjs': "export const RACINE = 'donnees'" }
  const resolutions = [['a.mjs', './b.mjs', 'b.mjs'], ['a.mjs', './d.mjs', 'd.mjs'], ['a.mjs', './f.mjs', 'f.mjs'], ['d.mjs', './e.mjs', 'e.mjs']]
  const lus = new Map(Object.entries(sources).map(([f, texte]) => [f, lire(f, texte)]))
  const cibles = new Map(resolutions.map(([f, spec, cible]) => [`${f}|${spec}`, cible]))
  const ouvertes = []
  const ev = evaluateurDuDepot({ lecture: (f) => { ouvertes.push(f); return lus.get(f) ?? null }, cible: (f, spec) => cibles.get(`${f}|${spec}`) ?? null })
  const passe = () => {
    ouvertes.length = 0
    const { resultat, requetes } = ev.tracer(() => ev.sitesDe('a.mjs'))
    return { resultat, requetes: [...requetes].sort(), ouvertes: [...new Set(ouvertes)] }
  }
  const froid = passe()
  const chaud = passe()
  assert.deepEqual(froid.resultat.map((s) => s.valeurs), [[{ chemin: 'donnees' }]])
  assert.ok(froid.requetes.includes('["lecture","f.mjs"]'))
  assert.equal(chaud.ouvertes.includes('f.mjs'), false, 'f.mjs n’est lu que par le calcul de lecturesDe(b.appel, args)')
  assert.deepEqual({ resultat: chaud.resultat, requetes: chaud.requetes }, { resultat: froid.resultat, requetes: froid.requetes })
  const question = { nature: 'sitesDe', f: 'a.mjs' }
  const [lotFroid, lotChaud] = evaluerLot({ lectures: [...lus].map(([f, lu]) => [f, encoderLecture(lu)]), resolutions,
    lecteurs: Object.keys(sources), questions: [question, question] })
  assert.deepEqual({ resultat: lotFroid.resultat, requetes: [...lotFroid.requetes].sort() }, { resultat: froid.resultat, requetes: froid.requetes })
  assert.deepEqual({ ...lotChaud, requetes: [...lotChaud.requetes].sort() }, { ...lotFroid, requetes: [...lotFroid.requetes].sort() })
})
