import { describe, expect, it } from 'vitest';
import {
  aireOrientee,
  contourDuCouloir,
  contourDuNiveau,
  dansLeContour,
  dansLeContourOuSonBord,
  enveloppeConvexe,
  eventail,
  resteSansConvexes,
} from './contour';

const carre = (x: number, y: number, c: number) => [[x, y], [x + c, y], [x + c, y + c], [x, y + c]];
const enPoints = (contour: readonly (readonly number[])[]) => contour.map(([x, y]) => ({ x, y }));
const aire = (contours: readonly (readonly (readonly number[])[])[]) => contours.reduce((s, c) => s + Math.abs(aireOrientee(enPoints(c))), 0);

it('conserve le tour des points projetés sans réordonner les faces du décor', () => {
  const coins = enPoints(carre(0, 0, 2));
  const points = Object.freeze([coins[2], ...enPoints([[1, 1], [1, 0]]), ...coins, coins[1]]);
  expect(enveloppeConvexe(points)).toEqual(coins);
});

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

describe('dansLeContour, dansLeContourOuSonBord', () => {
  const coude = enPoints([[0, 0], [4, 0], [4, 4], [2, 4], [2, 2], [0, 2]]);
  it('un point du creux est dehors, un point du corps dedans', () => {
    for (const dedans of [dansLeContour, (p: { x: number; y: number }, c: typeof coude) => dansLeContourOuSonBord(p, c, 1e-9)])
      expect([{ x: 1, y: 1 }, { x: 3, y: 3 }, { x: 1, y: 3 }, { x: 5, y: 1 }].map((p) => dedans(p, coude))).toEqual([true, true, false, false]);
  });
  it('chaque côté et chaque sommet sont au bord, à la tolérance près', () => {
    for (const p of [...coude, { x: 2, y: 0 }, { x: 4, y: 2 }, { x: 1, y: 2 }]) expect(dansLeContourOuSonBord(p, coude, 1e-9)).toBe(true);
    expect([0.1, 0.01].map((tolerance) => dansLeContourOuSonBord({ x: 4.05, y: 2 }, coude, tolerance))).toEqual([true, false]);
  });
});

describe('contourDuCouloir', () => {
  const arrondi = (contour: { x: number; y: number }[] | undefined) => contour?.map(({ x, y }) => [x, y].map((v) => Math.round(v * 1e3) / 1e3 + 0));
  it('coupe un bout libre d’équerre, un coude à sa bissectrice', () => {
    expect(arrondi(contourDuCouloir([{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 8 }], 2, [])))
      .toEqual([[0, 1], [9, 1], [9, 8], [11, 8], [11, -1], [0, -1]]);
  });
  it('raccorde un bout au mur de biais qui le porte, jamais au mur qu’il longe', () => {
    const biais = [{ x: -3, y: -3 }, { x: 3, y: 3 }, { x: -3, y: 3 }];
    expect(arrondi(contourDuCouloir([{ x: 0, y: 0 }, { x: 10, y: 0 }], 2, [biais]))).toEqual([[1, 1], [10, 1], [10, -1], [-1, -1]]);
    const longe = [{ x: 10, y: 0 }, { x: 20, y: 0 }, { x: 20, y: 5 }];
    expect(arrondi(contourDuCouloir([{ x: 0, y: 0 }, { x: 10, y: 0 }], 2, [longe]))).toEqual([[0, 1], [10, 1], [10, -1], [0, -1]]);
  });
  it('refuse un axe qui revient sur lui-même', () => {
    expect(contourDuCouloir([{ x: 0, y: 0 }, { x: 4, y: 0 }, { x: 0, y: 0 }], 1, [])).toBeUndefined();
  });
});

describe('eventail', () => {
  const O = { x: 0, y: 0 }, TOUR = Array.from({ length: 21 }, (_, i) => -Math.PI + i * Math.PI / 10);

  it('devant un mur, son bord le suit, ses coins compris', () => {
    const aire = aireOrientee(eventail(O, TOUR, () => 10, (p) => Math.abs(p.x) < 3 && Math.abs(p.y) < 3, 0.01));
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

describe('contourDuNiveau', () => {
  it('recule un côté droit, ou de travers d’un biais, dans les deux sens de parcours', () => {
    const plan = enPoints(carre(0, 0, 10)), niveau = (contour: typeof plan, cote: number, biaisM?: number) =>
      contourDuNiveau(contour, [{ niveau: 1, cote, retraitM: 1, ...(biaisM && { biaisM }) }], 1, 1).map(({ x, y }) => [x, y].map((v) => Math.round(v * 1e6) / 1e6));
    expect(niveau(plan, 0)).toEqual([[0, 1], [10, 1], [10, 10], [0, 10]]);
    expect(niveau(plan, 0, 2)).toEqual([[0, 1], [10, 3], [10, 10], [0, 10]]);
    expect(niveau([...plan].reverse(), 2, 2), 'le début du côté est à l’autre bout').toEqual([[0, 10], [10, 10], [10, 1], [0, 3]]);
    expect(contourDuNiveau(plan, [{ niveau: 1, cote: 0, retraitM: 1, biaisM: 2 }], 0, 1), 'un autre niveau reste droit').toEqual(plan);
  });
});
