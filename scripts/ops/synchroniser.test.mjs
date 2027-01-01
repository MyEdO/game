// node --test scripts/ops/synchroniser.test.mjs
// Matrice du verdict #2187 (`.git/suivi/2187-design-synchroniseur-verdict-2026-10-07.md`, « Matrice de
// preuves », items 1 à 15 et 17, et « Incertain → test qui tranche ») sur fixtures `instanceDeDepot` ; le
// post-merge en fond et la mesure (#2493, `.git/suivi/2493-design-verdict-2026-10-08.md`, §4 T1).
import assert from 'node:assert/strict'
import { spawn, spawnSync } from 'node:child_process'
import { chmodSync, copyFileSync, existsSync, mkdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { describe, test } from 'node:test'
import { ajouterWorktree, avancerArbre, fetchOrigin, lancerHook, poserRef, rafraichirIndex, reglerDepot } from '../guards/lib/git/ecriture.mjs'
import { brancheDe } from '../guards/lib/gitPorte.mjs'
import { refusDeGit, reussi } from '../guards/lib/git/verdict.mjs'
import { shaDe } from '../guards/lib/git/histoire.mjs'
import { envGitFeint, instanceDeDepot } from '../guards/lib/depotGabarit.mjs'
import { tableTotale } from '../../src/lib/tableTotale.ts'
import { consommerLaPlage, ligneDeLEtat, mesurerPrincipal, resoudreBaseVide, synchroniserPrincipal, texteDeSession } from './synchroniser.mjs'
import { verrouDuConsommateur } from './consommateurs-dus.mjs'
import { tailleDeMarqueur } from '../guards/lib/blocsDeFusion.mjs'
import { verrouOutillageDe } from '../hooks/barriere-outil.mjs'
import { attendreLibre, sousEcheanceAsync } from '../test/verrou.mjs'
import { estPidDeProcessus } from '../guards/lib/pid.mjs'
import { CODE_DIFFERE, CODE_SOURCE_MODIFIEE } from '../guards/lib/codesDeSortie.mjs'
import { cheminsDeLaReconstruction, demanderLaReconstruction, REJEUX_SUR_SOURCE_MODIFIEE, servirLesDemandes } from '../git-hooks/reconstruction.mjs'
import {
  ATTENTE,
  bancSourceModifiee,
  barriereDuConsommateur,
  boucleGitStatus,
  committer,
  consommationFinie,
  depot,
  duDe,
  ecrireTravail,
  ENV,
  exiger,
  head,
  hookDeFixture,
  hookReconstruisant,
  indexe,
  indexer,
  jetables,
  logDe,
  monde,
  neMesure,
  reconstructionsFinies,
  SCRIPT_ENFANT,
  stage,
  sync,
  synchroniserEtConsommer,
  SYNCHRONISEUR,
  traces,
  travail,
  vitEncore,
} from './synchroniser.testkit.mjs'

/** Le dossier des dépôts de conflit de la synchronisation vers `U`. */
const deposes = (m, U) => join(m.principal, '.git', 'synchro-conflits', U)
/** Les quatre fichiers déposés pour `p` (`null` pour un absent). */
const lireDepot = (dossier, p) => tableTotale(['base', 'amont', 'locale', 'proposition'], (nom) => {
  const chemin = join(dossier, ...p.split('/'), nom)
  return existsSync(chemin) ? readFileSync(chemin, 'utf8') : null
})

test('duDe : lecture unique, disparition concurrente et erreurs strictes', async (t) => {
  const fixture = instanceDeDepot({ fichiers: { 'a.md': 'a\n' } })
  jetables.push(fixture.racine)
  const chemin = join(fixture.racine, '.git', 'synchro-consommateurs', 'du.json')
  mkdirSync(dirname(chemin), { recursive: true })
  const contenu = { de: 'a', vers: 'b', echec: null }
  writeFileSync(chemin, JSON.stringify(contenu))
  assert.deepEqual(duDe(fixture.racine), contenu)
  writeFileSync(chemin, '{')
  assert.throws(() => duDe(fixture.racine), SyntaxError)
  writeFileSync(chemin, JSON.stringify(contenu))
  const fs = (await import('node:fs')).default
  const { syncBuiltinESMExports } = await import('node:module')
  const original = fs.readFileSync
  const interdit = Object.assign(new Error('lecture du registre interdite'), { code: 'EACCES' })
  let mode = 'eacces'
  let suppressions = 0
  const lecture = t.mock.method(fs, 'readFileSync', function (p, ...args) {
    if (p === chemin) {
      if (mode === 'eacces') throw interdit
      rmSync(chemin)
      suppressions += 1
    }
    return original.call(this, p, ...args)
  })
  try {
    syncBuiltinESMExports()
    assert.throws(() => duDe(fixture.racine), (e) => e === interdit)
    mode = 'supprimer'
    assert.equal(duDe(fixture.racine), null)
    assert.equal(suppressions, 1)
  } finally {
    lecture.mock.restore()
    syncBuiltinESMExports()
  }
  assert.equal(fs.readFileSync, original)
})

test('#2603 — banc : un processus NÉ à sa mesure (`neMesure`) vit sous l’identité ; fini, ou né avant sa création mesurée (réutilisé), il ne vit plus', () => {
  assert.equal(vitEncore(neMesure(process.pid)), true, 'le banc, mesuré à sa naissance')
  assert.equal(vitEncore({ pid: process.pid, naissance: performance.timeOrigin - 3_600_000 }), false, 'réutilisé')
  assert.equal(vitEncore(neMesure(spawnSync(process.execPath, ['-e', '']).pid)), false, 'un enfant fini')
  assert.equal(neMesure(undefined), null)
})

/** `lancer`, sans bloquer : plusieurs processus réels tournent ensemble. REND `{ status, stdout }`. */
function lancerEnParallele(principal) {
  const enfant = spawn(process.execPath, [SCRIPT_ENFANT, principal, ''], { env: ENV, stdio: ['ignore', 'pipe', 'inherit'], timeout: 60_000 })
  let stdout = ''
  enfant.stdout.on('data', (d) => { stdout += d })
  return new Promise((fini) => enfant.on('close', (status) => fini({ status, stdout })))
}

describe('resoudreBaseVide (règle « base vide + sous-suite », PURE)', () => {
  test('local ⊋ amont : le plus long, octets littéraux', () => {
    const texte = 'titre\nligne a\n<<<<<<< local\nligne b\najout local\n||||||| base\n=======\nligne b\n>>>>>>> amont\n'
    assert.equal(resoudreBaseVide(texte, 7), 'titre\nligne a\nligne b\najout local\n')
  })
  test('amont ⊋ local : le plus long', () => {
    const texte = 'titre\nligne a\n<<<<<<< local\nligne b\n||||||| base\n=======\nligne b\nsuite amont\n>>>>>>> amont\n'
    assert.equal(resoudreBaseVide(texte, 7), 'titre\nligne a\nligne b\nsuite amont\n')
  })
  test('sous-suite NON contiguë', () => {
    const texte = '<<<<<<< local\na\nc\n||||||| base\n=======\na\nb\nc\n>>>>>>> amont\n'
    assert.equal(resoudreBaseVide(texte, 7), 'a\nb\nc\n')
  })
  test('ni l’un ni l’autre sous-suite : conflit', () => {
    assert.equal(resoudreBaseVide('<<<<<<< local\nx\n||||||| base\n=======\ny\n>>>>>>> amont\n', 7), null)
  })
  test('base NON vide : conflit', () => {
    assert.equal(resoudreBaseVide('<<<<<<< local\na\nb\n||||||| base\na\n=======\na\n>>>>>>> amont\n', 7), null)
  })
  test('bloc non fermé : conflit', () => {
    assert.equal(resoudreBaseVide('<<<<<<< local\na\n||||||| base\n=======\n', 7), null)
  })
  test('cas A, la base porte un exemple de conflit : marqueurs de 8, le plus long (local)', () => {
    const base = 'titre\nexemple :\n<<<<<<< HEAD\nfoo\n=======\n>>>>>>> branche\nfin\n'
    assert.equal(tailleDeMarqueur(base + 'ligne b\najout local\n', base, base + 'ligne b\n'), 8)
    const texte = `${base}<<<<<<<< local\nligne b\najout local\n|||||||| base\n========\nligne b\n>>>>>>>> amont\n`
    assert.equal(resoudreBaseVide(texte, 8), 'titre\nexemple :\n<<<<<<< HEAD\nfoo\n=======\n>>>>>>> branche\nfin\nligne b\najout local\n')
  })
  test('cas B, le local écrit une ligne `=======` : marqueurs de 8, le plus long (local)', () => {
    assert.equal(tailleDeMarqueur('intro\nTitre\n=======\ntexte local\n', 'intro\n', 'intro\nTitre\n'), 8)
    const texte = 'intro\n<<<<<<<< local\nTitre\n=======\ntexte local\n|||||||| base\n========\nTitre\n>>>>>>>> amont\n'
    assert.equal(resoudreBaseVide(texte, 8), 'intro\nTitre\n=======\ntexte local\n')
  })
  test('tailleDeMarqueur : 7 au moins, 1 + la plus longue suite de `<`, `=`, `>` ou `|` en tête de ligne', () => {
    assert.equal(tailleDeMarqueur('a\n', ''), 7)
    assert.equal(tailleDeMarqueur('x <<<<<<<<<<\n', 'a ==========\n'), 7)
    assert.equal(tailleDeMarqueur('||||||||| x\n', '>>\n'), 10)
    assert.equal(tailleDeMarqueur(Buffer.from('<<<<<<<<\r\n')), 9)
  })
})

describe('synchroniserPrincipal — matrice', () => {
  test('1 FF sans WIP : avance, ORIG_HEAD = B, aucune trace', async () => {
    const m = monde({ 'a.md': 'un\n' })
    const U = committer(m.amont, { 'a.md': 'deux\n' })
    const vu = await sync(m.principal)
    const { consommateurs, ...etat } = vu
    assert.deepEqual(etat, { etat: 'avance', de: m.B, vers: U, configurationClientChangee: [] })
    assert.equal(consommateurs.etat, 'en-cours')
    assert.deepEqual([consommateurs.de, consommateurs.vers], [m.B, U])
    assert.equal(duDe(m.principal), null, 'la plage due est soldée')
    assert.equal(head(m.principal), U)
    assert.equal(brancheDe(depot(m.principal)), 'main')
    assert.equal(shaDe(depot(m.principal), 'ORIG_HEAD'), m.B)
    assert.equal(travail(m.principal, 'a.md'), 'deux\n')
    assert.deepEqual(stage(m.principal), [])
    assert.deepEqual(traces(m.principal), { verrouIndex: false, synchro: false })
    assert.deepEqual(await sync(m.principal), { etat: 'a-jour', sha: U })
  })

  test('verrou d’outillage (barrière des hooks d’outil, #2187) : tenu des étapes 5 à 8, libre avant et dès la libération ; tenu par un vivant → occupe, rien appliqué', async () => {
    const m = monde({ 'a.md': 'un\n' })
    committer(m.amont, { 'a.md': 'deux\n' })
    const chemin = /** @type {string} */ (verrouOutillageDe(m.principal))
    const tenu = {}
    const vu = await sync(m.principal, { etape: (nom) => { tenu[nom] = attendreLibre({ chemin }).etat === 'occupe' } })
    assert.equal(vu.etat, 'avance')
    assert.deepEqual(tenu, { capture: false, transaction: false, travail: true, arbre: true, index: true, commit: true, liberation: false, consommateurs: false })
    assert.equal(existsSync(chemin), false)

    const autre = monde({ 'a.md': 'un\n' })
    committer(autre.amont, { 'a.md': 'deux\n' })
    const cheminAutre = /** @type {string} */ (verrouOutillageDe(autre.principal))
    writeFileSync(cheminAutre, JSON.stringify({ pid: process.pid, commande: 'npm ci' }))
    try {
      const refus = await sync(autre.principal, { attente: { echeanceMs: 300, pasMs: 20 } })
      assert.equal(refus.etat, 'occupe')
      assert.equal(refus.tenant.commande, 'npm ci')
      assert.equal(head(autre.principal), autre.B)
      assert.equal(travail(autre.principal, 'a.md'), 'un\n')
      assert.deepEqual(traces(autre.principal), { verrouIndex: false, synchro: false })
    } finally {
      rmSync(cheminAutre, { force: true })
    }
  })

  test('2 non indexé : W = U, W ⊋ U, W ⊊ U', async () => {
    const cas = [
      ['W = U', 'titre\nligne a\nligne b\n', 'titre\nligne a\nligne b\n', 'titre\nligne a\nligne b\n'],
      ['W ⊋ U', 'titre\nligne a\nligne b\najout local\n', 'titre\nligne a\nligne b\n', 'titre\nligne a\nligne b\najout local\n'],
      ['W ⊊ U', 'titre\nligne a\nligne b\n', 'titre\nligne a\nligne b\nsuite amont\n', 'titre\nligne a\nligne b\nsuite amont\n'],
    ]
    for (const [nom, w, u, attendu] of cas) {
      const m = monde({ 'm.md': 'titre\nligne a\n', 'autre.md': 'x\n' })
      const U = committer(m.amont, { 'm.md': u, 'autre.md': 'y\n' })
      ecrireTravail(m.principal, 'm.md', w)
      ecrireTravail(m.principal, 'etranger.md', 'non suivi\n')
      const vu = await sync(m.principal)
      assert.equal(vu.etat, 'avance', nom)
      assert.equal(head(m.principal), U, nom)
      assert.equal(travail(m.principal, 'm.md'), attendu, nom)
      assert.equal(indexe(m.principal, 'm.md'), u, nom)
      assert.equal(travail(m.principal, 'autre.md'), 'y\n', nom)
      assert.equal(travail(m.principal, 'etranger.md'), 'non suivi\n', nom)
      assert.deepEqual(stage(m.principal), [], nom)
    }
  })

  test('3 indexé chevauchant (S ≠ W) : S′ = fusion(S, B, U), W′ = fusion(W, S, S′)', async () => {
    const m = monde({ 'f.md': 'a\nb\nc\n', 'g.md': 'g\n' })
    const U = committer(m.amont, { 'f.md': 'A\nb\nc\n' })
    indexer(m.principal, 'f.md', 'a\nb\nC\n')
    indexer(m.principal, 'g.md', 'g indexé\n')
    ecrireTravail(m.principal, 'f.md', 'a\nb\nC\nw\n')
    const vu = await sync(m.principal)
    assert.equal(vu.etat, 'avance')
    assert.equal(head(m.principal), U)
    assert.equal(indexe(m.principal, 'f.md'), 'A\nb\nC\n')
    assert.equal(travail(m.principal, 'f.md'), 'A\nb\nC\nw\n')
    assert.equal(indexe(m.principal, 'g.md'), 'g indexé\n')
    assert.deepEqual(stage(m.principal), ['f.md', 'g.md'])
  })

  test('4 non suivi ajouté en amont : base = blob du dernier commit qui l’ajoute', async () => {
    const publie = 'titre\nligne a\n'
    const cas = [
      ['W = U', 'titre\nligne a\nligne b\n', 'titre\nligne a\nligne b\n', 'titre\nligne a\nligne b\n'],
      ['W ⊋ U', 'titre\nligne a\nligne b\najout local\n', 'titre\nligne a\nligne b\n', 'titre\nligne a\nligne b\najout local\n'],
      ['W ⊊ U', 'titre\nligne a\nligne b\n', 'titre\nligne a\nligne b\nsuite amont\n', 'titre\nligne a\nligne b\nsuite amont\n'],
    ]
    for (const [nom, w, u, attendu] of cas) {
      const m = monde({ 'a.md': 'a\n' })
      committer(m.amont, { '.claude/memory/fiche.md': publie }, 'publie')
      const U = committer(m.amont, { '.claude/memory/fiche.md': u }, 'complete')
      ecrireTravail(m.principal, '.claude/memory/fiche.md', w)
      const vu = await sync(m.principal)
      assert.equal(vu.etat, 'avance', `${nom} : ${JSON.stringify(vu)}`)
      assert.equal(head(m.principal), U, nom)
      assert.equal(travail(m.principal, '.claude/memory/fiche.md'), attendu, nom)
      assert.equal(indexe(m.principal, '.claude/memory/fiche.md'), u, nom)
      assert.deepEqual(stage(m.principal), [], nom)
    }
  })

  test('4 bis fiche contenant un exemple de conflit : marqueurs plus longs que ceux du texte, le local gardé', async () => {
    const exemple = 'titre\nexemple :\n<<<<<<< HEAD\nfoo\n=======\n>>>>>>> branche\nfin\n'
    const cas = [
      ['cas A', exemple, exemple + 'ligne b\najout local\n', exemple + 'ligne b\n'],
      ['cas B', 'intro\n', 'intro\nTitre\n=======\ntexte local\n', 'intro\nTitre\n'],
    ]
    for (const [nom, base, w, u] of cas) {
      const m = monde({ '.claude/memory/fiche.md': base })
      const U = committer(m.amont, { '.claude/memory/fiche.md': u })
      ecrireTravail(m.principal, '.claude/memory/fiche.md', w)
      const vu = await sync(m.principal)
      assert.equal(vu.etat, 'avance', `${nom} : ${JSON.stringify(vu)}`)
      assert.equal(head(m.principal), U, nom)
      assert.equal(travail(m.principal, '.claude/memory/fiche.md'), w, nom)
      assert.equal(indexe(m.principal, '.claude/memory/fiche.md'), u, nom)
    }
  })

  test('5 suppressions : chez nous × amont modifié → conflit ; × amont supprimé → absent ; amont supprimé × modifié chez nous → conflit', async () => {
    {
      const m = monde({ 'd.md': 'd\n' })
      const U = committer(m.amont, { 'd.md': 'd modifié\n' })
      rmSync(join(m.principal, 'd.md'))
      const vu = await sync(m.principal)
      assert.deepEqual(vu, { etat: 'conflit', chemins: [{ chemin: 'd.md', raison: 'supprimé chez nous, modifié en amont' }], versions: deposes(m, U) })
      assert.deepEqual(lireDepot(deposes(m, U), 'd.md'), { base: 'd\n', amont: 'd modifié\n', locale: null, proposition: 'supprimé chez nous, modifié en amont' })
      assert.equal(head(m.principal), m.B)
      assert.equal(travail(m.principal, 'd.md'), null)
      assert.deepEqual(traces(m.principal), { verrouIndex: false, synchro: false })
    }
    {
      const m = monde({ 'd.md': 'd\n', 'e.md': 'e\n' })
      const U = committer(m.amont, { 'd.md': null })
      rmSync(join(m.principal, 'd.md'))
      const vu = await sync(m.principal)
      assert.equal(vu.etat, 'avance')
      assert.equal(head(m.principal), U)
      assert.equal(travail(m.principal, 'd.md'), null)
      assert.equal(indexe(m.principal, 'd.md'), null)
      assert.deepEqual(stage(m.principal), [])
    }
    {
      const m = monde({ 'd.md': 'd\n' })
      const U = committer(m.amont, { 'd.md': null })
      ecrireTravail(m.principal, 'd.md', 'd local\n')
      const vu = await sync(m.principal)
      assert.deepEqual(vu, { etat: 'conflit', chemins: [{ chemin: 'd.md', raison: 'supprimé en amont, modifié chez nous' }], versions: deposes(m, U) })
      assert.equal(travail(m.principal, 'd.md'), 'd local\n')
      assert.equal(head(m.principal), m.B)
    }
  })

  test('6 vrai conflit : refus nommé, rien appliqué', async () => {
    const m = monde({ 'c.md': 'x\n', 'n.md': 'n\n' })
    const U = committer(m.amont, { 'c.md': 'amont\n', 'n.md': 'n2\n' })
    ecrireTravail(m.principal, 'c.md', 'local\n')
    const vu = await sync(m.principal)
    assert.deepEqual(vu, { etat: 'conflit', chemins: [{ chemin: 'c.md', raison: 'fusion de c.md en conflit' }], versions: deposes(m, U) })
    assert.equal(head(m.principal), m.B)
    assert.equal(travail(m.principal, 'c.md'), 'local\n')
    assert.equal(travail(m.principal, 'n.md'), 'n\n')
    assert.deepEqual(stage(m.principal), [])
    assert.deepEqual(traces(m.principal), { verrouIndex: false, synchro: false })
    assert.deepEqual(lireDepot(deposes(m, U), 'c.md'), {
      base: 'x\n', amont: 'amont\n', locale: 'local\n',
      proposition: '<<<<<<< local\nlocal\n||||||| base\nx\n=======\namont\n>>>>>>> amont\n',
    })
    ecrireTravail(m.principal, 'c.md', 'amont\n')
    assert.equal((await sync(m.principal)).etat, 'avance')
    assert.equal(existsSync(join(m.principal, '.git', 'synchro-conflits')), false)
  })

  test('7 binaire, attribut merge= : conflit', async () => {
    {
      const m = monde({ 'b.bin': '\u0000\u0001\u0002\n' })
      const B = m.B
      const U = committer(m.amont, { 'b.bin': Buffer.from([0, 1, 4, 10]) })
      ecrireTravail(m.principal, 'b.bin', Buffer.from([0, 1, 3, 10]))
      const vu = await sync(m.principal)
      assert.deepEqual(vu, { etat: 'conflit', chemins: [{ chemin: 'b.bin', raison: 'binaire' }], versions: deposes(m, U) })
      assert.equal(lireDepot(deposes(m, U), 'b.bin').proposition, 'binaire')
      assert.equal(head(m.principal), B)
      assert.deepEqual([...readFileSync(join(m.principal, 'b.bin'))], [0, 1, 3, 10])
    }
    {
      const m = monde({ '.gitattributes': '*.txt merge=union\n', 'u.txt': 'a\n' })
      const U = committer(m.amont, { 'u.txt': 'a\namont\n' })
      ecrireTravail(m.principal, 'u.txt', 'a\nlocal\n')
      const vu = await sync(m.principal)
      assert.deepEqual(vu, { etat: 'conflit', chemins: [{ chemin: 'u.txt', raison: 'attribut merge=union' }], versions: deposes(m, U) })
      assert.equal(head(m.principal), m.B)
    }
  })

  for (const pilote of ['imports', 'cles']) test(`attribut merge=${pilote} : la fusion en texte vaut`, async () => {
    const m = monde({ '.gitattributes': `*.ts merge=${pilote}\n`, 'm.ts': 'a\nb\nc\nd\ne\n' })
    const U = committer(m.amont, { 'm.ts': 'a\nb\nc\nd\namont\n' })
    ecrireTravail(m.principal, 'm.ts', 'local\nb\nc\nd\ne\n')
    assert.equal((await sync(m.principal)).etat, 'avance')
    assert.equal(head(m.principal), U)
    assert.equal(travail(m.principal, 'm.ts'), 'local\nb\nc\nd\namont\n')
  })

  test('8 ignoré en collision : collision-ignore ; incertain read-tree -m -u sur un ignoré (2.51) : ÉCRASE', async () => {
    const m = monde({ '.gitignore': '*.log\n', 'a.md': 'a\n' })
    const U = committer(m.amont, { '.gitignore': '', 'x.log': 'amont\n' })
    ecrireTravail(m.principal, 'x.log', 'IGNORÉ LOCAL\n')
    const vu = await sync(m.principal)
    assert.deepEqual(vu, { etat: 'collision-ignore', chemins: ['x.log'] })
    assert.equal(travail(m.principal, 'x.log'), 'IGNORÉ LOCAL\n')
    assert.equal(head(m.principal), m.B)
    exiger(fetchOrigin(depot(m.principal)), 'fetch')
    const transport = join(m.principal, '.git', 'transport-sonde')
    copyFileSync(join(m.principal, '.git', 'index'), transport)
    exiger(rafraichirIndex(depot(m.principal), { index: transport }), 'update-index --refresh')
    const sonde = avancerArbre(depot(m.principal), { index: transport, de: m.B, vers: U })
    assert.ok(reussi(sonde), refusDeGit(sonde))
    assert.equal(travail(m.principal, 'x.log'), 'amont\n')
  })

  test('9 divergent : refus portant git cherry U B (+ et -)', async () => {
    const m = monde({ 'a.md': 'a\n' })
    const equivalent = committer(m.principal, { 'c.md': 'meme\n' }, 'local equivalent')
    const unique = committer(m.principal, { 'l.md': 'local\n' }, 'local unique')
    const U = committer(m.amont, { 'c.md': 'meme\n' }, 'amont equivalent')
    const vu = await sync(m.principal)
    assert.deepEqual(vu, { etat: 'divergent', de: unique, vers: U, cerise: [{ signe: '-', sha: equivalent }, { signe: '+', sha: unique }] })
    assert.equal(head(m.principal), unique)
  })

  test('10 branche étrangère ; opération en cours ; index.lock transitoire (boucle git status réelle) ; index.lock tenu ; origin absent', async (t) => {
    {
      const m = monde({ 'a.md': 'a\n' })
      committer(m.amont, { 'a.md': 'b\n' })
      exiger(poserRef(depot(m.principal), 'refs/heads/autre', m.B), 'branche')
      writeFileSync(join(m.principal, '.git', 'HEAD'), 'ref: refs/heads/autre\n')
      assert.deepEqual(await sync(m.principal), { etat: 'branche-etrangere', branche: 'autre' })
    }
    {
      const m = monde({ 'a.md': 'a\n' })
      committer(m.amont, { 'a.md': 'b\n' })
      writeFileSync(join(m.principal, '.git', 'MERGE_HEAD'), `${m.B}\n`)
      assert.deepEqual(await sync(m.principal), { etat: 'operation-en-cours', operations: ['MERGE_HEAD'] })
      assert.equal(head(m.principal), m.B)
    }
    {
      const m = monde({ 'a.md': 'a\n' })
      const U = committer(m.amont, { 'a.md': 'b\n' })
      ecrireTravail(m.principal, 'a.md', 'a\n')
      const arreter = await boucleGitStatus(m.principal)
      const annonces = []
      let vu
      try {
        vu = await synchroniserEtConsommer({ depuis: m.principal, env: ENV, gestes: { attente: { echeanceMs: 30_000, pasMs: 5 } }, annoncer: (texte) => annonces.push(texte) })
      } finally {
        const passages = await arreter()
        t.diagnostic(`git status concurrents : ${passages} ; index.lock trouvé tenu : ${annonces.length} fois`)
        assert.ok(passages > 0)
      }
      assert.equal(vu.etat, 'avance', JSON.stringify(vu))
      assert.equal(head(m.principal), U)
      assert.equal(travail(m.principal, 'a.md'), 'b\n')
      assert.deepEqual(stage(m.principal), [])
    }
    {
      const m = monde({ 'a.md': 'a\n' })
      committer(m.amont, { 'a.md': 'b\n' })
      writeFileSync(join(m.principal, '.git', 'index.lock'), '')
      const vu = await sync(m.principal, { attente: { echeanceMs: 200, pasMs: 20 } })
      assert.equal(vu.etat, 'operation-en-cours')
      assert.match(vu.raison, /index\.lock': File exists/)
      assert.equal(head(m.principal), m.B)
      assert.ok(existsSync(join(m.principal, '.git', 'index.lock')))
    }
    {
      const m = monde({ 'a.md': 'a\n' })
      exiger(reglerDepot(depot(m.principal), 'remote.origin.url', join(m.principal, 'absent')), 'url')
      const vu = await sync(m.principal)
      assert.equal(vu.etat, 'origin-indisponible')
      assert.equal(head(m.principal), m.B)
    }
  })

  test('11 deux synchronisations concurrentes, deux processus réels : une avance, l’autre mesure a-jour', async (t) => {
    const m = monde({ 'a.md': 'a\n' })
    const U = committer(m.amont, { 'a.md': 'b\n' })
    const { marque, liberation } = barriereDuConsommateur(m.principal)
    const nes = []
    const erreurs = []
    let attente
    let finie = false
    try {
      const vus = await Promise.all([lancerEnParallele(m.principal), lancerEnParallele(m.principal)])
      const erreursLecture = []
      const etats = vus.map((v) => {
        try {
          const etat = JSON.parse(v.stdout)
          const pid = etat?.consommateurs?.pid
          if (estPidDeProcessus(pid)) nes.push(neMesure(pid))
          return etat
        } catch (e) {
          erreursLecture.push(e)
          return null
        }
      })
      if (erreursLecture.length === 1) throw erreursLecture[0]
      if (erreursLecture.length) throw new AggregateError(erreursLecture, 'sorties JSON des synchroniseurs illisibles')
      attente = consommationFinie(m.principal, nes).then(
        () => { finie = true; return { status: 'fulfilled' } },
        (reason) => { finie = true; return { status: 'rejected', reason } },
      )
      const pret = await sousEcheanceAsync({
        attente: { echeanceMs: 30_000, pasMs: 20 },
        essai: () => existsSync(marque) && attendreLibre({ chemin: verrouDuConsommateur(join(m.principal, '.git')) }).etat === 'occupe',
        abouti: (vu) => vu,
      })
      assert.equal(pret, true, 'le consommateur réel tient la fixture et son verrou')
      assert.equal(finie, false, 'le banc attend le consommateur encore retenu par la barrière')
      writeFileSync(liberation, '')
      const reglement = await attente
      if (reglement.status === 'rejected') throw reglement.reason
      assert.deepEqual(vus.map((v) => v.status), [0, 0], JSON.stringify(vus))
      assert.deepEqual(etats.map((v) => v.etat).sort(), ['a-jour', 'avance'])
      assert.equal(head(m.principal), U)
      assert.deepEqual(traces(m.principal), { verrouIndex: false, synchro: false })
      assert.equal(existsSync(join(m.principal, '.git', 'synchro.verrou')), false)
      assert.equal(nes.some(vitEncore), false)
    } catch (e) {
      erreurs.push(e)
    } finally {
      try { writeFileSync(liberation, '') } catch (e) { erreurs.push(e) }
      const reglements = await Promise.allSettled([attente, consommationFinie(m.principal, nes)])
      for (const reglement of reglements) {
        if (reglement.status === 'rejected') erreurs.push(reglement.reason)
        else if (reglement.value?.status === 'rejected') erreurs.push(reglement.value.reason)
      }
    }
    const uniques = [...new Set(erreurs)]
    t.diagnostic(JSON.stringify({ pids: [...new Set(nes.map((ne) => ne?.pid))], vivants: nes.filter(vitEncore).map((ne) => ne?.pid), erreurs: uniques.map((e) => e instanceof Error ? e.message : String(e)) }))
    if (uniques.length === 1) throw uniques[0]
    if (uniques.length) throw new AggregateError(uniques, 'échec du banc et de ses consommateurs')
  })

  test('12 merge.autoStash=true sans effet', async () => {
    const m = monde({ 'm.md': 'titre\n' })
    exiger(reglerDepot(depot(m.principal), 'merge.autoStash', 'true'), 'config')
    const U = committer(m.amont, { 'm.md': 'titre\namont\n' })
    ecrireTravail(m.principal, 'm.md', 'titre\namont\nlocal\n')
    assert.equal((await sync(m.principal)).etat, 'avance')
    assert.equal(head(m.principal), U)
    assert.equal(travail(m.principal, 'm.md'), 'titre\namont\nlocal\n')
    assert.equal(shaDe(depot(m.principal), 'refs/stash'), null)
  })

  test('13 écriture concurrente : sur p (CAS) et sur D\\P (« not uptodate ») ; zéro application', async () => {
    {
      const m = monde({ 'm.md': 'titre\n', 'n.md': 'n\n' })
      committer(m.amont, { 'm.md': 'titre\namont\n', 'n.md': 'n2\n' })
      ecrireTravail(m.principal, 'm.md', 'titre\namont\nlocal\n')
      const vu = await sync(m.principal, { etape: (nom) => { if (nom === 'transaction') ecrireTravail(m.principal, 'm.md', 'tiers\n') } })
      assert.deepEqual(vu, { etat: 'ecriture-concurrente', chemins: ['m.md'] })
      assert.equal(head(m.principal), m.B)
      assert.equal(indexe(m.principal, 'm.md'), 'titre\n')
      assert.equal(travail(m.principal, 'm.md'), 'tiers\n')
      assert.equal(travail(m.principal, 'n.md'), 'n\n')
      assert.deepEqual(stage(m.principal), [])
      assert.deepEqual(traces(m.principal), { verrouIndex: false, synchro: false })
    }
    {
      const m = monde({ 'm.md': 'titre\n', 'n.md': 'n\n' })
      committer(m.amont, { 'm.md': 'titre\namont\n', 'n.md': 'n2\n' })
      ecrireTravail(m.principal, 'm.md', 'titre\namont\nlocal\n')
      const vu = await sync(m.principal, { etape: (nom) => { if (nom === 'travail') ecrireTravail(m.principal, 'n.md', 'n tiers\n') } })
      assert.equal(vu.etat, 'ecriture-concurrente')
      assert.match(vu.raison, /not uptodate/)
      assert.equal(head(m.principal), m.B)
      assert.equal(travail(m.principal, 'm.md'), 'titre\namont\nlocal\n')
      assert.equal(travail(m.principal, 'n.md'), 'n tiers\n')
      assert.equal(indexe(m.principal, 'n.md'), 'n\n')
      assert.deepEqual(traces(m.principal), { verrouIndex: false, synchro: false })
    }
    {
      const m = monde({ 'f.md': 'a\nb\nc\n', 'n.md': 'n\n' })
      committer(m.amont, { 'f.md': 'A\nb\nc\n', 'n.md': 'n2\n' })
      indexer(m.principal, 'f.md', 'a\nb\nC\n')
      ecrireTravail(m.principal, 'f.md', 'a\nb\nC\nw\n')
      const vu = await sync(m.principal, { etape: (nom) => {
        if (nom !== 'travail') return
        assert.equal(travail(m.principal, 'f.md'), 'A\nb\nC\nw\n', 'W′ ≠ W posé avant read-tree')
        ecrireTravail(m.principal, 'n.md', 'n tiers\n')
      } })
      assert.equal(vu.etat, 'ecriture-concurrente')
      assert.match(vu.raison, /not uptodate/)
      assert.equal(head(m.principal), m.B)
      assert.equal(readFileSync(join(m.principal, 'f.md')).toString('hex'), Buffer.from('a\nb\nC\nw\n').toString('hex'), 'W rendu octet pour octet')
      assert.equal(indexe(m.principal, 'f.md'), 'a\nb\nC\n')
      assert.equal(travail(m.principal, 'n.md'), 'n tiers\n')
      assert.deepEqual(stage(m.principal), ['f.md'])
      assert.deepEqual(traces(m.principal), { verrouIndex: false, synchro: false })
    }
  })

  test('revalidation après prepare : HEAD basculé sur une autre branche au même sha → branche-etrangere, autre intacte', async () => {
    const m = monde({ 'a.md': 'a\n' })
    committer(m.amont, { 'a.md': 'b\n' })
    exiger(poserRef(depot(m.principal), 'refs/heads/autre', m.B), 'branche')
    const vu = await sync(m.principal, { etape: (nom) => { if (nom === 'capture') writeFileSync(join(m.principal, '.git', 'HEAD'), 'ref: refs/heads/autre\n') } })
    assert.deepEqual(vu, { etat: 'branche-etrangere', branche: 'autre' })
    assert.equal(shaDe(depot(m.principal), 'refs/heads/autre'), m.B)
    assert.equal(shaDe(depot(m.principal), 'refs/heads/main'), m.B)
    assert.deepEqual(traces(m.principal), { verrouIndex: false, synchro: false })
  })

  test('15 post-merge en échec : `du.json` porte l’échec, le passage suivant rend avance-non-prete, code lu (#2493)', async () => {
    const m = monde({ 'a.md': 'a\n' })
    const U = committer(m.amont, { 'a.md': 'b\n' })
    mkdirSync(join(m.principal, 'hooks-fixture'))
    writeFileSync(join(m.principal, 'hooks-fixture', 'post-merge'), '#!/bin/sh\necho "post-merge $1" >&2\nexit 3\n')
    chmodSync(join(m.principal, 'hooks-fixture', 'post-merge'), 0o755)
    exiger(reglerDepot(depot(m.principal), 'core.hooksPath', 'hooks-fixture'), 'hooksPath')
    const vu = await sync(m.principal)
    assert.equal(vu.etat, 'avance', JSON.stringify(vu))
    assert.equal(head(m.principal), U)
    assert.deepEqual(traces(m.principal), { verrouIndex: false, synchro: false })
    const du = duDe(m.principal)
    assert.deepEqual([du.de, du.vers, du.echec.code, du.echec.pid, du.echec.log], [m.B, U, 3, vu.consommateurs.pid, logDe(m.principal, vu.consommateurs.pid)])
    assert.match(readFileSync(logDe(m.principal, vu.consommateurs.pid), 'utf8'), /post-merge 0/)
    const suivant = await sync(m.principal)
    assert.deepEqual([suivant.etat, suivant.de, suivant.vers, suivant.code, suivant.log], ['avance-non-prete', m.B, U, 3, du.echec.log])
    assert.equal(ligneDeLEtat(suivant), `avancé de ${m.B.slice(0, 9)} à ${U.slice(0, 9)}, post-merge en échec (code 3, ${du.echec.fin}) : ${du.echec.log}`)
    assert.ok(texteDeSession(suivant).endsWith(' — reprise : `npm run ops:synchroniser -- --consommer`'), texteDeSession(suivant))
    writeFileSync(join(m.principal, 'hooks-fixture', 'post-merge'), '#!/bin/sh\necho "post-merge $1" >&2\nexit 0\n')
    const reprise = spawnSync(process.execPath, [SYNCHRONISEUR, '--consommer'], { cwd: m.principal, env: ENV, encoding: 'utf8', timeout: 60_000 })
    assert.equal(reprise.status, 0, `${reprise.error?.message ?? ''} ${reprise.stderr}`)
    assert.equal(duDe(m.principal), null)
    assert.match(readFileSync(logDe(m.principal, reprise.pid), 'utf8'), new RegExp(`post-merge ORIG_HEAD=${m.B.slice(0, 9)} HEAD=${U.slice(0, 9)} — début\\n.+ post-merge — fin, code 0 `))
    assert.deepEqual(await sync(m.principal), { etat: 'a-jour', sha: U })
  })

  test(`15 ter reconstruction DIFFÉRÉE (code ${CODE_DIFFERE}, #2603) : le post-merge rend 0 et sa demande, \`du.json\` gardé SANS échec, la plage due soldée au passage suivant`, async () => {
    const m = monde({ 'a.md': 'a\n' })
    const U = committer(m.amont, { 'a.md': 'b\n' })
    hookReconstruisant(m.principal, CODE_DIFFERE)
    try {
      const vu = await synchroniserPrincipal({ consommateur: SYNCHRONISEUR, depuis: m.principal, env: ENV, gestes: { attente: ATTENTE } })
      assert.equal(vu.etat, 'avance', JSON.stringify(vu))
      const du = await consommationFinie(m.principal, [neMesure(vu.consommateurs.pid)], { solde: false })
      assert.deepEqual([du?.de, du?.vers, du?.echec ?? null], [m.B, U, null], readFileSync(logDe(m.principal, vu.consommateurs.pid), 'utf8'))
      const lignes = readFileSync(logDe(m.principal, vu.consommateurs.pid), 'utf8')
      assert.match(lignes, new RegExp(`reconstruction seq=1 — soldee, code ${CODE_DIFFERE}, journal `))
      assert.match(lignes, /reconstruction différée : plage due laissée au prochain passage/)
      writeFileSync(join(m.principal, 'hooks-fixture', 'post-merge'), '#!/bin/sh\nexit 0\n')
      const reprise = spawnSync(process.execPath, [SYNCHRONISEUR, '--consommer'], { cwd: m.principal, env: ENV, encoding: 'utf8', timeout: 60_000 })
      assert.equal(reprise.status, 0, `${reprise.error?.message ?? ''} ${reprise.stderr}`)
      assert.equal(duDe(m.principal), null)
    } finally {
      assert.deepEqual(await reconstructionsFinies(m.principal), [])
    }
  })

  test('#2629 : la CLI solde la plage quand la source se stabilise au rejeu', async () => {
    const { principal, B, U, cible, passer, etatDeLaReconstruction } = bancSourceModifiee('une fois')
    try {
      const { vu, du } = await passer()
      assert.deepEqual([vu.etat, vu.de, vu.vers, du], ['avance', B, U, null])
      const { demandes, soldees, dernier, conflitsDeSource } = etatDeLaReconstruction()
      assert.deepEqual([demandes, soldees, dernier.code, conflitsDeSource], [1, 1, 0, null])
      assert.equal(readFileSync(join(principal, cible), 'utf8'), 'initiale\nchangement\n')
      assert.match(readFileSync(dernier.log, 'utf8'), /source modifiée pendant la passe, rejeu 1\//)
    } finally {
      assert.deepEqual(await reconstructionsFinies(principal), [])
    }
  })

  test('#2629 : la CLI borne la récidive 79, rend le diagnostic et conserve le travail pour une reprise', async () => {
    const { principal, B, U, cible, cli, passer, etatDeLaReconstruction } = bancSourceModifiee('toujours')
    try {
      const premier = await passer({ solde: false })
      assert.deepEqual([premier.vu.etat, premier.du?.de, premier.du?.vers, premier.du?.echec], ['avance', B, U, null])
      const premierEtat = etatDeLaReconstruction()
      assert.deepEqual([premierEtat.demandes, premierEtat.dernier.code, premierEtat.dernier.sourceModifieePersistante], [1, CODE_SOURCE_MODIFIEE, undefined])

      const second = await passer({ solde: false })
      const cause = 'source modifiée à répétition : g/reconstruire.mjs — source de parent modifiée : source.txt'
      const dernier = etatDeLaReconstruction().dernier
      assert.deepEqual([second.vu.etat, second.du?.de, second.du?.vers, second.du?.du], ['a-jour', B, U, premier.du.du])
      assert.deepEqual([dernier.seq, second.du?.echec?.code, second.du?.echec?.raison, second.du?.echec?.log], [2, CODE_SOURCE_MODIFIEE, cause, dernier.log])
      for (const log of [premierEtat.dernier.log, dernier.log]) {
        assert.equal((readFileSync(log, 'utf8').match(/passe seq=\d+ — début/g) ?? []).length, REJEUX_SUR_SOURCE_MODIFIEE + 1)
      }

      const troisieme = cli('--json')
      assert.equal(troisieme.status, 1, troisieme.stderr)
      const echec = JSON.parse(troisieme.stdout)
      assert.deepEqual([echec.etat, echec.de, echec.vers, echec.code, echec.log], ['avance-non-prete', B, U, CODE_SOURCE_MODIFIEE, dernier.log])
      assert.ok(echec.texte.includes(cause), echec.texte)
      assert.ok(echec.texte.endsWith(' — reprise : `npm run ops:synchroniser -- --consommer`'), echec.texte)
      const mesure = JSON.parse(cli('--mesurer', '--json').stdout)
      assert.equal(mesure.consommateurs.raison, cause)
      assert.ok(mesure.ligne.includes(cause), mesure.ligne)
      assert.equal(etatDeLaReconstruction().demandes, 2, 'le passage suivant ne crée pas de demande')
      assert.deepEqual(duDe(principal), second.du, 'la plage et son diagnostic restent dus')

      ecrireTravail(principal, 'mode.txt', 'stable')
      const reprise = cli('--consommer')
      assert.equal(reprise.status, 0, reprise.stderr)
      assert.equal(duDe(principal), null)
      const apresReprise = etatDeLaReconstruction()
      assert.deepEqual([apresReprise.demandes, apresReprise.soldees, apresReprise.dernier.code, apresReprise.conflitsDeSource], [3, 3, 0, null])
      assert.equal(readFileSync(join(principal, cible), 'utf8'), 'initiale\n' + 'changement\n'.repeat(2 * (REJEUX_SUR_SOURCE_MODIFIEE + 1)))
    } finally {
      assert.deepEqual(await reconstructionsFinies(principal), [])
    }
  })

  test('(g) #2603 : sans ligne `seq=`, le verdict est le code SYNCHRONE du hook, jamais un `dernier` antérieur ; avec `seq=` et une passe rouge, `echec` porte SON code et SON journal', async () => {
    const m = monde({ 'a.md': 'a\n' })
    const U = committer(m.amont, { 'a.md': 'b\n' })
    demanderLaReconstruction(m.principal, { detacher: () => 2 ** 22 + 1 })
    servirLesDemandes({ racine: m.principal, passe: () => 3 })
    hookDeFixture(m.principal, 'exit 0\n')
    const premier = await sync(m.principal)
    assert.deepEqual([premier.etat, premier.de, premier.vers], ['avance', m.B, U])
    assert.equal(duDe(m.principal), null, 'un `dernier` rouge antérieur ne fait pas le verdict d’un hook sans demande')
    const U2 = committer(m.amont, { 'a.md': 'c\n' })
    rmSync(join(m.principal, 'hooks-fixture'), { recursive: true, force: true })
    hookReconstruisant(m.principal, 3)
    try {
      const vu = await synchroniserPrincipal({ consommateur: SYNCHRONISEUR, depuis: m.principal, env: ENV, gestes: { attente: ATTENTE } })
      assert.equal(vu.etat, 'avance', JSON.stringify(vu))
      const du = await consommationFinie(m.principal, [neMesure(vu.consommateurs.pid)])
      assert.deepEqual([du?.de, du?.vers, du?.echec?.code], [U, U2, 3], JSON.stringify(du))
      const { logs } = cheminsDeLaReconstruction(m.principal)
      assert.equal(resolve(dirname(du.echec.log)), resolve(logs), du.echec.log)
      assert.notEqual(du.echec.log, logDe(m.principal, vu.consommateurs.pid))
      assert.match(readFileSync(du.echec.log, 'utf8'), /passe seq=2 — fin, code 3/)
    } finally {
      assert.deepEqual(await reconstructionsFinies(m.principal), [])
    }
  })

  test('15 bis post-merge présent mais non exécutable : avance-non-prete, jamais avance', async () => {
    const m = monde({ 'a.md': 'a\n' })
    const U = committer(m.amont, { 'a.md': 'b\n' })
    mkdirSync(join(m.principal, 'hooks-fixture'))
    const hook = join(m.principal, 'hooks-fixture', 'post-merge')
    writeFileSync(hook, 'echo "post-merge $1" >&2\nexit 0\n')
    chmodSync(hook, 0o644)
    exiger(reglerDepot(depot(m.principal), 'core.hooksPath', 'hooks-fixture'), 'hooksPath')
    const union = lancerHook(depot(m.principal), 'post-merge', ['0'])
    const brut = (union.disponible ? (union.absent ? union.diagnostic : union.valeur) : union.diagnostic)?.status ?? null
    const premier = await sync(m.principal)
    const vu = process.platform === 'win32' ? await sync(m.principal) : premier
    assert.equal(vu.etat, 'avance-non-prete', JSON.stringify(vu))
    assert.equal(head(m.principal), U)
    assert.deepEqual(traces(m.principal), { verrouIndex: false, synchro: false })
    if (process.platform === 'win32') {
      assert.equal(brut, 1, 'win32 : git lance le hook sans #! et sort en 1')
      assert.equal(premier.etat, 'avance')
      assert.equal(vu.code, 1)
      assert.equal(vu.log, logDe(m.principal, premier.consommateurs.pid))
      assert.match(readFileSync(logDe(m.principal, premier.consommateurs.pid), 'utf8'), /cannot spawn/)
    } else {
      assert.equal(brut, 0, 'POSIX : git ignore le hook non exécutable et rend 0')
      assert.equal(vu.code, null)
      assert.equal(realpathSync(vu.hookIgnore), realpathSync(hook))
    }
  })

  test('configurationClientChangee : chemins B..U de configuration client', async () => {
    const m = monde({ 'a.md': 'a\n' })
    committer(m.amont, { '.claude/settings.json': '{}\n', '.claude/skills/harnais/x.ts': 'x\n', 'b.md': 'b\n' })
    const vu = await sync(m.principal)
    assert.deepEqual(vu.configurationClientChangee, ['.claude/settings.json', '.claude/skills/harnais/x.ts'])
  })

  test('git muet avant toute application : git-indisponible, verrous libérés, rien appliqué', async () => {
    const m = monde({ 'm.md': 'titre\n' })
    committer(m.amont, { 'm.md': 'titre\namont\n' })
    const env = { ...ENV, ...envGitFeint([{ si: ['diff-tree'], status: 128, stderr: 'fatal: feinte diff-tree' }]) }
    const vu = await synchroniserPrincipal({ depuis: m.principal, env, gestes: { attente: ATTENTE } })
    assert.equal(vu.etat, 'git-indisponible')
    assert.match(vu.raison, /feinte diff-tree/)
    assert.equal('journal' in vu, false)
    assert.equal(head(m.principal), m.B)
    assert.deepEqual(traces(m.principal), { verrouIndex: false, synchro: false })
    assert.equal(existsSync(join(m.principal, '.git', 'synchro.verrou')), false)
  })

  test('git muet après l’avance : git-indisponible portant le journal, puis la reprise conclut', async () => {
    const m = monde({ 'm.md': 'titre\n' })
    const U = committer(m.amont, { 'm.md': 'titre\namont\n' })
    const env = { ...ENV, ...envGitFeint([{ si: ['update-ref', 'ORIG_HEAD'], status: 1, stderr: 'fatal: feinte ORIG_HEAD' }]) }
    const vu = await synchroniserPrincipal({ depuis: m.principal, env, gestes: { attente: ATTENTE } })
    assert.equal(vu.etat, 'git-indisponible')
    assert.match(vu.raison, /feinte ORIG_HEAD/)
    assert.ok(existsSync(vu.journal))
    assert.equal(head(m.principal), U)
    assert.equal(traces(m.principal).verrouIndex, true)
    assert.equal((await sync(m.principal)).etat, 'avance')
    assert.equal(shaDe(depot(m.principal), 'ORIG_HEAD'), m.B)
    assert.deepEqual(traces(m.principal), { verrouIndex: false, synchro: false })
  })

  test('annonces espacées : une seule annonce par verrou tenu sous l’intervalle', async () => {
    const m = monde({ 'a.md': 'a\n' })
    committer(m.amont, { 'a.md': 'b\n' })
    writeFileSync(join(m.principal, '.git', 'index.lock'), '')
    const annonces = []
    let maintenant = Date.now()
    const horloge = () => maintenant
    const avancer = setInterval(() => { maintenant += 20 }, 20)
    const liberer = setTimeout(() => rmSync(join(m.principal, '.git', 'index.lock')), 400)
    let vu
    try {
      vu = await synchroniserEtConsommer({ depuis: m.principal, env: ENV, horloge, gestes: { attente: { echeanceMs: 3_000, pasMs: 20 } }, annoncer: (t) => annonces.push(t) })
    } finally {
      clearInterval(avancer)
      clearTimeout(liberer)
    }
    assert.equal(vu.etat, 'avance', JSON.stringify(vu))
    assert.equal(annonces.length, 1)
    const date = new Date(Date.now() - 42_000).toISOString()
    writeFileSync(join(m.principal, '.git', 'synchro.verrou'), JSON.stringify({ pid: 999_999, commande: 'ops:synchroniser', date }))
    const occupe = await synchroniserEtConsommer({ depuis: m.principal, env: ENV, gestes: { attente: { echeanceMs: 400, pasMs: 20 }, estVivant: () => true }, annoncer: (t) => annonces.push(t) })
    assert.equal(occupe.etat, 'occupe')
    assert.ok(occupe.ageS >= 42, String(occupe.ageS))
    assert.equal(annonces.length, 2)
    assert.match(annonces[1], new RegExp(`^\\[synchroniser\\] verrou tenu par le PID 999999 depuis ${date} \\(4\\d s\\)$`))
    assert.equal(ligneDeLEtat(occupe), `occupé : verrou tenu par le PID 999999 depuis ${date} (1 min, ops:synchroniser)`)
  })

  test('borne d’âge : un tenant VIVANT de `synchro.verrou` plus vieux que sa borne est repris (#2493)', async () => {
    const m = monde({ 'a.md': 'a\n' })
    const U = committer(m.amont, { 'a.md': 'b\n' })
    writeFileSync(join(m.principal, '.git', 'synchro.verrou'), JSON.stringify({ pid: process.pid, commande: 'ops:synchroniser', date: '2026-01-01T00:00:00.000Z' }))
    const vu = await sync(m.principal, { attente: { echeanceMs: 400, pasMs: 20 } })
    assert.equal(vu.etat, 'avance', JSON.stringify(vu))
    assert.equal(head(m.principal), U)
  })

  test('borne d’âge du CONSOMMATEUR (#2493) : son verrou et `synchro.verrou` tenus par un VIVANT plus vieux que leur borne sont repris', async () => {
    const m = monde({ 'a.md': 'a\n' })
    const commun = join(m.principal, '.git')
    const vieux = JSON.stringify({ pid: process.pid, commande: 'ops:synchroniser --consommer', date: '2026-01-01T00:00:00.000Z' })
    const log = join(commun, 'synchro-consommateurs', `${process.pid}.log`)
    writeFileSync(verrouDuConsommateur(commun), vieux)
    assert.equal(await consommerLaPlage({ depuis: m.principal, env: ENV }), 0)
    assert.match(readFileSync(log, 'utf8'), /verrou orphelin repris : synchro-consommateurs\.verrou \(PID \d+ depuis 2026-01-01T00:00:00\.000Z, âge > borne\)/)
    const du = join(commun, 'synchro-consommateurs', 'du.json')
    writeFileSync(du, JSON.stringify({ de: m.B, vers: m.B, du: '2026-01-01T00:00:00.000Z', echec: null }))
    writeFileSync(join(commun, 'synchro.verrou'), vieux)
    assert.equal(await consommerLaPlage({ depuis: m.principal, env: ENV, attente: { echeanceMs: 200, pasMs: 20 } }), 0)
    assert.doesNotMatch(readFileSync(log, 'utf8'), /verrou de synchronisation tenu/)
    assert.equal(existsSync(du), false, 'la plage se solde sous `synchro.verrou` repris')
  })

  test('17 appel depuis un WT : le principal avance, HEAD du WT inchangé', async () => {
    const m = monde({ 'a.md': 'a\n' })
    const U = committer(m.amont, { 'a.md': 'b\n' })
    const wt = join(m.principal, '.wt-x')
    exiger(ajouterWorktree(depot(m.principal), { chemin: wt, branche: 'chantier/x', depuis: 'HEAD' }), 'worktree')
    const vu = await sync(wt, {}, m.principal)
    assert.equal(vu.etat, 'avance')
    assert.equal(head(m.principal), U)
    assert.equal(head(wt), m.B)
    assert.equal(brancheDe(depot(wt)), 'chantier/x')
  })
})

test('#2491 mesure du principal : les deux dépôts Git consomment le sommeil injecté', async (t) => {
  const { default: cp } = await import('node:child_process')
  const { syncBuiltinESMExports } = await import('node:module')
  const { BACKOFFS_MS, STATUS_DLL_INIT_FAILED } = await import('../guards/lib/spawnResilient.mjs')
  const m = monde({ 'a.md': 'a\n' })
  const original = cp.spawnSync
  const rejoues = new Set()
  const attentes = []
  const mesure = t.mock.method(cp, 'spawnSync', (executable, args, options) => {
    const cible = executable === 'git' && (args.includes('--git-common-dir') ? 'racine' : args.includes('--git-path') ? 'principal' : null)
    if (cible && !rejoues.has(cible)) {
      rejoues.add(cible)
      return { status: STATUS_DLL_INIT_FAILED, stdout: '', stderr: '' }
    }
    return original(executable, args, options)
  })
  syncBuiltinESMExports()
  try {
    const vu = mesurerPrincipal({ depuis: m.principal, visee: m.B, env: ENV, dormir: (ms) => attentes.push(ms) })
    assert.equal(vu.etat, 'a-jour')
    assert.deepEqual([...rejoues], ['racine', 'principal'])
    assert.deepEqual(attentes, [BACKOFFS_MS[0], BACKOFFS_MS[0]])
  } finally { mesure.mock.restore(); syncBuiltinESMExports() }
})
