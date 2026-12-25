import type { LotDeBati } from '../../src/noyau/index';

/** Les tampons de `lots`, qui passent d'un fil à l'autre sans copie. */
export const tamponsDesLots = (lots: readonly LotDeBati[]): ArrayBuffer[] => [...new Set(lots.flatMap((l) =>
  [l.positions, l.normales, l.couleurs, l.uv, l.indices, ...(l.usures ? [l.usures] : [])].map((t) => t.buffer as ArrayBuffer)))];
