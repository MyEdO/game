/** Le relevé du sol d’une ville. MyEdO/game#7374 */
import { champDuSol } from './champDuSol';
import { tenirLeFil } from '../kit/filDeTravail';

tenirLeFil(
  async (demande: Parameters<typeof champDuSol>) => champDuSol(...demande),
  ({ distances, usures, rangs, bords }) => [distances, usures, rangs, bords].map((t) => t.buffer as ArrayBuffer),
);
