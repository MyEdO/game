import { describe, it, expect } from 'vitest';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { climbMovementCost, distanceDeCourse } from './movement';

describe('distanceDeCourse — mètres du Mouvement + Course 4·M × Traits + DR, en portée stricte (LDB 15 l.41, l.18-31 ; CRB 035 l.37)', () => {
  it('l’exemple du livre : M4, DR −2 → 14 m de Course en plus des 8 m de Marche', () => {
    expect(distanceDeCourse(8, 4, 1, -2, 2, catalogueDuProcessus())).toBe(11); // 22 m
    expect(distanceDeCourse(0, 4, 1, -2, 1, catalogueDuProcessus())).toBe(14);
  });
  it('l’exemple du CRB : M4, DR −2 → 14 m de Course en plus des 16 m du Mouvement couru', () => {
    expect(distanceDeCourse(16, 4, 1, -2, 2, catalogueDuProcessus())).toBe(15); // 30 m
  });
  it('le multiplicateur des Traits porte sur la Course, ni sur le Mouvement ni sur le DR (LDB 85 l.63, l.146)', () => {
    expect(distanceDeCourse(8, 4, 1.5, -2, 1, catalogueDuProcessus())).toBe(30);
  });
  it('à 10 m par case, la Course ne s’arrondit pas par morceaux : M3 → 18 m, 1 case', () => {
    expect(distanceDeCourse(6, 3, 1, 0, 10, catalogueDuProcessus())).toBe(1);
  });
  it('jamais négative', () => {
    expect(distanceDeCourse(0, 0, 1, -5, 2, catalogueDuProcessus())).toBe(0);
  });
});

describe('climbMovementCost — la moitié de la Marche (LDB 15 l.55 ; CRB 032 l.13)', () => {
  it('4 m : 4 cases de 2 m de Marche, 8 quand la case n’en vaut qu’un', () => {
    expect(climbMovementCost(4, 2)).toBe(4);
    expect(climbMovementCost(4, 1)).toBe(8);
  });
});
