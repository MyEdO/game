import { describe, it, expect } from 'vitest';
import { DIR8_DELTA } from '../../geometry/dir8';
import { pushAway, sensDepuis } from './path';
import type { Scene } from './scene';

/**
 * Jalon 2.6 — géométrie des déplacements forcés : Poussée (LDB 47 l.479 « repoussées de BFM
 * mètres », recul en ligne jusqu'à l'obstacle) ; la Téléportation réutilise flyReachable
 * (déjà testé) + le mode 'teleportation' de cliquerLaCase.
 */
const scene = (w: number, h: number, walls: string[] = []): Scene => {
  const tiles = new Array(w * h).fill('herbe');
  for (const k of walls) {
    const [x, y] = k.split(',').map(Number);
    tiles[y * w + x] = 'mur';
  }
  return {
    id: 's', name: 's', dimensions: { w, h }, ambiance: 'jour',
    layers: [{ z: 0, tiles }], entities: [], dialogues: [], triggers: [], encounters: [],
  } as unknown as Scene;
};

describe('pushAway — recul en ligne (Poussée, LDB 47 l.479)', () => {
  it('repousse de N cases dans le sens donné', () => {
    const s = scene(10, 10);
    expect(pushAway(s, sensDepuis({ x: 2, y: 5 }, { x: 4, y: 5 }), { x: 4, y: 5 }, 2, { blocked: new Set() }))
      .toEqual({ dest: { x: 6, y: 5 }, pushed: 2, heurte: null });
    expect(pushAway(s, sensDepuis({ x: 2, y: 2 }, { x: 3, y: 3 }), { x: 3, y: 3 }, 2, { blocked: new Set() }).dest).toEqual({ x: 5, y: 5 });
    expect(pushAway(s, DIR8_DELTA.N, { x: 4, y: 5 }, 2, { blocked: new Set() }).dest).toEqual({ x: 4, y: 3 });
  });

  it('s’arrête devant un mur ou un occupant, et dit lequel', () => {
    const s = scene(10, 10, ['6,5']);
    expect(pushAway(s, { gx: 1, gy: 0 }, { x: 4, y: 5 }, 3, { blocked: new Set() })).toEqual({ dest: { x: 5, y: 5 }, pushed: 1, heurte: 'obstacle' });
    expect(pushAway(scene(10, 10), { gx: 1, gy: 0 }, { x: 4, y: 5 }, 3, { blocked: new Set(['5,5']) })).toEqual({ dest: { x: 4, y: 5 }, pushed: 0, heurte: 'occupant' });
  });

  it('sans sens (cible sur le lanceur), rien ne bouge', () => {
    expect(pushAway(scene(10, 10), sensDepuis({ x: 4, y: 5 }, { x: 4, y: 5 }), { x: 4, y: 5 }, 3, { blocked: new Set() }))
      .toEqual({ dest: { x: 4, y: 5 }, pushed: 0, heurte: null });
  });
});
