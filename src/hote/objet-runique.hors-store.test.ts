/** La fiche d'un objet possédé montre ses runes, chacune à sa date de gravure, sans dire le défaut caché ; un objet non
 *  identifié n'en montre aucune. DPG 33 l.9, l.51 ; MyEdO/game#7464 */
import { expect, it } from 'vitest';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById } from '../engine/items';
import type { ItemInstance } from '../engine/types';
import { ouvrirLeBanc } from '../noyau/banc.testkit';
import { jourImperial, toDate } from '../noyau/index';
import { zonesDeLEcran } from './ecran';
import { fenetreADessiner } from './gestes';
import { projeter } from './projection';

it('une ligne par rune, datée ou ancienne ; rien d’un objet non identifié', () => {
  const runes = [{ id: 'rune-de-decoupe', rune: { le: 5000, defaut: 'latent' as const } }, { id: 'rune-de-decoupe' }];
  const objet = (champs: Partial<ItemInstance>): ItemInstance => ({ ...itemFromTrappingById('epee', idsDeTest)!, qualities: runes, ...champs });
  const items = [objet({}), objet({ identified: false })];
  const s = ouvrirLeBanc({ etat: { party: [combattantDeTest({ id: 'h', kind: 'heros', items })], screen: 'campaign' } }).getState();
  const p = projeter(s, 0, 0, { autres: 0, offres: 0, cibles: 0, gestes: 0, entites: 0 });
  const lignes = items.map((i) => zonesDeLEcran(s, p, fenetreADessiner(s), { fiche: { porteur: 'h', objet: i.uid } }, null, [])['fiche.objet'][0].elements.filter((e) => e.id.startsWith('rune/')));
  expect(lignes.map((l) => l.map((e) => (e.type === 'puce' ? [e.libelle, e.valeur] : e.type)))).toEqual([[['Rune de découpe', jourImperial(toDate(5000))], ['Rune de découpe', 'gravée jadis']], []]);
  expect(JSON.stringify(lignes)).not.toMatch(/latent|défaut/);
});
