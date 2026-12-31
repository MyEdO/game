import { describe, expect, it } from 'vitest';
import { atelierDeBati, teinteFiltree } from './atelier';
import { poserPortique } from './portique';

describe('le portique d’une devanture', () => {
  const PORTIQUE = { type: 'portique', cote: 0, x: 0, w: 5.6, d: 2.4, hauteurM: 2.8 } as const;
  const points = (piliers?: 'bois') => {
    const a = atelierDeBati();
    poserPortique(a, { ...PORTIQUE, piliers } as Parameters<typeof poserPortique>[1], { bois: 0x604020, pierre: 0x909090, tuile: 0x8a4a30 });
    return a.pieces.flatMap((p) => p.faces.flatMap((f) => f.pts.map((v) => ({ x: v[0], y: v[1], z: v[2], mat: f.mat }))));
  };
  it.each([undefined, 'bois'] as const)('pose ses piliers au sol et son toit au mur (piliers %s)', (piliers) => {
    const p = points(piliers);
    expect(Math.min(...p.filter((v) => v.z > PORTIQUE.d - 0.4 && v.z < PORTIQUE.d + 0.4).map((v) => v.y))).toBeLessThanOrEqual(0);
    expect(Math.min(...p.filter((v) => v.mat === 'roof').map((v) => v.z))).toBeLessThan(0.05);
  });
  it('laisse le passage libre entre ses piliers, du sol à un homme debout', () => {
    const pas = (PORTIQUE.w - 0.6) / 2;
    const dansLaTravee = points().filter((v) => v.y > 0.1 && v.y < 2 && Math.abs(v.x + pas / 2) < 0.8);
    expect(dansLaTravee).toEqual([]);
  });
});

it('une lumière filtrée ne garde que la part que le verre laisse passer', () => {
  const { lin } = teinteFiltree([1, 0.5, 0.2], [0.5, 1, 0]);
  expect(lin).toEqual([0.5, 0.5, 0]);
  expect(teinteFiltree([1, 1, 1], [1, 0, 0]).hex).toBe(0xff0000);
});
