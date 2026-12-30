import { expect, it } from 'vitest';
import { maison, rectangle, rep } from '../../bati.testkit';
import type { Emprise } from '../monde/scene';
import { ajoutsAvales, sansAjoutsAvales } from './ajoutsAvales';

const linge = (cote: number, portee: number) => ({ type: 'traverse' as const, modele: 'linge' as const, cote, x: 0, y: 3, z: 0, portee, graine: 1 });
const lanterne = (cote: number) => ({ type: 'applique' as const, modele: 'ancre' as const, cote, x: 0, y: 3, z: 0.06, w: 0.4, h: 0.9, graine: 1 });
const perdus = (maisons: Emprise[]) => maisons.map((e) => ajoutsAvales(maisons, rep)(e).map(({ rang, voisin }) => `${rang} chez ${voisin.id}`));

it('une corde à linge qui part dans la maison mitoyenne y est perdue, celle qui joint le mur d’en face reste', () => {
  // `a` touche `b` à l'est (côté 1), et `c` lui fait face au sud à 4 m (côté 2).
  const a = maison('a', rectangle(0, 0, 6, 6), [linge(1, 4), linge(2, 4), lanterne(1), lanterne(3)]);
  const maisons = [a, maison('b', rectangle(6, 0, 12, 6)), maison('c', rectangle(0, 10, 6, 16))];
  expect(perdus(maisons)).toEqual([['0 chez b', '2 chez b'], [], []]);
  const suite = sansAjoutsAvales(maisons, rep);
  expect(suite[0].ajouts).toEqual([linge(2, 4), lanterne(3)]);
  expect(suite.slice(1)).toEqual(maisons.slice(1));
  expect(sansAjoutsAvales(suite, rep).every((e, i) => e === suite[i])).toBe(true);
});

it('une corde qui traverse la maison d’en face s’y perd en chemin, et une maison qui perd son seul ajout n’en porte plus la liste', () => {
  const maisons = [maison('a', rectangle(0, 0, 6, 6), [linge(2, 9)]), maison('c', rectangle(0, 10, 6, 16))];
  expect(perdus(maisons)).toEqual([['0 chez c'], []]);
  expect(sansAjoutsAvales(maisons, rep)[0]).not.toHaveProperty('ajouts');
});
