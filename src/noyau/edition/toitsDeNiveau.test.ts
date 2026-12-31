import { describe, expect, it } from 'vitest';
import { enCases, maison, type Maison, rectangle, rep } from '../../bati.testkit';
import { tracerToit } from '../monde/bati/tracerEmprise';
import type { Emprise } from '../monde/scene';
import { mettreLesToitsDeNiveau } from './toitsDeNiveau';

const BIAIS = [[0, 0], [10, 0], [7, 12], [0, 12]];
const faite = (x: number, de: number, a: number) => enCases([[x, de], [x, a]]) as [{ x: number; y: number }, { x: number; y: number }];
const pans = (e: Emprise) => (e.batisseur as Maison).toit!.pans;
/** La maison de contour `BIAIS`, son faîte en long. */
const deBiais = (change: Partial<Maison> = {}): Emprise => {
  const e = maison('a', BIAIS, []);
  return { ...tracerToit({ ...e, batisseur: { ...(e.batisseur as Maison), ...change } }, ...faite(3.6, 0, 12), rep, 'pignon') };
};

describe('mettreLesToitsDeNiveau', () => {
  it('ramène au même niveau les deux bouts de chaque égout, une fois', () => {
    const e = deBiais(), { emprises: [suite], laissees } = mettreLesToitsDeNiveau([e], rep);
    expect(suite).not.toBe(e);
    expect(laissees).toEqual([]);
    expect(pans(suite).every(({ sommets }) => sommets.filter((p) => p.t < 1e-6).length >= 2)).toBe(true);
    expect(mettreLesToitsDeNiveau([suite], rep).emprises[0]).toBe(suite);
  });
  it('laisse un toit de niveau et une maison délabrée', () => {
    const droite = maison('b', rectangle(10, 0, 16, 9), []), e = tracerToit(droite, ...faite(13, 0, 9), rep, 'pignon'), vieille = deBiais({ delabrement: 'forte' });
    expect(mettreLesToitsDeNiveau([e, vieille], rep).emprises).toEqual([e, vieille]);
  });
});
