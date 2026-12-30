// Contrat de la MESURE DES SOURCES (#1679 L1b) : ce qu'un générateur lit se MESURE, et part dans le
// dérivé local `docs/.sources-lues.json` (#2203).
//   node --test scripts/docs/lib/enregistreur-lectures.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { installer } from './enregistreur-lectures.mjs'
import { listerDossier, listerEntrees } from '../../guards/lib/lister.mjs'
import { instanceDeDepot } from '../../guards/lib/depotGabarit.mjs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { ecrireSourcesLues, existeFichier, fusionnerLectures, serialiserSourcesLues } from './ecriture-derives.mjs'
import { ignoresGit } from './perimetre-mesure.mjs'
import { refusSourcesInsuffisantes, SOURCES_LUES } from '../build-all.mjs'
import { lancerGit, resultatDeGit } from '../../test/gitDeBanc.mjs'
import fs from 'node:fs'
import childProcess, { spawnSync } from 'node:child_process'
import { depotDe, relireRequeteMesuree } from '../../guards/lib/gitPorte.mjs'
import { syncBuiltinESMExports } from 'node:module'
import { servirPipe } from '../../test/pipeNomme.mjs'

for (const fin of ['naturelle', 'exit0', 'exit7']) test(`collecte JSON principal : ${fin}, flux et statut conservés`, () => {
  const racine = mkdtempSync(path.join(tmpdir(), 'collecte-json-'))
  const sortie = path.join(racine, 'lecture')
  const fixture = path.join(racine, 'generateur.mjs')
  const ignores = path.join(racine, 'ignores.json')
  writeFileSync(ignores, '[]')
  try {
    for (const invalide of [false, true]) {
      writeFileSync(fixture, `import fs from 'node:fs'; if (${invalide}) fs.mkdirSync(${JSON.stringify(sortie)} + '.' + process.pid + '.json'); console.log('stdout préservé'); console.error('stderr préservé'); ${fin === 'exit0' ? 'process.exit(0)' : fin === 'exit7' ? 'process.exit(7)' : ''}`)
      const vu = spawnSync(process.execPath, ['--import', pathToFileURL(path.join(ICI, 'enregistreur-lectures.mjs')).href, fixture], {
        cwd: racine, encoding: 'utf8', timeout: 15_000,
        env: { ...process.env, NODE_OPTIONS: '', WFRP_LECTURES_RACINE: racine, WFRP_LECTURES_SORTIE: sortie, WFRP_LECTURES_IGNORES: ignores },
      })
      assert.equal(vu.status, fin === 'exit7' ? 7 : invalide ? 1 : 0, vu.stderr)
      assert.match(vu.stdout, /stdout préservé/)
      assert.match(vu.stderr, /stderr préservé/)
      const principal = `${sortie}.${vu.pid}.json`
      assert.equal(statSync(principal).isDirectory(), invalide)
      assert.ok(fs.existsSync(`${sortie}.${vu.pid}.hooks.jsonl`))
      if (invalide) { assert.ok(vu.stderr.includes(principal), vu.stderr); assert.match(vu.stderr, /EISDIR|EPERM|EACCES/) }
    }
  } finally { rmSync(racine, { recursive: true, force: true }) }
})

test('#5436 programme TypeScript natif : la mesure porte ses modules et sa configuration, hors le module posé en recouvrement', () => {
  const racine = mkdtempSync(path.join(tmpdir(), 'collecte-native-'))
  const sortie = path.join(racine, 'lecture')
  const fixture = path.join(racine, 'generateur.mjs')
  const ignores = path.join(racine, 'ignores.json')
  writeFileSync(ignores, '[]')
  writeFileSync(path.join(racine, 'tsconfig.json'), '{ "compilerOptions": { "strict": true, "types": [], "module": "esnext", "moduleResolution": "bundler" } }')
  writeFileSync(path.join(racine, 'forme.ts'), 'export interface Forme { cote: number }')
  writeFileSync(path.join(racine, 'etat.ts'), "import type { Forme } from './forme'; export interface Etat { forme: Forme }")
  writeFileSync(fixture, `import { repoProgram } from ${JSON.stringify(new URL('../../guards/lib/tsProgram.mjs', import.meta.url).href)}
    const session = repoProgram(${JSON.stringify(racine)}, (_, cle) => [cle + '/etat.ts', cle + '/pose.ts'], { 'pose.ts': 'export const pose = 1' }); session.dispose()`)
  try {
    const vu = spawnSync(process.execPath, ['--import', pathToFileURL(path.join(ICI, 'enregistreur-lectures.mjs')).href, fixture], {
      cwd: racine, encoding: 'utf8', timeout: 60_000,
      env: { ...process.env, NODE_OPTIONS: '', WFRP_LECTURES_RACINE: racine, WFRP_LECTURES_SORTIE: sortie, WFRP_LECTURES_IGNORES: ignores },
    })
    assert.equal(vu.status, 0, vu.stderr)
    const { fichiers } = JSON.parse(readFileSync(`${sortie}.${vu.pid}.json`, 'utf8'))
    assert.deepEqual(fichiers.filter((f) => /\.ts$|tsconfig/.test(f)).sort(), ['etat.ts', 'forme.ts', 'tsconfig.json'])
  } finally { rmSync(racine, { recursive: true, force: true }) }
})

test('collecte hooks : append impossible après préparation rejette import et préserve JSON principal', () => {
  const racine = mkdtempSync(path.join(tmpdir(), 'collecte-hooks-'))
  const sortie = path.join(racine, 'lecture')
  const fixture = path.join(racine, 'generateur.mjs')
  const ignores = path.join(racine, 'ignores.json')
  writeFileSync(ignores, '[]')
  writeFileSync(path.join(racine, 'neuf.mjs'), 'export const neuf = 1')
  try {
    for (const invalide of [false, true]) {
      writeFileSync(fixture, `import fs from 'node:fs'; const hooks = ${JSON.stringify(sortie)} + '.' + process.pid + '.hooks.jsonl'; if (${invalide}) { fs.rmSync(hooks, { force: true }); fs.mkdirSync(hooks); } console.log('préparation terminée'); await import('./neuf.mjs'); console.log('import terminé');`)
      const vu = spawnSync(process.execPath, ['--import', pathToFileURL(path.join(ICI, 'enregistreur-lectures.mjs')).href, fixture], {
        cwd: racine, encoding: 'utf8', timeout: 15_000,
        env: { ...process.env, NODE_OPTIONS: '', WFRP_LECTURES_RACINE: racine, WFRP_LECTURES_SORTIE: sortie, WFRP_LECTURES_IGNORES: ignores },
      })
      assert.equal(vu.status, invalide ? 1 : 0, vu.stderr)
      assert.match(vu.stdout, /préparation terminée/)
      assert.ok(fs.existsSync(`${sortie}.${vu.pid}.json`))
      if (invalide) {
        assert.ok(vu.stderr.includes(`${sortie}.${vu.pid}.hooks.jsonl`), vu.stderr)
        assert.match(vu.stderr, /EISDIR|EPERM|EACCES/)
        assert.doesNotMatch(vu.stdout, /import terminé/)
      } else assert.match(vu.stdout, /import terminé/)
    }
  } finally { rmSync(racine, { recursive: true, force: true }) }
})

test('collecte hooks : le lstat illisible d’une cible est nommé dans la mesure et le chargement continue', () => {
  const racine = realpathSync(mkdtempSync(path.join(tmpdir(), 'collecte-hooks-lstat-')))
  const sortie = path.join(racine, 'lecture')
  const cible = path.join(racine, 'propre.mjs')
  const source = path.join(racine, 'source.mjs')
  const hooks = new URL('./enregistreur-hooks.mjs', import.meta.url).href
  try {
    for (const chemin of [source, cible]) writeFileSync(chemin, 'export const valeur = 1')
    for (const refuse of [false, true]) {
      const pilote = `
        import fs from 'node:fs'
        const lstat = fs.lstatSync
        fs.lstatSync = function (chemin, ...args) {
          if (${refuse} && chemin === ${JSON.stringify(cible)}) {
            throw Object.assign(new Error('EACCES témoin : lstat interdit'), { code: 'EACCES' })
          }
          return lstat.call(this, chemin, ...args)
        }
        const { initialize, load } = await import(${JSON.stringify(hooks)})
        initialize(${JSON.stringify({ racine, sortie, ignores: [], cibles: ['propre.mjs'] })})
        for (const url of ${JSON.stringify([source, cible].map((fichier) => pathToFileURL(fichier).href))}) {
          console.log(await load(url, {}, () => url))
        }
      `
      const vu = spawnSync(process.execPath, ['--input-type=module', '--eval', pilote], {
        cwd: racine, env: { ...process.env, NODE_OPTIONS: '' }, encoding: 'utf8', timeout: 15_000,
      })
      assert.equal(vu.status, 0, vu.stderr)
      assert.ok(vu.stdout.includes(pathToFileURL(source).href))
      assert.ok(vu.stdout.includes(pathToFileURL(cible).href))
      const mesure = fusionnerLectures(racine)
      assert.deepEqual(mesure.fichiers, ['source.mjs'])
      assert.deepEqual(mesure.incomplet, refuse
        ? [`mesure du chemin ${pathToFileURL(cible).href} dans le crochet : EACCES témoin : lstat interdit`]
        : [])
    }
  } finally { rmSync(racine, { recursive: true, force: true }) }
})

// #2586
test('collecte hooks : observer de mesure impossible rejette import', () => {
  const racine = mkdtempSync(path.join(tmpdir(), 'collecte-mesures-'))
  const sortie = path.join(racine, 'lecture')
  const fixture = path.join(racine, 'generateur.mjs')
  const ignores = path.join(racine, 'ignores.json')
  writeFileSync(ignores, '[]')
  writeFileSync(path.join(racine, 'donnee.txt'), 'lue dans le thread des hooks')
  writeFileSync(path.join(racine, 'neuf.mjs'), 'export const neuf = 1')
  writeFileSync(path.join(racine, 'crochet.mjs'), `import fs from 'node:fs'; export async function load(url, contexte, suivant) { if (url.endsWith('/neuf.mjs')) fs.readFileSync(${JSON.stringify(path.join(racine, 'donnee.txt'))}); return suivant(url, contexte) }`)
  try {
    for (const invalide of [false, true]) {
      writeFileSync(fixture, `import fs from 'node:fs'; import { register } from 'node:module'; const mesures = ${JSON.stringify(sortie)} + '.' + process.pid + '.hooks-mesures.jsonl'; if (${invalide}) { fs.rmSync(mesures, { force: true }); fs.mkdirSync(mesures); } register('./crochet.mjs', import.meta.url); await import('./neuf.mjs'); console.log('import terminé');`)
      const vu = spawnSync(process.execPath, ['--import', pathToFileURL(path.join(ICI, 'enregistreur-lectures.mjs')).href, fixture], {
        cwd: racine, encoding: 'utf8', timeout: 15_000,
        env: { ...process.env, NODE_OPTIONS: '', WFRP_LECTURES_RACINE: racine, WFRP_LECTURES_SORTIE: sortie, WFRP_LECTURES_IGNORES: ignores },
      })
      const mesures = `${sortie}.${vu.pid}.hooks-mesures.jsonl`
      if (invalide) {
        assert.notEqual(vu.status, 0, vu.stderr)
        assert.ok(vu.stderr.includes(mesures), vu.stderr)
        assert.doesNotMatch(vu.stdout, /import terminé/)
      } else {
        assert.equal(vu.status, 0, vu.stderr)
        assert.match(vu.stdout, /import terminé/)
        assert.match(readFileSync(mesures, 'utf8'), /donnee\.txt/)
      }
    }
  } finally { rmSync(racine, { recursive: true, force: true }) }
})

test('admission collecteur : glob ignoré propre et autre, FILE DIR LINK', () => {
  const racine = mkdtempSync(path.join(tmpdir(), 'admission-collecteur-'))
  mkdirSync(path.join(racine, 'data'))
  for (const producteur of ['own', 'other']) {
    writeFileSync(path.join(racine, `data/${producteur}-file.generated.ts`), producteur)
    mkdirSync(path.join(racine, `data/${producteur}-dir.generated.ts`))
    fs.symlinkSync(path.join(racine, 'data'), path.join(racine, `data/${producteur}-link.generated.ts`), process.platform === 'win32' ? 'junction' : 'dir')
  }
  const c = installer({ racine, ignores: new Set(['own', 'other'].flatMap(p => ['file', 'dir', 'link'].map(n => `data/${p}-${n}.generated.ts`))), motifsPropres: ['data/own-*.generated.ts'], motifsDeclares: ['data/*.generated.ts'] })
  try {
    listerDossier(path.join(racine, 'data'))
    statSync(path.join(racine, 'data/own-dir.generated.ts'))
    readFileSync(path.join(racine, 'data/other-file.generated.ts'))
    const vu = c.rendu()
    assert.deepEqual(vu.dossiers.data.entrees.map(e => [e.nom, e.nature]), [
      ['other-dir.generated.ts', 'directory'], ['other-file.generated.ts', 'file'], ['other-link.generated.ts', 'link'], ['own-dir.generated.ts', 'directory'], ['own-link.generated.ts', 'link'],
    ])
    assert.ok(vu.sondes.some(q => q.chemin === 'data/own-dir.generated.ts' && q.nature === 'directory'))
    assert.ok(vu.fichiers.includes('data/other-file.generated.ts'))
  } finally { c.restaurer(); rmSync(racine, { recursive: true, force: true }) }
})

const ICI = path.dirname(fileURLToPath(import.meta.url))

const RACINE = path.resolve(ICI, '..', '..', '..')

test('mesure 2456 : un module applicatif préchauffé reste source de son consommateur', () => {
  const dossier = mkdtempSync(path.join(tmpdir(), 'prechauffage-'))
  const source = pathToFileURL(path.join(RACINE, 'src/lib/coupeAuMot.mjs')).href
  const fixture = path.join(dossier, 'generateur.mjs')
  const ignores = path.join(dossier, 'ignores.json')
  writeFileSync(ignores, JSON.stringify(['node_modules', '.git']))
  writeFileSync(fixture, `import { coupeAuMot } from ${JSON.stringify(source)}; console.log(coupeAuMot('un deux trois', 8));\n`)
  try {
    const vu = spawnSync(process.execPath, ['--import', pathToFileURL(path.join(ICI, 'enregistreur-lectures.mjs')).href, fixture], {
      cwd: RACINE, encoding: 'utf8', timeout: 15_000,
      env: { ...process.env, NODE_OPTIONS: '', WFRP_LECTURES_RACINE: RACINE, WFRP_LECTURES_SORTIE: path.join(dossier, 'lecture'), WFRP_LECTURES_IGNORES: ignores, WFRP_LECTURES_CIBLE: '', WFRP_LECTURES_CIBLES_DERIVEES: '' },
    })
    assert.equal(vu.status, 0, vu.stderr)
    assert.equal(vu.stdout.trim(), 'un deux…')
    const lues = fusionnerLectures(dossier)
    assert.ok(lues.fichiers.includes('src/lib/coupeAuMot.mjs'), `module consommé absent des sources : ${JSON.stringify(lues.fichiers)}`)
    assert.ok(!lues.fichiers.includes('scripts/guards/lib/gitPorte.mjs'), 'une dépendance du préchargeur non importée par le générateur ne devient pas sa source')
  } finally { rmSync(dossier, { recursive: true, force: true }) }
})

test('mesure 2456 : sondes absentes, natures et restauration des fonctions', async () => {
  const racine = mkdtempSync(path.join(tmpdir(), 'sondes-'))
  writeFileSync(path.join(racine, 'f.md'), 'x')
  const avant = [fs.existsSync, fs.statSync, fs.promises.stat, childProcess.execFileSync, childProcess.spawnSync]
  const c = installer({ racine, ignores: new Set() })
  try {
    assert.equal(fs.existsSync(path.join(racine, 'absent.md')), false)
    assert.throws(() => fs.statSync(path.join(racine, 'absent.md')), { code: 'ENOENT' })
    fs.statSync(path.join(racine, 'f.md'))
    await fs.promises.stat(path.join(racine, 'f.md'))
    const s = c.rendu().sondes
    assert.ok(s.some((v) => v.chemin === 'absent.md' && v.type === 'exists' && !v.existe))
    assert.ok(s.some((v) => v.chemin === 'absent.md' && v.type === 'stat' && v.code === 'ENOENT'))
    assert.ok(s.some((v) => v.chemin === 'f.md' && v.nature === 'file'))
    assert.deepEqual(c.rendu().fichiers, [])
  } finally {
    c.restaurer()
    assert.deepEqual([fs.existsSync, fs.statSync, fs.promises.stat, childProcess.execFileSync, childProcess.spawnSync], avant)
    rmSync(racine, { recursive: true, force: true })
  }
})

test('mesure 2456 : Git réel, échec préservé, racines normalisées et fichier nouvellement indexé', () => {
  const { racine } = instanceDeDepot({ fichiers: { '.claude/memory/user-a.md': 'a' } })
  const c = installer({ racine, ignores: new Set() })
  try {
    lancerGit(['ls-files', '.claude/memory/user-*.md'], { cwd: racine, env: process.env })
    resultatDeGit(['log', '--diff-filter=A', '--format=%as', '-1', '--', '.claude/memory/user-a.md'], { cwd: racine, env: process.env })
    lancerGit(['rev-parse', '--show-toplevel'], { cwd: racine, env: process.env })
    assert.throws(() => lancerGit(['rev-parse', '--verify', 'inexistante'], { cwd: racine, env: process.env }), (e) => e.status === 128)
  } finally { c.restaurer() }
  try {
    const mesure = c.rendu()
    assert.deepEqual(mesure.incomplet, [])
    assert.equal(mesure.git.length, 4)
    assert.ok(mesure.git.some((q) => q.stdout.trim() === '<RACINE>'))
    for (const q of mesure.git) assert.deepEqual(relireRequeteMesuree(depotDe(racine), q), q)
    const fichiers = mesure.git.find((q) => q.args[0] === 'ls-files')
    writeFileSync(path.join(racine, '.claude/memory/user-neuf.md'), 'neuf')
    lancerGit(['add', '.claude/memory/user-neuf.md'], { cwd: racine })
    assert.notDeepEqual(relireRequeteMesuree(depotDe(racine), fichiers), fichiers)
  } finally { rmSync(racine, { recursive: true, force: true }) }
})

test('mesure 2456 : les requêtes non rejouables rendent la mesure incomplète', () => {
  const { racine } = instanceDeDepot({ fichiers: { 'a.md': 'a' } })
  const c = installer({ racine, ignores: new Set() })
  try {
    resultatDeGit(['status', '--short'], { cwd: racine, env: process.env })
    assert.match(c.rendu().incomplet.join('\n'), /commande status/)
    assert.deepEqual(c.rendu().git, [])
  } finally { c.restaurer(); rmSync(racine, { recursive: true, force: true }) }
})

test('mesure 2456 : fusion et sérialisation conservent sondes, Git et refus', () => {
  const dossier = mkdtempSync(path.join(tmpdir(), 'fusion-mesuree-'))
  const q = { args: ['ls-files'], cwd: '', status: 0, stdout: 'a.md\n', stderr: '' }
  const s = { chemin: 'absent', type: 'exists', existe: false, nature: null }
  try {
    const photographie = { nature: 'directory', entrees: [{ nom: 'a.md', nature: 'file' }] }
    writeFileSync(path.join(dossier, 'a.1.json'), JSON.stringify({ git: [q], sondes: [s], incomplet: ['refus'], dossiers: { gen: photographie } }))
    writeFileSync(path.join(dossier, 'a.1.hooks-mesures.jsonl'), `${JSON.stringify({ git: [q] })}\n${JSON.stringify({ sondes: [s] })}\n`)
    const lues = fusionnerLectures(dossier)
    assert.deepEqual(lues.git, [q]); assert.deepEqual(lues.sondes, [s]); assert.deepEqual(lues.incomplet, ['refus'])
    assert.deepEqual(lues.dossiers.get('gen'), photographie)
    const entree = { cibles: [], fichiers: [], dossiers: [], git: lues.git, sondes: lues.sondes, incomplet: lues.incomplet }
    assert.deepEqual(JSON.parse(serialiserSourcesLues({ g: entree })).g, entree)
  } finally { rmSync(dossier, { recursive: true, force: true }) }
})

test('mesure 2456 : un dérivé ignoré lu est source, les cibles propres et caches ne le sont pas', () => {
  const racine = mkdtempSync(path.join(tmpdir(), 'derivees-lues-'))
  mkdirSync(path.join(racine, 'gen'))
  mkdirSync(path.join(racine, 'node_modules'))
  for (const p of ['gen/autre.ts', 'gen/propre.ts', 'gen/nonlu.ts', 'node_modules/cache.ts']) writeFileSync(path.join(racine, p), 'x')
  const c = installer({ racine, ignores: new Set(['gen', 'node_modules']), cibles: ['gen/propre.ts'], ciblesDerivees: ['gen/autre.ts', 'gen/propre.ts', 'gen/nonlu.ts'] })
  try {
    fs.readFileSync(path.join(racine, 'gen/autre.ts'))
    fs.readFileSync(path.join(racine, 'gen/propre.ts'))
    fs.readFileSync(path.join(racine, 'node_modules/cache.ts'))
    listerDossier(path.join(racine, 'gen'))
    assert.deepEqual(c.rendu().fichiers, ['gen/autre.ts'])
    assert.deepEqual(c.rendu().dossiers.gen, { nature: 'directory', entrees: [{ nom: 'autre.ts', nature: 'file' }, { nom: 'nonlu.ts', nature: 'file' }] })
  } finally { c.restaurer(); rmSync(racine, { recursive: true, force: true }) }
})

test('collecteur froid : glob futur propre absent puis créé, sondes exclues et dossier propre conservé', () => {
  const racine = mkdtempSync(path.join(tmpdir(), 'collecteur-froid-'))
  mkdirSync(path.join(racine, 'data'))
  mkdirSync(path.join(racine, 'data/dossier.generated.ts'))
  writeFileSync(path.join(racine, 'data/source.txt'), 'source')
  const c = installer({ racine, ignores: new Set(), motifsPropres: ['data/*.generated.ts'] })
  try {
    fs.existsSync(path.join(racine, 'data/froid.generated.ts'))
    assert.throws(() => fs.statSync(path.join(racine, 'data/froid.generated.ts')), { code: 'ENOENT' })
    const avant = listerEntrees(path.join(racine, 'data'))
    fs.writeFileSync(path.join(racine, 'data/froid.generated.ts'), 'produit')
    fs.readFileSync(path.join(racine, 'data/froid.generated.ts'))
    fs.statSync(path.join(racine, 'data/dossier.generated.ts'))
    assert.deepEqual(c.rendu().fichiers, [])
    assert.deepEqual(c.rendu().sondes.map(q => q.chemin), ['data/dossier.generated.ts'])
    assert.deepEqual(c.rendu().dossiers.data, avant)
    assert.equal(avant.entrees.some(e => e.nom === 'froid.generated.ts'), false)
  } finally { c.restaurer(); rmSync(racine, { recursive: true, force: true }) }
})

test('un set vide ou minuscule ARRÊTE la génération, en nommant le générateur', () => {
  assert.match(refusSourcesInsuffisantes('scripts/docs/build-x.mjs', 0), /build-x\.mjs.*0 source\(s\).*AVEUGLE/)
  assert.match(refusSourcesInsuffisantes('scripts/docs/build-x.mjs', 1), /1 source\(s\)/)
  assert.equal(refusSourcesInsuffisantes('scripts/docs/build-x.mjs', 2), null)
  // Le refus dit AUSSI ce qui est sorti de la mesure : 0 source mesurée et 7 chemins écartés n'est pas
  // le même défaut que 0 source mesurée tout court.
  assert.match(refusSourcesInsuffisantes('scripts/docs/build-x.mjs', 0, 7), /7 chemin\(s\) lu\(s\) hors racine/)
})

test('docs/.sources-lues.json est DÉTERMINISTE : l\'ordre de mesure ne le change pas', () => {
  const entree = (n) => ({ cibles: [`docs/${n}.md`], fichiers: [`src/b/${n}.ts`, `src/a/${n}.ts`], dossiers: ['src/b', 'src/a'] })
  const direct = serialiserSourcesLues({ 'scripts/a.mjs': entree('a'), 'scripts/b.mjs': entree('b') })
  const inverse = serialiserSourcesLues({ 'scripts/b.mjs': entree('b'), 'scripts/a.mjs': entree('a') })
  assert.equal(direct, inverse)
  assert.match(direct, /"src\/a\/a\.ts",\n {6}"src\/b\/a\.ts"/)
})

test('`ecrireSourcesLues` écrit le rendu, et n’écrit RIEN à rendu identique (la mtime ne bouge pas)', () => {
  const racine = mkdtempSync(path.join(tmpdir(), 'ecriture-'))
  try {
    const doc = path.join(racine, SOURCES_LUES)
    ecrireSourcesLues(racine, '# corps\n')
    assert.equal(readFileSync(doc, 'utf8'), '# corps\n')
    const avant = statSync(doc).mtimeMs
    ecrireSourcesLues(racine, '# corps\n')
    assert.equal(statSync(doc).mtimeMs, avant, 'le fichier a été réécrit à contenu identique')
    ecrireSourcesLues(racine, '# corps RÉGÉNÉRÉ\n')
    assert.equal(readFileSync(doc, 'utf8'), '# corps RÉGÉNÉRÉ\n')
  } finally {
    rmSync(racine, { recursive: true, force: true })
  }
})

// #1721 : NTFS est INSENSIBLE à la casse. Une décision « sous la racine » prise sur des octets
// (`abs.startsWith(base + sep)`) sort de la mesure, sans rien dire, une lecture dont le disque ou un
// segment ne porte pas la casse de la racine.
test('casse : une lecture par un chemin à casse différente est COMPTÉE, une lecture hors racine est REJETÉE', (t) => {
  const racine = realpathSync.native(mkdtempSync(path.join(tmpdir(), 'casse-')))
  const dehors = realpathSync.native(mkdtempSync(path.join(tmpdir(), 'dehors-')))
  try {
    mkdirSync(path.join(racine, 'notes'))
    writeFileSync(path.join(racine, 'notes', 'x.md'), '# x\n')
    writeFileSync(path.join(dehors, 'y.md'), '# y\n')
    // Le MÊME fichier, désigné avec la casse changée sur le disque ET sur un segment sous la racine.
    const autreCasse = path.join(racine.replace(/^[A-Za-z]:/, (d) => d.toLowerCase()), 'NOTES', 'x.md')
    let insensible = true
    try {
      readFileSync(autreCasse)
    } catch {
      insensible = false
    }

    const collecteur = installer({ racine, ignores: new Set() })
    try {
      if (insensible) readFileSync(autreCasse)
      readFileSync(path.join(dehors, 'y.md'))
      // Le MÊME fichier hors racine, désigné par une autre casse : un seul chemin rejeté.
      if (insensible) readFileSync(path.join(dehors, 'Y.md'))
    } finally {
      collecteur.restaurer()
    }
    const rendu = collecteur.rendu()

    // Sur un système de fichiers SENSIBLE à la casse, `autreCasse` ne désigne aucun fichier : il n'y
    // a pas de lecture à mesurer, et le contrat de rejet, lui, se juge sur les deux OS.
    if (!insensible) t.diagnostic(`système de fichiers sensible à la casse : « ${autreCasse} » ne désigne aucun fichier`)
    assert.deepEqual(
      rendu.fichiers, insensible ? ['notes/x.md'] : [],
      `lecture par « ${autreCasse} » : set rendu ${JSON.stringify(rendu.fichiers)} (attendu la casse du DISQUE)`,
    )
    assert.ok(!rendu.fichiers.some((f) => f.endsWith('y.md')), 'une lecture hors racine est entrée dans le set')
    assert.equal(
      rendu.cheminsRejetes, 1,
      `chemins rejetés : ${rendu.cheminsRejetes} — attendu le seul « ${path.join(dehors, 'y.md')} », quelle que soit la casse et le nombre d'appels à « fs »`,
    )
  } finally {
    rmSync(racine, { recursive: true, force: true })
    rmSync(dehors, { recursive: true, force: true })
  }
})

// #1769
test('un dossier IGNORÉ par git, posé dans un dossier lu, ne change ni le listing ni les dossiers', () => {
  const { racine: brute } = instanceDeDepot({
    fichiers: { '.gitignore': '__pycache__/\n*.log\n', 'lib/geometrie.py': 'x = 1\n' },
  })
  const racine = realpathSync.native(brute)
  try {
    // #1769
    writeFileSync(path.join(racine, 'lib', 'suivi.log'), 'trace\n')
    lancerGit(['add', '-f', 'lib/suivi.log'], { cwd: racine })
    const cache = path.join(racine, 'lib', '__pycache__')
    const mesurerLib = () => {
      const ignores = ignoresGit(racine)
      const collecteur = installer({ racine, ignores })
      try {
        listerDossier(path.join(racine, 'lib'))
        readFileSync(path.join(racine, 'lib', 'geometrie.py'))
        readFileSync(path.join(racine, 'lib', 'suivi.log'))
        if (existeFichier(path.join(cache, 'geometrie.pyc'))) {
          listerDossier(cache)
          readFileSync(path.join(cache, 'geometrie.pyc'))
        }
      } finally {
        collecteur.restaurer()
      }
      const rendu = collecteur.rendu()
      return { rendu }
    }

    const propre = mesurerLib()
    assert.deepEqual(propre.rendu.fichiers, ['lib/geometrie.py', 'lib/suivi.log'], 'le fichier SUIVI sous motif ignoré est sorti de la mesure')
    assert.deepEqual(propre.rendu.dossiers, { lib: { nature: 'directory', entrees: [{ nom: 'geometrie.py', nature: 'file' }, { nom: 'suivi.log', nature: 'file' }] } })

    mkdirSync(cache)
    writeFileSync(path.join(cache, 'geometrie.pyc'), 'bytecode')
    const salie = mesurerLib()
    assert.deepEqual(salie.rendu.dossiers, propre.rendu.dossiers, 'le dossier ignoré est entré dans les dossiers ou le listing mesurés')
    assert.deepEqual(salie.rendu.fichiers, propre.rendu.fichiers, 'un fichier du dossier ignoré est entré dans la mesure')
  } finally {
    rmSync(racine, { recursive: true, force: true })
  }
})

test('un `installer` SANS ensemble `ignores` refuse de s\'installer, au lieu d\'écarter chaque lecture en silence', async () => {
  const fs = await import('node:fs')
  const avant = fs.default.readFileSync
  for (const ignores of [undefined, ['node_modules']]) {
    assert.throws(() => installer({ racine: RACINE, ignores }), /`ignores` \(ensemble du périmètre de mesure\) absent/)
    assert.equal(fs.default.readFileSync, avant, 'l\'enveloppe de `fs` a été posée malgré le refus')
  }
})

test('le compteur de rejets voyage avec la mesure fusionnée (un rejet muet = une absence de lecture)', () => {
  const sortie = mkdtempSync(path.join(tmpdir(), 'fusion-'))
  try {
    writeFileSync(path.join(sortie, 'l.1.json'), JSON.stringify({ fichiers: ['a.ts'], dossiers: {}, ecrits: [], cheminsRejetes: 2 }))
    writeFileSync(path.join(sortie, 'l.2.json'), JSON.stringify({ fichiers: ['b.ts'], dossiers: {}, ecrits: [], cheminsRejetes: 3 }))
    const lues = fusionnerLectures(sortie)
    // Des chemins distincts PAR PID, sommés : deux processus qui lisent le même chemin hors racine
    // comptent 2.
    assert.equal(lues.cheminsRejetes, 5)
    assert.deepEqual(lues.fichiers, ['a.ts', 'b.ts'])
  } finally {
    rmSync(sortie, { recursive: true, force: true })
  }
})

// #2603
test('canaux bouchés : lstat, access, opendir, readdir à rappel, glob (synchrone, à rappel, promesse) et lecture d’un absent (readFileSync, openSync, promises.readFile) laissent leur trace', async () => {
  const racine = mkdtempSync(path.join(tmpdir(), 'canaux-'))
  mkdirSync(path.join(racine, 'a/b'), { recursive: true })
  mkdirSync(path.join(racine, 'o'))
  mkdirSync(path.join(racine, 'r'))
  mkdirSync(path.join(racine, 'p'))
  writeFileSync(path.join(racine, 'a/b/x.md'), 'x')
  writeFileSync(path.join(racine, 'f.md'), 'x')
  const c = installer({ racine, ignores: new Set() })
  try {
    fs.lstatSync(path.join(racine, 'f.md'))
    await fs.promises.lstat(path.join(racine, 'a'))
    assert.throws(() => fs.accessSync(path.join(racine, 'absent.md')), { code: 'ENOENT' })
    // eslint-disable-next-line murs/ordre-total -- le test APPELLE chaque canal de listing pour prouver que le crochet le mesure ; aucun ordre n'est consommé
    fs.opendirSync(path.join(racine, 'o')).closeSync()
    // eslint-disable-next-line murs/ordre-total -- le test APPELLE chaque canal de listing pour prouver que le crochet le mesure ; aucun ordre n'est consommé
    await (await fs.promises.opendir(path.join(racine, 'p'))).close()
    // eslint-disable-next-line murs/ordre-total -- le test APPELLE chaque canal de listing pour prouver que le crochet le mesure ; aucun ordre n'est consommé
    await new Promise((fin, echec) => fs.readdir(path.join(racine, 'r'), (e) => (e ? echec(e) : fin())))
    // eslint-disable-next-line murs/ordre-total -- le test APPELLE chaque canal de listing pour prouver que le crochet le mesure ; aucun ordre n'est consommé
    assert.deepEqual(fs.globSync('a/**/*.md', { cwd: racine }).map((p) => p.split(path.sep).join('/')), ['a/b/x.md'])
    // eslint-disable-next-line murs/ordre-total -- le test APPELLE chaque canal de listing pour prouver que le crochet le mesure ; aucun ordre n'est consommé
    assert.deepEqual(fs.globSync('neuf/*.md', { cwd: racine }), [])
    // eslint-disable-next-line murs/ordre-total -- le test APPELLE chaque canal de listing pour prouver que le crochet le mesure ; aucun ordre n'est consommé
    assert.deepEqual(await new Promise((fin, echec) => fs.glob('rappel/*.md', { cwd: racine }, (e, r) => (e ? echec(e) : fin(r)))), [])
    // eslint-disable-next-line murs/ordre-total -- le test APPELLE chaque canal de listing pour prouver que le crochet le mesure ; aucun ordre n'est consommé
    assert.deepEqual(await Array.fromAsync(fs.promises.glob('promesse/*.md', { cwd: racine })), [])
    assert.throws(() => fs.readFileSync(path.join(racine, 'lu-absent.md')), { code: 'ENOENT' })
    assert.throws(() => fs.openSync(path.join(racine, 'ouvert-absent.md'), 'r'), { code: 'ENOENT' })
    await assert.rejects(fs.promises.readFile(path.join(racine, 'promis-absent.md')), { code: 'ENOENT' })
    const { sondes, dossiers } = c.rendu()
    assert.ok(sondes.some((s) => s.chemin === 'f.md' && s.type === 'lstat' && s.nature === 'file'))
    assert.ok(sondes.some((s) => s.chemin === 'a' && s.type === 'lstat' && s.nature === 'directory'))
    assert.ok(sondes.some((s) => s.chemin === 'absent.md' && s.type === 'access' && !s.existe))
    assert.ok(sondes.some((s) => s.chemin === 'lu-absent.md' && s.type === 'stat' && !s.existe && s.code === 'ENOENT'))
    assert.ok(sondes.some((s) => s.chemin === 'neuf' && s.type === 'exists' && !s.existe))
    for (const d of ['rappel', 'promesse']) assert.ok(sondes.some((s) => s.chemin === d && s.type === 'exists' && !s.existe), `glob ${d} non mesuré`)
    for (const f of ['ouvert-absent.md', 'promis-absent.md']) assert.ok(sondes.some((s) => s.chemin === f && s.type === 'stat' && !s.existe && s.code === 'ENOENT'), `échec ${f} non mesuré`)
    for (const d of ['o', 'p', 'r', 'a', 'a/b']) assert.ok(Object.hasOwn(dossiers, d), `listing ${d} non mesuré : ${Object.keys(dossiers)}`)
  } finally {
    c.restaurer()
    rmSync(racine, { recursive: true, force: true })
  }
})

/** Enveloppe `statSync`, `lstatSync`, `existsSync` et `realpathSync.native` AVANT `installer()` (ils deviennent
 *  son `brut`) : `vus` reçoit chaque appel dont le chemin satisfait `filtre`. */
const compterSondesBrutes = (filtre) => {
  const vus = []
  const originaux = { statSync: fs.statSync, lstatSync: fs.lstatSync, existsSync: fs.existsSync, native: fs.realpathSync.native }
  const compte = (nom, original) => function (p, ...a) { if (filtre(String(p))) vus.push(`${nom} ${p}`); return original.call(this, p, ...a) }
  Object.assign(fs, { statSync: compte('stat', originaux.statSync), lstatSync: compte('lstat', originaux.lstatSync), existsSync: compte('exists', originaux.existsSync) })
  fs.realpathSync.native = compte('realpath', originaux.native)
  syncBuiltinESMExports()
  return { vus, restaurer: () => {
    Object.assign(fs, { statSync: originaux.statSync, lstatSync: originaux.lstatSync, existsSync: originaux.existsSync })
    fs.realpathSync.native = originaux.native
    syncBuiltinESMExports()
  } }
}

// #2603
test('lecture échouée HORS racine : aucune sonde stat brute sur son chemin ; SOUS racine, la sonde stat reste', () => {
  const racine = mkdtempSync(path.join(tmpdir(), 'echec-'))
  const dehors = mkdtempSync(path.join(tmpdir(), 'echec-dehors-'))
  const absentDehors = path.join(dehors, 'absent.md')
  const absentDedans = path.join(racine, 'absent.md')
  const compteur = compterSondesBrutes((p) => p === absentDehors || p === absentDedans)
  let c
  try {
    c = installer({ racine, ignores: new Set() })
    assert.throws(() => fs.openSync(absentDehors, 'r'), { code: 'ENOENT' })
    assert.throws(() => fs.openSync(absentDedans, 'r'), { code: 'ENOENT' })
    assert.deepEqual(compteur.vus.filter((v) => v.startsWith('stat ')), [`stat ${absentDedans}`])
    assert.ok(c.rendu().sondes.some((s) => s.chemin === 'absent.md' && s.type === 'stat' && !s.existe && s.code === 'ENOENT'))
  } finally {
    c?.restaurer()
    compteur.restaurer()
    rmSync(racine, { recursive: true, force: true })
    rmSync(dehors, { recursive: true, force: true })
  }
})

// #2603
test('pipe nommé ouvert sous l’enregistreur : seule la connexion de l’appelant, aucune sonde brute, absent compris', { skip: process.platform !== 'win32' }, async (t) => {
  const { pipe, nom, connexionsHorsTemoin } = await servirPipe(t, 'wfrp-2603-enreg')
  const absent = `${pipe}-absent`
  const racine = mkdtempSync(path.join(tmpdir(), 'pipe-'))
  const compteur = compterSondesBrutes((p) => p.includes(nom))
  let c
  try {
    c = installer({ racine, ignores: new Set() })
    assert.throws(() => fs.openSync(absent, 'r+'), { code: 'ENOENT' })
    fs.closeSync(fs.openSync(pipe, 'r+'))
  } finally {
    c?.restaurer()
    compteur.restaurer()
    rmSync(racine, { recursive: true, force: true })
  }
  assert.deepEqual(compteur.vus, [])
  assert.equal(await connexionsHorsTemoin(), 1, 'la seule connexion attendue est celle de l’appelant')
})

// #2603
test('glob dont le dossier de départ est un pipe nommé : l’enregistreur n’ajoute aucune connexion à celles du glob seul', { skip: process.platform !== 'win32' }, async (t) => {
  // eslint-disable-next-line murs/ordre-total -- le test APPELLE le glob pour compter ses connexions ; aucun ordre n'est consommé
  const globSurPipe = (pipe) => fs.globSync('*', { cwd: pipe })
  const seul = await servirPipe(t, 'wfrp-2603-glob-seul')
  globSurPipe(seul.pipe)
  const attendu = await seul.connexionsHorsTemoin()
  const mesure = await servirPipe(t, 'wfrp-2603-glob-mesure')
  const racine = mkdtempSync(path.join(tmpdir(), 'glob-pipe-'))
  let c
  try {
    c = installer({ racine, ignores: new Set() })
    globSurPipe(mesure.pipe)
    assert.deepEqual(c.rendu().incomplet, [])
  } finally {
    c?.restaurer()
    rmSync(racine, { recursive: true, force: true })
  }
  assert.equal(await mesure.connexionsHorsTemoin(), attendu, 'connexions du glob sous l’enregistreur, comparées au glob seul')
})
