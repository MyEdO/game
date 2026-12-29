/** L'IA devant une zone qui blesse : elle la contourne, la traverse faute d'autre route si elle y survit, et n'y reste pas (#5042). LDB 48 l.286 */
import { describe, expect, it } from 'vitest';
import { catalogueDuBanc, ouvrirLeBanc, SANS_DEROUTE } from './banc.testkit';
import { heroFaceAUnEnnemi, reluDans } from './combatDeTest.testkit';
import { jouerLeTourDeLIA } from './ouvertureDuTour.testkit';
import { testScene } from '../scenes/test-fixture';
import type { Flow } from '../engine/flowCore';
import type { BattleZone } from './monde/zones';

const HAUTEUR = testScene().dimensions.h;
const brule = (amount: number): Flow => ({ kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'wounds', amount, ignoreTB: true, ignoreAP: true }] } });

/** Quatre tours de l'ennemi, en (8, 5), vers le héros, en (2, 5), des flammes en `x`, aux lignes `lignes`, qui ôtent `mal` au passage et à chaque Round. */
function quatreTours({ x, lignes, mal, enVue = true }: { x: number; lignes: readonly number[]; mal: number; enVue?: boolean }) {
  const banc = ouvrirLeBanc({ catalogue: catalogueDuBanc(SANS_DEROUTE) });
  const { H, E } = heroFaceAUnEnnemi(banc, testScene());
  reluDans(banc.getState, H).pos = { x: 2, y: 5 };
  const ennemi = reluDans(banc.getState, E);
  ennemi.pos = { x: 8, y: 5 };
  const depart = ennemi.wounds.current;
  const flammes: BattleZone = { label: 'Flammes', duration: { scale: 'permanent' }, tiles: lignes.map((y) => ({ x, y })), onCross: brule(mal), perRound: brule(mal), ...(enVue ? { rendu: { id: 'flamme' } } : {}) };
  banc.getState().battle!.zones = [flammes];
  const cases = Array.from({ length: 4 }, () => {
    jouerLeTourDeLIA(banc, H.id, E.id);
    return reluDans(banc.getState, E).pos!.x;
  });
  return { perdues: depart - reluDans(banc.getState, E).wounds.current, franchit: cases[3] < x, depart, cases };
}

describe('l’IA de mêlée devant une zone qui blesse', () => {
  const toutes = [...Array(HAUTEUR).keys()];
  it('elle la contourne', () => {
    expect(quatreTours({ x: 5, lignes: [3, 4, 5, 6, 7], mal: 5 })).toMatchObject({ perdues: 0, franchit: true });
  });
  it('sans autre route, elle la traverse si elle y survit, et ne s’y arrête pas', () => {
    expect(quatreTours({ x: 5, lignes: toutes, mal: 3 })).toMatchObject({ perdues: 3, franchit: true });
  });
  it('sans autre route, elle ne la traverse pas pour y mourir', () => {
    expect(quatreTours({ x: 5, lignes: toutes, mal: 99 })).toMatchObject({ perdues: 0, franchit: false });
  });
  it('elle en sort', () => {
    expect(quatreTours({ x: 8, lignes: [5], mal: 2 }).cases[0]).toBeLessThan(8);
  });
  it('témoin : celle qui ne se voit pas la prend', () => {
    expect(quatreTours({ x: 5, lignes: [3, 4, 5, 6, 7], mal: 5, enVue: false }).perdues).toBeGreaterThan(0);
  });
});
