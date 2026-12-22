/** L'Exposition quotidienne du bâton qui attire Dhar. VDM 12 l.50 ; ADE II 04 l.430-432 ; MyEdO/game#741 */
import { beforeEach, describe, expect, it } from 'vitest';
import { createHero } from '../engine/character';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById, recomputeLoadout } from '../engine/items';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { runDailyUpkeep } from './upkeep';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

const expositions = (spec: string, jours: number) => {
  const h = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'Porteur', seed: 1 });
  const baton = { ...itemFromTrappingById('baton-enchante', idsDeTest)!, spec };
  h.items = [...(h.items ?? []), baton];
  h.loadouts = [{ id: 'l', main: baton.uid }] as typeof h.loadouts;
  h.activeLoadoutId = 'l';
  recomputeLoadout(h);
  banc.setState({ party: [h], lastUpkeepDay: 0, lastNightDay: -1, gameTime: jours * 24 * 60 + 8 * 60, battle: null, pendingCascade: null, pendingCorruption: null, corruptionQueue: [] });
  runDailyUpkeep(() => banc.getState(), (e) => banc.setState(e), { onDeferTest: () => {}, onContagion: () => {} });
  const { pendingCorruption, corruptionQueue } = banc.getState();
  return [...(pendingCorruption ? [pendingCorruption] : []), ...corruptionQueue].map((p) => p.level);
};

describe('bâton qui attire Dhar', () => {
  it('ouvre un Test d’Exposition Mineure par jour porté', () => {
    expect(expositions('necromancie', 1)).toEqual(['mineure']);
    expect(expositions('dhar', 2)).toEqual(['mineure', 'mineure']);
  });
  it('un bâton d’un Vent pur ou de Sorcellerie n’expose pas', () => {
    expect(expositions('feu', 1)).toEqual([]);
    expect(expositions('sorcellerie', 1)).toEqual([]);
  });
});
