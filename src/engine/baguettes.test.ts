/** Un objet tenu en main principale qui multiplie la Portée et la Durée des Sorts (op passive `multiplieLesSorts`).
 *  ADE II 21 l.438-447 ; MyEdO/game#741 */
import { describe, expect, it } from 'vitest';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { combattantDeTest } from './combattantDeTest.testkit';
import { itemFromTrappingById } from './items/gabarit';
import { recomputeLoadout } from './items/armesDuPorteur';
import { idsDeTest } from './idsDeTest.testkit';
import { effectiveSpellRangeTiles, facteurDesSorts, formeDeLaZdE, porteeDeLaVisee, spellRangeTiles } from './magic';
import type { Combatant, ItemInstance } from './types';

const SOURCE = { book: 'livre-de-base', page: 1 } as const;
const objet = (id: string, axe: 'portee' | 'duree') => ({
  id, type: 'trappings', accord: 'feminin', availability: null, price: null, label: id, categorie: 'melee', subType: { id: 'base' }, enc: 0,
  damage: { plusBF: true, flat: 1 }, qualities: [], source: SOURCE, enMainPrincipale: true, passive: [{ op: 'multiplieLesSorts', axe, facteur: 2 }],
}) as never;
const CAT = catalogueAvec({ 'trappings.json': [objet('portee-de-test', 'portee'), objet('duree-de-test', 'duree')] });

const lanceur = (mains: { main?: string; secondaire?: string }): Combatant => {
  const objetDe = (id: string): ItemInstance => ({ ...itemFromTrappingById(id, idsDeTest, undefined, undefined, CAT)!, uid: id });
  const c = combattantDeTest({ id: 'l', camp: 'groupe', items: [objetDe('portee-de-test'), objetDe('duree-de-test')], loadouts: [mains] as Combatant['loadouts'] });
  recomputeLoadout(c, CAT);
  return c;
};
const SORT = { famille: 'mineure', range: { kind: 'distance', value: 12, unite: 'm' } } as const;
const LIGNE = { ...SORT, target: { kind: 'area', span: 'ligne-largeur', metres: 2 } } as const;
const portee = (c: Combatant, spell: Parameters<typeof spellRangeTiles>[0] = SORT) => spellRangeTiles(spell, c, 2, CAT);

describe('baguette tenue en main principale', () => {
  it('double la Portée initiale, donc chaque pas de Surincantation', () => {
    const c = lanceur({ main: 'portee-de-test' });
    expect([portee(c), effectiveSpellRangeTiles(SORT, c, 1, 2, CAT)]).toEqual([12, 24]);
  });
  it('allonge la ligne d’une zone d’effet qui court sur la Portée', () => {
    const longueur = (c: Combatant) => porteeDeLaVisee(formeDeLaZdE(LIGNE, c, { zone: 0, range: 0 }, 2, CAT), LIGNE, c, 0, 2, CAT);
    expect([longueur(lanceur({})), longueur(lanceur({ main: 'portee-de-test' }))]).toEqual([6, 12]);
  });
  it('ne fait rien rangée ou en main secondaire', () => {
    expect([portee(lanceur({})), portee(lanceur({ secondaire: 'portee-de-test' }))]).toEqual([6, 6]);
  });
  it('n’étend ni « Vous », ni Contact, ni une Prière', () => {
    const c = lanceur({ main: 'portee-de-test' });
    expect([portee(c, { range: { kind: 'self' } }), portee(c, { range: { kind: 'touch' } }), portee(c, { ...SORT, famille: 'invocation' })]).toEqual([0, 1, 6]);
  });
  it('multiplie la Durée sans toucher la Portée', () => {
    const c = lanceur({ main: 'duree-de-test' });
    expect([facteurDesSorts(c, SORT, 'duree', CAT), facteurDesSorts(c, SORT, 'portee', CAT), facteurDesSorts(lanceur({}), SORT, 'duree', CAT)]).toEqual([2, 1, 1]);
  });
});
