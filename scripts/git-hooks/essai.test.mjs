// Bancs de l'essai à blanc des portes (#5573), un par constat : #5330 (solde à deux restes routants, jugé par
// commit-msg sous le `corrige` synthétisé ; NOTE sous un message fourni qui ne le ferme pas), #5526 (écrivain non
// inscrit, par le lanceur du banc), #4397 (résolution de fusion sans `JUGE:`), #5362 (comptes refusés par la
// mesure), le préflight du train (rebase entamé, HEAD détachée, branche hors `push.branches`), l'essai PROPRE (0),
// une PANNE et un refus rendus ensemble, la couverture qui rend tous ses refus, et l'innocuité (index, HEAD, refs,
// état de l'arbre inchangés ; aucun miroir d'agents écrit ni retiré sur le disque).
// Chaque cas joue `essayer` dans un dépôt FORGÉ (`instanceDeDepot`) qui porte un `ci.yml` minimal (`ci()`),
// l'environnement du processus purgé de tout `GIT_*` pendant l'essai (`envDeDepotForge`) ; les lancements de fond
// passent par la couture `lancer`, la lecture des refs distantes par `lireRefs`. `lancerEnFond` est joué pour de vrai.
// Le lint du pre-commit ne tourne pas hors du dépôt réel : il joue l'oxlint de l'arbre jugé sous `oxlint.config.mjs`,
// dont la clôture lit le dépôt entier ; dans un dépôt forgé, il rend sa PANNE nommée (banc « lint hors du dépôt réel »).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { RACINES_DU_PRODUCTEUR } from '../agents/compat-cli.mjs'
import { transformSkillTree } from '../agents/compat-core.mjs'
import { envDeDepotForge, instanceDeDepot } from '../guards/lib/depotGabarit.mjs'
import { clotureDImports } from '../guards/lib/importGraph.mjs'
import { DEPOT } from '../guards/lib/ticketsGh.mjs'
import { resoudreOutilLocal } from '../lancer-local.mjs'
import { gitDe, resultatDeGit } from '../test/gitDeBanc.mjs'
import { tableTotale } from '../../src/lib/tableTotale.ts'
import { BANC_DES_ECRIVAINS, essayer, lancerEnFond } from './essai.mjs'

const TODAY = '2026-12-02'
const BRANCHE = 'chantier/9999'
const RACINE = fileURLToPath(new URL('../..', import.meta.url))

/** Un `ci.yml` que les portes lisent : une gate couverte par ECRIT_LU, `push.branches` sur `filtre`. */
const ci = (filtre = 'chantier/**') =>
  `name: CI\non:\n  push:\n    branches: ['${filtre}']\njobs:\n  types:\n    steps:\n      - run: npm run typecheck\n`

const ecrireDans = (racine, rel, texte) => {
  mkdirSync(dirname(join(racine, rel)), { recursive: true })
  writeFileSync(join(racine, rel), texte)
}

/** Un dépôt forgé sur `BRANCHE`, `origin` celui du hook, `origin/main` à sa fondation, `ci.yml` = `ci()` sauf
 *  `ciYml: null`, un vitest installé hors de git. */
const forger = (fichiers, { ciYml = ci() } = {}) => {
  const depot = instanceDeDepot({
    fichiers: { '.gitignore': 'node_modules\n', 'README.md': 'socle\n', ...(ciYml === null ? {} : { '.github/workflows/ci.yml': ciYml }), ...fichiers },
    branche: BRANCHE, origin: `https://github.com/${DEPOT}.git`, refs: { 'refs/remotes/origin/main': 'HEAD' }, message: 'socle',
  })
  ecrireDans(depot.racine, 'node_modules/vitest/package.json', '{ "name": "vitest", "bin": { "vitest": "./vitest.mjs" } }\n')
  ecrireDans(depot.racine, 'node_modules/vitest/vitest.mjs', '')
  return depot
}

/** `essayer` dans `racine`, sous l'environnement d'un dépôt forgé, coutures posées ; `lancer`, `mesurerComptes` et
 *  `message` surchargeables. Rend le verdict, les lancements vus et la sortie. */
async function essai(racine, { lancer = async () => ({ code: 0, sortie: '' }), mesurerComptes = () => ({ ok: true, texte: 'comptes stables' }), message = null } = {}) {
  const sauve = { ...process.env }
  const forge = envDeDepotForge()
  for (const cle of Object.keys(process.env)) if (!(cle in forge)) delete process.env[cle]
  Object.assign(process.env, forge)
  const git = gitDe(racine)
  const base = git('rev-parse', 'refs/remotes/origin/main').trim()
  const lances = []
  const sortie = []
  try {
    const verdict = await essayer({
      cwd: racine, today: TODAY, mesurerComptes, message,
      lireRefs: () => new Map([['refs/heads/main', base]]),
      lancer: (commande, lieu) => { lances.push({ commande, porte: lieu.nom }); return lancer(commande, lieu) },
      ecrire: (t) => sortie.push(t),
    })
    return { ...verdict, lances, sortie: sortie.join('') }
  } finally {
    for (const cle of Object.keys(process.env)) if (!(cle in sauve)) delete process.env[cle]
    Object.assign(process.env, sauve)
  }
}

const refusDe = (verdict, porte) => (verdict.refus.get(porte) ?? []).join('\n')
const SOLDE_A_DEUX_RESTES = `VERIFIE: ${'v'.repeat(80)}\n\n## Restes\n- premier reste -> #1\n- second reste -> #2\n\n${TODAY}\n`

test('propre — un dépôt qui porte ce que les portes lisent rend 0, sans refus', async () => {
  const { racine } = forger({})
  try {
    ecrireDans(racine, 'README.md', 'socle retouché\n')
    const verdict = await essai(racine)
    assert.match(verdict.sortie, /image : l'index et l'arbre de travail, 1 fichier\(s\)/, 'témoin : l’image porte le changement')
    assert.deepEqual([...verdict.refus], [])
    assert.equal(verdict.code, 0)
  } finally { rmSync(racine, { recursive: true, force: true }) }
})

test('#5330 — le message synthétisé ferme le solde de l’image, et commit-msg refuse ses deux restes routants', async () => {
  const { racine } = forger({})
  try {
    ecrireDans(racine, '.claude/soldes/123.md', SOLDE_A_DEUX_RESTES)
    const verdict = await essai(racine)
    assert.match(verdict.message, /^corrige #123$/m)
    assert.match(refusDe(verdict, 'commit-msg'), /2 restes ROUTÉS vers un ticket neuf/)
    assert.deepEqual([...verdict.refus.keys()], ['commit-msg'], 'seule la porte du message refuse')
  } finally { rmSync(racine, { recursive: true, force: true }) }
})

test('#5330 — un message FOURNI n’est pas complété : le solde qu’il ne ferme pas est une NOTE, pas un refus', async () => {
  const { racine } = forger({})
  const dossier = mkdtempSync(join(tmpdir(), 'essai-message-'))
  try {
    ecrireDans(racine, '.claude/soldes/123.md', SOLDE_A_DEUX_RESTES)
    const fichier = join(dossier, 'message')
    writeFileSync(fichier, 'Pose un solde\n\nrefs #9999\n')
    const verdict = await essai(racine, { message: fichier })
    assert.equal(verdict.message, 'Pose un solde\n\nrefs #9999\n')
    assert.match(verdict.sortie, /NOTE : solde\(s\) de l'image que le message ne ferme pas, non jugé\(s\) : #123/)
    assert.doesNotMatch([...verdict.refus.values()].flat().join('\n'), /ROUTÉS/)
  } finally {
    rmSync(racine, { recursive: true, force: true })
    rmSync(dossier, { recursive: true, force: true })
  }
})

test('#5526 — le banc des écrivains est joué tel quel et son refus est listé', async () => {
  const { racine } = forger({})
  try {
    const verdict = await essai(racine, {
      lancer: async (commande) => (commande.includes(BANC_DES_ECRIVAINS)
        ? { code: 1, sortie: 'not ok 1 - scripts/x.mjs écrit sans inscription au registre ATTENDU\n' }
        : { code: 0, sortie: '' }),
    })
    assert.ok(verdict.lances.some(({ commande }) => commande === `node --test ${BANC_DES_ECRIVAINS}`))
    assert.match(refusDe(verdict, 'écrivains'), /scripts\/x\.mjs écrit sans inscription au registre ATTENDU/)
  } finally { rmSync(racine, { recursive: true, force: true }) }
})

test('périmètre vert — de sa sortie mêlée, seules les lignes `[perimetre]` sont imprimées', async () => {
  const { racine } = forger({})
  try {
    const verdict = await essai(racine, {
      lancer: async (commande) => (commande.includes('test:perimetre')
        ? { code: 0, sortie: 'balayage non résolu : src/z.ts\n[perimetre] bilan : à jouer 1\nbruit de npm\n[perimetre] lint : 2 fichier(s)\n' }
        : { code: 0, sortie: '' }),
    })
    assert.match(verdict.sortie, /^ {2}\[perimetre\] bilan : à jouer 1\n {2}\[perimetre\] lint : 2 fichier\(s\)\n/m)
    assert.doesNotMatch(verdict.sortie, /balayage non résolu|bruit de npm/)
  } finally { rmSync(racine, { recursive: true, force: true }) }
})

test('#4397 —une fusion dont la résolution porte ≥ 10 lignes src/ sans `JUGE:` est refusée à la publication', async () => {
  const { racine } = forger({ 'src/y.ts': 'export const y = 0\n' })
  const git = gitDe(racine)
  try {
    git('checkout', '-q', '-b', 'cote')
    ecrireDans(racine, 'src/x.ts', 'export const x = 1\n')
    git('add', 'src/x.ts')
    git('commit', '-q', '-m', 'cote refs #1')
    git('checkout', '-q', BRANCHE)
    git('merge', '-q', '--no-ff', '--no-commit', 'cote')
    ecrireDans(racine, 'src/y.ts', `export const y = 0\n${Array.from({ length: 12 }, (_, i) => `export const r${i} = ${i}\n`).join('')}`)
    git('add', 'src/y.ts')
    git('commit', '-q', '-m', 'fusion refs #1')
    const verdict = await essai(racine)
    assert.match(refusDe(verdict, 'publication'), /1 fusion\(s\) dont la RÉSOLUTION porte ≥10 lignes changées sous src\/ sans juge/)
  } finally { rmSync(racine, { recursive: true, force: true }) }
})

test('#5362 — les comptes refusés par la mesure sont listés, détecteur modifié dans l’arbre NON indexé', async () => {
  const point = 'scripts/guards/lib/corpusDesComptes.mts'
  const { racine } = forger({ [point]: 'export const base = 1;\n' })
  try {
    ecrireDans(racine, point, 'export const base = 2;\n')
    const appels = []
    const verdict = await essai(racine, { mesurerComptes: (entree) => { appels.push(entree); return { ok: false, texte: 'refus canonique des comptes' } } })
    assert.equal(appels.length, 1)
    assert.match(refusDe(verdict, 'commit-msg'), /refus canonique des comptes/)
  } finally { rmSync(racine, { recursive: true, force: true }) }
})

test('préflight du train — rebase entamé et HEAD détachée sont TOUS DEUX refusés à la publication', async () => {
  const { racine } = forger({})
  const git = gitDe(racine)
  try {
    git('checkout', '-q', '--detach')
    mkdirSync(join(racine, '.git', 'rebase-merge'))
    const verdict = await essai(racine)
    const publication = refusDe(verdict, 'publication')
    assert.match(publication, /rebase interrompu \(rebase-merge\)/)
    assert.match(publication, /HEAD DÉTACHÉ : le train publie une branche/)
  } finally { rmSync(racine, { recursive: true, force: true }) }
})

test('préflight du train — une branche hors des `push.branches` de ci.yml est refusée à la publication', async () => {
  const { racine } = forger({}, { ciYml: ci('feat/**') })
  try {
    const verdict = await essai(racine)
    assert.match(refusDe(verdict, 'publication'), /la branche chantier\/9999 ne déclenche pas `ci\.yml` \(push\.branches : feat\/\*\*\)/)
  } finally { rmSync(racine, { recursive: true, force: true }) }
})

test('#5616 préflight du train — vitest absent de l’arbre est refusé à la publication, du texte de `resoudreOutilLocal`', async () => {
  const { racine } = forger({})
  try {
    rmSync(join(racine, 'node_modules'), { recursive: true })
    const verdict = await essai(racine)
    assert.deepEqual(verdict.refus.get('publication'), [resoudreOutilLocal(racine, 'vitest', 'vitest').refus])
    assert.equal(verdict.code, 1)
  } finally { rmSync(racine, { recursive: true, force: true }) }
})

test('PANNE et refus — une porte en panne et un refus d’une autre porte sont rendus ensemble', async () => {
  const { racine } = forger({}, { ciYml: null })
  try {
    ecrireDans(racine, '.claude/soldes/123.md', SOLDE_A_DEUX_RESTES)
    const verdict = await essai(racine)
    assert.match(refusDe(verdict, 'couverture'), /^porte en PANNE : Error: ENOENT.*ci\.yml/)
    assert.match(refusDe(verdict, 'commit-msg'), /2 restes ROUTÉS vers un ticket neuf/)
    assert.equal(verdict.code, 1)
  } finally { rmSync(racine, { recursive: true, force: true }) }
})

test('lint hors du dépôt réel — le pre-commit rend la PANNE nommée de son outillage, refusée en CI', async () => {
  const { racine } = forger({ 'scripts/x.mjs': 'export const x = 1\n' })
  try {
    ecrireDans(racine, 'scripts/x.mjs', 'export const x = 2\n')
    const verdict = await essai(racine)
    assert.match(refusDe(verdict, 'pre-commit'), /^\[lint, refusé en CI\] .*\(outillage\) — script lint illisible — ENOENT.*package\.json/)
    assert.deepEqual([...verdict.refus.keys()], ['pre-commit'])
  } finally { rmSync(racine, { recursive: true, force: true }) }
})

test('couverture — une gate sans entrée ÉCRIT/LU et des lanes illisibles sont TOUTES DEUX refusées', async () => {
  const jobs = ['typecheck', 'lint', 'test:hooks', 'gate-inconnue']
  const { racine } = forger({}, {
    ciYml: `name: CI\non:\n  push:\n    branches: ['chantier/**']\njobs:\n${jobs.map((g, i) => `  j${i}:\n    steps:\n      - run: npm run ${g}\n`).join('')}`,
  })
  try {
    const verdict = await essai(racine)
    const couverture = refusDe(verdict, 'couverture')
    assert.match(couverture, /gate-inconnue : aucune entrée ÉCRIT\/LU/)
    assert.match(couverture, /4 jobs de gates \(j0, j1, j2, j3\)/)
  } finally { rmSync(racine, { recursive: true, force: true }) }
})

test('innocuité — octets de l’index, HEAD, refs et état de l’arbre identiques avant et après l’essai', async () => {
  const { racine } = forger({ 'src/a.ts': 'export const a = 1\n', 'src/b.ts': 'export const b = 1\n' })
  const git = gitDe(racine)
  try {
    ecrireDans(racine, 'src/a.ts', 'export const a = 2\n')
    git('add', 'src/a.ts')
    ecrireDans(racine, 'src/b.ts', 'export const b = 2\n')
    ecrireDans(racine, 'src/neuf.ts', 'export const neuf = 1\n')
    const etat = () => ({
      index: createHash('sha1').update(readFileSync(join(racine, '.git', 'index'))).digest('hex'),
      head: git('rev-parse', 'HEAD'),
      refs: git('for-each-ref'),
      statut: git('--no-optional-locks', 'status', '--porcelain'),
    })
    const avant = etat()
    const verdict = await essai(racine)
    assert.match(verdict.sortie, /image : l'index et l'arbre de travail, 3 fichier\(s\)/, 'témoin : l’image porte l’indexé, le non-indexé et le non-suivi')
    assert.deepEqual(etat(), avant)
  } finally { rmSync(racine, { recursive: true, force: true }) }
})

const SOURCE_DU_SKILL = '.claude/skills/x/SKILL.md'
const MIROIR_DU_SKILL = '.agents/skills/x/SKILL.md'
const skill = (corps) => `---\nname: x\ndescription: "d"\n---\n\n${corps}\n`
/** Le miroir que `runCompat` dérive du texte `texte` du skill (`transformSkillTree`, son producteur). */
const derive = (texte) => transformSkillTree(new Map([[SOURCE_DU_SKILL, Buffer.from(texte)]])).get(MIROIR_DU_SKILL).toString('utf8')

/** Un dépôt forgé qui porte le producteur (clôture d'imports de `RACINES_DU_PRODUCTEUR`), le skill `x` v1 et son miroir à
 *  jour ; `essaiAuMiroir(geste)` y pose `geste`, joue l'essai, et rend le statut avant et après, le miroir du disque et
 *  celui du commit sans ref de l'essai (`null` s'il en est retiré). */
async function essaiAuMiroir(geste) {
  const producteur = tableTotale([...clotureDImports(RACINES_DU_PRODUCTEUR, { racine: RACINE })], (rel) => readFileSync(join(RACINE, rel), 'utf8'))
  const { racine } = forger({ '.gitattributes': '* text=auto eol=lf\n', ...producteur, [SOURCE_DU_SKILL]: skill('v1'), [MIROIR_DU_SKILL]: derive(skill('v1')) })
  const git = gitDe(racine)
  try {
    geste(racine)
    const statut = git('--no-optional-locks', 'status', '--porcelain')
    const verdict = await essai(racine)
    const sha = /commit sans ref ([0-9a-f]+)/.exec(verdict.sortie)?.[1]
    const image = resultatDeGit(['show', `${sha}:${MIROIR_DU_SKILL}`], { cwd: racine })
    return {
      statut, statutApres: git('--no-optional-locks', 'status', '--porcelain'),
      disque: readFileSync(join(racine, MIROIR_DU_SKILL), 'utf8'), image: image.status === 0 ? image.stdout : null,
    }
  } finally { rmSync(racine, { recursive: true, force: true }) }
}

test('innocuité — un miroir d’agents PÉRIMÉ est produit dans l’image de l’essai, jamais sur le disque', async () => {
  const vu = await essaiAuMiroir((racine) => ecrireDans(racine, SOURCE_DU_SKILL, skill('v2')))
  assert.equal(vu.image, derive(skill('v2')), 'témoin : le miroir v2 est produit dans l’image')
  assert.equal(vu.disque, derive(skill('v1')))
  assert.equal(vu.statutApres, vu.statut)
})

test('innocuité — un miroir d’agents ORPHELIN est retiré de l’image de l’essai, jamais du disque', async () => {
  const vu = await essaiAuMiroir((racine) => rmSync(join(racine, SOURCE_DU_SKILL)))
  assert.equal(vu.image, null, 'témoin : le miroir orphelin est retiré de l’image')
  assert.equal(vu.disque, derive(skill('v1')))
  assert.equal(vu.statutApres, vu.statut)
})

test('lancerEnFond — une commande réelle rend son code et sa sortie, lue dans son fichier', async () => {
  const dossier = mkdtempSync(join(tmpdir(), 'essai-fond-'))
  try {
    const { code, sortie } = await lancerEnFond('node -e "console.log(\'sortie du fond\'); process.exit(3)"', { cwd: dossier, env: process.env, dossier, nom: 'périmètre' })
    assert.equal(code, 3)
    assert.equal(sortie.trim(), 'sortie du fond')
  } finally { rmSync(dossier, { recursive: true, force: true }) }
})
