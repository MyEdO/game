/** Le lanceur de sessions : broker, WT, JobHost, mesure transitoire. */
import test from 'node:test'
import fs from 'node:fs'
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, rmSync, readFileSync, writeFileSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, dirname } from 'node:path'
import { Readable } from 'node:stream'
import { spawnSync, spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { creerSessions, envAgent, ligneControleur, mesurerProcessus } from './session-runtime.mjs'
import { refusSession } from './session-rejeu.mjs'
import { lancerSession, optionsSession, profilTerminal, executableNatif, verifierContratAgent, commandeSession } from './session.mjs'
import { lancerDetache } from '../guards/lib/lancerDetache.mjs'
import { BORNE_D_APPEL_MS } from '../hooks/appel-borne-guard.mjs'
import { BORNE_DE_SONDE_S } from './sonde.mjs'
import { prefixeDeRefus } from '../guards/lib/categorieDeRefus.mjs'
import { banc, hooksBanc, horlogeFactice, identite, racineScripts } from './session.testkit.mjs'

const CODEX_GLOBAL = { choisir: (globale) => ({ executable: globale(), version: null }), miseAJour: () => {} }

test('lanceur injecté : Codex sans fichier de profil, capacité une fois, bootstrap nonce consommé, refus natif avant WT, aucun argument jeton', async (t) => {
  const b = banc(t)
  const consigne = join(b.dossier, 'consigne.md'); writeFileSync(consigne, 'consigne réelle')
  const options = { ticket: 2461, nom: 'banc', agent: 'codex', worktree: b.dossier, consigne }
  let ouvert = 0, argv, env
  const gestes = {
    contexte: () => ({ racine: b.dossier, gitCommun: b.dossier, worktree: b.dossier, branche: 'chantier/2461', head: 'a'.repeat(40) }),
    terminal: () => ({ nom: 'PS', closeOnExit: 'graceful' }), natif: () => b.fichiers.codex, contrat: () => true, ...CODEX_GLOBAL,
    sessionsDe: () => b.sessions, env: { WFRP_SESSION_JETON: 'ancien', GH_TOKEN: 'feint', GITHUB_TOKEN: 'feint' },
    lancerWT: (exe, args, opts) => { ouvert++; argv = args; env = opts.env; assert.equal(exe, 'wt.exe'); const c = b.sessions.lister().cartes.find((c) => c.nom === 'banc'); b.sessions.revendiquer(c.sessionId, undefined, { controleur: identite(10), jobHost: identite(30) }); return { status: 0 } },
  }
  await assert.rejects(lancerSession(options, { ...gestes, natif: () => { throw new Error('AGENT NATIF ABSENT : banc') } }), /AGENT NATIF ABSENT/)
  assert.equal(ouvert, 0)
  const r = await lancerSession(options, gestes)
  assert.equal('profilExiste' in b.sessions.lire(r.sessionId), false)
  assert.ok(r.jeton); assert.ok(r.veille.includes('attendre'))
  assert.ok(!argv.join(' ').includes(r.jeton)); assert.ok(argv.includes('0'))
  assert.equal(env.WFRP_SESSION_JETON, undefined); assert.equal(env.GH_TOKEN, 'feint'); assert.equal(env.GITHUB_TOKEN, 'feint')
  assert.equal(env.WFRP_SESSION_REVENDICATION, undefined)
  assert.equal(r.etat, 'vivante')
  assert.throws(() => readFileSync(join(b.dossier, `${r.sessionId}.bootstrap`)), /ENOENT/)
  assert.throws(() => optionsSession(['fermer', '2461', '--jeton', 'secret']), /OPTION REFUSÉE/)
})

async function handleLancement(t, argv, broker, cwd) {
  let suivi, enfant
  const statut = await commandeSession(['lancer', ...argv, '--detache'], {
    cwd, stdout: { write: (s) => { suivi = JSON.parse(s) } },
    lancer: () => assert.fail('travail de lancement dans le parent'),
    detacher: (appel) => {
      enfant = appel
      t.after(() => rmSync(appel.args[1], { recursive: true, force: true }))
      return broker ? broker(appel) : 123
    },
  })
  assert.equal(statut, 0)
  assert.equal(enfant.fdLog, 'ignore')
  assert.equal(suivi.etat, 'detache')
  return { suivi, enfant }
}

for (const [agent, fenetre, journalBloque] of [['codex', 340_000, false], ['claude', 355_000, false], ['codex', 340_000, true]]) {
  test(`#3176 — ${agent} : reçu après 270 s, fermeture par la capacité publiée avant WT (journal ${journalBloque ? 'bloqué' : 'lisible'})`, async (t) => {
    let reprise, recu, cheminRecu
    const b = banc(t, { auSommeil: (sessions, vivants) => {
      if (recu) {
        b.avance(280_000)
        writeFileSync(cheminRecu, JSON.stringify({ ...recu, date: new Date(Date.parse(recu.date) + 280_000).toISOString() }))
        recu = undefined
      } else {
        sessions.sortie(reprise.sessionId, { codeAgent: 0, arret: true })
        vivants.delete(10); vivants.delete(30)
      }
    } })
    const argv = ['--nom', 'lot', '--agent', agent, '--consigne', '42.md', '--json', '--executable', b.fichiers[agent], '--profil-wt', 'PS', '--worktree', '.']
    const { suivi, enfant } = await handleLancement(t, argv, undefined, b.dossier)
    assert.deepEqual(enfant.args.slice(2), ['lancer', ...argv])
    assert.equal(enfant.cwd, b.dossier)
    assert.equal(existsSync(suivi.code), false)
    writeFileSync(join(b.dossier, '42.md'), 'consigne')
    if (journalBloque) mkdirSync(suivi.log)
    const lancement = commandeSession(enfant.args, { cwd: enfant.cwd, lancer: (options, gestes) => lancerSession(options, {
      ...gestes, contexte: (worktree) => ({ worktree, gitCommun: b.dossier, branche: 'b', racine: b.dossier, head: 'a'.repeat(40) }),
      natif: (_, executable) => executable, contrat: () => {}, terminal: ({ nom }) => ({ nom }), sessionsDe: () => b.sessions,
      lancerWT: (_exe, args, parametres) => {
        reprise = JSON.parse(readFileSync(suivi.reprise, 'utf8'))
        assert.match(reprise.sessionId, /^[0-9a-f-]{36}$/)
        assert.match(reprise.jeton, /^[0-9a-f]{64}$/)
        assert.equal(reprise.transport, 'stdin'); assert.equal(reprise.action, 'fermer')
        assert.ok(!JSON.stringify([args, parametres.env]).includes(reprise.jeton))
        const carte = b.sessions.revendiquer(reprise.sessionId, undefined, { controleur: identite(10), jobHost: identite(30) })
        assert.equal(carte.demarrageJusqua - Date.parse(carte.date), fenetre)
        cheminRecu = join(b.dossier, `${reprise.sessionId}.sessionstart`)
        recu = JSON.parse(readFileSync(cheminRecu, 'utf8')); rmSync(cheminRecu)
        return { status: 0 }
      },
    }) })
    if (journalBloque) {
      await assert.rejects(lancement)
      assert.equal(existsSync(suivi.code), false)
      assert.equal(b.sessions.etat(reprise.sessionId).etat, 'vivante')
    } else {
      assert.equal(await lancement, 0, readFileSync(suivi.log, 'utf8'))
      const verdict = JSON.parse(readFileSync(suivi.log, 'utf8'))
      assert.equal(verdict.sessionId, reprise.sessionId); assert.equal(verdict.jeton, reprise.jeton)
      assert.equal(verdict.etat, 'vivante'); assert.equal(readFileSync(suivi.code, 'utf8'), '0')
      if (process.platform !== 'win32') assert.equal(fs.statSync(suivi.log).mode & 0o777, 0o600)
    }
    if (process.platform !== 'win32') {
      assert.equal(fs.statSync(dirname(suivi.code)).mode & 0o777, 0o700)
      assert.equal(fs.statSync(suivi.reprise).mode & 0o777, 0o600)
    }
    assert.equal(await commandeSession(['fermer', reprise.sessionId, '--json'], {
      stdin: Readable.from([readFileSync(suivi.reprise)]), env: {}, contexte: () => ({ gitCommun: b.dossier }),
      sessionsDe: () => b.sessions, stdout: { write: (s) => assert.equal(JSON.parse(s).etat, 'sortie') },
    }), 0)
    assert.equal(b.sessions.etat(reprise.sessionId).etat, 'fermee')
  })
}

test('#3176 — erreur du broker avant ou après la revendication du lancement', async (t) => {
  let argsTardifs, enCours
  const erreur = new Error('broker indéterminé')
  await assert.rejects(handleLancement(t, ['42.md'], (appel) => { argsTardifs = appel.args; throw erreur }), (e) => e === erreur)
  assert.equal(await commandeSession(argsTardifs, { lancer: () => assert.fail('lancement annulé') }), 1)
  const { suivi } = await handleLancement(t, ['42.md'], (appel) => {
    enCours = commandeSession(appel.args, { lancer: () => { throw new Error('refus du contrôleur') } })
    throw erreur
  })
  assert.equal(suivi.diagnostic, erreur.message)
  assert.equal(await enCours, 1)
  assert.equal(JSON.parse(readFileSync(suivi.log, 'utf8')).refus.raison, 'refus du contrôleur')
  assert.equal(readFileSync(suivi.code, 'utf8'), '1')
})

test('#3176 — écriture de reprise refusée avant WT, écriture finale refusée après WT', async (t) => {
  for (const fichier of ['reprise', 'log']) {
    const b = banc(t)
    const { suivi, enfant } = await handleLancement(t, ['42.md'], undefined, b.dossier)
    writeFileSync(join(b.dossier, '42.md'), 'consigne')
    mkdirSync(suivi[fichier])
    let ouvert = 0
    const fin = commandeSession(enfant.args, { cwd: b.dossier, lancer: (o, gestes) => lancerSession(o, {
      ...gestes, contexte: (worktree) => ({ worktree, gitCommun: b.dossier, branche: 'b', racine: b.dossier, head: 'a'.repeat(40) }),
      natif: () => b.fichiers.claude, contrat: () => {}, terminal: () => ({ nom: 'PS' }), sessionsDe: () => b.sessions,
      lancerWT: () => { ouvert++; return { status: 1 } },
    }) })
    if (fichier === 'reprise') {
      assert.equal(await fin, 1)
      assert.equal(ouvert, 0)
      assert.equal(readFileSync(suivi.code, 'utf8'), '1')
    } else {
      await assert.rejects(fin)
      assert.equal(ouvert, 1)
      assert.equal(existsSync(suivi.code), false)
      const r = JSON.parse(readFileSync(suivi.reprise, 'utf8'))
      assert.equal(b.sessions.etat(r.sessionId).etat, 'echec-reservation')
    }
    const [carte] = b.sessions.lister().cartes
    assert.equal(carte.etat, 'echec-reservation')
    assert.equal(existsSync(join(b.dossier, `${carte.sessionId}.bootstrap`)), false)
  }
})

test('#3176 — le budget du parent Windows se limite au broker CIM, chaque sonde tient dans un appel', async (t) => {
  let timeoutMs
  await handleLancement(t, ['42.md'], (appel) => lancerDetache({
    ...appel, plateforme: 'win32', executerSync: (_exe, _args, options) => {
      timeoutMs = options.timeout
      return { status: 0, stdout: '{"ReturnValue":0,"ProcessId":42}' }
    },
  }))
  assert.equal(timeoutMs, 10_000)
  assert.ok(timeoutMs < BORNE_D_APPEL_MS && BORNE_DE_SONDE_S * 1000 < BORNE_D_APPEL_MS)
})

test('#3176 — CLI détachée réelle : sonde du handle depuis un cwd extérieur au dépôt', (t) => {
  const cwd = mkdtempSync(join(tmpdir(), "hors dépôt d'ops $variable-"))
  t.after(() => rmSync(cwd, { recursive: true, force: true }))
  const env = { ...process.env, TMPDIR: cwd, TMP: cwd, TEMP: cwd }
  const cli = spawnSync(process.execPath, [join(racineScripts, 'scripts/ops/session.mjs'), 'lancer', '42.md', '--worktree', join(cwd, 'absent'), '--detache', '--json'], { cwd, env, encoding: 'utf8', timeout: 20_000 })
  assert.equal(cli.status, 0, cli.stderr)
  const suivi = JSON.parse(cli.stdout)
  const windows = process.platform === 'win32'
  const sonde = spawnSync(windows ? 'powershell.exe' : 'sh', [
    ...(windows ? ['-NoProfile', '-Command'] : ['-c']), (windows ? suivi.sondePowerShell : suivi.sonde) + ' --borne 15' + (windows ? '; exit $LASTEXITCODE' : ''),
  ], { cwd, env, encoding: 'utf8', timeout: 20_000 })
  assert.equal(sonde.status, 1, sonde.stderr)
  assert.match(sonde.stdout, /WORKTREE ABSENT/)
  assert.equal(existsSync(suivi.reprise), false)
})

test('fermer attend cleanup du host ; crash contrôleur avec agent vivant donne orpheline et refuse arrêt', async (t) => {
  const b = banc(t), r = b.reserver(); b.revendiquer(r)
  b.sessions.agentDemarre(r.carte.sessionId, identite(20))
  const ferme = b.sessions.fermer('banc', r.jeton, { timeoutMs: 100 })
  b.sessions.sortie(r.carte.sessionId, { codeAgent: 0, arret: true })
  b.vivants.delete(20); b.vivants.delete(10)
  assert.equal((await ferme).etat, 'indeterminee')
  b.vivants.delete(30)
  assert.equal(b.sessions.ackArret(r.carte.sessionId, b.sessions.lire(r.carte.sessionId).demandeId).codeEnveloppe, 0)
  const autre = b.reserver({ ticket: 2, nom: 'crash' }); b.vivants.set(10, identite(10)); b.vivants.set(20, identite(20)); b.vivants.set(30, identite(30)); b.revendiquer(autre)
  b.sessions.agentDemarre(autre.carte.sessionId, identite(20)); b.vivants.delete(10)
  assert.equal(b.sessions.lister().cartes.find((c) => c.nom === 'crash').etatMesure, 'orpheline')
  assert.throws(() => b.sessions.demanderArret('crash', autre.jeton), /CONTRÔLE PERDU/)
  assert.ok(b.vivants.has(20))
})

test('lanceur WT échoué conserve raison ; carte voisine inchangée', async (t) => {
  const b = banc(t), consigne = join(b.dossier, 'consigne.md'); writeFileSync(consigne, 'faire')
  b.sessions.ecrireCarte({ sessionId: 'voisine', producteur: '#2281', ticket: 50, nom: 'voisine', metier: { observation: 1 } })
  const avant = readFileSync(join(b.dossier, 'voisine.json'), 'utf8')
  await assert.rejects(lancerSession({ ticket: 2461, nom: 'banc', agent: 'claude', worktree: b.dossier, consigne }, {
    contexte: () => ({ racine: b.dossier, gitCommun: b.dossier, worktree: b.dossier, branche: 'chantier/2461', head: 'a'.repeat(40) }),
    terminal: () => ({ nom: 'PS' }), natif: () => b.fichiers.claude, contrat: () => true, sessionsDe: () => b.sessions, lancerWT: () => ({ error: new Error('refus banc'), status: null }), env: {},
  }), /WT SPAWN ÉCHOUÉ/)
  assert.match(b.sessions.lister().cartes.find((c) => c.nom === 'banc').raison, /refus banc/)
  assert.equal(readFileSync(join(b.dossier, 'voisine.json'), 'utf8'), avant)
})

test('lanceur : WT thrown libère nonce ; erreur après claim demande arrêt et attend host', async (t) => {
  for (const revendique of [false, true]) {
    let id, attenduHost = false
    const b = banc(t, { auSommeil: (sessions, vivants) => {
      if (!revendique) return
      const c = sessions.lire(id)
      assert.equal(c.etat, 'arret-demande')
      assert.ok(existsSync(join(b.dossier, `${id}.stop`)))
      assert.equal(c.issueSortie, undefined)
      assert.equal(c.codeEnveloppe, undefined)
      attenduHost = true
      sessions.sortie(id, { codeAgent: null, arret: true }); vivants.clear()
    } })
    const consigne = join(b.dossier, 'consigne.md'); writeFileSync(consigne, 'faire')
    await assert.rejects(lancerSession({ ticket: 2461, nom: 'banc', agent: 'claude', consigne }, {
      contexte: () => ({ racine: b.dossier, gitCommun: b.dossier, worktree: b.dossier, branche: 'chantier/2461', head: 'a'.repeat(40) }),
      terminal: () => ({ nom: 'PS' }), natif: () => b.fichiers.claude, contrat: () => true, sessionsDe: () => b.sessions, env: {},
      lancerWT: () => {
        id = b.sessions.lister().cartes.find((c) => c.nom === 'banc').sessionId
        if (revendique) { b.sessions.revendiquer(id, undefined, { controleur: identite(10), jobHost: identite(30) }); return { status: 1, stderr: 'erreur après claim' } }
        throw new Error('throw WT')
      },
    }), /WT SPAWN ÉCHOUÉ/)
    const c = b.sessions.lire(id)
    assert.equal(c.etat, revendique ? 'fermee' : 'echec-reservation')
    assert.equal(attenduHost, revendique)
    assert.equal(existsSync(join(b.dossier, `${id}.bootstrap`)), false)
    if (!revendique) { assert.match(c.raison, /throw WT/); assert.equal(c.codeEnveloppe, undefined) }
  }
})

test('lanceur : absence contrôleur échoue, claim rapide et sortie naturelle rapide observés', async (t) => {
  for (const mode of ['absent', 'vivante', 'sortie']) {
    const b = banc(t), consigne = join(b.dossier, 'consigne.md'); writeFileSync(consigne, 'faire')
    const lancement = lancerSession({ ticket: 2461, nom: 'banc', agent: 'claude', consigne }, {
      contexte: () => ({ racine: b.dossier, gitCommun: b.dossier, worktree: b.dossier, branche: 'chantier/2461', head: 'a'.repeat(40) }),
      terminal: () => ({ nom: 'PS' }), natif: () => b.fichiers.claude, contrat: () => true, sessionsDe: () => b.sessions, env: {},
      lancerWT: () => {
        const id = b.sessions.lister().cartes.find((c) => c.nom === 'banc').sessionId
        if (mode !== 'absent') b.sessions.revendiquer(id, undefined, { controleur: identite(10), jobHost: identite(30) })
        if (mode === 'sortie') { b.sessions.sortie(id, { codeAgent: 0 }); b.vivants.clear() }
        return { status: 0 }
      },
    })
    if (mode === 'absent') await assert.rejects(lancement, /DÉMARRAGE ÉCHOUÉ/)
    else assert.equal((await lancement).etat, mode === 'sortie' ? 'fermee' : 'vivante')
  }
})

test('raccord : WT zéro après fermeture sans claim refuse faux succès', async (t) => {
  const b = banc(t), consigne = join(b.dossier, 'consigne.md'); writeFileSync(consigne, 'faire')
  let reservation
  await assert.rejects(lancerSession({ ticket: 2461, nom: 'banc', agent: 'claude', consigne }, {
    contexte: () => ({ racine: b.dossier, gitCommun: b.dossier, worktree: b.dossier, branche: 'chantier/2461', head: 'a'.repeat(40) }),
    terminal: () => ({ nom: 'PS' }), natif: () => b.fichiers.claude, contrat: () => true, env: {},
    sessionsDe: () => ({ ...b.sessions, reserver: (p) => { reservation = b.sessions.reserver(p); return reservation } }),
    lancerWT: () => { b.sessions.demanderArret(reservation.carte.sessionId, reservation.jeton); return { status: 0 } },
  }), /DÉMARRAGE ÉCHOUÉ/)
})

test('raccord : WT erreur après claim conserve raison et événement unique après sortie superviseur', async (t) => {
  let id
  const b = banc(t, { auSommeil: (sessions, vivants) => {
    assert.equal(sessions.lire(id).etat, 'arret-demande')
    sessions.sortie(id, { codeAgent: null, arret: true, raison: undefined }); vivants.clear()
  } }), consigne = join(b.dossier, 'consigne.md'); writeFileSync(consigne, 'faire')
  await assert.rejects(lancerSession({ ticket: 2461, nom: 'banc', agent: 'claude', consigne }, {
    contexte: () => ({ racine: b.dossier, gitCommun: b.dossier, worktree: b.dossier, branche: 'chantier/2461', head: 'a'.repeat(40) }),
    terminal: () => ({ nom: 'PS' }), natif: () => b.fichiers.claude, contrat: () => true, env: {}, sessionsDe: () => b.sessions,
    lancerWT: () => { id = b.sessions.lister().cartes.find((c) => c.nom === 'banc').sessionId; b.sessions.revendiquer(id, undefined, { controleur: identite(10), jobHost: identite(30) }); return { status: 1, stderr: 'diagnostic WT original' } },
  }), /WT SPAWN ÉCHOUÉ/)
  const c = b.sessions.lire(id)
  assert.equal(c.etat, 'fermee'); assert.equal(c.raison, '[transitoire · retentable] WT SPAWN ÉCHOUÉ : diagnostic WT original'); assert.equal(c.issueSortie, 'echec')
  assert.equal(c.evenements.filter((e) => e.type === 'échec').length, 1)
  assert.equal(c.evenements.filter((e) => e.type === 'clôture').length, 1)
})

test('profil WT JSONC default/override : never refusé, profil absent refusé', (t) => {
  const b = banc(t), chemin = join(b.dossier, 'settings.json')
  writeFileSync(chemin, '{ // mesure\n "defaultProfile":"id", "profiles":{"defaults":{"closeOnExit":"never"}, "list":[{"guid":"id","name":"PS"},{"guid":"autre","name":"Compatible","closeOnExit":"graceful"}]}}')
  assert.throws(() => profilTerminal({ chemin }), /INCOMPATIBLE/)
  assert.equal(profilTerminal({ chemin, nom: 'Compatible' }).closeOnExit, 'graceful')
  assert.throws(() => profilTerminal({ chemin, nom: 'inconnu' }), /ABSENT/)
})

test('JobHost réel borné : child neutre sort42, descendant nettoyé, host sort0', { skip: process.platform !== 'win32', timeout: 30_000 }, (t) => {
  const b = banc(t), fixture = join(b.dossier, 'neutre.mjs'), pids = join(b.dossier, 'pids.json')
  writeFileSync(fixture, `import {spawn} from 'node:child_process'; import fs from 'node:fs'; const enfant=spawn(process.execPath,['-e','setInterval(()=>{},1000)'],{stdio:'inherit',shell:false}); fs.writeFileSync(${JSON.stringify(pids)},JSON.stringify({parent:process.pid,enfant:enfant.pid})); setTimeout(()=>process.exit(42),300);`)
  const commande = ligneControleur({ script: fixture, dossier: b.dossier, id: 'neutre' })
  const host = fileURLToPath(new URL('./session-process.ps1', import.meta.url))
  const vu = spawnSync('powershell.exe', ['-NoLogo', '-NoProfile', '-NonInteractive', '-File', host, '-Node', process.execPath, '-CommandLine', commande, '-Worktree', b.dossier, '-SessionId', '35d913d0-8f84-4abb-b52b-970d27e1ebd1', '-Terminal', join(b.dossier, 'signal-terminal.json'), '-JournalHote', join(b.dossier, 'journal-hote.log'), '-TimeoutMs', '10000'], { cwd: b.dossier, encoding: 'utf8', windowsHide: true, timeout: 20_000, env: envAgent(process.env) })
  assert.equal(vu.error, undefined, vu.error?.message)
  assert.equal(vu.status, 0, vu.stderr)
  assert.equal(vu.stderr, '', vu.stderr)
  const ids = JSON.parse(readFileSync(pids, 'utf8'))
  assert.equal(mesurerProcessus(ids.parent), null)
  assert.equal(mesurerProcessus(ids.enfant), null)
  console.log(`JOBHOST preuve : host=${vu.status}, parent=${ids.parent} absent, descendant=${ids.enfant} absent`)
})

test('JobHost erreurs contrôlées : image absente et timeout du child neutre rendent1, journalisent et nettoient', { skip: process.platform !== 'win32', timeout: 30_000 }, (t) => {
  const b = banc(t), fixture = join(b.dossier, 'bloque.mjs'), pids = join(b.dossier, 'pids.json')
  writeFileSync(fixture, `import fs from 'node:fs'; fs.writeFileSync(${JSON.stringify(pids)},JSON.stringify({pid:process.pid})); setInterval(()=>{},1000);`)
  const host = fileURLToPath(new URL('./session-process.ps1', import.meta.url))
  for (const node of [join(b.dossier, 'absent.exe'), process.execPath]) {
    const commande = ligneControleur({ node, script: fixture, dossier: b.dossier, id: 'neutre' })
    const vu = spawnSync('powershell.exe', ['-NoLogo', '-NoProfile', '-NonInteractive', '-File', host, '-Node', node, '-CommandLine', commande, '-Worktree', b.dossier, '-SessionId', '35d913d0-8f84-4abb-b52b-970d27e1ebd1', '-Terminal', join(b.dossier, 'signal-terminal.json'), '-JournalHote', join(b.dossier, 'journal-hote.log'), '-TimeoutMs', '3000'], { encoding: 'utf8', windowsHide: true, timeout: 15_000, env: envAgent(process.env) })
    assert.equal(vu.error, undefined)
    assert.equal(vu.status, 1)
    assert.match(vu.stderr, /session JobHost/)
    const diagnostic = readFileSync(join(b.dossier, 'journal-hote.log'), 'utf8')
    const code = node === process.execPath ? 'ETIMEDOUT' : 'ECLOTURE'
    assert.ok(diagnostic.includes(code)); assert.ok(vu.stderr.includes(code)); assert.ok(diagnostic.length <= 4096)
    if (node === process.execPath) { const ids = JSON.parse(readFileSync(pids, 'utf8')); assert.equal(mesurerProcessus(ids.pid), null); console.log(`JOBHOST erreur preuve : host=1, child=${ids.pid} absent après timeout`) }
  }
})

test('JobHost crash : fermeture du handle host tue la descendance kernel sans arrêt par PID', { skip: process.platform !== 'win32', timeout: 30_000 }, async (t) => {
  const b = banc(t), fixture = join(b.dossier, 'crash-host.mjs'), pids = join(b.dossier, 'pids.json')
  writeFileSync(fixture, `import fs from 'node:fs'; import {spawn} from 'node:child_process'; const enfant=spawn(process.execPath,['-e','setInterval(()=>{},1000)'],{stdio:'inherit',shell:false}); fs.writeFileSync(${JSON.stringify(pids)},JSON.stringify({parent:process.pid,enfant:enfant.pid})); setInterval(()=>{},1000);`)
  const commande = ligneControleur({ script: fixture, dossier: b.dossier, id: 'neutre' }), host = fileURLToPath(new URL('./session-process.ps1', import.meta.url))
  const child = spawn('powershell.exe', ['-NoLogo', '-NoProfile', '-NonInteractive', '-File', host, '-Node', process.execPath, '-CommandLine', commande, '-Worktree', b.dossier, '-SessionId', '35d913d0-8f84-4abb-b52b-970d27e1ebd1', '-Terminal', join(b.dossier, 'signal-terminal.json'), '-JournalHote', join(b.dossier, 'journal-hote.log'), '-TimeoutMs', '10000'], { encoding: 'utf8', stdio: 'ignore', windowsHide: true, env: envAgent(process.env) })
  const fin = new Promise((ok, non) => { child.once('error', non); child.once('exit', ok) })
  t.after(() => child.kill())
  let ids
  for (let i = 0; i < 100; i++) { try { ids = JSON.parse(readFileSync(pids, 'utf8')); break } catch { await new Promise((r) => setTimeout(r, 50)) } }
  assert.ok(ids, 'fixture neutre démarrée')
  child.kill(); await fin
  assert.equal(mesurerProcessus(ids.parent), null)
  assert.equal(mesurerProcessus(ids.enfant), null)
  console.log(`JOBHOST crash preuve : parent=${ids.parent} absent, descendant=${ids.enfant} absent`)
})

test('exécutable natif Codex résolu depuis le shim npm comme le lanceur ; ambiguïté et absence refusées', (t) => {
  const b = banc(t), triples = { x64: 'x86_64-pc-windows-msvc', arm64: 'aarch64-pc-windows-msvc' }
  const installer = (nom, { plateforme = 'imbrique', arch = 'x64', exe = true } = {}) => {
    const racine = join(b.dossier, nom), paquet = join(racine, 'node_modules', '@openai', 'codex')
    mkdirSync(paquet, { recursive: true }); writeFileSync(join(paquet, 'package.json'), '{"name":"@openai/codex"}'); writeFileSync(join(racine, 'codex.cmd'), '')
    const dossierPlateforme = { imbrique: join(paquet, 'node_modules', '@openai', `codex-win32-${arch}`), hisse: join(racine, 'node_modules', '@openai', `codex-win32-${arch}`) }[plateforme]
    if (dossierPlateforme) { mkdirSync(dossierPlateforme, { recursive: true }); writeFileSync(join(dossierPlateforme, 'package.json'), '{}') }
    const binaire = join(dossierPlateforme ?? paquet, 'vendor', triples[arch], 'bin', 'codex.exe')
    if (exe) { mkdirSync(join(binaire, '..'), { recursive: true }); writeFileSync(binaire, '') }
    return { shim: join(racine, 'codex.cmd'), binaire }
  }
  const where = (vus) => (exe, args, options) => { assert.equal(exe, 'where.exe'); assert.ok(options.timeout <= 10_000); const v = vus[args[0]]; return v ? { status: 0, stdout: `${v.join('\r\n')}\r\n` } : { status: 1, stdout: '' } }
  const meme = (a, z) => assert.equal(fs.realpathSync(a), fs.realpathSync(z))
  const imbrique = installer('imbrique'), hisse = installer('hisse', { plateforme: 'hisse', arch: 'arm64' }), repli = installer('repli', { plateforme: null }), vide = installer('vide', { exe: false })
  meme(executableNatif('codex', undefined, where({ 'codex.cmd': [imbrique.shim] }), { arch: 'x64' }), imbrique.binaire)
  meme(executableNatif('codex', undefined, where({ 'codex.cmd': [hisse.shim] }), { arch: 'arm64' }), hisse.binaire)
  meme(executableNatif('codex', undefined, where({ 'codex.cmd': [repli.shim] }), { arch: 'x64' }), repli.binaire)
  assert.equal(executableNatif('codex', undefined, where({ 'codex.exe': [imbrique.binaire], 'codex.cmd': [repli.shim] }), { arch: 'x64' }), imbrique.binaire)
  assert.throws(() => executableNatif('codex', undefined, where({ 'codex.cmd': [vide.shim] }), { arch: 'x64' }), /AGENT NATIF ABSENT/)
  assert.throws(() => executableNatif('codex', undefined, where({}), { arch: 'x64' }), /AGENT NATIF ABSENT/)
  assert.throws(() => executableNatif('codex', undefined, where({ 'codex.cmd': [imbrique.shim, repli.shim] }), { arch: 'x64' }), /AGENT NATIF AMBIGU/)
  assert.throws(() => executableNatif('codex', undefined, where({ 'codex.cmd': [imbrique.shim] }), { arch: 'ia32' }), /AGENT NATIF ABSENT/)
  assert.throws(() => executableNatif('claude', undefined, where({ 'claude.cmd': [imbrique.shim] }), { arch: 'x64' }), /AGENT NATIF ABSENT : claude\.exe/)
})

test('#3178 : lanceur refuse le worktree occupé sans carte ni réservation orpheline', async (t) => {
  for (const argv of [
    ['lancer', '2461.md', '--nom', 's2461-c1'],
    ['lancer', '2461.md', '--nom', 's2461-c1', '--worktree', '.'],
    ['lancer', '2461.md', '--ticket', '2462'],
  ]) {
    const b = banc(t), worktree = join(b.dossier, 'W')
    mkdirSync(worktree); writeFileSync(join(worktree, '2461.md'), 'faire')
    const parent = b.reserver({ nom: 's2461', worktree }); b.revendiquer(parent)
    const avant = fs.readdirSync(b.dossier).sort()
    let lances = 0
    await assert.rejects(lancerSession(optionsSession(argv), {
      cwd: worktree, contexte: (w) => ({ racine: b.dossier, gitCommun: b.dossier, worktree: w, branche: 'chantier/2461', head: 'a'.repeat(40) }),
      terminal: () => ({ nom: 'PS' }), natif: () => b.fichiers.claude, contrat: () => true, preflight: async () => hooksBanc.claude,
      sessionsDe: () => b.sessions, lancerWT: () => { lances++; return { status: 0 } }, env: {},
    }), /COLLISION.*--worktree.*ops:chantier/)
    assert.equal(lances, 0)
    assert.deepEqual(fs.readdirSync(b.dossier).sort(), avant)
    assert.equal(b.sessions.lire(parent.carte.sessionId).etat, 'vivante')
  }
  const b = banc(t), worktree = join(b.dossier, 'W')
  mkdirSync(worktree); mkdirSync(join(b.dossier, 'W2'))
  b.reserver({ nom: 'reservee', worktree })
  assert.throws(() => b.reserver({ nom: 'autre', worktree: join(worktree, '.'), ticket: 9 }), /COLLISION.*--worktree/)
  const distinct = b.reserver({ nom: 'distinct', worktree: join(b.dossier, 'W2') })
  assert.equal(distinct.carte.etat, 'reservee')
})

test('correction 2 : lancer consigne relative, Claude défaut depuis main, Codex hors chantier comme Claude, worktree absent refusé aux deux', async (t) => {
  const b = banc(t), consigne = join(b.dossier, '2461.md'); writeFileSync(consigne, 'ouvrir le chantier'); writeFileSync(join(b.dossier, '2462.md'), 'ouvrir le chantier')
  const options = optionsSession(['lancer', '2461.md'])
  let wt = 0
  const gestes = {
    cwd: b.dossier, contexte: (worktree) => ({ racine: b.dossier, gitCommun: b.dossier, worktree, branche: 'main', head: 'a'.repeat(40) }),
    terminal: () => ({ nom: 'PS' }), natif: () => b.fichiers.claude, contrat: () => true, ...CODEX_GLOBAL,
    sessionsDe: () => b.sessions, lancerWT: () => { wt++; const c = b.sessions.lister().cartes.find((c) => c.etat === 'reservee'); b.sessions.revendiquer(c.sessionId, undefined, { controleur: identite(10), jobHost: identite(30) }); return { status: 0 } }, env: {},
  }
  const r = await lancerSession(options, gestes), c = b.sessions.lire(r.sessionId)
  assert.equal(c.agent, 'claude'); assert.equal(c.nom, 's2461'); assert.equal(c.ticket, 2461); assert.equal(c.worktree, b.dossier); assert.equal(c.branche, 'main')
  assert.equal(wt, 1)
  await assert.rejects(lancerSession(options, gestes), /COLLISION.*s2461.*--nom/)
  assert.equal(wt, 1)
  const worktreeEnfant = join(b.dossier, 'enfant'); mkdirSync(worktreeEnfant)
  const enfant = await lancerSession(optionsSession(['lancer', '2461.md', '--agent', 'codex', '--nom', 's2461-c1', '--worktree', 'enfant']), { ...gestes, natif: () => b.fichiers.codex, preflight: async () => hooksBanc.codex })
  const carteEnfant = b.sessions.lire(enfant.sessionId)
  assert.equal(carteEnfant.ticket, c.ticket); assert.equal(carteEnfant.nom, 's2461-c1'); assert.equal(carteEnfant.worktree, worktreeEnfant)
  assert.equal(b.sessions.lire(r.sessionId).etat, 'vivante'); assert.equal(carteEnfant.etat, 'vivante')
  assert.equal(wt, 2)
  assert.throws(() => optionsSession(['lancer', 'lettre.md']), /TICKET/)
  assert.equal(optionsSession(['lancer', 'lettre.md', '--ticket', '3']).ticket, 3)
  const accepte = { ticket: 2462, consigne: '2462.md', nom: 's2462', agent: 'codex' }, absent = { ticket: 2463, consigne: '2463.md', nom: 's2463', worktree: 'absent' }
  for (const cas of [accepte, { ...absent, agent: 'claude' }, { ...absent, agent: 'codex' }]) {
    const lancement = lancerSession(cas, { ...gestes, natif: () => b.fichiers[cas.agent] })
    if (cas.worktree) await assert.rejects(lancement, /WORKTREE ABSENT/, cas.agent)
    else { const carteCodex = b.sessions.lire((await lancement).sessionId); assert.equal(carteCodex.agent, 'codex'); assert.equal(carteCodex.branche, 'main'); assert.equal(carteCodex.worktree, b.dossier) }
    assert.equal(wt, 3)
  }
})

test('correction 3 : historique ne rend pas le ticket ambigu ; attendre dernière sortie', async (t) => {
  const b = banc(t), ancien = b.reserver(); b.revendiquer(ancien); b.sessions.sortie(ancien.carte.sessionId, { codeAgent: 0 }); b.vivants.clear()
  b.avance(1)
  const nouveau = b.reserver(); b.vivants.set(10, identite(10)); b.vivants.set(30, identite(30)); b.revendiquer(nouveau)
  const ferme = b.sessions.demanderArret('2461', nouveau.jeton)
  assert.equal(ferme.sessionId, nouveau.carte.sessionId)
  assert.equal(b.sessions.lire(ancien.carte.sessionId).demandeId, undefined)
  b.sessions.sortie(nouveau.carte.sessionId, { codeAgent: 0, arret: true }); b.vivants.clear()
  assert.equal((await b.sessions.attendre('2461', { timeoutMs: 0 })).carte.sessionId, nouveau.carte.sessionId)
})

test('correction 4 : sortie locale n’autorise pas relance tant que host vivant', (t) => {
  const b = banc(t), r = b.reserver(); b.revendiquer(r); b.sessions.sortie(r.carte.sessionId, { codeAgent: 0 })
  b.vivants.delete(10)
  assert.throws(() => b.reserver(), /COLLISION/)
  b.vivants.clear()
  assert.ok(b.reserver().carte.sessionId)
})

test('correction 5 : réconciliation clôture unique après cleanup ; expiration distincte', async (t) => {
  const b = banc(t), r = b.reserver(); b.revendiquer(r); b.sessions.sortie(r.carte.sessionId, { codeAgent: 0 })
  assert.equal(b.sessions.lister().evenements.filter((e) => e.type === 'clôture').length, 0)
  assert.equal(b.sessions.lire(r.carte.sessionId).etat, 'nettoyage')
  b.vivants.clear()
  const l = b.sessions.lister()
  assert.equal(l.evenements.filter((e) => e.type === 'clôture').length, 1)
  assert.equal(b.sessions.lire(r.carte.sessionId).etat, 'fermee')
  await b.sessions.attendre('banc', { timeoutMs: 0 })
  assert.equal(b.sessions.lister().evenements.filter((e) => e.type === 'clôture').length, 1)
  const expiree = b.reserver({ ticket: 8, nom: 'expiree' }); b.avance(61000)
  b.sessions.lister()
  const carte = b.sessions.lire(expiree.carte.sessionId)
  assert.equal(carte.etat, 'echec-reservation'); assert.equal(carte.codeEnveloppe, undefined)
  assert.equal(carte.evenements.filter((e) => e.type === 'clôture').length, 0)
  assert.equal(carte.evenements.filter((e) => e.type === 'échec').length, 1)
})

test('correction 6 : cartes null/tableau/propres invalides signalées, voisine visible intacte, mutations refusées', async (t) => {
  const b = banc(t), r = b.reserver()
  const invalides = { nul: null, tableau: [], mauvais: { producteur: 'ops:session', sessionId: 'mauvais', ticket: 'texte' } }
  for (const [id, carte] of Object.entries(invalides)) writeFileSync(join(b.dossier, `${id}.json`), JSON.stringify(carte))
  b.sessions.ecrireCarte({ sessionId: 'voisine', producteur: 'presence', champ: 'opaque' })
  const avant = readFileSync(join(b.dossier, 'voisine.json'), 'utf8')
  const liste = b.sessions.lister()
  assert.equal(liste.anomalies.length, 3)
  assert.deepEqual(liste.anomalies.map((a) => a.fichier).sort(), ['mauvais.json', 'nul.json', 'tableau.json'])
  assert.ok(liste.cartes.some((c) => c.sessionId === r.carte.sessionId))
  assert.ok(liste.cartes.some((c) => c.sessionId === 'voisine'))
  for (const id of Object.keys(invalides)) assert.throws(() => b.sessions.muter(id, () => {}), /CARTE INVALIDE/)
  for (const id of Object.keys(invalides)) assert.throws(() => b.sessions.etat(id), (e) => e.message.startsWith(`${prefixeDeRefus('panne')} CARTE INVALIDE : ${id}.json`) && e.message.split(prefixeDeRefus('panne')).length === 2)
  assert.equal(readFileSync(join(b.dossier, 'voisine.json'), 'utf8'), avant)
  let sortie = ''
  assert.equal(await commandeSession(['lister'], { cwd: b.dossier, stdout: { write: (texte) => { sortie += texte } }, contexte: () => ({ gitCommun: b.dossier }), sessionsDe: () => b.sessions }), 0)
  for (const fichier of liste.anomalies.map((a) => a.fichier)) assert.ok(sortie.includes(`ANOMALIE : ${fichier}`))
})

test('correction 7 : existence exe insuffisante, contrat CLI injecté requis avant réserve/WT', async (t) => {
  const b = banc(t), consigne = join(b.dossier, '2461.md'); writeFileSync(consigne, 'faire')
  let wt = 0, contrats = 0
  const gestes = { cwd: b.dossier, contexte: () => ({ racine: b.dossier, gitCommun: b.dossier, worktree: b.dossier, branche: 'chantier/2461', head: 'a'.repeat(40) }), terminal: () => ({ nom: 'PS' }), natif: () => b.fichiers.codex, ...CODEX_GLOBAL, sessionsDe: () => b.sessions, lancerWT: () => { wt++; return { status: 0 } }, env: {}, contrat: () => { contrats++; throw new Error('CONTRAT CLI INCOMPATIBLE') } }
  await assert.rejects(lancerSession({ ticket: 2461, consigne, nom: 'banc', agent: 'codex', worktree: b.dossier }, gestes), /CONTRAT CLI INCOMPATIBLE/)
  assert.equal(contrats, 1); assert.equal(wt, 0); assert.equal(b.sessions.lister().cartes.length, 0)
  const requis = ['--dangerously-bypass-hook-trust', '--config', '--listen']
  const executer = (omis) => (exe, args, options) => { assert.equal(exe, b.fichiers.codex); assert.equal(options.shell, false); assert.ok(options.timeout <= 10000); return { status: 0, stdout: args[0] === '--version' ? 'codex-cli 0.166.0' : args[0] === '--help' ? `Commands: app-server\n${requis.filter((x) => x !== '--listen' && x !== omis).join('\n')}` : omis === '--listen' ? '' : '--listen' } }
  verifierContratAgent('codex', b.fichiers.codex, { executer: executer(), env: {} })
  for (const omis of requis) assert.throws(() => verifierContratAgent('codex', b.fichiers.codex, { executer: executer(omis), env: {} }), new RegExp(`CONTRAT CLI INCOMPATIBLE : ${omis}`))
  assert.throws(() => verifierContratAgent('codex', b.fichiers.codex, { executer: (exe, args) => ({ status: 0, stdout: args[0] === '--version' ? 'codex-cli 0.166.0' : args[0] === '--help' ? `Commands: review\n${requis.join('\n')}` : requis.join('\n') }), env: {} }), /CONTRAT CLI INCOMPATIBLE : app-server/)
})

test('contrat CLI : timeout de mesure retentable, incompatibilité et exécutable absent non retentables', () => {
  const reponses = {
    '--help': 'app-server --dangerously-bypass-hook-trust --config',
    'app-server --help': '--listen',
  }
  for (const commande of ['--help', 'app-server --help']) {
    const message = `spawnSync codex.exe ETIMEDOUT (${commande})`
    assert.throws(() => verifierContratAgent('codex', 'codex.exe', {
      env: {},
      executer: (executable, args, options) => {
        assert.equal(executable, 'codex.exe')
        assert.equal(options.timeout, 10_000)
        const cle = args.join(' ')
        return cle === commande ? { error: Object.assign(new Error(message), { code: 'ETIMEDOUT' }), status: null } : { status: 0, stdout: reponses[cle] }
      },
    }), (e) => {
      assert.deepEqual(refusSession(e), { prefixe: '[transitoire · retentable]', categorie: 'transitoire', retentable: true, raison: `CONTRAT CLI NON MESURÉ : codex ${commande} — ${message}` })
      return true
    })
  }
  for (const vu of [
    { error: Object.assign(new Error('spawnSync codex.exe ENOENT'), { code: 'ENOENT' }), status: null },
    { status: 1, stderr: 'option refusée' },
  ]) {
    assert.throws(() => verifierContratAgent('codex', 'codex.exe', { env: {}, executer: () => vu }), (e) => {
      const refus = refusSession(e)
      assert.equal(refus.categorie, 'validation')
      assert.equal(refus.retentable, false)
      assert.match(refus.raison, /^CONTRAT CLI INCOMPATIBLE : /)
      assert.ok(refus.raison.includes(vu.error?.message ?? vu.stderr))
      return true
    })
  }
})

test('snapshot OS unique par passe pour plusieurs dizaines de cartes historiques', (t) => {
  const b = banc(t)
  for (let i = 0; i < 30; i++) { const r = b.reserver({ ticket: i + 1, nom: `s${i}` }); b.revendiquer(r); b.sessions.sortie(r.carte.sessionId, { codeAgent: 0 }); b.vivants.clear(); b.sessions.lister(); b.vivants.set(10, identite(10)); b.vivants.set(30, identite(30)) }
  let snapshots = 0, sondes = 0
  const sessions = creerSessions({ dossier: b.dossier, horloge: () => 2000, inventaire: () => { snapshots++; return [] }, processus: () => { sondes++; return null } })
  assert.equal(sessions.lister().cartes.length, 30)
  assert.equal(snapshots, 1); assert.equal(sondes, 0)
})

test('mesure hors verrou : réconciliation, revendication et arrêt laissent projeter Codex', (t) => {
  const b = banc(t), r = b.reserver({ agent: 'codex' })
  let snapshots = 0
  const sessions = creerSessions({ dossier: b.dossier, horloge: () => 2000, inventaire: () => {
    assert.equal(existsSync(join(b.dossier, 'registre.lock')), false, 'inventaire sans registre.lock')
    b.sessions.projectionCodex(r.carte.sessionId, { seq: ++snapshots })
    return [...b.vivants.values()]
  } })
  sessions.lister()
  sessions.revendiquer(r.carte.sessionId, r.nonce, { controleurPid: 10, jobHostPid: 30 })
  assert.equal(sessions.demanderArret(r.carte.sessionId, r.jeton).etat, 'arret-demande')
  assert.equal(snapshots, 3)
  assert.equal(sessions.lire(r.carte.sessionId).codex.seq, 3)
})

test('mesure périmée : naissance, revendication et changements de chaque identité restent indéterminés', (t) => {
  for (const changement of ['naissance', 'revendication', 'controleur', 'jobHost', 'agentProcessus', 'creation', 'absence']) {
    const b = banc(t), r = b.reserver()
    if (!['naissance', 'revendication'].includes(changement)) { b.revendiquer(r); b.sessions.agentDemarre(r.carte.sessionId, identite(20)) }
    let id = r.carte.sessionId, premiere = true
    const sessions = creerSessions({ dossier: b.dossier, horloge: () => 2000, inventaire: () => {
      if (!premiere) return [...b.vivants.values()]
      premiere = false
      if (changement === 'naissance') { const neuve = b.reserver({ ticket: 2462, nom: 'neuve' }); b.revendiquer(neuve); id = neuve.carte.sessionId }
      else if (changement === 'revendication') b.revendiquer(r)
      else b.sessions.muter(id, (c) => {
        if (changement === 'absence') delete c.agentProcessus
        else if (changement === 'creation') { c.jobHost = { pid: 30, creation: 'nouvelle-date' }; b.vivants.set(30, c.jobHost) }
        else { c[changement] = identite(40); b.vivants.set(40, identite(40)) }
      })
      return []
    } })
    const vu = sessions.lister().cartes.find((c) => c.sessionId === id)
    assert.equal(vu.etat, 'vivante', changement)
    assert.equal(vu.etatMesure, 'indeterminee', changement)
    assert.equal(vu.evenements.some((e) => ['échec', 'clôture'].includes(e.type)), false, changement)
    assert.equal(sessions.lister().cartes.find((c) => c.sessionId === id).etatMesure, 'vivante', changement)
  }
})

test('mesure périmée : arrêt refuse une identité changée et nettoyage attend une mesure fraîche', (t) => {
  for (const nettoyage of [false, true]) {
    const b = banc(t), r = b.reserver(); b.revendiquer(r)
    if (nettoyage) b.sessions.sortie(r.carte.sessionId, { codeAgent: 0 })
    let premiere = true
    const sessions = creerSessions({ dossier: b.dossier, horloge: () => 2000, inventaire: () => {
      if (!premiere) return []
      premiere = false
      b.sessions.muter(r.carte.sessionId, (c) => { c.jobHost = identite(40) })
      return []
    } })
    if (nettoyage) {
      const c = sessions.lister().cartes[0]
      assert.equal(c.etat, 'nettoyage'); assert.equal(c.etatMesure, 'indeterminee')
      assert.equal(c.evenements.some((e) => e.type === 'clôture'), false)
      assert.equal(sessions.lister().cartes[0].etat, 'fermee')
    } else {
      assert.throws(() => sessions.demanderArret(r.carte.sessionId, r.jeton), /\[transitoire · retentable\]/)
      assert.equal(sessions.lire(r.carte.sessionId).etat, 'vivante')
      assert.equal(existsSync(join(b.dossier, `${r.carte.sessionId}.stop`)), false)
      assert.equal(sessions.lister().cartes[0].etat, 'echec-controle')
    }
  }
})

test('crash host : présence garde orpheline ; absence complète donne échec consommable sans code0 ni publication et libère slot', async (t) => {
  const b = banc(t), r = b.reserver(); b.revendiquer(r); b.sessions.agentDemarre(r.carte.sessionId, identite(20))
  b.vivants.delete(10); b.vivants.delete(30)
  assert.equal(b.sessions.lister().cartes[0].etatMesure, 'orpheline')
  assert.throws(() => b.sessions.demanderArret('banc', r.jeton), /CONTRÔLE PERDU/)
  assert.throws(() => b.reserver(), /COLLISION/)
  b.vivants.delete(20)
  const vu = await b.sessions.attendre('banc', { timeoutMs: 0 })
  assert.equal(vu.etat, 'echec-controle')
  assert.equal(vu.carte.etat, 'echec-controle')
  assert.match(vu.carte.raison, /contrôle perdu, sortie inconnue/)
  assert.equal(vu.carte.codeEnveloppe, undefined)
  assert.equal('publication' in vu.carte, false)
  assert.equal(vu.carte.evenements.filter((e) => e.type === 'clôture').length, 0)
  assert.equal(vu.carte.evenements.filter((e) => e.type === 'échec').length, 1)
  const suite = b.reserver(); assert.notEqual(suite.carte.sessionId, r.carte.sessionId)
  assert.equal(b.sessions.lister().evenements.filter((e) => e.type === 'échec').length, 1)
  let sortie = ''
  assert.equal(await commandeSession(['attendre', r.carte.sessionId], { cwd: b.dossier, stdout: { write: (texte) => { sortie += texte } }, contexte: () => ({ gitCommun: b.dossier }), sessionsDe: () => b.sessions }), 1)
  assert.ok(sortie.includes('echec-controle'))
})

test('inventaire : PID historique recyclé avec date différente reste Codex NON INSCRIT', (t) => {
  const b = banc(t), r = b.reserver(); b.revendiquer(r); b.sessions.agentDemarre(r.carte.sessionId, identite(20))
  b.sessions.sortie(r.carte.sessionId, { codeAgent: 0 }); b.vivants.clear(); b.sessions.lister()
  const recycle = { pid: 20, creation: 'autre-date', nom: 'codex.exe' }
  const sessions = creerSessions({ dossier: b.dossier, horloge: () => 2000, inventaire: () => [recycle] })
  const codex = sessions.lister().nonInscrits.find((p) => p.pid === 20)
  assert.ok(codex)
  assert.equal(codex.creation, 'autre-date'); assert.equal(codex.etatMesure, 'NON INSCRIT'); assert.equal(codex.stoppable, false)
})

test('fermeture terminal : témoin concordant conservé sur chaque chemin terminal', (t) => {
  for (const mode of ['valide', 'etranger', 'recycle', 'corrompu', 'absent', 'normal']) {
    const b = banc(t), r = b.reserver(); b.revendiquer(r); b.sessions.agentDemarre(r.carte.sessionId, identite(20))
    const signal = { sessionId: mode === 'etranger' ? 'autre' : r.carte.sessionId, jobHost: mode === 'recycle' ? { ...identite(30), creation: 'recycle' } : identite(30) }
    if (mode !== 'absent') writeFileSync(join(b.dossier, `${r.carte.sessionId}.terminal-close`), mode === 'corrompu' ? '{' : JSON.stringify(signal))
    b.vivants.delete(10); b.vivants.delete(30)
    assert.equal(b.sessions.lister().cartes[0].etatMesure, 'orpheline')
    if (mode === 'normal') b.sessions.sortie(r.carte.sessionId, { codeAgent: 0 })
    b.vivants.delete(20)
    const carte = b.sessions.lister().cartes[0]
    assert.equal(carte.etat, mode === 'normal' ? 'fermee' : 'echec-controle')
    assert.equal(carte.raison, ['normal', 'valide'].includes(mode) ? 'terminal fermé' : 'contrôle perdu, sortie inconnue')
  }
})

test('lanceur mesure transitoire : réservation libérée, claim tardif refusé et catégorie conservée', async (t) => {
  const b = banc(t), consigne = join(b.dossier, 'consigne.md'); writeFileSync(consigne, 'faire')
  let r
  const panne = new Error('[transitoire · retentable] MESURE WINDOWS INDISPONIBLE : spawnSync powershell.exe ETIMEDOUT')
  await assert.rejects(lancerSession({ ticket: 2461, nom: 'banc', agent: 'claude', consigne }, {
    contexte: () => ({ racine: b.dossier, gitCommun: b.dossier, worktree: b.dossier, branche: 'chantier/2461', head: 'a'.repeat(40) }),
    terminal: () => ({ nom: 'PS' }), natif: () => b.fichiers.claude, contrat: () => true, env: {}, preflight: async () => hooksBanc.claude,
    sessionsDe: () => ({ ...b.sessions, reserver: (p) => { r = b.sessions.reserver(p); return r }, attenteDemarrage: async () => { throw panne } }), lancerWT: () => ({ status: 0 }), ...horlogeFactice(),
  }), (e) => e === panne && refusSession(e).categorie === 'transitoire' && !e.reprise)
  assert.equal(b.sessions.lire(r.carte.sessionId).etat, 'echec-reservation')
  assert.equal(existsSync(join(b.dossier, `${r.carte.sessionId}.bootstrap`)), false)
  assert.throws(() => b.revendiquer(r), /RÉSERVATION EXPIRÉE/)
})

test('lanceur catégorie transitoire : carte sortie porte le refus initial', async (t) => {
  const b = banc(t), consigne = join(b.dossier, 'consigne.md'); writeFileSync(consigne, 'faire')
  await assert.rejects(lancerSession({ ticket: 2461, agent: 'claude', consigne }, {
    contexte: () => ({ racine: b.dossier, gitCommun: b.dossier, worktree: b.dossier, branche: 'b', head: 'a'.repeat(40) }),
    terminal: () => ({ nom: 'PS' }), natif: () => b.fichiers.claude, contrat: () => true, env: {}, preflight: async () => hooksBanc.claude,
    sessionsDe: () => ({ ...b.sessions, attenteDemarrage: async () => ({ etat: 'fermee', issueSortie: 'echec', recuSessionStart: {}, revendiqueLe: 'date', raison: '[transitoire · retentable] Borne native thread/start atteinte' }) }), lancerWT: () => ({ status: 0 }),
  }), /\[transitoire · retentable\] DÉMARRAGE ÉCHOUÉ : Borne native thread\/start atteinte/)
})

test('mesure transitoire avant réservation : aucune carte ni fenêtre créée', async (t) => {
  const b = banc(t), consigne = join(b.dossier, 'consigne.md'); writeFileSync(consigne, 'faire')
  const sessions = creerSessions({ dossier: b.dossier, lanceur: () => identite(99), inventaire: () => { throw new Error('[transitoire · retentable] MESURE WINDOWS INDISPONIBLE : ETIMEDOUT') } })
  await assert.rejects(lancerSession({ ticket: 2461, agent: 'claude', consigne }, {
    contexte: () => ({ racine: b.dossier, gitCommun: b.dossier, worktree: b.dossier, branche: 'b', head: 'a'.repeat(40) }),
    terminal: () => ({ nom: 'PS' }), natif: () => b.fichiers.claude, contrat: () => true, env: {}, preflight: async () => hooksBanc.claude,
    sessionsDe: () => sessions, lancerWT: () => assert.fail('fenêtre créée'),
  }), /\[transitoire · retentable\].*ETIMEDOUT/)
  assert.equal(fs.readdirSync(b.dossier).filter((n) => /^[0-9a-f-]{36}\.json$/.test(n)).length, 0)
})

test('lanceur nettoyage incomplet : rend la capacité de reprise après délai sans inférer la mort', async (t) => {
  const b = banc(t), consigne = join(b.dossier, 'consigne.md'); writeFileSync(consigne, 'faire')
  let r
  await assert.rejects(lancerSession({ ticket: 2461, agent: 'claude', consigne }, {
    contexte: () => ({ racine: b.dossier, gitCommun: b.dossier, worktree: b.dossier, branche: 'b', head: 'a'.repeat(40) }),
    terminal: () => ({ nom: 'PS' }), natif: () => b.fichiers.claude, contrat: () => true, env: {}, preflight: async () => hooksBanc.claude,
    sessionsDe: () => ({ ...b.sessions, reserver: (p) => { r = b.sessions.reserver(p); return r }, attenteDemarrage: async () => { throw new Error('[transitoire · retentable] ETIMEDOUT') }, echecDemarrage: async () => ({ etat: 'arret-demande' }) }), lancerWT: () => ({ status: 0 }), ...horlogeFactice(),
  }), (e) => {
    assert.equal(e.reprise.sessionId, r.carte.sessionId); assert.equal(e.reprise.jeton, r.jeton)
    assert.equal(e.reprise.transport, 'stdin'); assert.match(e.reprise.raison, /NETTOYAGE EN ATTENTE/)
    return true
  })
})

test('lanceur carte active sans reçu : conserve le refus et la capacité après nettoyage indéterminé', async (t) => {
  const b = banc(t), consigne = join(b.dossier, 'consigne.md'); writeFileSync(consigne, 'faire')
  let r, retourAttente
  const raison = '[transitoire · retentable] MESURE WINDOWS INDISPONIBLE : ETIMEDOUT'
  await assert.rejects(lancerSession({ ticket: 2461, nom: 'banc', agent: 'claude', consigne }, {
    contexte: () => ({ racine: b.dossier, gitCommun: b.dossier, worktree: b.dossier, branche: 'b', head: 'a'.repeat(40) }),
    terminal: () => ({ nom: 'PS' }), natif: () => b.fichiers.claude, contrat: () => true, env: {}, preflight: async () => hooksBanc.claude,
    sessionsDe: () => ({ ...b.sessions, reserver: (p) => { r = b.sessions.reserver(p); return r }, attenteDemarrage: async () => {
      retourAttente = await b.sessions.echecDemarrage(r.carte.sessionId, r.jeton, raison)
      return retourAttente
    } }),
    lancerWT: (_executable, args, options) => {
      assert.equal(JSON.stringify({ args, options }).includes(r.jeton), false)
      b.revendiquer(r); rmSync(join(b.dossier, `${r.carte.sessionId}.sessionstart`))
      return { status: 0 }
    },
  }), (e) => {
    const refus = refusSession(e)
    assert.equal(retourAttente.etat, 'arret-demande'); assert.equal(retourAttente.recuSessionStart, undefined)
    assert.equal(refus.categorie, 'métier'); assert.equal(refus.retentable, false)
    assert.match(refus.raison, /DÉMARRAGE ÉCHOUÉ : MESURE WINDOWS INDISPONIBLE : ETIMEDOUT/)
    assert.equal(refus.reprise?.sessionId, r.carte.sessionId); assert.equal(refus.reprise?.jeton, r.jeton)
    assert.equal(refus.reprise.action, 'fermer'); assert.equal(refus.reprise.transport, 'stdin')
    assert.match(refus.reprise.raison, /NETTOYAGE EN ATTENTE/)
    assert.equal(e.message.includes(r.jeton), false)
    return true
  })
  assert.equal(b.sessions.lire(r.carte.sessionId).etat, 'arret-demande')
  await assert.rejects(lancerSession({ ticket: 2461, nom: 'banc', agent: 'claude', consigne }, {
    contexte: () => ({ racine: b.dossier, gitCommun: b.dossier, worktree: b.dossier, branche: 'b', head: 'a'.repeat(40) }),
    terminal: () => ({ nom: 'PS' }), natif: () => b.fichiers.claude, contrat: () => true, env: {}, preflight: async () => hooksBanc.claude,
    sessionsDe: () => b.sessions, lancerWT: () => assert.fail('fenêtre seconde créée'),
  }), /\[métier · non retentable\].*COLLISION/)
})

test('échec démarrage revendiqué : mesure retentée, arrêt propre ; panne persistante rend capacité de reprise', async (t) => {
  for (const persiste of [false, true]) {
    const b = banc(t)
    const consigne = join(b.dossier, 'consigne.md'); writeFileSync(consigne, 'faire')
    let r, mesures = 0, indisponible = false, instant = 1000
    const panne = new Error('[transitoire · retentable] MESURE WINDOWS INDISPONIBLE : ETIMEDOUT')
    const sessions = creerSessions({ dossier: b.dossier, horloge: () => instant, lanceur: () => identite(99), inventaire: () => {
      if (indisponible && (++mesures <= 2 || persiste)) throw panne
      return [...b.vivants.values()]
    }, dormir: async (ms) => { instant += ms; if (sessions.lire(r.carte.sessionId).etat === 'arret-demande') { sessions.sortie(r.carte.sessionId, { codeAgent: null, arret: true }); b.vivants.clear() } } })
    await assert.rejects(lancerSession({ ticket: 2461, nom: 'banc', agent: 'claude', consigne }, {
      contexte: () => ({ racine: b.dossier, gitCommun: b.dossier, worktree: b.dossier, branche: 'b', head: 'a'.repeat(40) }),
      terminal: () => ({ nom: 'PS' }), natif: () => b.fichiers.claude, contrat: () => true, env: {}, preflight: async () => hooksBanc.claude,
      sessionsDe: () => ({ ...sessions, reserver: (p) => { r = sessions.reserver(p); return r }, attenteDemarrage: async () => { indisponible = true; throw panne } }),
      lancerWT: () => { sessions.revendiquer(r.carte.sessionId, r.nonce, { controleur: identite(10), jobHost: identite(30) }); return { status: 0 } }, ...horlogeFactice(),
    }), (e) => {
      assert.equal(refusSession(e).categorie, persiste ? 'métier' : 'transitoire')
      assert.equal(persiste ? e.cause : e, panne)
      if (persiste) { assert.equal(e.reprise.sessionId, r.carte.sessionId); assert.equal(e.reprise.jeton, r.jeton); assert.equal(e.reprise.transport, 'stdin') }
      else assert.equal(e.reprise, undefined)
      return true
    })
    assert.equal(sessions.lire(r.carte.sessionId).etat, persiste ? 'vivante' : 'fermee')
    assert.ok(mesures >= 3)
  }
})
