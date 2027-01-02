import { elanFixe } from '../../engine/elan.testkit';
import { describe, it, expect } from 'vitest';
import { chooseEnemyAction } from './ai';
import type { EnemyTurnInput } from './ai/contrat';
import { type Scene } from './scene';
import type { Combatant, Weapon } from '../../engine/types';
import { blessuresSurLeProfil, blessuresDeBase } from '../../engine/combattantDeTest.testkit';
import { emptyScene } from './sceneNeuve';

/**
 * Grimpant (LDB 85 l.160-162) : une créature à `traverse.climb`+`climbFullSpeed` (`EnemyTurnInput.env`,
 * le `moveEnv` du geste, posé par `combat/vueIA.buildAiInput`) exploite AUTOMATIQUEMENT
 * les cases atteignables par-delà une arête `WallSeg.climb` — aucun branchement par-nom, `chooseEnemyAction`
 * réutilise le MÊME `reach` que `path-climb.test.ts` valide au niveau BFS.
 */
const MELEE: Weapon = { label: 'Griffes', type: 'melee', damage: { plusBF: true, flat: 4 }, qualities: [] };

// Plateau (y 0-1, h=4 m) séparé du sol (y 2-4, h=0 m) par une falaise ; seule l'arête N de (2,2) (entre
// (2,1) et (2,2)) est grimpable — chemin OBLIGÉ vers le plateau.
function cliffScene(): Scene {
  const s = emptyScene('scene-test', 5, 5);
  const w = 5, h = 5;
  const height = new Array(w * h).fill(0) as number[];
  for (let y = 0; y <= 1; y++) for (let x = 0; x < w; x++) height[y * w + x] = 4;
  s.layers[0].height = height;
  s.walls = [{ x: 2, y: 2, side: 'N', climb: { kind: 'surface' } }];
  return s;
}

function mk(id: string, camp: 'groupe' | 'ennemis', pos: { x: number; y: number; h?: number }, opts: Partial<Combatant> = {}): Combatant {
  return blessuresSurLeProfil({
    id, label: id, camp, pos, wounds: blessuresDeBase(10), weapons: [MELEE],
    characteristics: {} as never, advantage: elanFixe(0), conditions: [], armour: {} as never, skills: [], talents: [], movement: 4,
    ...opts,
  }) as Combatant;
}

function input(enemy: Combatant, heroes: Combatant[], extra: Partial<EnemyTurnInput> = {}): EnemyTurnInput {
  return { enemy, heroes, scene: cliffScene(), env: { blocked: new Set() }, movement: enemy.movement, manoeuvresSurSoiOffertes: [], spells: [], ...extra };
}

describe("IA — Grimpant exploite les cases atteignables par-delà la falaise", () => {
  const enemy = mk('e', 'ennemis', { x: 2, y: 4, h: 0 }, { traits: [{ id: 'grimpant' }] });
  const hero = mk('h', 'groupe', { x: 2, y: 0, h: 4 });

  it('SANS traverse : la route passe par le geste d’escalade (`franchirLArete`), l’approche vise le pied de la falaise', () => {
    expect(chooseEnemyAction(input(enemy, [hero], { movement: 4 }))).toEqual({ kind: 'deplacement', to: { x: 2, y: 2 }, thenTargetId: 'h' });
  });

  it('SANS traverse, au pied de la falaise : l’IA joue le geste d’escalade vers le plateau', () => {
    expect(chooseEnemyAction(input(mk('e', 'ennemis', { x: 2, y: 2, h: 0 }), [hero], { movement: 4 })))
      .toEqual({ kind: 'franchir', vers: { x: 2, y: 1, z: 0 }, geste: 'escalade', thenTargetId: 'h' });
  });

  it('sous une Prière imposée, seule l’escalade sans Test reste ouverte : le Grimpant la joue, un autre non (LDB 40 l.71 ; LDB 85 l.162)', () => {
    const impose = { activeEffects: [{ label: 'Pénitence', bonus: 0, duration: { scale: 'rounds', left: 1 }, prayerForAction: true }] } as Partial<Combatant>;
    const auPied = (traits: Combatant['traits']) => chooseEnemyAction(input(mk('e', 'ennemis', { x: 2, y: 2, h: 0 }, { ...impose, traits }), [hero], { movement: 4 })).kind;
    expect([auPied([{ id: 'grimpant' }]), auPied([])]).toEqual(['franchir', expect.not.stringMatching('franchir')]);
  });

  it('SANS traverse, au haut de la falaise : l’IA descend en escalade, jamais par la chute que l’arête offre aussi (#6634)', () => {
    expect(chooseEnemyAction(input(mk('e', 'ennemis', { x: 2, y: 1, h: 4 }), [mk('h', 'groupe', { x: 2, y: 4, h: 0 })], { movement: 4 })))
      .toEqual({ kind: 'franchir', vers: { x: 2, y: 2, z: 0 }, geste: 'escalade', thenTargetId: 'h' });
  });

  it('SANS traverse, la cible hors de vue : l’IA joue aussi le geste d’escalade qui raccourcit sa route (#6932)', () => {
    expect(chooseEnemyAction(input(mk('e', 'ennemis', { x: 2, y: 1, h: 4 }), [mk('h', 'groupe', { x: 2, y: 4, h: 0 })], { movement: 4, perceived: () => new Set() })))
      .toEqual({ kind: 'franchir', vers: { x: 2, y: 2, z: 0 }, geste: 'escalade', thenTargetId: 'h' });
  });

  it('AVEC traverse (Grimpant) : franchit la falaise et se rapproche sur le plateau', () => {
    const action = chooseEnemyAction(input(enemy, [hero], { movement: 4, env: { blocked: new Set(), traverse: { climb: true, climbFullSpeed: true } } }));
    expect(action.kind).toBe('deplacement');
    if (action.kind !== 'deplacement') throw new Error('attendu move');
    expect(action.to.y).toBeLessThanOrEqual(1); // a grimpé sur le plateau, plus proche de la cible
  });
});

describe('IA — les étages', () => {
  const enemy = (y: number, extra: Partial<Combatant> = {}) => mk('e', 'ennemis', { x: 2, y, h: 0 }, extra);
  /** La falaise en deux ressauts : le rebord de 2 m de (2,2), puis le plateau de 4 m. */
  const aRebord = (): Scene => {
    const s = cliffScene();
    s.layers[0].height![2 * 5 + 2] = 2;
    s.walls!.push({ x: 2, y: 3, side: 'N', climb: { kind: 'surface' } });
    return s;
  };

  it('enchaîne deux escalades : la route passe par le rebord', () => {
    const auPlateau = (y: number) => chooseEnemyAction(input(enemy(y), [mk('h', 'groupe', { x: 2, y: 0, h: 4 })], { scene: aRebord() }));
    expect([auPlateau(4), auPlateau(3), auPlateau(2)]).toEqual([
      { kind: 'deplacement', to: { x: 2, y: 3 }, thenTargetId: 'h' },
      { kind: 'franchir', vers: { x: 2, y: 2, z: 0 }, geste: 'escalade', thenTargetId: 'h' },
      { kind: 'franchir', vers: { x: 2, y: 1, z: 0 }, geste: 'escalade', thenTargetId: 'h' },
    ]);
  });

  it('grimpe vers le but de l’objectif posé à l’étage (MyEdO/game#5215)', () => {
    const auBut = (y: number) => chooseEnemyAction(input(enemy(y, { wounds: blessuresDeBase(200) }), [mk('h', 'groupe', { x: 4, y: 4, h: 0 }, { weapons: [] })], { but: { cases: [{ x: 2, y: 0 }] } }));
    expect(auBut(2)).toEqual({ kind: 'franchir', vers: { x: 2, y: 1, z: 0 }, geste: 'escalade', thenTargetId: 'h' });
  });

  it('son tir parti, le tireur gagne la hauteur que ses jambes atteignent (LDB 14 l.52-86 ; CRB 036 l.169)', () => {
    const s = emptyScene('scene-test', 9, 3);
    s.layers[0].height = Array.from({ length: 27 }, (_, i) => [0, 1, 2][Math.max(0, 2 - (i % 9))]);
    const arc: Weapon = { label: 'Arc', type: 'distance', damage: { plusBF: false, flat: 4 }, qualities: [], range: 50 };
    const tireur = mk('e', 'ennemis', { x: 3, y: 1, h: 0 }, { weapons: [arc] });
    const apresLeTir = chooseEnemyAction({ ...input(tireur, [mk('h', 'groupe', { x: 7, y: 1, h: 0 })], { scene: s }), sansAction: true });
    expect(apresLeTir).toMatchObject({ kind: 'deplacement', to: { x: 0 } });
  });
});
