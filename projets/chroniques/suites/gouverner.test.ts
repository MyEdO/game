// @vitest-environment jsdom
/** L'écran « Gouverner une ville » à la partie joueur : la plaque du lieu l'ouvre, un élu y vote, pèse sur une voix, se présente et propose ;
 *  son retour rend le lieu. MyEdO/game#7769 */
import { afterEach, expect, it } from 'vitest';
import { partieJoueurA } from '../../../hotes/pions/joueurDeCampagne.testkit';
import { poserLEcranDeJsdom } from '../../../hotes/pions/ecranDeJsdom.testkit';
import { stockageEnMemoire } from '../../../src/lib/stockage.testkit';
import { demarrer } from '../page';

poserLEcranDeJsdom();
afterEach(() => document.body.replaceChildren());
const SAUVEGARDE = 'wfrp4.save.chroniques-joueur.auto';
const JOUR = 1440;

it('à Kemperbad, sans siège le groupe lit et brigue ; élu, il vote et propose, puis revient au lieu', () => {
  const stockage = stockageEnMemoire();
  const { page, $, clic } = partieJoueurA(demarrer, 'Kemperbad', stockage);
  clic('[data-jeu*="recruterLeHeros"]:enabled');
  clic('[data-geste=commencer]:enabled');
  $('[data-page-du-lieu=gouverner]')!.click();
  expect($('[data-piece=page]')?.textContent).toContain('Kemperbad');
  $('[data-piece=retour]')!.click();
  expect($('.lieu-ouvert')).toBeTruthy();
  page.remove();

  const save = JSON.parse(stockage.getItem(SAUVEGARDE)!);
  const { party, villes } = save.data;
  save.data.villes = { ...villes, kemperbad: { caisse: 90000, tenus: { artisans: [{ id: party[0].id }] }, affaires: { 'caisse-pleine': { echeance: save.gameTime + 6 * JOUR } } } };
  stockage.setItem(SAUVEGARDE, JSON.stringify(save));
  const reprise = document.createElement('main');
  document.body.append(reprise);
  demarrer(reprise, stockage);
  const lu = (sel: string) => reprise.querySelector(sel)?.textContent ?? '';
  const presser = (sel: string) => {
    const e = reprise.querySelector<HTMLElement>(sel);
    expect(e, `${sel} — ${lu('[data-piece=page]')}`).toBeTruthy();
    e!.click();
  };
  Array.from(reprise.querySelectorAll('button')).find((b) => b.textContent?.includes('Continuer'))!.click();
  presser('[data-page-du-lieu=gouverner]');
  presser('[data-commerce-voie=renforcer-le-guet]');
  presser('[data-piece=page] [data-jeu*="voterAuConseil"]:enabled');
  expect(reprise.querySelector('[data-piece=page] [data-jeu*="voterAuConseil"]:enabled'), 'sa voix est dite').toBeNull();
  presser('[data-commerce-service=ville]');
  presser('[data-piece=page] [data-jeu*="proposerUneAffaire"]:enabled');
  presser('[data-commerce-service=affaires]');
  expect(reprise.querySelectorAll('[data-commerce-choisi^="affaire/"]').length).toBe(2);
  presser('[data-commerce-service=voix]');
  expect(reprise.querySelector('[data-place="page/corps-sans-pied"]'), 'les cinq façons tiennent dans la page').toBeTruthy();
  presser('[data-commerce-voie=charme]');
  presser('[data-piece=page] [data-jeu*="peserSurUneVoix"]:enabled');
  for (const geste of ['jetLancer', 'jetValider']) presser(`[data-jeu*="${geste}"]:enabled`);
  expect(lu('[data-piece=page]'), 'le jet clos, le conseil se retrouve à ses voix').toContain('Convaincre');
  presser('[data-piece=retour]');
  expect(reprise.querySelector('.lieu-ouvert')).toBeTruthy();
}, 60000);
