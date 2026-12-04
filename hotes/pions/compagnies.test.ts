// @vitest-environment jsdom
/** Les compagnies sur la carte des pions (MyEdO/game#5858) : chaque compagnie en pion, à son lieu ou au point de sa
 *  marche, les compagnies d'un même lieu côte à côte ; la teinte de chaque faction ; le trajet qui reste, fléché ; les
 *  rencontres marquées ; tout à la taille du niveau. */
import { describe, expect, it } from 'vitest';
import { dessinerLesCompagnies, piedsDesPions, pointDeLaCompagnie, pointDeLaRencontre, teintesDesFactions, type MarquesDesCompagnies } from './compagnies';
import { MONDE } from '../../src/hote/mondeDeTest.testkit';

const [LANCIERS, GARDE, COLONNE] = MONDE.compagnies;
/** Les marques de fixture : chaque aperçu à son nom, rien de choisi, une rencontre au gué et une sur la route du gué
 *  à la tour. */
const MARQUES: MarquesDesCompagnies = {
  apercu: (c) => ({ nom: c.nom }), choisie: null,
  rencontres: [
    { ou: { lieu: 'gue' }, apercu: { nom: 'Rencontre au gué' }, attrs: 'data-revoir="0"' },
    { ou: { entre: ['gue', 'tour'] }, apercu: { nom: 'Rencontre en chemin' }, attrs: 'data-revoir="1"' },
  ],
};
/** Le calque dessiné au niveau `niveau`, aux marques `m`, dans un `<svg>` du document. */
function calque(niveau: number, m: MarquesDesCompagnies = MARQUES) {
  const racine = document.createElement('div');
  racine.innerHTML = `<svg>${dessinerLesCompagnies(MONDE, niveau, m)}</svg>`;
  return racine;
}
const proches = (valeurs: number[]) => valeurs.map((v) => expect.closeTo(v, 9));

describe('le point d’une compagnie et de son pion', () => {
  it('à son lieu, ou au point de sa marche, à la part faite de la route en ligne droite', () => {
    expect([pointDeLaCompagnie(MONDE, LANCIERS), pointDeLaCompagnie(MONDE, COLONNE)]).toEqual([{ x: 0.2, y: 0.3 }, { x: expect.closeTo(0.275, 9), y: expect.closeTo(0.35, 9) }]);
  });

  it('les pions d’un même lieu côte à côte, centrés sur lui, au-dessus de son point ; celui d’une marche à son point ; plus serrés au cran plus fort', () => {
    const pieds = (niveau: number) => [LANCIERS, GARDE, COLONNE].map((c) => piedsDesPions(MONDE, niveau).get(c.id)!);
    const [l, g, c] = pieds(0);
    expect([(l.x + g.x) / 2, l.y === g.y, l.y < 0.3 * 64, c.x, c.y]).toEqual([...proches([20]), true, true, ...proches([27.5, 22.4])]);
    const [l2, g2] = pieds(2);
    expect(g2.x - l2.x).toBeCloseTo((g.x - l.x) / 4, 9);
  });
});

describe('la teinte de chaque faction', () => {
  it('le rang de la faction parmi celles des compagnies, triées par id ; sans faction, la sienne', () => {
    const teinte = teintesDesFactions(MONDE.compagnies);
    expect(MONDE.compagnies.map(teinte)).toEqual(
      [LANCIERS, GARDE].map((c) => `teinte-${[LANCIERS.faction!.id, GARDE.faction!.id].sort().indexOf(c.faction!.id)}`).concat('sans-faction'),
    );
  });
});

describe('le calque des compagnies (`dessinerLesCompagnies`)', () => {
  it('un pion par compagnie, son effectif écrit, son aperçu au survol, à sa teinte', () => {
    const pions = [...calque(0).querySelectorAll<SVGGElement>('.pions > .pion-de-compagnie')];
    expect(pions.map((g) => [g.dataset.compagnie, g.querySelector('.effectif')!.textContent, JSON.parse(g.dataset.apercu!).nom])).toEqual([
      ['lanciers', '2', 'Les Lanciers Gris'], ['garde', '1', 'La Garde'], ['colonne', '0', 'La Colonne'],
    ]);
    expect(pions[2].classList.contains('sans-faction')).toBe(true);
  });

  it('le trajet qui reste à la compagnie en marche, de son pion au lieu visé, fléché ; aucun pour une compagnie à son lieu', () => {
    const trajets = [...calque(0).querySelectorAll<SVGGElement>('.trajets > .trajet')];
    expect(trajets.map((g) => g.dataset.trajet)).toEqual(['colonne']);
    const trait = trajets[0].querySelector('line:not(.sous-trait)')!;
    expect(['x1', 'y1', 'x2', 'y2'].map((a) => Number(trait.getAttribute(a)))).toEqual(proches([27.5, 22.4, 50, 32]));
    expect(trajets[0].querySelector('path')).not.toBeNull();
  });

  it('la compagnie choisie : son pion sur un anneau, son trajet marqué', () => {
    const racine = calque(0, { ...MARQUES, choisie: 'colonne' });
    expect([...racine.querySelectorAll('.pion-de-compagnie.choisie')].map((g) => g.getAttribute('data-compagnie'))).toEqual(['colonne']);
    expect([racine.querySelectorAll('.anneau').length, racine.querySelector('.trajet.choisie')]).toEqual([1, expect.anything()]);
  });

  it('chaque rencontre à son lieu ou au milieu de sa route, son geste et son aperçu portés', () => {
    expect(MARQUES.rencontres.map((r) => pointDeLaRencontre(MONDE, r))).toEqual([{ x: 0.5, y: 0.5 }, { x: expect.closeTo(0.65, 9), y: expect.closeTo(0.35, 9) }]);
    const marques = [...calque(0).querySelectorAll<SVGGElement>('.rencontres > .rencontre')];
    expect(marques.map((g) => [g.dataset.revoir, JSON.parse(g.dataset.apercu!).nom, Number(g.querySelector('circle')!.getAttribute('cx'))]))
      .toEqual([['0', 'Rencontre au gué', 50], ['1', 'Rencontre en chemin', expect.closeTo(65, 9)]]);
  });

  it('chaque pion garde sa taille à l’écran : sa taille au plan divisée par le zoom du niveau', () => {
    const largeur = (niveau: number) => Number(calque(niveau).querySelector('.pion-de-compagnie .effectif')!.getAttribute('style')!.match(/[\d.]+/)![0]);
    expect(largeur(2)).toBeCloseTo(largeur(0) / 4, 9);
  });
});
