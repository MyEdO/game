// @vitest-environment jsdom
/** Les gestes de l'Atelier au clavier : une chose de la fiche se presse à l'Entrée comme à l'Espace, par le clic au clavier
 *  commun (`cliquerAuClavier`), et Échap ferme le dialogue, sinon quitte la fiche. MyEdO/game#7024, MyEdO/game#7945 */
import { afterEach, expect, it } from 'vitest';
import { brancherLesGestesDAtelier } from './gestesDAtelier';

afterEach(() => { document.body.innerHTML = ''; });

it('une chose de la fiche se regarde au clavier, une fois par touche, et son onglet se tourne ; Échap ferme le dialogue, sinon revient', () => {
  const racine = document.createElement('main');
  racine.innerHTML = '<div tabindex="0" role="button" data-jeu=\'{"fiche":{"porteur":"k","objet":"talent/costaud"}}\'>Costaud</div><button data-onglet-de-fiche="possessions">Possessions</button>';
  document.body.append(racine);
  const faits: unknown[] = [];
  let dialogue = false;
  const rien = () => undefined;
  brancherLesGestesDAtelier(racine, {
    saisir: (action) => { faits.push(action); }, fiche: rien, dialogueOuvert: () => dialogue, reserve: rien, importer: rien, erreur: rien,
    regarder: (jeu) => { faits.push(jeu); }, tourner: (onglet) => { faits.push(onglet); }, revenir: () => { faits.push('revenir'); },
  });
  const [chose, onglet] = racine.querySelectorAll<HTMLElement>('[data-jeu], [data-onglet-de-fiche]');
  const presser = (key: string) => chose.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
  presser('Enter');
  presser(' ');
  onglet.click();
  presser('Escape');
  dialogue = true;
  presser('Escape');
  const regardee = { fiche: { porteur: 'k', objet: 'talent/costaud' } };
  expect(faits).toEqual([regardee, regardee, 'possessions', 'revenir', 'fermerDialogue']);
});
