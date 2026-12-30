import { describe, expect, it } from 'vitest';
import { aplati, boite, coupe, pointsDe } from './aplat';

type Point = ReturnType<typeof pointsDe>[number];

describe('coupe', () => {
  const barre = /d="([^"]+)"/.exec(aplati('<path d="M-10 0H10"/>', 0))![1]!, dehors = ([x]: Point) => x > 4, ramene = ([x, y]: Point): Point => [Math.min(x, 4), y];

  it('arrête le trait au bord et y ramène le plein', () => {
    const { plein, trait } = coupe(barre, dehors, ramene);
    expect(boite(pointsDe(plein)).d).toBeCloseTo(4, 1);
    expect(boite(pointsDe(trait)).d).toBeLessThanOrEqual(4);
    expect(boite(pointsDe(trait)).d).toBeGreaterThan(3);
  });

  it('laisse entier ce qui ne sort pas', () => {
    const { plein, trait } = coupe(barre, () => false, (p) => p);
    expect(trait).toBe(plein);
  });
});
