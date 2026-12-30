/** Le premier évité du jour se rouvre au changement de jour, pas avant. ADE II 21 l.483, l.501 */
import { expect, it } from 'vitest';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { ouvrirLeBanc } from './banc.testkit';

it('le compte du jour se vide au passage de minuit', () => {
  const h = combattantDeTest({ id: 'h', label: 'Hans', camp: 'groupe', premiersDuJour: ['etat:extenue'] });
  const banc = ouvrirLeBanc({ etat: { party: [h], gameTime: 22 * 60 } });
  banc.getState().avancerLHorloge(60);
  expect(banc.getState().party[0].premiersDuJour).toEqual(['etat:extenue']);
  banc.getState().avancerLHorloge(120);
  expect(banc.getState().party[0].premiersDuJour).toBeUndefined();
});
