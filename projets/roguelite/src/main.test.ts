// @vitest-environment jsdom
/** Le premier lancement de Grisefosse : le choix des règles avant toute partie écrite, puis « Recommencer ». MyEdO/game#7000 */
import { beforeAll, describe, expect, it } from 'vitest';
import { demarrer } from './main';
import { charger, CLE_DE_LA_SAUVEGARDE } from './sauvegarde';

const carton = () => document.querySelector('.carton');
const regles = () => [...document.querySelectorAll<HTMLElement>('.carton [data-a="reset"][data-k]')].map((b) => [b.dataset.k, b.classList.contains('armee')]);
const presser = (selecteur: string) => document.querySelector<HTMLElement>(selecteur)!.click();

describe('le premier lancement de Grisefosse', () => {
  beforeAll(() => {
    localStorage.clear();
    document.body.innerHTML = '<main id="jeu" data-theme="aventure"></main>';
    demarrer();
  });

  it('sans partie gardée, le carton des règles s’ouvre, la 5e tenue, sans « Garder ma partie » ; Échap ne le ferme pas, et rien n’est écrit', () => {
    expect(regles()).toEqual([['4e', false], ['5e', true]]);
    expect(carton()!.querySelector('[data-a="fermer"]')).toBeNull();
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(carton()).not.toBeNull();
    expect(localStorage.getItem(CLE_DE_LA_SAUVEGARDE)).toBeNull();
  });

  it('la 4e pressée se tient sans rien écrire ; « Commencer » ouvre la partie sous la 4e et l’écrit', () => {
    presser('.carton [data-a="reset"][data-k="4e"]');
    expect(regles()).toEqual([['4e', true], ['5e', false]]);
    expect(localStorage.getItem(CLE_DE_LA_SAUVEGARDE)).toBeNull();
    presser('.carton [data-a="reset-ok"]');
    expect(carton()).toBeNull();
    expect(charger()?.etat.catalogue.composition.coeur).toBe('4e');
  });

  it('« Recommencer » des réglages d’une partie gardée offre de la garder, la 4e de la partie tenue', () => {
    presser('[data-a="reglages"]');
    presser('.pause [data-geste="reset"]');
    expect(regles()).toEqual([['4e', true], ['5e', false]]);
    expect(carton()!.querySelector('[data-a="fermer"]')).not.toBeNull();
  });
});
