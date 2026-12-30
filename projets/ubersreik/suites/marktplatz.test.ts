// @vitest-environment jsdom
/** Les établissements de la Marktplatz, au pied de la scène. MyEdO/game#7801 */
import { afterEach, expect, it } from 'vitest';
import type { MotsDesCommandes } from '../../../hotes/kit/commandes';
import { cliquer } from '../../../hotes/pions/ecranDeCombat.testkit';
import { poserLEcranDeJsdom } from '../../../hotes/pions/ecranDeJsdom.testkit';
import { joueurDeCampagne } from '../../../hotes/pions/joueurDeCampagne';
import { EN_SCENE, recruterUnPretire } from '../../../hotes/pions/joueurDeCampagne.testkit';
import { VIE_DE_LA_PAGE } from '../../../hotes/pions/page';
import { contenu } from '../contenu';
import { partie } from '../partie';

poserLEcranDeJsdom();
afterEach(() => document.body.replaceChildren());

/** La Marktplatz en scène, le pied à la `barre` que son projet déclare. */
function surLaMarktplatz(barre?: MotsDesCommandes['barre']) {
  const section = document.createElement('section');
  document.body.append(section);
  joueurDeCampagne(partie, contenu, null, () => {}, () => 1, [], VIE_DE_LA_PAGE, { barre }).depuisLaCarte(section, 'marktplatz', 'La Marktplatz', () => {});
  const clic = (sel: string) => {
    const el = section.querySelector<HTMLElement>(sel);
    expect(el, sel).toBeTruthy();
    cliquer(el!);
  };
  recruterUnPretire(section);
  clic('[data-geste=commencer]:enabled');
  const auPied = () => [...section.querySelectorAll(`${EN_SCENE} .gs-barre > :is(.gs-icone, details)`)].map((el) => (el.querySelector('summary') ?? el).textContent!.trim());
  return { section, clic, auPied };
}
const OUVERT = `${EN_SCENE} .gs-tiroir[open]`;

it('le pied montre les icônes que son projet déclare, dans l’ordre, puis « Menu » ; sans déclaration, « Menu » seul, qui offre tout', () => {
  expect(surLaMarktplatz(['interlude', 'carte']).auPied()).toEqual(['Rester une semaine', 'Carte', 'Menu']);
  const { section, auPied } = surLaMarktplatz();
  expect(auPied()).toEqual(['Menu']);
  for (const geste of ['[data-ouvrir=carte]', '[data-interlude]', '[data-tour]', '[data-offre^="service/"]', '[data-ouvrir=compagnie]', '[data-geste=menu]'])
    expect(section.querySelector(`${EN_SCENE} .gs-tiroir ${geste}`), geste).toBeTruthy();
});

it('ses établissements se rangent sous « Visiter » : il s’ouvre, se referme d’un clic au-dehors ou d’Échap, et l’on entre dans l’un d’eux', () => {
  const { section, clic, auPied } = surLaMarktplatz(['lieu']);
  expect(auPied()).toEqual(['Visiter', 'Menu']);
  const visiter = () => { section.querySelector<HTMLDetailsElement>(`${EN_SCENE} .gs-tiroir`)!.open = true; };
  visiter();
  clic(`${EN_SCENE} .gs-lieu h1`);
  expect(section.querySelector(OUVERT), 'un clic au-dehors').toBeNull();
  visiter();
  dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
  expect(section.querySelector(OUVERT), 'Échap').toBeNull();
  visiter();
  clic(`${OUVERT} [data-offre^="service/"]:not([aria-disabled=true])`);
  expect(section.querySelector('[data-jeu*="ecranDuLieu"]'), 'l’établissement parle').toBeTruthy();
});
