/** La copie des docs entre deux têtes distinctes. */
import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, readFileSync, rmSync } from 'node:fs'
import path from 'node:path'
import { instanceDeDepot } from '../../guards/lib/depotGabarit.mjs'
import { gitDe, lancerGit } from '../../test/gitDeBanc.mjs'
import { depotDe, relireRequeteMesuree } from '../../guards/lib/gitPorte.mjs'
import { executer, SOURCES_LUES } from '../build-all.mjs'
import { CACHE_FRAICHEUR } from './cache-fraicheur.mjs'
import { avantGenerateur, certifierGenerateur, chargerPreuve, copierDocsFrais, preparerPreuves, preuveValide } from './fraicheur-docs.mjs'
import { banc, certifier, code, copier, doc, engagerLaCible, options, poser } from './fraicheurDocs.testkit.mjs'

for (const [nom, changer] of [
  ['source principal', (b) => poser(b.racine, 'data/a/source.txt', 'WIP source')],
  ['source cible', (b) => poser(b.cible, 'data/a/source.txt', 'source cible')],
  ['listing réellement lu', (b) => poser(b.racine, 'data/a/neuf.txt', 'neuf')],
  ['doc altéré', (b) => poser(b.racine, doc('a'), 'altéré')],
]) {
  test(`régénération ciblée : ${nom}, b reste copié`, () => {
    const b = banc()
    try {
      changer(b)
      const vu = copier(b)
      assert.equal(vu.ok, true, vu.raison)
      assert.deepEqual(vu.scriptsARegenerer, ['g/a.mjs'])
      assert.equal(vu.copies, 1)
      assert.equal(existsSync(path.join(b.cible, doc('a'))), false)
      assert.equal(readFileSync(path.join(b.cible, doc('b')), 'utf8'), '# B\n')
    } finally { b.jeter() }
  })
}

for (const [nom, changer] of [
  ['cache absent', (b) => rmSync(path.join(b.racine, CACHE_FRAICHEUR))],
  ['mesure absente', (b) => rmSync(path.join(b.racine, SOURCES_LUES))],
]) {
  test(`repli complet : ${nom}`, () => {
    const b = banc()
    try { changer(b); assert.equal(copier(b).complete, true) }
    finally { b.jeter() }
  })
}

test('têtes distinctes : une modification hors des entrées conserve les deux docs certifiés', () => {
  const b = banc()
  try {
    engagerLaCible(b, 'data/hors-entrees.txt', 'hors mesure')
    const vu = copier(b)
    assert.equal(vu.ok, true, vu.raison)
    assert.deepEqual(vu.scriptsARegenerer, [])
    assert.equal(vu.copies, 2)
    assert.equal(preuveValide(b.cible, options).ok, true)
  } finally { b.jeter() }
})

test('têtes distinctes : une entrée changée sélectionne seulement son producteur', () => {
  const b = banc()
  try {
    engagerLaCible(b, 'data/a/source.txt', 'source cible commitée')
    const vu = copier(b)
    assert.equal(vu.ok, true, vu.raison)
    assert.deepEqual(vu.scriptsARegenerer, ['g/a.mjs'])
    assert.equal(vu.copies, 1)
    assert.equal(existsSync(path.join(b.cible, doc('a'))), false)
    assert.equal(readFileSync(path.join(b.cible, doc('b')), 'utf8'), '# B\n')
    assert.equal(preuveValide(b.cible, { ...options, selection: options.generateurs.slice(1) }).ok, true)
    assert.equal(preuveValide(b.cible, options).ok, false)
  } finally { b.jeter() }
})

test('têtes distinctes : une requête mesurée sur HEAD sélectionne son consommateur', () => {
  const b = banc()
  try {
    const requete = { args: ['rev-parse', '--verify', 'HEAD'], cwd: '', canal: 'stdout', status: 0, stdout: '', stderr: '' }
    b.mesure['g/a.mjs'].git = [relireRequeteMesuree(depotDe(b.racine), requete)]
    poser(b.racine, SOURCES_LUES, JSON.stringify(b.mesure))
    certifier(b.racine, b.mesure)
    engagerLaCible(b, 'data/hors-entrees.txt', 'hors lectures de fichiers')
    const vu = copier(b)
    assert.equal(vu.ok, true, vu.raison)
    assert.deepEqual(vu.scriptsARegenerer, ['g/a.mjs'])
    assert.equal(vu.copies, 1)
    assert.equal(existsSync(path.join(b.cible, doc('a'))), false)
    assert.equal(preuveValide(b.cible, { ...options, selection: options.generateurs.slice(1) }).ok, true)
  } finally { b.jeter() }
})

test('têtes distinctes : une mesure incomplète ne transmet pas le certificat du producteur', () => {
  const b = banc()
  try {
    engagerLaCible(b, 'data/hors-entrees.txt', 'hors mesure')
    const cache = chargerPreuve(b.racine)
    cache.generateurs['g/a.mjs'].mesure.incomplet.push('lecture non mesurée')
    poser(b.racine, CACHE_FRAICHEUR, JSON.stringify(cache))
    const vu = copier(b)
    assert.equal(vu.ok, true, vu.raison)
    assert.deepEqual(vu.scriptsARegenerer, ['g/a.mjs'])
    assert.equal(vu.copies, 1)
    assert.equal(existsSync(path.join(b.cible, doc('a'))), false)
    assert.equal(chargerPreuve(b.cible).generateurs['g/a.mjs'], undefined)
    assert.equal(preuveValide(b.cible, { ...options, selection: options.generateurs.slice(1) }).ok, true)
  } finally { b.jeter() }
})

test('têtes distinctes : registre de génération différent, repli sans copie', () => {
  const b = banc()
  try {
    engagerLaCible(b, 'scripts/docs/lib/cibles-generees.mjs', 'export const GENERATORS = []\n')
    const vu = copier(b)
    assert.equal(vu.ok, false)
    assert.equal(vu.complete, true)
    assert.match(vu.raison, /outillage.*différen/i)
    assert.equal(existsSync(path.join(b.cible, doc('b'))), false)
    assert.equal(chargerPreuve(b.cible), null)
  } finally { b.jeter() }
})

test('têtes distinctes : registre modifié pendant la copie, repli sans certificat', () => {
  const b = banc()
  try {
    engagerLaCible(b, 'data/hors-entrees.txt', 'hors mesure')
    const vu = copier(b, { apresCopie: () => poser(b.cible, 'scripts/docs/lib/cibles-generees.mjs', 'export const GENERATORS = []\n') })
    assert.equal(vu.ok, false)
    assert.equal(vu.complete, true)
    assert.match(vu.raison, /outillage.*modifi/i)
    assert.equal(chargerPreuve(b.cible), null)
  } finally { b.jeter() }
})

for (const cote of ['principal', 'cible']) {
  test(`têtes distinctes : HEAD ${cote} avance pendant la copie, aucun certificat publié`, () => {
    const b = banc()
    try {
      engagerLaCible(b, 'data/hors-entrees.txt', 'hors mesure')
      const git = gitDe(cote === 'principal' ? b.racine : b.cible, { net: true })
      const avant = git('rev-parse', 'HEAD')
      const vu = copier(b, { apresCopie: () => git('commit', '-q', '--allow-empty', '-m', 'course') })
      assert.notEqual(git('rev-parse', 'HEAD'), avant)
      assert.equal(vu.ok, false)
      assert.equal(vu.complete, true)
      assert.match(vu.raison, /HEAD.*pendant copie/)
      assert.equal(chargerPreuve(b.cible), null)
    } finally { b.jeter() }
  })
}

for (const moment of ['avant la copie', 'pendant la copie']) {
  test(`cible pure suivie ${moment} : repli sans certificat même si les octets coïncident`, () => {
    const b = banc()
    try {
      engagerLaCible(b, 'data/hors-entrees.txt', 'hors mesure')
      const git = gitDe(b.cible)
      const suivre = () => {
        poser(b.cible, doc('a'), readFileSync(path.join(b.racine, doc('a'))))
        git('add', '-f', doc('a'))
      }
      if (moment === 'avant la copie') {
        suivre()
        git('commit', '-q', '-m', 'cible pure suivie')
      }
      const vu = copier(b, { apresCopie: moment === 'pendant la copie' ? suivre : undefined })
      assert.equal(vu.ok, false)
      assert.equal(vu.complete, true)
      assert.match(vu.raison, /pure.*suivie/)
      assert.equal(chargerPreuve(b.cible), null)
    } finally { b.jeter() }
  })
}

test('surcharge Git : HEAD doit être lu dans l’administration de chaque worktree', () => {
  const b = banc()
  const precedente = process.env.GIT_DIR
  try {
    process.env.GIT_DIR = gitDe(b.racine, { net: true })('rev-parse', '--absolute-git-dir')
    const vu = copier(b)
    assert.equal(vu.ok, false)
    assert.equal(vu.complete, true)
    assert.match(vu.raison, /HEAD indisponible/)
    assert.equal(existsSync(path.join(b.cible, doc('b'))), false)
    assert.equal(chargerPreuve(b.cible), null)
  } finally {
    if (precedente === undefined) delete process.env.GIT_DIR
    else process.env.GIT_DIR = precedente
    b.jeter()
  }
})

test('têtes distinctes : certificat local aux lectures divergentes conservé, autre doc copié', () => {
  const generateurs = ['a', 'b'].map(nom => ({ runner: 'node', script: `g/${nom}.mjs`, targets: [doc(nom)] }))
  const { racine } = instanceDeDepot({ fichiers: {
    '.gitignore': 'docs/\n.wt-local/\n',
    ...Object.fromEntries(['a', 'b'].flatMap(nom => [
      [`data/${nom}.txt`, `data/${nom}-principal.txt`],
      [`data/${nom}-principal.txt`, nom],
      [`g/${nom}.mjs`, [
        "import { readFileSync } from 'node:fs'",
        'export function* produire() {',
        `  const source = readFileSync('data/${nom}.txt', 'utf8')`,
        `  yield { out: readFileSync(source, 'utf8'), path: ${JSON.stringify(doc(nom))}, staleMsg: 'périmé', rerunMsg: 'relancer' }`,
        '}',
      ].join('\n')],
    ])),
  } })
  const cible = path.join(racine, '.wt-local')
  lancerGit(['worktree', 'add', '-q', '-b', 'chantier/local', cible, 'HEAD'], { cwd: racine })
  const opts = { ...options, generateurs }
  try {
    for (const arbre of [racine, cible]) mkdirSync(path.join(arbre, 'docs'))
    assert.equal(executer({ cwd: racine, argv: ['--quiet'], generateurs, verificateurs: [] }), 0)
    engagerLaCible({ racine, cible }, 'data/a.txt', 'data/a-local.txt')
    poser(cible, 'data/a-local.txt', 'source locale')
    assert.equal(executer({ cwd: cible, argv: ['--quiet', '--only', 'g/a.mjs'], generateurs, verificateurs: [] }), 0)
    const local = chargerPreuve(cible).generateurs['g/a.mjs']
    assert.ok(local.mesure.fichiers.includes('data/a-local.txt'))
    assert.ok(!chargerPreuve(racine).generateurs['g/a.mjs'].mesure.fichiers.includes('data/a-local.txt'))
    const vu = copierDocsFrais({ principal: racine, cible, ...opts })
    assert.equal(vu.ok, true, vu.raison)
    assert.equal(vu.copies, 1)
    assert.deepEqual(vu.scriptsARegenerer, [])
    assert.equal(readFileSync(path.join(cible, doc('a')), 'utf8'), 'source locale')
    assert.equal(readFileSync(path.join(cible, doc('b')), 'utf8'), 'b')
    assert.deepEqual(chargerPreuve(cible).generateurs['g/a.mjs'], local)
    assert.equal(preuveValide(cible, opts).ok, true)
  } finally { rmSync(racine, { recursive: true, force: true }) }
})

test('têtes distinctes et cache partiel : copie les docs frais et conserve le code certifié localement', () => {
  const b = banc()
  try {
    engagerLaCible(b, 'data/hors-entrees.txt', 'hors mesure')
    for (const nom of ['a', 'b']) poser(b.cible, doc(nom), readFileSync(path.join(b.racine, doc(nom))))
    poser(b.cible, SOURCES_LUES, JSON.stringify(b.mesure))
    certifier(b.cible, b.mesure)
    const local = chargerPreuve(b.cible).generateurs['g/code.mjs']
    const cache = chargerPreuve(b.racine)
    delete cache.generateurs['g/a.mjs']
    delete cache.generateurs['g/code.mjs']
    poser(b.racine, CACHE_FRAICHEUR, JSON.stringify(cache))
    rmSync(path.join(b.cible, doc('a')))
    rmSync(path.join(b.cible, doc('b')))
    const vu = copier(b)
    assert.equal(vu.ok, true, vu.raison)
    assert.equal(vu.copies, 1)
    assert.equal(readFileSync(path.join(b.cible, doc('b')), 'utf8'), '# B\n')
    assert.deepEqual(vu.scriptsARegenerer, ['g/a.mjs'])
    assert.equal(preuveValide(b.cible, { ...options, selection: [options.generateurs[0]] }).ok, false)
    assert.deepEqual(chargerPreuve(b.cible).generateurs['g/code.mjs'], local)
  } finally { b.jeter() }
})

test('code cible altéré : producteur et consommateur dans fermeture canonique', () => {
  const b = banc()
  try {
    b.mesure['g/a.mjs'].fichiers.push(code)
    poser(b.racine, SOURCES_LUES, JSON.stringify(b.mesure))
    certifier(b.racine, b.mesure)
    poser(b.cible, code, 'altéré')
    const vu = copier(b)
    assert.equal(vu.ok, true, vu.raison)
    assert.ok(vu.scriptsARegenerer.includes('g/code.mjs'))
    assert.ok(vu.scriptsARegenerer.includes('g/a.mjs'))
    assert.ok(!vu.scriptsARegenerer.includes('g/b.mjs'))
  } finally { b.jeter() }
})

test('source modifiée pendant génération : certificat refusé', () => {
  const b = banc()
  try {
    const preparation = preparerPreuves(b.racine, options)
    const g = options.generateurs[0]
    const avant = avantGenerateur(b.racine, g, options, preparation)
    poser(b.racine, 'data/a/source.txt', 'course')
    assert.equal(certifierGenerateur(b.racine, g, b.mesure[g.script], options, avant).ok, false)
  } finally { b.jeter() }
})

test('politique modifiée pendant génération : certificat refusé', () => {
  const b = banc()
  try {
    const preparation = preparerPreuves(b.racine, options)
    const g = options.generateurs[0]
    const avant = avantGenerateur(b.racine, g, options, preparation)
    poser(b.racine, '.gitignore', readFileSync(path.join(b.racine, '.gitignore'), 'utf8') + '*.cache\n')
    const vu = certifierGenerateur(b.racine, g, b.mesure[g.script], options, avant)
    assert.equal(vu.ok, false)
    assert.match(vu.raison, /modifié pendant génération/)
  } finally { b.jeter() }
})
