/** Qui doit toucher sa cible, d'où et à quel Test (`sortDeContact.ts`). LDB 46 l.108 ; VDM 10 l.103 ; CRB 070 l.35-37 */
import { describe, expect, it } from 'vitest';
import { catalogueDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { combattantDeTest } from './combattantDeTest.testkit';
import { porteeDuContact, testDuContact, type SortDeContact } from './sortDeContact';

const regle = (contactDeLAllie: boolean) => catalogueDeTest({
  'regles.json': [{ id: 'sort-de-contact', type: 'regles', label: 'Contact', maison: 'Règle de test.', contactDeLAllie } as never],
  'etats.json': [{ id: 'inconscient', type: 'etats', label: 'Inconscient', source: { book: 'livre-de-base', page: 1 }, desc: '', capabilities: { outOfAction: true, incapacitating: true } } as never],
});
const ALLIE_TOUCHE = regle(true);
const ALLIE_ACQUIS = regle(false);
const L = combattantDeTest({ id: 'l', camp: 'groupe' });
const allie = combattantDeTest({ id: 'a', camp: 'groupe' });
const ennemi = combattantDeTest({ id: 'e', camp: 'ennemis' });
const contact: SortDeContact = { range: { kind: 'touch' }, target: { kind: 'count', n: 1 }, famille: 'arcane' };

describe('testDuContact', () => {
  it.each([
    ['l’adversaire', ennemi, contact, ALLIE_TOUCHE, 'oppose'],
    ['l’allié que la règle veut touché', allie, contact, ALLIE_TOUCHE, 'simple'],
    ['l’allié que la règle laisse', allie, contact, ALLIE_ACQUIS, undefined],
    ['l’allié d’un Miracle', allie, { ...contact, famille: 'invocation' }, ALLIE_TOUCHE, undefined],
    ['le lanceur lui-même', L, contact, ALLIE_TOUCHE, undefined],
    ['la cible d’un Sort à distance', ennemi, { ...contact, range: { kind: 'distance', value: 6, unite: 'm' } }, ALLIE_TOUCHE, undefined],
  ] as const)('%s', (_nom, cible, spell, cat, attendu) => {
    expect(testDuContact(L, cible, spell as SortDeContact, cat)).toBe(attendu);
  });
});

describe('porteeDuContact', () => {
  it('sans arme qui le prolonge, celle de la main', () => {
    expect(porteeDuContact(L, contact, 2)).toBe(1);
  });
});
