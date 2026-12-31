// Bancs de la PORTE DE PLAGE (`scripts/guards/lib/corpusDesComptes.mts`, #5386) sur un dépôt forgé : une plage qui
// renomme se mesure sous le détecteur de chaque borne, par `comptes-plage.mts --index` comme la porte du commit.
// Le détecteur forgé (`POINT_D_ENTREE`) rend ses comptes sur l'image où il tourne.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawn, spawnSync } from 'node:child_process'
import { once } from 'node:events'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { setTimeout as pause } from 'node:timers/promises'
import { fileURLToPath } from 'node:url'
import { envDeDepotForge, instanceDeDepot } from './depotGabarit.mjs'
import { listerDossier } from './lister.mjs'
import { IDENTITE_MESUREE } from '../../test/identiteMesuree.mjs'
import { NAISSANCE_ABSENTE, estPidVivantDepuis } from './pid.mjs'
import { gitDe } from '../../test/gitDeBanc.mjs'

const RACINE = fileURLToPath(new URL('../../..', import.meta.url))
const POINT = 'scripts/guards/lib/corpusDesComptes.mts'
/** Ce que l'image exige du détecteur hors de sa mesure : ses modules ESM, sa génération et sa déclaration des modules générés. */
const SOCLE_DU_DETECTEUR = {
  'package.json': '{ "type": "module" }\n',
  'scripts/docs/build-all.mjs': 'export async function genererCode() { return 0 }\n',
  'scripts/docs/lib/cibles-registres.mjs': 'export {}\n',
}

/** `comptes-plage.mts --index --base <base>` dans `racine` : la plage de la base à l'index. */
function jugerLIndex(racine, base) {
  const vu = spawnSync(process.execPath, [`${RACINE}node_modules/tsx/dist/cli.mjs`, `${RACINE}scripts/guards/comptes-plage.mts`, '--index', '--base', base], {
    cwd: racine, env: envDeDepotForge(), input: 'refs #5386\n', encoding: 'utf8', maxBuffer: 1 << 26,
  })
  return { status: vu.status, texte: `${vu.stdout}${vu.stderr}` }
}

/** Un dépôt forgé de `fichiers`, la plage `renommer` posée dans l'index, jugée. */
function jugerUnRenommage(fichiers, renommer) {
  const { racine, sha } = instanceDeDepot({ fichiers: { ...SOCLE_DU_DETECTEUR, ...fichiers }, message: 'socle' })
  try {
    renommer(gitDe(racine), racine)
    return jugerLIndex(racine, sha)
  } finally { rmSync(racine, { recursive: true, force: true }) }
}

test('#5004 une plage qui retire un générateur et le dossier qu’il lisait hors de src/ se mesure : chaque image porte ce que déclarent SES générateurs', () => {
  const verdict = jugerUnRenommage({
    [POINT]: "process.stdout.write(JSON.stringify([]))\n",
    'annexe/lu.json': '{}\n',
    'scripts/docs/build-all.mjs': [
      "import { readFileSync } from 'node:fs'",
      "export const LUS_PAR_LES_GENERATEURS = ['annexe']",
      "export async function genererCode() { readFileSync('annexe/lu.json'); return 0 }",
      '',
    ].join('\n'),
  }, (git, racine) => {
    git('rm', '-q', 'annexe/lu.json')
    writeFileSync(`${racine}/scripts/docs/build-all.mjs`, SOCLE_DU_DETECTEUR['scripts/docs/build-all.mjs'])
    git('add', 'scripts/docs/build-all.mjs')
  })
  assert.equal(verdict.status, 0, verdict.texte)
  assert.doesNotMatch(verdict.texte, /paire sautée/)
})

test('#5386 un dossier de Source/ RENUMÉROTÉ ne fait naître aucun site largeur-de-numero : aucun fichier n’est posé à l’ancien chemin, la clé du site se traduit', () => {
  // Famille `largeur-de-numero` (`scripts/raw/check-source-format.mjs`, (8)) : tout préfixe a la largeur du plus grand du dossier.
  const detecteur = [
    "import { readdirSync } from 'node:fs'",
    "const livre = 'Source/Livre'",
    'const noms = readdirSync(livre)',
    "const largeur = (n) => n.split(' - ')[0].length",
    'const max = Math.max(...noms.map(largeur))',
    "const sites = noms.filter((n) => largeur(n) !== max).map((n) => ({ famille: 'largeur-de-numero', fichier: `${livre}/${n}`, ref: 'hors largeur', nombre: 1, occurrence: 1 }))",
    "process.stdout.write(JSON.stringify([['scripts/raw/source-format-stock.json', sites]]))",
    '',
  ].join('\n')
  const verdict = jugerUnRenommage({
    [POINT]: detecteur,
    'Source/Livre/01 - Credits.md': '# Crédits\n\nLe texte du premier chapitre.\n',
    'Source/Livre/02 - Introduction.md': '# Introduction\n\nLe texte du deuxième chapitre.\n',
    'Source/Livre/3 - Suite.md': '# Suite\n\nLe texte du troisième chapitre, hors largeur.\n',
  }, (git) => {
    git('mv', 'Source/Livre/01 - Credits.md', 'Source/Livre/001 - Credits.md')
    git('mv', 'Source/Livre/02 - Introduction.md', 'Source/Livre/002 - Introduction.md')
    git('mv', 'Source/Livre/3 - Suite.md', 'Source/Livre/03 - Suite.md')
  })
  assert.equal(verdict.status, 0, verdict.texte)
  assert.doesNotMatch(verdict.texte, /paire sautée/, verdict.texte)
})

test('#7921 un module de src/ SCINDÉ en dossier de son nom se lit aux deux bornes : chaque paire se lie', () => {
  const detecteurQuiLit = (n, m) => `import { N } from '../../../${n}'\nimport { M } from '../../../${m}'\nprocess.stdout.write(JSON.stringify(N + M === 3 ? [] : null))\n`
  const verdict = jugerUnRenommage({
    [POINT]: detecteurQuiLit('src/data/module.ts', 'src/data/module.ts'),
    'src/data/module.ts': 'export const N = 1\nexport const M = 2\n',
  }, (git, racine) => {
    git('rm', '-q', 'src/data/module.ts')
    mkdirSync(join(racine, 'src/data/module'), { recursive: true })
    writeFileSync(join(racine, 'src/data/module/n.ts'), 'export const N = 1\n')
    writeFileSync(join(racine, 'src/data/module/m.ts'), 'export const M = 2\n')
    writeFileSync(join(racine, POINT), detecteurQuiLit('src/data/module/n.ts', 'src/data/module/m.ts'))
    git('add', 'src/data/module', POINT)
  })
  assert.equal(verdict.status, 0, verdict.texte)
  assert.doesNotMatch(verdict.texte, /paire sautée/, verdict.texte)
})

test('#5386 un module de src/ DÉPLACÉ qu’importe le détecteur se lit aux deux bornes : chaque paire se lie', () => {
  const detecteurQuiLit = (chemin) => `import { N } from '../../../${chemin}'\nprocess.stdout.write(JSON.stringify(N === 1 ? [] : null))\n`
  const verdict = jugerUnRenommage({
    [POINT]: detecteurQuiLit('src/data/module.ts'),
    'src/data/module.ts': 'export const N = 1\n',
  }, (git, racine) => {
    git('mv', 'src/data/module.ts', 'src/data/deplace.ts')
    writeFileSync(join(racine, POINT), detecteurQuiLit('src/data/deplace.ts'))
    git('add', POINT)
  })
  assert.equal(verdict.status, 0, verdict.texte)
  assert.doesNotMatch(verdict.texte, /paire sautée/, verdict.texte)
})

test('#5450 une DONNÉE de src/ renommée qu’importe le détecteur se lit aux deux bornes : chaque paire se lie', () => {
  const detecteurQuiLit = (chemin) => `import livres from '../../../${chemin}' with { type: 'json' }\nprocess.stdout.write(JSON.stringify(livres.length === 1 ? [] : null))\n`
  const verdict = jugerUnRenommage({
    [POINT]: detecteurQuiLit('src/data/livres.json'),
    'src/data/livres.json': '[{ "id": "livre-de-banc" }]\n',
  }, (git, racine) => {
    git('mv', 'src/data/livres.json', 'src/data/registre.json')
    writeFileSync(join(racine, POINT), detecteurQuiLit('src/data/registre.json'))
    git('add', POINT)
  })
  assert.equal(verdict.status, 0, verdict.texte)
  assert.doesNotMatch(verdict.texte, /paire sautée/, verdict.texte)
})

test('#5450 un fichier renommé d’un dossier que les générateurs ÉNUMÈRENT se mesure aux deux bornes', () => {
  const verdict = jugerUnRenommage({
    [POINT]: "process.stdout.write(JSON.stringify([]))\n",
    'annexe/lu.json': '{}\n',
    'scripts/docs/build-all.mjs': [
      "import { readFileSync, readdirSync } from 'node:fs'",
      "export const LUS_PAR_LES_GENERATEURS = ['annexe']",
      "export async function genererCode() { return readdirSync('annexe').map((n) => readFileSync(`annexe/${n}`)).length === 1 ? 0 : 1 }",
      '',
    ].join('\n'),
  }, (git) => git('mv', 'annexe/lu.json', 'annexe/renomme.json'))
  assert.equal(verdict.status, 0, verdict.texte)
  assert.doesNotMatch(verdict.texte, /paire sautée/, verdict.texte)
})

/** De quoi garder la similarité d'un renommage (`git diff -M`) quand le banc y ajoute une ligne. */
const CORPS = Array.from({ length: 12 }, (_, i) => `// ligne ${i} assez longue pour la similarité du renommage\n`).join('')
for (const { nom, collection, avant, apres, site } of [
  { nom: 'un DEF', collection: 'STRUCTURES_REDECLARATIONS', avant: 'src/data/schemas/defs/armes.ts', apres: 'src/data/schemas/defs/lames.ts',
    site: '{ def: n, fichier, champ: m, concept: "", signature: "", statut: "", commun: "", occurrences: c }' },
  { nom: 'un CHAPITRE', collection: 'scripts/raw/source-format-stock.json', avant: 'Source/Livre/01 - A.md', apres: 'Source/Livre/001 - A.md',
    site: '{ famille: "f", fichier, ref: m, nombre: c, occurrence: 1 }' },
]) {
  const dossier = avant.slice(0, avant.lastIndexOf('/'))
  const detecteur = [
    "import { readdirSync, readFileSync } from 'node:fs'",
    `const sites = readdirSync('${dossier}').flatMap((n) => { const fichier = '${dossier}/' + n`,
    "  const lignes = readFileSync(fichier, 'utf8').split(String.fromCharCode(10))",
    `  return ['// ANCIEN', '// NEUF'].flatMap((m) => { const c = lignes.filter((l) => l.startsWith(m)).length; return c ? [${site}] : [] }) })`,
    `process.stdout.write(JSON.stringify([['${collection}', sites]]))`,
    '',
  ].join('\n')
  const juger = (texte) => jugerUnRenommage({ [POINT]: detecteur, [avant]: `// ANCIEN un\n${CORPS}` }, (git, racine) => {
    git('mv', avant, apres)
    writeFileSync(join(racine, apres), texte)
    git('add', apres)
  })
  test(`#5450 ${nom} renommé : le renommage pur ne fait naître aucun site`, () => {
    const verdict = juger(`// ANCIEN un\n${CORPS}`)
    assert.equal(verdict.status, 0, verdict.texte)
    assert.doesNotMatch(verdict.texte, /paire sautée/, verdict.texte)
  })
  for (const [geste, ajout, attendu] of [['une hausse', '// ANCIEN deux\n', /HAUSSE/], ['une naissance', '// NEUF un\n', /NEUF/]])
    test(`#5450 ${nom} renommé et réécrit : ${geste} se refuse`, () => {
      const verdict = juger(`// ANCIEN un\n${ajout}${CORPS}`)
      assert.notEqual(verdict.status, 0, verdict.texte)
      assert.match(verdict.texte, attendu)
    })
}

test('#6282 une porte interrompue n’abandonne aucune mesure : les deux bornes, en vol en même temps, s’arrêtent avec elle', async () => {
  const { racine, sha } = instanceDeDepot({
    fichiers: {
      ...SOCLE_DU_DETECTEUR,
      [POINT]: "import { writeFileSync } from 'node:fs'\nwriteFileSync(`${process.env.PIDS}/${process.pid}`, '')\nsetInterval(() => {}, 1000)\n",
      'src/a.ts': 'export {}\n',
    }, message: 'socle',
  })
  const pids = mkdtempSync(join(tmpdir(), 'comptes-pids-'))
  const jusquA = async (vrai) => { for (let i = 0; i < 600 && !vrai(); i++) await pause(100); assert.ok(vrai(), 'échéance de 60 s') }
  try {
    writeFileSync(`${racine}/src/a.ts`, 'export const A = 1\n')
    gitDe(racine)('add', 'src/a.ts')
    const porte = spawn(process.execPath, [`${RACINE}node_modules/tsx/dist/cli.mjs`, `${RACINE}scripts/guards/comptes-plage.mts`, '--index', '--base', sha], {
      cwd: racine, env: { ...envDeDepotForge(), PIDS: pids }, stdio: ['pipe', 'ignore', 'ignore'],
    })
    const sortie = once(porte, 'close')
    porte.stdin.end('refs #6282\n')
    await jusquA(() => listerDossier(pids).length === 2)
    porte.kill('SIGTERM')
    const [statut] = await sortie
    assert.notEqual(statut, 0)
    await jusquA(() => !listerDossier(pids).some((pid) => estPidVivantDepuis(Number(pid), NAISSANCE_ABSENTE, IDENTITE_MESUREE)))
  } finally { for (const d of [racine, pids]) rmSync(d, { recursive: true, force: true }) }
})
