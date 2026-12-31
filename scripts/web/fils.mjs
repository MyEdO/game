/** Des tâches réparties entre des fils de travail (`node:worker_threads`), chacun prenant la suivante dès qu'il a rendu la sienne. #7374 */
import { Worker } from 'node:worker_threads'

/**
 * Envoie chacune des `taches` à l'un des `nombre` fils du module `module`, dans l'ordre, et passe à `recevoir` ce que le fil en répond.
 * @template Tache, Reponse
 * @param {{ module: URL, options?: import('node:worker_threads').WorkerOptions, nombre: number, taches: readonly Tache[], recevoir: (tache: Tache, reponse: Reponse) => void }} travail
 */
export async function repartir({ module, options, nombre, taches, recevoir }) {
  const reste = [...taches]
  const fils = Array.from({ length: Math.min(nombre, reste.length) }, () => new Worker(module, options))
  try {
    await Promise.all(fils.map((fil) => new Promise((finir, refuser) => {
      let tache
      const suivante = () => {
        if (!reste.length) return finir()
        tache = reste.shift()
        fil.postMessage(tache)
      }
      fil.on('error', refuser)
      fil.on('message', (reponse) => {
        recevoir(tache, reponse)
        suivante()
      })
      suivante()
    })))
  } finally {
    await Promise.all(fils.map((fil) => fil.terminate()))
  }
}
