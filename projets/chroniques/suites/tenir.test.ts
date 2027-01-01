// @vitest-environment jsdom
/** La page « Tenir le lieu » à la partie joueur : son outil l'ouvre, un ordre s'y joue, sa fermeture rend le lieu. MyEdO/game#7672 ; MyEdO/game#7801 */
import { afterEach, expect, it } from 'vitest';
import { partieJoueurA, recruterUnPretire } from '../../../hotes/pions/joueurDeCampagne.testkit';
import { poserLEcranDeJsdom } from '../../../hotes/pions/ecranDeJsdom.testkit';
import { stockageEnMemoire } from '../../../src/lib/stockage.testkit';
import { demarrer } from '../page';
import { partie } from '../partie';

poserLEcranDeJsdom();
afterEach(() => document.body.replaceChildren());
const SAUVEGARDE = 'wfrp4.save.chroniques-joueur.auto';

it('le lieu d’un autre se lit ; chef de sa garnison, le groupe y lève des hommes, puis revient au lieu', () => {
  const stockage = stockageEnMemoire();
  const { page, $, clic } = partieJoueurA({ demarrer, partie }, 'Grünburg', stockage);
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

it('seigneur d’Eilhart, bourg ouvert, le groupe y ordonne une palissade, la paie, et suit son chantier ; le lieu d’un autre montre ce qu’il a bâti (MyEdO/game#6075)', () => {
  const stockage = stockageEnMemoire();
  const { page, $, clic } = partieJoueurA({ demarrer, partie }, 'Eilhart', stockage);
  recruterUnPretire(page);
  clic('[data-geste=commencer]:enabled');
  $('[data-domaine=tenir]')!.click();
  $('[data-commerce-service=constructions]')!.click();
  expect($('.gs-domaine .gs-panneau h2')?.textContent, 'celui d’un autre se lit').toBe('Constructions');
  expect($('[data-jeu*="faireBatir"]')).toBeNull();
  page.remove();

  const save = JSON.parse(stockage.getItem(SAUVEGARDE)!);
  save.data.tenants = { ...save.data.tenants, eilhart: { compagnie: { id: save.data.compagnieDuGroupe } } };
  const bourse = save.data.party[0].items.find((i: { trappingId?: string }) => i.trappingId === 'bourse');
  bourse.money = { gold: 200, silver: 0, brass: 0 };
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
  presser('[data-commerce-service=constructions]');
  presser('[data-commerce-choisi="sert/defense"]');
  presser('[data-commerce-voie=fortification]');
  expect(lu('.gs-domaine .gs-panneau')).toContain('enceinte');
  presser('.gs-domaine .gs-appel[data-jeu*="faireBatir"]:enabled');
  expect(lu('.gs-assemblee'), 'le chantier est ouvert').toMatch(/Le chantierFortification.*Fini dans/u);
  expect(reprise.querySelector('.gs-domaine [data-jeu*="faireBatir"]:enabled'), 'un chantier à la fois').toBeNull();
}, 60000);
