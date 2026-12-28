// L'évaluation des chemins lus : relais, boucles, projections et cycles.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { evaluer } from './racinesBalayees.mjs'
import { ENTETE, racinesDe, evaluateurDe, couvert, couvertureTemporaire } from './racinesBalayeesDeBanc.mjs'

const ROOT = "import { join } from 'node:path'\nimport { fileURLToPath } from 'node:url'\nimport { readdirSync, readFileSync, existsSync, mkdtempSync } from 'node:fs'\nconst ROOT = fileURLToPath(new URL('../..', import.meta.url))\n"

test('lectures de base : littéral, join depuis la racine du module, boucle, fichier exact, sonde d’absence, porte git', () => {
  const texte = ROOT + "function depotDe(cwd){return opaque()};export const CONTRATS_DE_DERIVATION=[{fonction:depotDe,retour:{type:'poignee',argument:0}}];\n" + [
    "readdirSync(join(ROOT, 'docs', 'plans'))",
    "for (const d of ['a', 'b']) readdirSync(d)",
    "readFileSync(join(ROOT, 'src/data/x.json'), 'utf8')",
    "existsSync(new URL('./fixtures/neuf.json', import.meta.url))",
    "listerImage(depotDe(process.cwd()), TRAVAIL, 'scripts')",
  ].join('\n')
  assert.deepEqual(racinesDe({ 'scripts/x/garde.test.mjs': texte }, 'scripts/x/garde.test.mjs'), [
    [{ chemin: 'docs/plans' }],
    [{ chemin: 'a' }, { chemin: 'b' }],
    [{ chemin: 'src/data/x.json' }],
    [{ chemin: 'scripts/x/fixtures/neuf.json' }],
    [{ chemin: 'scripts' }],
  ])
})

test('RELAIS dérivé : un paramètre qui alimente une lecture, à un puis deux niveaux, d’un module à l’autre', () => {
  const modules = {
    'scripts/lib/lister.mjs': "import { readdirSync } from 'node:fs'\nimport { join } from 'node:path'\n" +
      "export function listerArbre(dir) {\n  const marcher = (rel) => readdirSync(rel ? join(dir, rel) : dir)\n  return marcher('')\n}\n",
    'scripts/lib/corpus.mjs': "import { listerArbre } from './lister.mjs'\nimport { join } from 'node:path'\nexport const corpus = (racines) => racines.map((r) => listerArbre(join(r, 'sous')))\n",
    'scripts/garde.test.mjs': "import { listerArbre } from './lib/lister.mjs'\nimport { corpus } from './lib/corpus.mjs'\nlisterArbre('src/noyau')\ncorpus(['src/a', 'src/b'])\n",
  }
  const evaluateur = evaluateurDe(modules)
  assert.deepEqual(evaluateur.sitesDe('scripts/lib/lister.mjs').map((s) => s.relais), [true])
  assert.deepEqual(evaluateur.sitesDe('scripts/lib/corpus.mjs').map((s) => s.relais), [true])
  assert.deepEqual(evaluateur.relaisExportes('scripts/lib/corpus.mjs'), ['corpus'])
  assert.deepEqual(racinesDe(modules, 'scripts/garde.test.mjs'), [
    [couvert('corpus:src/noyau', 'paramètre rel'), { chemin: 'src/noyau' }],
    [couvert('corpus:src/a/sous', 'paramètre rel'), couvert('corpus:src/b/sous', 'paramètre rel'), { chemin: 'src/a/sous' }, { chemin: 'src/b/sous' }],
  ])
})

test('VALEUR DE RETOUR d’une fonction importée, paramètre par défaut compris', () => {
  const modules = {
    'scripts/lib/projets.mjs': ROOT + "export function dossierDesProjets(racine = ROOT) {\n  return join(racine, 'docs/projets')\n}\n",
    'scripts/garde.test.mjs': "import { readdirSync } from 'node:fs'\nimport { dossierDesProjets } from './lib/projets.mjs'\nreaddirSync(dossierDesProjets())\n",
  }
  assert.deepEqual(racinesDe(modules, 'scripts/garde.test.mjs'), [[{ chemin: 'docs/projets' }]])
})

// #2603
test('DOSSIER GIT : `gitDirDe(x)` vaut `<x>/.git` ; son homonyme hors `barriere-outil.mjs` s’évalue sur ses retours', () => {
  const gitDirDe = "export function gitDirDe(racine) {\n  const point = join(racine, '.git')\n  const lu = /gitdir: (.+)/.exec(readFileSync(point, 'utf8'))\n  return lu ? resolve(racine, lu[1]) : null\n}\n"
  const modules = {
    'scripts/hooks/barriere-outil.mjs': "import { readFileSync } from 'node:fs'\nimport { join, resolve } from 'node:path'\n" + gitDirDe,
    'scripts/autre.mjs': "import { readFileSync } from 'node:fs'\nimport { join, resolve } from 'node:path'\n" + gitDirDe,
    'scripts/garde.mjs': "import { readFileSync } from 'node:fs'\nimport { join } from 'node:path'\nimport { gitDirDe } from './hooks/barriere-outil.mjs'\n" +
      "import { gitDirDe as homonyme } from './autre.mjs'\nreadFileSync(join(gitDirDe('docs'), 'epoque'))\nreadFileSync(join(homonyme('docs'), 'epoque'))\n",
  }
  assert.deepEqual(racinesDe(modules, 'scripts/garde.mjs'), [
    [{ chemin: 'docs/.git/epoque' }], [{ chemin: 'docs/.git' }],
    [couvert('corpus:docs', 'forme ElementAccessExpression'), { non: 'valeur nulle' }], [{ chemin: 'docs/.git' }],
  ])
})

test('DÉSTRUCTURATION d’un objet rendu, champ par champ ; accès de propriété d’une constante', () => {
  const modules = {
    'scripts/lib/lieux.mjs': "export function lieux() { return { donnees: 'src/data', autre: 'x' } }\nexport const PERIMETRE = { racines: ['src/hote'] }\n",
    'scripts/garde.test.mjs': "import { readdirSync } from 'node:fs'\nimport { lieux, PERIMETRE } from './lib/lieux.mjs'\nconst { donnees } = lieux()\nreaddirSync(donnees)\nreaddirSync(PERIMETRE.racines)\n",
  }
  assert.deepEqual(racinesDe(modules, 'scripts/garde.test.mjs'), [[{ chemin: 'src/data' }], [{ chemin: 'src/hote' }]])
})

test('PROJECTION : `map` et `flatMap` rendent les valeurs de leur rappel, élément du receveur lié', () => {
  const modules = {
    'scripts/lib/lister.mjs': "import { readdirSync } from 'node:fs'\nexport function listerArbre(dir) { return readdirSync(dir) }\n",
    'scripts/lib/corpus.mjs': ROOT + "import { listerArbre } from './lister.mjs'\nexport function lireCorpus(dirs) {\n  const bases = dirs.map((d) => join(ROOT, d))\n  return bases.flatMap((b) => listerArbre(b))\n}\n",
    'scripts/garde.test.mjs': "import { lireCorpus } from './lib/corpus.mjs'\nlireCorpus(['src/noyau', 'src/lib'])\n",
  }
  assert.deepEqual(racinesDe(modules, 'scripts/garde.test.mjs'), [[{ chemin: 'src/noyau' }, { chemin: 'src/lib' }]])
})

test('BOUCLE déstructurée sur un tableau évaluable ; CHAMP absent d’un objet passé en argument : défaut du paramètre déstructuré', () => {
  const modules = {
    'scripts/lib/ci.mjs': "import { readFileSync } from 'node:fs'\nimport { join } from 'node:path'\n" +
      "export function lireCi({ cwd = process.cwd(), fichier } = {}) {\n  return readFileSync(fichier ?? join(cwd, 'ci.yml'))\n}\n",
    'scripts/garde.test.mjs': "import { readdirSync } from 'node:fs'\nimport { lireCi } from './lib/ci.mjs'\n" +
      "const RACINES = [{ dir: 'src/a' }, { dir: 'src/b' }]\nfor (const { dir } of RACINES) readdirSync(dir)\nlireCi({ cwd: 'sous' })\nlireCi()\n",
  }
  assert.deepEqual(racinesDe(modules, 'scripts/garde.test.mjs'), [[{ chemin: 'src/a' }, { chemin: 'src/b' }], [{ chemin: 'sous/ci.yml' }], [{ chemin: 'ci.yml' }]])
})

test('`join` de TABLEAU : `split(…).join(…)` rend son texte, seul le `join` du module de chemin joint', () => {
  const texte = ROOT + "import path, { sep } from 'node:path'\nreaddirSync(join(ROOT, 'docs').split(sep).join('/'))\nreaddirSync(path.posix.join('src', 'noyau'))\nreaddirSync(['a', 'b'].join('/'))\n"
  assert.deepEqual(racinesDe({ 'scripts/x/t.test.mjs': texte }, 'scripts/x/t.test.mjs'), [[{ chemin: 'docs' }], [{ chemin: 'src/noyau' }], [{ non: 'appel [\'a\', \'b\'].join' }]])
})

test('un dossier temporaire dépendant de l’environnement couvre le corpus', () => {
  const texte = ROOT + "import {tmpdir} from 'node:os'\nconst d = mkdtempSync(join(tmpdir(), 'x-'))\nreaddirSync(d)\nreadFileSync(join(d, 'a.json'))\n"
  assert.deepEqual(racinesDe({ 'scripts/t.test.mjs': texte }, 'scripts/t.test.mjs'), [[couvertureTemporaire], [couvertureTemporaire]])
})

test('CYCLE de relais : une ré-entrée aux MÊMES arguments est un cycle nommé ; à d’autres arguments elle s’évalue, la suivante est un cycle nommé', () => {
  const modules = {
    'scripts/lib/cycle.mjs': "import { readdirSync } from 'node:fs'\nimport { join } from 'node:path'\nexport function a(d, n) { return n ? a(d, n - 1) : readdirSync(d) }\n" +
      "export function b(d) { return readdirSync(d) || b(join(d, 'x')) }\n",
    'scripts/t.test.mjs': "import { a, b } from './lib/cycle.mjs'\na('src', 3)\nb('docs')\n",
  }
  const [deA, deB] = racinesDe(modules, 'scripts/t.test.mjs')
  assert.deepEqual(deA, [{ non: "cycle d'appels a" }, { chemin: 'src' }])
  assert.deepEqual(deB, [{ chemin: 'docs' }, { chemin: 'docs/x' }, { non: 'cycle d’appels b'.replace('’', "'") }])
})

test('rien n’est deviné : paramètre d’une fonction locale, appel inconnu', () => {
  const texte = "import { readdirSync } from 'node:fs'\ntest('x', (dir) => readdirSync(dir))\nreaddirSync(calculer())\n"
  assert.deepEqual(racinesDe({ 'scripts/t.test.mjs': texte }, 'scripts/t.test.mjs'), [[{ non: 'paramètre dir' }], [{ non: 'appel calculer' }]])
})

test('evaluer : une expression sans module', () => {
  assert.deepEqual(evaluer({ k: 'join', v: [{ k: 'chemin', v: '' }, { k: 'lit', v: 'src' }] }), [{ chemin: 'src' }])
})

test('INVARIANT : aucune branche perdue — un site non littéralement `null` ne rend jamais pour seules valeurs des formes nulles (folioLineAlign.mjs, `makeChapterReader`)', () => {
  const modules = {
    'scripts/raw/lib.mjs': "import { join } from 'node:path'\nlet sourcePrincipale = null\nexport function sourceDe() {\n  if (sourcePrincipale) return sourcePrincipale\n" +
      "  sourcePrincipale = join(calculer(), 'Source')\n  return sourcePrincipale\n}\nexport const livreDuSigle = (abbr, registre) => registre.find((b) => b.abbr === abbr) ?? null\n",
    'scripts/guards/folio.mjs': "import { readdirSync, readFileSync } from 'node:fs'\nimport { join } from 'node:path'\nimport { livreDuSigle, sourceDe } from '../raw/lib.mjs'\n" +
      "export function lecteurDeChapitres(books) {\n  return (abbr) => {\n    const dir = livreDuSigle(abbr, books)?.dir\n    return dir ? readdirSync(dir) : null\n  }\n}\n" +
      "readFileSync(join(sourceDe(), 'livre.txt'))\nconst env = () => ({ ...process.env, AUTRE: 'x' })\nreadFileSync(env().CONFIG)\n" +
      "function lireSous(dir = 'docs') { return readdirSync(dir) }\nlireSous({}.dir)\n",
    'scripts/guards/folio.test.mjs': "import { readFileSync } from 'node:fs'\nimport { lecteurDeChapitres } from './folio.mjs'\n" +
      "lecteurDeChapitres(JSON.parse(readFileSync('src/data/books.json', 'utf8')))\n",
  }
  const evaluateur = evaluateurDe(modules)
  const sites = Object.keys(modules).flatMap((f) => evaluateur.sitesDe(f).map((s) => ({ ...s, f })))
  const nul = (v) => v.non === 'valeur nulle'
  assert.deepEqual(sites.filter((s) => !s.relais && s.valeurs.every(nul)).map((s) => `${s.f}:${s.ligne}`), [])
  assert.deepEqual(sites.map((s) => [`${s.f}:${s.ligne} ${s.appel}`, s.relais, s.valeurs]), [
    ['scripts/guards/folio.mjs:7 readdirSync', true, [{ non: 'valeur nulle' }]],
    ['scripts/guards/folio.mjs:10 readFileSync', false, [{ non: 'valeur nulle' }, { non: 'appel calculer' }]],
    ['scripts/guards/folio.mjs:12 readFileSync', false, [{ non: 'process introuvable' }]],
    ['scripts/guards/folio.mjs:13 readdirSync', true, []],
    ['scripts/guards/folio.mjs:14 lireSous', false, [{ chemin: 'docs' }]],
    ['scripts/guards/folio.test.mjs:3 lecteurDeChapitres', false, [{ non: 'appel JSON.parse' }, { non: 'valeur nulle' }]],
    ['scripts/guards/folio.test.mjs:3 readFileSync', false, [{ chemin: 'src/data/books.json' }]],
  ])
})

test('RÉAFFECTATION : la liaison vaut sa valeur initiale et chaque membre droit qui la vise ; la récurrence se nomme', () => {
  const modules = {
    // `scripts/raw/_lib.mjs`, `chapterFile` : `let res` sans valeur initiale, posé par branches.
    'scripts/raw/lib.mjs': "import { join } from 'node:path'\nconst cache = new Map()\nexport function chapitre(abbr) {\n  let res\n" +
      "  if (cache.has(abbr)) {\n    res = cache.get(abbr)\n  } else {\n    const dir = 'Source/livre'\n    res = null\n" +
      "    if (dir) res = { path: join(dir, 'ch.md') }\n  }\n  return res\n}\n",
    // `let racine` posé dans `beforeAll`.
    // `scripts/docs/lib/chemin-mesure.mjs`, `ancetreExistant` : `ancetre = parent`, parent = `dirname(ancetre)`.
    'scripts/x/garde.test.mjs': "import { existsSync, mkdtempSync, readdirSync, readFileSync } from 'node:fs'\nimport { tmpdir } from 'node:os'\n" +
      "import path, { join } from 'node:path'\nimport { chapitre } from '../raw/lib.mjs'\nreadFileSync(chapitre('LDB').path)\n" +
      "let racine\nbeforeAll(() => { racine = mkdtempSync(join(tmpdir(), 'x-')) })\nit('lit', () => readdirSync(join(racine, 'defs')))\n" +
      "export function ancetreExistant(abs) {\n  let ancetre = abs\n  while (!existsSync(ancetre)) {\n    const parent = path.dirname(ancetre)\n" +
      "    if (parent === ancetre) return null\n    ancetre = parent\n  }\n  return ancetre\n}\nlet n = 'a.json'\nn += '.bak'\nreadFileSync(n)\n",
  }
  const sites = evaluateurDe(modules).sitesDe('scripts/x/garde.test.mjs')
  assert.deepEqual(sites.map((s) => [`${s.ligne} ${s.appel}`, s.relais, s.valeurs]), [
    ['5 readFileSync', false, [{ non: 'appel cache.get' }, { non: 'valeur nulle' }, { chemin: 'Source/livre/ch.md' }]],
    ['8 readdirSync', false, [couvertureTemporaire]],
    ['11 existsSync', true, [{ non: 'ancetre réaffectée en récurrence' }]],
    ['20 readFileSync', false, [{ chemin: 'a.json' }, { non: 'n réaffectée' }]],
  ])
})

test('FONCTION ANONYME passée en argument : appelée, elle rend ses retours dans le contexte qui l’a définie (fraicheur-docs.mjs, `dansVue`)', () => {
  const modules = {
    'scripts/x/vue.mjs': "import { readFileSync } from 'node:fs'\nimport { join } from 'node:path'\n" +
      "function dansVue(vue, mesurer) { if (!vue) return mesurer()\n  return vue.get('x') }\n" +
      "function cheminSous(racine, rel, vue) {\n  if (vue) return dansVue(vue, () => cheminSous(racine, rel))\n  return join(racine, rel)\n}\n" +
      "export function lire(racine, rel, vue) { return readFileSync(cheminSous(racine, rel, vue)) }\nlire('donnees', 'a.json')\n",
  }
  const sites = evaluateurDe(modules).sitesDe('scripts/x/vue.mjs').filter((s) => !s.relais)
  assert.deepEqual(sites.map((s) => [`${s.ligne} ${s.appel}`, s.valeurs]), [
    ['10 lire', [{ non: "cycle d'appels cheminSous, dansVue" }, { non: 'appel vue.get' }, { chemin: 'donnees/a.json' }]],
  ])
})

test('une raison qui embarque du TEXTE SOURCE tient sur une ligne : ses blancs, retours à la ligne compris, se replient en une espace', () => {
  const texte = "import { readdirSync } from 'node:fs'\nimport { outils } from 'ailleurs'\n" +
    "readdirSync(fabrique(\n  'x',\n)('y'))\nreaddirSync(outils\n    .calculer())\n"
  assert.deepEqual(racinesDe({ 'scripts/t.test.mjs': texte }, 'scripts/t.test.mjs'),
    [[{ non: "appel fabrique( 'x', )" }], [{ non: 'appel outils .calculer' }]])
})

/** Les racines de chaque site de `fichiers`, lues dans CET ordre par UN évaluateur, valeurs triées. */
const sitesDansLOrdre = (modules, fichiers) => {
  const evaluateur = evaluateurDe(modules)
  return fichiers.flatMap((f) => evaluateur.sitesDe(f).map((s) => [`${f}:${s.ligne} ${s.appel}`, s.relais,
    s.valeurs.map((v) => JSON.stringify(v)).sort()]))
}

test('CYCLE ouvert aux mêmes arguments : un relais MUTUEL garde ses deux sites et nomme le cycle, quel que soit le module lu d’abord (CAS 1)', () => {
  const modules = {
    'scripts/lib/m.mjs': ENTETE + "export function a(d) { readdirSync(d); return b(d) }\nexport function b(d) { return a(d) }\n",
    'scripts/t.test.mjs': "import { a, b } from './lib/m.mjs'\na('src')\nb('docs')\n",
  }
  const attendu = [
    ['scripts/t.test.mjs:2 a', false, ['{"chemin":"src"}', '{"non":"cycle d\'appels a, b"}']],
    ['scripts/t.test.mjs:3 b', false, ['{"chemin":"docs"}', '{"non":"cycle d\'appels a, b"}']],
  ]
  assert.deepEqual(sitesDansLOrdre(modules, ['scripts/t.test.mjs']), attendu)
  assert.deepEqual(sitesDansLOrdre(modules, ['scripts/lib/m.mjs', 'scripts/t.test.mjs']).filter(([s]) => s.startsWith('scripts/t.')), attendu)
})

test('CYCLE ouvert aux mêmes arguments : la valeur rendue par la récursion est un cycle nommé, aucun ancêtre inventé, jamais la racine du dépôt (CAS 2, I1, I2)', () => {
  const haut = {
    'scripts/lib/r.mjs': ENTETE + "export function haut(d) { return existsSync(d) ? d : dirname(haut(d)) }\n",
    'scripts/t.test.mjs': "import { readdirSync } from 'node:fs'\nimport { haut } from './lib/r.mjs'\nreaddirSync(haut('src/noyau/x'))\n",
  }
  assert.deepEqual(sitesDansLOrdre(haut, ['scripts/t.test.mjs']), [
    ['scripts/t.test.mjs:3 readdirSync', false, ['{"chemin":"src/noyau/x"}', '{"non":"cycle d\'appels haut"}']],
    ['scripts/t.test.mjs:3 haut', false, ['{"chemin":"src/noyau/x"}', '{"non":"cycle d\'appels haut"}']],
  ])
  const mutuel = {
    'scripts/lib/r.mjs': ENTETE + "export function a(d) { return existsSync(d) ? d : dirname(b(d)) }\nexport function b(d) { return a(d) }\n",
    'scripts/t.test.mjs': "import { readdirSync } from 'node:fs'\nimport { a } from './lib/r.mjs'\nreaddirSync(a('src/noyau/x/y/z'))\n",
  }
  assert.deepEqual(sitesDansLOrdre(mutuel, ['scripts/t.test.mjs']), [
    ['scripts/t.test.mjs:3 readdirSync', false, ['{"chemin":"src/noyau/x/y/z"}', '{"non":"cycle d\'appels a, b"}']],
    ['scripts/t.test.mjs:3 a', false, ['{"chemin":"src/noyau/x/y/z"}', '{"non":"cycle d\'appels a, b"}']],
  ])
})

test('CYCLE ouvert : un résultat calculé pendant un cycle ouvert ne se mémoïse pas — l’ordre des tests lus ne change rien (CAS 3)', () => {
  const modules = {
    'scripts/lib/p.mjs': ENTETE + "export function a(d) { readdirSync(d); b(d) }\nexport function b(d) { existsSync(join(d, 'x')); a(d) }\n",
    'scripts/t1.test.mjs': "import { a } from './lib/p.mjs'\na('alpha')\n",
    'scripts/t2.test.mjs': "import { b } from './lib/p.mjs'\nb('alpha')\n",
  }
  const valeurs = ['{"chemin":"alpha"}', '{"chemin":"alpha/x"}', '{"non":"cycle d\'appels a, b"}']
  const attendu = { 'scripts/t1.test.mjs:2 a': valeurs, 'scripts/t2.test.mjs:2 b': valeurs }
  for (const ordre of [['scripts/t1.test.mjs', 'scripts/t2.test.mjs'], ['scripts/t2.test.mjs', 'scripts/t1.test.mjs']]) {
    assert.deepEqual(Object.fromEntries(sitesDansLOrdre(modules, ordre).map(([s, , v]) => [s, v])), attendu, ordre.join(' puis '))
  }
})

test('une récursion qui CREUSE : aux mêmes arguments, cycle nommé dès la ré-entrée ; à d’autres arguments, après `REENTREES` (CAS 4)', () => {
  const modules = {
    'scripts/lib/q.mjs': ENTETE + "export function f(d) { readdirSync(d); return f(join(d, '..')) }\n" +
      "export function g(d) { return existsSync(d) ? d : join(g(d), 'x') }\n",
    'scripts/t.test.mjs': "import { readdirSync } from 'node:fs'\nimport { f, g } from './lib/q.mjs'\nf('src/noyau/a/b')\nreaddirSync(g('src'))\n",
  }
  const [deF, deG] = sitesDansLOrdre(modules, ['scripts/t.test.mjs'])
  assert.deepEqual(deF, ['scripts/t.test.mjs:3 f', false, ['{"chemin":"src/noyau/a"}', '{"chemin":"src/noyau/a/b"}', '{"non":"cycle d\'appels f"}']])
  assert.deepEqual(deG, ['scripts/t.test.mjs:4 readdirSync', false, ['{"chemin":"src"}', '{"non":"cycle d\'appels g"}']])
})

test('une lecture COUPÉE (profondeur) ne tranche pas le relais : le site qui l’appelle porte la coupe nommée, jamais disparu ; non mémoïsée, le relais appelé plus haut garde ses racines, quel que soit l’ordre', () => {
  const chaine = Array.from({ length: 17 }, (_, i) => `export function f${i + 1}(d) { f${i + 2}(d) }\n`).join('')
  const modules = {
    'scripts/lib/m.mjs': "import { readdirSync } from 'node:fs'\n" + chaine + 'export function f18(d) { readdirSync(d) }\n',
    'scripts/t1.test.mjs': "import { f1 } from './lib/m.mjs'\nf1('a')\n",
    'scripts/t5.test.mjs': "import { f5 } from './lib/m.mjs'\nf5('b')\n",
  }
  for (const ordre of [['scripts/t1.test.mjs', 'scripts/t5.test.mjs'], ['scripts/t5.test.mjs', 'scripts/t1.test.mjs']]) {
    assert.deepEqual(Object.fromEntries(sitesDansLOrdre(modules, ordre).map(([s, , v]) => [s, v])), {
      'scripts/t1.test.mjs:2 f1': ['{"non":"profondeur d\'appels > 16 (f17)"}'],
      'scripts/t5.test.mjs:2 f5': ['{"chemin":"b"}'],
    }, ordre.join(' puis '))
  }
})

test('un walker AST récursif sans lecture ne constitue aucun relais', () => {
  const modules = {
    'scripts/guards/lib/analyseRetenue.mjs':
    "function rendTeinte(fn, ctx) {\n" +
    "  if (!ts.isBlock(fn.body)) return teinte(fn.body, ctx)\n" +
    "}\n" +
    "function teinte(e, ctx) {\n" +
    "  e = sansEnveloppe(e)\n" +
    "  if (ts.isCallExpression(e)) {\n" +
    "      return (DERIVATIONS.has(appele.name.text) && corpusDe(appele.expression, ctx)) || teinte(appele.expression, ctx)\n" +
    "  }\n" +
    "  if (ts.isConditionalExpression(e)) return teinte(e.whenTrue, ctx) || teinte(e.whenFalse, ctx)\n" +
    "}\n",
  }
  assert.deepEqual(sitesDansLOrdre(modules, ['scripts/guards/lib/analyseRetenue.mjs']), [])
})

// #2001
test('les cycles purs restent purs dans un module qui porte aussi un lecteur, quel que soit l’ordre', () => {
  const modules = {
    'scripts/lib/m.mjs': ENTETE + 'export function a(d) { return b(d) }\nexport function b(d) { return a(d) }\nexport function lire(d) { return readdirSync(d) }\n',
    'scripts/t.test.mjs': "import { a, b, lire } from './lib/m.mjs'\na('src')\nb('docs')\nlire('donnees')\n",
  }
  const attendu = [['scripts/t.test.mjs:4 lire', false, ['{"chemin":"donnees"}']]]
  for (const ordre of [['scripts/t.test.mjs', 'scripts/lib/m.mjs'], ['scripts/lib/m.mjs', 'scripts/t.test.mjs']])
    assert.deepEqual(sitesDansLOrdre(modules, ordre).filter(([s]) => s.startsWith('scripts/t.')), attendu)
  assert.deepEqual(evaluateurDe(modules).relaisExportes('scripts/lib/m.mjs'), ['lire'])
})

// #2001
test('un cycle pur entre modules et réexports ne constitue aucun relais', () => {
  const modules = {
    'scripts/lib/a.mjs': "import { b } from './b.mjs'\nexport function a(d) { return b(d) }\n",
    'scripts/lib/b.mjs': "import { a } from './a.mjs'\nexport function b(d) { return a(d) }\n",
    'scripts/lib/public.mjs': "export { a as marcher } from './a.mjs'\n",
    'scripts/t.test.mjs': "import { marcher as parcourir } from './lib/public.mjs'\nparcourir('src')\n",
  }
  for (const ordre of [['scripts/t.test.mjs', 'scripts/lib/a.mjs', 'scripts/lib/b.mjs'], ['scripts/lib/b.mjs', 'scripts/lib/a.mjs', 'scripts/t.test.mjs']])
    assert.deepEqual(sitesDansLOrdre(modules, ordre), [])
})

// #2001
test('un walker récursif atteignant une vraie lecture conserve sa racine et sa coupe', () => {
  const modules = {
    'scripts/lib/m.mjs': ENTETE + 'export function parcourir(d) { readdirSync(d); return parcourir(d) }\n',
    'scripts/t.test.mjs': "import { parcourir } from './lib/m.mjs'\nparcourir('src')\n",
  }
  assert.deepEqual(racinesDe(modules, 'scripts/t.test.mjs'), [[{ chemin: 'src' }, { non: "cycle d'appels parcourir" }]])
})

// #2001
test('une fonction pure récursive calculant la racine garde sa coupe au seul site de lecture', () => {
  const modules = {
    'scripts/t.test.mjs': ENTETE + "function chemin(d) { return chemin(d) }\nreaddirSync(chemin('src'))\n",
  }
  const sites = evaluateurDe(modules).sitesDe('scripts/t.test.mjs')
  assert.deepEqual(sites.map((s) => [s.appel, s.valeurs]), [['readdirSync', [{ non: "cycle d'appels chemin" }]]])
})

// #2001
test('les preuves négatives et positives mémorisées conservent leurs requêtes de dépendance', () => {
  for (const lecteur of [false, true]) {
    const modules = {
      'scripts/lib/a.mjs': "import { b } from './b.mjs'\nexport function a(d) { return b(d) }\n",
      'scripts/lib/b.mjs': ENTETE + `export function b(d) { ${lecteur ? 'return readdirSync(d)' : 'return d'} }\n`,
    }
    const evaluateur = evaluateurDe(modules)
    const premiere = evaluateur.tracer(() => evaluateur.relaisExportes('scripts/lib/a.mjs'))
    const repetee = evaluateur.tracer(() => evaluateur.relaisExportes('scripts/lib/a.mjs'))
    assert.deepEqual(premiere.resultat, lecteur ? ['a'] : [])
    assert.deepEqual(repetee.resultat, premiere.resultat)
    assert.deepEqual([...repetee.requetes].sort(), [...premiere.requetes].sort())
    for (const requete of [['lecture', 'scripts/lib/b.mjs'], ['cible', 'scripts/lib/a.mjs', './b.mjs'], ['peutLire', 'scripts/lib/b.mjs']])
      assert.ok(repetee.requetes.has(JSON.stringify(requete)), JSON.stringify(requete))
  }
})

// #2001
test('une arête importée opaque ne prouve pas la pureté d’un cycle', () => {
  const modules = {
    'scripts/lib/m.mjs': "import { inconnu } from './absent.mjs'\nexport function parcourir(d) { inconnu(d); return parcourir(d) }\n",
    'scripts/t.test.mjs': "import { parcourir } from './lib/m.mjs'\nparcourir('src')\n",
  }
  assert.deepEqual(racinesDe(modules, 'scripts/t.test.mjs'), [[{ non: "cycle d'appels parcourir" }]])
})

test('lectures de la refusion de main : `undefined` est une VALEUR NULLE, `await x` vaut `x`, un import RENOMMÉ du module de chemin se lit sous son nom exporté (recette/lib.test.mjs, ops/session.mjs)', () => {
  const texte = "import { existsSync, readFileSync } from 'node:fs'\nimport { join as joinPath } from 'node:path'\n" +
    "async function shot() { return 'captures/a.png' }\nexistsSync(joinPath('donnees', 'b.json'))\nexistsSync(await shot())\nreadFileSync(undefined)\n"
  assert.deepEqual(racinesDe({ 'scripts/t.test.mjs': texte }, 'scripts/t.test.mjs'),
    [[{ chemin: 'donnees/b.json' }], [{ chemin: 'captures/a.png' }], [{ non: 'valeur nulle' }]])
})
