// @vitest-environment jsdom
import { beforeEach, expect, it } from 'vitest';
import type { DessinsDeLHote } from './elements';
import { enTeteDuGroupe, type VueDeLaVisite } from './barres';
import { monterLeGabarit } from './gabarits';
import { poserLEcran } from './pose';

const DESSINS: DessinsDeLHote = { icone: () => ({ trace: '' }), fond: () => '', paysage: () => '', portrait: () => '', motifs: { largeur: 1, hauteur: 1, dessins: {} }, decor: { largeur: 1, hauteur: 1 } };
let barre: HTMLElement;
beforeEach(() => {
  barre = document.createElement('div');
  document.body.replaceChildren(barre);
});
const dire = (dit: VueDeLaVisite['dit']) => poserLEcran(barre, monterLeGabarit('visite', { retour: 'Retour à la carte', dit }, DESSINS));
const retour = () => barre.querySelector<HTMLElement>('[data-retour-carte]')!;

it('la visite qui charge ne redessine que ce qu’elle dit : son retour garde le focus', () => {
  dire({ texte: 'Chargement' });
  const premier = retour();
  premier.focus();
  dire({ texte: 'Chargement', part: 0.5 });
  expect([retour() === premier, document.activeElement === premier, !!barre.querySelector('[role="status"] [data-primitive="jauge"]')]).toEqual([true, true, true]);
});

it('son échec s’annonce en alerte et garde le retour ; muette, il ne reste que lui', () => {
  dire({ texte: 'Chargement' });
  retour().focus();
  dire({ texte: 'Échec', alerte: true });
  expect([barre.querySelector('[role="alert"]')?.textContent, document.activeElement === retour()]).toEqual(['Échec', true]);
  dire(null);
  expect([barre.children.length, barre.textContent]).toEqual([1, 'Retour à la carte']);
});

it('l’en-tête du groupe n’offre que ce que la page lui donne', () => {
  barre.innerHTML = enTeteDuGroupe({ texte: 'En route' });
  expect(barre.querySelector('button')).toBeNull();
  barre.innerHTML = enTeteDuGroupe({ texte: 'Ubersreik', interlude: { nom: 'Une semaine', attrs: 'data-interlude' }, sortie: { libelle: 'Sortir', attrs: 'data-observer', icone: { trace: '' } } });
  expect([...barre.querySelectorAll('button')].map((b) => [b.dataset.interlude, b.dataset.observer])).toEqual([['', undefined], [undefined, '']]);
});
