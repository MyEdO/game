// @vitest-environment jsdom
/** Le paysage reste une sélection sans départ implicite. MyEdO/game#6502, #6503, #6508 */
import { expect, it } from 'vitest';
import type { DomaineEnVue } from '../../src/hote/domaines';
import { carteDeLaCote, panoramaDeLaColonie } from './cote';

const colonie: DomaineEnVue = {
  id: 'comptoir', nom: 'Le comptoir', ici: true, colonie: true, port: true, faits: [],
  etablissements: ['premiere', 'seconde'].map((id, i) => ({
    id, nom: 'Ferme', icone: 'marchand/grain', sorte: 'Ferme', vacant: i === 1, faits: [], entreprise: false,
  })),
};

it('les deux fermes homonymes ont chacune leur enseigne et seule la seconde est vacante', () => {
  const page = document.createElement('main');
  page.innerHTML = panoramaDeLaColonie(colonie, 'seconde');
  const boutons = page.querySelectorAll('button[data-batiment]');
  expect([...boutons].map((b) => [b.getAttribute('data-batiment'), b.getAttribute('aria-pressed'), b.textContent?.trim()]))
    .toEqual([['premiere', 'false', 'Ferme'], ['seconde', 'true', 'FermeVacante']]);
  expect(boutons[1].getAttribute('title')).toBe('Ferme · Vacante');
});

it('les positions du groupe et de la sélection sont indépendantes, un lieu caché n’a aucune route visible', () => {
  const page = document.createElement('main');
  const lieux = [
    { id: colonie.id, nom: colonie.nom, ici: true, x: .6, y: .52 },
    { id: 'ruines', nom: 'Sanctuaire <oublié>', ici: false, x: .2, y: .55 },
    { id: 'port', nom: 'Le port', ici: false, x: .67, y: .8 },
  ];
  const domaines = [colonie, { ...colonie, id: 'port', ici: false, colonie: false }];
  const route = { route: 'r', de: colonie.id, vers: 'ruines', depuisIci: true };
  const carte = carteDeLaCote({ lieux, routes: [route] }, domaines, 'ruines');
  expect(carteDeLaCote({ lieux, routes: [route, { ...route, vers: 'invisible' }] }, domaines, 'ruines')).toBe(carte);
  page.innerHTML = carte;
  expect([...page.querySelectorAll('button')].map((b) => [b.dataset.lieuCotier, b.dataset.genre]))
    .toEqual([['comptoir', 'colonie'], ['ruines', 'site'], ['port', 'port']]);
  expect(page.querySelector('[aria-current="location"]')?.getAttribute('data-lieu-cotier')).toBe('comptoir');
  expect(page.querySelector('[aria-pressed=true]')?.textContent).toContain('Sanctuaire <oublié>');
  expect(page.querySelector('[data-jeu], [data-commande]')).toBeNull();
});
