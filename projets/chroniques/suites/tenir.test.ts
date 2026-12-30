// @vitest-environment jsdom
/** L'écran « Tenir un lieu » à la partie joueur : la plaque du lieu l'ouvre, un ordre s'y joue, son retour rend le lieu. MyEdO/game#7672 */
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
  $('[data-page-du-lieu=tenir]')!.click();
  expect($('[data-piece=page] .note.refus')?.textContent).toContain('ne commandent pas');
  $('[data-piece=retour]')!.click();
  expect($('.lieu-ouvert')).toBeTruthy();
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
  presser('[data-page-du-lieu=tenir]');
  const nombre = (sel: string) => Number(reprise.querySelector(`[data-commerce-choisi^="${sel}"] .nombre`)?.textContent);
  const avant = nombre('poste/garnison/');
  presser('[data-piece=page] .combien [data-jeu]:last-of-type');
  presser('[data-piece=page] [data-jeu*="affecterDesHommes"]:enabled');
  expect([nombre('poste/garnison/'), nombre('rangs/')]).toEqual([avant - 2, 2]);
  presser('[data-commerce-service=chefs]');
  presser('[data-jeu*="quitterLeCommandement"]:enabled');
  expect(reprise.querySelector('[data-jeu*="prendreLePoste"]')).toBeTruthy();
  presser('[data-piece=retour] button, button[data-piece=retour], [data-piece=retour]');
  expect(reprise.querySelector('.lieu-ouvert')).toBeTruthy();
}, 60000);

it('seigneur d’Eilhart, bourg ouvert, le groupe y ordonne une palissade, la paie, et suit son chantier ; le lieu d’un autre montre ce qu’il a bâti (MyEdO/game#6075)', () => {
  const stockage = stockageEnMemoire();
  const { page, $, clic } = partieJoueurA({ demarrer, partie }, 'Eilhart', stockage);
  recruterUnPretire(page);
  clic('[data-geste=commencer]:enabled');
  $('[data-page-du-lieu=tenir]')!.click();
  $('[data-commerce-service=constructions]')!.click();
  expect($('[data-piece=page]')?.textContent, 'celui d’un autre se lit').toContain('Constructions');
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
    expect(e, `${sel} — ${lu('[data-piece=page]')}`).toBeTruthy();
    e!.click();
  };
  Array.from(reprise.querySelectorAll('button')).find((b) => b.textContent?.includes('Continuer'))!.click();
  presser('[data-page-du-lieu=tenir]');
  presser('[data-commerce-service=constructions]');
  presser('[data-commerce-choisi="sert/defense"]');
  presser('[data-commerce-voie=fortification]');
  expect(lu('[data-piece=page]')).toContain('enceinte');
  presser('[data-piece=page] [data-jeu*="faireBatir"]:enabled');
  expect(lu('.commerce'), 'le chantier est ouvert').toContain('Avancement');
  expect(reprise.querySelector('[data-piece=page] [data-jeu*="faireBatir"]:enabled'), 'un chantier à la fois').toBeNull();
}, 60000);
