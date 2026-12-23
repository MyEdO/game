/** Le fil de fond de `batiEnFond.ts` : sa construction ne garde du noyau que l'atelier du bâti (`construire-une-page.mjs`). #7374 */
import { atelierDuMonde } from '../../src/noyau/index';
import type { DemandeDeBati, ReponseDeBati } from './batiEnFond';

const repondre = (reponse: ReponseDeBati, transfert: Transferable[] = []) => postMessage(reponse, { transfer: transfert });

const fil = globalThis as { addEventListener?: (type: 'message', ecouteur: (message: MessageEvent<DemandeDeBati>) => void) => void };
fil.addEventListener?.('message', ({ data }) => {
  const [scene, decors] = data;
  const bati = atelierDuMonde(scene, decors, (part) => repondre({ part }));
  const lots = [...bati.lots, ...bati.portes.flatMap((p) => p.vantail ?? [])];
  const tampons = lots.flatMap((l) => [l.positions, l.normales, l.couleurs, l.uv, l.indices, ...(l.usures ? [l.usures] : [])].map((t) => t.buffer as ArrayBuffer));
  repondre({ bati }, [...new Set(tampons)]);
});
