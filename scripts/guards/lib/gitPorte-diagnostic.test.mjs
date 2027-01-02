/** Ce que dit la porte git d'un appel échoué : verdict, diagnostic, raison. */
import { test } from 'node:test'
import { Buffer } from 'node:buffer'
import assert from 'node:assert/strict'
import { spawn, spawnSync } from 'node:child_process'
import { spawnBorne, tuerArbre } from './processusBorne.mjs'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { STATUS_DLL_INIT_FAILED } from './spawnResilient.mjs'
import { BorneAbsente, GitIndisponible, classer, raisonCourte, reussi, refusDeGit, tenter } from './git/verdict.mjs'
import { ENV_GIT_FEINT, INDEX, MARQUE_FEINTE, OPTIONS_DE_L_HOTE } from './git/reperes.mjs'
import { ceQueFaitLaFusionEnCours, ceQueFontLesCommits, ceQuiChange } from './git/changements.mjs'
import { cheminGit, depotDe, fusionnesEnCours, origineDe, racineDe } from './gitPorte.mjs'
import { commitsNommes, estAncetre, rangDuTronc, histoireDeHead, journalDe, shaDe, shaPrecedentDeHead } from './git/histoire.mjs'
import { appliquerCorrectif } from './git/ecriture.mjs'
import { lireEnLot } from './git/images.mjs'
import { natureDuChemin } from './natureDuChemin.mjs'
import { envDeDepotForge, instanceDeDepot } from './depotGabarit.mjs'
import { gitDe, lancerGit } from '../../test/gitDeBanc.mjs'
import { estPidVivantDepuis } from './pid.mjs'
import { IDENTITE_MESUREE } from '../../test/identiteMesuree.mjs'
import { depot, depotFeint, forge, jeter, ZERO } from './gitPorte.testkit.mjs'

test('appliquerCorrectif nomme les échecs de démarrage et les signaux sans appliquer', t => {
  const cible = { patch: 'patches/correctif.patch', include: 'paquet/fichier.js' }
  for (const resultat of [{ error: new Error('spawnSync git ENOENT'), status: null }, { signal: 'SIGTERM', status: null }]) {
    for (const statuses of [[], [0], [1]]) {
      let appels = 0
      const d = depotDe(tmpdir(), { env: {}, spawn: () => appels++ === statuses.length ? resultat : { status: statuses[appels - 1] }, enPanne: () => assert.fail('Une écriture ne confie pas son échec') })
      assert.throws(() => appliquerCorrectif(d, cible), erreur => {
        assert.equal(erreur.name, 'GitIndisponible')
        assert.equal(erreur.status, null)
        assert.equal(erreur.signal, resultat.signal)
        assert.equal(erreur.cause, resultat.error)
        return true
      })
      assert.equal(appels, statuses.length + 1)
    }
  }
  const racine = mkdtempSync(join(tmpdir(), 'correctif-demarrage-'))
  t.after(() => jeter(racine))
  const cause = spawnSync(join(racine, 'git-absent.exe'), [], { encoding: 'utf8' }).error
  assert.equal(cause.code, 'ENOENT')
  const d = depotDe(tmpdir(), { env: {}, spawn: () => { throw cause } })
  assert.throws(() => appliquerCorrectif(d, cible), erreur => erreur.name === 'GitIndisponible' && erreur.cause === cause && erreur.raison.endsWith(cause.message))
})

test('#2285 appliquerCorrectif transporte lancement et interruption complets', async t => {
  const racine = mkdtempSync(join(tmpdir(), 'correctif-diagnostic-'))
  const stdout = `${'note stdout\n'.repeat(50)}cause stdout tardive\n`
  const stderr = `${'note stderr\n'.repeat(50)}cause stderr tardive\n`
  const resultats = []
  let enfant, naissanceEnfant, fermeture, attendreFermeture, primaire, capture, arretNettoyage, suiviEnfant
  let stdoutObserve = Buffer.alloc(0), stderrObserve = Buffer.alloc(0)
  let signalProgramme = false, pretAuSignal = false, signaux = 0
  const nettoyer = async (operation, erreurInitiale) => {
    const erreurs = []
    try { await operation() } catch (erreurNettoyage) { erreurs.push(erreurNettoyage) }
    if (erreurs.length && erreurInitiale) throw new AggregateError([erreurInitiale, ...erreurs], 'Échec du banc et de son nettoyage', { cause:erreurInitiale })
    if (erreurs.length) throw erreurs[0]
  }
  try {
    const erreurInitiale = new Error('échec initial du banc')
    const erreurNettoyage = new Error('échec du nettoyage')
    await assert.rejects(async () => {
      try { throw erreurInitiale } finally {
        await nettoyer(() => { throw erreurNettoyage }, erreurInitiale)
      }
    }, e => {
      assert.ok(e instanceof AggregateError)
      assert.equal(e.cause, erreurInitiale)
      assert.equal(e.errors.length, 2)
      assert.equal(e.errors[0], erreurInitiale)
      assert.equal(e.errors[1], erreurNettoyage)
      return true
    })
    await assert.rejects(() => nettoyer(() => { throw erreurNettoyage }), e => e === erreurNettoyage)
    let nettoye = false
    await nettoyer(() => { nettoye = true })
    assert.equal(nettoye, true)
    const lancement = spawnSync(join(racine, 'git-absent.exe'), [], { encoding: 'utf8' })
    resultats.push(['lancement', lancement])
    const interruption = spawnSync(process.execPath, ['-e', `Atomics.wait(new Int32Array(new SharedArrayBuffer(4)),0,0);process.stdout.write(${JSON.stringify(stdout)});process.stderr.write(${JSON.stringify(stderr)});`], { encoding: 'utf8', timeout:1500, killSignal:'SIGTERM' })
    resultats.push(['timeout', interruption])
    assert.equal(lancement.error.code, 'ENOENT')
    assert.equal(interruption.error.code, 'ETIMEDOUT')
    assert.equal(interruption.signal, 'SIGTERM')
    assert.equal(interruption.stdout, '')
    assert.equal(interruption.stderr, '')
    capture = await spawnBorne({
      argv: ['-e', `const fs=require('node:fs');fs.writeFileSync(1,${JSON.stringify(stdout)});fs.writeFileSync(2,${JSON.stringify(stderr)});Atomics.wait(new Int32Array(new SharedArrayBuffer(4)),0,0);`],
      fichier: join(racine, 'capture.log'), limiteMs:1500, fluxDistincts:true,
      surControle: (controle) => { suiviEnfant = controle },
      superviser: async (...args) => {
        enfant = spawn(...args)
        naissanceEnfant = Date.now()
        attendreFermeture = new Promise(resolve => enfant.once('close', (status, signal) => {
          fermeture = { status, signal }
          resolve()
        }))
        const signalerSiPret = () => {
          const pret = stdoutObserve.equals(Buffer.from(stdout)) && stderrObserve.equals(Buffer.from(stderr))
          if (!signalProgramme && pret) {
            signalProgramme = true
            pretAuSignal = pret
            setImmediate(() => { signaux += 1; enfant.kill('SIGTERM') })
          }
        }
        enfant.stdout.on('data', bytes => {
          stdoutObserve = Buffer.concat([stdoutObserve, bytes]).subarray(0, 1024 * 1024)
          signalerSiPret()
        })
        enfant.stderr.on('data', bytes => {
          stderrObserve = Buffer.concat([stderrObserve, bytes]).subarray(0, 1024 * 1024)
          signalerSiPret()
        })
        const controle = { pid: enfant.pid, pret: Promise.resolve({ pidCible: enfant.pid, instanceCible: 'fixture' }),
          demanderArret() { enfant.kill('SIGTERM') },
          fin: attendreFermeture.then(() => ({ resultatCible: fermeture, arret: { etat: 'mort', erreurs: [] } })) }
        return { hote: enfant, controle }
      },
    })
    resultats.push(['causale', capture])
    assert.equal(capture.expiree, false, 'watchdog expiré avant interruption causale')
    assert.equal(pretAuSignal, true, 'les deux flux complets précèdent le signal')
    assert.equal(signaux, 1)
    assert.deepEqual(fermeture, { status:null, signal:'SIGTERM' }, 'close natif observé')
    assert.equal(capture.error, null)
    assert.equal(capture.arret.etat, 'mort')
    assert.equal(capture.signal, fermeture.signal)
    assert.equal(capture.status, fermeture.status)
    assert.equal(capture.stdout, stdout)
    assert.equal(capture.stderr, stderr)
    assert.equal(estPidVivantDepuis(enfant.pid, naissanceEnfant, IDENTITE_MESUREE), false)
    for (const [nom, vu] of resultats) {
      const issue = nom === 'lancement' ? 'lancement' : 'interruption'
      const raison = nom === 'lancement' ? `git introuvable (binaire absent du PATH) — ${vu.error.message}` : `processus tué par le signal ${vu.signal}`
      let appels = 0
      const d = depotDe(racine, { env:{}, spawn:()=>{appels+=1;return vu} })
      assert.throws(()=>appliquerCorrectif(d,{patch:'correctif.patch',include:'cible.js'}), e=>{
        assert.equal(e.issue, issue)
        assert.equal(e.phase, 'vérification')
        assert.equal(e.cause, vu.error)
        assert.equal(e.status, vu.status)
        assert.equal(e.signal, vu.signal)
        assert.equal(e.stdout, vu.stdout ?? '')
        assert.equal(e.stderr, vu.stderr ?? '')
        assert.deepEqual(e.diagnostic, {status:vu.status ?? null,stdout:vu.stdout ?? '',stderr:vu.stderr ?? '',...(vu.error?{error:vu.error}:{}),...(vu.signal?{signal:vu.signal}:{})})
        assert.equal(refusDeGit(e), `${issue} (${vu.signal?`signal ${vu.signal}`:'status ?'}) — ${raison}${vu.stderr?`\n${vu.stderr}`:''}${vu.stdout?`\n${vu.stdout}`:''}`)
        return true
      })
      assert.equal(appels, 1)
    }
  } catch (e) {
    primaire = e
    throw e
  } finally {
    t.diagnostic(JSON.stringify({ resultats, pid:enfant?.pid, fermeture, pretAuSignal, signaux, stdoutObserve:stdoutObserve.toString(), stderrObserve:stderrObserve.toString(), primaire:primaire?.message }, (_cle, valeur) => valeur instanceof Error ? { name:valeur.name, message:valeur.message, ...valeur } : valeur))
    await nettoyer(async () => {
      if (enfant && !fermeture) {
        arretNettoyage = await tuerArbre(suiviEnfant)
        await attendreFermeture
        t.diagnostic(JSON.stringify({ arretNettoyage, fermeture }))
      }
      if (!enfant || fermeture) jeter(racine)
      else if (!primaire) assert.fail(`close absent ; temporaire conservé : ${racine}`)
    }, primaire)
  }
})

test('#2285 appliquerCorrectif conserve identité programme', () => {
  let interne
  try { Buffer.from(123) } catch(e) { interne=e }
  assert.equal(interne.code, 'ERR_INVALID_ARG_TYPE')
  for(const erreur of [new TypeError('programme correctif'),interne]) {
    const d=depotDe(tmpdir(),{env:{},spawn:()=>{throw erreur}})
    assert.throws(()=>appliquerCorrectif(d,{patch:'correctif.patch',include:'cible.js'}),e=>e===erreur)
  }
})

// Le CODE de l'erreur de spawn ne décide de rien : c'est la NATURE du cwd qui parle. Les trois
// natures sont jouées contre le MÊME couple de codes, sonde injectée (`nature`) donc sans disque.
test('classer : le verdict d’un spawn échoué ne dépend PAS du code (ENOENT win32 / ENOTDIR POSIX)', () => {
  const echec = (code) => ({ error: Object.assign(new Error(`spawnSync git ${code}`), { code }), status: null })
  const sonde = (quoi) => () => quoi
  for (const code of ['ENOENT', 'ENOTDIR']) {
    assert.equal(
      classer(echec(code), { cwd: '/x/a.txt', nature: sonde('fichier') }).raison,
      "cwd qui n'est pas un répertoire : /x/a.txt",
      `code ${code} : un cwd-FICHIER se nomme pour ce qu'il est`,
    )
    assert.equal(classer(echec(code), { cwd: '/x/jamais', nature: sonde('absent') }).raison, 'cwd inexistant : /x/jamais')
    assert.match(
      classer(echec(code), { cwd: '/x', nature: sonde('repertoire') }).raison,
      /git introuvable/,
      `code ${code} : cwd répertoire → il ne reste que le binaire`,
    )
  }
  // Une erreur de spawn qui se nomme elle-même garde SON message : « git introuvable » serait faux.
  const acces = classer({ error: new Error('spawnSync git EACCES'), status: null }, { cwd: '/x', nature: sonde('repertoire') })
  assert.equal(acces.raison, 'spawnSync git EACCES')
})

test('shaPrecedentDeHead : HEAD index1 fixe, absence et panne distinctes, validateur inchangé', () => {
  const { racine, premier } = depot()
  const unique = instanceDeDepot({ fichiers: { 'unique.txt': 'une entrée' } })
  try {
    assert.equal(shaPrecedentDeHead(forge(unique.racine)), null)
    assert.equal(shaPrecedentDeHead(forge(racine)), premier)
    const vus = []
    const ferme = depotFeint(racine, (args) => {
      vus.push(args)
      return { status: 0, stdout: `${premier}\n`, stderr: '' }
    })
    assert.equal(shaPrecedentDeHead(ferme), premier)
    assert.deepEqual(vus, [['reflog', 'exists', 'HEAD'], ['rev-parse', '--verify', '--quiet', 'HEAD@{1}^{commit}']])
    assert.throws(() => shaDe(ferme, 'HEAD@{1}'), /@\{/)
    rmSync(join(racine, '.git', 'logs', 'HEAD'))
    assert.equal(shaPrecedentDeHead(forge(racine)), null)
    const repondre = () => ({ status: 128, stdout: '', stderr: 'fatal: panne reflog' })
    assert.throws(() => shaPrecedentDeHead(depotFeint(racine, repondre)), GitIndisponible)
    const pannes = []
    assert.equal(shaPrecedentDeHead(depotFeint(racine, repondre, (r) => pannes.push(r))), null)
    assert.match(pannes.join(''), /panne reflog/)
  } finally { jeter(racine); jeter(unique.racine) }
})


for (const commande of ['reflog', 'rev-parse']) for (const issue of ['refus', 'interruption', 'lancement']) for (const callback of [false, true]) test(`shaPrecedentDeHead #2285 fc1 : ${commande} — ${issue} — ${callback ? 'callback' : 'exception'}`, () => {
  const error = new Error('spawnSync git EACCES')
  const reponse = {
    status: issue === 'refus' ? 128 : null,
    stdout: 'stdout distinct avant arrêt\n',
    stderr: issue === 'refus' ? `${'note de refus\n'.repeat(50)}fatal: cause tardive\n` : 'stderr partiel\n',
    ...(issue === 'interruption' ? { signal: 'SIGTERM' } : {}),
    ...(issue === 'lancement' ? { error } : {}),
  }
  const raison = issue === 'refus' ? reponse.stderr : issue === 'interruption' ? 'processus tué par le signal SIGTERM' : error.message
  const appels = []
  const pannes = []
  const d = depotFeint(tmpdir(), (args) => {
    appels.push(args)
    return args[0] === commande ? reponse : { status: 0, stdout: '', stderr: '' }
  }, callback ? (r, vu) => pannes.push({ r, vu }) : undefined)
  const verifier = (vu) => {
    assert.equal(vu.issue, issue)
    assert.equal(vu.raison, raison)
    assert.equal(vu.diagnostic.status, reponse.status)
    assert.equal(vu.diagnostic.stdout, reponse.stdout)
    assert.equal(vu.diagnostic.stderr, reponse.stderr)
    if (reponse.signal) assert.equal(vu.diagnostic.signal, reponse.signal)
    if (reponse.error) assert.equal(vu.diagnostic.error, error)
  }
  if (callback) {
    assert.equal(shaPrecedentDeHead(d), null)
    assert.equal(pannes.length, 1)
    assert.equal(pannes[0].r, raison)
    verifier(pannes[0].vu)
  } else assert.throws(() => shaPrecedentDeHead(d), (e) => {
    assert.ok(e instanceof GitIndisponible)
    verifier(e)
    return true
  })
  assert.deepEqual(appels, commande === 'reflog' ? [['reflog', 'exists', 'HEAD']] : [['reflog', 'exists', 'HEAD'], ['rev-parse', '--verify', '--quiet', 'HEAD@{1}^{commit}']])
})

for (const nom of ['reflog absent', 'reflog code1 muet', 'HEAD index1 absent']) test(`shaPrecedentDeHead #2285 fc1 : ${nom}`, () => {
  const appels = []
  const pannes = []
  const d = depotFeint(tmpdir(), (args) => {
    appels.push(args)
    if (args[0] === 'reflog' && nom === 'HEAD index1 absent') return { status: 0, stdout: '', stderr: '' }
    return { status: nom === 'reflog absent' ? 128 : 1, stdout: '', stderr: nom === 'reflog absent' ? 'fatal: bad object HEAD\n' : '' }
  }, (r, vu) => pannes.push({ r, vu }))
  assert.equal(shaPrecedentDeHead(d), null)
  assert.deepEqual(pannes, [])
  assert.deepEqual(appels, nom === 'HEAD index1 absent' ? [['reflog', 'exists', 'HEAD'], ['rev-parse', '--verify', '--quiet', 'HEAD@{1}^{commit}']] : [['reflog', 'exists', 'HEAD']])
})

test('shaPrecedentDeHead sous log.showSignature : SHA signé résolu sans présentation ni GPG', () => {
  const { racine } = instanceDeDepot({ fichiers: { 'a.txt': 'signé' } })
  const gnupg = join(racine, '.git', 'gnupg-feint')
  mkdirSync(gnupg)
  const env = { ...envDeDepotForge(), GNUPGHOME: gnupg }
  const git = gitDe(racine, { env, net: true })
  const journal = join(racine, '.git', 'gpg-journal')
  const programme = join(racine, '.git', 'gpg-feint.sh')
  try {
    writeFileSync(programme, "#!/bin/sh\nprintf 'verification\\n' >> .git/gpg-journal\nprintf '[GNUPG:] BADSIG 0123456789ABCDEF fixture\\n'\nprintf 'gpg: diagnostic fixture premier\\ngpg: diagnostic fixture deuxième\\n' >&2\nexit 1\n", { mode: 0o755 })
    git('config', 'gpg.program', programme)
    git('config', 'log.showSignature', 'true')
    const arbre = git('rev-parse', 'HEAD^{tree}')
    const parent = git('rev-parse', 'HEAD')
    const commit = `tree ${arbre}\nparent ${parent}\nauthor fixture <fixture@example.invalid> 1791194400 +0000\ncommitter fixture <fixture@example.invalid> 1791194400 +0000\ngpgsig -----BEGIN PGP SIGNATURE-----\n \n Zml4dHVyZQ==\n -----END PGP SIGNATURE-----\n\nentrée signée du banc\n`
    const signe = lancerGit(['hash-object', '-t', 'commit', '-w', '--stdin'], { cwd: racine, env, input: commit, net: true })
    git('update-ref', 'HEAD', signe)
    git('commit', '--allow-empty', '-m', 'tête suivante')
    const depot = depotDe(racine, { env })
    assert.equal(shaPrecedentDeHead(depot), signe)
    assert.equal(existsSync(journal), false, 'la résolution SHA ne lance pas GPG')
    const presentation = git('reflog', 'show', '--format=%H', '--max-count=2', 'HEAD')
    assert.match(presentation, /diagnostic fixture/)
    assert.equal(readFileSync(journal, 'utf8'), 'verification\n')
    rmSync(journal)
    assert.equal(shaPrecedentDeHead(depot), signe)
    assert.equal(existsSync(journal), false)
  } finally { jeter(racine) }
})

test('status 0 rend un FAIT porteur de la sortie', () => {
  const { racine, second } = depot()
  try {
    assert.equal(shaDe(forge(racine), 'HEAD'), second)
  } finally { jeter(racine) }
})

test('#1463 rangDuTronc : le SEUL parent qui est la mesure ou l’un de ses ancêtres et contient le tronc que l’autre contient ; sinon `null`', () => {
  const { racine, premier, second, g } = depot()
  try {
    const commettre = (branche, depuis, fichier) => {
      g('checkout', '-q', '-b', branche, depuis)
      writeFileSync(join(racine, fichier), `${branche}\n`)
      g('add', '-A'); g('commit', '-q', '-m', branche)
      return g('rev-parse', 'HEAD').trim()
    }
    const cote = commettre('cote', premier, 'cote.txt')
    const perimee = commettre('perimee', premier, 'perimee.txt')
    const solde = commettre('solde', second, 'solde.txt')
    g('merge', '-q', '--no-ff', '-m', 'le tronc fusionne la branche périmée', 'perimee')
    const mesure = g('rev-parse', 'HEAD').trim()
    const chantier = commettre('chantier', solde, 'chantier.txt')
    const d = forge(racine)
    assert.equal(rangDuTronc(d, [cote, second], second), 1, 'la mesure elle-même')
    assert.equal(rangDuTronc(d, [cote, premier], second), 1, 'un ancêtre strict')
    assert.equal(rangDuTronc(d, [premier, second], second), 1, 'deux ancêtres : celui qui contient l’autre')
    assert.equal(rangDuTronc(d, [chantier, perimee], mesure), null, 'un ancêtre PÉRIMÉ, qui ne contient pas le tronc que l’autre contient')
    assert.equal(rangDuTronc(d, [chantier, mesure], mesure), 1, 'le tronc à jour contient celui du chantier')
    assert.equal(rangDuTronc(d, [cote, second], premier), null, 'aucun parent ancêtre')
    assert.equal(rangDuTronc(d, [cote, second], 'origin/main'), null, 'mesure absente du dépôt')
  } finally { jeter(racine) }
})

test('un PRÉDICAT qui rend 1 sans stderr est un FAIT porteur du code, jamais une panne', () => {
  const { racine, premier, second } = depot()
  try {
    const pannes = []
    const depotSonde = depotDe(racine, { env: envDeDepotForge(), enPanne: (r) => pannes.push(r) })
    assert.deepEqual(estAncetre(depotSonde, second, premier), { disponible: true, valeur: false })
    assert.equal(shaDe(depotSonde, 'origin/main'), null, '`rev-parse --verify --quiet` : code 1, aucune panne')
    assert.deepEqual(pannes, [])
  } finally { jeter(racine) }
})

test('les six ABSENCES de la porte sont des ABSENTS, jamais des pannes (dépôt réel)', () => {
  const { racine, second } = depot()
  try {
    const pannes = []
    const d = depotDe(racine, { env: envDeDepotForge(), enPanne: (r) => pannes.push(r) })
    const absents = {
      'pre-image d’un fichier AJOUTÉ': () => lireEnLot(d, `${second}^`, ['neuf.txt']).get('neuf.txt'),
      'post-image d’un fichier absent': () => lireEnLot(d, second, ['jamais.txt']).get('jamais.txt'),
      'origin/main inconnu': () => shaDe(d, 'origin/main'),
      'sha inconnu': () => journalDe(d, [`${ZERO}^!`]),
      'origine inconnue': () => origineDe(d),
    }
    for (const [nom, question] of Object.entries(absents)) {
      assert.equal(question(), null, `${nom} : le contrat des lecteurs d’image est \`null\``)
      assert.deepEqual(pannes, [], `${nom} : une absence n’est pas une panne`)
    }
    const absent = estAncetre(d, ZERO, 'HEAD')
    assert.equal(absent.disponible && absent.absent, true, 'l’union le dit ABSENT')
    assert.equal(absent.diagnostic.status, 128)
    assert.match(absent.diagnostic.stderr, /Not a valid commit name/i)
    assert.throws(() => ceQuiChange(d, ZERO, second), BorneAbsente, 'une BORNE inconnue n’est pas l’objet demandé : elle LÈVE')
    assert.deepEqual(pannes, [])
  } finally { jeter(racine) }
})

test('le stderr de git se lit non traduit, quelle que soit la langue du poste', () => {
  const hors = mkdtempSync(join(tmpdir(), 'git-langue-'))
  try {
    const envs = []
    const env = { ...envDeDepotForge(), LANG: 'fr_FR.UTF-8', LC_ALL: 'fr_FR.UTF-8', LANGUAGE: 'fr' }
    const spawn = (cmd, args, opts) => { envs.push(opts.env); return spawnSync(cmd, args, opts) }
    assert.equal(racineDe(depotDe(hors, { env, spawn })), null)
    assert.deepEqual(envs.map((e) => [e.LC_ALL, e.LANG]), [['C', 'fr_FR.UTF-8']])
  } finally { jeter(hors) }
})

test('HORS dépôt, c’est INDISPONIBLE — et la raison le dit : l’union la porte, une question la JETTE', () => {
  const hors = mkdtempSync(join(tmpdir(), 'git-hors-'))
  try {
    const vu = estAncetre(forge(hors), 'HEAD', 'HEAD')
    assert.equal(vu.disponible, false)
    assert.match(vu.raison, /not a git repository/i)
    assert.throws(() => shaDe(forge(hors), 'HEAD'), (e) => e instanceof GitIndisponible && /not a git repository/i.test(e.raison))
    const pannes = []
    assert.equal(shaDe(depotDe(hors, { env: envDeDepotForge(), enPanne: (r) => pannes.push(r) }), 'HEAD'), null, 'sous `enPanne`, la question rend `null`')
    assert.match(pannes.join(''), /not a git repository/i, 'et confie la raison à `enPanne`')
    assert.equal(racineDe(forge(hors)), null, 'la racine d’un répertoire HORS arbre est `null`, pas une panne')
  } finally { jeter(hors) }
})

test('`racineDe` : `null` hors d’un arbre, une PANNE de git reste une panne (JETÉE, ou confiée à `enPanne`)', () => {
  const panne = () => ({ status: 128, stdout: '', stderr: 'fatal: panne simulée' })
  assert.throws(() => racineDe(depotDe(tmpdir(), { spawn: panne })), (e) => e instanceof GitIndisponible && /panne simulée/.test(e.raison))
  const pannes = []
  assert.equal(racineDe(depotDe(tmpdir(), { spawn: panne, enPanne: (r) => pannes.push(r) })), null)
  assert.match(pannes.join(''), /panne simulée/)
  const horsArbre = () => ({ status: 128, stdout: '', stderr: 'fatal: this operation must be run in a work tree' })
  assert.equal(racineDe(depotDe(tmpdir(), { spawn: horsArbre })), null, 'un dépôt NU n’a pas d’arbre')
})

test('un git ABSENT du système (ENOENT) est INDISPONIBLE, jamais un absent', () => {
  const vu = estAncetre(depotFeint(tmpdir(), () => ({ error: new Error('spawnSync git ENOENT'), status: null })), 'HEAD', 'HEAD')
  assert.equal(vu.disponible, false)
  assert.match(vu.raison, /ENOENT/)
})

test('un processus TUÉ par un signal est INDISPONIBLE', () => {
  const vu = estAncetre(depotFeint(tmpdir(), () => ({ status: null, signal: 'SIGKILL', stdout: '', stderr: '' })), 'HEAD', 'HEAD')
  assert.equal(vu.disponible, false)
  assert.match(vu.raison, /SIGKILL/)
})

test('le processus qui n’a pas DÉMARRÉ est REJOUÉ (spawnResilient), pas classé indisponible', () => {
  let essais = 0
  const attentes = []
  const d = depotDe(tmpdir(), {
    attendre: (ms) => attentes.push(ms),
    spawn: () => {
      essais += 1
      return essais < 3
        ? { status: STATUS_DLL_INIT_FAILED, stdout: '', stderr: '' }
        : { status: 0, stdout: 'abc1234\n', stderr: '' }
    },
  })
  assert.equal(shaDe(d, 'HEAD'), 'abc1234')
  assert.equal(essais, 3)
  assert.deepEqual(attentes, [2000, 5000])
})

test('#2285 classer : diagnostic multiligne intégral et flux distincts', () => {
  const ligne = `fatal: ${'mot '.repeat(100).trimEnd()}`
  const stderr = `\n\n${ligne}\nune seconde ligne\ncause concrète au-delà de quatre cents caractères`
  const stdout = 'note sur stdout\nune autre note'
  const vu = classer({ status: 128, stdout, stderr })
  assert.equal(vu.disponible, false)
  assert.equal(vu.raison, stderr)
  assert.equal(vu.issue, 'refus')
  assert.deepEqual(vu.diagnostic, { status: 128, stdout, stderr })
  assert.equal(reussi(vu), false)
})

test('#2285 lecture : exception et callback portent le même diagnostic complet', () => {
  const resultat = { status: 128, stdout: 'notes stdout', stderr: `${'note\n'.repeat(110)}cause de refus` }
  let diagnostic
  assert.throws(() => racineDe(depotDe(tmpdir(), { spawn: () => resultat })), (e) => {
    diagnostic = e.diagnostic
    return e instanceof GitIndisponible && e.issue === 'refus' && e.raison === resultat.stderr
  })
  assert.deepEqual(diagnostic, resultat)
  const pannes = []
  assert.equal(racineDe(depotDe(tmpdir(), { spawn: () => resultat, enPanne: (raison, vu) => pannes.push({ raison, vu }) })), null)
  assert.equal(pannes.length, 1)
  assert.equal(pannes[0].raison, resultat.stderr)
  assert.deepEqual(pannes[0].vu.diagnostic, diagnostic)
})

test('#2285 classer : lancement, interruption, mesure et absence conservent leur distinction', () => {
  const error = Object.assign(new Error('spawnSync git ENOENT'), { code: 'ENOENT' })
  const lancement = classer({ status: null, error, stdout: 'avant', stderr: 'détail' }, { cwd: tmpdir() })
  assert.equal(lancement.issue, 'lancement')
  assert.equal(lancement.diagnostic.error, error)
  assert.equal(lancement.diagnostic.stdout, 'avant')
  const interruption = classer({ status: null, signal: 'SIGTERM', stdout: 'sortie', stderr: 'erreur' })
  assert.equal(interruption.issue, 'interruption')
  assert.equal(interruption.diagnostic.signal, 'SIGTERM')
  assert.equal(classer(null).issue, 'mesure')
  const absence = classer({ status: 128, stdout: 'note', stderr: 'fatal: bad object abc' })
  assert.equal(absence.absent, true)
  assert.deepEqual(absence.diagnostic, { status: 128, stdout: 'note', stderr: 'fatal: bad object abc' })
  assert.deepEqual(classer({ status: 1, stdout: '', stderr: '' }), { disponible: true, valeur: { status: 1, stdout: '', stderr: '' } })
  assert.deepEqual(classer({ status: 0, stdout: 'ok', stderr: 'warning' }), { disponible: true, valeur: { status: 0, stdout: 'ok', stderr: 'warning' } })
})

test('raisonCourte : présentation explicitement abrégée', () => {
  assert.equal(raisonCourte('   \n  premier mot  \nsuite'), 'premier mot')
  const tient = `${'mot '.repeat(49)}motx`
  assert.equal(tient.length, 200)
  assert.equal(raisonCourte(tient), tient, 'une raison de 200 caractères se rend entière')
})

test('#2285 mesure : tenter conserve les sorties complètes et les détails réellement connus', () => {
  const stdout = `${'note stdout\n'.repeat(420)}cause stdout tardive\n`
  const stderr = `${'note stderr\n'.repeat(420)}cause stderr tardive\n`
  const erreur = Object.assign(new Error('mesure levée'), { stdout: Buffer.from(stdout), stderr, status: 13 })
  const vu = tenter(() => { throw erreur })
  assert.equal(vu.disponible, false)
  assert.equal(vu.issue, 'mesure')
  assert.equal(vu.raison, `mesure levée — ${stdout}\n${stderr}`)
  assert.deepEqual(vu.diagnostic, { status: 13, stdout, stderr, error: erreur })
  assert.deepEqual(tenter(() => 'mesuré'), { disponible: true, valeur: 'mesuré' })
  assert.deepEqual(tenter(() => null), { disponible: true, valeur: null })
})

for (const issue of ['refus', 'lancement', 'interruption']) test(`#2285 intégration tenter : GitIndisponible structurée — ${issue}`, () => {
  const diagnostic = { status: issue === 'refus' ? 17 : null, stdout: `${'note stdout\n'.repeat(50)}cause stdout tardive\n`, stderr: `${'note stderr\n'.repeat(50)}cause stderr tardive\n`, ...(issue === 'interruption' ? { signal: 'SIGTERM' } : {}) }
  const erreur = new GitIndisponible({ disponible: false, raison: 'lecture refusée', issue, diagnostic })
  const vu = tenter(() => { throw erreur })
  assert.equal(vu.disponible, false)
  assert.equal(vu.issue, issue)
  assert.equal(vu.diagnostic, diagnostic)
  assert.ok(vu.raison.includes(diagnostic.stdout))
  assert.ok(vu.raison.includes(diagnostic.stderr))
})

test('#2285 intégration tenter : consommation réelle histoireDeHead commits', () => {
  const stderr = `${'note stderr\n'.repeat(50)}fatal: cause tardive\n`
  const stdout = 'flux distinct complet\n'
  const sha = 'a'.repeat(40)
  const d = depotFeint(tmpdir(), (args) => args.includes('cat-file')
    ? { status: 0, stdout: `${sha} commit 1\n${sha} commit 1\n`, stderr: '' }
    : args.includes('version') ? { status: 0, stdout: 'git version 2.45.1\n', stderr: '' }
      : { status: 17, stdout, stderr })
  const vu = tenter(() => histoireDeHead(d).commits(['HEAD']))
  assert.equal(vu.disponible, false)
  assert.equal(vu.issue, 'refus')
  assert.equal(vu.diagnostic.status, 17)
  assert.equal(vu.diagnostic.stdout, stdout)
  assert.equal(vu.diagnostic.stderr, stderr)
  assert.ok(vu.raison.includes(stdout))
  assert.ok(vu.raison.includes(stderr))
})

test('#2285 intégration tenter : erreur système sans processus inventé', () => {
  const erreur = Object.assign(new Error('lecture système refusée'), { errno: -13, syscall: 'read', code: 'EACCES' })
  const vu = tenter(() => { throw erreur })
  assert.equal(vu.disponible, false)
  assert.equal(vu.issue, 'mesure')
  assert.equal(vu.raison, erreur.message)
  assert.equal(Object.hasOwn(vu, 'diagnostic'), false)
})

test('#2285 intégration tenter : erreur de programme remontée par identité', () => {
  for (const erreur of [new TypeError('programme'), Object.assign(new Error('interne'), { code: 'ERR_INTERNE' })]) {
    assert.throws(() => tenter(() => { throw erreur }), (e) => e === erreur)
  }
})

for (const [lecteur, commande, jouer] of [
  ['commits', 'diff-tree', (d) => ceQueFontLesCommits(d, [{ sha: 'a'.repeat(40), arbre: 'b'.repeat(40), parents: [] }]).chemins()],
  ['fusion en cours', 'merge-tree', (d) => ceQueFaitLaFusionEnCours(d, ['a'.repeat(40), 'b'.repeat(40)], INDEX)],
]) for (const [nom, reponse, issue] of [
  ['absence', { status: 128, stdout: `${'note stdout\n'.repeat(50)}cause stdout tardive\n`, stderr: `${'note stderr\n'.repeat(50)}fatal: bad object — cause tardive\n` }, 'mesure'],
  ['nonzero', { status: 17, stdout: `${'note stdout\n'.repeat(50)}cause stdout tardive\n`, stderr: '' }, 'refus'],
  ['panne', { status: 17, stdout: `${'note stdout\n'.repeat(50)}cause stdout tardive\n`, stderr: `${'note stderr\n'.repeat(50)}fatal: cause tardive\n` }, 'refus'],
  ['interruption', { status: null, stdout: 'avant interruption\n', stderr: 'cause interruption\n', signal: 'SIGTERM' }, 'interruption'],
]) test(`#2285 intégration lot : ${lecteur} — ${nom}`, () => {
  const pannes = []
  const d = depotFeint(tmpdir(), (args) => args.includes(commande) ? reponse : { status: 0, stdout: args.includes('version') ? 'git version 2.45.1\n' : args.includes('hash-object') ? `${ZERO}\n` : '', stderr: '' }, (r) => pannes.push(r))
  assert.throws(() => jouer(d), (e) => {
    assert.ok(e instanceof GitIndisponible)
    assert.equal(e.issue, issue)
    assert.ok(e.raison.includes('illisible'))
    assert.equal(e.diagnostic.status, reponse.status)
    for (const flux of ['stdout', 'stderr']) {
      assert.equal(e.diagnostic[flux], reponse[flux])
      if (reponse[flux]) assert.ok(e.raison.includes(reponse[flux]))
    }
    if (reponse.signal) assert.equal(e.diagnostic.signal, reponse.signal)
    return true
  })
  assert.deepEqual(pannes, [], 'un lot lève même avec enPanne')
})

test('#2285 intégration lot : succès et conflit amont gardent leur arbre', () => {
  for (const propre of ['0', '1']) {
    const d = depotFeint(tmpdir(), (args) => ({ status: 0, stdout: args.includes('version') ? 'git version 2.45.1\n' : args.includes('hash-object') ? `${ZERO}\n` : args.includes('merge-tree') ? `${propre}\0${'b'.repeat(40)}\0\0` : '', stderr: '' }))
    const change = ceQueFaitLaFusionEnCours(d, ['a'.repeat(40), 'c'.repeat(40)], INDEX)
    assert.equal(change.base, 'b'.repeat(40))
    assert.deepEqual(change.chemins(), [])
    assert.deepEqual([...ceQueFontLesCommits(d, []).chemins()], [])
  }
})

test('#2285 mesure fs : lecteur réel, exception et callback, sans processus inventé', () => {
  const cwd = mkdtempSync(join(tmpdir(), 'mesure-fs-2285-'))
  try {
    const chemin = join(cwd, 'MERGE_HEAD')
    mkdirSync(chemin)
    let erreur
    try { readFileSync(chemin, 'utf8') } catch (e) { erreur = e }
    assert.ok(erreur instanceof Error)
    const commandes = []
    const repondre = (args) => {
      commandes.push(args)
      assert.deepEqual(args, ['rev-parse', '--git-path', 'MERGE_HEAD'])
      return { status: 0, stdout: 'MERGE_HEAD\n', stderr: '' }
    }
    const raison = `MERGE_HEAD illisible : ${erreur.message}`
    assert.throws(() => fusionnesEnCours(depotFeint(cwd, repondre)), (e) =>
      e instanceof GitIndisponible && e.issue === 'mesure' && e.raison === raison && e.diagnostic === undefined)
    const pannes = []
    const d = depotFeint(cwd, repondre, (message, vu) => pannes.push({ message, vu }))
    assert.deepEqual(fusionnesEnCours(d), [])
    assert.equal(pannes.length, 1)
    assert.equal(pannes[0].message, raison)
    assert.equal(pannes[0].vu.issue, 'mesure')
    assert.equal(pannes[0].vu.diagnostic, undefined)
    assert.equal(commandes.length, 2)
    assert.equal(tenter(() => natureDuChemin(join(cwd, 'absent'))).valeur, 'absent')
  } finally { jeter(cwd) }
})

test('ENV_GIT_FEINT : la règle qui s’applique répond SANS processus, git répond au reste ; une valeur mal formée est une panne NOMMÉE, sans processus', () => {
  const lances = []
  const spawn = (_git, args) => { lances.push(args.slice(OPTIONS_DE_L_HOTE.length)); return { status: 0, stdout: 'vrai\n', stderr: '' } }
  const sous = (valeur) => depotDe(tmpdir(), { spawn, env: { [ENV_GIT_FEINT]: valeur } })
  const regles = JSON.stringify([{ si: ['--git-path', 'rebase-merge'], status: 0, stdout: 'feint\n' }])
  const journal = []
  const ecrire = process.stderr.write
  process.stderr.write = (texte) => journal.push(String(texte))
  let feint
  try { feint = cheminGit(sous(regles), 'rebase-merge') } finally { process.stderr.write = ecrire }
  assert.equal(feint, 'feint')
  assert.deepEqual(journal, [`${MARQUE_FEINTE} : git rev-parse (0)\n`], 'la réponse feinte se MARQUE sur stderr')
  assert.deepEqual(lances, [])
  assert.equal(cheminGit(sous(regles), 'rebase-apply'), 'vrai')
  assert.deepEqual(lances, [['rev-parse', '--git-path', 'rebase-apply']])
  for (const [valeur, raison] of [
    ['{', /^WFRP_GIT_FEINT illisible : /],
    ['[{"si":"--git-path","status":0}]', /^WFRP_GIT_FEINT : une liste de règles/],
    ['[{"si":[],"status":"0"}]', /^WFRP_GIT_FEINT : une liste de règles/],
    ['[{"si":[],"absent":true,"status":0}]', /^WFRP_GIT_FEINT : une liste de règles/],
  ]) {
    assert.throws(() => cheminGit(sous(valeur), 'x'), (e) => e instanceof GitIndisponible && raison.test(e.raison), valeur)
  }
  assert.equal(lances.length, 1, 'une valeur mal formée ne lance pas git')
  const introuvable = classer({ error: Object.assign(new Error('spawnSync git ENOENT'), { code: 'ENOENT' }), status: null }, { cwd: tmpdir() })
  process.stderr.write = () => true
  try {
    assert.throws(() => cheminGit(sous(JSON.stringify([{ si: [], absent: true }])), 'x'),
      (e) => e instanceof GitIndisponible && e.raison === introuvable.raison && /^git introuvable/.test(e.raison), 'absent : la raison d’un git introuvable')
  } finally { process.stderr.write = ecrire }
  assert.equal(lances.length, 1, 'un binaire absent ne lance rien')
})

/** Un FAUX git (`process.execPath` sur un script du banc) qui sort en `code` avec `stderr` SANS lire son
 *  entrée : `fn(depot)`, sous 8 Mo d'entrée, perd TOUJOURS la course de l'écriture (pas de course). */
function sousUnGitQuiNeLitPas(code, stderr, fn) {
  const dossier = mkdtempSync(join(tmpdir(), 'faux-git-'))
  try {
    const script = join(dossier, 'faux-git.mjs')
    writeFileSync(script, `process.stderr.write(${JSON.stringify(stderr)})\nprocess.exit(${code})\n`)
    const vus = []
    const spawn = (_git, _args, options) => {
      const vu = spawnSync(process.execPath, [script], options)
      vus.push(vu.error?.code)
      return vu
    }
    return fn(depotDe(dossier, { env: envDeDepotForge(), spawn }), vus)
  } finally { jeter(dossier) }
}

test('une ENTRÉE que git ne lit pas (EPIPE, EOF) ne masque jamais son statut : sorti en 128, la cause est son stderr ; sorti en 0, l’entrée non lue se NOMME', () => {
  const revisions = Array.from({ length: 100000 }, (_, i) => i.toString(16).padStart(40, 'a'))
  sousUnGitQuiNeLitPas(128, 'fatal: not a git repository (faux git)\n', (d, vus) => {
    assert.throws(() => commitsNommes(d, revisions), (e) => e instanceof GitIndisponible && /^fatal: not a git repository \(faux git\)/.test(e.raison), 'la cause est le stderr de git')
    assert.ok(['EPIPE', 'EOF'].includes(vus[0]), `témoin : l'écriture de l'entrée a perdu la course (${vus[0]})`)
  })
  sousUnGitQuiNeLitPas(0, '', (d, vus) => {
    assert.throws(() => commitsNommes(d, revisions), (e) => e instanceof GitIndisponible && /sorti en 0 sans lire son entrée en entier \((EPIPE|EOF)\)/.test(e.raison))
    assert.ok(['EPIPE', 'EOF'].includes(vus[0]), `témoin : l'écriture de l'entrée a perdu la course (${vus[0]})`)
  })
})

/** L'erreur que lève `fn`. */
const erreurDe = (fn) => {
  try { fn() } catch (e) { return e }
  throw new Error('erreurDe : fn n’a rien levé')
}

test('tenter : une erreur SYSTÈME ou de lecture git est une indisponibilité ; une erreur de PROGRAMME remonte', () => {
  assert.throws(() => tenter(() => { throw new TypeError('bug injecté') }), (e) => e instanceof TypeError && e.message === 'bug injecté')
  // Une erreur INTERNE de Node porte un `code` (`ERR_INVALID_ARG_TYPE`) : c'est une erreur de programme.
  const interne = erreurDe(() => Buffer.from(123))
  assert.equal(interne.code, 'ERR_INVALID_ARG_TYPE', 'témoin : une vraie erreur interne de Node')
  assert.throws(() => tenter(() => { throw interne }), (e) => e === interne)
  const systeme = erreurDe(() => readFileSync(join(tmpdir(), 'jamais-la-2365.txt')))
  assert.equal(systeme.code, 'ENOENT', 'témoin : une vraie erreur système')
  assert.match(tenter(() => { throw systeme }).raison, /ENOENT/)
  assert.deepEqual(tenter(() => { throw new GitIndisponible('fatal: panne simulée') }).disponible, false)
})
