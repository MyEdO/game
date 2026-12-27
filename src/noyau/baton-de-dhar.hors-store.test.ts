/** L'Exposition quotidienne du bâton qui attire Dhar. VDM 12 l.50 ; ADE II 04 l.430-432 ; MyEdO/game#741 */
import { beforeEach, describe, expect, it } from 'vitest';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { MINUTES_PER_DAY } from '../engine/clock';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById, recomputeLoadout } from '../engine/items';
import { DOMAINE_A, DOMAINE_B } from '../engine/ventsDeTest.testkit';
import { ouvrirLeBanc, type Banc } from './banc.testkit';

const LIVRE = { book: 'livre-de-base', page: 1 } as const;
const BATON = 'baton-de-test';
const NOIR = { ...DOMAINE_B, id: 'domaine-noir-de-test' };
const CAT = catalogueAvec({
  'domains.json': [DOMAINE_A, NOIR],
  'trappings.json': [{
    id: BATON, type: 'trappings', accord: 'masculin', availability: null, price: null, label: 'Bâton de test', categorie: 'melee', subType: null, hands: 2, enc: 2, reach: 'Longue',
    damage: { plusBF: true, flat: 4 }, specsSource: 'arcaneDomains', qualities: [], source: LIVRE,
    effects: [{ trigger: 'onHorloge', tousLes: { jours: 1 }, on: 'soi', flow: { kind: 'si', condition: { kind: 'domaineDeLObjet', parmi: [NOIR.id] }, alors: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'corruptionExposure', level: 'mineure', nature: 'physique' }] } } } }] as never,
  }],
});

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc({ catalogue: CAT }); });

const expositions = (spec: string, jours: number) => {
  const baton = { ...itemFromTrappingById(BATON, idsDeTest, undefined, undefined, CAT)!, spec };
  const h = combattantDeTest({ id: 'porteur', kind: 'heros', items: [baton], loadouts: [{ id: 'l', main: baton.uid }], activeLoadoutId: 'l' });
  recomputeLoadout(h, CAT);
  banc.setState({ party: [h], gameTime: 8 * 60, battle: null, pendingCascade: null, pendingCorruption: null, corruptionQueue: [] });
  return Array.from({ length: jours }).flatMap(() => {
    banc.getState().avancerLHorloge(MINUTES_PER_DAY);
    const { pendingCorruption, corruptionQueue } = banc.getState();
    banc.setState({ pendingCorruption: null, corruptionQueue: [] });
    return [...(pendingCorruption ? [pendingCorruption] : []), ...corruptionQueue].map((p) => p.level);
  });
};

describe('bâton qui attire Dhar', () => {
  it('ouvre un Test d’Exposition Mineure par jour porté', () => {
    expect(expositions(NOIR.id, 1)).toEqual(['mineure']);
    expect(expositions(NOIR.id, 2)).toEqual(['mineure', 'mineure']);
  });
  it('un bâton d’un autre Domaine n’expose pas', () => {
    expect(expositions(DOMAINE_A.id, 1)).toEqual([]);
  });
});
