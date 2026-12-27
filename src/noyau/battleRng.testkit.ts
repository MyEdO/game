/**
 * Doublure du RNG de bataille (#2817, D8) : impose la SÉQUENCE des d100 que tire le flux, par l'espion
 * de `battleRng().int`. Un tirage d'une autre plage (d10…) reçoit la même fraction du dé, rapportée à
 * sa plage. Au-delà de la séquence, chaque dé vaut 1. L'espion se lève par `vi.restoreAllMocks()`.
 */
import { vi } from 'vitest';
import { d100 } from '../engine/dice';
import { battleRng } from './battleRng';

export function imposerLesD100(...des: number[]): void {
  const file = [...des];
  vi.spyOn(battleRng(), 'int').mockImplementation((min, max) => min + Math.floor((((file.shift() ?? 1) - 0.5) / 100) * (max - min + 1)));
}

/** Pendant `corps`, chaque d10 que tire le RNG de bataille tombe à `d10`, chaque d100 à `d100`, tout autre dé à la même
 *  fraction de sa plage que `d100` ; l'espion se lève à la sortie de `corps`. */
export function lesDesA(d10: number, d100: number, corps: () => void): void {
  const espion = vi.spyOn(battleRng(), 'int').mockImplementation((min, max) =>
    (max - min === 9 ? d10 : max - min === 99 ? d100 : min + Math.floor(((d100 - 0.5) / 100) * (max - min + 1))));
  try { corps(); } finally { espion.mockRestore(); }
}

/** Le d100 du RNG de bataille, tel que le jette la fenêtre du jeteur. */
export const jeterLeD100 = (): number => d100(battleRng());
