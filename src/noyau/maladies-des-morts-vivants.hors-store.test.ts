/** Un Mort-vivant n'attrape pas les maladies du commun, par la donnée du dépôt, sous chaque cœur de règles. Lustria 69 l.70 ; MyEdO/game#8124 */
import { expect, it } from 'vitest';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { contractionSansObjet } from '../engine/disease';
import { catalogueDuBanc, catalogueDuJeu5e } from './banc.testkit';

it.each([['4e', catalogueDuBanc()], ['5e', catalogueDuJeu5e()]])('un Mort-vivant ne prend pas d’infection, un vivant si, en %s', (_, cat) => {
  const touche = (traits: { id: string }[]) => contractionSansObjet(combattantDeTest({ id: 'c', camp: 'ennemis', label: 'C', traits }), 'infection-mineure', cat) === null;
  expect([touche([{ id: 'mort-vivant' }]), touche([])]).toEqual([false, true]);
});
