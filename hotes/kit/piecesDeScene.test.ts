// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import type { DessinsDeLHote } from './elements';
import {
  appelDeScene,
  bourseDeScene,
  ligneDeScene,
  outilDeScene,
  piedDeScene,
  prixDeScene,
  pucesDeScene,
  reglageDeScene,
  rondDeScene,
  scoresDeScene,
  tuileDeScene,
  vieDeScene,
} from './piecesDeScene';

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
    for (const [piece, dit] of [[outilDeScene, 'bulle'], [appelDeScene, 'texte'], [ligneDeScene, 'bulle']] as const) {
      const ferme = lire(piece(geste)), ouvert = lire(piece({ ...geste, fermee: null }));
      expect([ferme.getAttribute('aria-disabled'), ferme.dataset.jeu, ferme.dataset.touche, ferme.dataset.id]).toEqual(['true', undefined, 'E', 'engager']);
      expect(dit === 'bulle' ? ferme.dataset.bulle : ferme.querySelector('small')!.textContent).toBe('Trop cher');
      expect([ouvert.getAttribute('aria-disabled'), ouvert.dataset.jeu, ouvert.querySelector('small')]).toEqual([null, 'x', null]);
    }
  });

  it('une ligne dit en bulle ce qu’elle fait, sa raison à la place quand elle est fermée ; sans geste, elle se lit seulement', () => {
    expect([null, 'Trop loin'].map((fermee) => lire(ligneDeScene({ nom: 'Guetter', dit: 'Voir venir', attrs: '', fermee })).dataset.bulle)).toEqual(['Voir venir', 'Trop loin']);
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

  it.each([
    [{ gold: 100, silver: 3, brass: 11 }, '100 couronnes3 pistoles11 sous'], [{ gold: 7, silver: 8, brass: 0 }, '7 couronnes8 pistoles'], [{ gold: 0, silver: 0, brass: 9 }, '9 sous'], [{ gold: 0, silver: 0, brass: 0 }, '0 sou'],
  ])('la bourse de %j dit « %s »', (argent, dit) => {
    expect(lire(bourseDeScene({ argent }, DESSINS)).querySelector('b')!.textContent).toBe(dit);
  });

  it('un prix pris à la réserve dit son nombre à côté de son image, et l’argent seulement s’il en faut', () => {
    const reserve = [{ icone: 'objet/eclat' as never, nom: 'Malepierre brute', n: 4 }], rien = { gold: 0, silver: 0, brass: 0 };
    const dit = (prix: typeof rien, r?: typeof reserve) => Object.assign(document.createElement('div'), { innerHTML: prixDeScene({ prix, reserve: r }, DESSINS) });
    expect([dit(rien, reserve), dit({ ...rien, gold: 2 }, reserve), dit(rien)].map((x) => x.textContent)).toEqual(['4', '42 couronnes', '0 sou']);
    const eclat = dit(rien, reserve).firstElementChild as HTMLElement;
    expect([eclat.dataset.bulle ?? eclat.title, !!eclat.querySelector('path')]).toEqual(['Malepierre brute', true]);
  });

  it('une puce et un score se pressent quand ils jouent, se lisent sinon ; la tuile porte ses chiffres', () => {
    const [lue, jouee] = [...lire(pucesDeScene([{ nom: 'Élite', valeur: '2' }, { nom: 'Hâte', touche: '2', attrs: 'data-jeu="x"', tenue: true }])).children] as HTMLElement[];
    expect([lue.tagName, lue.textContent, jouee.tagName, jouee.dataset.jeu, jouee.dataset.touche, jouee.getAttribute('aria-pressed')]).toEqual(['SPAN', 'Élite 2', 'BUTTON', 'x', '2', 'true']);
    expect([...lire(scoresDeScene([{ nom: 'Charge', valeur: '3/9' }, { nom: 'CC', valeur: '70', attrs: '' }], 2)).children].map((e) => [e.tagName, e.textContent])).toEqual([['SPAN', '3/9Charge'], ['BUTTON', '70CC']]);
    const tuile = lire(tuileDeScene({ nom: 'Griffes', precision: 'Rapide', scores: [{ valeur: '+6', nom: 'Dégâts' }], attrs: 'data-jeu="y"', tenue: true }));
    expect([tuile.getAttribute('aria-pressed'), [...tuile.children].map((e) => e.textContent)]).toEqual(['true', ['GriffesRapide', '+6Dégâts']]);
  });

  it('un réglage tient la place de tout ce qu’il peut dire, et n’en dit qu’un', () => {
    const tuile = lire(reglageDeScene({ nom: 'Cadence', reglage: '', precision: 'Chaque jet attend.', autres: ['Les jets se lancent seuls.'] }));
    expect([...tuile.querySelectorAll('small')].map((x) => [x.textContent, x.getAttribute('aria-hidden')])).toEqual([['Chaque jet attend.', null], ['Les jets se lancent seuls.', 'true']]);
  });
});
