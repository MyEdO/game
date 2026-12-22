import { describe, expect, it } from 'vitest';
import { aireOrientee, resteSansConvexes } from './contour';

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
