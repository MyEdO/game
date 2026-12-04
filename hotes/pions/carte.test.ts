// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { ECHELLE_DU_LIEU_SANS_NOM, LARGEUR_DU_SYMBOLE } from '../../src/noyau';
import type { MotifsDuProjet } from '../kit/elements';
import { bornerLaVue, dessinerLaCarte, viewBoxDeLaVue, type MondeAMontrer, type VueDeLaCarte } from './carte';

type Lieu = MondeAMontrer['lieux'][number];
/** Un lieu du plan mis en page, sans symbole, cartouche, nom posé ni ligne sauf `marque`. */
const lieu = (id: string, nom: string, x: number, y: number, marque: Partial<Lieu> = {}): Lieu => ({ id, nom, x, y, ici: false, etiquette: null, apparition: null, lignes: [], ...marque });
/** Un lac et deux poses au décor, la seconde à demi-échelle et en miroir ; cinq lieux sur trois niveaux de zoom : le bourg nommé à droite dès le premier, son tenant et une compagnie sous lui ; le
 *  gué jamais nommé ; la tour sous son symbole, nommée dessous en cartouche de ville au deuxième ; le fort sous le même
 *  symbole, nommé au-dessus au troisième ; la cité sous son symbole, nommée à gauche en cartouche de capitale dès le
 *  premier, sa garde sous le ruban. */
const MONDE: MondeAMontrer = {
  lieux: [
    lieu('bourg', 'Le Bourg', 0.2, 0.3, {
      etiquette: { dx: 0.03, dy: -0.02, ancre: 'debut', corps: 0.014, largeur: 0.05 }, apparition: 0,
      lignes: [{ genre: 'tenant', nom: 'La Guilde du Sel' }, { genre: 'compagnie', nom: 'Les Lanciers Gris' }],
    }),
    lieu('gue', 'Le Gué', 0.5, 0.5),
    lieu('tour', 'La Tour', 0.8, 0.2, {
      symbole: 'fixture/tour/1', bandeau: 'ville', apparition: 1,
      etiquette: { dx: 0, dy: 0.05, ancre: 'milieu', corps: 0.014, largeur: 0.06, cartouche: { dx: -0.04, dy: 0.04, largeur: 0.08, hauteur: 0.03 } },
    }),
    lieu('fort', 'Le Fort', 0.7, 0.6, { symbole: 'fixture/tour/1', etiquette: { dx: 0, dy: -0.08, ancre: 'milieu', corps: 0.014, largeur: 0.04 }, apparition: 2 }),
    lieu('cite', 'La Cité', 0.4, 0.8, {
      symbole: 'fixture/cite/1', bandeau: 'capitale', apparition: 0, lignes: [{ genre: 'compagnie', nom: 'La Garde' }],
      etiquette: { dx: -0.03, dy: -0.02, ancre: 'fin', corps: 0.018, largeur: 0.06, cartouche: { dx: -0.1, dy: -0.025, largeur: 0.08, hauteur: 0.04 } },
    }),
  ],
  routes: [
    { route: 'bourg-gue', de: 'bourg', vers: 'gue', depuisIci: false },
    { route: 'gue-tour', de: 'gue', vers: 'tour', depuisIci: false },
  ],
  symbole: LARGEUR_DU_SYMBOLE,
  decor: {
    fragments: ['<path class="fixture-lac" d="M10 10L20 10L15 20Z"/>'],
    poses: [{ x: 0.3, y: 0.4, symbole: 'fixture/tour/1', echelle: 1, miroir: false }, { x: 0.6, y: 0.5, symbole: 'fixture/tour/1', echelle: 0.5, miroir: true }],
  },
  cadre: { w: 100, h: 64 },
  niveaux: [1, 2, 4],
  corps: 0.014,
  interligne: 1.3,
  halo: 0.2,
  emprise: { x: 0.1, y: 0.05, largeur: 0.8, hauteur: 0.8 },
  ecran: { largeur: 800, hauteur: 512, corps: 14 },
  echelleSansNom: ECHELLE_DU_LIEU_SANS_NOM,
};

/** Des dessins de fixture, dans un cadre de 50 sur 40. */
const MOTIFS: MotifsDuProjet = {
  largeur: 50, hauteur: 40,
  dessins: { 'fixture/tour/1': '<path class="dessin-tour" d="M0 0L50 40Z"/>', 'fixture/cite/1': '<rect class="dessin-cite" width="50" height="40"/>' },
};

/** La carte dessinée à la vue `vue`, dans un conteneur du document. */
function carteA(vue: VueDeLaCarte) {
  const racine = document.createElement('div');
  racine.innerHTML = dessinerLaCarte(MONDE, MOTIFS, vue);
  return racine;
}
const VUE_D_ENSEMBLE: VueDeLaCarte = { niveau: 0, centre: { x: 0.5, y: 0.5 } };
/** Le nœud de la marque du lieu `id`, et celui de son nom. */
const lieuDe = (racine: Element, id: string) => racine.querySelector<SVGGElement>(`.lieux > .lieu[data-lieu="${id}"]`)!;
const nomDe = (racine: Element, id: string) => racine.querySelector<SVGGElement>(`.noms > .lieu[data-lieu="${id}"]`)!;
const attributs = (el: Element, noms: string[]) => noms.map((a) => el.getAttribute(a));
/** Les nombres `valeurs`, au calcul flottant près. */
const proches = (valeurs: number[]) => valeurs.map((v) => expect.closeTo(v, 9));
/** Les attributs `noms` de `el`, en nombres. */
const nombres = (el: Element, noms: string[]) => noms.map((a) => Number(el.getAttribute(a)));
/** Les quatre nombres d'une `viewBox`. */
const boite = (viewBox: string) => viewBox.split(' ').map(Number);
const nommes = (racine: Element) => [...racine.querySelectorAll<SVGGElement>('.noms > .lieu')].map((g) => g.dataset.lieu);

describe('la vue de la carte (`bornerLaVue`, `viewBoxDeLaVue`) : une fenêtre de l’emprise, réduite du zoom du niveau (#5651)', () => {
  it('au premier niveau, la fenêtre est l’emprise, quel que soit le centre demandé', () => {
    expect(boite(viewBoxDeLaVue(MONDE, { niveau: 0, centre: { x: 0.9, y: 0.1 } }))).toEqual(proches([10, 3.2, 80, 51.2]));
  });

  it('à un niveau plus fort, la fenêtre se centre sur le centre demandé, réduite du zoom', () => {
    expect(boite(viewBoxDeLaVue(MONDE, { niveau: 1, centre: { x: 0.45, y: 0.5 } }))).toEqual(proches([45 - 20, 32 - 12.8, 40, 25.6]));
  });

  it('la fenêtre reste dans l’emprise, le niveau parmi ceux du plan', () => {
    expect(bornerLaVue(MONDE, { niveau: 1, centre: { x: 0, y: 1 } })).toEqual({ niveau: 1, centre: { x: expect.closeTo(0.3, 9), y: expect.closeTo(0.65, 9) } });
    expect(bornerLaVue(MONDE, { niveau: 7, centre: { x: 0.5, y: 0.5 } }).niveau).toBe(2);
  });
});

describe('la carte du monde des pions (#5584, #5642, #5651)', () => {
  it('cadre son dessin sur la fenêtre de la vue et dit son niveau', () => {
    const svg = carteA({ niveau: 2, centre: { x: 0.5, y: 0.5 } }).querySelector('svg.carte-du-monde')!;
    expect([boite(svg.getAttribute('viewBox')!), svg.getAttribute('data-niveau')]).toEqual([proches([50 - 10, 32 - 6.4, 20, 12.8]), '2']);
  });

  it('dessine un nœud par lieu du plan, lisible au survol', () => {
    const racine = carteA(VUE_D_ENSEMBLE);
    expect([...racine.querySelectorAll<SVGGElement>('.lieux > .lieu')].map((g) => g.dataset.lieu)).toEqual(['bourg', 'gue', 'tour', 'fort', 'cite']);
    expect(lieuDe(racine, 'gue').querySelector('title')!.textContent).toBe('Le Gué');
  });

  it('nomme un lieu à partir de son niveau d’apparition seulement', () => {
    expect([0, 1, 2].map((niveau) => nommes(carteA({ ...VUE_D_ENSEMBLE, niveau })))).toEqual([['bourg', 'cite'], ['bourg', 'tour', 'cite'], ['bourg', 'tour', 'fort', 'cite']]);
  });

  it('pose chaque nom au décalage, à l’ancre et au corps que le plan donne, divisés par le zoom du niveau', () => {
    const racine = carteA({ niveau: 1, centre: { x: 0.5, y: 0.5 } });
    const texte = (id: string) => nomDe(racine, id).querySelector('text')!;
    expect([...nombres(texte('bourg'), ['x', 'y']), ...attributs(texte('bourg'), ['text-anchor']), texte('bourg').querySelector('.nom')!.textContent])
      .toEqual([...proches([20 + 3 / 2, 19.2 - 1.28 / 2]), 'start', 'Le Bourg']);
    expect([...nombres(texte('tour'), ['x', 'y']), texte('tour').getAttribute('text-anchor')]).toEqual([...proches([80, 12.8 + 3.2 / 2]), 'middle']);
    expect([...nombres(texte('cite'), ['x']), texte('cite').getAttribute('text-anchor')]).toEqual([...proches([40 - 3 / 2]), 'end']);
    expect([texte('bourg'), texte('cite')].map((t) => parseFloat(t.querySelector<SVGElement>('.nom')!.style.fontSize))).toEqual(proches([1.4 / 2, 1.8 / 2]));
  });

  it('écrit sous le nom les lignes du plan, chacune à son genre, à l’interligne du plan au corps du niveau', () => {
    const lignes = (niveau: number) => [...nomDe(carteA({ ...VUE_D_ENSEMBLE, niveau }), 'bourg').querySelectorAll('.tenant, .compagnie')]
      .map((l) => [l.getAttribute('class'), l.textContent, Number(l.getAttribute('dy'))]);
    expect(lignes(0)).toEqual([['tenant', 'La Guilde du Sel', expect.closeTo(1.4 * 1.3, 9)], ['compagnie', 'Les Lanciers Gris', expect.closeTo(1.4 * 1.3, 9)]]);
    expect(lignes(2).map(([, , dy]) => dy)).toEqual(proches([(1.4 / 4) * 1.3, (1.4 / 4) * 1.3]));
  });

  it('pose chaque dessin une fois, et chaque lieu à symbole le cite, centré sur sa position, large du symbole au niveau s’il y est nommé ; un lieu sans symbole garde son cercle', () => {
    const racine = carteA({ niveau: 1, centre: { x: 0.5, y: 0.5 } });
    expect([...racine.querySelectorAll('defs > symbol')].map((s) => [s.getAttribute('viewBox'), s.firstElementChild!.getAttribute('class')]))
      .toEqual([['0 0 50 40', 'dessin-tour'], ['0 0 50 40', 'dessin-cite']]);
    const cote = (LARGEUR_DU_SYMBOLE * 100) / 2;
    const haut = (cote * 40) / 50;
    const cite = (id: string) => racine.querySelector(lieuDe(racine, id).querySelector('use.symbole')!.getAttribute('href')!)!;
    expect(nombres(lieuDe(racine, 'tour').querySelector('use.symbole')!, ['x', 'y', 'width', 'height'])).toEqual(proches([80 - cote / 2, 12.8 - haut / 2, cote, haut]));
    expect([cite('tour').querySelector('path.dessin-tour'), cite('fort'), cite('cite').querySelector('rect.dessin-cite')]).toEqual([expect.anything(), cite('tour'), expect.anything()]);
    expect([lieuDe(racine, 'gue').querySelector('use'), nombres(lieuDe(racine, 'gue').querySelector('circle')!, ['cx', 'r'])]).toEqual([null, proches([50, cote / 4])]);
  });

  it('un lieu à symbole qui n’est pas nommé au niveau y est son symbole réduit, centré sur sa position ; entier à partir de son apparition (#5728)', () => {
    const symbole = (niveau: number) => lieuDe(carteA({ niveau, centre: { x: 0.5, y: 0.5 } }), 'fort');
    const reduit = ((LARGEUR_DU_SYMBOLE * 100) / 2) * ECHELLE_DU_LIEU_SANS_NOM;
    expect([nombres(symbole(1).querySelector('use.symbole')!, ['x', 'y', 'width', 'height']), symbole(1).querySelector('circle')])
      .toEqual([proches([70 - reduit / 2, 38.4 - (reduit * 0.8) / 2, reduit, reduit * 0.8]), null]);
    const entier = (LARGEUR_DU_SYMBOLE * 100) / 4;
    expect(nombres(symbole(2).querySelector('use.symbole')!, ['x', 'width'])).toEqual(proches([70 - entier / 2, entier]));
  });

  it('dessine les noms après toutes les marques des lieux : aucune marque ne recouvre un nom (#5728)', () => {
    const racine = carteA({ niveau: 2, centre: { x: 0.5, y: 0.5 } });
    const [lieux, noms] = ['g.lieux', 'g.noms'].map((g) => racine.querySelector(g)!);
    expect([lieux.nextElementSibling, lieux.querySelectorAll('text').length, noms.querySelectorAll('use, circle').length, noms.querySelectorAll('text').length])
      .toEqual([noms, 0, 0, 4]);
  });

  it('marque chaque lieu du rang de son cartouche, et lui seul', () => {
    const racine = carteA(VUE_D_ENSEMBLE);
    expect(['ville', 'capitale'].map((rang) => [...racine.querySelectorAll<SVGGElement>(`.lieux > .lieu.${rang}`)].map((g) => g.dataset.lieu))).toEqual([['tour'], ['cite']]);
  });

  it('pose le ruban d’un nom en cartouche au rectangle que le plan donne, et le nom à sa largeur, divisés par le zoom du niveau (#5652)', () => {
    const racine = carteA({ niveau: 1, centre: { x: 0.5, y: 0.5 } });
    const ruban = (id: string) => nomDe(racine, id).querySelector('rect.cartouche')!;
    expect([ruban('tour').getAttribute('class'), ...nombres(ruban('tour'), ['x', 'y', 'width', 'height'])]).toEqual(['cartouche ville', ...proches([80 - 4 / 2, 12.8 + 2.56 / 2, 8 / 2, 1.92 / 2])]);
    expect([ruban('cite').getAttribute('class'), ...nombres(ruban('cite'), ['x', 'y', 'width', 'height'])]).toEqual(['cartouche capitale', ...proches([40 - 10 / 2, 51.2 - 1.6 / 2, 8 / 2, 2.56 / 2])]);
    const nom = (id: string) => nomDe(racine, id).querySelector('.nom')!;
    expect(['tour', 'cite'].map((id) => [Number(nom(id).getAttribute('textLength')), nom(id).getAttribute('lengthAdjust')])).toEqual([[expect.closeTo(6 / 2, 9), 'spacing'], [expect.closeTo(6 / 2, 9), 'spacing']]);
    expect([nomDe(racine, 'bourg').querySelector('rect'), nom('bourg').getAttribute('textLength')], 'un nom sans cartouche, sans ruban ni largeur imposée').toEqual([null, null]);
  });

  it('écrit la première ligne sous un nom en cartouche au bas de son ruban', () => {
    const garde = nomDe(carteA({ ...VUE_D_ENSEMBLE, niveau: 2 }), 'cite').querySelector('.compagnie')!;
    expect(Number(garde.getAttribute('dy'))).toBeCloseTo(((-0.025 + 0.04 + 0.02) * 64) / 4, 9);
  });

  it('dessine le décor sous les routes : ses fragments tels quels, puis chaque pose à la largeur d’un symbole à son échelle sur la carte, quel que soit le niveau, retournée en miroir autour de son axe (#5630)', () => {
    const racine = carteA({ niveau: 2, centre: { x: 0.5, y: 0.5 } });
    const decor = racine.querySelector('g.decor')!;
    expect([decor.nextElementSibling?.getAttribute('class'), decor.querySelector('path.fixture-lac')?.getAttribute('d')]).toEqual(['routes', 'M10 10L20 10L15 20Z']);
    const cote = LARGEUR_DU_SYMBOLE * 100;
    const [une, miroir] = [...decor.querySelectorAll('use')];
    expect([une.getAttribute('href'), ...nombres(une, ['x', 'y', 'width', 'height']), une.getAttribute('transform')])
      .toEqual([lieuDe(racine, 'tour').querySelector('use.symbole')!.getAttribute('href'), ...proches([30 - cote / 2, 25.6 - (cote * 0.8) / 2, cote, cote * 0.8]), null]);
    expect([...nombres(miroir, ['x', 'width']), miroir.getAttribute('transform')]).toEqual([...proches([60 - cote / 4, cote / 2]), 'matrix(-1 0 0 1 120 0)']);
  });

  it('dessine un segment par route, d’un lieu à l’autre', () => {
    const racine = carteA(VUE_D_ENSEMBLE);
    const segments = [...racine.querySelectorAll<SVGLineElement>('line.route')];
    expect(segments.map((l) => l.dataset.route)).toEqual(['bourg-gue', 'gue-tour']);
    const cercle = (id: string) => lieuDe(racine, id).querySelector('circle')!;
    expect(attributs(segments[0], ['x1', 'y1'])).toEqual(attributs(cercle('bourg'), ['cx', 'cy']));
    expect(attributs(segments[0], ['x2', 'y2'])).toEqual(attributs(cercle('gue'), ['cx', 'cy']));
  });
});
