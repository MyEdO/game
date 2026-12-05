// @vitest-environment jsdom
/** Les compagnies sur la carte des pions (MyEdO/game#5858) : chaque compagnie en pion, à son lieu ou au point de sa
 *  marche, les compagnies d'un même lieu côte à côte ; la teinte de chaque faction ; le trajet qui reste, fléché ; les
 *  rencontres marquées ; tout à la taille du niveau. */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { dessinerLesCompagnies, piedsDesPions, pointDeLaCompagnie, pointDeLaRencontre, teintesDesFactions, type MarquesDesCompagnies } from './compagnies';
import { MONDE } from '../../src/hote/mondeDeTest.testkit';
import { horsDesNoms } from '../../src/hote/projection';
import { EMBLEME_DE_FIXTURE, MOTIFS } from './carte.testkit';

const [LANCIERS, GARDE, COLONNE] = MONDE.compagnies;
/** Les marques de fixture : chaque aperçu à son nom, rien de choisi, une rencontre au gué et une sur la route du gué
 *  à la tour. */
const MARQUES: MarquesDesCompagnies = {
  apercu: (c) => ({ nom: c.nom }), choisie: null, emblemes: MOTIFS.emblemes,
  rencontres: [
    { ou: { lieu: 'gue' }, apercu: { nom: 'Rencontre au gué' }, attrs: 'data-revoir="0"' },
    { ou: { entre: ['gue', 'tour'] }, apercu: { nom: 'Rencontre en chemin' }, attrs: 'data-revoir="1"' },
  ],
};
/** Le calque dessiné au niveau `niveau`, aux marques `m`, dans un `<svg>` du document. */
function calque(niveau: number, m: MarquesDesCompagnies = MARQUES) {
  const racine = document.createElement('div');
  racine.innerHTML = `<svg>${dessinerLesCompagnies(MONDE, niveau, 1, m)}</svg>`;
  return racine;
}
const proches = (valeurs: number[]) => valeurs.map((v) => expect.closeTo(v, 9));

describe('le point d’une compagnie et de son pion', () => {
  it('à son lieu, ou au point de sa marche, à la part faite de la route en ligne droite', () => {
    expect([pointDeLaCompagnie(MONDE, LANCIERS), pointDeLaCompagnie(MONDE, COLONNE)]).toEqual([{ x: 0.2, y: 0.3 }, { x: expect.closeTo(0.275, 9), y: expect.closeTo(0.35, 9) }]);
  });

  it('sans nom qui gêne, les pions d’un même lieu côte à côte, centrés sur lui, au-dessus de son point ; celui d’une marche à son point ; plus serrés au cran plus fort', () => {
    const sansNoms = { ...MONDE, lieux: MONDE.lieux.map((l) => ({ ...l, etiquette: null, apparition: null })) };
    const pieds = (niveau: number) => [LANCIERS, GARDE, COLONNE].map((c) => piedsDesPions(sansNoms, niveau, 1).get(c.id)!);
    const [l, g, c] = pieds(0);
    expect([(l.x + g.x) / 2, l.y === g.y, l.y < 0.3 * 64, c.x, c.y]).toEqual([...proches([20]), true, true, ...proches([27.5, 22.4])]);
    const [l2, g2] = pieds(2);
    expect(g2.x - l2.x).toBeCloseTo((g.x - l.x) / 4, 9);
  });

  it('une rangée qui couvrirait un nom montré se plante dessous, à droite ou à gauche de son point, et n’en couvre aucun ; à l’échelle des noms', () => {
    const bourg = MONDE.lieux[0];
    const auDessus = { ...MONDE, lieux: [{ ...bourg, tenant: null, etiquette: { dx: -0.03, dy: -0.07, ancre: 'debut' as const, corps: 0.014, largeur: 0.06, pivot: { dx: -0.03, dy: -0.07 } } }, ...MONDE.lieux.slice(1)] };
    const pions = (monde: typeof MONDE, echelle: number) => {
      const pieds = piedsDesPions(monde, 0, echelle);
      const largeur = monde.symbole * monde.cadre.w * 0.62;
      return [LANCIERS, GARDE].map((c) => pieds.get(c.id)!).map((p) => ({ x: p.x - largeur / 2, y: p.y - largeur * 1.2, l: largeur, h: largeur * 1.2 }));
    };
    const couverts = (monde: typeof MONDE, echelle: number) => pions(monde, echelle).filter((p) => !horsDesNoms(monde, 0, echelle)(p)).length;
    expect([couverts(auDessus, 1), pions(auDessus, 1)[0].y > 0.3 * 64]).toEqual([0, true]);
    expect([couverts(auDessus, 0.1), pions(auDessus, 0.1)[0].y < 0.3 * 64]).toEqual([0, true]);
  });
});

describe('la teinte de chaque faction', () => {
  it('le rang de la faction parmi celles des compagnies, triées par id ; sans faction, la sienne', () => {
    const teinte = teintesDesFactions(MONDE.compagnies);
    expect(MONDE.compagnies.map(teinte)).toEqual(
      [LANCIERS, GARDE].map((c) => `teinte-${[LANCIERS.faction!.id, GARDE.faction!.id].sort().indexOf(c.faction!.id)}`).concat('sans-faction'),
    );
  });

  it('douze factions, douze teintes que `pions.css` peint chacune d’une couleur propre ; la treizième revient à la première (MyEdO/game#5958)', () => {
    const compagnies = Array.from({ length: 13 }, (_, i) => ({ ...LANCIERS, id: `c${i}` as never, faction: { ...LANCIERS.faction!, id: `f${String(i).padStart(2, '0')}` as never } }));
    const teintes = compagnies.map(teintesDesFactions(compagnies));
    expect(teintes).toEqual([...Array.from({ length: 12 }, (_, i) => `teinte-${i}`), 'teinte-0']);
    const css = readFileSync('hotes/pions/pions.css', 'utf8');
    const couleurs = teintes.slice(0, 12).map((t) => new RegExp(`\\.${t} \\{ --teinte: (#[0-9a-f]{6}); \\}`).exec(css)?.[1]);
    expect(new Set(couleurs).size, `couleurs : ${couleurs.join(', ')}`).toBe(12);
    expect(couleurs.every((c) => c !== undefined)).toBe(true);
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
    const pied = piedsDesPions(MONDE, 0, 1).get('colonne')!;
    expect(['x1', 'y1', 'x2', 'y2'].map((a) => Number(trait.getAttribute(a)))).toEqual(proches([pied.x, pied.y, 50, 32]));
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

describe('l’emblème de la faction d’une compagnie dans son écu (#5638)', () => {
  it('le pion d’une faction à emblème le montre ; celui d’une faction sans emblème n’en montre aucun', () => {
    const monde = { ...MONDE, compagnies: MONDE.compagnies.map((c) => (c.id === LANCIERS.id ? { ...c, faction: { ...c.faction!, embleme: EMBLEME_DE_FIXTURE } } : c)) };
    const racine = document.createElement('div');
    racine.innerHTML = `<svg>${dessinerLesCompagnies(monde, 0, 1, MARQUES)}</svg>`;
    const blasons = (id: string) => racine.querySelectorAll(`.pion-de-compagnie[data-compagnie="${id}"] svg.embleme rect.dessin-blason`).length;
    expect([blasons(LANCIERS.id), blasons(GARDE.id), blasons(COLONNE.id)]).toEqual([1, 0, 0]);
  });
});
