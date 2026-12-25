/** Un fil de fond de `batiEnFond.ts` : il ne charge du noyau que l'atelier du bâti, par sa propre porte (`COUCHES`), sans
 *  les données de règles. MyEdO/game#7374 */
import { atelierDuMorceau } from '../../src/noyau/monde/bati/atelierDuMonde';
import type { MorceauDeBati } from '../../src/noyau/index';
import type { ReponseDeBati } from './batiEnFond';
import { tamponsDesLots } from './tampons';

const repondre = (reponse: ReponseDeBati, transfer: ArrayBuffer[] = []) => postMessage(reponse, { transfer });
const fil = globalThis as { addEventListener?: (type: 'message', ecouteur: (message: MessageEvent<MorceauDeBati>) => void) => void };
fil.addEventListener?.('message', ({ data: morceau }) => {
  const bati = atelierDuMorceau(morceau, (part) => repondre({ part }));
  repondre({ bati }, tamponsDesLots([...bati.lots, ...bati.portes.flatMap((p) => p.vantail ?? [])]));
});
