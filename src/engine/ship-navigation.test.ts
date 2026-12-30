import { describe, it, expect } from 'vitest';
import { progressionMovement, resolveShipManeuver } from './shipNavigation';
import { catalogueDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';

const source = { book: 'livre-de-progression-du-temoin', page: 1 };
type Mode = 'plus2' | 'plus1' | 'normal' | 'minus1' | 'half';
const bande = (mode: Mode, min: number | null, max: number | null) => ({ id: mode, mode, min, max, desc: `bande ${mode}`, source });

/** La table de Progression déclarée : les 5 issues de MDG 61 l.32-39, bornées par `seuilPlus1`. */
const progression = (seuilPlus1 = 1) => catalogueDeTest({
  'naval-progression.json': {
    id: 'progression-du-temoin', type: 'naval-progression', label: 'Progression du témoin',
    entries: [
      bande('plus2', 4, null),
      bande('plus1', seuilPlus1, 3),
      bande('normal', -2, seuilPlus1 - 1),
      bande('minus1', -4, -3),
      bande('half', null, -5),
    ],
  },
});
const cat = progression();

/**
 * PROGRESSION & MANŒUVRE d'un navire (MDG 59 « Navigation maritime ») — couche PURE, book-agnostic
 * (le « Personnage à la barre » + Test de Navigation Voile/Ramer est partagé avec le Compagnon de Mort
 * sur le Reik ch.5, fluvial). Le Test de Manœuvre = Test de Navigation modifié par la Caractéristique Man
 * du bateau (MDG 62 l.9). La table de Progression (MDG 61 l.32-39) traduit le DR en déplacement effectif.
 */
describe('progressionMovement — table de Progression (MDG 61 l.32-39)', () => {
  it('DR → déplacement effectif (M+2 / M+1 / M / M−1 / M÷2 arrondi à l’inférieur)', () => {
    expect(progressionMovement(5, 4, cat)).toBe(7); // 4 ou plus → M+2
    expect(progressionMovement(5, 9, cat)).toBe(7);
    expect(progressionMovement(5, 1, cat)).toBe(6); // 1 à 3 → M+1
    expect(progressionMovement(5, 3, cat)).toBe(6);
    expect(progressionMovement(5, 0, cat)).toBe(5); // −2 à 0 → M
    expect(progressionMovement(5, -2, cat)).toBe(5);
    expect(progressionMovement(5, -3, cat)).toBe(4); // −3 à −4 → M−1
    expect(progressionMovement(5, -4, cat)).toBe(4);
    expect(progressionMovement(5, -5, cat)).toBe(2); // −5 ou moins → M÷2 (floor)
    expect(progressionMovement(3, -10, cat)).toBe(1); // floor(3/2)
  });

  it('les bandes suivent le catalogue passé', () => {
    const decalee = progression(3);
    expect([cat, decalee, cat].map((c) => progressionMovement(5, 1, c))).toEqual([6, 5, 6]);
  });
});

describe('resolveShipManeuver — Test de Manœuvre = Navigation + Man du bateau (MDG 62 l.9)', () => {
  it('DR final = DR de Navigation + Man + extraDR ; déplacement et libellé lus à la Progression au DR final', () => {
    const r = resolveShipManeuver(2, 5, 1, undefined, cat); // 2 + 1 = 3
    expect(r).toEqual({ dr: 3, movement: 6, label: 'bande plus1' }); // 1 à 3 → M+1
    expect(resolveShipManeuver(1, 6, 0, -2, cat)).toMatchObject({ dr: -1, movement: 6 }); // −2 à 0 → M
    expect(resolveShipManeuver(-1, 6, -2, -2, cat)).toMatchObject({ dr: -5, movement: 3 }); // −5 ou moins → M÷2
  });
});
