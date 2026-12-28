/**
 * LE RAGOT SELON LA TAILLE DU LIEU (règle `ragot-selon-la-taille`, MyEdO/game#5480 lot E-b) : la règle posée, le Test
 * d'une Activité qui lit la Taille du lieu (`tailleDuLieu`) la reçoit, figée, du lieu du groupe ; sans la règle ou sans
 * Taille au lieu, le modificateur ne s'applique pas. Lustria 88 l.9 ; LDB 23 l.118
 */
import { describe, expect, it } from 'vitest';
import { colonieDeBanc, EXPERT, REGLE_TAILLE } from './colonie-lustrienne.testkit';
import { pratiquer } from './interlude.testkit';
import { testOuvert } from './testDeScene.testkit';

/** Les modificateurs du Test d'expert pratiqué au comptoir de Taille `taille`, la règle posée quand `regle`. */
function mods(taille: number | undefined, regle: boolean) {
  const banc = colonieDeBanc({ taille, regles: { [REGLE_TAILLE]: regle }, interlude: true });
  pratiquer(banc.getState, 'colon', EXPERT);
  const test = testOuvert(banc.getState());
  return test && (test.mods ?? []).map((m) => m.value);
}

describe('Ragot selon la Taille du lieu (Lustria 88 l.9)', () => {
  it('module le Test de (Taille − 2) × 10, la règle posée', () => {
    expect([mods(4, true), mods(1, true)]).toEqual([[20], [-10]]);
  });

  it('ne module rien sans la règle, ni sans Taille au lieu', () => {
    expect([mods(4, false), mods(undefined, true)]).toEqual([[], []]);
  });
});
