// @vitest-environment jsdom
/** La page « Tenir le lieu » à la partie joueur : son outil l'ouvre, un ordre s'y joue, sa fermeture rend le lieu. MyEdO/game#7672 ; MyEdO/game#7801 */
import { afterEach, expect, it } from 'vitest';
import { partieJoueurA, recruterUnPretire } from '../../../hotes/pions/joueurDeCampagne.testkit';
import { poserLEcranDeJsdom } from '../../../hotes/pions/ecranDeJsdom.testkit';
import { stockageEnMemoire } from '../../../src/lib/stockage.testkit';
import { demarrer } from '../page';

poserLEcranDeJsdom();
afterEach(() => document.body.replaceChildren());
const SAUVEGARDE = 'wfrp4.save.chroniques-joueur.auto';

it('le lieu d’un autre se lit ; chef de sa garnison, le groupe y lève des hommes, puis revient au lieu', () => {
  const stockage = stockageEnMemoire();
  const { page, $, clic } = partieJoueurA(demarrer, 'Grünburg', stockage);
  recruterUnPretire(page);
  clic('[data-geste=commencer]:enabled');
  $('[data-domaine=tenir]')!.click();
  expect($('.gs-domaine .gs-appel')?.textContent).toContain('ne commandent pas');
  $('.gs-domaine [data-touche="Échap"]')!.click();
  expect($('.gs-domaine')).toBeNull();
  page.remove();

  const save = JSON.parse(stockage.getItem(SAUVEGARDE)!);
  save.data.postesDesLieux = { grunburg: { chefs: { garnison: { id: 'sous-officier', heros: { id: save.data.party[0].id } } } } };
  stockage.setItem(SAUVEGARDE, JSON.stringify(save));
  const reprise = document.createElement('main');
  document.body.append(reprise);
  demarrer(reprise, stockage);
  const presser = (sel: string) => {
    const e = reprise.querySelector<HTMLElement>(sel);
    expect(e, sel).toBeTruthy();
    e!.click();
  };
  Array.from(reprise.querySelectorAll('button')).find((b) => b.textContent?.includes('Continuer'))!.click();
  presser('[data-domaine=tenir]');
  const nombre = (sel: string) => parseInt(reprise.querySelector(`[data-commerce-choisi^="${sel}"] > small`)?.textContent ?? '0', 10);
  const avant = nombre('poste/garnison/');
  const reglette = reprise.querySelector<HTMLInputElement>('.gs-combien input')!;
  reglette.value = '2';
  reglette.dispatchEvent(new Event('change', { bubbles: true }));
  presser('.gs-domaine .gs-appel[data-jeu*="affecterDesHommes"]');
  expect([nombre('poste/garnison/'), nombre('rangs/')]).toEqual([avant - 2, 2]);
  presser('[data-commerce-service=chefs]');
  presser('[data-jeu*="quitterLeCommandement"]');
  expect(reprise.querySelector('[data-jeu*="prendreLePoste"]')).toBeTruthy();
  presser('.gs-domaine [data-touche="Échap"]');
  expect(reprise.querySelector('.gs-domaine')).toBeNull();
}, 60000);
