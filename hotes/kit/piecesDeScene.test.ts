// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import type { DessinsDeLHote } from './elements';
import { appelDeScene, ligneDeScene, outilDeScene, piedDeScene, rondDeScene, vieDeScene } from './piecesDeScene';

const DESSINS = {
  icone: (id: string) => ({ trace: `<path id="${id}"/>` }), portrait: (id: string) => `<div class="portrait">${id}</div>`, figurine: (id: string) => `<svg class="figurine">${id}</svg>`,
} as unknown as DessinsDeLHote;
const lire = (html: string): HTMLElement => Object.assign(document.createElement('div'), { innerHTML: html }).firstElementChild as HTMLElement;

describe('les pièces d’un écran en scène (MyEdO/game#7875)', () => {
  it.each([
    [[12, 12], 'gs-vie', '100%'], [[6, 12], 'gs-vie', '50%'], [[5, 12], 'gs-vie blesse', '42%'], [[0, 12], 'gs-vie perdue', '0%'], [[-2, 12], 'gs-vie perdue', '0%'],
  ] as const)('la barre de Blessures à %j : %s', (vie, classe, largeur) => {
    const barre = lire(vieDeScene([...vie]));
    expect([barre.className, barre.querySelector('i')!.style.width]).toEqual([classe, largeur]);
  });

  it('un geste fermé garde sa touche et ce qui le désigne, perd ce qu’il joue et dit sa raison', () => {
    const geste = { nom: 'Engager', touche: 'E', designe: 'data-id="engager"', attrs: 'data-jeu="x"', fermee: 'Trop cher' };
    for (const [piece, dit] of [[outilDeScene, 'bulle'], [appelDeScene, 'texte'], [ligneDeScene, 'texte']] as const) {
      const ferme = lire(piece(geste)), ouvert = lire(piece({ ...geste, fermee: null }));
      expect([ferme.getAttribute('aria-disabled'), ferme.dataset.jeu, ferme.dataset.touche, ferme.dataset.id]).toEqual(['true', undefined, 'E', 'engager']);
      expect(dit === 'bulle' ? ferme.dataset.bulle : ferme.querySelector('small')!.textContent).toBe('Trop cher');
      expect([ouvert.getAttribute('aria-disabled'), ouvert.dataset.jeu, ouvert.querySelector('small')]).toEqual([null, 'x', null]);
    }
  });

  it('une ligne fermée qui a sa précision dit sa raison en bulle ; sans geste, elle se lit seulement', () => {
    const fermee = lire(ligneDeScene({ nom: 'Rolf', precision: 'Nain', attrs: '', fermee: 'Réservé aux humains' }));
    expect([fermee.querySelector('small')!.textContent, fermee.dataset.bulle]).toEqual(['Nain', 'Réservé aux humains']);
    const lue = lire(ligneDeScene({ nom: 'Guetter', precision: 'Voir venir', tenue: true }));
    expect([lue.tagName, lue.className, lue.textContent]).toEqual(['DIV', 'gs-ligne tenu', 'GuetterVoir venir']);
  });

  it('le rond et le pied portent la couronne du chef, l’étoile du lieutenant, rien sans rang', () => {
    for (const piece of [rondDeScene, piedDeScene]) {
      const insigne = (rang?: 'chef' | 'lieutenant') => lire(piece('h1', rang, DESSINS)).querySelector('.gs-insigne path')?.id ?? null;
      expect([insigne('chef'), insigne('lieutenant'), insigne()]).toEqual(['objet/couronne', 'interface/etoile', null]);
    }
  });
});
