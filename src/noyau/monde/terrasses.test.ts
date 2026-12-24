import { describe, expect, it } from 'vitest';
import { solsBatis, soutenementsDe, surLesSolsBatis } from './terrasses';

const rectangle = (x0: number, y0: number, x1: number, y1: number) => [{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }];
/** Une pente d'un mètre pour dix vers l'est. */
const pente = (x: number) => x / 10;
const terrasse = (altitudeM: number, ...coins: [number, number, number, number]) => ({ altitudeM, contour: rectangle(...coins) });
/** Une montée vers l'est : ses deux coins de l'ouest, puis ceux de l'est. */
const montee = (x0: number, y0: number, x1: number, y1: number) => ({ contour: [{ x: x0, y: y1 }, { x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }] });

describe('solsBatis', () => {
  it('couvre une terrasse de celles tracées après elle, et une montée couvre toutes les terrasses', () => {
    const sous = surLesSolsBatis(solsBatis([terrasse(2, 0, 0, 20, 20), terrasse(5, 10, 0, 30, 20)], [montee(8, 8, 12, 12)], pente));
    const a = (x: number, y: number) => sous({ x, y })?.altitude(x, y);
    expect([a(5, 5), a(15, 5), a(25, 5), a(40, 5)]).toEqual([2, 5, 5, undefined]);
    expect([a(8.01, 10), a(10, 10), a(11.99, 10)], 'd’une terrasse à l’autre').toEqual([2, 3.5, 5].map((h) => expect.closeTo(h, 1)));
  });

  it('pose le bout d’une montée sur le terrain, là où aucune terrasse n’est', () => {
    const [m] = solsBatis([terrasse(6, 20, 0, 40, 20)], [montee(10, 8, 20, 12)], pente);
    expect([m.altitude(10, 10), m.altitude(20, 10)]).toEqual([expect.closeTo(1, 1), expect.closeTo(6, 5)]);
  });

  it('incline une rampe en travers comme le terrain qu’elle quitte, et garde plate chaque marche d’un escalier', () => {
    const devers = (_: number, z: number) => z / 10, [rampe] = solsBatis([], [montee(10, 0, 20, 10)], devers);
    const [escalier] = solsBatis([], [{ ...montee(10, 0, 20, 10), marches: true }], devers);
    expect([rampe.altitude(10, 1), rampe.altitude(20, 9)]).toEqual([0.1, 0.9].map((h) => expect.closeTo(h, 5)));
    expect(escalier.altitude(10, 1)).toBeCloseTo(escalier.altitude(10, 9), 5);
  });
});

describe('soutenementsDe', () => {
  const murs = (terrasses: ReturnType<typeof terrasse>[], montees: ReturnType<typeof montee>[] = []) => soutenementsDe(solsBatis(terrasses, montees, pente), pente);
  const longueur = (pans: ReturnType<typeof murs>) => pans.reduce((s, { a, b }) => s + Math.hypot(b.x - a.x, b.y - a.y), 0);

  it('tient une terrasse au-dessus du terrain, et le terrain au-dessus d’elle, le côté bas à droite du pan', () => {
    const pans = murs([terrasse(2, 10, 0, 30, 10)]);
    expect(longueur(pans)).toBeCloseTo(60, 0);
    for (const { a, b, hauts, bas } of pans) {
      expect(hauts[0] + hauts[1]).toBeGreaterThan(bas[0] + bas[1]);
      const x = (a.x + b.x) / 2 + (b.y - a.y), y = (a.y + b.y) / 2 - (b.x - a.x), dehors = x < 10 || x > 30 || y < 0 || y > 10;
      expect(dehors, 'la terrasse est du côté bas là où le terrain la domine').toBe((a.x + b.x) / 2 < 20);
    }
  });

  it('ne dresse qu’un mur entre deux terrasses jointives, et aucun de même niveau', () => {
    const entre = (h: number) => murs([terrasse(2, 0, 0, 20, 10), terrasse(h, 20, 0, 40, 10)]).filter(({ a, b }) => Math.abs(a.x - 20) < 1e-6 && Math.abs(b.x - 20) < 1e-6);
    expect(longueur(entre(5))).toBeCloseTo(10, 5);
    expect(entre(5).every(({ hauts, bas }) => hauts[0] === 5 && bas[0] === 2)).toBe(true);
    expect(entre(2)).toEqual([]);
  });

  it('laisse une montée entrer dans un mur, et la tient sur ses deux flancs', () => {
    const pans = murs([terrasse(0, 0, 0, 20, 20), terrasse(3, 20, 0, 40, 20)], [montee(14, 8, 20, 12)]);
    expect(longueur(pans.filter(({ a, b }) => Math.abs(a.x - 20) < 1e-6 && Math.abs(b.x - 20) < 1e-6))).toBeCloseTo(16, 5);
    const flancs = pans.filter(({ a, b }) => Math.abs(a.y - b.y) < 1e-6 && (Math.abs(a.y - 8) < 1e-6 || Math.abs(a.y - 12) < 1e-6));
    expect(longueur(flancs)).toBeCloseTo(12, 5);
    expect(Math.max(...flancs.flatMap((p) => p.hauts))).toBeCloseTo(3, 5);
  });

  it('tient les deux flancs d’un escalier creusé dans sa terrasse', () => {
    const pans = murs([terrasse(0, 0, 0, 20, 20), terrasse(3, 20, 0, 40, 20)], [montee(20, 8, 26, 12)]);
    const flancs = pans.filter(({ a, b }) => Math.abs(a.y - b.y) < 1e-6 && (Math.abs(a.y - 8) < 1e-6 || Math.abs(a.y - 12) < 1e-6));
    expect(longueur(flancs)).toBeCloseTo(12, 5);
    expect(flancs.every((p) => p.hauts[0] === 3 && p.hauts[1] === 3)).toBe(true);
    expect(longueur(pans.filter(({ a, b }) => Math.abs(a.x - 20) < 1e-6 && Math.abs(b.x - 20) < 1e-6)), 'la bouche reste ouverte').toBeCloseTo(16, 5);
  });

  it('coupe un pan là où la terrasse passe du dessus au dessous du terrain, chaque moitié le côté bas à droite', () => {
    const raide = (x: number) => 2 * x, pans = soutenementsDe(solsBatis([terrasse(10.5, 0, 0, 10, 4)], [], raide), raide);
    for (const { hauts, bas } of pans) expect([hauts[0] >= bas[0], hauts[1] >= bas[1]]).toEqual([true, true]);
    expect(pans.filter(({ a, b }) => [a, b].some((p) => Math.abs(p.x - 5.25) < 1e-6))).toHaveLength(4);
  });

  it('ne dresse aucun mur dans une maison ni contre elle', () => {
    const pans = soutenementsDe(solsBatis([terrasse(4, 10, 0, 30, 10)], [], pente), pente, [rectangle(5, -5, 15, 15)]);
    expect(pans.every(({ a, b }) => Math.min(a.x, b.x) >= 15 - 1e-6)).toBe(true);
    expect(longueur(pans)).toBeCloseTo(40, 0);
  });
});
