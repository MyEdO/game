/** La version des producteurs, et les marqueurs de stade. */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { closeSync, mkdirSync, mkdtempSync, openSync, readFileSync, statSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, relative, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  depuisDTO,
  deriverPerimetre,
  enDTO,
  FICHIERS_DE_CONTEXTE,
  FORMAT_DTO,
  lireDuDisque,
  marqueurDeStade,
  produireDTO,
  signatureDeProducteur,
  versionDesMemosDeDerivation,
} from './perimetreDerivation.mjs'
import { fermetureSurDisque } from '../guards/lib/porteDEre.mjs'
import { spawnBorne } from '../guards/lib/processusBorne.mjs'
import { attendreSync } from '../guards/lib/spawnResilient.mjs'
import { instanceDeDepot } from '../guards/lib/depotGabarit.mjs'
import { lireTextePublie } from '../guards/lib/ecritureJsonAtomique.mjs'
import { analyserCorpus } from '../guards/lib/dialecte.mjs'
import { LOT_D_ANALYSE, analyserEnLots } from '../guards/lib/importGraph.mjs'
import { tableTotale } from '../../src/lib/tableTotale.ts'
import { deriveDe, dossierDe, fichiersMemos, images } from './perimetreDerivation.testkit.mjs'

const dernierMemo = (d, nom) => fichiersMemos(d, nom).sort((a, b) => statSync(a).mtimeMs - statSync(b).mtimeMs).at(-1)

/** La fermeture de producteurs de FIXTURE : le producteur importe l'extracteur, qui importe le programme. */
const PRODUCTEURS = Object.freeze({
  'scripts/test/perimetreDerivation.mjs': "import { extracteur } from '../guards/lib/importGraph.mjs'\nconst signatures = new Map()\nexport const producteur = () => signatures.size + extracteur\n",
  'scripts/guards/lib/importGraph.mjs': "import { programme } from './tsProgram.mjs'\nexport const extracteur = programme.length\n",
  'scripts/guards/lib/tsProgram.mjs': "import { readFileSync } from 'node:fs'\nexport const programme = readFileSync.name\n",
})
const NOMBRE_DE_PRODUCTEURS = Object.keys(PRODUCTEURS).length

/** Le banc des producteurs : la fixture `PRODUCTEURS` et ses `FICHIERS_DE_CONTEXTE` sous un dossier jetable, posés comme
 *  racine du code (`racineDuCode`) ; `lancer` en calcule la version dans ce processus, `lancerAilleurs` dans un neuf. Une
 *  version compte ses producteurs normalisés ; `echec` fait échouer la normalisation du dernier, `analyser` remplace la
 *  couture d'analyse. */
function producteursDe(t) {
  const dossier = dossierDe(t)
  const corpus = join(dossier, 'corpus')
  const contexte = FICHIERS_DE_CONTEXTE.map((f) => [f, f.endsWith('package.json') ? '{"version":"1.0.0"}\n' : '{"compilerOptions":{}}\n'])
  for (const [f, texte] of [...Object.entries(PRODUCTEURS), ...contexte]) {
    mkdirSync(dirname(join(corpus, f)), { recursive: true })
    writeFileSync(join(corpus, f), texte)
  }
  const lancer = (mode = 'ecriture', { echec, injecter, format, analyser } = {}) => {
    let normalisations = 0
    const version = versionDesMemosDeDerivation(corpus, {
      racineDuCode: corpus, dossierDesMemos: dossier, lectureSeule: mode === 'lectureSeule',
      ...(format ? { format } : {}),
      ...(analyser ? { analyser } : {}),
      ...(injecter === 'lire' ? { lire: (...args) => readFileSync(...args) } : {}),
      ...(injecter === 'fermeture' ? { fermeture: (...args) => fermetureSurDisque(...args) } : {}),
      stade: (etape) => {
        if (etape === 'normalisation' && ++normalisations === NOMBRE_DE_PRODUCTEURS && echec) throw new Error('normalisation injectée')
      },
    })
    return { version, normalisations }
  }
  const lancerAilleurs = async () => {
    const pilote = join(dossier, 'pilote.mjs')
    writeFileSync(pilote, `import { versionDesMemosDeDerivation } from ${JSON.stringify(new URL('./perimetreDerivation.mjs', import.meta.url).href)}
let normalisations = 0
const version = versionDesMemosDeDerivation(${JSON.stringify(corpus)}, { racineDuCode: ${JSON.stringify(corpus)}, dossierDesMemos: ${JSON.stringify(dossier)}, stade: (etape) => { if (etape === 'normalisation') normalisations++ } })
console.log(JSON.stringify({ version, normalisations }))
`)
    const r = await spawnBorne({ argv: [pilote], cwd: dossier, fichier: join(dossier, 'log'), limiteMs: 10000, fluxDistincts: true })
    assert.equal(r.code, 0, `${r.expiree ? 'pilote expiré, ' : ''}code ${r.code} : ${r.sortie}`)
    try { return JSON.parse(r.stdout.trim()) }
    catch (e) { throw new Error(`pilote : stdout hors contrat JSON (${e.message})\nstdout : ${r.stdout}\nstderr : ${r.stderr}`, { cause: e }) }
  }
  return { dossier, corpus, lancer, lancerAilleurs }
}

test('extraction producteurs : hit, bootstrap brut et lecture seule', (t) => {
  const { dossier, corpus, lancer } = producteursDe(t)
  const froid = lancer('ecriture')
  const fichier = dernierMemo(dossier, 'extractionProducteurs')
  const brut = readFileSync(fichier, 'utf8')
  const ecrit = JSON.parse(brut)
  assert.match(ecrit.version, /^[a-f0-9]{64}$/)
  assert.equal(Object.keys(ecrit.memos).length, NOMBRE_DE_PRODUCTEURS)
  const chaud = lancer('ecriture')
  assert.equal(chaud.version, froid.version)
  assert.deepEqual(lancer('lectureSeule'), chaud)
  assert.equal(readFileSync(fichier, 'utf8'), brut)
  writeFileSync(fichier, JSON.stringify({ version: ecrit.version, memos: tableTotale(Object.keys(ecrit.memos), () => []) }) + '\n')
  assert.notEqual(lancer('lectureSeule').version, froid.version, 'la fermeture lit l\'extraction mémoïsée')
  writeFileSync(fichier, brut)
  const transitif = join(corpus, 'scripts/guards/lib/tsProgram.mjs')
  writeFileSync(transitif, `${readFileSync(transitif, 'utf8')}\nexport const revisionExtracteur = 2586\n`)
  const modifie = lancer('ecriture')
  const extraction = JSON.parse(readFileSync(dernierMemo(dossier, 'extractionProducteurs'), 'utf8'))
  assert.notEqual(extraction.version, ecrit.version)
  assert.equal(Object.keys(extraction.memos).length, NOMBRE_DE_PRODUCTEURS)
  assert.notEqual(modifie.version, froid.version)
  assert.equal(lancer('ecriture').version, modifie.version)
})

test('extraction producteurs : l\'entête suit l\'état de la fermeture d\'amorçage, jamais l\'histoire du processus (#2586)', (t) => {
  const entete = (corpus) => {
    const dossier = dossierDe(t)
    versionDesMemosDeDerivation(corpus, { racineDuCode: corpus, dossierDesMemos: dossier, fermeture: (...args) => (fermetureSurDisque(...args), []) })
    const fichiers = fichiersMemos(dossier, 'extractionProducteurs')
    assert.equal(fichiers.length, 1)
    return /extractionProducteurs\.([a-f0-9]{64})\.json$/.exec(fichiers[0])[1]
  }
  const poser = (corpus, fichiers) => {
    for (const [f, texte] of Object.entries(fichiers)) {
      if (texte === null) { rmSync(join(corpus, f)); continue }
      mkdirSync(dirname(join(corpus, f)), { recursive: true })
      writeFileSync(join(corpus, f), texte)
    }
  }
  const lib = 'scripts/guards/lib'
  const { corpus } = producteursDe(t)
  const cumul = {}
  const vus = []
  for (const [etat, fichiers] of [
    ['spécificateur sans candidat', { [`${lib}/importGraph.mjs`]: `${PRODUCTEURS[`${lib}/importGraph.mjs`]}import './outil'\n` }],
    ['module ajouté', { [`${lib}/outil/index.mjs`]: 'export const outil = 1\n' }],
    ['candidat de résolution apparu', { [`${lib}/outil.mjs`]: 'export const outil = 2\n' }],
    ['contenu changé', { [`${lib}/autre.mjs`]: 'export const autre = 3\n', [`${lib}/outil.mjs`]: "import './autre.mjs'\nexport const outil = 2\n" }],
    ['module retiré', { [`${lib}/outil.mjs`]: null }],
  ]) {
    poser(corpus, fichiers)
    Object.assign(cumul, fichiers)
    const neuf = producteursDe(t).corpus
    poser(neuf, Object.fromEntries(Object.entries(cumul).filter(([, texte]) => texte !== null)))
    const courant = entete(corpus)
    assert.equal(courant, entete(neuf), etat)
    assert.notEqual(courant, vus.at(-1), etat)
    vus.push(courant)
  }
  assert.equal(vus.at(-1), vus[1], 'module retiré : la fermeture du module ajouté')
})

test('version producteurs : froid canonique puis hit interprocessus et fermeture relue', async (t) => {
  const { dossier, corpus, lancer, lancerAilleurs } = producteursDe(t)
  const froid = lancer()
  const chaud = await lancerAilleurs()
  t.diagnostic(JSON.stringify({ froid, chaud }))
  assert.equal(froid.normalisations, NOMBRE_DE_PRODUCTEURS)
  assert.deepEqual(chaud, { version: froid.version, normalisations: 0 })
  const fichier = dernierMemo(dossier, 'versionProducteurs')
  const memo = JSON.parse(readFileSync(fichier, 'utf8'))
  assert.deepEqual(Object.keys(memo.memos), ['version'])
  assert.equal(memo.memos.version, froid.version)
  assert.match(memo.version, /^[a-f0-9]{64}$/)
  for (const f of Object.keys(PRODUCTEURS)) {
    const chemin = join(corpus, f)
    writeFileSync(chemin, readFileSync(chemin, 'utf8').replace('import ', '/* trivia */ import '))
  }
  const trivia = lancer()
  assert.equal(trivia.normalisations, NOMBRE_DE_PRODUCTEURS)
  assert.equal(trivia.version, froid.version, 'trivia sur chaque producteur')
  assert.notEqual(JSON.parse(readFileSync(dernierMemo(dossier, 'versionProducteurs'), 'utf8')).version, memo.version)
  assert.equal(lancer().normalisations, 0)
})

test('version producteurs : corruption, entête et lecture seule physiques', (t) => {
  const { dossier, lancer } = producteursDe(t)
  const froid = lancer('lectureSeule')
  assert.equal(Boolean(dernierMemo(dossier, 'versionProducteurs')), false)
  lancer()
  const fichier = dernierMemo(dossier, 'versionProducteurs')
  const brut = readFileSync(fichier, 'utf8')
  for (const mauvais of [JSON.stringify({ ...JSON.parse(brut), version: 'autre' }), JSON.stringify({ ...JSON.parse(brut), memos: { version: 'invalide' } }), '{']) {
    writeFileSync(fichier, mauvais)
    const ro = lancer('lectureSeule')
    assert.ok(ro.normalisations > 0)
    assert.equal(ro.version, froid.version)
    assert.equal(readFileSync(fichier, 'utf8'), mauvais)
  }
  const repare = lancer()
  assert.equal(repare.version, froid.version)
  assert.equal(readFileSync(fichier, 'utf8'), brut)
})

/** Une couture d'analyse qui rend chaque producteur puis lève à la libération, dans le `finally` de son générateur. */
function* analyseQuiLeveALaLiberation(modules) {
  const liberer = () => { throw new Error('libération injectée') }
  try { yield* analyserCorpus(modules) } finally { liberer() }
}
const PANNES_DE_VERSION = [['à la normalisation du dernier producteur', { echec: true }], ['au finally du générateur d’analyse (libération)', { analyser: analyseQuiLeveALaLiberation }]]
for (const [titre, panne] of PANNES_DE_VERSION) test(`version producteurs : échec ${titre} non persisté puis reprise`, (t) => {
  const { dossier, lancer } = producteursDe(t)
  const rate = lancer('ecriture', panne)
  assert.equal(rate.normalisations, NOMBRE_DE_PRODUCTEURS)
  assert.equal(Boolean(dernierMemo(dossier, 'versionProducteurs')), false)
  const canonique = lancer()
  assert.equal(canonique.normalisations, NOMBRE_DE_PRODUCTEURS)
  assert.notEqual(rate.version, canonique.version)
  assert.deepEqual(lancer(), { version: canonique.version, normalisations: 0 })
})

test('version producteurs : dépendances brutes, normaliseur, config, paquet, format et nouveau producteur', (t) => {
  const { dossier, corpus, lancer } = producteursDe(t)
  let precedent = lancer()
  const fichier = dernierMemo(dossier, 'versionProducteurs')
  let entete = JSON.parse(readFileSync(fichier, 'utf8')).version
  for (const [f, transformer, options] of [
    ['scripts/test/perimetreDerivation.mjs', (s) => s.replace('const signatures = new Map()', 'const signatures = new Map(); void 2586')],
    ['tsconfig.json', (s) => `${s}\n `],
    ['node_modules/rolldown/package.json', (s) => JSON.stringify({ ...JSON.parse(s), version: '2586' })],
    [null, null, { format: '2586' }],
    ['scripts/test/perimetreDerivation.mjs', (s) => `${s}\nimport './nouveau.mjs'\n`],
  ]) {
    if (f) writeFileSync(join(corpus, f), transformer(readFileSync(join(corpus, f), 'utf8')))
    if (f?.endsWith('perimetreDerivation.mjs')) writeFileSync(join(corpus, 'scripts/test/nouveau.mjs'), 'export const nouveau = 2586')
    const courant = lancer('ecriture', options)
    assert.ok(courant.normalisations > 0, f ?? 'format')
    assert.notEqual(courant.version, precedent.version, f ?? 'format')
    const memo = JSON.parse(readFileSync(dernierMemo(dossier, 'versionProducteurs'), 'utf8'))
    assert.notEqual(memo.version, entete)
    assert.deepEqual(Object.keys(memo.memos), ['version'])
    precedent = courant
    entete = memo.version
  }
})

for (const injecter of ['lire', 'fermeture']) test(`version producteurs : injection ${injecter} non persistante`, (t) => {
  const { dossier, lancer } = producteursDe(t)
  const froid = lancer('ecriture', { injecter })
  assert.equal(Boolean(dernierMemo(dossier, 'versionProducteurs')), false)
  const canonique = lancer()
  assert.equal(canonique.version, froid.version)
  const brut = readFileSync(dernierMemo(dossier, 'versionProducteurs'), 'utf8')
  const injecte = lancer('ecriture', { injecter })
  assert.ok(injecte.normalisations > 0)
  assert.equal(readFileSync(dernierMemo(dossier, 'versionProducteurs'), 'utf8'), brut)
})

test('DTO versionné : transport conserve maps et images, refuse version et troncature', () => {
  const derive = deriveDe('scripts/a.test.mjs')
  const dto = JSON.parse(JSON.stringify(enDTO(images, derive)))
  assert.equal(dto.format, FORMAT_DTO)
  assert.deepEqual(depuisDTO(dto), { ...images, ...derive })
  for (const mauvais of [null, {}, { ...dto, format: -1 }, { ...dto, retenus: [null] }, { ...dto, images: {} }, { ...dto, retenus: [['a', {}]] }, { ...dto, signaux: [['a', {}]] }, { ...dto, nonResolus: [{}] }, { ...dto, images: { ...dto.images, base: 1 } }])
    assert.throws(() => depuisDTO(mauvais), /DTO/)
})

test('version : la vraie fermeture des producteurs est versionnée, CLI hors fermeture', (t) => {
  const appels = []
  versionDesMemosDeDerivation(dossierDe(t), { fermeture: (...args) => (appels.push(args.slice(0, 2)), [['producteur.mjs', 'a']]), lire: () => '{}' })
  assert.deepEqual(appels, [['scripts/test/perimetreDerivation.mjs', fileURLToPath(new URL('../..', import.meta.url))]])
  const fermeture = fermetureSurDisque(...appels[0])
  assert.ok(fermeture.some(([f]) => f === 'scripts/guards/lib/tsProgram.mjs'))
  assert.equal(fermeture.some(([f]) => f === 'scripts/test/perimetre.mjs'), false)
})

test('version : fermeture des producteurs transitifs, paquet, config et format', (t) => {
  const { corpus } = producteursDe(t)
  const versionDe = (options) => versionDesMemosDeDerivation(corpus, { racineDuCode: corpus, ...options })
  const textes = [['producteur.mjs', 'a'], ['transitif.mjs', 'b']]
  const options = { fermeture: () => textes, lire: (f) => f.endsWith('package.json') ? '{"version":"1"}' : '{}' }
  const v = versionDe(options)
  assert.equal(versionDe(options), v)
  assert.notEqual(versionDe({ ...options, fermeture: () => [['producteur.mjs', 'a'], ['transitif.mjs', 'c']] }), v)
  assert.notEqual(versionDe({ ...options, format: 'nouveau' }), v)
  assert.notEqual(versionDe({ ...options, lire: (f) => f.endsWith('package.json') ? '{"version":"2"}' : '{}' }), v)
  assert.notEqual(versionDe({ ...options, lire: (f) => f.endsWith('package.json') ? '{"version":"1"}' : '{"compilerOptions":{}}' }), v)
})

test('version : tokens du parseur, trivia, littéraux, ASI et directives', () => {
  const signatures = (textes) => [...analyserCorpus(textes.map((text, i) => ({ rel: `producteur${i}.mjs`, text })))].map((analyse) => signatureDeProducteur(analyse.fichier.text, analyse).signature)
  const initial = 'export function f() { return /a\\/b/.test(`x${1 + 2}`) && "a // b"; }'
  const ordinaires = [initial.replace('return ', 'return /* ordinaire */ '), initial.replace('1 + 2', '1  +  2')]
  const paires = [
    [initial, initial.replace('/a\\/b/', '/a\\/c/')],
    [initial, initial.replace('`x${', '`y${')],
    [initial, initial.replace('"a // b"', '"a // c"')],
    [initial, initial.replace('1 + 2', '1 - 2')],
    ['function f() { return 1 }', 'function f() { return\n1 }'],
    ['/// <reference path="a.ts" />\nexport const a = 1', '/// <reference path="b.ts" />\nexport const a = 1'],
    ['#!/usr/bin/node\nexport const a = 1', '#!/usr/bin/env node\nexport const a = 1'],
    ['// @ts-check\nexport const a = 1', '// @ts-nocheck\nexport const a = 1'],
    ['export const =', 'export  const ='],
  ]
  const [canonique, ...autres] = signatures([initial, ...ordinaires, ...paires.flat()])
  for (const ordinaire of autres.slice(0, ordinaires.length)) assert.equal(ordinaire, canonique)
  const sigs = autres.slice(ordinaires.length)
  for (const [i, [, apres]] of paires.entries()) assert.notEqual(sigs[2 * i + 1], sigs[2 * i], apres)
})

test('checkpoints : un par lot d\'évaluation, quel que soit le nombre de programmes d\'analyse (#2586)', (t) => {
  const deps = 2
  const textes = new Map([
    ['scripts/lecteur.mjs', "import {readFileSync} from 'node:fs'; " + Array.from({ length: deps }, (_, i) => `import './dep${i}.mjs'`).join(';') + "; readFileSync('src/a.txt')"],
    ...Array.from({ length: deps }, (_, i) => [`scripts/dep${i}.mjs`, 'export const d = 1']),
    ['scripts/a.test.mjs', "import './lecteur.mjs'"],
    ['src/a.txt', 'a'],
  ])
  const specificateurs = new Map()
  const sauvegardes = (tailleDAnalyse) => {
    const entrees = new Map(specificateurs)
    let n = 0
    const programmes = []
    const memos = { lire: (famille, cle) => entrees.get(`${famille}:${cle}`), ecrire: (famille, cle, v) => entrees.set(`${famille}:${cle}`, v), sauver: () => { n++ } }
    deriverPerimetre({ racine: dossierDe(t), touches: ['src/a.txt'], post: [...textes.keys()], avant: [], memos,
      analyser: (lus) => { const tous = [...lus]; programmes.push(Math.ceil(tous.length / tailleDAnalyse)); return analyserEnLots(tous, tailleDAnalyse) },
      lire: (fs) => new Map(fs.map((f) => [f, textes.get(f) ?? null])) })
    for (const [cle, v] of entrees) if (cle.startsWith('specificateurs:')) specificateurs.set(cle, v)
    return { sauvegardes: n, programmes: programmes.reduce((a, b) => a + b, 0) }
  }
  const parDeux = sauvegardes(2)
  const unParAppel = sauvegardes(LOT_D_ANALYSE)
  assert.ok(parDeux.programmes > unParAppel.programmes, JSON.stringify({ parDeux, unParAppel }))
  assert.equal(parDeux.sauvegardes, unParAppel.sauvegardes)
})

test('lecteur du disque : un absent se lit null, une autre panne de lecture lève avec sa cause (#2586)', (t) => {
  const racine = mkdtempSync(join(tmpdir(), 'perimetre-disque-'))
  t.after(() => rmSync(racine, { recursive: true, force: true }))
  mkdirSync(join(racine, 'dossier'))
  writeFileSync(join(racine, 'a.mjs'), 'export const a = 1\n')
  assert.deepEqual([...lireDuDisque(racine)(['a.mjs', 'absent.mjs'])], [['a.mjs', 'export const a = 1\n'], ['absent.mjs', null]])
  assert.throws(() => lireDuDisque(racine)(['dossier']), (e) => /illisible/.test(e.message) && e.cause?.code === 'EISDIR')
})

test('module qui balaie le dépôt : la fermeture d\'imports du balayeur porte l\'exemption, pas un module hors d\'elle (#2586)', (t) => {
  const textes = new Map([
    ['scripts/balayeur.mjs', "import {readdirSync} from 'node:fs'; export const tout = () => readdirSync('.')"],
    ['scripts/relais.mjs', "import {tout} from './balayeur.mjs'; export const passer = () => tout()"],
    ['scripts/a.test.mjs', "import {passer} from './relais.mjs'; import {readFileSync} from 'node:fs'; passer(); readFileSync(process.env.X)"],
    ['scripts/b.test.mjs', "import {readFileSync} from 'node:fs'; readFileSync(process.env.X)"],
    ['src/a.txt', 'a'],
  ])
  const { nonResolus } = deriverPerimetre({ racine: dossierDe(t), touches: ['src/a.txt'], post: [...textes.keys()], avant: [],
    lire: (fs) => new Map(fs.map((f) => [f, textes.get(f) ?? null])) })
  assert.deepEqual(nonResolus.map((n) => [n.fichier, n.moduleBalaieLeDepot]), [['scripts/a.test.mjs', true], ['scripts/b.test.mjs', false]])
})

test('couture analyser : la clôture d\'imports de la dérivation analyse par l\'analyseur injecté (#2586)', (t) => {
  const textes = new Map([['scripts/a.test.mjs', "import './feuille.mjs'"], ['scripts/feuille.mjs', 'export const f = 1'], ['src/a.txt', 'a']])
  const racine = dossierDe(t)
  const vus = []
  deriverPerimetre({ racine, touches: ['src/a.txt'], post: [...textes.keys()], avant: [], lire: (fs) => new Map(fs.map((f) => [f, textes.get(f) ?? null])),
    analyser: (entrees) => { const lus = [...entrees]; vus.push(...lus.map((e) => relative(racine, e.rel).split(sep).join('/'))); return analyserEnLots(lus) } })
  assert.deepEqual(vus.sort(), ['scripts/a.test.mjs', 'scripts/feuille.mjs'])
})

test('couture stade : la dérivation fermée observe chaque certification et le budget de chaque lot évalué (#2586)', (t) => {
  const textes = new Map([
    ['scripts/lecteur.mjs', "import {readFileSync} from 'node:fs'; import {chemin} from './chemin.mjs'; readFileSync(chemin)"],
    ['scripts/chemin.mjs', "export const chemin = 'src/a.txt'"],
    ['scripts/a.test.mjs', "import './lecteur.mjs'"],
    ['src/a.txt', 'a'],
  ])
  const stades = []
  const { retenus } = deriverPerimetre({ racine: dossierDe(t), touches: ['src/a.txt'], post: [...textes.keys()], avant: [],
    lire: (fs) => new Map(fs.map((f) => [f, textes.get(f) ?? null])), stade: (nom, module) => stades.push([nom, module]) })
  assert.equal(retenus.get('scripts/a.test.mjs')?.nature, 'racine balayée')
  assert.deepEqual(stades.filter(([nom]) => nom === 'décodage').map(([, m]) => m).sort(), ['scripts/chemin.mjs', 'scripts/lecteur.mjs'], 'certifierLecture : un décodage par module certifié')
  assert.deepEqual(stades.filter(([nom]) => ['relaisExportes', 'sitesDe', 'noyau'].includes(nom)),
    [['relaisExportes', 'scripts/lecteur.mjs'], ['noyau', null], ['sitesDe', 'scripts/lecteur.mjs'], ['noyau', null]], 'evaluerLot : un noyau par lot évalué')
})

test('couture stade : produireDTO transmet son stade à la version des producteurs, chacun analysé puis normalisé (#2586)', (t) => {
  const { racine } = instanceDeDepot({ fichiers: { 'scripts/a.test.mjs': 'export const a = 1\n' } })
  t.after(() => rmSync(racine, { recursive: true, force: true }))
  const stades = []
  produireDTO({ racine, dossierDesMemos: join(dossierDe(t), 'memos'), mode: 'balayages' }, (nom, module) => stades.push([nom, module]))
  const [version, graphe] = ['version', 'graphe'].map((nom) => stades.findIndex(([n]) => n === nom))
  const modulesAu = (nom) => stades.slice(version, graphe).filter(([n]) => n === nom).map(([, m]) => m).sort()
  assert.ok(modulesAu('analyse').includes('scripts/test/perimetreDerivation.mjs'), JSON.stringify(stades.slice(0, graphe + 1)))
  assert.deepEqual(modulesAu('normalisation'), modulesAu('analyse'), 'chaque producteur analysé est normalisé, entre la version et le graphe')
})

test('marqueur de stade : publié pendant que le thread principal bloque, le dernier publié à la fermeture (#2586)', (t) => {
  const chemin = join(dossierDe(t), 'stade.json')
  const marqueur = marqueurDeStade(chemin, { pas: 10 })
  const publie = () => { const texte = lireTextePublie(chemin); return texte === undefined ? null : JSON.parse(texte) }
  try {
    marqueur.stade('prélire', 'scripts/a.mjs')
    marqueur.stade('lecture', 'scripts/bloque.mjs')
    const echeance = performance.now() + 20_000
    while (performance.now() < echeance && publie()?.module !== 'scripts/bloque.mjs');
    assert.deepEqual(publie(), { stade: 'lecture', module: 'scripts/bloque.mjs' }, 'publié sans rendre la main')
    marqueur.stade('sauvegarde', null)
  } finally { marqueur.fermer() }
  assert.deepEqual(publie(), { stade: 'sauvegarde', module: null })
})

test('marqueur de stade : fermer publie le dernier stade posé, même avant tout pas écoulé (#2586)', (t) => {
  const chemin = join(dossierDe(t), 'stade.json')
  const marqueur = marqueurDeStade(chemin, { pas: 600_000 })
  marqueur.stade('sauvegarde', null)
  marqueur.fermer()
  assert.equal(lireTextePublie(chemin), '{"stade":"sauvegarde","module":null}\n')
})

test('marqueur de stade : un renommage refusé par un lecteur qui tient la cible se rejoue au pas du guetteur, qui survit (#2586)', (t) => {
  const chemin = join(dossierDe(t), 'stade.json')
  const marqueur = marqueurDeStade(chemin, { pas: 10, delaiDArretMs: 1000 })
  const publie = () => { const texte = lireTextePublie(chemin); return texte === undefined ? null : JSON.parse(texte) }
  try {
    marqueur.stade('prélire', 'scripts/a.mjs')
    const echeance = performance.now() + 20_000
    while (performance.now() < echeance && publie()?.module !== 'scripts/a.mjs');
    const lecteur = openSync(chemin, 'r')
    try {
      marqueur.stade('lecture', 'scripts/tenu.mjs')
      attendreSync(300)
    } finally { closeSync(lecteur) }
    marqueur.stade('sauvegarde', null)
  } finally { marqueur.fermer() }
  assert.deepEqual(publie(), { stade: 'sauvegarde', module: null })
})

test('marqueur de stade : un guetteur mort lève sa panne à la fermeture, sans attendre le délai (#2586)', (t) => {
  const bloquant = join(dossierDe(t), 'bloquant')
  writeFileSync(bloquant, '')
  const marqueur = marqueurDeStade(join(bloquant, 'stade.json'), { pas: 10, delaiDArretMs: 5000 })
  marqueur.stade('images', null)
  assert.throws(() => marqueur.fermer(), /^Error: perimetre : guetteur du marqueur de stade .*stade\.json mort : Error: E[A-Z]+/)
})
