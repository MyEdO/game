// @vitest-environment jsdom
/** L'accueil de la colonie de Lustrie : le choix des règles avant la fondation. MyEdO/game#7000 */
import { afterEach, describe, expect, it } from 'vitest';
import { stockageEnMemoire } from '../../../src/lib/stockage.testkit';
import { demarrer } from './lustrie';
import { reprendreLaColonie } from './noyau';

const regles = () => [...document.querySelectorAll<HTMLElement>('[data-colonie="coeur"]')].map((b) => [b.dataset.coeur, b.classList.contains('armee')]);
const presser = (selecteur: string) => document.querySelector<HTMLElement>(selecteur)!.click();

afterEach(() => { document.body.innerHTML = ''; });

describe('l’accueil de la colonie de Lustrie', () => {
  it.each([['4e', [['4e', true], ['5e', false]]], ['5e', [['4e', false], ['5e', true]]]] as const)(
    'les règles pressées à %s se tiennent, et la colonie se fonde sous elles',
    (coeur, tenues) => {
      document.body.innerHTML = '<main id="jeu" data-theme="aventure"></main>';
      const stockage = stockageEnMemoire();
      demarrer(document.querySelector<HTMLElement>('#jeu')!, stockage, 7);
      expect(regles(), 'la 5e du jeu tenue avant tout choix').toEqual([['4e', false], ['5e', true]]);
      presser(`[data-colonie="coeur"][data-coeur="${coeur}"]`);
      expect(regles()).toEqual(tenues);
      presser('[data-colonie="fonder"]');
      const fondee = reprendreLaColonie(stockage)!;
      try {
        expect(fondee.partie.etat().catalogue.composition.coeur).toBe(coeur);
      } finally { fondee.partie.fermer(); }
    },
  );
});
