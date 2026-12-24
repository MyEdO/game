// LE RELAY LOCAL D'UNE RECETTE (#3009, MyEdO/game#5325) : `npm run relay:dev` (`server/` installé) sur un port libre, lancé et
// arrêté par la recette qui le demande ; et le journal d'un lancement (`journaliser`), que la construction Godot partage.
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { closeSync, mkdtempSync, openSync, readFileSync, rmSync } from 'node:fs'
import { createServer } from 'node:net'
import { tmpdir } from 'node:os'
import { basename, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { stripVTControlCharacters } from 'node:util'
import { estGroupeVivant } from '../guards/lib/pid.mjs'

const RACINE = fileURLToPath(new URL('../..', import.meta.url))

/** Un journal neuf pour un lancement de `commande` sur `args`, qui y écrit sa sortie et sa sortie d'erreur (`fd`, le
 *  même fichier pour les deux). `bilan(r)`, `r` disant comment il finit (`{ error?, signal, status }`), rend les lignes
 *  du journal, sans séquences de terminal, dans l'ordre où il les écrit, et son échec, s'il y en a un : sa cause (le
 *  signal qui l'a tué, ou son code de sortie) et la fin de sa sortie (`FIN_DE_SORTIE` lignes). `clore()` l'efface. */
const FIN_DE_SORTIE = 40
export function journaliser(commande, args) {
  const dossier = mkdtempSync(join(tmpdir(), 'wfrp-sortie-'))
  const journal = join(dossier, 'sortie.log')
  const fd = openSync(journal, 'a')
  const clore = () => {
    closeSync(fd)
    rmSync(dossier, { recursive: true, force: true })
  }
  const bilan = (r) => {
    const lignes = stripVTControlCharacters(readFileSync(journal, 'utf8')).split('\n')
    const cause = r.error ? r.error.message : r.signal ? `tué par ${r.signal}` : r.status !== 0 ? `code de sortie ${r.status}` : null
    return { lignes, echec: cause ? [`${basename(commande)} ${args.join(' ')} : ${cause}\n${lignes.slice(-FIN_DE_SORTIE).join('\n')}`] : [] }
  }
  return { fd, bilan, clore }
}

/** L'attente la plus longue du relay local, de son lancement à sa première room. */
const ATTENTE_DU_RELAY_MS = 120_000

/** Un port de la boucle locale libre à l'instant. */
async function unPortLibre() {
  const serveur = createServer().listen(0, '127.0.0.1')
  await once(serveur, 'listening')
  const { port } = serveur.address()
  serveur.close()
  return port
}

/** Le relay local de la coop (`npm run relay:dev`, `server/`), sur un port libre de la boucle locale, son état dans un
 *  dossier temporaire, sans télémétrie : son `url` une fois que `POST /rooms` y rend une room, ou les `erreurs` de son
 *  lancement ; `arreter()` tue tout son groupe de processus (npm, wrangler, workerd), efface son état et rend les
 *  erreurs de son arrêt, dont un processus qui lui survit. */
export async function leRelayLocal() {
  const port = await unPortLibre()
  const etat = mkdtempSync(join(tmpdir(), 'wfrp-relay-'))
  const args = ['run', 'relay:dev', '--', '--', '--port', String(port), '--ip', '127.0.0.1', '--persist-to', etat]
  const { fd, bilan, clore } = journaliser('npm', args)
  const relay = spawn('npm', args, { cwd: RACINE, detached: true, stdio: ['ignore', fd, fd], env: { ...process.env, WRANGLER_SEND_METRICS: 'false' } })
  const sortie = once(relay, 'exit')
  let fini = null
  void sortie.then(([status, signal]) => { fini = { status, signal } })
  const groupeVivant = () => estGroupeVivant(relay.pid)
  const arreter = async () => {
    if (groupeVivant()) process.kill(-relay.pid, 'SIGTERM')
    await sortie
    const limite = Date.now() + 5_000
    while (groupeVivant() && Date.now() < limite) await new Promise((r) => setTimeout(r, 50))
    const survivants = groupeVivant()
    if (survivants) process.kill(-relay.pid, 'SIGKILL')
    clore()
    rmSync(etat, { recursive: true, force: true })
    return survivants ? [`le relay local laisse des processus après son arrêt (groupe ${relay.pid})`] : []
  }
  const url = `http://127.0.0.1:${port}`
  const debut = performance.now()
  while (fini === null && performance.now() - debut < ATTENTE_DU_RELAY_MS) {
    const room = await fetch(`${url}/rooms`, { method: 'POST' }).then((r) => r.ok, () => false)
    if (room) {
      console.log(`[relay] local sur ${url}, prêt en ${Math.round(performance.now() - debut)} ms`)
      return { url, erreurs: [], arreter }
    }
    await new Promise((r) => setTimeout(r, 250))
  }
  const { lignes } = bilan({ status: fini?.status ?? null, signal: fini?.signal ?? null })
  return { url, erreurs: [`le relay local (npm ${args.join(' ')}) ne rend aucune room en ${ATTENTE_DU_RELAY_MS} ms${fini ? `, sorti (${fini.signal ?? fini.status})` : ''} :\n${lignes.slice(-FIN_DE_SORTIE).join('\n')}`], arreter }
}
