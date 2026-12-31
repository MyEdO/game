/** Un fil d'`interieurs-des-villes.mjs` : il juge les intérieurs qu'on lui envoie, par le paquet du jugement et les seules données déclarées. MyEdO/game#5041 */
import { parentPort, workerData } from 'node:worker_threads'

const { sansEtalement, signalementsDesInterieurs } = await import(workerData.paquet)
const catalogue = new Proxy(workerData.donnees, {
  get(donnees, fichier) {
    if (typeof fichier === 'string' && !(fichier in donnees)) throw new Error(`le jugement des intérieurs lit ${fichier}, que DONNEES (scripts/web/interieurs-des-villes.mjs) ne déclare pas`)
    return donnees[fichier]
  },
})
parentPort.on('message', ({ interieurs, grand }) => {
  const juger = () => signalementsDesInterieurs(interieurs, catalogue)
  parentPort.postMessage(grand ? sansEtalement(juger) : juger())
})
