import { expect, it } from 'vitest';
import { PARTS, suivreLaCadence } from './cadence';

/** Joue `images` sur un écran à 60 images par seconde, chacune prenant `cout` (s) à la part du moment ; rend les parts parcourues. */
function jouer(cout: (part: number) => number, images = 6000, parSeconde = 60) {
  const cadence = suivreLaCadence(), parts = [cadence.part];
  for (let i = 0; i < images; i++) if (cadence.noter(Math.ceil(cout(cadence.part) * parSeconde - 1e-9) / parSeconde)) parts.push(cadence.part);
  return parts;
}

it('une machine qui suit peint tous les pixels', () => {
  expect(jouer(() => 0.004)).toEqual([1]);
});

it('une machine que ses pixels ralentissent en peint moins, et ne retente plus fin que de loin en loin', () => {
  const parts = jouer((part) => 0.05 * part ** 2);
  expect(Math.min(...parts)).toBe(0.5);
  expect(parts.length).toBeLessThan(20);
});

it('des images que leurs pixels ne ralentissent pas gardent leur part', () => {
  for (const [cout, parSeconde] of [[0.03, 60], [0.004, 30]]) {
    const parts = jouer(() => cout, 1000, parSeconde);
    expect(parts).toEqual([1, 0.7, 0.5, 1]);
  }
});

it('une image trop chère pour être fluide reste à la part la plus grossière, si elle y gagne', () => {
  expect(jouer((part) => 0.2 * part ** 2).slice(-1)).toEqual(PARTS.slice(-1));
});
