// @vitest-environment jsdom
/** La page « Gouverner » à la partie joueur : son outil l'ouvre, un élu y vote, pèse sur une voix, se présente et propose ;
 *  sa fermeture rend le lieu. MyEdO/game#7769 ; MyEdO/game#7801 */
import { afterEach, expect, it } from 'vitest';
import { partieJoueurA, recruterUnPretire } from '../../../hotes/pions/joueurDeCampagne.testkit';
import { poserLEcranDeJsdom } from '../../../hotes/pions/ecranDeJsdom.testkit';
import { stockageEnMemoire } from '../../../src/lib/stockage.testkit';
import { demarrer } from '../page';
import { partie } from '../partie';

poserLEcranDeJsdom();
afterEach(() => document.body.replaceChildren());
const SAUVEGARDE = 'wfrp4.save.chroniques-joueur.auto';
const JOUR = 1440;

it('à Kemperbad, sans siège le groupe lit et brigue ; élu, il vote et propose, puis revient au lieu', () => {
  const stockage = stockageEnMemoire();
  const { page, $, clic } = partieJoueurA({ demarrer, partie }, 'Kemperbad', stockage);
  recruterUnPretire(page);
  clic('[data-geste=commencer]:enabled');
  expect($('[data-domaine=gouverner]'), 'depuis la scène, un seul outil mène aux pages du domaine').toBeNull();
  $('[data-domaine=tenir]')!.click();
  $('[data-domaine=gouverner]')!.click();
  expect($('.gs-domaine')?.textContent).toContain('Kemperbad');
  $('.gs-domaine [data-touche="Échap"]')!.click();
  expect($('.gs-domaine')).toBeNull();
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
    expect(e, `${sel} — ${lu('.gs-domaine')}`).toBeTruthy();
    e!.click();
  };
  Array.from(reprise.querySelectorAll('button')).find((b) => b.textContent?.includes('Continuer'))!.click();
  presser('[data-domaine=tenir]');
  presser('[data-domaine=gouverner]');
  presser('[data-commerce-voie=renforcer-le-guet]');
  presser('.gs-domaine [data-jeu*="voterAuConseil"]');
  expect(reprise.querySelector('.gs-domaine [data-jeu*="voterAuConseil"]'), 'sa voix est dite').toBeNull();
  presser('[data-commerce-service=ville]');
  presser('.gs-domaine [data-jeu*="proposerUneAffaire"]');
  presser('[data-commerce-service=affaires]');
  expect(reprise.querySelectorAll('[data-commerce-choisi^="affaire/"]').length).toBe(2);
  presser('[data-commerce-service=voix]');
  expect(reprise.querySelectorAll('.gs-domaine .gs-panneau [data-commerce-voie]').length, 'les cinq façons').toBe(5);
  presser('[data-commerce-voie=charme]');
  presser('.gs-domaine [data-jeu*="peserSurUneVoix"]');
  for (const geste of ['jetLancer', 'jetValider']) presser(`[data-jeu*="${geste}"]:enabled`);
  expect(lu('.gs-domaine'), 'le jet clos, le conseil se retrouve à ses voix').toContain('Convaincre');
  presser('.gs-domaine [data-touche="Échap"]');
  expect(reprise.querySelector('.gs-domaine')).toBeNull();
}, 120_000);

it('un élu propose un chantier au conseil : la page dit ce qui se bâtirait, son prix, et son vote le décide (MyEdO/game#6075)', () => {
  const stockage = stockageEnMemoire();
  const { page, clic } = partieJoueurA({ demarrer, partie }, 'Kemperbad', stockage);
  recruterUnPretire(page);
  clic('[data-geste=commencer]:enabled');
  page.remove();
  const save = JSON.parse(stockage.getItem(SAUVEGARDE)!);
  save.data.villes = { ...save.data.villes, kemperbad: { caisse: 900_000, tenus: { artisans: [{ id: save.data.party[0].id }] } } };
  stockage.setItem(SAUVEGARDE, JSON.stringify(save));
  const reprise = document.createElement('main');
  document.body.append(reprise);
  demarrer(reprise, stockage);
  const lu = (sel: string) => reprise.querySelector(sel)?.textContent ?? '';
  const presser = (sel: string) => {
    const e = reprise.querySelector<HTMLElement>(sel);
    expect(e, `${sel} — ${lu('.gs-domaine')}`).toBeTruthy();
    e!.click();
  };
  Array.from(reprise.querySelectorAll('button')).find((b) => b.textContent?.includes('Continuer'))!.click();
  presser('[data-domaine=tenir]');
  presser('[data-domaine=gouverner]');
  presser('[data-commerce-service=ville]');
  presser('[data-commerce-choisi="regle/regler-les-chantiers"]');
  expect(lu('.gs-domaine .gs-panneau')).toContain('Aucun chantier');
  presser('[data-commerce-voie=batir-pour-la-defense]');
  expect(lu('[data-commerce-voie=batir-pour-la-defense]')).toMatch(/Coûte.+Chantier\s: Fortification, 20\sjours/u);
  presser('.gs-domaine [data-jeu*="proposerUneAffaire"]:enabled');
  presser('[data-commerce-service=affaires]');
  expect(lu('.gs-domaine')).toContain('Un chantier');
}, 120_000);
