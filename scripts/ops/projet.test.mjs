// LE GESTE QUI CRÉE UN PROJET (#5233, `projet.mjs`) : il pose un projet jetable dans une copie de travail sous
// os.tmpdir() (la table `COUCHES` et `docs/architecture.md` copiés, `src/` et `node_modules/` liés), on y charge sa ligne
// de `COUCHES` et on y joue sa recette par Vitest, puis la copie se retire.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { stripVTControlCharacters } from 'node:util'
import { CHEMIN_DE_L_ARCHITECTURE, CHEMIN_DES_COUCHES, planDUnProjet, poserLeProjet, regleDuProjet } from './projet.mjs'

const DEPOT = fileURLToPath(new URL('../../', import.meta.url))
const NOM = 'temoin-5233'
const EPIQUE = '5580'

/** Une copie de travail jetable : les deux sources que le geste réécrit, `src/` et `node_modules/` liés. */
function copieDeTravail(t) {
  const racine = mkdtempSync(join(tmpdir(), 'projet-'))
  t.after(() => rmSync(racine, { recursive: true, force: true }))
  for (const chemin of [CHEMIN_DES_COUCHES, CHEMIN_DE_L_ARCHITECTURE]) {
    mkdirSync(dirname(join(racine, chemin)), { recursive: true })
    copyFileSync(join(DEPOT, chemin), join(racine, chemin))
  }
  for (const lien of ['src', 'node_modules']) symlinkSync(join(DEPOT, lien), join(racine, lien), 'dir')
  return racine
}

test('le geste pose un projet sans ouverture, dont la recette passe par son point d’entrée et sa sauvegarde', async (t) => {
  const racine = copieDeTravail(t)
  const ecrits = await poserLeProjet(racine, NOM, EPIQUE)
  assert.deepEqual(ecrits.sort(), [CHEMIN_DE_L_ARCHITECTURE, `projets/${NOM}/partie.ts`, `projets/${NOM}/suites/recette.test.ts`, `.claude/rules/${NOM}.md`, CHEMIN_DES_COUCHES].sort())
  assert.equal(readFileSync(join(racine, `.claude/rules/${NOM}.md`), 'utf8'), regleDuProjet(NOM, EPIQUE))
  assert.match(regleDuProjet(NOM, EPIQUE), new RegExp(`^---\npaths:\n  - "projets/${NOM}/\\*\\*"\n---\n[\\s\\S]*\\.claude/rules/projets\\.md[\\s\\S]*Épique #${EPIQUE} \\(label \`projet:${NOM}\`\\)`))

  const { COUCHES, estLigneDeProjet, ligneDeProjet } = await import(`${pathToFileURL(join(racine, CHEMIN_DES_COUCHES)).href}?pose`)
  assert.ok(estLigneDeProjet(COUCHES[NOM]))
  assert.deepEqual(COUCHES[NOM], ligneDeProjet(`projets/${NOM}`))
  assert.deepEqual(Object.keys(COUCHES[NOM].ouvertures), [])
  assert.match(readFileSync(join(racine, CHEMIN_DE_L_ARCHITECTURE), 'utf8'), new RegExp(`^\\| \`${NOM}\` \\(\`projets/${NOM}/\`\\) \\| projet : ${NOM} \\|`, 'm'))
  await assert.rejects(poserLeProjet(racine, NOM, EPIQUE), /existe déjà/)
  const regleSeule = 'temoin-regle'
  mkdirSync(join(racine, '.claude/rules'), { recursive: true })
  writeFileSync(join(racine, `.claude/rules/${regleSeule}.md`), '')
  await assert.rejects(poserLeProjet(racine, regleSeule, EPIQUE), /\.claude\/rules\/temoin-regle\.md existe déjà/)

  writeFileSync(join(racine, 'vitest.config.mjs'), `import { defineConfig } from 'vitest/config';
import { proseSource } from ${JSON.stringify(pathToFileURL(join(DEPOT, 'scripts/source/prose-source-plugin.mjs')).href)};
export default defineConfig({ plugins: [proseSource()], cacheDir: '.vite', test: { environment: 'node', include: ['projets/*/suites/*.test.ts'], pool: 'forks', fsModuleCache: false, setupFiles: [${JSON.stringify(join(DEPOT, 'src/test-setup-noyau.ts'))}] } });
`)
  const vitest = spawnSync(process.execPath, [join(DEPOT, 'node_modules/vitest/vitest.mjs'), 'run', '--configLoader', 'native', '--root', racine, '--config', join(racine, 'vitest.config.mjs')], { cwd: racine, encoding: 'utf8' })
  assert.equal(vitest.status, 0, `${vitest.stdout}\n${vitest.stderr}`)
  assert.match(stripVTControlCharacters(vitest.stdout), /Tests\s+1 passed \(1\)/)
})

test('le geste refuse un nom hors kebab-case, une épique qui n’est pas un numéro ou une zone déjà déclarée', () => {
  const depot = { couches: readFileSync(join(DEPOT, CHEMIN_DES_COUCHES), 'utf8'), architecture: readFileSync(join(DEPOT, CHEMIN_DE_L_ARCHITECTURE), 'utf8'), zones: ['noyau'], present: false }
  assert.throws(() => planDUnProjet('Mon Jeu', EPIQUE, depot), /kebab-case/)
  assert.throws(() => planDUnProjet('temoin', '#5580', depot), /numéro de ticket/)
  assert.throws(() => planDUnProjet('noyau', EPIQUE, depot), /existe déjà dans COUCHES/)
})

test('la ligne s’insère après la dernière ligne de projet, quels que soient les commentaires et les chaînes de COUCHES', async () => {
  const couches = readFileSync(join(DEPOT, CHEMIN_DES_COUCHES), 'utf8')
  const architecture = readFileSync(join(DEPOT, CHEMIN_DE_L_ARCHITECTURE), 'utf8')
  const lignesDeJeuDeRole = "affichages: ['pions', 'godot'],\n"
  assert.ok(couches.includes(lignesDeJeuDeRole))
  for (const commentaire of [" // l'affichage (du jeu", " /* (voir l'affichage */", " // 'x\\'y"]) {
    const variante = couches.replace(lignesDeJeuDeRole, `affichages: ['pions', 'godot'],${commentaire}\n`)
    const plan = planDUnProjet('temoin', EPIQUE, { couches: variante, architecture, zones: [], present: false })
    const { COUCHES, estLigneDeProjet } = await import(`data:text/javascript;base64,${Buffer.from(plan.couches).toString('base64')}`)
    assert.ok(estLigneDeProjet(COUCHES.temoin), commentaire)
  }
})
