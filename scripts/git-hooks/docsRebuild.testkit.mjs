/** Le dépôt et les détachés des bancs de la reconstruction. */
import assert from 'node:assert/strict'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { rmSync } from 'node:fs'
import { attendreSync } from '../guards/lib/spawnResilient.mjs'
import { demanderLaReconstruction } from './reconstruction.mjs'
import { estPidDeProcessus, estPidVivantDepuis, NAISSANCE_ABSENTE } from '../guards/lib/pid.mjs'
import { DELAI_MESURE_PROCESSUS_MS } from '../guards/lib/processusWorktrees.mjs'
import { IDENTITE_MESUREE, lireIdentiteMesuree } from '../test/identiteMesuree.mjs'

export const RACINE = join(dirname(fileURLToPath(import.meta.url)), '..', '..')

/** `n` pid factices distincts, tous au-delà de `process.pid` : `servirLesDemandes` retire de `lances` le pid du servant (`scripts/git-hooks/reconstruction.mjs`, #2945). */
export const pidsFictifs = (n) => Array.from({ length: n }, (_, rang) => process.pid + 1 + rang)

/** La demande d'un hook SANS détaché : le banc sert lui-même la passe (`servirAvec`). */
export const demanderSansDetache = (cwd) => demanderLaReconstruction(cwd, { detacher: () => process.pid })

/** À l'échéance, confirme la présence des détachés vivants ou indéterminés sans relire leur identité (#2586). */
export function attendreLesDetaches(pids, { echeanceMs = 60_000, mesurer, estVivant, horloge = () => performance.now(), dormir = attendreSync } = {}) {
  const lus = Date.now()
  const fin = horloge() + echeanceMs
  const estPresent = (pid) => estPidVivantDepuis(pid, NAISSANCE_ABSENTE, IDENTITE_MESUREE, { estVivant })
  let bloquants = [...new Set(pids)].map((pid) => ({ pid, etat: 'indetermine' }))
  while (bloquants.length && horloge() < fin) {
    bloquants = bloquants.flatMap((bloquant) => {
      const { pid } = bloquant
      if (!estPidDeProcessus(pid)) return [bloquant]
      const restant = Math.ceil(fin - horloge())
      if (restant <= 0) return [bloquant]
      let mesure
      const identite = {
        ...IDENTITE_MESUREE,
        lireCreation: (pid) => {
          const vue = lireIdentiteMesuree(pid, { mesurer, timeout: Math.min(DELAI_MESURE_PROCESSUS_MS, restant) })
          mesure = process.platform === 'linux' && !vue?.etat ? null : vue
          return mesure?.creation ?? null
        },
      }
      if (!estPidVivantDepuis(pid, lus, identite, { estVivant })) return []
      if (!mesure) return estPresent(pid) ? [{ pid, etat: 'indetermine' }] : []
      if (process.platform === 'linux' && mesure.etat === 'Z') return []
      return [{ pid, etat: 'vivant' }]
    })
    const restant = fin - horloge()
    if (bloquants.length && restant > 0) dormir(Math.min(100, restant))
  }
  return bloquants.filter(({ pid }) => !estPidDeProcessus(pid) || estPresent(pid))
}

export function supprimerDepotApresLesDetaches(racine, pids) {
  assert.deepEqual(attendreLesDetaches(pids), [])
  rmSync(racine, { recursive: true, force: true, maxRetries: 40, retryDelay: 250 })
}
