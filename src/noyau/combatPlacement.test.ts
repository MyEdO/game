import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { describe, it, expect } from 'vitest';
import { ancreSurLaCaseLiberee, reculPerturbant, displaceSmaller } from './combatPlacement';
import { type Scene } from './monde/scene';
import type { Terrain } from '../data/schemas/defs-scenes/scene';
import type { JeuDuNoyau } from './machinerieDuNoyau';
import type { Get } from './flowTypes';
import { mk, battle } from './pionsEtages.testkit';
import { footprintsOverlap } from './monde/footprint';
import { emptyScene } from './monde/sceneNeuve';

/**
 * Fixes z-blind #802 (reculPerturbant/displaceSmaller/nearestFreeOutside) : deux combattants superposés
 * à même (x,y) sur des étages différents doivent rester SÉPARÉS par les gestes de placement.
 */

describe('reculPerturbant — la poussée glisse sur SON étage (#802)', () => {
  function twoLayerScene(): Scene {
    const s = emptyScene('scene-test', 10, 10); // z0 : tout 'herbe' (marchable)
    const z1 = new Array(10 * 10).fill('herbe') as Terrain[];
    z1[5 * 10 + 6] = 'mur'; // (6,5) infranchissable à l'étage 1
    s.layers.push({ z: 1, tiles: z1, height: z1.map(() => 4) });
    return s;
  }

  it('un mur à l’étage de la cible bloque la poussée même si le SOL (z=0) y est libre', () => {
    const scene = twoLayerScene();
    const attacker = mk('a', 4, 5);
    const target = mk('t', 5, 5, 1); // à l'étage 1, 4 m plus haut
    expect(reculPerturbant({ scene, battle: battle([attacker, target]) }, attacker, target, 2, catalogueDuProcessus())).toEqual({ dest: { x: 5, y: 5, z: 1 }, pushed: 0, heurte: 'obstacle', chemin: [], bloque: true });
  });

  it('même géométrie mais cible au sol (z=0) : le mur de l’étage 1 ne la concerne pas, elle glisse', () => {
    const scene = twoLayerScene();
    const attacker = mk('a', 4, 5);
    const target = mk('t', 5, 5); // sol
    expect(reculPerturbant({ scene, battle: battle([attacker, target]) }, attacker, target, 2, catalogueDuProcessus())).toEqual({ dest: { x: 6, y: 5 }, pushed: 1, heurte: null, chemin: [{ x: 6, y: 5 }], bloque: false });
  });
});

describe('displaceSmaller — ne dégage que sur SON étage (#802)', () => {
  it('un plus petit au même (x,y) mais à un AUTRE étage n’est PAS déplacé ; celui du MÊME étage l’est', () => {
    const scene = emptyScene('scene-test', 10, 10);
    const mover = mk('m', 5, 5, undefined, { size: 'grande' }); // empreinte 2×2 au sol
    const sameFloor = mk('s', 5, 5, undefined, { size: 'petite' });
    const upperFloor = mk('u', 5, 5, 1, { size: 'petite' });
    const b = battle([sameFloor, upperFloor]);
    const get: Get = () => ({ scene, battle: b, party: [], possessions: [] }) as unknown as JeuDuNoyau;

    const moved = displaceSmaller(get, () => {}, mover);

    expect(moved).toBe(true);
    expect(upperFloor.pos).toEqual({ x: 5, y: 5, z: 1 }); // intact : autre étage, hors d'atteinte
    expect(sameFloor.pos).not.toEqual({ x: 5, y: 5 }); // dégagé de sous l'empreinte du mover
  });
});

describe('le grand corps prend la case d’une cible tuée sans sortir du plateau ni couvrir un pair (LDB 14 l.9 ; LDB 15 l.12)', () => {
  const cat = catalogueDuProcessus();
  const scene = emptyScene('scene-test', 12, 12);
  const dragon = () => mk('d', 0, 8, undefined, { size: 'enorme' }); // empreinte 3×3

  it('au bord sud, il couvre la case libérée depuis l’ancre la plus proche d’où tout son corps tient', () => {
    const d = dragon();
    expect(ancreSurLaCaseLiberee(scene, battle([d]), d, { x: 0, y: 11 }, cat)).toEqual({ x: 0, y: 9 });
  });

  it('en plein plateau, il fait le plus court pas qui couvre la case', () => {
    const d = dragon();
    expect(ancreSurLaCaseLiberee(scene, battle([d]), d, { x: 5, y: 8 }, cat)).toMatchObject({ x: 3 });
  });

  it('entouré de pairs, il reste où il est ; un corps d’une case prend la case même', () => {
    const d = dragon();
    const pair = mk('p', 1, 9, undefined, { size: 'enorme' });
    expect(ancreSurLaCaseLiberee(scene, battle([d, pair]), d, { x: 0, y: 11 }, cat)).toBeUndefined();
    const h = mk('h', 4, 4);
    expect(ancreSurLaCaseLiberee(scene, battle([h]), h, { x: 5, y: 5 }, cat)).toEqual({ x: 5, y: 5 });
  });

  it('un 2×2 dégagé de sous un plus grand se pose tout entier hors de lui', () => {
    const d = dragon();
    const petit = mk('g', 2, 10, undefined, { size: 'grande' });
    const b = battle([d, petit]);
    expect(displaceSmaller((() => ({ scene, battle: b, party: [], possessions: [], catalogue: cat })) as unknown as Get, () => {}, d)).toBe(true);
    expect(footprintsOverlap(d.pos!, 3, petit.pos!, 2)).toBe(false);
    expect(petit.pos!.y).toBeLessThanOrEqual(10);
  });
});
