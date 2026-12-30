/** L'Exposition quotidienne du bâton qui attire Dhar. VDM 73 l.13 ; ADE II 21 l.428-430 ; MyEdO/game#741 */
import { beforeEach, describe, expect, it } from 'vitest';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { MINUTES_PER_DAY } from '../engine/clock';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { recomputeLoadout } from '../engine/items/armesDuPorteur';
import { DOMAINE_A, DOMAINE_B } from '../engine/ventsDeTest.testkit';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { corruptionsDues } from './corruptionDue.testkit';

const LIVRE = { book: 'livre-de-base', page: 1 } as const;
const BATON = 'baton-de-test';
const NOIR = { ...DOMAINE_B, id: 'domaine-noir-de-test' };
const CAT = catalogueAvec({
  'domains.json': [DOMAINE_A, NOIR],
  'trappings.json': [{
    id: BATON, type: 'trappings', accord: 'masculin', availability: null, price: null, label: 'Bâton de test', categorie: 'melee', subType: null, hands: 2, enc: 2, reach: 'Longue',
    damage: { plusBF: true, flat: 4 }, specsSource: 'arcaneDomains', qualities: [], source: LIVRE,
    effects: [{ trigger: 'onHorloge', tousLes: { jours: 1 }, on: 'soi', flow: { kind: 'si', condition: { kind: 'domaineDeLObjet', parmi: [NOIR.id] }, alors: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'corruptionExposure', niveau: 'mineure', nature: 'physique' }] } } } }] as never,
  }],
});

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc({ catalogue: CAT }); });

const expositions = (spec: string, jours: number) => {
  const baton = { ...itemFromTrappingById(BATON, idsDeTest, undefined, undefined, CAT)!, spec };
  const h = combattantDeTest({ id: 'porteur', camp: 'groupe', items: [baton], loadouts: [{ id: 'l', main: baton.uid }], activeLoadoutId: 'l' });
  recomputeLoadout(h, CAT);
  banc.setState({ party: [h], gameTime: 8 * 60, battle: null, pendingCascade: null });
  return Array.from({ length: jours }).flatMap(() => {
    banc.getState().avancerLHorloge(MINUTES_PER_DAY);
    const dues = corruptionsDues(banc.getState());
    banc.setState({ pendingCascade: null, suspendedCascades: [] });
    return dues.map((p) => p.niveau);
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
