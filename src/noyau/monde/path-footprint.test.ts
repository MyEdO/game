import { describe, it, expect } from 'vitest';
import { catalogueDeTest } from '../../data/schemas/catalogue/catalogueDeTest.testkit';
import { LIVRE_DE_SCENE } from './sceneCatalogue.testkit';
import { atterrissagesDeSaut, coteTenu, pathTo, reachable } from './path';
import type { Scene } from './scene';

const CAT = catalogueDeTest(LIVRE_DE_SCENE);

// Scène minimale : grille w×h en 'herbe', murs ('mur', non walkable) aux clés données.
function scene(w: number, h: number, walls: string[] = []): Scene {
  const tiles = new Array(w * h).fill('herbe');
  for (const k of walls) {
    const [x, y] = k.split(',').map(Number);
    tiles[y * w + x] = 'mur';
  }
  return {
    id: 's', label: 's', dimensions: { w, h }, ambiance: 'exterieur',
    layers: [{ z: 0, tiles }], entities: [], dialogues: [], triggers: [], encounters: [], flags: {},
  } as unknown as Scene;
}

describe('reachable — l’empreinte doit RENTRER le long du trajet (LDB 15 l.12)', () => {
  it('un 1×1 franchit un goulet d’1 tuile ; un 2×2 non', () => {
    // grille 6×3 ; murs en (2,0) et (2,2) → seul (2,1) est libre dans la colonne 2 (goulet d’1 tuile)
    const s = scene(6, 3, ['2,0', '2,2']);
    const blocked = new Set<string>();
    const r1 = reachable(s, { x: 0, y: 1 }, 8, { blocked, foot: 1 }, CAT);
    expect(r1.has('4,1')).toBe(true); // le 1×1 traverse le goulet
    const r2 = reachable(s, { x: 0, y: 0 }, 8, { blocked, foot: 2 }, CAT);
    expect(r2.has('3,0')).toBe(false); // le 2×2 ne peut pas : son empreinte touche un mur en colonne 2
    expect(r2.has('0,1')).toBe(true); // mais il bouge librement du côté gauche (empreinte 0..1 × 1..2 OK)
  });

  it('un 2×2 se déplace librement en terrain ouvert (empreinte toujours valide)', () => {
    const s = scene(8, 8);
    const r = reachable(s, { x: 0, y: 0 }, 5, { blocked: new Set(), foot: 2 }, CAT);
    expect(r.has('2,2')).toBe(true); // 4 pas orthogonaux, empreinte 2..3 × 2..3 tient
    expect(r.has('6,0')).toBe(false); // ancre (6,0) ⇒ occupe x=6..7 OK mais 6 pas > portée 5
  });

  it('un 2×2 ne peut pas s’ancrer au bord (son empreinte sortirait de la carte)', () => {
    const s = scene(4, 4);
    const r = reachable(s, { x: 0, y: 0 }, 6, { blocked: new Set(), foot: 2 }, CAT);
    expect(r.has('3,0')).toBe(false); // ancre (3,0) ⇒ occupe x=3..4, or x=4 est hors-carte (= mur)
    expect(r.has('2,2')).toBe(true); // ancre (2,2) ⇒ occupe 2..3 × 2..3, tient
  });

  it('un corps qui se serre passe le goulet et reprend son empreinte entière au-delà (ADE II 02 l.608)', () => {
    const s = scene(6, 3, ['2,0', '2,2']), env = { blocked: new Set<string>(), foot: 2, footSerre: 1 };
    expect(reachable(s, { x: 0, y: 0 }, 8, env, CAT).has('3,0')).toBe(true);
    expect([{ x: 0, y: 1 }, { x: 2, y: 1 }, { x: 3, y: 1 }].map((p) => coteTenu(s, p, env, CAT))).toEqual([2, 1, 2]);
  });

  it('son chemin dit les cases où il se serre', () => {
    const s = scene(6, 3, ['2,0', '2,2']);
    expect(pathTo(s, { x: 0, y: 0 }, { x: 3, y: 1 }, { blocked: new Set(), foot: 2, footSerre: 1 }, CAT))
      .toEqual([{ x: 0, y: 0 }, { x: 1, y: 1, cote: 1 }, { x: 2, y: 1, cote: 1 }, { x: 3, y: 1 }]);
  });

  it.each([[1, 2], [2, 3]])('il ne se serre pas pour passer un autre corps : couloir de trois cases, gardé rangées %i et %i', (haut, bas) => {
    const s = scene(8, 5, Array.from({ length: 8 }, (_, x) => [`${x},0`, `${x},4`]).flat());
    const blocked = new Set([haut, bas].flatMap((y) => [`3,${y}`, `4,${y}`]));
    const r = reachable(s, { x: 0, y: 1 }, 9, { blocked, foot: 2, footSerre: 1 }, CAT);
    expect([...r.keys()].filter((k) => Number(k.split(',')[0]) > 2)).toEqual([]);
  });

  it('le long d’un mur, un goulet derrière lui ne le serre pas', () => {
    const s = scene(6, 5, Array.from({ length: 6 }, (_, x) => `${x},4`));
    s.walls = Array.from({ length: 6 }, (_, x) => ({ x, y: 3, side: 'N' as const }));
    const env = { foot: 2, footSerre: 1 };
    expect([{ x: 2, y: 1 }, { x: 2, y: 2 }, { x: 2, y: 3 }].map((p) => coteTenu(s, p, env, CAT))).toEqual([2, null, 1]);
  });

  it('le seuil d’une porte d’une case dans un mur mince est un goulet, des deux côtés', () => {
    const s = scene(8, 5);
    s.walls = [0, 1, 3, 4].map((y) => ({ x: 3, y, side: 'E' as const }));
    const r = reachable(s, { x: 0, y: 0 }, 12, { blocked: new Set(), foot: 2, footSerre: 1 }, CAT);
    expect([r.has('6,0'), reachable(s, { x: 0, y: 0 }, 12, { blocked: new Set(), foot: 2 }, CAT).has('6,0')]).toEqual([true, false]);
  });

  it('au bord d’un gouffre large, qui se serre ailleurs saute comme de son empreinte entière', () => {
    const s = scene(10, 4, ['5,0', '5,1', '5,2', '5,3']), env = { blocked: new Set<string>(), foot: 2, jump: 6 };
    for (const x of [2, 3]) expect(atterrissagesDeSaut(s, { x, y: 1 }, { ...env, footSerre: 1 }, CAT)).toEqual(atterrissagesDeSaut(s, { x, y: 1 }, env, CAT));
    expect(atterrissagesDeSaut(s, { x: 3, y: 1 }, { ...env, footSerre: 1 }, CAT)).toEqual([{ x: 6, y: 1 }]);
  });

  it('une empreinte ne tient ni à cheval sur une falaise, ni à cheval sur un mur', () => {
    const plate = scene(2, 2);
    const relief = (h: number): Scene => ({ ...plate, layers: [{ ...plate.layers[0], height: [0, 0, 0, h] }] });
    expect(coteTenu(relief(1), { x: 0, y: 0 }, { foot: 2 }, CAT)).toBe(2);
    expect(coteTenu(relief(1.5), { x: 0, y: 0 }, { foot: 2 }, CAT)).toBeNull();
    expect(coteTenu({ ...plate, walls: [{ x: 0, y: 1, side: 'E' }] }, { x: 0, y: 0 }, { foot: 2 }, CAT)).toBeNull();
  });
});
