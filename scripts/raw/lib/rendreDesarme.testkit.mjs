// Le rendu RÉEL d'un générateur du Source sous banc (#5573, design B2) : son `rendre()` lit TOUT le Source par le
// lecteur du disque, ce qu'un banc armé refuse hors de la porte. Il se joue donc dans un processus enfant DÉSARMÉ
// (`rendre-ensemble.mjs`, sous `envDeRendu`), sa signature inchangée, et le banc ne lit que le rendu.
import { spawnSync } from 'node:child_process'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { envDeRendu } from '../../guards/lib/serrureDesProjets.mjs'

const RACINE = resolve(import.meta.dirname, '../../..')
const RENDRE_ENSEMBLE = fileURLToPath(new URL('../../docs/lib/rendre-ensemble.mjs', import.meta.url))
/** Le plus gros rendu d'un générateur du Source tient sous cette capture. */
const CAPTURE_MAX = 64 * 1024 * 1024

/**
 * Le rendu (`cible → texte`) du générateur de `GENERATORS` dont `script` est le chemin relatif à la racine du dépôt,
 * joué par un enfant désarmé à la racine du dépôt.
 * @param {string} script
 * @returns {Map<string, string>}
 */
export function rendreDesarme(script) {
  const r = spawnSync(process.execPath, [RENDRE_ENSEMBLE, script], {
    cwd: RACINE, env: envDeRendu(), encoding: 'utf8', maxBuffer: CAPTURE_MAX,
  })
  if (r.status !== 0) throw new Error(`rendreDesarme ${script} : sortie ${r.status ?? r.signal}${r.error ? ` (${r.error.message})` : ''}\n${r.stderr}`)
  const [[, rendu]] = JSON.parse(r.stdout)
  return new Map(rendu)
}
