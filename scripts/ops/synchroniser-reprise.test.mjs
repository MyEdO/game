/** La synchronisation interrompue ou différée : mort à chaque étape, post-merge en fond, PID recyclé. */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { appendFileSync, copyFileSync, existsSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { basename, join, resolve } from 'node:path'
import { describe, test } from 'node:test'
import { fetchOrigin, poserRef } from '../guards/lib/git/ecriture.mjs'
import { shaDe } from '../guards/lib/git/histoire.mjs'
import { ETAPES, ligneDeLEtat, mesurerPrincipal, synchroniserPrincipal, texteDeSession } from './synchroniser.mjs'
import { verrouDuConsommateur } from './consommateurs-dus.mjs'
import { renommerResilient } from '../guards/lib/renommageResilient.mjs'
import { naissanceDuTenant, sousEcheanceAsync } from '../test/verrou.mjs'
import { estPidVivantDepuis } from '../guards/lib/pid.mjs'
import { IDENTITE_MESUREE } from '../test/identiteMesuree.mjs'
import {
  ATTENTE,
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
  indexe,
  indexer,
  logDe,
  monde,
  neMesure,
  SCRIPT_ENFANT,
  stage,
  sync,
  SYNCHRONISEUR,
  traces,
  travail,
} from './synchroniser.testkit.mjs'

/** Un processus synchroniseur réel sur `principal`, tué après l'étape `arret` ; borné à 60 s. */
const lancer = (principal, arret = '') => spawnSync(process.execPath, [SCRIPT_ENFANT, principal, arret], { env: ENV, encoding: 'utf8', timeout: 60_000 })

/**
 * Les verrous de refs du `update-ref --stdin` détaché d'un synchroniseur mort, attendus ABSENTS avant qu'un
 * test pose un verrou tiers au même chemin : son abandon sur EOF supprime ces chemins (#2187 commentaire
 * 6029118597, rouge CI 37557960806). Borné à 10 s.
 */
async function attendreAbandonDuMort(principal) {
  const verrous = [join(principal, '.git', 'HEAD.lock'), join(principal, '.git', 'refs', 'heads', 'main.lock')]
  const tenus = await sousEcheanceAsync({ attente: { echeanceMs: 10_000, pasMs: 20 }, essai: () => verrous.filter(existsSync), abouti: (vus) => !vus.length })
  assert.deepEqual(tenus, [], 'verrous de refs du mort toujours tenus')
}

describe('14 mort réelle à chaque étape 4 à 10, puis reprise par un processus NEUF', () => {
  for (const arret of ETAPES) {
    test(`mort après « ${arret} »`, async () => {
      const m = monde({ 'm.md': 'titre\n', 'f.md': 'a\nb\nc\n', 'n.md': 'n\n' })
      const U = committer(m.amont, { 'm.md': 'titre\namont\n', 'f.md': 'A\nb\nc\n', 'n.md': 'n2\n', 'neuf.md': 'neuf\n' })
      ecrireTravail(m.principal, 'm.md', 'titre\namont\nlocal\n')
      indexer(m.principal, 'f.md', 'a\nb\nC\n')
      ecrireTravail(m.principal, 'f.md', 'a\nb\nC\nw\n')
      const mort = lancer(m.principal, arret)
      assert.notEqual(mort.status, 0, `le processus devait mourir : ${mort.stdout} ${mort.stderr}`)
      assert.equal(mort.stdout, '')
      const reprise = lancer(m.principal)
      assert.equal(reprise.status, 0, reprise.stderr)
      const vu = JSON.parse(reprise.stdout)
      assert.equal(await consommationFinie(m.principal, [neMesure(vu.consommateurs?.pid)]), null, 'la plage due finit consommée')
      assert.equal(vu.etat, ETAPES.indexOf(arret) < ETAPES.indexOf('liberation') ? 'avance' : 'a-jour', reprise.stdout)
      assert.equal(head(m.principal), U)
      assert.equal(shaDe(depot(m.principal), 'ORIG_HEAD'), m.B)
      assert.equal(travail(m.principal, 'm.md'), 'titre\namont\nlocal\n')
      assert.equal(indexe(m.principal, 'm.md'), 'titre\namont\n')
      assert.equal(indexe(m.principal, 'f.md'), 'A\nb\nC\n')
      assert.equal(travail(m.principal, 'f.md'), 'A\nb\nC\nw\n')
      assert.equal(travail(m.principal, 'n.md'), 'n2\n')
      assert.equal(travail(m.principal, 'neuf.md'), 'neuf\n')
      assert.deepEqual(stage(m.principal), ['f.md'])
      assert.deepEqual(traces(m.principal), { verrouIndex: false, synchro: false })
    })
  }

  test('main.lock périmé sans jeton → reprise-impossible, verrou nommé et conservé', async () => {
    const m = monde({ 'm.md': 'titre\n' })
    committer(m.amont, { 'm.md': 'titre\namont\n' })
    ecrireTravail(m.principal, 'm.md', 'titre\namont\nlocal\n')
    assert.notEqual(lancer(m.principal, 'travail').status, 0)
    await attendreAbandonDuMort(m.principal)
    const perime = join(m.principal, '.git', 'refs', 'heads', 'main.lock')
    writeFileSync(perime, `${m.B}\n`)
    const vu = await sync(m.principal, { attente: { echeanceMs: 300, pasMs: 20 } })
    assert.equal(vu.etat, 'reprise-impossible')
    const verrouIndex = join(m.principal, '.git', 'index.lock')
    assert.deepEqual(vu.verrous, [perime, verrouIndex], 'index.lock du mort, repris, nommé')
    assert.ok(existsSync(perime))
    assert.ok(existsSync(verrouIndex))
    assert.equal(head(m.principal), m.B)
    assert.ok(existsSync(vu.journal))
  })

  test('reprise-impossible sur un index.lock créé par CETTE reprise : libéré, non nommé', async () => {
    const m = monde({ 'm.md': 'titre\n' })
    committer(m.amont, { 'm.md': 'titre\namont\n' })
    ecrireTravail(m.principal, 'm.md', 'titre\namont\nlocal\n')
    assert.notEqual(lancer(m.principal, 'travail').status, 0)
    await attendreAbandonDuMort(m.principal)
    const verrouIndex = join(m.principal, '.git', 'index.lock')
    rmSync(verrouIndex)
    const perime = join(m.principal, '.git', 'refs', 'heads', 'main.lock')
    writeFileSync(perime, `${m.B}\n`)
    const vu = await sync(m.principal, { attente: { echeanceMs: 300, pasMs: 20 } })
    assert.equal(vu.etat, 'reprise-impossible')
    assert.deepEqual(vu.verrous, [perime])
    assert.equal(existsSync(verrouIndex), false)
    assert.ok(existsSync(vu.journal))
  })

  test('reprise dont la transaction de refs est refusée (HEAD.lock tiers) : interrompu, journal intact, puis avance', async () => {
    const m = monde({ 'm.md': 'titre\n', 'n.md': 'n\n' })
    const U = committer(m.amont, { 'm.md': 'titre\namont\n', 'n.md': 'n2\n' })
    ecrireTravail(m.principal, 'm.md', 'titre\namont\nlocal\n')
    assert.notEqual(lancer(m.principal, 'travail').status, 0)
    const dossier = join(m.principal, '.git', 'synchro', U)
    const journalAvant = readFileSync(join(dossier, 'journal.json'), 'utf8')
    const tiers = join(m.principal, '.git', 'HEAD.lock')
    const vu = await sync(m.principal, { etape: (nom) => { if (nom === 'reprise') writeFileSync(tiers, `${m.B}\n`) } })
    assert.equal(vu.etat, 'interrompu', JSON.stringify(vu))
    assert.equal(vu.refus.etat, 'operation-en-cours')
    assert.equal(vu.journal, join(dossier, 'journal.json'))
    assert.equal(readFileSync(vu.journal, 'utf8'), journalAvant)
    assert.deepEqual(vu.verrous, [join(m.principal, '.git', 'index.lock')])
    assert.ok(existsSync(vu.verrous[0]))
    assert.equal(head(m.principal), m.B)
    assert.equal(travail(m.principal, 'm.md'), 'titre\namont\nlocal\n')
    assert.equal(travail(m.principal, 'n.md'), 'n\n')
    rmSync(tiers)
    const repris = await sync(m.principal)
    assert.equal(repris.etat, 'avance', JSON.stringify(repris))
    assert.equal(head(m.principal), U)
    assert.equal(travail(m.principal, 'm.md'), 'titre\namont\nlocal\n')
    assert.equal(indexe(m.principal, 'n.md'), 'n2\n')
    assert.deepEqual(stage(m.principal), [])
    assert.deepEqual(traces(m.principal), { verrouIndex: false, synchro: false })
  })

  test('exception hors git après la prise d’index.lock : interrompu, journal et verrou nommés, puis la reprise conclut', async () => {
    const m = monde({ 'm.md': 'titre\n', 'n.md': 'n\n' })
    const U = committer(m.amont, { 'm.md': 'titre\namont\n', 'n.md': 'n2\n' })
    ecrireTravail(m.principal, 'm.md', 'titre\namont\nlocal\n')
    const vu = await sync(m.principal, { etape: (nom) => { if (nom === 'arbre') throw new Error('feinte après read-tree') } })
    assert.equal(vu.etat, 'interrompu')
    assert.match(vu.raison, /feinte après read-tree/)
    assert.ok(existsSync(vu.journal))
    assert.deepEqual(vu.verrous, [join(m.principal, '.git', 'index.lock')])
    assert.equal(head(m.principal), m.B)
    assert.equal(existsSync(join(m.principal, '.git', 'HEAD.lock')), false)
    const repris = await sync(m.principal)
    assert.equal(repris.etat, 'avance', JSON.stringify(repris))
    assert.equal(head(m.principal), U)
    assert.equal(travail(m.principal, 'm.md'), 'titre\namont\nlocal\n')
    assert.equal(travail(m.principal, 'n.md'), 'n2\n')
    assert.deepEqual(traces(m.principal), { verrouIndex: false, synchro: false })
  })
})

/** `scripts/` de CET arbre posé dans le principal `racine` (jonction, exclue de git) : le consommateur
 *  qu'y lance la CLI est `<principal>/scripts/ops/synchroniser.mjs`. */
function scriptsDansLePrincipal(racine) {
  symlinkSync(resolve(import.meta.dirname, '..'), join(racine, 'scripts'), 'junction')
  appendFileSync(join(racine, '.git', 'info', 'exclude'), '/scripts\n')
}

describe('#2493 T1 : le post-merge court en fond, la synchronisation rend la main', () => {
  test('la CLI réelle rend `avance` AVANT la fin du post-merge, le consommateur nommé le joue puis solde la plage ; une 2ᵉ avance pendant lui est rejouée de B', async () => {
    const m = monde({ 'a.md': 'a\n' })
    const U = committer(m.amont, { 'a.md': 'b\n' })
    const { marque, liberation } = barriereDuConsommateur(m.principal)
    scriptsDansLePrincipal(m.principal)
    let P
    let consommateur = null
    try {
      const cli = spawnSync(process.execPath, [join(m.principal, 'scripts', 'ops', 'synchroniser.mjs'), '--json'], { cwd: m.principal, env: ENV, encoding: 'utf8', timeout: 10_000 })
      assert.equal(cli.status, 0, `${cli.error?.message ?? ''} ${cli.stderr}`)
      const vu = JSON.parse(cli.stdout)
      P = vu.consommateurs.pid
      consommateur = neMesure(P)
      const L = vu.consommateurs.log
      assert.deepEqual([vu.etat, vu.de, vu.vers, vu.consommateurs.etat], ['avance', m.B, U, 'en-cours'])
      assert.equal(L, logDe(m.principal, P))
      const [B9, U9] = [m.B.slice(0, 9), U.slice(0, 9)]
      assert.ok(vu.texte.startsWith(`[synchroniser] principal avancé de ${B9} à ${U9} ; post-merge ${B9}..${U9} en fond : PID ${P} depuis `), vu.texte)
      assert.ok(vu.texte.endsWith(`issue : ${L}`), vu.texte)
      assert.equal(head(m.principal), U)
      for (const trace of ['synchro', 'index.lock', 'synchro.verrou']) assert.equal(existsSync(join(m.principal, '.git', trace)), false, trace)
      const tenant = await sousEcheanceAsync({
        attente: { echeanceMs: 10_000, pasMs: 20 }, abouti: (t) => t?.pid === P,
        essai: () => { try { return existsSync(marque) ? JSON.parse(readFileSync(verrouDuConsommateur(join(m.principal, '.git')), 'utf8')) : null } catch { return null } },
      })
      assert.equal(tenant?.pid, P, 'le consommateur tient son verrou')
      assert.equal(Number.isFinite(tenant.creation), true, 'le consommateur écrit sa naissance à son verrou')
      assert.equal(estPidVivantDepuis(P, naissanceDuTenant(tenant), IDENTITE_MESUREE), true)
      const U2 = committer(m.amont, { 'a.md': 'c\n' })
      const seconde = await synchroniserPrincipal({ depuis: m.principal, env: ENV, consommateur: SYNCHRONISEUR, gestes: { attente: ATTENTE } })
      assert.deepEqual([seconde.etat, seconde.de, seconde.vers, seconde.consommateurs.pid, seconde.consommateurs.de], ['avance', U, U2, P, m.B])
      assert.equal(estPidVivantDepuis(P, naissanceDuTenant(tenant), IDENTITE_MESUREE), true)
      assert.equal(existsSync(liberation), false)
      writeFileSync(liberation, '')
      assert.equal(await consommationFinie(m.principal, [consommateur]), null)
      const lignes = readFileSync(logDe(m.principal, P), 'utf8')
      assert.deepEqual(lignes.match(/post-merge ORIG_HEAD=\w+ HEAD=\w+ — début/g), [
        `post-merge ORIG_HEAD=${B9} HEAD=${U9} — début`, `post-merge ORIG_HEAD=${B9} HEAD=${U2.slice(0, 9)} — début`,
      ])
      assert.match(lignes, /post-merge 0/)
      assert.match(lignes, /— fin, code 0 \(\d+\.\d s\)/)
      assert.equal(shaDe(depot(m.principal), 'ORIG_HEAD'), m.B)
    } finally {
      writeFileSync(liberation, '')
      await consommationFinie(m.principal, [consommateur])
    }
  })

  test('mort réelle après « commit » : la mesure dit `interrompu` et ses verrous orphelins ; le passage suivant les NOMME, reprend PUIS avance jusqu’à U2, et lance UN consommateur après son dernier commit', async () => {
    const m = monde({ 'a.md': 'a\n' })
    const U = committer(m.amont, { 'a.md': 'b\n' })
    const tue = lancer(m.principal, 'commit')
    assert.notEqual(tue.status, 0)
    const mort = tue.pid
    const mesure = mesurerPrincipal({ depuis: m.principal, visee: U, env: ENV })
    assert.deepEqual([mesure.etat, mesure.mesure, mesure.etape, mesure.de, mesure.vers, mesure.head, mesure.consommateurs?.etat], ['interrompu', true, 'avance', m.B, U, U, 'du'])
    const orphelins = (etat) => etat.orphelins.map((o) => [basename(o.verrou), o.pid, o.preuve])
    assert.deepEqual(orphelins(mesure), [['index.lock', mort, 'jeton du journal'], ['synchro.verrou', mort, 'PID mort'], ['outillage.verrou', mort, 'PID mort']])
    assert.match(ligneDeLEtat(mesure), new RegExp(`^interrompu : avance \\w{9}\\.\\.\\w{9} entamée \\(étape avance\\), HEAD \\w{9} — reprise due \\(journal .+journal\\.json\\) ; verrous orphelins à reprendre : index\\.lock \\(PID ${mort} mort depuis \\S+, jeton du journal\\), synchro\\.verrou \\(PID ${mort} mort depuis \\S+, PID mort\\), outillage\\.verrou \\(PID ${mort} mort depuis \\S+, PID mort\\)`))
    const ecrit = readFileSync(mesure.journal, 'utf8')
    assert.equal(Number.isFinite(JSON.parse(ecrit).creation), true, 'le synchroniseur écrit sa naissance au journal')
    const synchro = join(m.principal, '.git', 'synchro.verrou')
    const tenantEcrit = readFileSync(synchro, 'utf8')
    /** Les verrous du PID courant, né à `creation` au journal et à `synchro.verrou`, que la mesure sous `identite` dit orphelins. */
    const orphelinsNes = (creation, identite) => {
      writeFileSync(mesure.journal, JSON.stringify({ ...JSON.parse(ecrit), pid: process.pid, creation }))
      writeFileSync(synchro, JSON.stringify({ ...JSON.parse(tenantEcrit), pid: process.pid, creation }))
      return (mesurerPrincipal({ depuis: m.principal, visee: U, env: ENV, ...(identite ? { identite } : {}) }).orphelins ?? [])
        .map((o) => [basename(o.verrou), o.pid, o.preuve]).filter(([, pid]) => pid === process.pid).map(([verrou, , preuve]) => [verrou, preuve])
    }
    const reutilise = [['index.lock', 'jeton du journal'], ['synchro.verrou', 'PID mort']]
    assert.deepEqual(orphelinsNes(performance.timeOrigin - 3_600_000), reutilise, 'PID vivant né après la naissance du journal : réutilisé, donc mort')
    assert.deepEqual(orphelinsNes(performance.timeOrigin), [], 'même naissance : vivant')
    const feinte = { lireCreation: () => 1_000, toleranceMs: 0 }
    assert.deepEqual(orphelinsNes(500, feinte), reutilise, 'l’identité INJECTÉE juge le journal et les verrous')
    assert.deepEqual(orphelinsNes(1_000, feinte), [], 'l’identité injectée, même naissance : vivant')
    writeFileSync(mesure.journal, ecrit)
    writeFileSync(synchro, tenantEcrit)
    const U2 = committer(m.amont, { 'a.md': 'c\n' })
    const etapes = []
    const vu = await sync(m.principal, { etape: (nom) => { etapes.push(nom) } })
    assert.deepEqual([vu.etat, vu.de, vu.vers, vu.reprise], ['avance', m.B, U2, { de: m.B, vers: U }])
    assert.deepEqual(orphelins(vu), [['synchro.verrou', mort, 'PID mort'], ['index.lock', mort, 'jeton du journal'], ['outillage.verrou', mort, 'PID mort']])
    assert.match(ligneDeLEtat(vu), new RegExp(`^avancé de ${m.B.slice(0, 9)} à ${U2.slice(0, 9)} \\(reprise de ${m.B.slice(0, 9)}\\.\\.${U.slice(0, 9)}\\) ; verrous orphelins repris : synchro\\.verrou \\(PID ${mort} mort depuis \\S+, PID mort\\), index\\.lock \\(PID ${mort} mort depuis \\S+, jeton du journal\\), outillage\\.verrou \\(PID ${mort} mort depuis \\S+, PID mort\\) ; post-merge `), ligneDeLEtat(vu))
    assert.deepEqual(etapes, ['commit', 'liberation', 'capture', 'transaction', 'travail', 'arbre', 'index', 'commit', 'liberation', 'consommateurs'])
    assert.deepEqual(readdirSync(join(m.principal, '.git', 'synchro-consommateurs')).filter((f) => f.endsWith('.log')), [`${vu.consommateurs.pid}.log`])
    assert.equal(head(m.principal), U2)
    assert.equal(mesurerPrincipal({ depuis: m.principal, env: ENV }).etat, 'a-jour')
  })

  test('mort réelle après « commit », amont RÉÉCRIT : la reprise conclue puis le refus `divergent` portent UN consommateur, la plage soldée', async () => {
    const m = monde({ 'a.md': 'a\n' })
    const U = committer(m.amont, { 'a.md': 'b\n' })
    assert.notEqual(lancer(m.principal, 'commit').status, 0)
    exiger(poserRef(depot(m.amont), 'refs/heads/main', m.B), 'amont réécrit')
    const V = committer(m.amont, { 'r.md': 'réécrit\n' })
    const vu = await sync(m.principal)
    assert.deepEqual([vu.etat, vu.de, vu.vers, vu.consommateurs?.etat, vu.consommateurs?.de, vu.consommateurs?.vers], ['divergent', U, V, 'en-cours', m.B, U])
    assert.equal(head(m.principal), U)
    assert.deepEqual(readdirSync(join(m.principal, '.git', 'synchro-consommateurs')).filter((f) => f.endsWith('.log')), [`${vu.consommateurs.pid}.log`])
    assert.equal(duDe(m.principal), null)
    assert.ok(ligneDeLEtat(vu).includes(` ; post-merge ${m.B.slice(0, 9)}..${U.slice(0, 9)} en fond : PID ${vu.consommateurs.pid} `), ligneDeLEtat(vu))
    assert.ok(texteDeSession(vu).endsWith(' — reprise : `npm run ops:synchroniser`'), texteDeSession(vu))
  })

  test('mesure sans écriture : `en-retard` (compte), `occupe` sous un verrou vivant, `a-jour` ; aucune ref ni fichier posé', async () => {
    const m = monde({ 'a.md': 'a\n' })
    const U = committer(m.amont, { 'a.md': 'b\n' })
    const U2 = committer(m.amont, { 'a.md': 'c\n' })
    exiger(fetchOrigin(depot(m.principal)), 'fetch')
    const retard = mesurerPrincipal({ depuis: m.principal, env: ENV })
    assert.deepEqual(retard, { etat: 'en-retard', mesure: true, head: m.B, visee: U2, retard: 2 })
    assert.equal(ligneDeLEtat(retard), `en retard : HEAD ${m.B.slice(0, 9)}, 2 commit(s) derrière ${U2.slice(0, 9)}, aucune avance entamée — synchronisation due`)
    const cli = spawnSync(process.execPath, [SYNCHRONISEUR, '--mesurer', '--json'], { cwd: m.principal, env: ENV, encoding: 'utf8', timeout: 60_000 })
    const lu = JSON.parse(cli.stdout)
    assert.deepEqual([cli.status, lu.ligne, lu.texte], [1, ligneDeLEtat(retard), `[synchroniser] principal ${ligneDeLEtat(retard)}`])
    assert.equal(mesurerPrincipal({ depuis: m.principal, visee: U, env: ENV }).retard, 1)
    const date = new Date().toISOString()
    writeFileSync(join(m.principal, '.git', 'synchro.verrou'), JSON.stringify({ pid: process.pid, commande: 'ops:synchroniser', date }))
    const occupe = mesurerPrincipal({ depuis: m.principal, env: ENV })
    assert.deepEqual([occupe.etat, occupe.tenant.pid, occupe.retard], ['occupe', process.pid, 2])
    assert.equal(ligneDeLEtat(occupe), `occupé : verrou tenu par le PID ${process.pid} depuis ${date} (0 min, ops:synchroniser)`)
    const mort = spawnSync(process.execPath, ['--version']).pid
    writeFileSync(join(m.principal, '.git', 'synchro.verrou'), JSON.stringify({ pid: mort, commande: 'ops:synchroniser', date }))
    const orpheline = mesurerPrincipal({ depuis: m.principal, env: ENV })
    assert.equal(ligneDeLEtat(orpheline), `en retard : HEAD ${m.B.slice(0, 9)}, 2 commit(s) derrière ${U2.slice(0, 9)}, aucune avance entamée — synchronisation due ; verrous orphelins à reprendre : synchro.verrou (PID ${mort} mort depuis ${date}, PID mort)`)
    rmSync(join(m.principal, '.git', 'synchro.verrou'))
    assert.deepEqual(traces(m.principal), { verrouIndex: false, synchro: false })
    assert.equal(head(m.principal), m.B)
    assert.deepEqual(mesurerPrincipal({ depuis: m.principal, visee: m.B, env: ENV }), { etat: 'a-jour', mesure: true, sha: m.B, visee: m.B })
  })

  test('texteDeSession : muet pour `a-jour`/`avance` nus, la ligne sinon, la reprise hors avance', () => {
    const [a, b] = ['a'.repeat(40), 'b'.repeat(40)]
    assert.equal(texteDeSession({ etat: 'a-jour', sha: a }), '')
    assert.equal(texteDeSession({ etat: 'avance', de: a, vers: b, configurationClientChangee: [] }), '')
    assert.equal(texteDeSession({ etat: 'avance', de: a, vers: b, configurationClientChangee: ['.codex/hooks.json'] }),
      '[synchroniser] principal avancé de aaaaaaaaa à bbbbbbbbb ; configuration client changée : .codex/hooks.json')
    assert.equal(texteDeSession({ etat: 'divergent', de: a, vers: b }), '[synchroniser] principal refusé (divergent) : aaaaaaaaa..bbbbbbbbb — reprise : `npm run ops:synchroniser`')
    assert.equal(texteDeSession({ etat: 'avance-non-prete', de: a, vers: b, code: null, hookIgnore: '/h/post-merge' }),
      '[synchroniser] principal avancé de aaaaaaaaa à bbbbbbbbb, post-merge ignoré par git : /h/post-merge — reprise : `npm run ops:synchroniser`')
    const echec = { etat: 'echec', code: 3, fin: 'F', de: a, vers: b, log: '/l/9.log' }
    assert.equal(texteDeSession({ etat: 'avance-non-prete', de: a, vers: b, code: 3, log: '/l/9.log', consommateurs: echec }),
      '[synchroniser] principal avancé de aaaaaaaaa à bbbbbbbbb, post-merge en échec (code 3, F) : /l/9.log — reprise : `npm run ops:synchroniser -- --consommer`')
    const orphelins = [{ verrou: '/g/synchro.verrou', pid: 7, depuis: 'D', preuve: 'PID mort' }, { verrou: '/g/c.verrou', pid: 8, depuis: 'E', preuve: 'âge > borne' }]
    assert.equal(texteDeSession({ etat: 'a-jour', sha: a, orphelins }),
      '[synchroniser] principal à jour sur aaaaaaaaa ; verrous orphelins repris : synchro.verrou (PID 7 mort depuis D, PID mort), c.verrou (PID 8 depuis E, âge > borne)')
  })
})

describe('incertains', () => {
  test('PID recyclé : estVivant toujours vrai → occupe à échéance, jamais de reprise', async () => {
    const m = monde({ 'm.md': 'titre\n' })
    committer(m.amont, { 'm.md': 'titre\namont\n' })
    ecrireTravail(m.principal, 'm.md', 'titre\namont\nlocal\n')
    const mort = lancer(m.principal, 'travail')
    assert.notEqual(mort.status, 0)
    const tenant = JSON.parse(readFileSync(join(m.principal, '.git', 'synchro.verrou'), 'utf8'))
    const vu = await sync(m.principal, { estVivant: () => true, attente: { echeanceMs: 300, pasMs: 20 } })
    assert.equal(vu.etat, 'occupe')
    assert.equal(vu.tenant.pid, tenant.pid)
    assert.equal(head(m.principal), m.B)
    assert.ok(existsSync(join(m.principal, '.git', 'index.lock')))
    assert.ok(existsSync(join(m.principal, '.git', 'synchro')))
  })

  test('rename de .git/index contre une boucle git status concurrente : 1000 renommages', async (t) => {
    const m = monde({ 'a.md': 'a\n' })
    const arreter = await boucleGitStatus(m.principal)
    const refus = []
    let passages
    try {
      const source = join(m.principal, '.git', 'index')
      for (let i = 0; i < 1000; i += 1) {
        const candidat = join(m.principal, '.git', 'index.candidat')
        copyFileSync(source, candidat)
        refus.push(...renommerResilient(candidat, source))
      }
    } finally {
      passages = await arreter()
    }
    t.diagnostic(`renommages refusés puis rejoués : ${refus.length} (${[...new Set(refus)].join(', ') || 'aucun'}) ; git status concurrents : ${passages}`)
    assert.ok(passages > 0)
    assert.equal(stage(m.principal).length, 0)
  })
})
