// La CLI de veille et d'interruption sur un journal réel.
import test from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { basename, dirname, join } from 'node:path'
import { envDeDepotForge, envGitFeint } from '../guards/lib/depotGabarit.mjs'
import { ecrireJsonAtomique } from '../guards/lib/ecritureJsonAtomique.mjs'
import { CODE_ARRET_MOTEUR, cheminsDeJournal, entameDuRun, idDeRun, ligneDePublication, journalVide, lireJournal } from './publicationDonnee.mjs'
import { CODE_CONSTAT_IMPOSSIBLE, transitionDuRun } from './publierTrain.mjs'
import { ETAPES } from './etapesDuTrain.mjs'
import { implantationDuCli, gitDeLaCli } from './publierDeBanc.mjs'

test('#4602 CLI : journal vivant ou jugé en cache lisible, interruption constatable ou refusée', (t) => {
  const { racine, sha } = implantationDuCli()
  t.after(() => rmSync(racine, { recursive: true, force: true }))
  const branche = 'chantier/4602-veille'
  const chemins = cheminsDeJournal(racine, branche)
  const journalEnVol = (pid) => {
    const lancement = Date.now()
    const run = idDeRun({ pid, lancement })
    const journal = entameDuRun(journalVide(branche), { run, pid, creation: lancement, fileTimeoutMin: 10 })
    transitionDuRun(journal, 'file', { etat: 'en-vol' })
    return { ...journal, tete: sha }
  }
  const vivant = journalEnVol(process.pid)
  const juge = { ...vivant, verdict: { etat: 'vert' } }
  const mort = journalEnVol(2 ** 31 - 1)
  const cli = (args, feinte, script = 'publier.mjs') => {
    const source = `
      import fs from 'node:fs'
      import enfant from 'node:child_process'
      import { syncBuiltinESMExports } from 'node:module'
      const { dossier, json, log } = ${JSON.stringify(chemins)}
      const erreur = (code, chemin) => Object.assign(new Error(code + ': ' + chemin), { code })
      const tuer = process.kill
      process.kill = (pid, signal) => {
        if (signal === 0 && pid === ${mort.pid}) throw erreur('ESRCH', pid)
        return tuer(pid, signal)
      }
      ${feinte}
      syncBuiltinESMExports()
    `
    const vu = spawnSync(process.execPath, ['--import', 'data:text/javascript,' + encodeURIComponent(source), join(racine, 'scripts/ops', script), ...args], {
      cwd: racine, encoding: 'utf8', timeout: 15_000,
      env: { ...envDeDepotForge(), ...gitDeLaCli(racine, branche), WFRP_PUBLIER_ENFANT: '', WFRP_PUBLIER_LOG: '' },
    })
    assert.ifError(vu.error)
    return vu
  }
  const verrouEnLectureSeule = `
    const ecrire = fs.writeFileSync
    fs.writeFileSync = (chemin, ...args) => {
      if (String(chemin).startsWith(json + '.constat.verrou.')) throw erreur('EROFS', chemin)
      return ecrire(chemin, ...args)
    }
  `
  const sansMkdir = `
    const mkdir = fs.mkdirSync
    fs.mkdirSync = (chemin, ...args) => {
      if (chemin === dossier) throw erreur('EROFS', chemin)
      return mkdir(chemin, ...args)
    }
  `
  const identiteInaccessible = `
    let existenceSondee = false
    let identiteRefusee = false
    const sonder = process.kill
    process.kill = (pid, signal) => {
      if (signal === 0 && pid === ${vivant.pid}) {
        existenceSondee = true
        throw erreur('EPERM', pid)
      }
      return sonder(pid, signal)
    }
    const lire = fs.readFileSync
    fs.readFileSync = (chemin, ...args) => {
      if (chemin === '/proc/${vivant.pid}/stat') {
        identiteRefusee = true
        throw erreur('EACCES', chemin)
      }
      return lire(chemin, ...args)
    }
    const executer = enfant.execFileSync
    enfant.execFileSync = (commande, args, ...options) => {
      if (args?.includes('-Pids') && args.includes('${vivant.pid}')) {
        identiteRefusee = true
        throw erreur('EACCES', commande)
      }
      return executer(commande, args, ...options)
    }
    const attendre = Atomics.wait
    Atomics.wait = (...args) => {
      if (args[3] !== 5000) return attendre(...args)
      if (!existenceSondee || (['linux', 'win32'].includes(process.platform) && !identiteRefusee))
        throw new Error('sondes de l’existence et de la naissance attendues avant la relecture')
      ecrire(json, ${JSON.stringify(JSON.stringify(juge) + '\n')})
      return 'timed-out'
    }
  `
  for (const constat of [[], ['--constat']]) {
    ecrireJsonAtomique(chemins.json, vivant)
    const veille = cli(['--veiller', vivant.run, ...constat], verrouEnLectureSeule + sansMkdir + identiteInaccessible)
    assert.equal(veille.status, 0, veille.stdout + veille.stderr)
    assert.doesNotMatch(veille.stderr, /EROFS|PUBLICATION:/)
    assert.doesNotMatch(veille.stdout, /constat impossible/)
    assert.equal(veille.stdout.trimEnd().split('\n').at(-1), `PUBLICATION: vert ${sha}`)
    assert.deepEqual(lireJournal(chemins.json, branche).verdict, juge.verdict)

    const avant = readFileSync(chemins.json, 'utf8')
    const relu = cli(['--veiller', vivant.run, ...constat], verrouEnLectureSeule + sansMkdir)
    assert.equal(relu.status, 0, relu.stdout + relu.stderr)
    assert.doesNotMatch(relu.stderr, /EROFS|PUBLICATION:/)
    assert.equal(relu.stdout.trimEnd().split('\n').at(-1), `PUBLICATION: vert ${sha}`)
    assert.equal(readFileSync(chemins.json, 'utf8'), avant)
  }

  ecrireJsonAtomique(chemins.json, mort)
  writeFileSync(chemins.log, 'preuve initiale\n')
  const avant = readFileSync(chemins.json, 'utf8')
  for (const constat of [[], ['--constat']]) {
    const refuse = cli(['--veiller', mort.run, ...constat], verrouEnLectureSeule)
    assert.equal(refuse.status, CODE_CONSTAT_IMPOSSIBLE, refuse.stdout + refuse.stderr)
    assert.match(refuse.stdout, /\[veille\] constat impossible .*EROFS.*\.constat\.verrou\./)
    assert.doesNotMatch(refuse.stdout + refuse.stderr, /PUBLICATION:/)
    assert.equal(readFileSync(chemins.json, 'utf8'), avant)
    assert.equal(readFileSync(chemins.log, 'utf8'), 'preuve initiale\n')
  }
  const train = cli([], verrouEnLectureSeule, 'publierTrain.mjs')
  assert.equal(train.status, CODE_ARRET_MOTEUR, train.stdout + train.stderr)
  assert.match(train.stderr, /PUBLICATION: rouge moteur — EROFS.*\.constat\.verrou\./)
  assert.equal(readFileSync(chemins.json, 'utf8'), avant)
  assert.equal(readFileSync(chemins.log, 'utf8'), 'preuve initiale\n')

  const autorise = cli(['--veiller', mort.run], '')
  assert.equal(autorise.status, CODE_ARRET_MOTEUR, autorise.stdout + autorise.stderr)
  const verdict = lireJournal(chemins.json, branche).verdict
  assert.match(verdict.constat.par, /^veille \d+$/)
  assert.match(autorise.stdout, /#2 file — rouge — INTERROMPUE/)
  assert.equal(autorise.stdout.trimEnd().split('\n').at(-1), ligneDePublication(verdict, sha))
  assert.ok(readFileSync(chemins.log, 'utf8').endsWith(ligneDePublication(verdict, sha) + '\n'))

  ecrireJsonAtomique(chemins.json, mort)
  const logAvant = readFileSync(chemins.log, 'utf8')
  const journalSeul = cli(['--veiller', mort.run], `
    const ajouter = fs.appendFileSync
    fs.appendFileSync = (chemin, ...args) => {
      if (chemin === log) throw erreur('EACCES', chemin)
      return ajouter(chemin, ...args)
    }
  `)
  assert.equal(journalSeul.status, CODE_ARRET_MOTEUR, journalSeul.stdout + journalSeul.stderr)
  assert.match(journalSeul.stdout, /\[veille\] constat impossible .*EACCES/)
  assert.equal(journalSeul.stdout.trimEnd().split('\n').at(-1), ligneDePublication(lireJournal(chemins.json, branche).verdict, sha))
  assert.equal(readFileSync(chemins.log, 'utf8'), logAvant)
})

test('#4630 CLI : --etapes lit le train en cache lecture seule', async (t) => {
  const branche = 'chantier/4630-etapes'
  const { racine, sha } = implantationDuCli({ branche })
  t.after(() => rmSync(racine, { recursive: true, force: true }))
  const { dossier, json, log } = cheminsDeJournal(racine, branche)
  const cache = dirname(dossier)
  const pidMort = 2 ** 31 - 1
  const autreTete = (sha[0] === '0' ? '1' : '0') + sha.slice(1)
  const journalEnVol = (pid) => {
    const lancement = Date.now()
    const run = idDeRun({ pid, lancement })
    const journal = entameDuRun(journalVide(branche), { run, pid, creation: performance.timeOrigin, fileTimeoutMin: 10 })
    journal.tete = sha
    transitionDuRun(journal, 'preflight', { etat: 'vert', tete: sha })
    transitionDuRun(journal, 'file', { etat: 'en-vol' })
    return journal
  }
  const vivant = journalEnVol(process.pid)
  const mort = journalEnVol(pidMort)
  const fini = { ...vivant, etapes: {}, verdict: { etat: 'vert' } }
  for (const { nom } of ETAPES) transitionDuRun(fini, nom, { etat: 'vert', tete: sha })
  const perime = { ...mort, tete: autreTete, etapes: { ...mort.etapes, preflight: { ...mort.etapes.preflight, tete: autreTete } } }

  const cli = ({ lectureRefusee = false, git = {} } = {}) => {
    const source = `
      import fs from 'node:fs'
      import { resolve, sep } from 'node:path'
      import { syncBuiltinESMExports } from 'node:module'
      const cache = ${JSON.stringify(cache)}
      const json = ${JSON.stringify(json)}
      const erreur = (code, chemin) => Object.assign(new Error(code + ': ' + chemin), { code })
      const dansLeCache = (chemin) => typeof chemin === 'string' &&
        (resolve(chemin) === cache || resolve(chemin).startsWith(cache + sep))
      const refuser = (chemin) => {
        process.stderr.write('tentative d’écriture : ' + chemin + '\\n')
        throw erreur('EROFS', chemin)
      }
      for (const nom of ['mkdirSync', 'writeFileSync', 'appendFileSync', 'linkSync', 'renameSync', 'unlinkSync', 'rmSync']) {
        const geste = fs[nom]
        fs[nom] = (chemin, ...args) => {
          if (dansLeCache(chemin)) refuser(chemin)
          return geste(chemin, ...args)
        }
      }
      const ouvrir = fs.openSync
      fs.openSync = (chemin, mode, ...args) => {
        if (dansLeCache(chemin) && !['r', 'rs', fs.constants.O_RDONLY].includes(mode)) refuser(chemin)
        return ouvrir(chemin, mode, ...args)
      }
      if (${lectureRefusee}) {
        const lire = fs.readFileSync
        fs.readFileSync = (chemin, ...args) => {
          if (chemin === json) throw erreur('EACCES', chemin)
          return lire(chemin, ...args)
        }
      }
      const tuer = process.kill
      process.kill = (pid, signal) => {
        if (signal === 0 && pid === ${pidMort}) throw erreur('ESRCH', pid)
        return tuer(pid, signal)
      }
      syncBuiltinESMExports()
    `
    const vu = spawnSync(process.execPath, ['--import', 'data:text/javascript,' + encodeURIComponent(source), join(racine, 'scripts/ops/publier.mjs'), '--etapes'], {
      cwd: racine, encoding: 'utf8', timeout: 15_000,
      env: { ...envDeDepotForge(), ...git, WFRP_PUBLIER_ENFANT: '', WFRP_PUBLIER_LOG: '' },
    })
    assert.ifError(vu.error)
    assert.doesNotMatch(vu.stderr, /tentative d’écriture/)
    return vu
  }
  const verifierVue = (vu, journal, etat) => {
    assert.equal(vu.status, 0, vu.stdout + vu.stderr)
    assert.equal(vu.stderr, '')
    assert.doesNotMatch(vu.stdout, /PUBLICATION:/)
    const [titre, tetes, train, ...etapes] = vu.stdout.trimEnd().split('\n')
    assert.equal(titre, `publication ${branche} — journal ${json}`)
    assert.equal(tetes, `base=— tete=${journal?.tete ?? '—'} (publiée) · HEAD=${sha} (vivante) ejections=0 run=${journal?.run ?? '—'}`)
    assert.equal(train, `train : ${etat}`)
    return etapes
  }
  const positionFile = `${ETAPES.findIndex(({ nom }) => nom === 'file') + 1}/${ETAPES.length}`
  await t.test('cache et journal absents', () => {
    assert.ok(!existsSync(cache))
    const etapes = verifierVue(cli(), null, 'aucun')
    assert.equal(etapes[0], '  preflight  à faire')
    assert.equal(etapes.at(-1), 'reprise : preflight')
    assert.ok(!existsSync(cache))
  })

  mkdirSync(dossier, { recursive: true })
  writeFileSync(log, 'preuve initiale\n')
  const verifierDisque = (avant) => {
    assert.deepEqual(readFileSync(json), avant)
    assert.equal(readFileSync(log, 'utf8'), 'preuve initiale\n')
    assert.deepEqual(readdirSync(dossier).sort(), [basename(json), basename(log)].sort())
  }
  for (const { nom, journal, etat, reprise } of [
    { nom: 'vivant', journal: vivant, etat: `en-vol — file ${positionFile}`, reprise: 'push-branche' },
    { nom: 'vivant sur une autre tête', journal: { ...vivant, tete: autreTete }, etat: `en-vol — file ${positionFile}`, reprise: 'push-branche' },
    { nom: 'fini', journal: fini, etat: `vert — fin ${ETAPES.length}/${ETAPES.length}`, reprise: 'rien à jouer (tout est vert pour cette tête)' },
    { nom: 'mort sans verdict', journal: mort, etat: `mort — file ${positionFile}`, reprise: 'push-branche' },
    { nom: 'mort périmé', journal: perime, etat: `périmé — file ${positionFile}`, reprise: 'preflight' },
  ]) {
    await t.test(nom, () => {
      ecrireJsonAtomique(json, journal)
      const avant = readFileSync(json)
      const etapes = verifierVue(cli(), journal, etat)
      assert.equal(etapes.at(-1), `reprise : ${reprise}`)
      verifierDisque(avant)
    })
  }

  for (const { nom, journal, options, cause } of [
    { nom: 'lecture du journal refusée', journal: JSON.stringify(vivant), options: { lectureRefusee: true }, cause: 'EACCES' },
    { nom: 'JSON illisible', journal: '{', cause: 'journal illisible' },
    { nom: 'JSON tableau', journal: '[]', cause: 'un objet JSON est attendu' },
    { nom: 'JSON null', journal: 'null', cause: 'un objet JSON est attendu' },
    { nom: 'JSON scalaire', journal: '42', cause: 'un objet JSON est attendu' },
    { nom: 'refus de Git à la lecture de HEAD', journal: JSON.stringify(vivant), options: { git: envGitFeint([
      { si: ['HEAD^{commit}'], status: 128, stderr: 'fatal: tête Git illisible\n' },
    ]) }, cause: 'fatal: tête Git illisible' },
  ]) {
    await t.test(nom, () => {
      writeFileSync(json, journal)
      const avant = readFileSync(json)
      const vu = cli(options)
      assert.equal(vu.status, CODE_ARRET_MOTEUR, vu.stdout + vu.stderr)
      assert.equal(vu.stdout, '')
      assert.match(vu.stderr, /PUBLICATION: rouge moteur/)
      assert.ok(vu.stderr.includes(cause), vu.stderr)
      if (!options?.git) assert.ok(vu.stderr.includes(json), vu.stderr)
      verifierDisque(avant)
    })
  }

  await t.test('objet HEAD manquant dans le dépôt réel', () => {
    const avant = readFileSync(json)
    rmSync(join(racine, '.git', 'objects', sha.slice(0, 2), sha.slice(2)))
    const vu = cli()
    assert.equal(vu.status, CODE_ARRET_MOTEUR, vu.stdout + vu.stderr)
    assert.equal(vu.stdout, '')
    const verdict = vu.stderr.trimEnd().split('\n').at(-1)
    assert.match(verdict, /^PUBLICATION: rouge moteur — /)
    assert.ok(verdict.includes(`dépôt corrompu : HEAD → ${sha} manquant`), vu.stderr)
    verifierDisque(avant)
  })
})
