// @vitest-environment jsdom
/** Les gestes de l'Atelier au clavier : un terme qui renvoie au catalogue s'y consulte à l'Entrée comme à l'Espace,
 *  par le clic au clavier commun (`cliquerAuClavier`). MyEdO/game#7024 */
import { expect, it } from 'vitest';
import { brancherLesGestesDAtelier } from './gestesDAtelier';

it('Entrée ou Espace sur un terme à renvoi le consulte au catalogue, une fois', () => {
  const racine = document.createElement('main');
  racine.innerHTML = '<p><span tabindex="0" role="button" data-renvoi="talents:costaud">Costaud</span></p>';
  document.body.append(racine);
  const consultes: string[][] = [];
  const rien = () => undefined;
  brancherLesGestesDAtelier(racine, document.createElement('div'), {
    saisir: rien, fiche: rien, consulter: (categorie, id) => consultes.push([categorie, id]), dialogueOuvert: () => false,
    options: rien, reserve: rien, poser: rien, importer: rien, convertir: rien, erreur: rien,
  });
  const terme = racine.querySelector('[data-renvoi]')!;
  for (const key of ['Enter', ' ']) terme.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
  expect(consultes).toEqual([['talents', 'costaud'], ['talents', 'costaud']]);
  racine.remove();
});
