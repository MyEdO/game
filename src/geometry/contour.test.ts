import { describe, expect, it } from 'vitest';
import { aireOrientee, eventail, resteSansConvexes } from './contour';

const carre = (x: number, y: number, c: number) => [[x, y], [x + c, y], [x + c, y + c], [x, y + c]];
const enPoints = (contour: readonly (readonly number[])[]) => contour.map(([x, y]) => ({ x, y }));
const aire = (contours: readonly (readonly (readonly number[])[])[]) => contours.reduce((s, c) => s + Math.abs(aireOrientee(enPoints(c))), 0);

describe('resteSansConvexes', () => {
  it('ôte un trou intérieur, quel que soit son sens', () => {
    for (const trou of [carre(3, 3, 2), carre(3, 3, 2).reverse()]) expect(aire(resteSansConvexes(carre(0, 0, 10), [enPoints(trou)]))).toBeCloseTo(96);
  });

  it('ôte une seule fois ce que deux trous ont en commun', () => {
    expect(aire(resteSansConvexes(carre(0, 0, 10), [enPoints(carre(2, 2, 4)), enPoints(carre(4, 4, 4))]))).toBeCloseTo(100 - 28);
  });

  it('rend le polygone entier loin des trous, et rien sous un trou qui le couvre', () => {
    expect(resteSansConvexes(carre(0, 0, 2), [enPoints(carre(5, 5, 2))])).toEqual([carre(0, 0, 2)]);
    expect(resteSansConvexes(carre(1, 1, 2), [enPoints(carre(0, 0, 5))])).toEqual([]);
  });

  it('interpole les attributs aux coupes', () => {
    const [reste] = resteSansConvexes([[0, 0, 0], [4, 0, 4], [4, 1, 4], [0, 1, 0]], [enPoints([[1, -1], [9, -1], [9, 9], [1, 9]])]);
    for (const [x, , attribut] of reste) expect(attribut).toBeCloseTo(x);
  });
});

describe('eventail', () => {
  const O = { x: 0, y: 0 }, TOUR = Array.from({ length: 21 }, (_, i) => -Math.PI + i * Math.PI / 10);

  it('devant un mur, son bord le suit, ses coins compris', () => {
    const aire = aireOrientee(eventail(O, TOUR, () => 10, (p) => Math.max(Math.abs(p.x), Math.abs(p.y)) < 3, 0.01));
    expect(Math.abs(aire)).toBeCloseTo(36, 0);
  });

  it('un corps que rase un cap n’emporte pas ce que voient les caps voisins', () => {
    /** Un disque de 0,36 à (-0,114 ; -0,352), que le cap π entame. */
    const portee = (cap: number) => {
      const [dx, dy] = [Math.cos(cap), Math.sin(cap)], avance = -0.114 * dx - 0.352 * dy, ecart = Math.abs(-0.114 * dy + 0.352 * dx);
      return ecart < 0.36 && avance > 0 ? Math.max(0, avance - Math.sqrt(0.36 ** 2 - ecart ** 2)) : 5;
    };
    const rayons = eventail(O, [Math.PI * 0.95, Math.PI], portee, () => true, 0.05).map((p) => Math.hypot(p.x, p.y));
    const caps = eventail(O, [Math.PI * 0.95, Math.PI], portee, () => true, 0.05).map((p) => Math.atan2(p.y, p.x));
    expect(Math.max(...caps.filter((_, i) => rayons[i] > 4))).toBeGreaterThan(Math.PI * 0.965);
  });
});
