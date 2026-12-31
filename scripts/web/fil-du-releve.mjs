/** Un fil de `releves-du-bati.mjs` : il écrit ce qui se sert des morceaux qu'on lui envoie, par le paquet de l'atelier du bâti. #7374 */
import { parentPort, workerData } from 'node:worker_threads'
import { gzipSync } from 'node:zlib'

const { ecrireLeMorceau } = await import(workerData)
parentPort.on('message', ({ morceau }) => {
  const { releve, ebauche, detail } = ecrireLeMorceau(morceau)
  parentPort.postMessage({ releve, ebauche: gzipSync(ebauche, { level: 9 }), detail: gzipSync(detail, { level: 9 }) })
})
