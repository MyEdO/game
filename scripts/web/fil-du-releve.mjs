/** Un fil de `releves-du-bati.mjs` : il écrit ce qui se sert des morceaux qu'on lui envoie, par le paquet de l'atelier du bâti. #7374 */
import { parentPort, workerData } from 'node:worker_threads'
import { gzipSync } from 'node:zlib'
import { tableTotale } from '../../src/lib/tableTotale.ts'

const { ecrireLeMorceau } = await import(workerData)
parentPort.on('message', ({ morceau }) => {
  const { releve, vues } = ecrireLeMorceau(morceau)
  parentPort.postMessage({ releve, ...tableTotale(Object.keys(vues), (vue) => gzipSync(vues[vue], { level: 9 })) })
})
