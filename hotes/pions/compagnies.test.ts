// @vitest-environment jsdom
/** Les compagnies sur la carte des pions (MyEdO/game#5858) : chaque compagnie en pion, à son lieu ou au point de sa
 *  marche, les compagnies d'un même lieu côte à côte ; la teinte de chaque faction ; le trajet qui reste, fléché ; les
 *  rencontres marquées ; tout à la taille du niveau. */
import { describe, expect, it } from 'vitest';
import { dessinerLesCompagnies, type MarquesDesCompagnies } from './compagnies';
import { MONDE } from '../../src/hote/mondeDeTest.testkit';
import { MINUTES_PER_DAY } from '../../src/engine/clock';
import { quandDuMonde } from '../../src/hote/formesDeLaProjection';
import { EMBLEME_DE_FIXTURE, MOTIFS } from './carte.testkit';
import { piedsDesPions, pointDeLEndroit } from '../../src/hote/pionsDeLaCarte';

const [LANCIERS, GARDE, COLONNE] = MONDE.compagnies;
/** Les marques de fixture : chaque aperçu à son nom, rien de choisi, une rencontre au gué et une sur la route du gué
 *  à la tour. */
const MARQUES: MarquesDesCompagnies = {
  apercu: (c) => ({ nom: c.nom }), choisie: null, emblemes: MOTIFS.emblemes,
  rencontres: [
    { ou: { lieu: 'gue' }, apercu: { nom: 'Rencontre au gué' }, revoir: { attrs: 'data-revoir="0"', geste: 'Revoir' } },
    { ou: { entre: ['gue', 'tour'], route: 'gue-tour' }, apercu: { nom: 'Rencontre en chemin' }, revoir: { attrs: 'data-revoir="1"', geste: 'Revoir' } },
  ],
};
/** Le calque dessiné au niveau `niveau`, aux marques `m`, dans un `<svg>` du document. */
function calque(niveau: number, m: MarquesDesCompagnies = MARQUES) {
  const racine = document.createElement('div');
  racine.innerHTML = `<svg>${dessinerLesCompagnies(MONDE, niveau, 1, m)}</svg>`;
  return racine;
}
const proches = (valeurs: number[]) => valeurs.map((v) => expect.closeTo(v, 9));

describe('le calque des compagnies (`dessinerLesCompagnies`)', () => {
  it('un pion par compagnie, son effectif écrit, son aperçu au survol, à sa teinte', () => {
    const pions = [...calque(0).querySelectorAll<SVGGElement>('.pions > .pion-de-compagnie')];
    expect(pions.map((g) => [g.dataset.compagnie, g.querySelector('.effectif')!.textContent, JSON.parse(g.dataset.apercu!).nom])).toEqual([
      ['lanciers', '2', 'Les Lanciers Gris'], ['garde', '1', 'La Garde'], ['colonne', '0', 'La Colonne'],
    ]);
    expect(pions[2].getAttribute('style')).toBe('--teinte:var(--carte-sans-faction)');
  });

  it('le trajet qui reste à la compagnie en marche, de son pion au lieu visé, fléché ; aucun pour une compagnie à son lieu', () => {
    const trajets = [...calque(0).querySelectorAll<SVGGElement>('.trajets > .trajet')];
    expect(trajets.map((g) => g.dataset.trajet)).toEqual(['colonne']);
    const trait = trajets[0].querySelector('polyline:not(.sous-trait)')!;
    const pied = piedsDesPions(MONDE, 0, 1).get('colonne')!;
    expect(trait.getAttribute('points')!.split(/[ ,]/).map(Number)).toEqual(proches([pied.x, pied.y, 50, 32]));
    expect(trajets[0].querySelector('path')).not.toBeNull();
  });

  it('la compagnie choisie : son pion sur un anneau, son trajet marqué', () => {
    const racine = calque(0, { ...MARQUES, choisie: 'colonne' });
    expect([...racine.querySelectorAll('.pion-de-compagnie.choisie')].map((g) => g.getAttribute('data-compagnie'))).toEqual(['colonne']);
    expect([racine.querySelectorAll('.anneau').length, racine.querySelector('.trajet.choisie')]).toEqual([1, expect.anything()]);
  });

  it('chaque rencontre à son lieu ou au milieu de sa route, son geste et son aperçu portés', () => {
    expect(MARQUES.rencontres.map((r) => pointDeLEndroit(MONDE, r.ou))).toEqual([{ x: 0.5, y: 0.5 }, { x: expect.closeTo(0.65, 9), y: expect.closeTo(0.35, 9) }]);
    const marques = [...calque(0).querySelectorAll<SVGGElement>('.rencontres > .rencontre')];
    expect(marques.map((g) => [g.dataset.revoir, JSON.parse(g.dataset.apercu!).nom, Number(g.querySelector('circle')!.getAttribute('cx'))]))
      .toEqual([['0', 'Rencontre au gué', 50], ['1', 'Rencontre en chemin', expect.closeTo(65, 9)]]);
  });

  it('chaque pion garde sa taille à l’écran : sa taille au plan divisée par le zoom du niveau', () => {
    const largeur = (niveau: number) => Number(calque(niveau).querySelector('.pion-de-compagnie .effectif')!.getAttribute('style')!.match(/[\d.]+/)![0]);
    expect(largeur(2)).toBeCloseTo(largeur(0) / 4, 9);
  });
});

describe('une compagnie que la bande ne voit plus (MyEdO/game#7875)', () => {
  it('son pion est pâli et daté du jour où elle l’a vue ; celui d’une compagnie en vue, ni l’un ni l’autre', () => {
    const monde = { ...MONDE, compagnies: MONDE.compagnies.map((c) => (c.id === GARDE.id ? { ...c, membres: [], effectif: 7, vueLe: 3 * MINUTES_PER_DAY } : c)) };
    const racine = document.createElement('div');
    racine.innerHTML = `<svg>${dessinerLesCompagnies(monde, 0, 1, MARQUES)}</svg>`;
    const lu = (id: string) => {
      const pion = racine.querySelector(`.pion-de-compagnie[data-compagnie="${id}"]`)!;
      return [pion.classList.contains('hors-de-vue'), pion.querySelector('.vue-le')?.textContent, pion.querySelector('.effectif')!.textContent];
    };
    expect([lu(GARDE.id), lu(LANCIERS.id)]).toEqual([[true, quandDuMonde(3 * MINUTES_PER_DAY), '7'], [false, undefined, '2']]);
  });
});

describe('l’emblème de la faction d’une compagnie dans son écu (#5638)', () => {
  it('le pion d’une faction à emblème le montre ; celui d’une faction sans emblème n’en montre aucun', () => {
    const monde = { ...MONDE, compagnies: MONDE.compagnies.map((c) => (c.id === LANCIERS.id ? { ...c, faction: { ...c.faction!, embleme: EMBLEME_DE_FIXTURE } } : c)) };
    const racine = document.createElement('div');
    racine.innerHTML = `<svg>${dessinerLesCompagnies(monde, 0, 1, MARQUES)}</svg>`;
    const blasons = (id: string) => racine.querySelectorAll(`.pion-de-compagnie[data-compagnie="${id}"] svg.embleme rect.dessin-blason`).length;
    expect([blasons(LANCIERS.id), blasons(GARDE.id), blasons(COLONNE.id)]).toEqual([1, 0, 0]);
  });
});
