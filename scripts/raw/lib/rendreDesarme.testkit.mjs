// Le rendu RÉEL d'un générateur du Source sous banc (#5573, design B2) : son `rendre()` lit TOUT le Source par le
// lecteur du disque, ce qu'un banc armé refuse hors de la porte. Il se joue donc dans un processus enfant DÉSARMÉ
// (`rendre-ensemble.mjs`, sous `envDeRendu`), sa signature inchangée, et le banc ne lit que le rendu.
import { spawnSync } from 'node:child_process'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { envDeRendu } from '../../guards/lib/serrureDesProjets.mjs'

const RACINE = resolve(import.meta.dirname, '../../..')
const RENDRE_ENSEMBLE = fileURLToPath(new URL('../../docs/lib/rendre-ensemble.mjs', import.meta.url))
/** Les rendus réunis des générateurs du Source tiennent sous cette capture. */
const CAPTURE_MAX = 64 * 1024 * 1024

/**
 * Les rendus réunis (`cible → texte`) des générateurs de `GENERATORS` dont `scripts` sont les chemins relatifs à la
 * racine du dépôt, joués par UN enfant désarmé à la racine du dépôt : ce qu'ils lisent en commun ne s'y lit qu'une fois.
 * @param {...string} scripts
 * @returns {Map<string, string>}
 */
export function rendreDesarme(...scripts) {
  const r = spawnSync(process.execPath, [RENDRE_ENSEMBLE, ...scripts], {
    cwd: RACINE, env: envDeRendu(), encoding: 'utf8', maxBuffer: CAPTURE_MAX,
  })
  if (r.status !== 0) throw new Error(`rendreDesarme ${scripts.join(' ')} : sortie ${r.status ?? r.signal}${r.error ? ` (${r.error.message})` : ''}\n${r.stderr}`)
  return new Map(JSON.parse(r.stdout).flatMap(([, rendu]) => rendu))
}
