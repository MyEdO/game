// Les deux jeux de racines de `fichiersCitants.mjs` (node --test, `npm run test:raw`), jugés sur les
// DÉFAUTS de leurs lecteurs : un arbre de fixture où le code, l'hôte, l'outillage, la documentation, les consignes des agents et la
// configuration du lint citent un livre et le dossier de fiches d'un
// projet (`projets/<projet>/dossiers/`) un autre. L'arbre est un dépôt git : ses ignorés ne citent pas. Les racines se lisent au chargement des scanners, chargés DANS l'arbre.
// Les scanners CITANTS (`check-code-refs`, `citation-graphy-guard`, `rawRefIntegrity`) voient les trois ;
// `reconcile` et `build-implemente` ne voient que le code, celui du commun et celui des projets (#2290, #4936).
// Les réfs sont CONSTRUITES (`ref`) : une réf littérale ici serait lue comme une citation vivante.
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { gitDe } from '../../test/gitDeBanc.mjs'
import { livreDuSigle } from '../_lib.mjs'
import { lecteurDuDisque } from '../../source/lieux.mjs'

const CODE = 'EDOC'
const DOSSIER = 'EDO'
const CH = '97'
const ref = (abbr, l) => [abbr, CH, `l.${l}`].join(' ')
const folio = (abbr) => [abbr, CH, 'p.3'].join(' ')
const citant = (abbr) => `// voir ${ref(abbr, 2)}\n// voir ${ref(abbr, 9)}\n// voir ${folio(abbr)}\n`
const FICHIER_CODE = 'src/a.ts'
const FICHIER_PROJET = 'projets/p/a.ts'
const FICHIER_DOSSIER = `projets/p/dossiers/${DOSSIER}/${CH}.json`
const FICHIER_HOTE = 'hotes/h/a.ts'
const FICHIER_OUTIL = 'scripts/a.mjs'
/** Un fichier de fixture sous `docs/` : chemin CONSTRUIT, qu'un vérificateur de liens de doc lirait sinon comme un lien mort. */
const sousDocs = (...segments) => ['docs', ...segments].join('/')
/** Les autres citants (#4397) : un script Python de l'outillage, un doc, les consignes des agents, la configuration du lint. */
const AUTRES_CITANTS = ['scripts/a.py', sousDocs('a.md'), '.claude/a.md', '.agents/a.md', 'oxlint.config.mjs']
/** Archives datées ou figées, bancs de l'outillage et ignorés de git (un doc généré et un cache réécrit en fond, sous
 *  les motifs de `GITIGNORE`) : leur réf est une donnée datée, de banc ou copiée de sa source, hors des citants (#4397). */
const HORS_CITANTS = [
  'scripts/migrations/a.mjs', 'scripts/ops/sondes/a.mjs', 'scripts/test/a.mjs', 'scripts/x/a.test.mjs', 'scripts/x/fixtures/a.json',
  sousDocs('plans', 'a.md'), sousDocs('superpowers', 'a.md'), sousDocs('retours', 'a.md'), '.claude/soldes/a.md', sousDocs('primitives.md'), sousDocs('.cache', 'a.json'),
]
const GITIGNORE = `${sousDocs('.cache')}/\n/${sousDocs('primitives.md')}\n`

const depart = process.cwd()
let racine, lecteur
let scanDeadCodeRefs, scanEmptyLineCodeRefs, scanTout, scanBlindRefs, indexCode, rendreImplementation, RAPPORT_IMPLEMENTATION, validerDette, registresDeFiches, computeReconciliation
before(async () => {
  racine = mkdtempSync(join(tmpdir(), 'citants-'))
  for (const abbr of [CODE, DOSSIER]) {
    const dir = join(racine, livreDuSigle(abbr).dir)
    mkdirSync(dir, { recursive: true })
    writeFileSync(join(dir, `${CH} - Fixture.md`), 'Quuxa bravissimo\n\nDelta foxtrots\n')
  }
  lecteur = lecteurDuDisque(racine)
  for (const [rel, abbr] of [[FICHIER_CODE, CODE], [FICHIER_PROJET, CODE], [FICHIER_DOSSIER, DOSSIER], [FICHIER_HOTE, CODE], [FICHIER_OUTIL, CODE], ...[...AUTRES_CITANTS, ...HORS_CITANTS].map((f) => [f, CODE])]) {
    mkdirSync(join(racine, rel, '..'), { recursive: true })
    writeFileSync(join(racine, rel), citant(abbr))
  }
  mkdirSync(join(racine, 'docs/raw'), { recursive: true })
  writeFileSync(join(racine, 'raw.manifest.json'), '[]')
  writeFileSync(join(racine, '.gitignore'), GITIGNORE)
  gitDe(racine)('init', '-q')
  process.chdir(racine)
  ;({ scanDeadCodeRefs, scanEmptyLineCodeRefs } = await import('../check-code-refs.mjs'))
  ;({ scanTout } = await import('../citation-graphy-guard.mjs'))
  ;({ scanBlindRefs } = await import('../../guards/lib/rawRefIntegrity.mjs'))
  ;({ indexCode, rendre: rendreImplementation, RAPPORT: RAPPORT_IMPLEMENTATION, validerDette, registresDeFiches } = await import('../build-implemente.mjs'))
  ;({ computeReconciliation } = await import('../reconcile.mjs'))
})
after(() => {
  process.chdir(depart)
  rmSync(racine, { recursive: true, force: true })
})

const fichiers = (sites) => [...new Set(sites.map((s) => s.fichier))].sort()

test('CITANTS : bornes, ligne vide, ligne aveugle et graphie lisent le code, celui des projets compris, l’hôte, l’outillage, les docs, les consignes et le lint hors archives, bancs et ignorés de git, ET les dossiers', () => {
  const attendu = [FICHIER_DOSSIER, FICHIER_CODE, FICHIER_PROJET, FICHIER_HOTE, FICHIER_OUTIL, ...AUTRES_CITANTS].sort()
  const horsBornes = scanDeadCodeRefs(undefined, lecteur).map(({ fichier, kind }) => [fichier, kind]).sort()
  assert.deepEqual(horsBornes, attendu.map((file) => [file, 'out-of-bounds']), 'check-code-refs (bornes)')
  assert.deepEqual(fichiers(scanEmptyLineCodeRefs(undefined, lecteur)), attendu, 'check-code-refs (ligne vide)')
  assert.deepEqual(fichiers(scanBlindRefs(undefined, lecteur)), attendu, 'rawRefIntegrity')
  assert.deepEqual(fichiers(scanTout(undefined, undefined, undefined, lecteur).folioSrc), attendu, 'citation-graphy-guard')
})

test('CODE : le champ `Implémente` lit le code du commun et des projets, et ignore les dossiers (build-implemente)', () => {
  assert.deepEqual([...new Set(indexCode(undefined, null, lecteur).impl.map((r) => r.file))].sort(), [FICHIER_PROJET, FICHIER_CODE].sort())
})

test("CODE : la réconciliation à l'Atlas ignore les dossiers (reconcile)", () => {
  const fiches = []
  const rapportImplementation = rendreImplementation({
    fiches, index: indexCode(undefined, null, lecteur), closure: new Set(), dette: validerDette([], registresDeFiches(fiches)),
  }).get(RAPPORT_IMPLEMENTATION)
  const { codeBooks } = computeReconciliation({ manifestPath: 'raw.manifest.json', lecteur, catalogues: () => new Map(), rapportImplementation })
  assert.deepEqual([...codeBooks], [CODE], 'reconcile')
})
