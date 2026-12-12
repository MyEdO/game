// @vitest-environment jsdom
import { expect, it } from 'vitest';
import { ecranDAventure, reglageDeTaille } from './ecranDAventure';
import { attributsDAventure, carteDuMembre } from './piecesDAventure';

it('les voies à égalité gardent leur marque et seule la première est présélectionnée', () => {
  const page = document.createElement('div');
  const nom = 'A & "B" <C>';
  page.innerHTML = ecranDAventure({
    nom, cadres: '', classe: 'lieu',
    socle: { heros: [nom], geste: 'choisir', choisi: () => false, voies: [undefined, { chances: 50 }, { chances: 50 }] },
  }, {
    priorite: () => 0,
    carte: (id, choisi, geste, { cle, meilleur }) => carteDuMembre({
      id, choisi, geste, cle, identite: { nom }, carriere: '', portrait: '', hors: false, mesure: '', etat: meilleur ? '★' : '',
    }),
  });
  const cartes = [...page.querySelectorAll<HTMLButtonElement>('[data-a="choisir"]')];
  expect(cartes.map((c) => [c.dataset.id, c.dataset.k, c.getAttribute('aria-pressed'), c.textContent])).toEqual([
    [nom, '0', 'false', nom], [nom, '1', 'true', nom + '★'], [nom, '2', 'false', nom + '★'],
  ]);
  expect(page.querySelector('[data-a="fermer-panneau"]')).toBeNull();
});

it('les arguments ne remplacent pas le verbe et ne peuvent pas ajouter un attribut', () => {
  expect(() => attributsDAventure('action', { a: 'autre' })).toThrow();
  expect(() => attributsDAventure('action', { 'id" disabled': 0 })).toThrow();
  expect(attributsDAventure('action', { k: 0 })).toBe('data-a="action" data-k="0"');
});

it('la taille est persistée séparément pour chaque projet', () => {
  const un = reglageDeTaille('taille-a');
  try {
    un.choisirLaTaille('grande');
    expect(reglageDeTaille('taille-a').hauteurDeVue()).toBe(720);
    expect(reglageDeTaille('taille-b').tailleChoisie()).toBe('moyenne');
  } finally { localStorage.removeItem('taille-a'); }
});
