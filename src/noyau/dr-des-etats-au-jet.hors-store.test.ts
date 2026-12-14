/** Le DR que les États du porteur imposent à un Test hors attaque et parade entre par la porte des jets, le pire des
 *  États seul. CRB 042 l.11, l.13 ; CRB 024 l.58-63 */
import { expect, it } from 'vitest';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { poserEtatAAuteur } from '../engine/conditions';
import { ouvrirLeBanc, JEU_DE_TEST_5E } from './banc.testkit';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { cibleDuTest, jeterLeDe } from '../engine/tests';
import { getTestPolicy } from '../engine/testPolicy';

const SOURCE = { book: 'core-rulebook-5e', page: 1 };
const etat = (id: string) => ({ id, type: 'etats', label: id, desc: id, marqueCouleur: '#606060', source: SOURCE, perStack: true,
  passive: [{ op: 'testMod', amount: -1, unite: 'dr' }] });
const cat = catalogueAvec({ 'etats.json': [etat('fourbu-de-fixture'), etat('etourdi-de-fixture')] } as never, JEU_DE_TEST_5E.composition);

it('deux États à −1 DR ôtent un DR au Test de Force, une fois', () => {
  const h = combattantDeTest({ id: 'temoin', kind: 'heros' });
  ouvrirLeBanc({ catalogue: cat }).setState({ battle: null, party: [h] });
  const policy = getTestPolicy(cat);
  const jet = () => jeterLeDe({ porteur: h.id, teste: { characteristic: 'force' } }, 42, cibleDuTest(50, 'intermediaire', 0, policy), undefined, policy, cat).sl;
  const avant = jet();
  poserEtatAAuteur(h, 'fourbu-de-fixture', 1, null, {}, undefined, cat);
  poserEtatAAuteur(h, 'etourdi-de-fixture', 1, null, {}, undefined, cat);
  expect(jet()).toBe(avant - 1);
});
