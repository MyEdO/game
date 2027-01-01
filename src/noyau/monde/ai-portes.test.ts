import { describe, expect, it } from 'vitest';
import { elanFixe } from '../../engine/elan.testkit';
import { blessuresDeBase, blessuresSurLeProfil } from '../../engine/combattantDeTest.testkit';
import type { Combatant, Weapon } from '../../engine/types';
import { chooseEnemyAction } from './ai';
import type { EnemyTurnInput } from './ai/contrat';
import { type Scene } from './scene';
import { setDoorOpen } from './gestesDePorte';
import { emptyScene } from './sceneNeuve';

/**
 * Les portes de l'IA sur une carte à cases (#7605) : sans route vers aucun adversaire, elle va à la première porte fermée
 * qui la barre et l'ouvre par le verbe du joueur (`actionnerLaPorte`).
 */
const EPEE: Weapon = { label: 'Épée', type: 'melee', damage: { plusBF: true, flat: 4 }, qualities: [] };
const ARC: Weapon = { label: 'Arc', type: 'distance', range: 60, damage: { plusBF: false, flat: 4 }, qualities: [] };

/** Une pièce (x 0 à 3) et une cour (x 4 à 7), un mur entre elles, percé d'une porte fermée en (3,1). */
function pieceEtCour(over: Partial<Scene> = {}): Scene {
  return {
    ...emptyScene('scene-test', 8, 3),
    effectZones: [{ id: 'piece', label: 'Pièce', presentation: 'interior', area: { kind: 'rect', x: 0, y: 0, w: 4, h: 3 } }],
    walls: [{ x: 3, y: 0, side: 'E' }, { x: 3, y: 1, side: 'E', door: true, closed: true }, { x: 3, y: 2, side: 'E' }],
    ...over,
  };
}

const C = (camp: 'groupe' | 'ennemis', x: number, over: Partial<Combatant> = {}): Combatant => blessuresSurLeProfil({
  id: camp, label: camp, camp, pos: { x, y: 1 }, wounds: blessuresDeBase(10), weapons: [EPEE], characteristics: {} as never,
  advantage: elanFixe(0), conditions: [], armour: {} as never, skills: [], talents: [], movement: 4, ...over,
}) as Combatant;

const decider = (enemy: Combatant, heroX: number, scene = pieceEtCour(), over: Partial<EnemyTurnInput> = {}) =>
  chooseEnemyAction({ enemy, heroes: [C('groupe', heroX)], scene, env: { blocked: new Set() }, movement: 4, manoeuvresSurSoiOffertes: [], spells: [], perceived: () => new Set(), ...over });

describe('une porte fermée barre seule la route', () => {
  it('il va à la case de la porte, du dedans comme du dehors', () => {
    expect(decider(C('ennemis', 0), 6)).toEqual({ kind: 'deplacement', to: { x: 3, y: 1 }, thenTargetId: 'groupe' });
    expect(decider(C('ennemis', 7), 1)).toEqual({ kind: 'deplacement', to: { x: 4, y: 1 }, thenTargetId: 'groupe' });
  });

  it('à sa case, il l’ouvre, sans rien percevoir derrière ou en voyant sa cible, même son Mouvement épuisé', () => {
    const ouvrir = { kind: 'ouvrirLaPorte', porte: '0:3,1:E:piece:exterior', thenTargetId: 'groupe' };
    expect(decider(C('ennemis', 3), 6)).toEqual(ouvrir);
    expect(decider(C('ennemis', 3), 6, undefined, { perceived: undefined })).toEqual(ouvrir);
    expect(decider(C('ennemis', 3), 6, undefined, { movement: 0 })).toEqual(ouvrir);
  });

  it('il laisse fermée la porte d’un placard, à sa case, et va à celle qui mène à l’adversaire', () => {
    const { effectZones, walls } = pieceEtCour();
    const scene = pieceEtCour({
      effectZones: [{ ...effectZones![0], area: { kind: 'rect', x: 1, y: 0, w: 3, h: 3 } }, { ...effectZones![0], id: 'placard', area: { kind: 'rect', x: 0, y: 0, w: 1, h: 3 } }],
      walls: [...walls!, ...walls!.map((w) => ({ ...w, x: 0 }))],
    });
    expect(decider(C('ennemis', 1), 6, scene)).toEqual({ kind: 'deplacement', to: { x: 3, y: 1 }, thenTargetId: 'groupe' });
  });

  it('un archer l’ouvre aussi', () => {
    expect(decider(C('ennemis', 3, { weapons: [ARC] }), 6).kind).toBe('ouvrirLaPorte');
  });
});

describe('une porte reste un mur', () => {
  it('quand le joueur ne peut pas l’actionner', () => {
    expect(decider(C('ennemis', 3), 6, pieceEtCour({ effectZones: [] }))).toEqual({ kind: 'fin' });
  });

  it('pour une bête', () => {
    expect(decider(C('ennemis', 3, { traits: [{ id: 'bestial' }] }), 6)).toEqual({ kind: 'fin' });
  });

  it('quand une route mène déjà à l’adversaire : il la prend, la porte fermée', () => {
    const scene = pieceEtCour({ walls: pieceEtCour().walls!.slice(0, 2) });
    expect(decider(C('ennemis', 3), 6, scene)).toMatchObject({ kind: 'deplacement', to: { y: expect.any(Number) } });
    expect(decider(C('ennemis', 3), 6, setDoorOpen(pieceEtCour(), 3, 1, 'E', 0, true))).toMatchObject({ kind: 'deplacement' });
  });
});
