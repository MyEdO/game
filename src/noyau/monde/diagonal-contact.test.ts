import { describe, it, expect } from 'vitest';
import { distanceDeContact } from './footprint';
import { setStructureDown, type Scene } from './scene';
import '../../data';
import { emptyScene } from './sceneNeuve';

/**
 * GARDE-FOU « on peut taper en diagonale » (retour utilisateur : avant, les attaques diagonales
 * ne passaient pas). La distance de COMBAT est Chebyshev (cf. path.ts) : une case en diagonale est
 * AU CONTACT (distance 1) → mêlée autorisée, et comptée par le surnombre / le tir-dans-le-tas.
 */
const at = (x: number, y: number) => ({ pos: { x, y } } as any);

describe('contact diagonal (Chebyshev)', () => {
  it('diagonale adjacente = distance 1 (au contact)', () => {
    expect(distanceDeContact(null, at(5, 5), at(6, 6))).toBe(1);
    expect(distanceDeContact(null, at(5, 5), at(4, 4))).toBe(1);
    expect(distanceDeContact(null, at(5, 5), at(6, 4))).toBe(1);
  });
  it('orthogonale adjacente = 1', () => {
    expect(distanceDeContact(null, at(5, 5), at(5, 6))).toBe(1);
    expect(distanceDeContact(null, at(5, 5), at(6, 5))).toBe(1);
  });
  it('diagonale à 2 cases = 2 (hors contact de mêlée)', () => {
    expect(distanceDeContact(null, at(5, 5), at(7, 7))).toBe(2);
  });
});

/** La porte `(0,1)` N, close, au pied d'un mur plein qui commence en `(1,0)` ou d'un pré : LDB 13 l.114 ; #7566. */
describe('contact diagonal au coin d’une porte close', () => {
  const porche = (voisine: string): Scene => {
    const s = emptyScene('porche', 3, 3);
    s.layers[0].tiles[1] = voisine as Scene['layers'][number]['tiles'][number];
    return { ...s, walls: [{ x: 0, y: 1, side: 'N', structure: 'porte-blindee' }] };
  };
  const [dedans, dehors] = [at(0, 0), at(1, 1)];

  it('une masse de mur ferme l’autre contournement : aucun contact, dans les deux sens', () => {
    expect([distanceDeContact(porche('mur'), dedans, dehors), distanceDeContact(porche('mur'), dehors, dedans)]).toEqual([Infinity, Infinity]);
  });
  it('l’autre contournement est libre : contact', () => {
    expect(distanceDeContact(porche('herbe'), dedans, dehors)).toBe(1);
  });
  it('porte abattue, la masse reste : contact', () => {
    expect(distanceDeContact(setStructureDown(porche('mur'), 0, 1, 'N', 0, true), dedans, dehors)).toBe(1);
  });
});
