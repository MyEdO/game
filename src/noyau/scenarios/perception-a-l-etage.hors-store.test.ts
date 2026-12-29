import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from '../banc.testkit';
import { heroDuDuel, ouvrirLeDuel } from '../combatDeTest.testkit';
import { avecRencontres } from '../monde/encounterAuthoring';
import { sceneDeScenarioPosee } from '../../scenes/fixtures/scenesPosees.testkit';
import { buildAiInput } from '../combat/vueIA';
import { chooseEnemyAction } from '../monde/ai';
import { consumeAiRanking, setAiTrace } from '../monde/ai/candidats';
import type { CustomStatblock } from '../../engine/statblock';
import type { Weapon } from '../../engine/types';

/**
 * #5864 : l'ennemi mené par l'IA perçoit un héros à la case réelle où il se tient, étage compris. Plan `pont-vitrine` :
 * tablier à l'étage 1 au-dessus du chemin (x 5-10, y 6-8).
 */
let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

const TIREUR: CustomStatblock = { type: 'statblock', label: 'Tireur', char: { 'capacite-de-tir': 40, B: 10 } };
const ARC = (): Weapon => ({ uid: 'arc', label: 'Arc', type: 'distance', damage: { plusBF: false, flat: 1 }, range: 30, qualities: [], loaded: true } as unknown as Weapon);

/** Le duel sur le pont, l'ennemi armé d'un arc, le héros posé sur le tablier et l'ennemi au sol. */
function duelAuPont(heros: { x: number; y: number; z: number }, ennemi: { x: number; y: number; z: number }) {
  const scene = avecRencontres(sceneDeScenarioPosee('pont-vitrine', banc.getState().catalogue), [{ id: 'enc-pont', enemies: [{ statblock: TIREUR, pos: { x: 1, y: 1 } }] }]);
  const { H, E, poser } = ouvrirLeDuel(banc, { scene, party: [heroDuDuel()] }, 'enc-pont');
  E.weapons = [ARC()];
  poser(H, heros);
  poser(E, ennemi);
  expect([H.pos?.z ?? 0, E.pos?.z ?? 0]).toEqual([heros.z, ennemi.z]);
  return { H, E };
}

describe('#5864 — l’IA perçoit un héros posé à l’étage', () => {
  it('sur le tablier, l’ennemi perçoit et vise le héros à sa case d’étage, dont le plancher cache le sol dessous', () => {
    const { H, E } = duelAuPont({ x: 10, y: 7, z: 1 }, { x: 5, y: 7, z: 1 });
    const input = buildAiInput(E, banc.getState);
    expect([input.perceived?.().has('10,7,1'), input.perceived?.().has('10,7,0')], 'la case du héros en vue, le sol dessous caché').toEqual([true, false]);
    expect(chooseEnemyAction(input)).toMatchObject({ kind: 'tir', targetId: H.id });
  });

  it('sous le tablier, l’ennemi ne perçoit pas le héros posé dessus', () => {
    const { H, E } = duelAuPont({ x: 9, y: 7, z: 1 }, { x: 7, y: 7, z: 0 });
    const input = buildAiInput(E, banc.getState);
    expect(input.perceived?.().has('9,7,0'), 'la case du sol sous le héros est en vue').toBe(true);
    setAiTrace(true);
    try {
      chooseEnemyAction(input);
      expect(consumeAiRanking().map((c) => c.targetId), 'aucune action classée ne vise le héros').not.toContain(H.id);
    } finally { setAiTrace(false); }
  });
});
