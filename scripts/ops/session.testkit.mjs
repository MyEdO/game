/** Le registre et le banc des sessions. */
import fs from 'node:fs'
import { mkdtempSync, mkdirSync, rmSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { creerSessions } from './session-runtime.mjs'
import { preflightSessionStart } from './session-start.mjs'
import { aplatirHooks } from '../agents/compat-core.mjs'

export const racineScripts = fileURLToPath(new URL('../../', import.meta.url))
export const hooksBanc = { claude: await preflightSessionStart(racineScripts, 'claude'), codex: await preflightSessionStart(racineScripts, 'codex') }
export const identite = (pid) => ({ pid, creation: `date-${pid}` })
/** Une horloge factice que chaque `dormir(ms)` avance de `ms` : les bornes de rejeu (#3150) passent sans attente réelle. */
export const horlogeFactice = () => { let instant = 0; return { horloge: () => instant, dormir: async (ms) => { instant += ms } } }

export function banc(t, { auSommeil = () => {}, envoyer, veiller, processus = (mesure, pid) => mesure(pid), inventaire = (mesure) => mesure() } = {}) {
  const dossier = mkdtempSync(join(process.env.WFRP_SESSION_TEST_FIXTURES ?? tmpdir(), 'sessions-'))
  t.after(() => rmSync(dossier, { recursive: true, force: true }))
  const fixtures = join(dossier, 'fixtures'); mkdirSync(fixtures)
  for (const surface of ['claude', 'codex']) mkdirSync(join(dossier, `.${surface}`), { recursive: true })
  fs.copyFileSync(join(racineScripts, '.claude/credo.md'), join(dossier, '.claude/credo.md'))
  for (const surface of ['claude', 'codex']) {
    const rel = surface === 'claude' ? '.claude/settings.json' : '.codex/hooks.json'
    fs.copyFileSync(join(racineScripts, rel), join(dossier, rel))
    for (const hook of aplatirHooks(JSON.parse(readFileSync(join(dossier, rel), 'utf8')), rel)) {
      mkdirSync(join(dossier, 'scripts/hooks'), { recursive: true })
      fs.copyFileSync(join(racineScripts, 'scripts/hooks', hook.script), join(dossier, 'scripts/hooks', hook.script))
    }
  }
  const fichiers = { codex: join(fixtures, 'codex.exe'), claude: join(fixtures, 'claude.exe'), rapport: join(fixtures, 'rapport.json'), schema: join(fixtures, 'schema.json') }
  for (const fichier of Object.values(fichiers)) writeFileSync(fichier, '')
  let maintenant = 1000
  const vivants = new Map([[10, identite(10)], [20, identite(20)], [30, identite(30)]])
  const sessions = creerSessions({ dossier, horloge: () => maintenant, processus: (pid) => processus((p) => vivants.get(p) ?? null, pid), inventaire: () => inventaire(() => [...vivants.values(), { ...identite(99), nom: 'codex.exe' }]), dormir: async () => { maintenant += 50; await auSommeil(sessions, vivants) }, lanceur: () => identite(99), envoyer, veiller, maison: join(dossier, 'maison') })
  const claim = sessions.revendiquer
  sessions.revendiquer = (...args) => {
    const carte = claim(...args)
    const { chemin, ...contexte } = JSON.parse(readFileSync(join(dossier, `${carte.sessionId}.hook-context`), 'utf8'))
    writeFileSync(chemin, JSON.stringify({ ...contexte, version: 1, date: carte.date, nativeSessionId: 'native-banc' }))
    return carte
  }
  const reserver = (p = {}) => sessions.reserver({ ticket: 2461, nom: 'banc', agent: 'claude', hooks: hooksBanc[p.agent ?? 'claude'], consigne: join(dossier, 'consigne.md'), worktree: dossier, racine: dossier, branche: 'chantier/2461', head: 'a'.repeat(40), ...p })
  const revendiquer = (r) => sessions.revendiquer(r.carte.sessionId, r.nonce, { controleur: identite(10), jobHost: identite(30) })
  return { sessions, reserver, revendiquer, vivants, dossier, fichiers, avance: (ms) => { maintenant += ms } }
}
