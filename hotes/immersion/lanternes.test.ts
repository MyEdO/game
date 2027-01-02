import { describe, expect, it } from 'vitest';
import { brule, carteDesLanternes, toutesAllumees } from './lanternes';

describe('la carte des lanternes', () => {
  it('éteint le verre entier de celles qu’on lui nomme, à cheval sur deux cases et de part et d’autre de l’origine, et laisse les autres', () => {
    const carte = carteDesLanternes([{ x: 12.9, z: -30.5 }]);
    expect([{ x: 12.9, z: -30.5 }, { x: 13.2, z: -30.5 }, { x: 12.6, z: -30.8 }].map((p) => brule(carte, p))).toEqual([false, false, false]);
    expect([{ x: 15, z: -30.5 }, { x: 12.9, z: 30.5 }].map((p) => brule(carte, p))).toEqual([true, true]);
  });
  it('les garde toutes tant que nul n’en répond', () => {
    expect(brule(toutesAllumees(), { x: -400.2, z: 733 })).toBe(true);
  });
});
