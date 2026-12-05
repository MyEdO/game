import { describe, it, expect } from 'vitest';
import { distanceDeCourse } from './movement';

describe('distanceDeCourse — Marche 2·M + Course 4·M + DR mètres, en portée stricte (LDB 15 l.41, l.18-31)', () => {
  it('l’exemple du livre : M4, DR −2 → 14 m de Course en plus des 8 m de Marche', () => {
    expect(distanceDeCourse(4, 4, -2, 2)).toBe(11); // 22 m
    expect(distanceDeCourse(0, 4, -2, 1)).toBe(14);
  });
  it('à 10 m par case, la Course ne s’arrondit pas par morceaux : M3 → 18 m, 1 case', () => {
    expect(distanceDeCourse(3, 3, 0, 10)).toBe(1);
  });
  it('jamais négative', () => {
    expect(distanceDeCourse(0, 0, -5, 2)).toBe(0);
  });
});
