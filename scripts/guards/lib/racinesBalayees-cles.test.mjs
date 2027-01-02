// Les clés de l'évaluateur : politique BOOL, clés P, lexique lambda et preuves scalaires.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { spawnBorne } from './processusBorne.mjs'
import { rmSync, mkdtempSync } from 'node:fs'
import { parUnitesDeCode } from './lister.mjs'
import { analyserTexte } from './dialecte.mjs'
import { evaluateurDuDepot, evaluer } from './racinesBalayees.mjs'
import { lecteurDExpressions } from './racines/expressions.mjs'
import { encoderLecture } from './racines/encodage.mjs'
import { gelerLaConstante, gelerProfond } from '../../../src/lib/gelerProfond.ts'
import { tableTotale } from '../../../src/lib/tableTotale.ts'
import {
  lire,
  evaluerLot,
  clesDuDepot,
  tableauCreux,
  evaluateurDeLecture,
  depotDe,
  parLesDeuxRegimes,
  booleenDe,
  cleFroide,
  racinesDe,
} from './racinesBalayeesDeBanc.mjs'

test('politique BOOL : IR sérialisé gelé, captures, défauts, rest et cycles gardent résultats et dépendances', () => {
  const sources = {
    'a.mjs': "import {readFileSync} from 'node:fs'; import {choisir} from './b.mjs'; const base='src'; const f=(x='a',...suite)=>base+'/'+x; if(choisir(true)) readFileSync(f()); if(choisir(false)) readFileSync(f('b')); readFileSync(f('c',1))",
    'b.mjs': 'export function choisir(x) { return x } export const cycle=cycle',
  }
  const ir = Object.fromEntries(Object.entries(sources).map(([f, t]) => {
    const lu = JSON.parse(JSON.stringify(lire(f, t)))
    gelerProfond(lu)
    return [f, lu]
  }))
  const depot = { ...depotDe(sources), lecture: (f) => ir[f] ?? null }
  const ev = evaluateurDuDepot(depot)
  assert.deepEqual(ev.valeurs({ k: 'garde', condition: { k: 'booleen', v: false }, attendu: true,
    de: { k: 'lit', v: 'src/interdit' } }, { f: 'a.mjs', env: null }), [])
  assert.ok(ev.valeurs({ k: 'importe', spec: './b.mjs', nom: 'cycle' }, { f: 'a.mjs', env: null }).every((v) => 'non' in v))
  const rendus = parLesDeuxRegimes(sources, ['a.mjs', 'b.mjs', 'b.mjs', 'a.mjs'].map((f) => ({ nature: 'sitesDe', f })), depot)
  assert.deepEqual([rendus[2], rendus[3]], [rendus[1], rendus[0]])
  assert.ok(rendus[0].resultat.length > 0)
})

// #2586
test('politique BOOL du driver : branches, captures ultimes et dépendances transitives', () => {
  const sources = {
    'a.mjs': "import {choisir,liste,fabrique,boucle} from './b.mjs'; readFileSync(choisir()); readFileSync(choisir(true)); readFileSync(choisir(inconnu())); readFileSync(liste(true,'docs/rest').map(String)); const oui=fabrique(true); const non=fabrique(false); readFileSync(oui()); readFileSync(non()); readFileSync(boucle(false))",
    'b.mjs': "export * from './c.mjs'",
    'c.mjs': "import {positif,negatif} from './d.mjs'; export function choisir(flag=false){if(flag)return positif;return negatif}; export function liste(flag=false,...xs){if(flag)return xs;return ['src/defaut']}; export function fabrique(flag){return (nom='a')=>flag?'docs/capture':'src/capture'}; export function boucle(flag){return boucle(!flag)}",
    'd.mjs': "export const positif='docs/vrai';export const negatif='src/faux'",
  }
  const lectures = new Map(Object.entries(sources).map(([f, texte]) => [f, lire(f, texte)]))
  const resolutions = [['a.mjs', './b.mjs', 'b.mjs'], ['b.mjs', './c.mjs', 'c.mjs'], ['c.mjs', './d.mjs', 'd.mjs']]
  const acces = { lecture: (f) => lectures.get(f) ?? null, cible: (f, spec) => resolutions.find(([g, s]) => f === g && spec === s)?.[2] ?? null,
    peutLire: (f) => lectures.has(f) }
  const questions = [{ nature: 'sitesDe', f: 'a.mjs' }]
  const entree = { lectures: [...lectures].map(([f, lu]) => [f, encoderLecture(lu)]), resolutions, lecteurs: [...lectures.keys()], questions }
  const [ferme] = evaluerLot(entree)
  const ev = evaluateurDuDepot(acces)
  const publicVu = ev.tracer(() => ev.sitesDe('a.mjs'))
  assert.deepEqual(ferme.resultat, publicVu.resultat)
  assert.deepEqual([...ferme.requetes].sort(), [...publicVu.requetes].sort())
  const racines = ferme.resultat.filter((s) => !s.relais).map((s) => s.valeurs)
  assert.deepEqual(racines.slice(0, 6), [[{ chemin: 'src/faux' }], [{ chemin: 'docs/vrai' }],
    [{ chemin: 'docs/vrai' }, { chemin: 'src/faux' }], [{ chemin: 'docs/rest' }],
    [{ chemin: 'docs/capture' }], [{ chemin: 'src/capture' }]])
  assert.match(JSON.stringify(racines.at(-1)), /cycle d'appels/)
  for (const f of ['b.mjs', 'c.mjs', 'd.mjs']) assert.ok(ferme.requetes.includes(JSON.stringify(['lecture', f])), f)
  for (const nom of ['positif', 'negatif']) {
    const variante = { ...entree, lectures: entree.lectures.map(([f, pool]) => [f, f === 'd.mjs'
      ? encoderLecture(lire(f, sources[f].replace(nom === 'positif' ? 'docs/vrai' : 'src/faux', 'docs/neuf'))) : pool]) }
    const [rendu] = evaluerLot(variante)
    assert.ok(rendu.resultat.some((s) => s.valeurs.some((v) => v.chemin === 'docs/neuf')), nom)
    assert.notDeepEqual(rendu.resultat, ferme.resultat)
  }
})

// #2586
test('politique BOOL du driver : au plus un prédicat par garde d’une condition partagée, un calcul de retour par fonction et par lot', () => {
  const lu = lire('a.mjs', "import {base} from './c.mjs'; readFileSync('src'); readFileSync(base()); readFileSync(base())")
  const condition = { k: 'importe', spec: './b.mjs', nom: 'oui' }
  lu.sites[0].args[0] = { k: 'union', v: Array.from({ length: 16 }, (_, i) => ({ k: 'garde', condition,
    attendu: true, de: { k: 'lit', v: `src/${i}` } })) }
  const entree = { lectures: [['a.mjs', encoderLecture(lu)], ['b.mjs', encoderLecture(lire('b.mjs', 'export const oui=true'))],
    ['c.mjs', encoderLecture(lire('c.mjs', "export function base(){return 'docs'}"))]],
  resolutions: [['a.mjs', './b.mjs', 'b.mjs'], ['a.mjs', './c.mjs', 'c.mjs']], lecteurs: ['a.mjs', 'b.mjs', 'c.mjs'], questions: [{ nature: 'sitesDe', f: 'a.mjs' }] }
  const stades = []
  const [rendu] = evaluerLot(entree, (nom, module) => { stades.push([nom, module]) })
  assert.deepEqual(rendu.resultat.map((s) => s.valeurs), [Array.from({ length: 16 }, (_, i) => ({ chemin: `src/${i}` })), [{ chemin: 'docs' }], [{ chemin: 'docs' }]])
  assert.ok(rendu.requetes.includes(JSON.stringify(['lecture', 'b.mjs'])))
  const compte = (nom, module) => stades.filter(([n, m]) => n === nom && m === module).length
  const predicats = compte('prédicat', 'a.mjs')
  assert.ok(predicats >= 1 && predicats <= 16, `${predicats} prédicats`)
  assert.deepEqual([compte('noyau', null), compte('retour', 'c.mjs'), stades.length], [1, 1, 2 + predicats])
})

// #2586
test('clés P : texte des clés fermées égal à la clé ouverte, restitution, formes et coupes', () => {
  const textuel = clesDuDepot()
  const structurel = clesDuDepot(true)
  const textes = new Map()
  const cellules = new Map()
  const verifier = (v, args = false) => {
    const avant = args ? textuel.cleDesArgs(v) : textuel.cleDe(v)
    const apres = args ? structurel.cleDesArgs(v) : structurel.cleDe(v)
    assert.equal(structurel.texteDeCle(apres), avant)
    if (textes.has(avant)) assert.equal(apres, textes.get(avant))
    if (cellules.has(apres)) assert.equal(avant, cellules.get(apres))
    textes.set(avant, apres)
    cellules.set(apres, avant)
    return apres
  }
  for (const v of [{ texte: 'a' }, { scalaire: '1' }, { booleen: false }, { non: 'a' }, { fragment: { texte: 'a' } }]) verifier(v)
  let seed = 2586
  const nombre = (n) => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed % n }
  for (let i = 0; i < 2000; i++) {
    const objets = Array.from({ length: 1 + nombre(6) }, () => nombre(2) ? {} : [])
    for (const [k, objet] of objets.entries()) for (let j = 0, n = nombre(4); j < n; j++) {
      const v = nombre(3) && k + 1 < objets.length ? objets[k + 1 + nombre(objets.length - k - 1)] : nombre(7)
      if (Array.isArray(objet)) objet.push(v)
      else objet[`champ${j}`] = v
    }
    verifier({ objet: objets[0], ctx: { f: 'banc.mjs', env: null } })
  }
  const forme = (as, e, ctx) => {
    textuel.formesDesArguments.set(as, { e, ctx })
    structurel.formesDesArguments.set(as, { e, ctx })
  }
  const a = [{ texte: 'src/a' }]
  forme(a, { k: 'param', fn: 'f', index: 0, nom: 'd' }, { f: 'banc.mjs', env: { fn: 'f', args: [[{ texte: 'docs/b' }]] } })
  verifier({ poignee: a })
  verifier([a], true)
  const capture = verifier({ objet: { nom: { k: 'lit', v: 'src/a' } }, ctx: { f: 'banc.mjs', env: null } })
  const compose = structurel.composerCle('retour banc.mjs#f(', capture, ')')
  assert.equal(structurel.texteDeCle(compose), `retour banc.mjs#f(${structurel.texteDeCle(capture)})`)
  assert.notEqual(structurel.composerCle('retour banc.mjs#g(', capture, ')'), compose)
  const source = { objet: { v: { k: 'lit', v: 'src/a' } }, ctx: { f: 'banc.mjs', env: null } }
  const instantane = structurel.cleDe(source)
  const octets = structurel.texteDeCle(instantane)
  Object.defineProperty(source.objet, 'v', { get() { throw new Error('SOURCE_RELECTURE') } })
  assert.equal(structurel.texteDeCle(instantane), octets)
  const propre = Object.fromEntries([['toJSON', { k: 'lit', v: 'inoffensif' }], ['__proto__', { k: 'lit', v: 'src/a' }]])
  verifier({ objet: propre, ctx: { f: 'banc.mjs', env: null } })
})

// #2586
test('dictionnaires Source : noms propres froids et JSON chauds, prototype explicite conservateur', () => {
  for (const nom of ['__proto__', 'constructor', 'toString', 'toJSON']) {
    const texte = `export function ${nom}(x){readFileSync(x);return x};const base='src/a';readFileSync({${nom}:base}.${nom});${nom}('src/b')`
    const lu = lire('banc.mjs', texte)
    assert.equal(Object.hasOwn(lu.fonctions, nom), true)
    assert.equal(Object.hasOwn(lu.exports, nom), true)
    for (const lecture of [lu, JSON.parse(JSON.stringify(lu))]) {
      const ev = evaluateurDeLecture(lecture)
      const champ = lecture.sites.find((s) => s.args[0]?.k === 'champ').args[0]
      assert.equal(Object.hasOwn(champ.de.v, nom), nom !== '__proto__')
      const champLu = ev.valeurs(champ, { f: 'banc.mjs', env: null })
      if (nom === '__proto__') assert.match(champLu[0].non, /prototype explicite/)
      else assert.deepEqual(champLu, [{ texte: 'src/a' }])
      for (const absent of ['constructor', 'toString', 'toJSON', '__proto__'])
        assert.deepEqual(ev.valeurs({ k: 'champ', de: { k: 'objet', v: {} }, nom: absent, texte: absent }, { f: 'banc.mjs', env: null }), [{ absent: true }])
      assert.deepEqual(ev.valeurs({ k: 'appel', cible: { k: 'fn', id: nom }, args: [{ k: 'lit', v: 'src/a' }] }, { f: 'banc.mjs', env: null }), [{ texte: 'src/a' }])
      for (const absent of ['constructor', 'toString', 'toJSON', '__proto__'].filter((x) => x !== nom))
        assert.deepEqual(ev.valeurs({ k: 'appel', cible: { k: 'fn', id: absent }, args: [] }, { f: 'banc.mjs', env: null }), [{ non: `fonction ${absent} illisible` }])
    }
  }
  const shorthand = lire('banc.mjs', "const __proto__='src/a';readFileSync({__proto__}.__proto__)")
  assert.equal(Object.hasOwn(shorthand.sites[0].args[0].de.v, '__proto__'), true)
  for (const lecture of [shorthand, JSON.parse(JSON.stringify(shorthand))]) {
    const ev = evaluateurDeLecture(lecture)
    assert.deepEqual(ev.sitesDe('banc.mjs')[0].valeurs, [{ chemin: 'src/a' }])
  }
  const prototype = lire('banc.mjs', "readFileSync({__proto__:{fichier:'src/a'}}.fichier)")
  for (const lecture of [prototype, JSON.parse(JSON.stringify(prototype))]) {
    const ev = evaluateurDeLecture(lecture)
    assert.match(ev.sitesDe('banc.mjs')[0].valeurs[0].non, /prototype explicite/)
  }
})

// #2586
test('clés strictes textuelles : formes indépendantes, dépendances négatives et mémo égal à la clé froide', () => {
  const p = clesDuDepot()
  const cache = new WeakMap()
  const mode = 'strict'
  const cle = (x) => p.cle(x, mode, cache)
  const feuille = Object.freeze([])
  const racine = Object.freeze({ feuille })
  const original = cle(racine)
  assert.equal(original, cleFroide(racine, mode))
  for (let i = 0; i < 200; i++) {
    p.formesDesArguments.set([], { e: { k: 'lit', v: i }, ctx: { f: 'banc.mjs', env: { args: [] } } })
    assert.equal(cle(racine), original)
  }
  const forme = { e: { k: 'lit', v: 'a' }, ctx: { f: 'banc.mjs', env: { args: [] } } }
  p.formesDesArguments.set(feuille, forme)
  const avecForme = cle(racine)
  assert.notEqual(avecForme, original)
  assert.equal(avecForme, cleFroide(racine, mode, [[feuille, forme]]))
  forme.e.v = 'b'
  p.formesDesArguments.set(feuille, forme)
  assert.notEqual(cle(racine), avecForme)
  assert.equal(cle(racine), cleFroide(racine, mode, [[feuille, forme]]))
  p.formesDesArguments.delete(feuille)
  assert.equal(cle(racine), original)
  const enfant = { v: 'a' }
  const parent = Object.freeze({ enfant })
  const avant = cle(parent)
  enfant.v = 'b'
  assert.notEqual(cle(parent), avant)
  assert.equal(cle(parent), cleFroide(parent, mode))
})

// #2586
test('clés P : invalidation des ancêtres par la forme, formes gelées et copies gelées égales', () => {
  const p = clesDuDepot()
  const cache = new WeakMap()
  const mode = 'cellules'
  const cle = (x, memo = cache) => p.cle(x, mode, memo)
  const texte = (x) => p.texteDeCle(cle(x))
  const feuille = Object.freeze([Object.freeze({ texte: 'src/a' })])
  const racine = Object.freeze({ feuille })
  const original = cle(racine)
  assert.equal(cle(racine), original)
  assert.equal(p.texteDeCle(original), cleFroide(racine, mode))
  assert.equal(cle(original, null), original)
  const forme = { e: { k: 'param', fn: 'f', index: 0, nom: 'd' }, ctx: { f: 'banc.mjs', env: null } }
  p.formesDesArguments.set(feuille, forme)
  const avecForme = cle(racine)
  assert.notEqual(avecForme, original)
  assert.equal(texte(racine), cleFroide(racine, mode, [[feuille, forme]]))
  forme.ctx.f = 'autre.mjs'
  assert.notEqual(cle(racine), avecForme)
  assert.equal(texte(racine), cleFroide(racine, mode, [[feuille, forme]]))
  const formeGelee = gelerLaConstante({ e: { k: 'param', fn: 'f', index: 0, nom: 'd' }, ctx: { f: 'banc.mjs', env: null } })
  p.formesDesArguments.set(feuille, formeGelee)
  for (let i = 0; i < 3; i++) assert.equal(texte(racine), cleFroide(racine, mode, [[feuille, formeGelee]]), String(i))
  p.formesDesArguments.delete(feuille)
  assert.equal(cle(racine), original)
  for (let i = 0; i < 100; i++) assert.equal(cle(gelerLaConstante(structuredClone(racine)), null), original)
  const distinctes = new Set(Array.from({ length: 10 }, (_, i) => cle(gelerLaConstante({ feuille: [{ texte: `src/${i}` }] }), null)))
  assert.equal(distinctes.size, 10)
  assert.equal(distinctes.has(original), false)
})

// #2586
test('clés P : sorties et requêtes froides-chaudes, imports, coupes, lambdas et provenance', () => {
  const cas = [
    { 'a.mjs': "export function lire(x='src/a',...suite){readFileSync(x);for(const y of suite)readFileSync(y);return x}", 'b.mjs': "import {lire} from './a.mjs';lire();lire('docs/a','src/b');readFileSync(lire('src/c'))" },
    { 'a.mjs': "export function lire(base,{active=true}={}){if(active)readFileSync(join(base,'a'));else readFileSync(join(base,'b'));return active?'src/x':'docs/x'}", 'b.mjs': "import {lire} from './a.mjs';lire('src',{active:false,toJSON:'inoffensif'});readFileSync(lire('docs',{active:true}))" },
    { 'a.mjs': "export function fabriquer(base){return (nom='a',...reste)=>{readFileSync(join(base,nom));return (fin)=>join(base,nom,fin)}}", 'b.mjs': "import {fabriquer} from './a.mjs';const rappel=fabriquer('src');const enfant=rappel();readFileSync(enfant('fin'));const autre=fabriquer('docs');autre('b')" },
    { 'a.mjs': "export function lire(base,rappel){return rappel(base)}", 'b.mjs': "import {lire} from './a.mjs';lire('src/a',(x)=>{readFileSync(x);return x});readFileSync(['src/a','src/b'].map(String));readFileSync(['src/c'].map((x)=>x))" },
    { 'a.mjs': "import {b} from './b.mjs';export function a(x){readFileSync(x);return b(x)}", 'b.mjs': "import {a} from './a.mjs';export function b(x){readFileSync(join(x,'b'));return a(x)};a('src')" },
    { 'a.mjs': "export function a(x){return a(join(x,'a'))};a('src');readFileSync(a('docs'))" },
    { 'a.mjs': "export function __proto__(x){readFileSync(x);return x};export {__proto__ as constructor}", 'b.mjs': "import {constructor} from './a.mjs';const __proto__='src/a';constructor({__proto__}.__proto__);readFileSync({__proto__:{fichier:'src/b'}}.fichier)" },
    { 'a.mjs': "function racine(x){return x};export const CONTRATS_DE_DERIVATION=[{fonction:racine,retour:{type:'racineGit',argument:0}}];readFileSync(racine({nom:'src/a',toJSON:'inoffensif'}))" },
  ]
  for (const modules of cas) for (const chaud of [false, true]) {
    const lectures = Object.fromEntries(Object.entries(modules).map(([f, texte]) => {
      const lecture = lire(f, texte)
      return [f, gelerLaConstante(chaud ? JSON.parse(JSON.stringify(lecture)) : lecture)]
    }))
    const questions = Array.from({ length: 3 }, (_, tour) => Object.keys(modules).sort((a, b) => tour % 2 ? parUnitesDeCode(b, a) : parUnitesDeCode(a, b)))
      .flatMap((fs) => fs.flatMap((f) => ['relaisExportes', 'sitesDe'].map((nature) => ({ nature, f }))))
    parLesDeuxRegimes(modules, questions, { ...depotDe(modules), lecture: (f) => Object.hasOwn(lectures, f) ? lectures[f] : null })
  }
  const lectures = { 'a.mjs': lire('a.mjs', "export function fabriquer(){return (x)=>join('src',x)}") }
  const ev = evaluateurDuDepot({ lecture: (f) => lectures[f] ?? null, cible: () => 'a.mjs' })
  const ancien = ev.valeurs({ k: 'appel', cible: { k: 'importe', spec: './a.mjs', nom: 'fabriquer' }, args: [] }, { f: 'b.mjs', env: null })[0]
  const id = ancien.lambda.id
  lectures['a.mjs'] = lire('a.mjs', "export function fabriquer(){return (x)=>join('doc',x)}")
  assert.equal(Object.hasOwn(lectures['a.mjs'].lambdas, id), true)
  assert.deepEqual(ev.valeurs({ k: 'appel', cible: { k: 'paramLambda', fn: 'f', index: 0, nom: 'c' }, args: [{ k: 'lit', v: 'a' }], texte: 'c' },
    { f: 'b.mjs', env: { fn: 'f', args: [[ancien]] } }), [{ texte: 'src/a' }])
})

// #2586
test('lexique lambda : définition unique, clôture transitive et JSON réalloué', (t) => {
  const texte = "export function fabriquer(base){const rappel=(nom='a',...reste)=>{const enfant=(fin)=>join(base,nom,fin);return enfant};return {premier:rappel,second:rappel}};{const ignore=(x)=>x;ignore('docs/ignore')};const a=fabriquer('src').premier;const aa=a();readFileSync(aa('fin'));const b=fabriquer('docs').second;const bb=b('b');readFileSync(bb('fin'))"
  const lu = lire('banc.mjs', texte)
  assert.equal(Object.keys(lu.lambdas).length, 2)
  const vus = new Set()
  const references = []
  const visiter = (x) => {
    if (!x || typeof x !== 'object' || vus.has(x)) return
    vus.add(x)
    if (x.k === 'lambda') references.push(x)
    for (const v of Object.values(x)) visiter(v)
  }
  visiter({ sites: lu.sites, fonctions: lu.fonctions, exports: lu.exports })
  assert.ok(references.length >= 1)
  for (const reference of references) assert.deepEqual(Object.keys(reference).sort(), ['id', 'k'])
  for (const definition of Object.values(lu.lambdas)) assert.ok(definition.params && definition.retours && definition.sites)
  const rendu = (lecture) => evaluateurDeLecture(lecture).sitesDe('banc.mjs')
  const attendu = [[{ chemin: 'src/a/fin' }], [{ chemin: 'docs/b/fin' }]]
  const racines = rendu(lu).filter((s) => !s.relais && s.appel === 'readFileSync').map((s) => s.valeurs)
  assert.deepEqual(racines, attendu)
  assert.deepEqual(rendu(JSON.parse(JSON.stringify(lu))), rendu(lu))
  const inline = (x) => !x || typeof x !== 'object' ? x : x.k === 'lambda' && !x.retours
    ? inline(lu.lambdas[x.id]) : Array.isArray(x) ? x.map(inline) : Object.fromEntries(Object.entries(x).map(([k, v]) => [k, inline(v)]))
  const racinesIR = { sites: lu.sites, fonctions: lu.fonctions, exports: lu.exports }
  const compacte = Buffer.byteLength(JSON.stringify(lu))
  const developpee = Buffer.byteLength(JSON.stringify({ ...inline(racinesIR), etoiles: lu.etoiles }))
  assert.ok(compacte < developpee)
  t.diagnostic(`IR compact=${compacte}, inline=${developpee}, définitions=${Object.keys(lu.lambdas).length}`)
})

// #2586
test('lexique lambda : origine importée, capture, défauts, restes et rappel lecteur', () => {
  const modules = {
    'a.mjs': "export function fabrique(base){return (nom='a')=>join(base,nom)};export function lecteur(base){return (nom)=>readFileSync(join(base,nom))}",
    'b.mjs': "export function fabrique(base){return (nom='b',...reste)=>join(base,nom,...reste)};export function lecteur(base){return (nom)=>readFileSync(join(base,nom))}",
    'usage.mjs': "import {fabrique as a} from './a.mjs';import {fabrique as b} from './b.mjs';const ra=a('src');const rb=b('docs');readFileSync(ra());readFileSync(rb('nom','fin'));function appliquer(cb){cb('lu')};appliquer((nom)=>readFileSync(join('src',nom)));for(const nom of ['un','deux'].map(ra))readFileSync(nom)",
  }
  assert.equal(Object.keys(lire('a.mjs', modules['a.mjs']).lambdas)[0], Object.keys(lire('b.mjs', modules['b.mjs']).lambdas)[0])
  const racines = racinesDe(modules, 'usage.mjs')
  assert.ok(racines.some((vs) => vs.some((v) => v.chemin === 'src/a')), JSON.stringify(racines))
  assert.ok(racines.some((vs) => vs.some((v) => v.chemin === 'docs/nom/fin')))
  assert.ok(racines.some((vs) => vs.some((v) => v.chemin === 'src/lu')))
  assert.ok(racines.some((vs) => vs.some((v) => v.chemin === 'src/un') && vs.some((v) => v.chemin === 'src/deux')))
})

// #2586
test('lexique lambda : requête canonique et mutation sous le même id', () => {
  let lu = lire('origine.mjs', "export function produire(){return (flag)=>flag}")
  const id = Object.keys(lu.lambdas)[0]
  const e = evaluateurDuDepot({ lecture: (f) => f === 'origine.mjs' ? lu : null, cible: () => null })
  const expression = { k: 'appel', cible: { k: 'lambda', id }, args: [{ k: 'booleen', v: true }], texte: 'rappel' }
  const ctx = { f: 'origine.mjs', env: null }
  const froid = e.tracer(() => booleenDe(e, expression, ctx))
  const chaud = e.tracer(() => booleenDe(e, expression, ctx))
  assert.equal(froid.resultat, true)
  assert.deepEqual(chaud, froid)
  assert.ok(froid.requetes.has(JSON.stringify(['lecture', 'origine.mjs'])))
  lu = JSON.parse(JSON.stringify(lu))
  lu.lambdas[id].retours = [{ k: 'booleen', v: false }]
  const change = e.tracer(() => booleenDe(e, expression, ctx))
  assert.equal(change.resultat, false)
  assert.ok(change.requetes.has(JSON.stringify(['lecture', 'origine.mjs'])))
})

// #2586
test('lexique lambda autonome : expression, racine, ref absente et fonction nommée opaque', () => {
  const texte = "const holder={rappel:(nom='src/a')=>nom};const rappel=holder.rappel;const resultat=rappel();"
  const { sourceFile } = analyserTexte({ rel: 'banc.mjs', text: texte })
  const lecteur = lecteurDExpressions('banc.mjs', sourceFile)
  const expression = lecteur.expr(sourceFile.statements[2].declarationList.declarations[0].initializer)
  assert.deepEqual(evaluer(expression, { lambdas: lecteur.lambdas }), [{ chemin: 'src/a' }])
  const id = Object.keys(lecteur.lambdas)[0]
  assert.deepEqual(evaluer({ k: 'lambda', id }, { lambdas: lecteur.lambdas }), [{ non: 'racine non chemin' }])
  assert.deepEqual(evaluer({ k: 'lambda', id: 'lambda:absente' }, { lambdas: lecteur.lambdas }), [{ non: 'fonction anonyme lambda:absente absente' }])
  assert.deepEqual(evaluer({ k: 'lambda', id }), [{ non: `fonction anonyme ${id} absente` }])
  for (const nom of ['constructor', '__proto__'])
    assert.deepEqual(evaluer({ k: 'lambda', id: nom }, { lambdas: lecteur.lambdas }), [{ non: `fonction anonyme ${nom} absente` }])
  const fn = { k: 'appel', cible: { k: 'fn', id: 'opaque' }, args: [], texte: 'opaque' }
  assert.deepEqual(evaluer(fn, { lambdas: lecteur.lambdas }), evaluer(fn))
})

// #2586
test('lexique lambda : première profondeur et placeholder de récursion conservés', () => {
  const texte = "const holder={rappel:(x)=>join('src',x)}"
  const { sourceFile } = analyserTexte({ rel: 'banc.mjs', text: texte })
  const noeud = sourceFile.statements[0].declarationList.declarations[0].initializer.properties[0].initializer
  const profond = lecteurDExpressions('banc.mjs', sourceFile)
  const reference = profond.expr(noeud, 24)
  assert.deepEqual(profond.lambdas[reference.id].retours, [{ k: 'non', raison: 'expression trop profonde' }])
  assert.strictEqual(profond.expr(noeud), reference)
  assert.deepEqual(profond.lambdas[reference.id].retours, [{ k: 'non', raison: 'expression trop profonde' }])
  const normal = lecteurDExpressions('banc.mjs', sourceFile)
  const autre = normal.expr(noeud)
  assert.equal(autre.id, reference.id)
  assert.equal(normal.lambdas[autre.id].retours[0].k, 'join')
  assert.deepEqual(profond.expr(noeud, 25), { k: 'non', raison: 'expression trop profonde' })
  const recursive = lire('banc.mjs', "export function fabriquer(){const rappel=(x)=>rappel(x);return rappel}")
  const definition = Object.values(recursive.lambdas)[0]
  assert.deepEqual(definition.retours[0].cible, { k: 'non', raison: 'fonction anonyme récursive' })
  const evaluerModule = (lu) => evaluateurDeLecture(lu).valeurs(
    { k: 'appel', cible: { k: 'lambda', id: definition.id }, args: [{ k: 'lit', v: 'src/a' }], texte: 'rappel' }, { f: 'banc.mjs', env: null })
  assert.deepEqual(evaluerModule(recursive), [{ non: 'appel rappel' }])
  assert.deepEqual(evaluerModule(JSON.parse(JSON.stringify(recursive))), evaluerModule(recursive))
})

// #2586
test('cellules BOOL : construction sans appel supplémentaire au map global', () => {
  const map = Object.getOwnPropertyDescriptor(Array.prototype, 'map')
  let appels = 0
  try {
    Object.defineProperty(Array.prototype, 'map', { ...map, value: function (...args) {
      appels++
      return Reflect.apply(map.value, this, args)
    } })
    evaluateurDeLecture()
  } finally { Object.defineProperty(Array.prototype, 'map', map) }
  assert.equal(appels, 0)
})

// #2586
test('cellules BOOL : équivalence canonique dans chaque historique et modes des deux hits', () => {
  const p = clesDuDepot()
  const cache = new WeakMap()
  const cle = (x, cellules, memo = null) => p.cle(x, cellules ? 'cellules' : 'strict', memo)
  const descriptor = (v) => p.cleCanonique(({ interner, tuple }) => interner(tuple('scalaire', v)), null, null, 'cellules')
  assert.notEqual(descriptor(1), descriptor('1'))
  assert.notEqual(descriptor(true), descriptor(1))
  const cycle = () => { const x = { v: true }; x.soi = x; return x }
  const alias = { v: true }
  const cas = [null, undefined, true, false, 0, 1, '1', 'true', [], {}, [0], ['0'],
    { a: 0, b: 1 }, { b: 1, a: 0 }, [0, 1], [1, 0], { enfant: { v: 0 } },
    { enfant: { v: 1 } }, cycle(), cycle(), [alias, alias], [{ v: true }, { v: true }],
    { e: { k: 'booleen', v: true }, ctx: { f: 'a', env: { fn: 'f', args: [], parent: null } }, pile: [] },
    { e: { k: 'booleen', v: true }, ctx: { f: 'a', env: { fn: 'g', args: [], parent: null } }, pile: [] },
    { e: { k: 'booleen', v: true }, ctx: { f: 'a', env: { fn: 'f', args: [], parent: {} } }, pile: [] },
    { e: { k: 'booleen', v: true }, ctx: { f: 'a', env: { fn: 'f', args: [] } }, pile: ['a', 'b'] },
    { e: { k: 'booleen', v: true }, ctx: { f: 'a', env: { fn: 'f', args: [] } }, pile: ['b', 'a'] }]
  for (const historique of [cas, [...cas].reverse(), [...cas.slice(8), ...cas.slice(0, 8)]]) {
    const cles = historique.map((x) => [cle(x, false), cle(x, true)])
    for (const a of cles) for (const b of cles) assert.equal(a[0] === b[0], a[1] === b[1])
  }
  for (const gele of [false, true]) for (const modes of [[false, true], [true, false]]) {
    const racine = { enfant: { v: true } }
    if (gele) gelerProfond(racine)
    for (let tour = 0; tour < 3; tour++) for (const mode of modes) assert.equal(cle(racine, mode, cache), cle(racine, mode))
  }
  const forme = { e: { k: 'param', fn: 'f', index: 0, nom: 'p' }, ctx: { f: 'a', env: { args: [], fn: 'f' } } }
  const args = [{ booleen: true }]
  p.formesDesArguments.set(args, forme)
  const avant = [cle(args, false), cle(args, true)]
  forme.ctx.env.fn = 'g'
  const apres = [cle(args, false), cle(args, true)]
  assert.notEqual(avant[0], apres[0])
  assert.notEqual(avant[1], apres[1])
  assert.notEqual(cle(args, true), cle([{ booleen: true }], true))
})

// #2586
test('cellules BOOL : copies égales, valeurs distinctes et source refusée', () => {
  const p = clesDuDepot()
  const options = 'cellules'
  const racine = { enfant: [{ booleen: true }], ctx: { f: 'a', env: null }, pile: [] }
  const exacte = p.cle(racine, options)
  for (let i = 0; i < 100; i++) assert.equal(p.cle(structuredClone(racine), options), exacte)
  const distinctes = new Set(Array.from({ length: 10 }, (_, i) => p.cle({ enfant: [{ booleen: true }], ctx: { f: String(i), env: null }, pile: [] }, options)))
  assert.equal(distinctes.size, 10)
  racine.enfant[0].booleen = false
  assert.notEqual(p.cle(racine, options), exacte)
  assert.equal(p.texteDeCle(p.cle(racine, options)), cleFroide(racine, options))
  assert.equal(p.cle(Object.freeze({ get v() { throw new Error('getter') } }), options), null)
})

// #2586
test('slots gelés : descendants, formes fraîches, admission locale et prototypes', () => {
  const p = clesDuDepot()
  const cache = new WeakMap()
  const cle = (x, memo = cache, mode = 'strict') => p.cle(x, mode, memo)
  const enfant = { v: true }
  const parent = Object.freeze({ enfant })
  const avant = cle(parent)
  assert.equal(cle(parent), avant)
  enfant.v = false
  assert.notEqual(cle(parent), avant)
  assert.equal(cle({ enfant: { v: false } }, null), cle(parent))
  const tableau = Object.freeze([Object.freeze({ texte: 'src/a' })])
  const forme = (v) => ({ e: { k: 'lit', v }, ctx: { f: 'banc.mjs', env: null } })
  p.formesDesArguments.set(tableau, forme('src/a'))
  const a = cle(tableau)
  p.formesDesArguments.set(tableau, forme('src/b'))
  assert.notEqual(cle(tableau), a)
  const b = cle(tableau)
  p.formesDesArguments.get(tableau).e.v = 'src/c'
  assert.notEqual(cle(tableau), b)
  let getters = 0
  const refuses = [Object.freeze({ get v() { getters++; return true } }),
    Object.freeze({ [Symbol('propre')]: 1 }), Object.freeze({ v: Symbol('valeur') }), Object.freeze({ v: 1n }), Object.freeze({ v: -0 }),
    Object.freeze(Object.defineProperty({}, 'v', { value: 1 })),
    Object.freeze(Object.create({ v: 1 })), Object.freeze(tableauCreux()),
    Object.freeze(Object.assign([1], { map: Array.prototype.map })),
    Object.freeze(Object.assign([1], { autre: 1 })), Object.freeze({ toJSON() {} }), Object.freeze({ v() {} })]
  for (const x of refuses) for (let tour = 0; tour < 2; tour++) assert.equal(cle(x), null)
  assert.equal(getters, 0)
  let pieges = 0
  const proxy = new Proxy({}, { ownKeys() { pieges++; throw new Error('proxy') }, getPrototypeOf() { pieges++; throw new Error('proxy') } })
  assert.equal(cle(proxy), null)
  assert.equal(pieges, 0)
  assert.notEqual(cle(Object.freeze({ toJSON: 1 })), null)
  const source = Object.freeze({ k: 'booleen', v: true })
  const exacte = cle(source)
  assert.equal(exacte, cle({ v: true, k: 'booleen' }, null))
  const descriptor = Object.getOwnPropertyDescriptor(Object.prototype, 'k')
  try {
    Object.defineProperty(Object.prototype, 'k', { configurable: true, get() { return 'booleen' } })
    assert.equal(cle(source), null)
  } finally {
    if (descriptor) Object.defineProperty(Object.prototype, 'k', descriptor)
    else delete Object.prototype.k
  }
  assert.equal(cle(source), exacte)
  const ordinaire = { z: undefined, a: -0, v: [null, 1] }
  assert.equal(cle(ordinaire, null, 'texte'), p.cle(ordinaire, 'texte'))
})

/** `booleenDe` par l'évaluateur `ev`, sous `tracer`, et l'ORACLE : le même calcul par un évaluateur NEUF sur `acces`. */
const booleenEtOracle = (ev, acces, e, ctx) => {
  const chaud = ev.tracer(() => booleenDe(ev, e, ctx))
  const neuf = evaluateurDuDepot(acces)
  assert.deepEqual(chaud, neuf.tracer(() => booleenDe(neuf, e, ctx)))
  return chaud
}

// #2586
test('entrée BOOL : sorties froides, chaudes et réallouées égales à l’évaluation neuve', () => {
  const source = lire('inédit.mjs', 'export function choisi(flag) { return flag }')
  const acces = { lecture: () => source, cible: () => 'inédit.mjs' }
  const ev = evaluateurDuDepot(acces)
  const expression = () => ({ k: 'appel', cible: { k: 'importe', spec: './inédit.mjs', nom: 'choisi' }, args: [{ k: 'booleen', v: true }] })
  const e = expression(), ctx = { f: 'banc.mjs', env: null }
  const sorties = [[e, ctx], [e, ctx], [expression(), { ...ctx }]].map(([entree, contexte]) => booleenEtOracle(ev, acces, entree, contexte))
  assert.equal(sorties[0].resultat, true)
  assert.deepEqual(sorties[1], sorties[0])
  assert.deepEqual(sorties[2], sorties[0])
})

// #2586
test('entrée BOOL : mutations pendant calcul et validation Source requalifiées', () => {
  const cas = [
    (e) => { e.args[0].v = false },
    (_, ctx) => { ctx.env.args[0][0].booleen = false },
    (e) => { e.cible.nom = 'autre' },
    (e) => { e.args.push({ k: 'booleen', v: false }) },
    (e) => { Object.setPrototypeOf(e.args[0], { supplement: true }) },
    (e) => { e.alias = e.args[0]; e.cycle = e },
    (e, ctx, observer) => { Object.defineProperty(e.args[0], 'extra', { enumerable: true, get() { observer(); return false } }) },
  ]
  for (const phase of ['calcul', 'validation']) for (const muter of cas) {
    let action, getters = 0
    const source = lire('inédit.mjs', 'export function choisi(flag) { return flag }; export function autre(flag) { return false }')
    const acces = { lecture: () => { action?.(); return source }, cible: () => 'inédit.mjs' }
    const ev = evaluateurDuDepot(acces)
    const e = { k: 'appel', cible: { k: 'importe', spec: './inédit.mjs', nom: 'choisi' }, args: [{ k: 'booleen', v: true }] }
    const ctx = { f: 'banc.mjs', env: { fn: 'f', args: [[{ booleen: true }]] } }
    if (phase === 'validation') ev.tracer(() => booleenDe(ev, e, ctx))
    action = () => { action = null; muter(e, ctx, () => {}); getters++ }
    const pendant = ev.tracer(() => booleenDe(ev, e, ctx))
    assert.equal(getters, 1)
    booleenEtOracle(ev, acces, e, ctx)
    assert.deepEqual(booleenEtOracle(ev, acces, e, ctx).requetes, pendant.requetes)
  }
})

test('preuves scalaires : N+1 importé, requêtes, mutations de source et arguments réalloués', () => {
  let source = lire('nouveau.mjs', 'export function inédit(flag = false) { return flag }')
  const acces = { lecture: () => source, cible: () => 'nouveau.mjs' }
  const ev = evaluateurDuDepot(acces)
  const expression = (flag) => ({ k: 'appel', cible: { k: 'importe', spec: './nouveau.mjs', nom: 'inédit' }, args: [{ k: 'booleen', v: flag }] })
  const ctx = { f: 'banc.mjs', env: null }
  const froid = booleenEtOracle(ev, acces, expression(true), ctx)
  const chaud = booleenEtOracle(ev, acces, expression(true), { ...ctx })
  assert.equal(froid.resultat, true)
  assert.deepEqual(chaud, froid)
  assert.ok(froid.requetes.has(JSON.stringify(['lecture', 'nouveau.mjs'])))
  assert.ok(froid.requetes.has(JSON.stringify(['cible', 'banc.mjs', './nouveau.mjs'])))
  assert.equal(booleenDe(ev, expression(false), ctx), false)
  const e = expression(true)
  assert.equal(booleenDe(ev, e, ctx), true)
  e.args[0].v = false
  assert.equal(booleenDe(ev, e, ctx), false)
  source.fonctions.inédit.retours[0] = { k: 'booleen', v: true }
  assert.equal(booleenDe(ev, e, ctx), true)
  source = lire('nouveau.mjs', 'export function inédit(flag = false) { return false }')
  assert.equal(booleenDe(ev, e, ctx), false)
})

test('preuves scalaires : graphes refusés sans effet technique, sources à getter et consensus public', () => {
  let getters = 0
  let valeur = true
  const source = { exports: { flag: { k: 'booleen', get v() { getters++; return valeur } } }, etoiles: [], fonctions: {}, sites: [] }
  const ev = evaluateurDuDepot({ lecture: () => source, cible: () => 'flag.mjs' })
  const ctx = { f: 'banc.mjs', env: null }
  const condition = { k: 'importe', spec: './flag.mjs', nom: 'flag' }
  assert.equal(booleenDe(ev, condition, ctx), true)
  assert.equal(getters, 1)
  assert.equal(booleenDe(ev, condition, ctx), true)
  assert.equal(getters, 2)
  valeur = false
  assert.equal(booleenDe(ev, condition, ctx), false)
  assert.equal(getters, 3)
  for (const v of [true, false]) {
    const e = Object.create(null, { k: { value: 'booleen', enumerable: true }, v: { value: v } })
    assert.equal(booleenDe(ev, e, ctx), v)
  }
  const composite = { vrai: true }
  assert.equal(booleenDe(ev, { k: 'booleen', v: composite }, ctx), true)
  composite.vrai = false
  assert.equal(booleenDe(ev, { k: 'booleen', v: composite }, ctx), true)
  for (const [e, attendu] of [[{ k: 'liste', v: [] }, null], [{ k: 'non', raison: 'opaque' }, null],
    [{ k: 'booleen', v: false }, false], [{ k: 'union', v: [{ k: 'booleen', v: false }, { k: 'booleen', v: true }] }, null]])
    for (let tour = 0; tour < 2; tour++) assert.equal(booleenDe(ev, e, ctx), attendu)
  let pieges = 0
  const proxy = new Proxy({ k: 'booleen', v: true }, {
    get(cible, nom) { pieges++; return cible[nom] },
    ownKeys() { throw new Error('ownKeys technique') },
    getOwnPropertyDescriptor() { throw new Error('descriptor technique') },
  })
  assert.equal(booleenDe(ev, proxy, ctx), true)
  assert.equal(pieges, 2)
  let json = 0
  const e = { k: 'booleen', v: true, toJSON() { json++; return false } }
  assert.equal(booleenDe(ev, e, ctx), true)
  assert.equal(json, 0)
  let lecturesCtx = 0
  const ctxGetter = { f: 'banc.mjs', get env() { lecturesCtx++; return null } }
  for (let i = 0; i < 2; i++) assert.equal(booleenDe(ev, { k: 'booleen', v: true }, ctxGetter), true)
  assert.equal(lecturesCtx, 2)
  const cles = clesDuDepot()
  for (const x of [tableauCreux(), Object.assign([1], { map: Array.prototype.map }), Object.assign([1], { extra: 1 }),
    Object.assign({}, { [Symbol('x')]: 1 }), Object.create({ x: 1 }), { enfant: { get v() { throw new Error('getter technique') } } }])
    assert.equal(cles.cle(x, 'strict'), null)
  for (const [nom, e, contexte, rendu] of [
    ['v', { k: 'booleen' }, ctx, true],
    ['k', { v: true }, ctx, 'booleen'],
    ['f', condition, { env: null }, 'banc.mjs'],
    ['env', { k: 'paramLambda', fn: 'f', index: 0, nom: 'flag' }, { f: 'banc.mjs' }, { fn: 'f', args: [[{ booleen: true }]] }],
  ]) {
    const precedent = Object.getOwnPropertyDescriptor(Object.prototype, nom)
    let herites = 0
    try {
      Object.defineProperty(Object.prototype, nom, { configurable: true, get() { herites++; return rendu } })
      const a = booleenDe(ev, e, contexte)
      const froid = herites
      assert.ok(froid > 0, nom)
      assert.equal(booleenDe(ev, e, contexte), a)
      assert.equal(herites, 2 * froid, nom)
    } finally {
      if (precedent) Object.defineProperty(Object.prototype, nom, precedent)
      else delete Object.prototype[nom]
    }
  }
  const precedent = Object.getOwnPropertyDescriptor(Object.prototype, 'toJSON')
  try {
    Object.defineProperty(Object.prototype, 'toJSON', { configurable: true, value() { json++; return {} } })
    assert.equal(booleenDe(ev, { k: 'booleen', v: true }, ctx), true)
    assert.equal(json, 0)
  } finally {
    if (precedent) Object.defineProperty(Object.prototype, 'toJSON', precedent)
    else delete Object.prototype.toJSON
  }
})

test('preuves scalaires : alias du getter canonique avant import frais gardent leurs effets', async (t) => {
  const programme = (nom) => `
    const prototype = Object.getOwnPropertyDescriptor(Object.prototype, '__proto__')
    let appels = 0
    let valeur = ${nom === 'v' ? 'true' : "'booleen'"}
    const getter = function () { appels++; return valeur }
    Object.defineProperty(Object.prototype, '__proto__', { ...prototype, get: getter })
    Object.defineProperty(Object.prototype, ${JSON.stringify(nom)}, { configurable: true, get: getter })
    const { evaluateurDuDepot } = await import(${JSON.stringify(new URL('./racinesBalayees.mjs', import.meta.url).href)})
    const ev = evaluateurDuDepot({ lecture: () => null, cible: () => null })
    const ctx = { f: 'banc.mjs', env: null }
    const booleen = () => { const [r] = ev.valeurs({ k: 'negation', de: ${nom === 'v' ? "{ k: 'booleen' }" : '{ v: true }'} }, ctx); return 'booleen' in r ? !r.booleen : null }
    appels = 0
    const rendu = { froid: booleen() }
    rendu.appelsFroids = appels
    rendu.chaud = booleen()
    rendu.appelsChauds = appels
    valeur = ${nom === 'v' ? 'false' : "'non'"}
    rendu.change = booleen()
    rendu.appelsFinaux = appels
    process.stdout.write(JSON.stringify(rendu))`
  const dossier = mkdtempSync(join(tmpdir(), 'racines-alias-'))
  try {
    for (const nom of ['v', 'k']) {
      const r = await spawnBorne({ argv: ['--input-type=module', '-e', programme(nom)], fichier: join(dossier, `${nom}.log`), limiteMs: 10000,
        cwd: process.cwd(), fluxDistincts: true })
      assert.equal(r.code, 0, r.sortie)
      const rendu = JSON.parse(r.stdout)
      t.diagnostic(`${nom} : ${r.stdout}`)
      assert.equal(rendu.froid, true, nom)
      assert.ok(rendu.appelsFroids > 0, nom)
      assert.equal(rendu.chaud, true, nom)
      assert.equal(rendu.appelsChauds, 2 * rendu.appelsFroids, nom)
      assert.equal(rendu.change, nom === 'v' ? false : null, nom)
      assert.ok(rendu.appelsFinaux > rendu.appelsChauds, nom)
    }
  } finally { rmSync(dossier, { recursive: true, force: true }) }
})

test('preuves scalaires : tableaux sans prototype standard et qualification profonde gardent le calcul public', () => {
  const ev = evaluateurDeLecture()
  const ctx = { f: 'banc.mjs', env: null }
  const negation = (v) => ev.valeurs({ k: 'negation', de: { k: 'booleen', v } }, ctx)
  for (const prototype of [null, Object.prototype]) assert.deepEqual(negation(Object.setPrototypeOf([], prototype)), [{ booleen: false }])
  let composite = {}
  for (let i = 0; i < 10000; i++) composite = { enfant: composite }
  assert.deepEqual(negation(composite), [{ booleen: false }])
})

test('preuves scalaires : formes d’argument, parents, paramètres et modes de contexte', () => {
  const p = clesDuDepot()
  const ev = evaluateurDeLecture()
  const cle = (x) => p.cle(x, 'strict')
  const forme = (env) => {
    const a = [{ booleen: true }]
    p.formesDesArguments.set(a, { e: { k: 'paramLambda', fn: 'outer', index: 0, nom: 'flag' }, ctx: { f: 'banc.mjs', env } })
    return a
  }
  const base = { fn: 'inner', args: [], params: [], parent: { fn: 'outer', args: [[{ booleen: true }]], params: [] } }
  const a = forme(base)
  const b = forme({ ...base, parent: { ...base.parent, args: [[{ booleen: false }]] } })
  assert.notEqual(cle(a), cle(b))
  assert.notEqual(cle(a), cle(forme({ ...base, fn: 'autre' })))
  assert.notEqual(cle(a), cle(forme({ ...base, params: [{ defaut: { k: 'booleen', v: true } }] })))
  assert.equal(cle(a), cle(forme(structuredClone(base))))
  const e = { k: 'paramLambda', fn: 'outer', index: 0, nom: 'flag' }
  for (const v of [true, false, true]) {
    const env = { fn: 'inner', args: [], parent: { fn: 'outer', args: [[{ booleen: v }]], params: [] } }
    assert.equal(booleenDe(ev, e, { f: 'banc.mjs', env }), v)
  }
  const defaut = { k: 'paramLambda', fn: 'inner', index: 0, nom: 'flag' }
  for (const v of [false, true]) assert.equal(booleenDe(ev, defaut, { f: 'banc.mjs',
    env: { fn: 'inner', args: [], params: [{ defaut: { k: 'booleen', v } }] } }), v)
  const expr = { k: 'champ', de: { k: 'objet', objetDirect: true, v: {}, etales: [{ k: 'objet', objetDirect: true, v: { flag: { k: 'booleen', v: false } } }] }, nom: 'flag', texte: 'flag', defaut: { k: 'booleen', v: true } }
  for (const preuve of [{}, { preuveBooleenne: true }]) assert.equal(booleenDe(ev, expr, { f: 'banc.mjs', env: null, ...preuve }), null)
  delete expr.de.etales
  expr.de.v.flag = { k: 'booleen', v: false }
  assert.equal(booleenDe(ev, expr, { f: 'banc.mjs', env: null }), false)
  expr.de.objetDirect = false
  assert.equal(booleenDe(ev, expr, { f: 'banc.mjs', env: null }), null)
})

test('preuves scalaires : pile exacte, profondeur et réentrées dans les deux ordres', () => {
  const source = { exports: {}, etoiles: [], sites: [], fonctions: {
    decision: { params: [], retours: [{ k: 'garde', condition: { k: 'appel', cible: { k: 'fn', id: 'feuille' }, args: [] },
      attendu: true, de: { k: 'lit', v: 'src/autorisé' } }] },
    feuille: { params: [], retours: [{ k: 'booleen', v: false }] },
  } }
  for (let i = 0; i < 15; i++) source.fonctions['niveau' + i] = { params: [], retours: [
    { k: 'appel', cible: { k: 'fn', id: i === 14 ? 'decision' : 'niveau' + (i + 1) }, args: [] },
  ] }
  source.fonctions.boucle = { params: [{ nom: 'flag' }], retours: [{ k: 'garde',
    condition: { k: 'appel', cible: { k: 'fn', id: 'boucle' }, args: [{ k: 'negation', de: { k: 'param', fn: 'boucle', index: 0, nom: 'flag' } }] },
    attendu: true, de: { k: 'booleen', v: false } }] }
  const appel = (id) => ({ k: 'appel', cible: { k: 'fn', id }, args: [] })
  for (const ordre of [['decision', 'niveau0'], ['niveau0', 'decision']]) {
    const ev = evaluateurDeLecture(source)
    const resultats = tableTotale(ordre, (id) => ev.valeurs(appel(id), { f: 'banc.mjs', env: null }))
    assert.deepEqual(resultats.decision, [])
    assert.deepEqual(resultats.niveau0, [{ texte: 'src/autorisé' }])
    for (const v of [true, false, true]) {
      const e = { k: 'appel', cible: { k: 'fn', id: 'boucle' }, args: [{ k: 'booleen', v }] }
      assert.deepEqual(ev.valeurs(e, { f: 'banc.mjs', env: null }), [])
    }
  }
})

// #2586
test('observation des clés : le contexte Proxy public ne déclenche aucun piège', () => {
  const cible = { f: 'banc.mjs', env: null }
  let traps = 0
  const ctx = new Proxy(cible, { getOwnPropertyDescriptor(objet, nom) {
    traps++
    if (nom === 'env') objet.f = 'autre.mjs'
    return Reflect.getOwnPropertyDescriptor(objet, nom)
  } })
  const e = evaluateurDeLecture({ fonctions: { f: { retours: [{ k: 'lit', v: 'src/a' }] } } })
  assert.deepEqual(e.valeurs({ k: 'appel', cible: { k: 'fn', id: 'f' }, args: [{ k: 'lit', v: 'src/a' }] }, ctx), [{ texte: 'src/a' }])
  assert.equal(traps, 0)
  assert.equal(cible.f, 'banc.mjs')
})

// #2586
test('cellules BOOL : identité canonique — branches partagées, compositions préfixes', () => {
  {
    const p = clesDuDepot()
    const formes = [
      (i) => ({ v: i, w: [String(i)] }),
      (i) => ({ v: i % 7, w: [String(i % 3), [i % 5]] }),
      (i) => [i % 4, [i % 2, ['x']], { a: i % 3 }],
      (i) => ({ a: { b: { c: [i % 6] } } }),
    ]
    const premieres = new Map()
    for (let tour = 0; tour < 3; tour++) for (let i = 0; i < 400; i++) for (const [k, fabriquer] of formes.entries()) {
      const cle = p.cle(fabriquer(i), 'cellules')
      const id = `${k}:${i}`
      if (!premieres.has(id)) premieres.set(id, cle)
      assert.equal(cle, premieres.get(id), `tour ${tour}, ${id}`)
    }
  }
  {
    const p = clesDuDepot(true)
    const a = p.cleDe({ objet: { v: true } })
    const b = p.cleDe({ objet: { v: false } })
    const courte = p.composerCle('d', a)
    for (let i = 0; i < 200; i++) p.composerCle('d', a, b, String(i))
    assert.equal(p.composerCle('d', a), courte)
    const longue = p.composerCle('d', a, b)
    assert.notEqual(longue, courte)
    p.composerCle('d', a)
    assert.equal(p.composerCle('d', a, b), longue)
  }
})
