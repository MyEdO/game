/** La fiche d'un objet possédé montre ses runes, chacune à sa date de gravure, sans dire le défaut caché, et dit l'issue de celui qu'elle a révélé ; un objet non
 *  identifié n'en montre aucune. DPG 33 l.9, l.51 ; MyEdO/game#7464 */
import { expect, it } from 'vitest';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { objetInconnu } from '../engine/items/objetInconnu.testkit';
import type { ItemInstance } from '../engine/types';
import { ouvrirLeBanc } from '../noyau/banc.testkit';
import { jourImperial, toDate } from '../noyau/index';
import { zonesDeLEcran } from './ecran/ensemble';
import { fenetreADessiner } from './gestes';
import { projeter } from './projection';

/** Les lignes de rune de la fiche de chacun des `items`. */
function lignesDeRune(items: ItemInstance[]) {
  const s = ouvrirLeBanc({ etat: { party: [combattantDeTest({ id: 'h', camp: 'groupe', items })], screen: 'campaign' } }).getState();
  const p = projeter(s, 0, 0, { autres: 0, offres: 0, cibles: 0, gestes: 0, entites: 0 });
  return items.map((i) => zonesDeLEcran(s, p, fenetreADessiner(s), { fiche: { porteur: 'h', objet: i.uid } }, null, [])['fiche.objet'][0].elements.filter((e) => e.id.startsWith('rune/')));
}

it('une ligne par rune, datée ou ancienne ; rien d’un objet non identifié', () => {
  const runes = [{ id: 'rune-de-decoupe', rune: { le: 5000, defaut: 'latent' as const } }, { id: 'rune-de-decoupe' }];
  const objet = (champs: Partial<ItemInstance>): ItemInstance => ({ ...itemFromTrappingById('epee', idsDeTest)!, qualities: runes, ...champs });
  const items = [objet({}), objetInconnu(objet({}))];
  const lignes = lignesDeRune(items);
  expect(lignes.map((l) => l.map((e) => (e.type === 'puce' ? [e.libelle, e.valeur] : e.type)))).toEqual([[['Rune de découpe', jourImperial(toDate(5000))], ['Rune de découpe', 'gravée jadis']], []]);
  expect(JSON.stringify(lignes)).not.toMatch(/latent|défaut/);
});

it('le défaut révélé suit sa rune, avec son issue (DPG 33 l.51-60)', () => {
  const epee = { ...itemFromTrappingById('epee', idsDeTest)!, qualities: [{ id: 'rune-de-decoupe', rune: { le: 5000, defaut: 'ephemere' as const } }] };
  expect(lignesDeRune([epee])[0].map((e) => (e.type === 'ligne' ? e.texte : e.id))).toEqual(['rune/0', 'Défaut révélé, Rune de découpe : elle s’éteindra à la fin de l’aventure.']);
});
