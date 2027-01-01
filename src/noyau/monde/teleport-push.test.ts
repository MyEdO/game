import { describe, it, expect } from 'vitest';
import { DIR8_DELTA } from '../../geometry/dir8';
import { pullToward, pushAway, sensDepuis } from './projection';
import type { Scene } from './scene';

/**
 * Jalon 2.6 — géométrie des déplacements forcés : Poussée (LDB 47 l.477 « repoussées de BFM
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

describe('pushAway — recul en ligne (Poussée, LDB 47 l.477)', () => {
  it('repousse de N cases dans le sens donné', () => {
    const s = scene(10, 10);
    expect(pushAway(s, sensDepuis({ x: 2, y: 5 }, { x: 4, y: 5 }), { x: 4, y: 5 }, 2, { blocked: new Set() }))
      .toEqual({ dest: { x: 6, y: 5 }, pushed: 2, heurte: null, chemin: [{ x: 5, y: 5 }, { x: 6, y: 5 }] });
    expect(pushAway(s, sensDepuis({ x: 2, y: 2 }, { x: 3, y: 3 }), { x: 3, y: 3 }, 2, { blocked: new Set() }).dest).toEqual({ x: 5, y: 5 });
    expect(pushAway(s, DIR8_DELTA.N, { x: 4, y: 5 }, 2, { blocked: new Set() }).dest).toEqual({ x: 4, y: 3 });
  });

  it('s’arrête devant un mur ou un occupant, et dit lequel', () => {
    const s = scene(10, 10, ['6,5']);
    expect(pushAway(s, { gx: 1, gy: 0 }, { x: 4, y: 5 }, 3, { blocked: new Set() })).toEqual({ dest: { x: 5, y: 5 }, pushed: 1, heurte: 'obstacle', chemin: [{ x: 5, y: 5 }] });
    expect(pushAway(scene(10, 10), { gx: 1, gy: 0 }, { x: 4, y: 5 }, 3, { blocked: new Set(['5,5']) })).toEqual({ dest: { x: 4, y: 5 }, pushed: 0, heurte: 'occupant', chemin: [] });
  });

  it('un corps de 3×3 s’arrête dès qu’une de ses cases bute, sur un obstacle, un occupant ou le bord (LDB 15 l.12)', () => {
    const env = (blocked: string[] = []) => ({ blocked: new Set(blocked), foot: 3 });
    const est = { gx: 1, gy: 0 };
    expect(pushAway(scene(10, 10, ['6,5']), est, { x: 1, y: 3 }, 5, env())).toEqual({ dest: { x: 3, y: 3 }, pushed: 2, heurte: 'obstacle', chemin: [{ x: 2, y: 3 }, { x: 3, y: 3 }] });
    expect(pushAway(scene(10, 10), est, { x: 1, y: 3 }, 5, env(['6,5']))).toEqual({ dest: { x: 3, y: 3 }, pushed: 2, heurte: 'occupant', chemin: [{ x: 2, y: 3 }, { x: 3, y: 3 }] });
    expect(pushAway(scene(10, 10), est, { x: 5, y: 3 }, 5, env())).toEqual({ dest: { x: 7, y: 3 }, pushed: 2, heurte: 'obstacle', chemin: [{ x: 6, y: 3 }, { x: 7, y: 3 }] });
    expect(pullToward(scene(10, 10), { x: 9, y: 3 }, { x: 1, y: 3 }, 8, env())).toEqual({ dest: { x: 6, y: 3 }, pulled: 5, chemin: [{ x: 2, y: 3 }, { x: 3, y: 3 }, { x: 4, y: 3 }, { x: 5, y: 3 }, { x: 6, y: 3 }] });
    expect(pullToward(scene(10, 10, ['6,5']), { x: 9, y: 3 }, { x: 1, y: 3 }, 8, env())).toEqual({ dest: { x: 3, y: 3 }, pulled: 2, chemin: [{ x: 2, y: 3 }, { x: 3, y: 3 }] });
  });

  it('un mur entre deux cases arrête la poussée et la traction, de face comme en diagonale', () => {
    const mure = { ...scene(10, 10), walls: [{ x: 5, y: 5, side: 'E' }] } as Scene;
    const libre = { blocked: new Set<string>() };
    expect(pushAway(mure, { gx: 1, gy: 0 }, { x: 4, y: 5 }, 3, libre)).toEqual({ dest: { x: 5, y: 5 }, pushed: 1, heurte: 'obstacle', chemin: [{ x: 5, y: 5 }] });
    expect(pushAway(mure, { gx: 1, gy: 1 }, { x: 4, y: 4 }, 3, libre)).toEqual({ dest: { x: 5, y: 5 }, pushed: 1, heurte: 'obstacle', chemin: [{ x: 5, y: 5 }] });
    expect(pullToward(mure, { x: 9, y: 5 }, { x: 4, y: 5 }, 5, libre)).toEqual({ dest: { x: 5, y: 5 }, pulled: 1, chemin: [{ x: 5, y: 5 }] });
  });

  it('sans sens (cible sur le lanceur), rien ne bouge', () => {
    expect(pushAway(scene(10, 10), sensDepuis({ x: 4, y: 5 }, { x: 4, y: 5 }), { x: 4, y: 5 }, 3, { blocked: new Set() }))
      .toEqual({ dest: { x: 4, y: 5 }, pushed: 0, heurte: null, chemin: [] });
  });
});
