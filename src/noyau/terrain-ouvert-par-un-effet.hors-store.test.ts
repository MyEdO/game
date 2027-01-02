/**
 * Un effet actif ouvre un terrain infranchissable comme un Trait : chemins, Mouvement et Tests hors de lui ; fini au milieu, son
 * porteur y est immergé. LDB 42 l.33 ; MDG 82 l.17 ; MSRC 53 l.7-9
 */
import { describe, expect, it } from 'vitest';
import { SANS_DEROUTE, catalogueDuBanc, ouvrirLeBanc, type Banc } from './banc.testkit';
import { etatDeTourNeuf } from './combat/tour';
import { type Scene } from './monde/scene';
import { moveEnv } from './monde/combatGeometry';
import { cheminsDuGroupe } from './monde/exploreNav';
import { reachable } from './monde/path';
import { placeCombatant } from './monde/spawn';
import { jouerLesFinsDEffet } from './combat/testsSubis';
import { offTerrainMoveCap, offTerrainTestDRLines, requiredTerrains } from '../engine/ops/passifs';
import { removeActiveEffects } from '../engine/conditions';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import type { ActiveEffect, Combatant } from '../engine/types';
import { emptyScene } from './monde/sceneNeuve';

const cat = catalogueDuProcessus();
/** Trois cases d'eau, de x = 4 à x = 6, sur toute la hauteur. */
const gue = (): Scene => {
  const vide = emptyScene('gue', 11, 3);
  return { ...vide, metresPerTile: 1, layers: [{ ...vide.layers[0], tiles: vide.layers[0].tiles.map((t, i) => (i % 11 >= 4 && i % 11 <= 6 ? 'eau' : t)) }] } as Scene;
};
const effet = (plus: object = {}): ActiveEffect => ({ label: 'Pas (fixture)', bonus: 0, duration: { scale: 'rounds', left: 2 }, passive: [{ op: 'offTerrainMod', terrain: { id: 'eau' }, ...plus }] }) as unknown as ActiveEffect;
const heros = (x: number, activeEffects: ActiveEffect[]): Combatant => combattantDeTest({ id: 'h', label: 'h', camp: 'groupe', pos: { x, y: 1 }, wounds: blessuresDeBase(20), activeEffects });
function banc(c: Combatant): Banc {
  const b = ouvrirLeBanc({ catalogue: catalogueDuBanc(SANS_DEROUTE), desFixes: true });
  b.setState({ mode: 'battle', scene: gue(), party: [c], battle: { ...etatDeTourNeuf(), combatants: [c], order: ['h'], baseOrder: ['h'], turn: 0, round: 1, log: [], over: null } });
  return b;
}
const finir = (b: Banc): Combatant => {
  const c = b.getState().battle!.combatants[0];
  jouerLesFinsDEffet(b.getState, b.setState, c, removeActiveEffects(c, () => true, [], b.getState().catalogue));
  return c;
};

describe('`offTerrainMod` porté par un effet actif', () => {
  it('ouvre l’eau aux chemins de son porteur, à lui seul', () => {
    const vers = (effets: ActiveEffect[]) => {
      const c = heros(3, effets), b = banc(c);
      return reachable(b.getState().scene!, c.pos!, 6, moveEnv(b.getState().scene, b.getState().battle!, c, cat)).has('7,1');
    };
    expect([vers([]), vers([effet()])]).toEqual([false, true]);
  });
  it('son Mouvement imposé et ses DR valent hors de son terrain, au nom de l’effet', () => {
    const c = heros(1, [effet({ mSet: 1, testDR: -2 })]);
    placeCombatant(c, gue(), c.pos!, cat);
    expect([requiredTerrains(c, cat), c.offTerrain, offTerrainMoveCap(c, cat), offTerrainTestDRLines(c, cat).map((l) => l.dr)]).toEqual([['eau'], true, 1, [-2]]);
    placeCombatant(c, gue(), { x: 5, y: 1 }, cat);
    expect([c.offTerrain, offTerrainMoveCap(c, cat), offTerrainTestDRLines(c, cat)]).toEqual([false, null, []]);
  });
  it('hors combat, il ouvre l’eau au groupe quand chacun de ses vivants le porte, au clic comme au pas', () => {
    const traverse = (...compagnons: Partial<Combatant>[]) => {
      const b = banc(heros(3, [effet()])), { getState } = b;
      b.setState({ battle: null, mode: 'exploration', partyPos: { x: 3, y: 1 }, party: [heros(3, [effet()]), ...compagnons.map((plus, i) => ({ ...heros(3, []), id: `c${i}`, ...plus }))] });
      const auClic = !!cheminsDuGroupe(getState().scene!, getState().partyPos, getState().party, cat).vers({ x: 7, y: 1 });
      getState().deplacerLeGroupe({ x: 4, y: 1 });
      return [auClic, getState().partyPos.x];
    };
    expect([traverse(), traverse({ activeEffects: [effet()] }), traverse({ dead: true }), traverse({})]).toEqual([[true, 4], [true, 4], [true, 4], [false, 3]]);
  });
  it('échu au milieu de l’eau, il immerge son porteur ; sur la rive, non', () => {
    const test = (x: number, ...autres: ActiveEffect[]) => {
      const b = banc(heros(x, [effet()]));
      if (autres.length) b.getState().battle!.combatants[0].traits = [{ id: 'aquatique' }] as never;
      finir(b);
      return b.getState().pendingCascade?.participants.map((s) => s.kind) ?? [];
    };
    expect([test(5), test(8), test(5, effet())]).toEqual([['expositionHydrique'], [], []]);
  });
});
