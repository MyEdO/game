// PORTE DE RÔLE du corpus source (#1709) — la lib LIT UNE FOIS PAR CLÉ, et ce qu'elle rend est
// IMMUABLE. Les propriétés de lecture se mesurent sur une fixture de `os.tmpdir()` sauf (f), sur
// l’arbre, et (k), sur des chemins. L’unicité du type (l) se vérifie sur l’arbre et des témoins.
//  (a) MÉMO      : même clé = MÊME tableau (identité), et le disque n'est pas retouché — une écriture
//      faite APRÈS la première lecture reste invisible jusqu'à `viderCorpus()`.
//  (b) CLÉ       : dossiers, extensions, `tests` et zones exclues par la passe font partie de la clé.
//  (c) IMMUABLE  : tableau et entrées gelés — un mémo partagé entre fichiers de test d'un worker
//      (`isolate: false`, `vitest.config.ts`) ne peut être licite qu'à cette condition.
//  (d) NORMALISÉE : la clé porte le dossier en chemin POSIX depuis la racine — absolu, relatif et
//      séparateur final désignent le MÊME corpus, là où les appelants mélangent les formes
//      (absolus, relatifs comme `src/engine/grid.test.ts`).
//  (e) PORTE     : `viderCorpus()` est la sortie de la condition de licéité — après elle, un fichier
//      AJOUTÉ entre deux lectures est vu, et le tableau rendu est NEUF.
//  (f) PÉRIMÈTRE : sur l'arbre RÉEL de `src/**`, l'ensemble rendu est EXACTEMENT celui d'une marche
//      naïve écrite dans ce test comme ORACLE. C'est le seul filet contre une régression de périmètre
//      de la primitive : ses appelants ont chacun troqué leur propre marche contre elle (#1709),
//      aucun ne peut donc plus servir de témoin — une exclusion de trop ou de moins ici rendrait
//      toutes les gardes de corpus vertes sur un corpus amputé, sans qu'aucune ne le dise.
//  (g) REFUS DU VIDE : une clé qui rend 0 fichier LÈVE, en nommant les dossiers et les extensions
//      demandés. `listerArbre` lève déjà sur un dossier ABSENT ; ici le dossier EXISTE et ne porte
//      aucun fichier des extensions demandées — ce `[]` muet rendrait toute garde de corpus verte
//      par vacuité.
//  (h) VACUITÉ PAR BASE : le refus se mesure BASE PAR BASE, jamais sur le total agrégé. Les clés
//      multi-dossiers sont la norme
//      (`['src','scripts']`) : sur un total, une base évaporée resterait muette derrière une base
//      peuplée — la moitié perdue du corpus ne dirait rien.
//  (i) DÉCLARATION : un `*.d.ts` est hors corpus, quelles que soient les `exts` et `tests` demandés —
//      il n'a aucun corps, donc aucun des motifs qu'une garde cherche, et il fausse tout compte de
//      modules de production.
//  (j) UN TEXTE PAR CHEMIN : deux clés qui lisent le même fichier rendent la MÊME entrée (#1801).
//  (k) PÉRIMÈTRE D'UNE DÉCLARATION : `sAppliqueA` applique une déclaration gardée à un fichier hors de
//      son `foyer` (chemin ou liste) et dans son `domaine` ; les deux champs absents, elle s'applique
//      partout.
//  (l) TYPE UNIQUE : une projection de CorpusFile dérive du canon, en TypeScript comme en JSDoc.
import test from 'node:test'
import assert from 'node:assert/strict'
// eslint-disable-next-line murs/ordre-total-imports -- ORACLE du cas (f) : marche naïve TÉMOIN, indépendante de `listerArbre` par construction (sinon le test ne prouverait rien) ; son rendu est trié par unités de code avant comparaison, l’ordre du système de fichiers n’en sort jamais.
import { mkdtempSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, join, relative, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { constructionsReserveesDuCorpus, recopieDeCanon } from './canonUnique.mjs'
import { EXTENSIONS_DE_SCRIPT } from './dialecte.mjs'
import { RACINES_PRESENTES } from './racinesPresentes.mjs'
import { porteDeTousLesProjets } from './porteDesProjets.mjs'
import { estRetenu, readCorpus, sAppliqueA, sitesHorsFoyer, viderCorpus } from './sourceCorpus.mjs'

/** La même racine que celle contre laquelle `sourceCorpus.mjs` normalise ses clés. */
const ROOT = fileURLToPath(new URL('../../../', import.meta.url)).replace(/[\\/]$/, '')

/** Fixture : deux `.ts` (dont un test), un `.tsx`, un `.md`, une DÉCLARATION `.d.ts`, un
 *  sous-dossier — et un dossier VOISIN. La déclaration est hors corpus : toutes les attentes de
 *  texte de ce fichier la mesurent par son ABSENCE, en plus du cas (i) qui la nomme. */
function fixture() {
  const racine = mkdtempSync(join(tmpdir(), 'corpus-'))
  const a = join(racine, 'a')
  const b = join(racine, 'b')
  mkdirSync(join(a, 'sous'), { recursive: true })
  mkdirSync(b)
  writeFileSync(join(a, 'un.ts'), 'un')
  writeFileSync(join(a, 'un.test.ts'), 'un-test')
  writeFileSync(join(a, 'sous', 'deux.tsx'), 'deux')
  writeFileSync(join(a, 'notes.md'), 'notes')
  writeFileSync(join(a, 'types.d.ts'), 'declaration')
  writeFileSync(join(b, 'trois.ts'), 'trois')
  return { racine, a, b }
}

test('une DÉCLARATION `.d.ts` est hors corpus, `tests` et `exts` quels qu’ils soient', () => {
  const { racine, a } = frais()
  try {
    assert.deepEqual(readCorpus([a]).map((f) => f.text), ['deux', 'un'])
    assert.deepEqual(readCorpus([a], { tests: true }).map((f) => f.text), ['deux', 'un-test', 'un'])
    assert.deepEqual(readCorpus([a], { exts: ['.ts'] }).map((f) => f.text), ['un'])
    // Demander l'extension elle-même ne la fait pas entrer : la base ne rend alors AUCUN fichier,
    // et c'est le refus du vide qui parle.
    assert.throws(() => readCorpus([a], { exts: ['.d.ts'], tests: true }), /CORPUS VIDE/)
  } finally {
    viderCorpus()
    rmSync(racine, { recursive: true, force: true })
  }
})

test('le corpus par défaut lit chaque dialecte et réserve les instruments à `tests`', () => {
  viderCorpus()
  const racine = mkdtempSync(join(tmpdir(), 'corpus-dialectes-'))
  try {
    const scripts = [
      'compagnon.d.cts', 'compagnon.d.mts', 'composant.tsx', 'contrat.fixture.ts',
      'module.cts', 'module.mts', 'outil.cjs', 'outil.js', 'outil.mjs', 'vue.jsx',
    ]
    const instruments = ['atelier.testkit.cjs', 'banc.bench.mts', 'vue.test.tsx']
    const autres = ['contrat.d.ts', 'script.py', 'table.json']
    const fichiers = [...scripts, ...instruments, ...autres]
    for (const nom of fichiers) writeFileSync(join(racine, nom), nom)

    for (const tests of [false, true]) {
      const attendus = (tests ? [...scripts, ...instruments] : [...scripts]).sort()
      assert.deepEqual(readCorpus([racine], { tests }).map((f) => basename(f.rel)), attendus)
      assert.deepEqual(fichiers.filter((nom) => estRetenu(nom, { tests })).sort(), attendus)
    }
    assert.deepEqual(readCorpus([racine], { exts: ['.py'] }).map((f) => f.text), ['script.py'])
    assert.equal(readCorpus([racine]), readCorpus([racine], { exts: EXTENSIONS_DE_SCRIPT }))
  } finally {
    viderCorpus()
    rmSync(racine, { recursive: true, force: true })
  }
})

/** Chaque test part d'un mémo VIDE : le mémo vit aussi longtemps que le module. */
function frais() {
  viderCorpus()
  return fixture()
}

test('même clé = même tableau, et plus aucune lecture disque', () => {
  const { racine, a } = frais()
  try {
    const premier = readCorpus([a])
    const second = readCorpus([a])
    assert.equal(premier, second, 'deux appels de même clé doivent rendre le MÊME tableau')
    assert.equal(premier[0], second[0], 'les ENTRÉES aussi (les mémos par identité des appelants en dépendent)')
    assert.deepEqual(premier.map((f) => f.text), ['deux', 'un'])

    writeFileSync(join(a, 'un.ts'), 'un-MODIFIÉ')
    writeFileSync(join(a, 'neuf.ts'), 'neuf')
    const apres = readCorpus([a])
    assert.equal(apres, premier, 'le disque a changé : si le tableau change, c’est qu’il a été relu')
    assert.deepEqual(apres.map((f) => f.text), ['deux', 'un'])
  } finally {
    rmSync(racine, { recursive: true, force: true })
  }
})

test('`viderCorpus()` relit le disque', () => {
  const { racine, a } = frais()
  try {
    const premier = readCorpus([a])
    writeFileSync(join(a, 'un.ts'), 'un-MODIFIÉ')
    viderCorpus()
    const relu = readCorpus([a])
    assert.notEqual(relu, premier)
    assert.deepEqual(relu.map((f) => f.text), ['deux', 'un-MODIFIÉ'])
  } finally {
    rmSync(racine, { recursive: true, force: true })
  }
})

test('la clé porte les zones EXCLUES : un corpus lu avec la passe ne répond pas à une lecture sans elle', () => {
  viderCorpus()
  const avec = readCorpus([ROOT], { exts: ['.mjs'], porte: porteDeTousLesProjets })
  assert.ok(avec.some((f) => f.rel.startsWith('projets/')), 'témoin : la passe de tous les projets lit `projets/`')
  const sans = readCorpus([ROOT], { exts: ['.mjs'] })
  assert.ok(sans !== avec, 'le mémo de la passe a répondu à une lecture sans passe')
  assert.deepEqual(sans.filter((f) => f.rel.startsWith('projets/')).map((f) => f.rel), [], 'sans passe, `projets/` est exclu')
})

test('la clé porte les dossiers, leur ORDRE, les extensions et `tests`', () => {
  const { racine, a, b } = frais()
  try {
    const surA = readCorpus([a])
    assert.notEqual(readCorpus([b]), surA, 'dossier différent')
    assert.deepEqual(readCorpus([b]).map((f) => f.text), ['trois'])
    assert.notEqual(readCorpus([a, b]), surA, 'jeu de dossiers différent')
    assert.deepEqual(readCorpus([a, b]).map((f) => f.text), ['deux', 'un', 'trois'])
    assert.notEqual(readCorpus([b, a]), readCorpus([a, b]), 'l’ORDRE décide de l’ordre du résultat')
    assert.deepEqual(readCorpus([b, a]).map((f) => f.text), ['trois', 'deux', 'un'])
    assert.notEqual(readCorpus([a], { exts: ['.ts'] }), surA, 'extensions différentes')
    assert.deepEqual(readCorpus([a], { exts: ['.ts'] }).map((f) => f.text), ['un'])
    assert.notEqual(readCorpus([a], { tests: true }), surA, '`tests` différent')
    assert.deepEqual(readCorpus([a], { tests: true }).map((f) => f.text), ['deux', 'un-test', 'un'])
    assert.equal(readCorpus([a], { exts: ['.tsx', '.ts'] }), readCorpus([a], { exts: ['.ts', '.tsx'] }),
      'la clé est le CONTENU des extensions, pas leur ordre d’écriture')
  } finally {
    rmSync(racine, { recursive: true, force: true })
  }
})

test('deux clés qui lisent le même chemin rendent la MÊME entrée, donc un seul texte', () => {
  const { racine, a, b } = frais()
  try {
    const surA = readCorpus([a])
    const surAB = readCorpus([a, b])
    const avecTests = readCorpus([a], { tests: true })
    const un = (corpus) => corpus.find((f) => f.rel.endsWith('/un.ts'))
    assert.notEqual(surAB, surA, 'deux clés, deux tableaux')
    assert.equal(un(surAB), un(surA), 'clé `[a, b]` : la même entrée que clé `[a]`')
    assert.equal(un(avecTests), un(surA), 'clé `tests` : la même entrée que clé `[a]`')
  } finally {
    rmSync(racine, { recursive: true, force: true })
  }
})

test('le tableau rendu et ses entrées sont GELÉS', () => {
  const { racine, a } = frais()
  try {
    const corpus = readCorpus([a])
    assert.ok(Object.isFrozen(corpus), 'le tableau doit être gelé')
    assert.ok(corpus.every((f) => Object.isFrozen(f)), 'chaque entrée doit être gelée')
    assert.throws(() => corpus.push({ abs: '', rel: 'x', text: '' }), TypeError)
    assert.throws(() => { corpus[0] = { abs: '', rel: 'x', text: '' } }, TypeError)
    assert.throws(() => { corpus[0].text = 'usurpé' }, TypeError)
  } finally {
    rmSync(racine, { recursive: true, force: true })
  }
})

test('la clé est NORMALISÉE : absolu ≡ relatif ≡ séparateur final', () => {
  const { racine, a } = frais()
  try {
    const parAbsolu = readCorpus([a])
    const rel = relative(ROOT, a)
    assert.equal(readCorpus([rel]), parAbsolu, 'le MÊME dossier écrit en relatif doit rendre le MÊME tableau')
    assert.equal(readCorpus([`${rel}/`]), parAbsolu, 'un slash final ne fabrique pas un second corpus')
    assert.equal(readCorpus([a + sep]), parAbsolu, 'ni un séparateur final sur la forme absolue')
    assert.deepEqual(readCorpus([rel]).map((f) => f.text), ['deux', 'un'])
  } finally {
    rmSync(racine, { recursive: true, force: true })
  }
})

/**
 * ORACLE de périmètre : la marche la plus bête qui puisse répondre à la même question — descente
 * récursive de `readdirSync`, filtre d'extension sur le nom, motif d'INSTRUMENT Vitest (suite OU
 * banc) et de KIT de test RÉÉCRIT à la main — le témoin n'IMPORTE ni `estFichierVitest` ni `estKitDeTest` : partager le prédicat
 * rendrait l'oracle circulaire, il ne pourrait plus contredire le corpus. Écrite ICI et nulle part
 * ailleurs : c'est le témoin indépendant de `listerArbre` + `readCorpus`. Aucun cardinal n'est
 * attendu — l'oracle est la MARCHE, jamais un nombre, qui périmerait au fichier suivant.
 * @param {string} dir @param {boolean} tests
 * @returns {string[]} chemins POSIX depuis la racine du dépôt, triés.
 */
function marcheNaive(dir, tests) {
  const out = []
  const descendre = (d) => {
    for (const nom of readdirSync(d, { withFileTypes: true })) {
      const p = join(d, nom.name)
      if (nom.isDirectory()) { descendre(p); continue }
      if (!/\.(?:[cm]?[jt]s|[jt]sx)$/.test(nom.name)) continue
      if (!tests && /\.(test|bench|testkit)\.[cm]?[jt]sx?$/.test(nom.name)) continue
      if (/\.d\.ts$/.test(nom.name)) continue
      out.push(relative(ROOT, p).split('\\').join('/'))
    }
  }
  descendre(dir)
  return out.sort()
}

test('PÉRIMÈTRE sur l’arbre RÉEL : `readCorpus([\'src\'])` rend EXACTEMENT la marche naïve, tests exclus puis inclus', () => {
  viderCorpus()
  const SRC = join(ROOT, 'src')
  for (const tests of [false, true]) {
    const attendu = marcheNaive(SRC, tests)
    const rendu = readCorpus(['src'], { tests }).map((f) => f.rel)
    assert.ok(attendu.length > 0, 'l’oracle lui-même ne voit rien : la comparaison ne prouverait rien')
    const trie = [...rendu].sort()
    const oracle = new Set(attendu)
    const vus = new Set(trie)
    const enTrop = trie.filter((x) => !oracle.has(x))
    const manquants = attendu.filter((x) => !vus.has(x))
    assert.deepEqual(enTrop, [], `tests:${tests} — fichiers VUS que l’oracle ne voit pas`)
    assert.deepEqual(manquants, [], `tests:${tests} — fichiers de l’oracle PERDUS par readCorpus`)
    assert.deepEqual(trie, rendu, 'le corpus est rendu en ORDRE TOTAL : il est déjà trié')
  }
  const horsTests = readCorpus(['src']).map((f) => f.rel)
  const avecTests = readCorpus(['src'], { tests: true }).map((f) => f.rel)
  assert.ok(avecTests.length > horsTests.length, '`tests: true` doit ÉLARGIR le corpus')
  assert.ok(
    avecTests.some((r) => /\.test\.tsx?$/.test(r)) && horsTests.every((r) => !/\.test\./.test(r)),
    'le filtre `tests` ne discrimine plus les fichiers de test',
  )
  assert.ok(
    avecTests.some((r) => /\.testkit\.tsx?$/.test(r)) && horsTests.every((r) => !/\.testkit\./.test(r)),
    'un KIT de test n’est pas de la production : hors corpus par défaut, inclus sous `tests: true`',
  )
})

test('`viderCorpus()` fait VOIR un fichier AJOUTÉ entre deux lectures', () => {
  const { racine, a } = frais()
  try {
    const premier = readCorpus([a])
    writeFileSync(join(a, 'neuf.ts'), 'neuf')
    assert.equal(readCorpus([a]), premier, 'sans la porte, l’ajout reste invisible')
    viderCorpus()
    const relu = readCorpus([a])
    assert.notEqual(relu, premier, 'après la porte, le tableau rendu est NEUF')
    assert.deepEqual([...relu.map((f) => f.text)].sort(), ['deux', 'neuf', 'un'])
  } finally {
    rmSync(racine, { recursive: true, force: true })
  }
})

test('REFUS DU VIDE : dossier PRÉSENT sans fichier des extensions demandées → refus NOMMÉ', () => {
  const { racine, a } = frais()
  const nom = racine.split(sep).pop()
  try {
    assert.deepEqual(readCorpus([a]).map((f) => f.text), ['deux', 'un'], 'le dossier peuplé se lit normalement')

    assert.throws(
      () => readCorpus([a], { exts: ['.css'] }),
      (err) => {
        assert.match(err.message, new RegExp(`${nom}/a`), 'le refus nomme le dossier demandé')
        assert.match(err.message, /\.css/, 'le refus nomme les extensions demandées')
        assert.match(err.message, /vacuité/, 'le refus dit POURQUOI un corpus vide est refusé')
        return true
      },
    )

    // Le dossier existe et ne porte AUCUN fichier : `listerArbre` ne lève pas (il ne lève que sur
    // l'ABSENT), c'est ce refus-ci qui parle.
    const vide = join(racine, 'vide')
    mkdirSync(vide)
    assert.throws(() => readCorpus([vide]), /CORPUS VIDE/)

    // Un `tests: false` qui vide la population est refusé comme le reste : le corpus RENDU est vide.
    const quTests = join(racine, 'qu-tests')
    mkdirSync(quTests)
    writeFileSync(join(quTests, 'seul.test.ts'), 'seul')
    assert.throws(() => readCorpus([quTests]), /CORPUS VIDE/)
    assert.deepEqual(readCorpus([quTests], { tests: true }).map((f) => f.text), ['seul'])
  } finally {
    viderCorpus()
    rmSync(racine, { recursive: true, force: true })
  }
})

test('REFUS DU VIDE : la vacuité se mesure PAR BASE — une base vide ne se cache pas derrière une base peuplée', () => {
  const { racine, a } = frais()
  const nom = racine.split(sep).pop()
  try {
    const vide = join(racine, 'vide')
    mkdirSync(vide)
    // La clé multi-dossiers est la norme (`['src','scripts']`) : sur un
    // total agrégé, `a` (peuplé) couvrirait `vide`, et la moitié évaporée du corpus resterait muette.
    // La base fautive est nommée entre crochets, en chemin POSIX depuis la racine du dépôt.
    const nomme = `${nom}/vide] pour les extensions`
    assert.throws(
      () => readCorpus([a, vide]),
      (err) => {
        assert.ok(err.message.includes(nomme), `le refus doit nommer la BASE fautive — reçu : ${err.message}`)
        return true
      },
    )
    assert.throws(
      () => readCorpus([vide, a]),
      (err) => {
        assert.ok(err.message.includes(nomme), 'quel que soit son rang dans la clé')
        return true
      },
    )
    assert.deepEqual(readCorpus([a]).map((f) => f.text), ['deux', 'un'], 'la base peuplée seule se lit toujours')
  } finally {
    viderCorpus()
    rmSync(racine, { recursive: true, force: true })
  }
})

test('SITES HORS FOYER : les fautes hors du foyer, à leur ligne, et les foyers sans site', () => {
  const fichiers = [{ rel: 'src/a.ts', text: 'x' }, { rel: 'src/b.ts', text: 'x' }, { rel: 'src/c.ts', text: '' }]
  const scan = (rel, text) => (text === 'x' ? [{ line: 3 }] : [])
  assert.deepEqual(sitesHorsFoyer(fichiers, { foyer: 'src/a.ts' }, scan), { fautes: ['src/b.ts:3'], foyersMuets: [] })
  assert.deepEqual(sitesHorsFoyer(fichiers, { foyer: ['src/a.ts', 'src/c.ts', 'src/z.ts'], domaine: () => false }, () => [{}]), { fautes: [], foyersMuets: ['src/z.ts'] })
  assert.deepEqual(sitesHorsFoyer(fichiers, {}, (rel) => (rel === 'src/c.ts' ? [{}] : [])), { fautes: ['src/c.ts'], foyersMuets: [] })
})

test('PÉRIMÈTRE D’UNE DÉCLARATION : hors du foyer et dans le domaine, `sAppliqueA` applique ; sinon non', () => {
  const f = { rel: 'src/a.ts' }
  assert.equal(sAppliqueA(f, {}), true, 'foyer et domaine absents')
  assert.equal(sAppliqueA(f, { foyer: 'src/b.ts' }), true, 'hors d’un foyer chemin')
  assert.equal(sAppliqueA(f, { foyer: ['src/b.ts', 'src/c.ts'] }), true, 'hors d’un foyer liste')
  assert.equal(sAppliqueA(f, { foyer: 'src/a.ts' }), false, 'foyer chemin')
  assert.equal(sAppliqueA(f, { foyer: ['src/b.ts', 'src/a.ts'] }), false, 'foyer liste')
  assert.equal(sAppliqueA(f, { domaine: (rel) => rel.startsWith('scripts/') }), false, 'hors du domaine')
  assert.equal(sAppliqueA(f, { domaine: (rel) => rel.startsWith('src/'), foyer: 'src/a.ts' }), false, 'dans le domaine mais foyer')
  assert.equal(sAppliqueA(f, { domaine: (rel) => rel.startsWith('src/'), foyer: 'src/b.ts' }), true, 'dans le domaine, hors du foyer')
})

const FOYER_CORPUS_FILE = 'scripts/guards/lib/sourceCorpus.d.mts'
const RECOPIES_DE_CORPUS_FILE = [{
  ...recopieDeCanon({ nom: 'CorpusFile', membres: ['rel', 'text'], complet: true, formes: ['membres de type'] }),
  foyer: FOYER_CORPUS_FILE,
  avecJSDoc: true,
}]

test('les types des fichiers de corpus dérivent de CorpusFile', () => {
  const fichiers = readCorpus([...RACINES_PRESENTES, 'scripts'], { tests: true, porte: porteDeTousLesProjets })
  assert.deepEqual(constructionsReserveesDuCorpus(fichiers, RECOPIES_DE_CORPUS_FILE), [])
})

test('la recopie de CorpusFile est repérée en TS, déclaration .d.mts et JSDoc', () => {
  const litteral = 'type Copie = { rel: string; text: string };'
  const fichiers = [
    { rel: 'src/fixture.test.ts', text: litteral },
    { rel: 'scripts/fixture.d.mts', text: 'interface Copie {\n  readonly text : string\n  readonly rel : string\n}' },
    { rel: 'hotes/fixture.mjs', text: '/** @typedef {{ rel: string, text: string }} Copie */\nexport {};' },
    { rel: FOYER_CORPUS_FILE, text: litteral },
    { rel: 'src/projection.ts', text: "type Projection = Pick<CorpusFile, 'rel' | 'text'>;" },
    { rel: 'src/valeur.ts', text: "const fichier = { rel: 'exemple.ts', text: 'export {}' };" },
  ]
  const trouvees = constructionsReserveesDuCorpus(fichiers, RECOPIES_DE_CORPUS_FILE)
  assert.deepEqual(trouvees.map(({ rel, line }) => [rel, line]), [
    ['src/fixture.test.ts', 1],
    ['scripts/fixture.d.mts', 1],
    ['hotes/fixture.mjs', 1],
  ])
})
