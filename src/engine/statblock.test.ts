/** `randomizeChars` : les Caractéristiques aléatoires, LDB 77 l.108. MyEdO/game#5748 */
import { describe, expect, it } from 'vitest';
import { randomizeChars } from './statblock';
import type { Characteristics } from './types';
import { sourceDeLaGraine } from '../noyau/rollSeam';

const PROFIL: Characteristics = {
  'capacite-de-combat': 1, 'capacite-de-tir': 2, force: 3, endurance: 4, initiative: 5,
  agilite: 30, dexterite: 33, intelligence: 0, 'force-mentale': 40, sociabilite: 5,
};
const tirages = Array.from({ length: 2000 }, (_, i) => randomizeChars(PROFIL, `individu-de-la-fixture-${i}`, sourceDeLaGraine));
const valeurs = (k: keyof Characteristics) => tirages.map((t) => t[k]);

describe('randomizeChars — Caractéristiques aléatoires (LDB 77 l.108, MyEdO/game#5748)', () => {
  it('une Caractéristique de 1 à 4 sort inchangée', () => {
    for (const t of tirages) expect([t['capacite-de-combat'], t['capacite-de-tir'], t.force, t.endurance]).toEqual([1, 2, 3, 4]);
  });

  it('une Caractéristique de 5 suit 1d10, de 1 à 10', () => {
    expect([Math.min(...valeurs('initiative')), Math.max(...valeurs('initiative'))]).toEqual([1, 10]);
  });

  it('une Caractéristique de 6 ou plus, ronde ou non, suit −10 + 2d10', () => {
    expect([Math.min(...valeurs('agilite')), Math.max(...valeurs('agilite'))]).toEqual([22, 40]);
    expect([Math.min(...valeurs('dexterite')), Math.max(...valeurs('dexterite'))]).toEqual([25, 43]);
  });

  it('une Caractéristique absente (0) n’est pas tirée', () => {
    expect(new Set(valeurs('intelligence'))).toEqual(new Set([0]));
  });
});
