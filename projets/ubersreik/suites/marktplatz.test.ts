// @vitest-environment jsdom
/** Le pied de la scène à la Marktplatz, qui offre plus que le pied n'a de touches. MyEdO/game#7801 */
import { afterEach, expect, it } from 'vitest';
import { cliquer } from '../../../hotes/pions/ecranDeCombat.testkit';
import { poserLEcranDeJsdom } from '../../../hotes/pions/ecranDeJsdom.testkit';
import { joueurDeCampagne } from '../../../hotes/pions/joueurDeCampagne';
import { EN_SCENE, recruterUnPretire } from '../../../hotes/pions/joueurDeCampagne.testkit';
import { VIE_DE_LA_PAGE } from '../../../hotes/pions/page';
import { contenu } from '../contenu';
import { partie } from '../partie';

poserLEcranDeJsdom();
afterEach(() => document.body.replaceChildren());

it('ses établissements se rangent sous « Visiter » : on les ouvre, on en revient, on entre dans l’un d’eux', () => {
  const section = document.createElement('section');
  document.body.append(section);
  joueurDeCampagne(partie, contenu, null, () => {}, () => 1, [], VIE_DE_LA_PAGE).depuisLaCarte(section, 'marktplatz', 'La Marktplatz', () => {});
  const clic = (sel: string) => {
    const el = section.querySelector<HTMLElement>(sel);
    expect(el, sel).toBeTruthy();
    cliquer(el!);
  };
  const etablissements = () => section.querySelectorAll(`${EN_SCENE} [data-offre^="service/"]`).length;
  recruterUnPretire(section);
  clic('[data-geste=commencer]:enabled');
  expect(etablissements()).toBe(0);
  clic(`${EN_SCENE} [data-ouvrir=visite]`);
  expect(etablissements()).toBeGreaterThan(4);
  expect(section.querySelector(`${EN_SCENE} [data-noms]`), 'le pied ne porte plus qu’eux').toBeNull();
  clic(`${EN_SCENE} [data-touche=E]`);
  expect(etablissements(), 'revenu').toBe(0);
  clic(`${EN_SCENE} [data-ouvrir=visite]`);
  clic(`${EN_SCENE} [data-offre^="service/"]:not([aria-disabled=true])`);
  expect(section.querySelector('[data-jeu*="ecranDuLieu"]'), 'l’établissement parle').toBeTruthy();
});
