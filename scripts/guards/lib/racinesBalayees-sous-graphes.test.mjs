// Les sous-graphes gelés et revalidés, leur certificat, la mémoire bornée et les clés canoniques.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { runInNewContext } from 'node:vm'
import { inspect } from 'node:util'
import { setFlagsFromString } from 'node:v8'
import { certifierLecture, encoderLecture } from './racines/encodage.mjs'
import { clesDeLEvaluateur, evaluateurDuDepot, evaluer } from './racinesBalayees.mjs'
import { evaluerLotDuDepot } from './racines/lot.mjs'
import { gelerLaConstante, gelerProfond } from '../../../src/lib/gelerProfond.ts'
import { lire, clesDuDepot, tableauCreux, evaluateurDeLecture, ENTETE, booleenDe, cleFroide } from './racinesBalayeesDeBanc.mjs'

// #2586
test('sous-graphes revalidés : enveloppes fraîches, mutations profondes et qualification, égales à la clé froide', () => {
  const p = clesDuDepot()
  const mode = 'cellules'
  const verifier = (x, formes = []) => {
    const a = p.cle(x, mode)
    assert.equal(p.texteDeCle(a), cleFroide(x, mode, formes))
    return a
  }
  const branche = { enfant: { liste: [{ v: true }] } }
  const enveloppe = () => ({ gauche: branche, droite: branche, pile: ['a', 'b'] })
  const froid = verifier(enveloppe())
  assert.equal(verifier(enveloppe()), froid)
  branche.enfant.liste[0].v = false
  assert.notEqual(verifier(enveloppe()), froid)
  assert.equal(verifier(structuredClone(enveloppe())), verifier(enveloppe()))
  assert.notEqual(verifier({ ...enveloppe(), pile: ['b', 'a'] }), verifier(enveloppe()))
  Object.defineProperty(branche.enfant.liste[0], 'v', { enumerable: false })
  assert.equal(verifier(enveloppe()), null)
  Object.defineProperty(branche.enfant.liste[0], 'v', { enumerable: true, get: () => true })
  assert.equal(verifier(enveloppe()), null)
  branche.enfant.liste[0] = { v: true }
  Object.setPrototypeOf(branche.enfant.liste[0], { autre: true })
  assert.equal(verifier(enveloppe()), null)
  branche.enfant.liste[0] = new Proxy({ v: true }, {})
  assert.equal(verifier(enveloppe()), null)
  branche.enfant.liste[0] = { v: true }
  branche.enfant.liste[0].symbole = Symbol()
  assert.equal(verifier(enveloppe()), null)
  delete branche.enfant.liste[0].symbole
  const cycle = { branche }
  branche.retour = cycle
  verifier({ cycle, branche, pile: [] })
  verifier({ branche, cycle, pile: ['a'] })
  delete branche.retour
  verifier(enveloppe())
  const args = [{ v: true }]
  const racine = { args }
  const forme = { e: { k: 'booleen', v: true }, ctx: { f: 'a', env: { args: [] } } }
  const sansForme = verifier(racine)
  p.formesDesArguments.set(args, forme)
  const avecForme = verifier(racine, [[args, forme]])
  assert.notEqual(avecForme, sansForme)
  forme.e.v = false
  assert.notEqual(verifier(racine, [[args, forme]]), avecForme)
  const ailleurs = { ...forme, ctx: { f: 'b', env: { args: [] } } }
  p.formesDesArguments.set(args, ailleurs)
  verifier(racine, [[args, ailleurs]])
  p.formesDesArguments.delete(args)
  assert.equal(verifier(racine), sansForme)
  p.formesDesArguments.set(args, undefined)
  verifier(racine, [[args, undefined]])
  verifier(racine, [[args, undefined]])
  const source = lire('bool.mjs', 'export function choisi(flag) { return flag }')
  const acces = { lecture: () => source, cible: () => 'bool.mjs' }
  const ev = evaluateurDuDepot(acces)
  const e = { k: 'appel', cible: { k: 'importe', spec: './bool.mjs', nom: 'choisi' }, args: [{ k: 'booleen', v: true }] }
  const ctx = { f: 'banc.mjs', env: null }
  const observer = (expression = e, contexte = ctx) => {
    const chaud = ev.tracer(() => booleenDe(ev, expression, contexte))
    const neuf = evaluateurDuDepot(acces)
    assert.deepEqual(chaud, neuf.tracer(() => booleenDe(neuf, expression, contexte)))
    return chaud
  }
  const premier = observer()
  assert.deepEqual(observer(), premier)
  assert.deepEqual(observer(structuredClone(e), structuredClone(ctx)), premier)
  assert.equal(premier.resultat, true)
  assert.ok(premier.requetes.has(JSON.stringify(['lecture', 'bool.mjs'])))
  e.args[0].v = false
  assert.equal(observer().resultat, false)
  source.fonctions.choisi.retours[0] = { k: 'booleen', v: true }
  assert.equal(observer().resultat, true)
})

// #2586
test('sous-graphes gelés : fermeture, mêmes cellules, modes et formes, égaux à la clé froide', () => {
  const p = clesDuDepot()
  const cle = (x, mode = 'cellules') => p.cle(x, mode)
  const enfant = gelerLaConstante({ e: { k: 'booleen', v: true }, ctx: { f: 'a', env: { fn: 'f', args: [] } }, pile: ['a', 'b'] })
  const racine = gelerLaConstante({ gauche: enfant, droite: enfant })
  const froid = cle(racine)
  assert.equal(cle(racine), froid)
  assert.equal(p.texteDeCle(froid), cleFroide(racine, 'cellules'))
  assert.equal(cle(structuredClone(racine)), froid)
  for (let i = 0; i < 20; i++) {
    assert.equal(cle(racine), froid)
    assert.equal(cle(gelerLaConstante(structuredClone(racine))), froid)
  }
  for (const mode of ['texte', 'strict', 'cellules']) assert.equal(p.texteDeCle(cle(racine, mode)), cleFroide(racine, mode))
  const mutable = { v: true }
  const parent = Object.freeze({ enfant: mutable })
  const a = cle(parent)
  mutable.v = false
  assert.notEqual(cle(parent), a)
  assert.equal(p.texteDeCle(cle(parent)), cleFroide(parent, 'cellules'))
  const argumentsFormes = gelerLaConstante([{ v: true }])
  const forme = gelerLaConstante({ e: { k: 'booleen', v: true }, ctx: { f: 'a', env: { args: [] } } })
  p.formesDesArguments.set(argumentsFormes, forme)
  const avecForme = Object.freeze({ argumentsFormes })
  assert.equal(p.texteDeCle(cle(avecForme)), cleFroide(avecForme, 'cellules', [[argumentsFormes, forme]]))
  assert.notEqual(p.texteDeCle(cle(avecForme)), cleFroide(avecForme, 'cellules'))
})

// #2586
test('sous-graphes gelés : cycles, alias, pile et mémo d’un encodage égaux à la clé froide', () => {
  const p = clesDuDepot()
  const mode = 'cellules'
  const cycle = { v: true }
  cycle.soi = cycle
  Object.freeze(cycle)
  const parent = Object.freeze({ cycle })
  const a = p.cle(parent, mode)
  assert.notEqual(a, null)
  assert.equal(p.texteDeCle(a), cleFroide(parent, mode))
  const imbrique = Object.freeze({ parent })
  const avecPile = p.cle(imbrique, mode)
  assert.notEqual(avecPile, null)
  assert.equal(p.texteDeCle(avecPile), cleFroide(imbrique, mode))
  const args = gelerLaConstante([{ v: true }])
  const encoder = (cles) => {
    const ancienne = cles.cle(args, mode)
    const faire = ({ referenceDe, interner, tuple }) => {
      const premier = referenceDe(args)
      cles.formesDesArguments.set(args, gelerLaConstante({ e: { k: 'booleen', v: false }, ctx: { f: 'a', env: { args: [] } } }))
      const second = referenceDe(args)
      assert.equal(premier, ancienne)
      assert.equal(second, premier)
      return interner(tuple(premier, second))
    }
    return cles.texteDeCle(cles.cleCanonique(faire, args, null, mode))
  }
  assert.equal(encoder(p), encoder(clesDuDepot()))
})

// #2586
test('sous-graphes gelés : révisions des formes avant et pendant l’encodage, égales à la clé froide', () => {
  const p = clesDuDepot()
  const cache = new WeakMap()
  const mode = 'cellules'
  const enfant = gelerLaConstante([{ v: true }])
  const racine = Object.freeze({ enfant })
  const cle = (memo = cache) => p.cle(racine, mode, memo)
  const forme = (v) => gelerLaConstante({ e: { k: 'booleen', v }, ctx: { f: 'a', env: { args: [] } } })
  const ancienne = cle(null)
  assert.equal(cle(), ancienne)
  const fausse = forme(false)
  p.formesDesArguments.set(enfant, fausse)
  const nouvelle = cle()
  assert.notEqual(nouvelle, ancienne)
  assert.equal(cle(null), nouvelle)
  assert.equal(p.texteDeCle(nouvelle), cleFroide(racine, mode, [[enfant, fausse]]))
  p.formesDesArguments.delete(enfant)
  assert.equal(cle(null), ancienne)
  assert.equal(cle(), ancienne)
  p.formesDesArguments.set(enfant, undefined)
  assert.equal(p.texteDeCle(cle()), cleFroide(racine, mode, [[enfant, undefined]]))
  p.formesDesArguments.delete(enfant)
  const pendant = forme(false)
  p.cleCanonique(({ referenceDe }) => {
    const reference = referenceDe(racine)
    p.formesDesArguments.set(enfant, pendant)
    return reference
  }, racine, new WeakMap(), mode)
  const apresEncodage = cle()
  assert.notEqual(apresEncodage, ancienne)
  assert.equal(cle(null), apresEncodage)
  assert.equal(p.texteDeCle(apresEncodage), cleFroide(racine, mode, [[enfant, pendant]]))
})

// #2586
test('sous-graphes gelés : associations étrangères, ancêtres partagés et associations rendues', () => {
  const p = clesDuDepot()
  const mode = 'cellules'
  const cle = (x) => p.cle(x, mode)
  const enfant = gelerLaConstante([{ v: true }])
  const gauche = Object.freeze({ enfant })
  const droite = Object.freeze({ enfant })
  const racine = Object.freeze({ gauche, droite })
  const cellule = cle(racine)
  assert.equal(p.texteDeCle(cellule), cleFroide(racine, mode))
  for (let i = 0; i < 5; i++) p.formesDesArguments.set([], { i })
  assert.equal(cle(racine), cellule)
  p.formesDesArguments.set(enfant, undefined)
  assert.equal(cle(racine), cellule)
  assert.equal(p.formesDesArguments.has(enfant), true)
  p.formesDesArguments.set(enfant, undefined)
  p.formesDesArguments.delete(enfant)
  assert.equal(cle(racine), cellule)
  const externe = []
  const forme = {}
  p.formesDesArguments.set(externe, forme)
  p.formesDesArguments.set(externe, forme)
  p.formesDesArguments.delete(externe)
  assert.equal(cle(racine), cellule)
})

/** Le `gc` de V8 dans ce processus : `--expose-gc` levé le temps de créer un contexte neuf qui l'expose, puis rabattu. */
const gc = globalThis.gc ?? (() => {
  setFlagsFromString('--expose-gc')
  try { return runInNewContext('gc') } finally { setFlagsFromString('--no-expose-gc') }
})()

// #2586
test('mémoire bornée : un job synchrone de lots fermés ne retient rien d’un lot rendu', (t) => {
  const appels = Array.from({ length: 400 }, (_, i) => `f('d${i}', 'x${i}')`).join(';')
  const lu = lire('m.mjs', `${ENTETE}function f(a, b) { return readdirSync(join(a, b)) };${appels}`)
  const lot = { lectures: [['m.mjs', certifierLecture('m.mjs', encoderLecture(lu))]],
    resolutions: [['m.mjs', 'node:fs', null], ['m.mjs', 'node:path', null]], lecteurs: ['m.mjs'], questions: [{ nature: 'sitesDe', f: 'm.mjs' }] }
  const lots = 30
  const retenu = (() => {
    const jouer = (n) => { for (let i = 0; i < n; i++) evaluerLotDuDepot(lot) }
    jouer(3)
    gc()
    const avant = process.memoryUsage().heapUsed
    jouer(lots)
    gc()
    return (process.memoryUsage().heapUsed - avant) / lots
  })()
  t.diagnostic(`${Math.round(retenu)} octets retenus par lot rendu`)
  assert.ok(retenu < 64 * 1024)
})

// #2586
test('certificat du graphe gelé : clé exacte, associations étrangères et révisions des formes', () => {
  const p = clesDuDepot()
  const cache = new WeakMap()
  const cle = (x, memo = cache, mode = 'strict') => p.cle(x, mode, memo)
  const geler = (x) => { gelerProfond(x); return x }
  const forme = (v) => geler({ e: { k: 'lit', v }, ctx: { f: 'banc.mjs', env: { args: [] } } })
  const enfant = geler([{ texte: 'src/a' }])
  const racine = geler({ enfant, autre: [true, null] })
  const exacte = cle(racine)
  assert.equal(exacte, cle({ autre: [true, null], enfant: [{ texte: 'src/a' }] }, null))
  assert.equal(cle(racine), exacte)
  const exterieur = {}
  p.formesDesArguments.set(exterieur, forme('src/exterieur'))
  assert.equal(cle(racine), exacte)
  p.formesDesArguments.set(enfant, undefined)
  assert.equal(cle(racine), exacte)
  assert.equal(p.formesDesArguments.set(enfant, forme('src/a')), p.formesDesArguments)
  const avecForme = cle(racine)
  assert.notEqual(avecForme, exacte)
  assert.equal(avecForme, cle(racine, null))
  p.formesDesArguments.set(enfant, p.formesDesArguments.get(enfant))
  assert.equal(p.formesDesArguments.delete({}), false)
  assert.equal(cle(racine), avecForme)
  p.formesDesArguments.set(enfant, forme('src/b'))
  assert.notEqual(cle(racine), avecForme)
  assert.equal(p.formesDesArguments.delete(enfant), true)
  assert.equal(cle(racine), exacte)
  const mutable = { v: true }
  const parent = Object.freeze({ mutable })
  const avant = cle(parent)
  mutable.v = false
  assert.notEqual(cle(parent), avant)
  const expression = { k: 'lit', v: 'src/c' }
  const tableau = geler([{ texte: 'src/c' }])
  p.formesDesArguments.set(tableau, Object.freeze({ e: expression, ctx: geler({ f: 'banc.mjs', env: null }) }))
  const avantExpression = cle(tableau)
  expression.v = 'src/d'
  assert.notEqual(cle(tableau), avantExpression)
  const env = { args: [], fn: 'f' }
  const tableauEnv = geler([{ texte: 'src/e' }])
  p.formesDesArguments.set(tableauEnv, Object.freeze({ e: geler({ k: 'param', fn: 'f', index: 0, nom: 'd' }), ctx: Object.freeze({ f: 'banc.mjs', env }) }))
  const avantEnv = cle(tableauEnv)
  env.fn = 'g'
  assert.notEqual(cle(tableauEnv), avantEnv)
  const pendantEncodage = geler([{ texte: 'src/f' }])
  const avantEncodage = cle(pendantEncodage, null)
  p.cleCanonique(({ referenceDe }) => {
    const reference = referenceDe(pendantEncodage)
    p.formesDesArguments.set(pendantEncodage, forme('src/f'))
    return reference
  }, pendantEncodage, cache, 'strict')
  assert.notEqual(cle(pendantEncodage), avantEncodage)
  assert.equal(cle(pendantEncodage), cle(pendantEncodage, null))
  const nonStrict = geler({ v: [true] })
  assert.equal(cle(nonStrict, cache, 'texte'), cle(nonStrict, null, 'texte'))
  const prototype = Object.getOwnPropertyDescriptor(Object.prototype, 'certificat2586')
  const toJSON = Object.getOwnPropertyDescriptor(Array.prototype, 'toJSON')
  try {
    Object.defineProperty(Object.prototype, 'certificat2586', { configurable: true, value: true })
    assert.equal(cle(racine), null)
    delete Object.prototype.certificat2586
    Object.defineProperty(Array.prototype, 'toJSON', { configurable: true, value: () => { throw new Error('toJSON exécuté') } })
    assert.equal(cle(racine), null)
  } finally {
    if (prototype) Object.defineProperty(Object.prototype, 'certificat2586', prototype)
    else delete Object.prototype.certificat2586
    if (toJSON) Object.defineProperty(Array.prototype, 'toJSON', toJSON)
    else delete Array.prototype.toJSON
  }
  assert.equal(cle(racine), exacte)
})

// #2586
test('façade des formes : contrat natif, absence, undefined, chaîne et contournement refusé', () => {
  const p = clesDuDepot()
  const table = p.formesDesArguments
  assert.equal(Object.isFrozen(table), true)
  const a = Object.freeze({ v: true })
  const b = {}
  assert.equal(table.has(a), false)
  assert.equal(table.get(a), undefined)
  assert.equal(table.set(a, undefined).set(b, a), table)
  assert.equal(table.has(a), true)
  assert.equal(table.get(a), undefined)
  assert.equal(table.get(b), a)
  assert.equal(table.delete(a), true)
  assert.equal(table.has(a), false)
  assert.equal(table.delete(a), false)
  const native = new WeakMap()
  for (const invalide of [null, undefined, 0, 'a', true, Symbol.for('2586')]) {
    assert.equal(table.get(invalide), native.get(invalide))
    assert.equal(table.has(invalide), native.has(invalide))
    assert.equal(table.delete(invalide), native.delete(invalide))
    assert.throws(() => table.set(invalide, b), TypeError)
  }
  const symbole = Symbol('2586')
  assert.equal(table.set(symbole, b), table)
  assert.equal(table.get(symbole), b)
  for (const methode of ['get', 'has', 'set', 'delete'])
    assert.throws(() => WeakMap.prototype[methode].call(table, b, a), TypeError)
  const cache = new WeakMap()
  const cle = () => p.cle(a, 'strict', cache)
  const avant = cle()
  assert.throws(() => table.set(0, b), TypeError)
  assert.equal(cle(), avant)
})

// #2586
test('clés canoniques : partition de la valeur complète sur DAG partagé, réallocation, ordre, formes, contextes et cycles', async (t) => {
  const partition = (observations, nom) => {
    let egales = 0
    let distinctes = 0
    for (let i = 0; i < observations.length; i++) for (let j = i + 1; j < observations.length; j++) {
      const [a, b] = [observations[i], observations[j]]
      const memeOracle = a.oracle === b.oracle
      if (memeOracle) egales++
      else distinctes++
      if ((a.cle === b.cle) !== memeOracle) assert.fail(`${nom} : ${a.nom} / ${b.nom}, clés ${a.cle === b.cle ? 'égales' : 'distinctes'}`)
    }
    assert.ok(egales && distinctes, `${nom} : la matrice porte des paires égales et distinctes`)
  }
  const evaluateur = evaluateurDeLecture()
  /** L'évaluation publique de l'expression d'une forme lit-elle son contexte ? Un espion pris pour contexte le dit. */
  const litLeContexte = (forme) => {
    let lu = false
    const lire = () => { lu = true }
    evaluateur.valeurs(forme.e, new Proxy({}, { get: lire, has: lire, ownKeys: () => { lire(); return [] }, getOwnPropertyDescriptor: lire }))
    return lu
  }
  /** La valeur COMPLÈTE de `x` à l'instant de l'observation : chaque argument porte ses valeurs, l'expression de sa forme
   *  et le contexte entier que son évaluation lit ; son texte (`inspect`, clés triées, cycles nommés) est l'oracle. */
  const complet = (c, x, vus = new Map()) => {
    if (x === null || typeof x !== 'object') return x
    if (vus.has(x)) return vus.get(x)
    const forme = c.formesDesArguments.get(x)
    const copie = forme ? {} : Array.isArray(x) ? [] : {}
    vus.set(x, copie)
    if (forme) Object.assign(copie, { valeurs: x.map((y) => complet(c, y, vus)), e: complet(c, forme.e, vus), ctx: litLeContexte(forme) ? complet(c, forme.ctx, vus) : null })
    else for (const nom of Object.keys(x)) copie[nom] = complet(c, x[nom], vus)
    return copie
  }
  const texteComplet = (c, x) => inspect(complet(c, x), { depth: Infinity, sorted: true, maxArrayLength: Infinity, maxStringLength: Infinity, breakLength: Infinity })
  const observerArgs = (c, nom, args) => ({ nom, cle: c.cleDesArgs(args), oracle: texteComplet(c, args) })
  const observerValeur = (c, nom, v) => ({ nom, cle: c.cleDe(v), oracle: texteComplet(c, v) })
  const parametre = { k: 'param', fn: 'g', index: 0, nom: 'p' }
  const dag = (c, profondeur, variante = {}) => {
    let args = null
    for (let niveau = 0; niveau <= profondeur; niveau++) {
      const enfant = args
      args = Array.from({ length: 2 }, () => {
        const a = [{ texte: 'src/a' }]
        const expression = variante.forme && niveau === profondeur ? { k: 'liste', v: [parametre] } : { ...parametre }
        c.formesDesArguments.set(a, { e: variante.lie ? { k: 'lie', de: expression, ctx: { f: 'banc.mjs', env: enfant ? { fn: 'f', args: enfant } : null } } : expression,
          ctx: { f: variante.module && niveau === profondeur ? 'autre.mjs' : 'banc.mjs', env: enfant ? { fn: 'f', args: enfant } : null } })
        return a
      })
    }
    return args
  }
  const arbre = (c, profondeur) => Array.from({ length: 2 }, () => {
    const a = [{ texte: 'src/a' }]
    c.formesDesArguments.set(a, { e: parametre, ctx: { f: 'banc.mjs', env: profondeur ? { fn: 'f', args: arbre(c, profondeur - 1) } : null } })
    return a
  })
  const lie = (c, forme, texte = 'src/a') => {
    const a = [{ texte }]
    c.formesDesArguments.set(a, { e: forme, ctx: { f: 'banc.mjs', env: null } })
    return [a]
  }
  const cycle = (c, texte) => {
    const a = [{ texte }]
    const args = [a]
    c.formesDesArguments.set(a, { e: parametre, ctx: { f: 'banc.mjs', env: { fn: 'f', args } } })
    return args
  }
  const contextes = {
    'parent relais': () => ({ f: 'banc.mjs', env: { fn: 'f', args: [[{ texte: 'src/x' }]], parent: { fn: 'g', args: null } } }),
    'parent relais #2': () => ({ f: 'banc.mjs', env: { fn: 'f', args: [[{ texte: 'src/x' }]], parent: { fn: 'g', args: null } } }),
    'parent lié': () => ({ f: 'banc.mjs', env: { fn: 'f', args: [[{ texte: 'src/x' }]], parent: { fn: 'g', args: [[{ texte: 'docs/y' }]] } } }),
    'parent absent': () => ({ f: 'banc.mjs', env: { fn: 'f', args: [[{ texte: 'src/x' }]], parent: null } }),
    'fonction g': () => ({ f: 'banc.mjs', env: { fn: 'g', args: [[{ texte: 'src/x' }]], parent: null } }),
    'sans arguments': () => ({ f: 'banc.mjs', env: { fn: 'f', args: null, parent: null } }),
    'sans environnement': () => ({ f: 'banc.mjs', env: null }),
    'preuve booléenne': () => ({ f: 'banc.mjs', env: { fn: 'f', args: [[{ texte: 'src/x' }]], parent: null }, preuveBooleenne: true }),
    'paramètres': () => ({ f: 'banc.mjs', env: { fn: 'f', args: [[{ texte: 'src/x' }]], params: [{ nom: 'q' }], parent: null } }),
    'paramètres défaut': () => ({ f: 'banc.mjs', env: { fn: 'f', args: [[{ texte: 'src/x' }]], params: [{ nom: 'q', defaut: { k: 'lit', v: 'src/d' } }], parent: null } }),
  }
  const enContexte = (c, ctx, e = parametre) => {
    const a = [{ texte: 'src/a' }]
    c.formesDesArguments.set(a, { e, ctx })
    return [a]
  }
  const lambda = (args) => ({ lambda: { id: 'lambda:1', sites: [], retours: [] }, ctx: { f: 'banc.mjs', env: { fn: 'f', args } } })
  /** Une expression de chaque évaluation de `valeurs` qui ne lit pas son contexte, et des témoins qui le lisent. */
  const expressions = {
    lie: () => ({ k: 'lie', de: parametre, ctx: { f: 'banc.mjs', env: { fn: 'g', args: [[{ texte: 'src/l' }]], parent: null } } }),
    booleen: () => ({ k: 'booleen', v: true }), scalaire: () => ({ k: 'scalaire', v: '1' }), native: () => ({ k: 'native', nom: 'String' }),
    lit: () => ({ k: 'lit', v: 'src/a' }), chemin: () => ({ k: 'chemin', v: 'src' }), espace: () => ({ k: 'espace', racine: 'r', chemin: '' }),
    couverture: () => ({ k: 'couverture', origine: 'o', raison: 'r' }), non: () => ({ k: 'non', raison: 'r' }),
    transforme: () => ({ k: 'transforme', raison: 'r', v: parametre }),
    'témoin fn': () => ({ k: 'fn', id: 'f' }),
  }
  for (const ferme of [false, true]) {
    const nomDuRegime = ferme ? 'fermé' : 'ouvert'
    const c = clesDuDepot(ferme)
    const args = []
    for (const profondeur of [0, 3, 6]) for (const variante of [{}, { forme: true }, { module: true }, { lie: true }]) for (const copie of [1, 2])
      args.push(observerArgs(c, `dag ${profondeur} ${JSON.stringify(variante)} #${copie}`, dag(c, profondeur, variante)))
    for (const profondeur of [0, 3, 6]) args.push(observerArgs(c, `arbre ${profondeur}`, arbre(c, profondeur)))
    const ordre = () => [[{ texte: 'src/a' }], [{ texte: 'docs/b' }]]
    args.push(observerArgs(c, 'ordre', ordre()), observerArgs(c, 'ordre #2', ordre()), observerArgs(c, 'ordre inverse', ordre().reverse()))
    for (const [nom, forme] of [['scalaire', { k: 'lit', v: 'src/a' }], ['liste', { k: 'liste', v: [{ k: 'lit', v: 'src/a' }] }], ['scalaire #2', { k: 'lit', v: 'src/a' }]])
      args.push(observerArgs(c, `forme ${nom}`, lie(c, forme)))
    if (!ferme) for (const [nom, texte] of [['cycle', 'src/a'], ['cycle #2', 'src/a'], ['cycle docs', 'docs/b']])
      args.push(observerArgs(c, nom, cycle(c, texte)))
    for (const [nom, ctx] of Object.entries(contextes)) {
      args.push(observerArgs(c, `contexte ${nom}`, enContexte(c, ctx())))
      for (const v of [false, true]) args.push(observerArgs(c, `constante ${v} en contexte ${nom}`, enContexte(c, ctx(), { k: 'booleen', v })))
      for (const [k, expression] of Object.entries(expressions)) args.push(observerArgs(c, `${k} en contexte ${nom}`, enContexte(c, ctx(), expression())))
    }
    partition(args, `arguments ${nomDuRegime}`)
    const valeurs = [
      observerValeur(c, 'objet', { objet: { fichier: { k: 'lit', v: 'src/a' } }, ctx: { f: 'banc.mjs', env: null } }),
      observerValeur(c, 'objet #2', structuredClone({ objet: { fichier: { k: 'lit', v: 'src/a' } }, ctx: { f: 'banc.mjs', env: null } })),
      observerValeur(c, 'objet docs', { objet: { fichier: { k: 'lit', v: 'docs/a' } }, ctx: { f: 'banc.mjs', env: null } }),
      observerValeur(c, 'champs b,a', { objet: { b: 'x', a: 'y' }, ctx: { f: 'banc.mjs', env: null } }),
      observerValeur(c, 'champs a,b', { objet: { a: 'y', b: 'x' }, ctx: { f: 'banc.mjs', env: null } }),
      observerValeur(c, 'lambda scalaire', lambda(lie(c, { k: 'lit', v: 'src/a' }))),
      observerValeur(c, 'lambda liste', lambda(lie(c, { k: 'liste', v: [{ k: 'lit', v: 'src/a' }] }))),
      observerValeur(c, 'lambda scalaire #2', lambda(lie(c, { k: 'lit', v: 'src/a' }))),
      observerValeur(c, 'lambda en contexte relais', lambda(enContexte(c, contextes['parent relais']()))),
      observerValeur(c, 'lambda en contexte absent', lambda(enContexte(c, contextes['parent absent']()))),
    ]
    if (!ferme) for (const [nom, fabriquer] of [['boucle grand-parent', () => { const o = {}; o.a = { b: o }; return o }],
      ['boucle parent', () => { const o = {}; const a = {}; a.b = a; o.a = a; return o }], ['boucle grand-parent #2', () => { const o = {}; o.a = { b: o }; return o }]])
      valeurs.push(observerValeur(c, nom, { objet: fabriquer(), ctx: { f: 'banc.mjs', env: null } }))
    partition(valeurs, `valeurs ${nomDuRegime}`)
    const profond = c.texteDeCle(c.cleDesArgs(dag(c, 32)))
    assert.equal(c.texteDeCle(c.cleDesArgs(dag(c, 32))), profond)
    assert.notEqual(c.texteDeCle(c.cleDesArgs(dag(c, 32, { forme: true }))), profond)
    assert.ok(profond.length < 5 * c.texteDeCle(c.cleDesArgs(dag(c, 8))).length, nomDuRegime)
    if (ferme) continue
    const repetes = dag(c, 4)
    const enfant = c.formesDesArguments.get(repetes[0]).ctx.env.args
    const formeEnfant = c.formesDesArguments.get(enfant[0])
    const etats = []
    const noter = (nom) => etats.push(observerArgs(c, nom, repetes))
    noter('initial')
    const forme = c.formesDesArguments.get(repetes[0])
    forme.e.index = 1
    noter('expression mutée')
    forme.e.index = 0
    noter('expression rétablie')
    forme.ctx.f = 'autre.mjs'
    noter('module muté')
    forme.ctx.f = 'banc.mjs'
    forme.ctx.env.parent = { fn: 'g', args: null }
    noter('parent posé')
    delete forme.ctx.env.parent
    noter('parent retiré')
    c.formesDesArguments.set(enfant[0], { ...formeEnfant, e: { k: 'liste', v: [formeEnfant.e] } })
    noter('forme d’enfant réallouée')
    c.formesDesArguments.set(enfant[0], formeEnfant)
    noter('forme d’enfant rétablie')
    enfant[0][0].texte = 'docs/enfant'
    noter('valeur d’enfant mutée')
    enfant[0][0].texte = 'src/a'
    noter('valeur d’enfant rétablie')
    partition(etats, `mutations ${nomDuRegime}`)
    let contenu = 'src/a'
    const accesseur = { objet: { get texte() { return contenu } } }
    const lectures = []
    for (const valeur of ['src/a', 'docs/mutation', 'src/a']) {
      contenu = valeur
      lectures.push(observerValeur(c, `accesseur ${valeur}`, accesseur))
    }
    partition(lectures, 'accesseur')
  }
  const fonction = () => {}
  const avecJSON = () => {}
  avecJSON.toJSON = () => 'fonction'
  const creux = tableauCreux()
  assert.equal(creux.length, 2)
  assert.equal(Object.hasOwn(creux, 0), false)
  const descripteurs = [-0, 0, NaN, Infinity, null, undefined, fonction, Symbol('s'), avecJSON, 'fonction', { b: 2, a: 1 }, { a: 1, b: 2 },
    { a: undefined, b: fonction, c: null }, { c: null }, creux, [null, 1], [1, null], '\\u0000"[]{}', { toJSON: () => ({ b: 2, a: 1 }) },
    'S3:L;', 'L;', 'N7;', '7', 7, [7], { a: 7 }, [['a', 7]], [8], [], {}, true, 'B1;', new Proxy(['enfant', 7], {}), ['enfant', 7]]
  const projection = (c, ds, mode) => c.cleCanonique(({ interner, tuple }) => interner(tuple(...ds.map(interner))), null, null, mode)
  const circulaire = {}
  circulaire.a = circulaire
  const tableauCirculaire = []
  tableauCirculaire.push(tableauCirculaire)
  for (const option of ['texte', 'strict', 'cellules']) {
    const c = clesDuDepot()
    const nom = `projection ouvert ${option}`
    partition(descripteurs.flatMap((x, i) => descripteurs.map((y, j) => ({ nom: `${i},${j}`, cle: projection(c, [['d', x], ['d', y]], option), oracle: JSON.stringify([['d', x], ['d', y]]) }))), nom)
    for (const d of [1n, circulaire, tableauCirculaire]) {
      assert.throws(() => JSON.stringify([['d', d]]), TypeError)
      assert.throws(() => projection(c, [['d', d]], option), /^Error: CLE_DOMAINE_JSON$/, nom)
    }
  }
  t.diagnostic('Partition des clés = partition de la valeur complète (formes et contextes que leur évaluation lit) et du JSON des projections, dans chaque régime et option atteignables')
})

// #2586
test('clés canoniques : noyau fermé sans clé à mode, hors domaine JSON nommé, pile débordée refusée par régime', () => {
  const ferme = clesDuDepot(true)
  const ouvert = clesDuDepot()
  const exports = ['cleDe', 'cleDesArgs', 'composerCle', 'formesDesArguments', 'texteDeCle', 'uniques']
  assert.deepEqual(Object.keys(ferme).sort(), exports)
  assert.deepEqual(Object.keys(clesDeLEvaluateur(false)).sort(), ['cleCanonique', ...exports])
  const valeur = { objet: { a: [1] } }
  const cellule = ferme.cleDe(valeur)
  assert.notEqual(ferme.texteDeCle(cellule), cellule)
  assert.equal(ouvert.cleDe(valeur), ferme.texteDeCle(cellule))
  for (const mode of ['inconnu', undefined, 'toString']) assert.throws(() => ouvert.cle(valeur, mode), /CLE_MODE_INCONNU/)
  for (const c of [ouvert, ferme]) assert.throws(() => c.cleDe({ objet: { a: 1n } }), /^Error: CLE_DOMAINE_JSON$/)
  const { proxy: revoque, revoke } = Proxy.revocable({}, {})
  revoke()
  const nomme = (e) => e.message === 'CLE_DOMAINE_JSON' && e.cause instanceof TypeError
  for (const regime of [false, true]) {
    const c = clesDeLEvaluateur(regime)
    const surfaces = { cleDe: () => c.cleDe(revoque), cleDesArgs: () => c.cleDesArgs([revoque]), uniques: () => c.uniques([revoque, revoque]),
      composerCle: () => c.composerCle('d', revoque), objet: () => c.cleDe({ objet: { a: revoque } }),
      ...regime ? {} : { cleCanonique: () => c.cleCanonique(({ referenceDe }) => referenceDe(revoque), null, null, 'texte') } }
    for (const [nom, appel] of Object.entries(surfaces)) assert.throws(appel, nomme, `${regime ? 'fermé' : 'ouvert'} ${nom}`)
  }
  const union = { k: 'union', v: [{ k: 'objet', v: { a: { k: 'lit', v: 'src/a' } } }, { k: 'objet', v: { b: { k: 'lit', v: 'docs/b' } } }] }
  assert.equal(evaluer(union).length, 2)
  const lit = { k: 'lit', v: 'src/a' }
  const un = { k: 'scalaire', v: '1' }
  const paresseuses = { chaine: { k: 'chaine', de: lit }, elements: { k: 'elementItere', de: lit }, indice: { k: 'indice', de: lit, nom: 0, texte: 't' },
    opaques: { k: 'elementItere', de: { k: 'projection', de: lit, v: [] } }, descendre: { k: 'aplatir', de: lit, profondeur: un },
    niveau: { k: 'aplatir', de: { k: 'liste', v: [lit] }, profondeur: un } }
  for (const [nom, e] of Object.entries(paresseuses)) assert.doesNotThrow(() => evaluer(e), nom)
  const cleChaude = () => ferme.cleDe({ objet: { a: 'texte réutilisé' } })
  for (const prototype of [Object.prototype, Array.prototype]) {
    cleChaude()
    const avant = Object.getOwnPropertyDescriptor(prototype, 'toJSON')
    Object.defineProperty(prototype, 'toJSON', { configurable: true, value: () => undefined })
    try {
      assert.throws(() => evaluer(union), /CLE_DOMAINE_JSON/)
      for (const c of [clesDuDepot(), clesDuDepot(true)]) {
        assert.throws(() => c.cleDe({ objet: { a: 1 } }), /CLE_DOMAINE_JSON/)
        assert.throws(() => c.cleDesArgs([[{ texte: 'src/a' }]]), /CLE_DOMAINE_JSON/)
      }
      for (const mode of ['strict', 'cellules']) assert.equal(clesDuDepot().cle({ a: [1] }, mode), null)
      const panne = new TypeError('projection du scalaire')
      Object.defineProperty(prototype, 'toJSON', { configurable: true, value() {
        if (Array.isArray(this) && this[0] === 'string' && this[1] === 'texte réutilisé') throw panne
        return this
      } })
      assert.throws(cleChaude, (e) => nomme(e) && e.cause === panne)
    } finally {
      if (avant) Object.defineProperty(prototype, 'toJSON', avant)
      else delete prototype.toJSON
    }
  }
  const precedent = Object.getOwnPropertyDescriptor(Array.prototype, 'toJSON')
  const tardive = { objet: { get champ() {
    Object.defineProperty(Array.prototype, 'toJSON', { configurable: true, value: () => undefined })
    return 'élément'
  } } }
  try {
    assert.throws(() => ferme.cleDe(tardive), /CLE_DOMAINE_JSON/)
  } finally {
    if (precedent) Object.defineProperty(Array.prototype, 'toJSON', precedent)
    else delete Array.prototype.toJSON
  }
  const profond = () => {
    let v = { texte: 'src/a' }
    for (let i = 0; i < 100000; i++) v = { objet: v }
    return v
  }
  for (const c of [clesDuDepot(), clesDuDepot(true)]) assert.throws(() => c.cleDe(profond()), RangeError)
  for (const mode of ['strict', 'cellules']) assert.equal(clesDuDepot().cle(profond(), mode), null)
})
