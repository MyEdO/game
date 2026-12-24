/** Un fil de fond de `batiEnFond.ts` : sa construction ne garde du noyau que l'atelier du bâti (`construire-une-page.mjs`). #7374 */
import { atelierDuMorceau, ebaucheDuMorceau, type LotDeBati } from '../../src/noyau/index';
import type { ReponseDeBati, TravailDuBati } from './batiEnFond';

const tampons = (lots: readonly LotDeBati[]) => lots.flatMap((l) => [l.positions, l.normales, l.couleurs, l.uv, l.indices, ...(l.usures ? [l.usures] : [])].map((t) => t.buffer as ArrayBuffer));
const repondre = (reponse: ReponseDeBati, transferes: readonly LotDeBati[] = []) => postMessage(reponse, { transfer: [...new Set(tampons(transferes))] });

const fil = globalThis as { addEventListener?: (type: 'message', ecouteur: (message: MessageEvent<TravailDuBati>) => void) => void };
fil.addEventListener?.('message', ({ data: { morceau, portes } }) => {
  if (portes) {
    const ebauche = ebaucheDuMorceau(morceau, portes);
    return repondre({ ebauche }, ebauche);
  }
  const bati = atelierDuMorceau(morceau, (part) => repondre({ part }));
  repondre({ bati }, [...bati.lots, ...bati.portes.flatMap((p) => p.vantail ?? [])]);
});
