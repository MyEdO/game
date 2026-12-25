/** Un fil de `releves-du-bati.mjs` : il écrit le relevé des morceaux qu'on lui envoie, par le paquet de l'atelier du bâti. #7374 */
import { parentPort, workerData } from 'node:worker_threads'

const { ecrireLeReleve } = await import(workerData)
parentPort.on('message', (morceau) => parentPort.postMessage(ecrireLeReleve(morceau)))
