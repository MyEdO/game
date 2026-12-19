// @vitest-environment jsdom
/** La page d'un jeu de campagne entre dans une ville à plan et en sort (MyEdO/game#4277) : un clic sur le symbole de la
 *  ville demande à la partie sa carte au cadre de la ville (`{ cadre }`), que la page montre au rendu, ses lieux et le
 *  geste qui en sort ; ce geste la ramène à la carte du monde. Fixture : le paquet d'Ubersreik, le Bastion et la Wandiene
 *  réunis dans une ville à plan. Sans `Worker` (jsdom), la partie se sert sur-le-champ. */
import { describe, expect, it } from 'vitest';
import { poserLEcranDeJsdom } from '../../../hotes/pions/ecranDeJsdom.testkit';
import { pageDeCampagne } from '../../../hotes/pions/pageDeCampagne';
import { partieDeCampagne } from '../../../src/hote/partieDeCampagne';
import { campagneDuPaquet } from '../../../src/noyau';
import { contenu } from '../contenu';
import ubersreikProjet from '../ubersreik-projet.json';

const DANS_LA_VILLE = new Set(['bastion', 'wandiene']);
const paquet = structuredClone(ubersreikProjet);
paquet.worldMap = {
  ...paquet.worldMap,
  regions: [{ id: 'haute-ville', label: 'La Haute Ville', plan: { pos: { x: 50, y: 20 } } }],
  places: paquet.worldMap.places.map((l) => (DANS_LA_VILLE.has(l.id) ? { ...l, region: { id: 'haute-ville' } } : l)),
} as typeof paquet.worldMap;
const campagne = campagneDuPaquet(paquet, 'ubersreik-projet.json');
const partie = partieDeCampagne(campagne, { ...contenu, campagnes: [campagne] });

const page = document.createElement('main');
/** Les lieux montrés, chacun une fois : le plan se dessine aussi dans la mini-carte. */
const lieux = () => [...new Set([...page.querySelectorAll<SVGGElement>('svg.carte-du-monde .lieu[data-lieu]')].map((g) => g.dataset.lieu!))];
const sortie = () => page.querySelector<HTMLElement>('[data-sortir]');

describe('la page d’un jeu de campagne entre dans une ville à plan et en sort (MyEdO/game#4277)', () => {
  poserLEcranDeJsdom();
  it('le symbole de la ville ouvre son plan, ses seuls lieux et le geste qui en sort ; ce geste rend la carte du monde', () => {
    document.body.replaceChildren(page);
    pageDeCampagne({ partie, titre: 'Ubersreik', adresse: import.meta.url })(page, null);
    expect([lieux().includes('haute-ville'), lieux().some((id) => DANS_LA_VILLE.has(id)), sortie()], 'la carte du monde, la ville en un symbole').toEqual([true, false, null]);
    page.querySelector('.lieu[data-entrer="haute-ville"] .prise')!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect([lieux().filter((id) => DANS_LA_VILLE.has(id)).sort(), lieux().includes('haute-ville'), sortie()?.textContent, sortie()?.dataset.sortir], 'le plan de la ville').toEqual([['bastion', 'wandiene'], false, 'Sortir de La Haute Ville', '']);
    sortie()!.click();
    expect([lieux().includes('haute-ville'), sortie()], 'de retour sur la carte du monde').toEqual([true, null]);
  }, 60_000);
});
