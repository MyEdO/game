import { describe, it, expect } from 'vitest';
import { emptyScene, type Scene } from './scene';
import type { Terrain } from '../../data/schemas/defs-scenes/scene';
import type { Effect, Flow } from '../../data/schemas/defs-scenes/effets';
import { flowEffects } from '../../engine/flowCore';
import { planJump } from './jumpMove';
import { catalogueDeTest } from '../../data/schemas/catalogue/catalogueDeTest.testkit';

const source = { book: 'livre-de-base', page: 166, note: 'LDB 15 l.76' } as const;
const cat = catalogueDeTest({
  'regles.json': [{
    type: 'regles', id: 'saut', label: 'Saut', source,
    tests: [
      { id: 'avec-elan', label: 'Saut avec élan', source, test: { skill: { id: 'athletisme' }, difficulty: 'accessible' } },
      { id: 'sans-elan', label: 'Saut sans élan', source, test: { skill: { id: 'athletisme' }, difficulty: 'intermediaire' } },
    ],
  }],
  'stakes.json': [{ type: 'stakes', id: 'saut-test', label: 'Saut', cascade: 'combat', source }],
});

/**
 * `planJump` traduit un PAS de saut (du chemin 3D) en plan jouable, SANS nouveau flux : un saut dans
 * la portée libre (LDB 15 l.76) se franchit d'office ; un saut plus long = l'Effet `test` existant
 * (Test `saut` de la fiche) dont l'échec déclenche `fall` dans le gouffre/niveau inférieur. Réutilise
 * `test` + `fall` (déjà livrés) → zéro modale dédiée.
 */
function platformGap(): Scene {
  const s = emptyScene('scene-test', 5, 3); // couche 0 : herbe marchable PARTOUT (le parterre sous le gouffre), 0 m
  const z1 = new Array(15).fill('vide') as Terrain[];
  const h1 = new Array(15).fill(0) as number[];
  for (const x of [0, 1, 3, 4]) for (let y = 0; y < 3; y++) { z1[y * 5 + x] = 'plancher'; h1[y * 5 + x] = 4; } // 2 plateformes à 4 m, gouffre en x=2
  s.layers.push({ z: 1, tiles: z1, height: h1 });
  return s;
}

describe('planJump', () => {
  const scene = platformGap();

  it('saut dans la portée libre = franchissement d’office (kind « free »)', () => {
    const plan = planJump(scene, { x: 1, y: 1, z: 1 }, { x: 3, y: 1, z: 1 }, 12, 0, cat); // M=12 → libre=2 cases ≥ 2
    expect(plan.kind).toBe('free');
  });

  it('saut au-dessus d’une case d’étage meublée d’un décor solide : aucune surface, l’échec ne traverse pas jusqu’au rez (#4576)', () => {
    const meublee = platformGap();
    meublee.layers[1].tiles[1 * 5 + 2] = 'plancher';
    meublee.layers[1].height![1 * 5 + 2] = 4;
    meublee.entities = [{ id: 'brasero', kind: 'prop', decor: { id: 'brasero' }, pos: { x: 2, y: 1 }, z: 1 }];
    expect(planJump(meublee, { x: 1, y: 1, z: 1 }, { x: 3, y: 1, z: 1 }, 4, 0, cat)).toEqual({ kind: 'none', raison: 'aucune-surface' });
  });

  it('saut trop long pour un humain = nœud Test « Saut » dont l’échec tombe dans le gouffre', () => {
    const plan = planJump(scene, { x: 1, y: 1, z: 1 }, { x: 3, y: 1, z: 1 }, 4, 0, cat); // M=4 → libre=0 → Test requis
    expect(plan.kind).toBe('test');
    const node = (plan.kind === 'test' ? plan.flow : null) as Extract<Flow, { kind: 'test' }>;
    expect(node.kind).toBe('test');
    expect(node.test.skill).toEqual({ id: 'athletisme' });
    expect(node.test).toMatchObject({ difficulty: 'intermediaire', label: 'Saut sans élan', stake: { key: { kind: 'saut-test' } } });
    const fall = flowEffects(node.echec)[0] as Extract<Effect, { type: 'fall' }>;
    expect(fall.type).toBe('fall');
    expect(fall.to).toEqual({ x: 2, y: 1, z: 0 }); // tombe sur le parterre (z0) sous le gouffre (x=2)
    expect(fall.metres).toBe(4); // 1 étage ≈ 4 m
  });

  it('avec un élan suffisant (≥ M mètres), le Test est celui « avec élan » de la fiche `saut`', () => {
    const plan = planJump(scene, { x: 1, y: 1, z: 1 }, { x: 3, y: 1, z: 1 }, 4, 2, cat); // élan 2 cases × 2 m ≥ 4 m
    expect(plan.kind === 'test' && (plan.flow as Extract<Flow, { kind: 'test' }>).test).toMatchObject({ difficulty: 'accessible', label: 'Saut avec élan' });
  });

  it('à M 0, un élan de 0 m atteint déjà M mètres : Test « avec élan » (LDB 15 l.76)', () => {
    const plan = planJump(scene, { x: 1, y: 1, z: 1 }, { x: 3, y: 1, z: 1 }, 0, 0, cat);
    expect(plan.kind === 'test' && (plan.flow as Extract<Flow, { kind: 'test' }>).test).toMatchObject({ difficulty: 'accessible', label: 'Saut avec élan' });
  });

  it('gouffre SANS surface sous lui (même étage, aucune couche) : refus NOMMÉ, jamais une chute sur rien', () => {
    const s = emptyScene('scene-test', 5, 3);
    s.layers[0].tiles[1 * 5 + 2] = 'vide'; // le gouffre (2,1) au rez, rien dessous
    expect(planJump(s, { x: 1, y: 1 }, { x: 3, y: 1 }, 4, 0, cat)).toEqual({ kind: 'none', raison: 'aucune-surface' });
  });
});
