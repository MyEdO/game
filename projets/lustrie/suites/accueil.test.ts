// @vitest-environment jsdom
/** L'accueil de la colonie de Lustrie : le choix des règles avant la fondation. MyEdO/game#7000 */
import { afterEach, describe, expect, it } from 'vitest';
import { stockageEnMemoire } from '../../../src/lib/stockage.testkit';
import { demarrer } from '../page';
import { reprendre } from '../partie';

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
      const fondee = reprendre(stockage)!;
      try {
        expect(fondee.partie.etat().catalogue.composition.coeur).toBe(coeur);
      } finally { fondee.partie.fermer(); }
    },
  );

  it('le titre est le cartouche du kit : le nom, la fondation en sous-titre, le choix des règles à son bout, puis l’objectif', () => {
    document.body.innerHTML = '<main id="jeu" data-theme="gestion"></main>';
    demarrer(document.querySelector<HTMLElement>('#jeu')!, stockageEnMemoire(), 7);
    const titre = () => document.querySelector('.navigation-colonie > .cadre.de-titre')!;
    const textes = () => [titre().querySelector('.cartouche .n')!.textContent, titre().querySelector('.cartouche .sous-titre')!.textContent];
    expect(document.querySelector('.navigation-colonie h1'), 'aucun titre nu').toBeNull();
    expect(textes()).toEqual(['Lustrie', 'Fondation de la colonie']);
    expect(titre().querySelector('.cartouche .medaillon'), 'son médaillon').not.toBeNull();
    expect(titre().querySelectorAll('.fond > [data-primitive="choixDesRegles"] [data-colonie="coeur"]')).toHaveLength(2);
    expect(document.querySelector('.tableau-colonie [data-primitive="choixDesRegles"]'), 'plus au parchemin').toBeNull();
    expect(document.querySelector('.tableau-colonie [data-graine]'), 'la graine y reste').not.toBeNull();
    expect(document.querySelector('.tableau-colonie')!.textContent, 'la fondation dite une fois, au cartouche').not.toContain('Fondation de la colonie');
    presser('[data-colonie="fonder"]');
    expect(textes()[0]).toBe('Lustrie');
    expect(textes()[1], 'l’objectif de la semaine').not.toBe('Fondation de la colonie');
    expect(textes()[1]).not.toBe('');
    expect(titre().querySelector('[data-primitive="choixDesRegles"]'), 'le choix ne vaut qu’à la fondation').toBeNull();
    expect(document.querySelector('.navigation-colonie .glose'), 'aucune aide flottante sous le cartouche').toBeNull();
    expect(document.querySelector('.etape-comptoir .decision > .glose:first-child')!.textContent, 'l’aide en tête des décisions').not.toBe('');
    expect(document.querySelector('.navigation-colonie .coin-de-partie [popover]'), 'le menu de la partie').not.toBeNull();
  });
});
