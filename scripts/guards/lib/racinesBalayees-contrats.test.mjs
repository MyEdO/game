// Les contrats Source : provenance, Git, retours gardés, retour normal nul et plage réelle.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { posix } from 'node:path'
import { runInNewContext } from 'node:vm'
import { readFileSync, writeFileSync, renameSync, rmSync } from 'node:fs'
import { instanceDeDepot } from './depotGabarit.mjs'
import { perimetreDuDepot } from '../../test/perimetre.mjs'
import { evaluateurDuDepot } from './racinesBalayees.mjs'
import { encoderLecture } from './racines/encodage.mjs'
import {
  lire,
  evaluerLot,
  racinesDe,
  evaluateurDe,
  surInstance,
  CORPUS_SRC,
  CORPUS_SOURCE,
  couvert,
  contratInvalideApresCacheChaud,
  BANC,
  depotDuConsommateur,
  retenuParChaqueTouche,
} from './racinesBalayeesDeBanc.mjs'
import { tableTotale } from '../../../src/lib/tableTotale.ts'

/** Les modules RÉELS de l'hôte git que ces contrats lisent, chemin depuis `scripts/guards/lib/` ↦ texte. */
const HOTE_GIT = tableTotale(['gitPorte.mjs', ...['commande', 'images', 'reperes', 'verdict'].map((m) => `git/${m}.mjs`)],
  (f) => readFileSync(new URL(`./${f}`, import.meta.url), 'utf8'))

// #2586
test('image Git déclarée : nouveau producteur, alias et même sélecteur canonique', () => {
  const modules = { 'porte.mjs': "export function nouveau(){return opaque()};export function listerImage(){return opaque()};export const CONTRATS_DE_DERIVATION=[{fonction:nouveau,retour:{type:'collection',element:{type:'imageGit',porte:'listerImage'}}},{fonction:listerImage,retour:{type:'collection',element:{type:'imageGit',porte:'listerImage'}}}]",
    'b.mjs': "import {nouveau as autre,listerImage as canon} from './porte.mjs';readFileSync(autre('','HEAD','src/a','docs/b'));readFileSync(canon('','HEAD','src/a','docs/b'));readFileSync(autre('','HEAD',opaque()))" }
  const e = evaluateurDe(modules)
  const trace = e.tracer(() => e.sitesDe('b.mjs'))
  assert.deepEqual(e.tracer(() => e.sitesDe('b.mjs')), trace)
  const racines = trace.resultat.filter((s) => !s.relais && s.appel === 'readFileSync').map((s) => s.valeurs)
  assert.deepEqual(racines[0], [{ chemin: 'src/a', sous: 'image Git : tHEAD' }, { chemin: 'docs/b', sous: 'image Git : tHEAD' }])
  assert.deepEqual(racines[1], racines[0])
  assert.match(racines[2][0].sous, /couverture corpus entier.*porte.mjs#nouveau/)
  const lot = { 'porte.mjs': "export function nouveau(){return opaque()};export const CONTRATS_DE_DERIVATION=[{fonction:nouveau,retour:{type:'collection',element:{type:'imageGit',porte:'lireEnLot'}}}]",
    'b.mjs': "import {nouveau as lire} from './porte.mjs';readFileSync(lire('','HEAD',['src/a','docs/b'],opaque()))" }
  assert.deepEqual(racinesDe(lot, 'b.mjs'), [[{ chemin: 'src/a', sous: 'image Git : tHEAD' }, { chemin: 'docs/b', sous: 'image Git : tHEAD' }]])
})

// #2586
test('hôte Git : lectures et retours gardent les options directes et aliasées', () => {
  for (const options of ['', ',{}', ",{env:{GIT_DIR:'hors'}}", ',opaque()']) {
    const modules = { ...HOTE_GIT,
      'b.mjs': `import {depotDe} from './gitPorte.mjs';import {listerImage as liste} from './git/images.mjs';const h=depotDe(''${options});const alias=h;const a=liste(h,'HEAD','src/a');const b=liste(alias,'HEAD','src/a');readFileSync(a);readFileSync(b)` }
    const e = evaluateurDe(modules)
    const trace = e.tracer(() => e.sitesDe('b.mjs'))
    assert.deepEqual(e.tracer(() => e.sitesDe('b.mjs')), trace)
    const sites = trace.resultat.filter((s) => !s.relais)
    const lectures = sites.filter((s) => s.appel === 'listerImage').map((s) => s.valeurs)
    const retours = sites.filter((s) => s.appel === 'readFileSync').map((s) => s.valeurs)
    assert.equal(lectures.length, 2)
    assert.equal(retours.length, 2)
    for (const xs of [...lectures, ...retours]) {
      if (options) {
        assert.equal(xs.some((x) => x.chemin === 'src/a'), false)
        assert.match(xs[0].sous, /couverture corpus entier.*options de poignée sans hôte prouvé/)
      } else assert.equal(xs[0].chemin, 'src/a')
    }
  }
})

// #2586
test('formes liées : deux ordres, cache, alias et requêtes rejouées', () => {
  for (const ordre of [['scalaire', 'collection'], ['collection', 'scalaire']]) {
    const modules = { 'p.mjs': 'export function lire(x){readFileSync(String(x))}',
      'b.mjs': "import {lire as relai} from './p.mjs';" + ordre.map((x) => `relai(${x === 'scalaire' ? "'src/a'" : "['src/a']"})`).join(';') }
    const e = evaluateurDe(modules)
    const a = e.tracer(() => e.sitesDe('b.mjs'))
    assert.deepEqual(a, e.tracer(() => e.sitesDe('b.mjs')))
    assert.deepEqual(a.resultat.filter((s) => !s.relais).map((s) => s.valeurs),
      ordre.map((x) => x === 'scalaire' ? [{ chemin: 'src/a' }] : [{ non: 'conversion String non scalaire' }]))
    assert.ok(a.requetes.has(JSON.stringify(['lecture', 'p.mjs'])))
    const local = { 'b.mjs': 'function relai(x){readFileSync(String(x))};' + ordre.map((x) => `relai(${x === 'scalaire' ? "'src/a'" : "['src/a']"})`).join(';') }
    assert.deepEqual(racinesDe(local, 'b.mjs'), ordre.map((x) => x === 'scalaire' ? [{ chemin: 'src/a' }] : [{ non: 'conversion String non scalaire' }]))
  }
})

// #2586
test('retour de paramètres : tuples, colonnes et String sans cellules parasites', () => {
  const modules = { 'p.mjs': 'export function identite(x){return x}',
    'b.mjs': "import {identite as rendre} from './p.mjs';const t=[['src/a','docs/b'],['src/c','docs/d']];readFileSync(rendre(t).map(String));for(const [p,q] of rendre(t)){readFileSync(p);readFileSync(q)}" }
  assert.deepEqual(racinesDe(modules, 'b.mjs'), [[{ non: 'conversion String non scalaire' }],
    [{ chemin: 'src/a' }, { chemin: 'src/c' }], [{ chemin: 'docs/b' }, { chemin: 'docs/d' }]])
})

// #2586
test('preuve de branche : mutation, défaut, getter et étalement', () => {
  for (const [fonction, argument] of [
    ["function choisir(o){o.types=true;if(o.types)return 'docs/b';return 'src/a'}", '{types:false}'],
    ["function choisir(o={types:false}){o.types=true;if(o.types)return 'docs/b';return 'src/a'}", ''],
    ["function choisir({types=false}){if(types)return 'docs/b';return 'src/a'}", '{get types(){return true}}'],
    ["function choisir(o){if(o.types)return 'docs/b';return 'src/a'}", '{...opaque(),types:false}'],
  ]) {
    const r = racinesDe({ 'b.mjs': fonction + `;readFileSync(choisir(${argument}))` }, 'b.mjs')[0]
    assert.ok(r.some((x) => x.chemin === 'docs/b'), JSON.stringify(r))
    assert.ok(r.some((x) => x.chemin === 'src/a'), JSON.stringify(r))
  }
})

// #2586
test('souillure par champ statique : une écriture de x.a ne souille pas la lecture de x.b', () => {
  assert.deepEqual(racinesDe({ 'b.mjs': "const p={snapshot:'src/a',installe:false};p.installe=true;readFileSync(p.snapshot)" }, 'b.mjs'), [[{ chemin: 'src/a' }]])
})

// #2586
test('souillure par champ : un champ calculé ou le champ lu lui-même gardent la liaison opaque', () => {
  for (const ecriture of ['p[process.argv[2]]=true', "p.snapshot='docs/b'"]) {
    const r = racinesDe({ 'b.mjs': "const p={snapshot:'src/a',installe:false};" + ecriture + ";readFileSync(p.snapshot)" }, 'b.mjs')[0]
    assert.ok(r.some((x) => x.non === 'p réaffectée'), JSON.stringify(r))
  }
})

// #2586
const casDeProvenance = (a = 'a.mjs', b = 'b.mjs') => [
  ['opaque', {
    [a]: "export const ROOTS=['src/a']; export function scan(roots){return roots.flatMap(root=>[root])}",
    [b]: "import {ROOTS,scan} from './a.mjs'; function run({roots=ROOTS}={}){const inventory=()=>scan(roots);return inventory()};for(const p of run())readFileSync(p)",
  }],
  ['descendre', {
    [a]: "export const ROOT='src/a'; export function scan(rows){return rows.flat()}",
    [b]: "import {ROOT,scan} from './a.mjs';for(const p of scan([[ROOT]]))readFileSync(p)",
  }],
  ['niveau', {
    [a]: "export const ROOT='src/a'; export function scan(row){return [row].flat()}",
    [b]: "import {ROOT,scan} from './a.mjs';readFileSync(scan([ROOT]))",
  }],
]

for (const [frontiere, sources] of casDeProvenance()) test(`provenance entre modules : ${frontiere}`, () => {
  const lectures = Object.entries(sources).map(([f, texte]) => [f, lire(f, texte)])
  const resolutions = [['b.mjs', './a.mjs', 'a.mjs']]
  const questions = [{ nature: 'sitesDe', f: 'b.mjs' }]
  const entree = { lectures: lectures.map(([f, lu]) => [f, encoderLecture(lu)]), resolutions, lecteurs: Object.keys(sources), questions }
  let attendu
  for (let allocation = 0; allocation < 2; allocation++) {
    const modules = new Map(allocation ? JSON.parse(JSON.stringify(lectures)) : lectures)
    const ev = evaluateurDuDepot({ lecture: (f) => modules.get(f) ?? null,
      cible: (f, spec) => {
        assert.deepEqual([f, spec], ['b.mjs', './a.mjs'])
        return 'a.mjs'
      }, peutLire: (f) => modules.has(f) })
    for (let tour = 0; tour < 2; tour++) {
      const { resultat, requetes } = ev.tracer(() => ev.sitesDe('b.mjs'))
      assert.deepEqual(resultat.filter((s) => !s.relais).map((s) => s.valeurs), [[{ chemin: 'src/a' }]])
      const publicVu = [{ ...questions[0], resultat, requetes: [...requetes].sort() }]
      attendu ??= publicVu
      assert.deepEqual(publicVu, attendu)
      const fermeVu = evaluerLot(entree)
      assert.deepEqual(fermeVu.map((r) => ({ ...r, requetes: r.requetes.sort() })), attendu)
    }
  }
})

// #2586
test('flat natif : niveau unique, paramètre, vide, opaque et méthode remplacée', () => {
  const modules = { 'b.mjs': "function identite(x){return x};readFileSync([[['src/a','docs/b']]].flat().map(String));readFileSync([identite(['src/a'])].flat().map(String));readFileSync([].flat().map(String));readFileSync([['src/a'],opaque()].flat().map(String));readFileSync([['src/a']].flat(inconnu()).map(String));const a=['src/a'];a.flat=()=>['docs/b'];readFileSync(a.flat().map(String))" }
  assert.deepEqual(racinesDe(modules, 'b.mjs'), [[{ non: 'conversion String non scalaire' }], [{ chemin: 'src/a' }],
    [{ chemin: 'src/a' }, { non: 'appel opaque' }], [{ non: 'profondeur flat non prouvée' }], [{ non: 'méthode flat mutée' }]])
})

// #2586
test('readdir : noms, Dirent, Buffer, options inconnues et homonyme', () => {
  const prefixe = "import {readdirSync as liste} from 'node:fs';import {join} from 'node:path';"
  const modules = { 'b.mjs': prefixe + "for(const n of liste('src')){readFileSync(n);readFileSync(join('src',n));readFileSync(join('docs',n));readFileSync(n.name)};for(const d of liste('src',{withFileTypes:true})){readFileSync(join('src',d.name));readFileSync(d.extra)};for(const b of liste('src',{encoding:'buffer'}))readFileSync(b);for(const u of liste('src',opaque()))readFileSync(u);function readdirSync(){return opaque()};for(const n of readdirSync('src'))readFileSync(n)" }
  const r = racinesDe(modules, 'b.mjs').filter((xs) => !xs.some((x) => x.chemin === 'src' && !x.sous))
  assert.deepEqual(r[0], [{ non: 'fragment de répertoire sans sa base' }])
  assert.ok(r[1][0].sous.includes('corpus:src'))
  assert.deepEqual(r[2], [{ non: 'fragment de répertoire hors de sa base' }])
  assert.ok(r[3][0].non)
  assert.ok(r[4][0].sous.includes('corpus:src'))
  assert.ok(r[5][0].non)
  assert.ok(r[6][0].non.includes('Buffer'))
  assert.ok(r[7][0].non.includes('indéterminées'))
  assert.ok(r.at(-1)[0].non)
})

// #2586
test('contrat Source N+1 : collection abstraite et objet partiel', () => {
  const contrat = "export const CONTRATS_DE_DERIVATION=[{fonction:nouveau,retour:{type:'collection',element:{type:'objetPartiel',champs:{fichier:{type:'chaine'}}}}}]"
  const modules = { 'n.mjs': 'export function nouveau(){return opaque()};' + contrat,
    'b.mjs': "import {nouveau as lire} from './n.mjs';for(const x of lire()){readFileSync(x.fichier);readFileSync(x.extra)};readFileSync(lire().map(String))" }
  const r = racinesDe(modules, 'b.mjs')
  assert.deepEqual(r[0], [couvert('n.mjs#nouveau:retour[].fichier', 'chaîne sans borne déclarée à la source')])
  assert.match(r[1][0].non, /propriété/)
  assert.deepEqual(r[2], [{ non: 'conversion String non scalaire' }])
})

// #2586
test('sélection réelle : tuple de paramètre importé', async () => {
  const colonne = posix.join('docs', 'b.md')
  const { racine, sha } = instanceDeDepot({ fichiers: {
    'p.mjs': 'export function identite(x){return x}',
    'scripts/banc.test.mjs': `import {readFileSync} from 'node:fs';import {identite} from '../p.mjs';for(const [p] of identite([['src/a.md',${JSON.stringify(colonne)}]]))readFileSync(p)`,
    'src/a.md': 'avant', [colonne]: 'colonne',
  } })
  try {
    writeFileSync(posix.join(racine, 'src/a.md'), 'après')
    assert.ok((await perimetreDuDepot(racine, { base: sha })).retenus.has('scripts/banc.test.mjs'))
  } finally { rmSync(racine, { recursive: true, force: true }) }
})

// #2586
test('Git Source : poignée opaque, enfant, images, pathspecs et racine nullable', () => {
  const modules = { ...HOTE_GIT, 'b.mjs': "import {depotDe,racineDe} from './gitPorte.mjs';import {listerImage} from './git/images.mjs';export const a=listerImage(depotDe('.'),'HEAD','src');export const b=listerImage(depotDe('.'),'INDEX','docs');export const c=listerImage(depotDe('sous'),'HEAD','src');export const d=listerImage(opaque(),'HEAD','src');export const e=listerImage(depotDe('.'),opaque(),'src');export const f=listerImage(depotDe('.'),'HEAD',opaque());export const g=listerImage(depotDe('.'),'HEAD','../hors');export const r=racineDe(depotDe('sous'));export const p=depotDe('.',{env:opaque()})" }
  const e = evaluateurDe(modules)
  const lu = lire('b.mjs', modules['b.mjs'])
  const valeur = (nom) => e.valeurs(lu.exports[nom], { f: 'b.mjs', env: null })
  assert.equal(valeur('a')[0].chemin, 'src')
  assert.equal(valeur('b')[0].chemin, 'docs')
  assert.notEqual(valeur('a')[0].sous, valeur('b')[0].sous)
  for (const nom of ['c','d','e','f','g']) assert.ok(valeur(nom)[0].couvertureCorpusEntier, nom)
  const r = valeur('r')
  assert.ok(r.some((x) => x.couvertureCorpusEntier))
  assert.ok(r.some((x) => x.non === 'valeur nulle'))
  assert.equal(r.some((x) => x.chemin === 'sous'), false)
  assert.ok(valeur('p')[0].poignee)
  assert.ok(valeur('p')[0].options.length)
  const trace = e.tracer(() => valeur('r'))
  assert.deepEqual(trace, e.tracer(() => valeur('r')))
})

// #2586
test('descripteurs Source : argument, champ et arguments restants', () => {
  const modules = { 'p.mjs': "export function champ(x){return opaque()};export function reste(...x){return opaque()};export const CONTRATS_DE_DERIVATION=[{fonction:champ,retour:{type:'argument',argument:0,champs:['fichier']}},{fonction:reste,retour:{type:'collection',element:{type:'reste',argument:0}}}]",
    'b.mjs': "import {champ,reste} from './p.mjs';readFileSync(champ({fichier:'src/a'}));readFileSync(reste('src/a','docs/b').map(String))" }
  assert.deepEqual(racinesDe(modules, 'b.mjs'), [[{ chemin: 'src/a' }], [{ chemin: 'src/a' }, { chemin: 'docs/b' }]])
})

// #2586
test('paramètre rest : forme de liste et tuples préservés', () => {
  const modules = { 'b.mjs': "function liste(...xs){return xs};readFileSync(liste('src/a','docs/b').map(String));readFileSync(liste(['src/a','docs/b']).map(String));readFileSync(liste().map(String))" }
  assert.deepEqual(racinesDe(modules, 'b.mjs'), [[{ chemin: 'src/a' }, { chemin: 'docs/b' }], [{ non: 'conversion String non scalaire' }]])
})

// #2586
test('noms de répertoire : String préserve la provenance du fragment', () => {
  const modules = { 'b.mjs': "import {readdirSync} from 'node:fs';import {join} from 'node:path';for(const n of readdirSync('src').map(String))readFileSync(join('src',n))" }
  assert.deepEqual(racinesDe(modules, 'b.mjs'), [[{ chemin: 'src' }], [couvert('corpus:src', 'descente par fragment de namespace susceptible de lien')]])
})

// #2586
test('retours gardés : options directes, défauts, objets et domaine indécidable', () => {
  const choisir = "export function choisir({types=false}={}) { if(!types) return ['src/a']; return {entrees:['docs/b']} }"
  const modules = (corps) => ({ 'options.mjs': choisir, 'banc.mjs': "import {choisir} from './options.mjs'; " + corps })
  for (const argument of ['', '{}', '{autre:true}', '{types:false}'])
    assert.deepEqual(racinesDe(modules(`readFileSync(choisir(${argument}))`), 'banc.mjs'), [[{ chemin: 'src/a' }]], argument)
  assert.deepEqual(racinesDe(modules('readFileSync(choisir({types:true})); readFileSync(choisir({types:true}).entrees)'), 'banc.mjs'), [[{ non: 'racine non chemin' }], [{ chemin: 'docs/b' }]])
  for (const argument of ['{types:inconnu()}', '{...opaque()}', 'o']) {
    const source = argument === 'o' ? 'const o={types:false}; o.types=true; ' : ''
    assert.deepEqual(racinesDe(modules(source + `readFileSync(choisir(${argument}))`), 'banc.mjs'), [[{ chemin: 'src/a' }, { non: 'racine non chemin' }]], argument)
  }
  assert.deepEqual(racinesDe(modules('const o={types:false}; modifier(o); readFileSync(choisir(o))'), 'banc.mjs'), [[{ chemin: 'src/a' }, { non: 'racine non chemin' }]])
})

// #2586
test('preuve d’objet : usages exposés conservent les branches sur sites et valeurs', () => {
  const concrete = []
  runInNewContext("function muter(o){o.flag=false};function choisir(o){muter(o);if(o.flag)return 'src/a';return 'docs/b'};readFileSync(choisir({flag:true}))", { readFileSync: (p) => concrete.push(p) })
  assert.deepEqual(concrete, ['docs/b'])
  const cas = [
    ['appel local', 'function muter(o){o.flag=false}', 'muter(o);'],
    ['appel importé', "import {muter} from './muter.mjs';", 'muter(o);'],
    ['appel inconnu', '', 'inconnu(o);'],
    ['récepteur', '', 'o.muter();'],
    ['alias appelé', 'function muter(o){o.flag=false}', 'const alias=o;muter(alias);'],
    ['alias écrit', '', 'const alias=o;alias.flag=false;'],
    ['stockage', '', 'const boite={o};boite.o.flag=false;'],
    ['capture', '', 'const changer=()=>{o.flag=false};changer();'],
    ['référence imbriquée', '', 'const alias=o.enfant;alias.flag=false;'],
    ['alias logique', '', 'const alias=o || {};alias.flag=false;'],
    ['alias conditionnel', '', 'const alias=inconnu()?o:{};alias.flag=false;'],
    ['alias virgule', '', 'const alias=(0,o);alias.flag=false;'],
    ['argument logique', '', 'inconnu(o && o);'],
  ]
  for (const [nom, avant, usage] of cas) {
    const source = `${avant};export function choisir(o){${usage}if(o.flag)return 'src/a';return 'docs/b'};readFileSync(choisir({flag:true}))`
    const modules = { 'banc.mjs': source, 'muter.mjs': 'export function muter(o){o.flag=false}' }
    const e = evaluateurDe(modules)
    const site = lire('banc.mjs', source).sites.find((s) => s.lecture === 'readFileSync')
    assert.deepEqual(e.sitesDe('banc.mjs').filter((s) => !s.relais).map((s) => s.valeurs), [[{ chemin: 'src/a' }, { chemin: 'docs/b' }]], nom)
    assert.deepEqual(e.valeurs(site.args[0], { f: 'banc.mjs', env: null }), [{ texte: 'src/a' }, { texte: 'docs/b' }], nom)
  }
})

// #2586
test('preuve d’objet : membres opaques présents ne deviennent pas absents', () => {
  const concrete = []
  runInNewContext("function choisir({flag=false}={}){if(flag)return 'src/a';return 'docs/b'};readFileSync(choisir({flag(){}}))", { readFileSync: (p) => concrete.push(p) })
  assert.deepEqual(concrete, ['src/a'])
  for (const membre of ['flag(){}', 'set flag(v){}', '[inconnu()](){}', 'get [inconnu()](){}']) {
    const modules = { 'banc.mjs': `function choisir({flag=false}={}){if(flag)return 'src/a';return 'docs/b'};readFileSync(choisir({${membre}}))` }
    assert.deepEqual(racinesDe(modules, 'banc.mjs'), [[{ chemin: 'src/a' }, { chemin: 'docs/b' }]], membre)
    const e = evaluateurDe(modules), site = lire('banc.mjs', modules['banc.mjs']).sites.find((s) => s.lecture === 'readFileSync')
    assert.deepEqual(e.valeurs(site.args[0], { f: 'banc.mjs', env: null }), [{ texte: 'src/a' }, { texte: 'docs/b' }], membre)
  }
})

// #2586
test('preuve d’objet : lectures seules, homonymes et scalaires restent spécialisés', () => {
  const source = "function autre(o){inconnu(o)};function choisir(o){if(o.flag)return 'src/a';return 'docs/b'};function scalaire(flag){inconnu(flag);const alias=flag;if(flag)return 'src/a';return 'docs/b'};readFileSync(choisir({flag:true}));readFileSync(scalaire(true));readFileSync(scalaire(false));const lambda=(o)=>{inconnu(o);if(o.flag)return 'src/a';return 'docs/b'};readFileSync(lambda({flag:true}));function defaut(o={flag:true}){inconnu(o);if(o.flag)return 'src/a';return 'docs/b'};readFileSync(defaut())"
  assert.deepEqual(racinesDe({ 'banc.mjs': source }, 'banc.mjs'), [[{ chemin: 'src/a' }], [{ chemin: 'src/a' }], [{ chemin: 'docs/b' }], [{ chemin: 'src/a' }, { chemin: 'docs/b' }], [{ chemin: 'src/a' }, { chemin: 'docs/b' }]])
})

// #2586
test('retours gardés : continuation certaine seulement, ternaires et lambdas', () => {
  const modules = { 'banc.mjs': "function choisir(flag) { if(flag){if(inconnu()) return 'src/a'} return 'src/b' } readFileSync(choisir(true)); const autre=(flag=false)=>flag?'docs/vrai':'src/faux'; readFileSync(autre()); readFileSync(autre(true)); function appliquer(callback,flag){return callback(flag)} readFileSync(appliquer((flag=false)=>{if(!flag) return 'src/lambda'; return 'docs/lambda'},false)); readFileSync(appliquer((flag=false)=>{if(!flag) return 'src/lambda'; return 'docs/lambda'},true))" }
  assert.deepEqual(racinesDe(modules, 'banc.mjs'), [[{ chemin: 'src/a' }, { chemin: 'src/b' }], [{ chemin: 'src/faux' }], [{ chemin: 'docs/vrai' }], [{ chemin: 'src/lambda' }], [{ chemin: 'docs/lambda' }]])
  assert.deepEqual(racinesDe({ 'banc.mjs': "function choisir(flag){if(flag){return 'src/a'}else{return 'src/b'} return 'docs/impossible'} readFileSync(choisir(true)); readFileSync(choisir(false)); readFileSync(choisir(inconnu()))" }, 'banc.mjs'), [[{ chemin: 'src/a' }], [{ chemin: 'src/b' }], [{ chemin: 'src/a' }, { chemin: 'src/b' }]])
})

// #2586
test('projection String : liaison native, rappels résolus et homonymes opaques', () => {
  const modules = { 'banc.mjs': "readFileSync(['src/a'].map(String)); readFileSync(['src/b'].map(x=>String(x))); function nomme(x){return 'docs/nomme'} readFileSync(['src/a'].map(nomme)); function masque(String){return ['src/a'].map(String)} readFileSync(masque(inconnu())); {const String=opaque(); readFileSync(['src/a'].map(String))}" }
  assert.deepEqual(racinesDe(modules, 'banc.mjs'), [[{ chemin: 'src/a' }], [{ chemin: 'src/b' }], [{ chemin: 'docs/nomme' }], [{ non: 'rappel String non résolu' }], [{ non: 'rappel String non résolu' }]])
  assert.deepEqual(racinesDe({ 'autre.mjs': 'export const String = opaque()', 'banc.mjs': "import {String} from './autre.mjs'; readFileSync(['src/a'].map(String))" }, 'banc.mjs'), [[{ non: 'rappel String non résolu' }]])
  assert.deepEqual(racinesDe({ 'autre.mjs': "export function rappel(){return 'docs/importe'}", 'banc.mjs': "import {rappel} from './autre.mjs'; readFileSync(['src/a'].map(rappel))" }, 'banc.mjs'), [[{ chemin: 'docs/importe' }]])
})

// #2586
test('projection String : opacité conservée, vide, tuples, objets et null converti', () => {
  const modules = { 'banc.mjs': "const c=choix?['src/a']:opaque(); readFileSync(c.map(String)); readFileSync([].map(String)); readFileSync([['src/a','colonne/b']].map(String)); readFileSync([['src/a','colonne/b']].map(x=>String(x))); readFileSync([{p:'src/a'}].map(String)); readFileSync([null].map(String)); readFileSync([false,42].map(String))" }
  assert.deepEqual(racinesDe(modules, 'banc.mjs'), [[{ chemin: 'src/a' }, { non: 'appel opaque' }], [{ non: 'conversion String non scalaire' }], [{ non: 'conversion String non scalaire' }], [{ non: 'conversion String non scalaire' }], [{ non: 'conversion String de valeur nulle' }], [{ chemin: 'false' }, { chemin: '42' }]])
  const intermodule = { 'table.mjs': "export function table(flag=false){if(flag)return opaque();return [['src/a','colonne/b']]}", 'banc.mjs': "import {table} from './table.mjs'; readFileSync(table().map(String)); readFileSync(table(true).map(String)); function identite(x){return x} readFileSync(table().map(identite))" }
  assert.deepEqual(racinesDe(intermodule, 'banc.mjs'), [[{ non: 'conversion String non scalaire' }], [{ non: 'appel opaque' }], [{ non: 'élément de rappel non scalaire' }]])
  const champs = { 'table.mjs': "export function table(){return [['src/a','colonne/b']]}", 'banc.mjs': "import {table} from './table.mjs'; const o={entrees:[['src/a','colonne/b']]}; readFileSync(o.entrees.map(String)); readFileSync(o.entrees.map(x=>String(x))); readFileSync(String(table())); function convertir(x){return String(x)} readFileSync(convertir(['src/a','colonne/b'])); readFileSync(String(o.entrees)); readFileSync({entrees:['src/a']}.entrees.map(String))" }
  assert.deepEqual(racinesDe(champs, 'banc.mjs'), [...Array.from({ length: 5 }, () => [{ non: 'conversion String non scalaire' }]), [{ chemin: 'src/a' }]])
  assert.deepEqual(racinesDe({ 'banc.mjs': "readFileSync(false); readFileSync(42); readFileSync(String); readFileSync(join('src',false)); readFileSync(join('src',42)); readFileSync(join('src',String))" }, 'banc.mjs'), Array.from({ length: 6 }, () => [{ non: 'racine non chemin' }]))
})

// #2586
test('retours gardés : arguments booléens distincts, traçage répété et source renouvelée', () => {
  const modules = { 'options.mjs': "export function choisir(flag=false){if(flag)return 'docs/vrai';return 'src/faux'}", 'banc.mjs': "import {choisir} from './options.mjs'; readFileSync(choisir(false)); readFileSync(choisir(true)); readFileSync(choisir(false))" }
  const e = evaluateurDe(modules)
  const a = e.tracer(() => e.sitesDe('banc.mjs'))
  const b = e.tracer(() => e.sitesDe('banc.mjs'))
  assert.deepEqual(a.resultat, b.resultat)
  assert.deepEqual([...a.requetes].sort(), [...b.requetes].sort())
  assert.ok(a.requetes.has(JSON.stringify(['lecture', 'options.mjs'])))
  assert.deepEqual(racinesDe(modules, 'banc.mjs'), [[{ chemin: 'src/faux' }], [{ chemin: 'docs/vrai' }], [{ chemin: 'src/faux' }]])
  modules['options.mjs'] = "export function choisir(flag=false){if(flag)return 'docs/neuf';return 'src/neuf'}"
  assert.deepEqual(racinesDe(modules, 'banc.mjs'), [[{ chemin: 'src/neuf' }], [{ chemin: 'docs/neuf' }], [{ chemin: 'src/neuf' }]])
  assert.match(racinesDe({ 'banc.mjs': 'function boucle(flag){return boucle(!flag)} readFileSync(boucle(false))' }, 'banc.mjs')[0][0].non, /^cycle d’appels|^cycle d'appels/)
})

test('arguments de rappel : lecture liée au dir fourni, lecture de propriété fournie et paramètre non lié conservé', () => {
  const modules = {
    'helpers.mjs': "import {readFileSync} from 'node:fs'; export function dans(corps) { return corps('donnees') }; const lire = (chemin) => readFileSync(chemin); const DISQUE = {lire}; export function lirePar(chemin, disque = DISQUE) { return disque.lire(chemin) }",
    'banc.mjs': "import {readFileSync} from 'node:fs'; import {dans,lirePar} from './helpers.mjs'; dans((dir) => readFileSync(dir + '/a.json')); lirePar('donnees/b.json'); test((dir) => readFileSync(dir + '/sans.json'));",
  }
  assert.deepEqual(racinesDe(modules, 'banc.mjs'), [
    [{ chemin: 'donnees/a.json' }], [{ chemin: 'donnees/b.json' }], [{ non: 'paramètre dir' }],
  ])
})

test('tuple littéral conditionnel : indice connu résolu, tableau opaque reste non résolu', () => {
  const modules = { 'banc.mjs': "import {readFileSync} from 'node:fs'; const [racine] = choix ? ['donnees/une',[]] : choix2 ? ['donnees/deux',[]] : [null,[]]; readFileSync(racine + '/memory.stat'); const [inconnu] = opaque(); readFileSync(inconnu); const [,,indice = 'donnees/trois'] = [0,0]; readFileSync(indice)" }
  assert.deepEqual(racinesDe(modules, 'banc.mjs'), [[{ chemin: 'donnees/une/memory.stat' }, { chemin: 'donnees/deux/memory.stat' }, { non: 'valeur nulle' }], [{ non: 'déstructuration de tableau inconnu' }], [{ chemin: 'donnees/trois' }]])
})

test('éléments itérés : colonnes exactes, branches, projections, étalements et opacité', () => {
  const chemins = (xs) => xs.map((chemin) => ({ chemin }))
  const table = "[['src/a.ts','colonne/a.md'],['src/b.ts','colonne/b.md'],['src/é.ts','colonne/c.md']]"
  const source = (corps) => ({ 'banc.mjs': "import {readFileSync} from 'node:fs'; " + corps })
  const src = chemins(['src/a.ts', 'src/b.ts', 'src/é.ts'])
  const docs = chemins(['colonne/a.md', 'colonne/b.md', 'colonne/c.md'])
  assert.deepEqual(racinesDe(source(`for (const [p,q] of ${table}) { readFileSync(p); readFileSync(q) }`), 'banc.mjs'), [src, docs])
  for (const methode of ['map', 'flatMap', 'forEach', 'filter', 'some', 'every', 'find'])
    assert.deepEqual(racinesDe(source(`${table}.${methode}(([p,q]) => { readFileSync(p); readFileSync(q) })`), 'banc.mjs'), [src, docs], methode)
  assert.deepEqual(racinesDe(source(`const t = choix ? ${table} : [['src/d.ts','colonne/d.md']]; for (const [p,q] of t) { readFileSync(p); readFileSync(q) }`), 'banc.mjs'), [[...src, { chemin: 'src/d.ts' }], [...docs, { chemin: 'colonne/d.md' }]])
  assert.deepEqual(racinesDe(source("['src/a.ts','src/b.ts','src/é.ts'].forEach(p => readFileSync(p))"), 'banc.mjs'), [src])
  assert.deepEqual(racinesDe(source("for (const {p} of [{p:'src/a.ts'},{p:'src/b.ts'},{p:'src/é.ts'}]) readFileSync(p)"), 'banc.mjs'), [src])
  assert.deepEqual(racinesDe(source("const t = choix ? [['src/a.ts']] : opaque(); for (const [p] of t) readFileSync(p)"), 'banc.mjs'), [[{ chemin: 'src/a.ts' }, { non: 'déstructuration de tableau p' }]])
  assert.deepEqual(racinesDe(source("const t = choix ? ['src/a.ts'] : opaque(); t.forEach(p => readFileSync(p))"), 'banc.mjs'), [[{ chemin: 'src/a.ts' }, { non: 'appel opaque' }]])
  assert.deepEqual(racinesDe(source("for (const [p] of opaque()) readFileSync(p)"), 'banc.mjs'), [[{ non: 'déstructuration de tableau p' }]])
  assert.deepEqual(racinesDe(source("for (const p of []) readFileSync(p)"), 'banc.mjs'), [])
  assert.deepEqual(racinesDe(source("for (const [,p = 'src/defaut.ts'] of [['colonne/a.md','src/a.ts'],['colonne/b.md'],['colonne/c.md','src/é.ts']]) readFileSync(p)"), 'banc.mjs'), [chemins(['src/a.ts', 'src/defaut.ts', 'src/é.ts'])])
  assert.deepEqual(racinesDe(source("const [,p = 'src/defaut.ts'] = ['colonne/a.md']; readFileSync(p)"), 'banc.mjs'), [[{ chemin: 'src/defaut.ts' }]])
  assert.deepEqual(racinesDe(source("const t = ['src/a.ts','src/b.ts','src/é.ts'].map(p => [p,'colonne/x.md']); for (const [p,q] of t) { readFileSync(p); readFileSync(q) }"), 'banc.mjs'), [src, [{ chemin: 'colonne/x.md' }]])
  assert.deepEqual(racinesDe(source("const t = ['src/a.ts','src/b.ts','src/é.ts'].flatMap(p => [[p,'colonne/x.md']]); for (const [p,q] of t) { readFileSync(p); readFileSync(q) }"), 'banc.mjs'), [src, [{ chemin: 'colonne/x.md' }]])
  assert.deepEqual(racinesDe(source(`const t = ${table}; for (const [p,q] of [...t]) { readFileSync(p); readFileSync(q) }`), 'banc.mjs'), [src, docs])
  assert.deepEqual(racinesDe(source("const t = [['src/a.ts'],...opaque()]; for (const [p] of t) readFileSync(p)"), 'banc.mjs'), [[{ chemin: 'src/a.ts' }, { non: 'déstructuration de tableau p' }]])
  assert.deepEqual(racinesDe(source("const t = choix ? ['src/a.ts'] : opaque(); const u = t.map(p => ['src/fixe.ts']); for (const [p] of u) readFileSync(p)"), 'banc.mjs'), [[{ chemin: 'src/fixe.ts' }, { non: 'déstructuration de tableau p' }]])
  assert.deepEqual(racinesDe(source("for (const [p] of [].map(p => ['src/fixe.ts'])) readFileSync(p)"), 'banc.mjs'), [])
  assert.deepEqual(racinesDe(source("for (const [,p = 'src/defaut.ts'] of [['colonne/a.md',],['colonne/b.md',,'colonne/c.md']]) readFileSync(p)"), 'banc.mjs'), [[{ chemin: 'src/defaut.ts' }]])
  assert.deepEqual(racinesDe(source("const [p = 'src/defaut.ts',,q] = [,'colonne/a.md','src/é.ts']; readFileSync(p); readFileSync(q)"), 'banc.mjs'), [[{ chemin: 'src/defaut.ts' }], [{ chemin: 'src/é.ts' }]])
})

test('contrats de source : référence locale, alias importé, homonyme opaque et résumé corpus', () => {
  const modules = {
    'canon.mjs': "export function opaque() { return inconnu() }\nexport function lit() { readFileSync(inconnu()) }\nexport const CONTRATS_DE_DERIVATION = [{fonction:opaque,namespace:'/host'}, {fonction:lit,lectures:'corpus'}]",
    'autre.mjs': 'export function opaque() { return inconnu() }',
    'banc.mjs': "import {opaque as vrai, lit} from './canon.mjs'\nimport {opaque as faux} from './autre.mjs'\nreadFileSync(vrai())\nreadFileSync(faux())\nlit('../arbitraire')",
  }
  assert.deepEqual(racinesDe(modules, 'banc.mjs'), [[{ hors: true }], [{ non: 'appel inconnu' }], [couvert('canon.mjs#lit', 'résumé de lecture déclaré à la source')]])
  assert.deepEqual(racinesDe(modules, 'canon.mjs'), [[couvert('canon.mjs#lit', 'résumé de lecture déclaré à la source')]])
})

// #2475 / #2477
test('contrat de retour : seules les feuilles déclarées couvrent le corpus, composition et cache réel', () => {
  const source = "export function politique() { return opaque() }\nexport function inventaire() { return opaque() }\n" +
    "export function seulementLit() { readFileSync(inconnu()); return opaque() }\n" +
    "export const CONTRATS_DE_DERIVATION = [\n" +
    "{fonction:politique,lectures:'corpus',retour:{exclude:{chemin:'corpus'},global:{chemin:'corpus'}}},\n" +
    "{fonction:inventaire,lectures:'corpus',retour:'corpus'},\n{fonction:seulementLit,lectures:'corpus'}]\n"
  const modules = {
    'canon.mjs': source,
    'public.mjs': "export {politique as policy, inventaire} from './canon.mjs'\n",
    'autre.mjs': 'export function politique() { return opaque() }\n',
    'banc.mjs': "import {join,dirname} from 'node:path'\nimport {policy,inventaire} from './public.mjs'\n" +
      "import {politique as fausse} from './autre.mjs'\nimport {seulementLit} from './canon.mjs'\n" +
      "const p = policy()\nreadFileSync(join(p.exclude.chemin,'.gitignore'))\nreadFileSync(dirname(p.global.chemin)+'/suite')\n" +
      "readFileSync(join(inventaire(),'.gitignore'))\nreadFileSync(p.global.configuration)\nreadFileSync(p.exclude.chemin.inconnue)\n" +
      "readFileSync(fausse().exclude.chemin)\nreadFileSync(seulementLit().inconnue)\n" +
      "readFileSync(join(p.exclude.chemin,inconnu()))\nreadFileSync(join(inconnu(),p.exclude.chemin))\n" +
      "readFileSync(choix ? p.exclude.chemin : inconnu())\n",
  }
  const retour = (champ) => couvert(`canon.mjs#politique:retour.${champ}`, 'résumé de retour déclaré à la source')
  assert.deepEqual(evaluateurDe(modules).sitesDe('banc.mjs').filter((s) => s.appel === 'readFileSync' && !s.relais).map((s) => s.valeurs), [
    [retour('exclude.chemin')], [retour('global.chemin')],
    [couvert('canon.mjs#inventaire:retour', 'résumé de retour déclaré à la source')],
    [{ non: 'propriété p.global.configuration' }], [{ non: 'propriété p.exclude.chemin.inconnue' }],
    [{ non: 'appel opaque' }], [{ non: 'appel opaque' }],
    [retour('exclude.chemin'), { non: 'appel inconnu' }],
    [{ non: 'appel inconnu' }, retour('exclude.chemin')],
    [retour('exclude.chemin'), { non: 'appel inconnu' }],
  ])
  const evaluateur = evaluateurDe(modules)
  const premier = evaluateur.tracer(() => evaluateur.sitesDe('banc.mjs'))
  const repete = evaluateur.tracer(() => evaluateur.sitesDe('banc.mjs'))
  assert.ok(repete.requetes.has(JSON.stringify(['lecture', 'canon.mjs'])))
  assert.deepEqual([...repete.requetes].sort(), [...premier.requetes].sort())
  assert.equal(JSON.parse(JSON.stringify(lire('canon.mjs', source))).fonctions.politique.contrat.retour.v.exclude.v.chemin.k, 'couverture')
})

/** Le dépôt du contrat de retour SANS lecture : `canon` et les fichiers de l'instance. */
const depotDuContratDeRetour = () => {
  const canon = "export function politique() { return opaque() }\n" +
    "export const CONTRATS_DE_DERIVATION = [{fonction:politique,retour:{exclude:{chemin:'corpus'}}}]\n"
  return { canon, fichiers: depotDuConsommateur(canon,
    "import {readFileSync} from 'node:fs';import {join} from 'node:path';import {politique} from './canon.mjs';readFileSync(join(politique().exclude.chemin,'.gitignore'))") }
}

// #2586
test('contrat de retour : le consommateur réel retient le banc à chaque touche du corpus', () =>
  surInstance(depotDuContratDeRetour().fichiers, retenuParChaqueTouche))

// #2586
test('contrat de retour : un contrat invalidé après cache chaud se voit, froid puis chaud', () => {
  const { canon, fichiers } = depotDuContratDeRetour()
  return surInstance(fichiers, (racine) => contratInvalideApresCacheChaud(racine, canon.replace("chemin:'corpus'", "chemin:'invalide'"),
    { fichier: BANC, raison: 'appel opaque' }))
})

// #2586
test('confier Source : retour normal nul, alias et requêtes froides-chaudes', () => {
  const chemin = 'scripts/guards/lib/git/commande.mjs'
  const banc = 'scripts/confier.test.mjs'
  const modules = {
    ...tableTotale(Object.keys(HOTE_GIT).map((f) => `scripts/guards/lib/${f}`), (f) => HOTE_GIT[f.slice('scripts/guards/lib/'.length)]),
    'scripts/facade.mjs': "export {confier as confierAlias} from './guards/lib/git/commande.mjs'",
    [banc]: "import {depotDe} from './guards/lib/gitPorte.mjs'; import {confierAlias as transmettre} from './facade.mjs'; transmettre(depotDe('/depot', {enPanne:()=>readFileSync('src/rappel.md')}), 'src/cause.md'); export const retour=transmettre(depotDe('/depot', {enPanne:()=>{}}), 'src/cause.md'); readFileSync(retour)",
  }
  const e = evaluateurDe(modules)
  const froid = e.tracer(() => e.valeurs(lire(banc, modules[banc]).exports.retour, { f: banc, env: null }))
  const chaud = e.tracer(() => e.valeurs(lire(banc, modules[banc]).exports.retour, { f: banc, env: null }))
  assert.deepEqual(froid.resultat, [{ non: 'valeur nulle' }])
  assert.deepEqual(chaud.resultat, froid.resultat)
  assert.ok(chaud.requetes.has(JSON.stringify(['lecture', chemin])))
  assert.ok(chaud.requetes.has(JSON.stringify(['lecture', 'scripts/facade.mjs'])))
  assert.deepEqual([...chaud.requetes].sort(), [...froid.requetes].sort())
  const effets = e.tracer(() => e.sitesDe(banc))
  assert.deepEqual(effets.resultat.filter((s) => s.appel === 'readFileSync' && !s.relais).map((s) => s.valeurs), [[{ chemin: 'src/rappel.md' }], [{ non: 'valeur nulle' }]])
  assert.deepEqual(e.tracer(() => e.sitesDe(banc)), effets)
})

// #2586
test('retour normal nul : producteur supplémentaire et effets du rappel liés à son argument', () => {
  const modules = {
    'scripts/producteur.mjs': "function transmettre(chemin,rappel){rappel(chemin);return null}\nexport {transmettre as publicNull}\nexport const CONTRATS_DE_DERIVATION=[{fonction:transmettre,retour:{type:'null'}}]",
    'scripts/facade.mjs': "export {publicNull as aliasNull} from './producteur.mjs'",
    'scripts/banc.test.mjs': "import {aliasNull as transmettre} from './facade.mjs'; import {readFileSync} from 'node:fs'; transmettre('src/lecture.md', p=>readFileSync(p)); export const retour=transmettre('src/lecture.md', ()=>{}); readFileSync(retour)",
  }
  const banc = 'scripts/banc.test.mjs'
  const e = evaluateurDe(modules)
  const froid = e.tracer(() => e.sitesDe(banc))
  const chaud = e.tracer(() => e.sitesDe(banc))
  assert.deepEqual(froid.resultat.filter((s) => !s.relais).map((s) => s.valeurs), [[{ chemin: 'src/lecture.md' }], [{ non: 'valeur nulle' }]])
  assert.deepEqual(e.valeurs(lire(banc, modules[banc]).exports.retour, { f: banc, env: null }), [{ non: 'valeur nulle' }])
  assert.deepEqual(chaud.resultat, froid.resultat)
  assert.ok(chaud.requetes.has(JSON.stringify(['lecture', 'scripts/producteur.mjs'])))
  assert.deepEqual([...chaud.requetes].sort(), [...froid.requetes].sort())
})

// #2586
test('plage réelle : contrat Source, cwd non borné, retours et requêtes froides-chaudes', () => {
  const chemin = 'scripts/guards/lib/plageStock.mjs'
  const source = readFileSync(new URL('./plageStock.mjs', import.meta.url), 'utf8')
  const modules = { [chemin]: source }
  for (const fonction of ['lectureDeLaPlage', 'croissancesDeLaPlage']) {
    for (const cwd of ['RACINE', "'/depot/exterieur'", 'inconnu()']) {
      const banc = `import {${fonction}} from './guards/lib/plageStock.mjs'\n` +
        `const RACINE = new URL('..',import.meta.url).pathname\n${fonction}({cwd:${cwd},debut:'avant',fin:'apres'})`
      modules['scripts/banc.test.mjs'] = banc
      const evaluateur = evaluateurDe(modules)
      const froid = evaluateur.tracer(() => evaluateur.sitesDe('scripts/banc.test.mjs'))
      const chaud = evaluateur.tracer(() => evaluateur.sitesDe('scripts/banc.test.mjs'))
      const sites = froid.resultat.filter((site) => site.appel === fonction && !site.relais)
      assert.deepEqual(sites.flatMap((site) => site.valeurs), [couvert(`${chemin}#${fonction}`, 'résumé de lecture déclaré à la source')], `${fonction} ${cwd}`)
      assert.deepEqual(chaud.resultat, froid.resultat)
      assert.ok(chaud.requetes.has(JSON.stringify(['lecture', chemin])))
      assert.deepEqual([...chaud.requetes].sort(), [...froid.requetes].sort())
    }
  }
  const sansContrats = source.replace(/export const CONTRATS_DE_DERIVATION = \[[\s\S]*?\n\]\n/, '')
  const declare = lire(chemin, source)
  const naturel = lire(chemin, sansContrats)
  for (const fonction of ['lectureDeLaPlage', 'croissancesDeLaPlage']) {
    assert.deepEqual(declare.fonctions[fonction].retours, naturel.fonctions[fonction].retours)
  }
  assert.equal(Object.hasOwn(declare.fonctions.lectureDeLaPlage.contrat, 'retour'), false)
  modules['scripts/banc.test.mjs'] = "import {lectureDeLaPlage} from './guards/lib/plageStock.mjs'\n" +
    "import {readFileSync} from 'node:fs'\nconst lu=lectureDeLaPlage({cwd:inconnu(),debut:'avant',fin:'apres'})\nreadFileSync(lu.depot)\nreadFileSync(lu.commits)\nreadFileSync(lu.cumul)"
  const lectures = evaluateurDe(modules).sitesDe('scripts/banc.test.mjs').filter((site) => site.appel === 'readFileSync' && !site.relais)
  assert.equal(lectures.length, 3)
  for (const site of lectures) {
    assert.ok(site.valeurs.length > 0)
    assert.ok(site.valeurs.every((valeur) => Object.hasOwn(valeur, 'non') && !Object.hasOwn(valeur, 'hors') && !Object.hasOwn(valeur, 'chemin')))
  }
})

// #2586
test('croissances Source : DTO public partiel, collections et propriétés historiques opaques', () => {
  const chemin = 'scripts/guards/lib/plageStock.mjs'
  const source = readFileSync(new URL('./plageStock.mjs', import.meta.url), 'utf8')
  const contrats = source.slice(source.indexOf('export const CONTRATS_DE_DERIVATION = [')).split('\n]\n')[0] + '\n]\n'
  const nouveau = 'export function producteur(){return opaque()}\n' + contrats
    .replace("  { fonction: lectureDeLaPlage, lectures: 'corpus' },\n", '')
    .replace('fonction: croissancesDeLaPlage', 'fonction: producteur')
  for (const [module, fonction, texte] of [[chemin, 'croissancesDeLaPlage', source], ['scripts/autre.mjs', 'producteur', nouveau]]) {
    const banc = 'scripts/dto.test.mjs'
    const modules = { [module]: texte, [banc]: `import {${fonction}} from './${posix.relative('scripts', module)}'\n` +
      `export const dto=${fonction}({cwd:inconnu(),debut:'avant',fin:'apres'})\n` +
      "for(const x of dto.refus){readFileSync(x.ere);readFileSync(x.fichier);readFileSync(x.sha);readFileSync(x.net);readFileSync(x.declare);readFileSync(x.exemples);readFileSync(x.fusion);readFileSync(x.extra)}\n" +
      "for(const x of dto.reclassements){readFileSync(x.ere);readFileSync(x.module);readFileSync(x.ecarts);readFileSync(x.illisible);readFileSync(x.extra)}\n" +
      "for(const note of dto.notes)readFileSync(note)\nreadFileSync(dto.plage)\nreadFileSync(dto.indisponible)\n" +
      "readFileSync(dto.eres)\nreadFileSync(dto.commits)\nreadFileSync(dto.extra)\nreadFileSync(dto.refus.map(String))\nreadFileSync(dto.reclassements.map(String))" }
    const evaluateur = evaluateurDe(modules)
    const dto = evaluateur.valeurs(lire(banc, modules[banc]).exports.dto, { f: banc, env: null })
    assert.equal(dto.length, 1, module)
    assert.equal(dto[0].partiel, true, module)
    for (const nom of ['refus', 'reclassements']) {
      assert.equal(dto[0].objet[nom].k, 'collection', `${module} ${nom}`)
      const elements = evaluateur.valeurs(dto[0].objet[nom], dto[0].ctx)
      assert.equal(elements.length, 1)
      assert.equal(elements[0].partiel, true)
      assert.deepEqual(Object.keys(elements[0].objet), ['ere'])
    }
    const lectures = evaluateur.sitesDe(banc).filter((site) => site.appel === 'readFileSync' && !site.relais).map((site) => site.valeurs)
    const chaine = (champ) => couvert(`${module}#${fonction}:retour.${champ}`, 'chaîne sans borne déclarée à la source')
    const nullable = (champ) => [chaine(champ), { non: 'valeur nulle' }]
    assert.deepEqual(lectures[0], nullable('refus[].ere'))
    for (const index of [1, 2, 3, 4, 5, 6, 7, 9, 10, 11, 12, 16, 17, 18]) {
      assert.equal(lectures[index].length, 1, `${module} ${index}`)
      assert.match(lectures[index][0].non, /^propriété /, `${module} ${index}`)
    }
    assert.deepEqual(lectures[8], nullable('reclassements[].ere'))
    assert.deepEqual(lectures[13], [chaine('notes[]')])
    assert.deepEqual(lectures[14], [chaine('plage')])
    assert.deepEqual(lectures[15], nullable('indisponible'))
    assert.deepEqual(lectures.slice(19), [[{ non: 'conversion String non scalaire' }], [{ non: 'conversion String non scalaire' }]])
  }
})

// #2586
/** Les touches de la plage hors corpus : une image, une suppression, les deux bouts d'un renommage. */
const IMAGE = 'images/pion.svg'

const SUPPRIME = posix.join('docs', 'supprime.md')

const ANCIEN = posix.join('docs', 'ancien.md')

const NOUVEAU = posix.join('docs', 'nouveau.md')

/** Le dépôt de la plage RÉELLE (`plageStock.mjs`) et de ses six bancs : chaque fonction sous chaque `cwd`. */
const depotDeLaPlage = () => {
  const chemin = 'scripts/guards/lib/plageStock.mjs'
  const source = readFileSync(new URL('./plageStock.mjs', import.meta.url), 'utf8')
  const bancs = Object.fromEntries(['lectureDeLaPlage', 'croissancesDeLaPlage'].flatMap((fonction) =>
    ['RACINE', "'/depot/exterieur'", 'inconnu()'].map((cwd, index) => [`scripts/${fonction}-${index}.test.mjs`,
      `import {${fonction}} from './guards/lib/plageStock.mjs'\nconst RACINE=new URL('..',import.meta.url).pathname\n${fonction}({cwd:${cwd},debut:'avant',fin:'apres'})`])))
  return { chemin, source, bancs, fichiers: {
    [chemin]: source, ...bancs, [CORPUS_SRC]: 'initial', [CORPUS_SOURCE]: 'initial',
    [IMAGE]: '<svg/>', [SUPPRIME]: 'initial', [ANCIEN]: 'initial', '.gitignore': 'node_modules/',
  } }
}

/** La sélection publique, froide puis chaude, à l'identique ; chaque banc retenu par la racine balayée `.`. */
async function selectionDeLaPlage(racine, sha, bancs) {
  const froid = (await perimetreDuDepot(racine, { base: sha }))
  const chaud = (await perimetreDuDepot(racine, { base: sha }))
  assert.deepEqual([...chaud.retenus], [...froid.retenus])
  for (const banc of Object.keys(bancs)) {
    const lien = froid.retenus.get(banc)
    assert.ok(lien, banc)
    assert.equal(lien.nature, 'racine balayée', banc)
    assert.equal(lien.racine, '.', banc)
  }
  return froid
}

// #2586
test('plage réelle : chaque banc lit une racine qui couvre touches, suppressions, renommages et images', () => {
  const { chemin, source, bancs } = depotDeLaPlage()
  for (const banc of Object.keys(bancs)) {
    const lectures = racinesDe({ [chemin]: source, ...bancs }, banc).flat()
    for (const touche of [CORPUS_SRC, CORPUS_SOURCE, IMAGE, SUPPRIME, NOUVEAU])
      assert.ok(lectures.some((lecture) => Object.hasOwn(lecture, 'chemin') && touche.startsWith(lecture.chemin)), `${banc} ${touche}`)
  }
})

/** Les touches de la sélection publique de la plage : un fichier réécrit, une image, une suppression, un renommage. */
const touchesDeLaPlage = () => [
  ...[CORPUS_SRC, CORPUS_SOURCE, IMAGE].map((fichier) => ({ nom: fichier, toucher: (racine) => writeFileSync(posix.join(racine, fichier), 'touché'), touches: [fichier] })),
  { nom: 'suppression', toucher: (racine) => rmSync(posix.join(racine, SUPPRIME)), touches: [SUPPRIME] },
  { nom: 'renommage', toucher: (racine) => renameSync(posix.join(racine, ANCIEN), posix.join(racine, NOUVEAU)), touches: [ANCIEN, NOUVEAU] },
]

// #2586
for (const { nom, toucher, touches } of touchesDeLaPlage()) test(`plage réelle : la sélection publique conserve la touche ${nom}`, () => {
  const { bancs, fichiers } = depotDeLaPlage()
  return surInstance(fichiers, async (racine, sha) => {
    toucher(racine)
    const selection = await selectionDeLaPlage(racine, sha, bancs)
    for (const touche of touches) assert.ok(selection.touches.includes(touche), touche)
  })
})
