// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { LARGEUR_DU_SYMBOLE } from '../../src/noyau';
import { dessinerLaCarte, type MondeAMontrer, type MotifsDuProjet } from './carte';

type Lieu = MondeAMontrer['lieux'][number];
/** Un lieu du plan mis en page, sans symbole, bandeau, nom posé ni ligne sauf `marque`. */
const lieu = (id: string, nom: string, x: number, y: number, marque: Partial<Lieu> = {}): Lieu => ({ id, nom, x, y, ici: false, trajets: [], etiquette: null, lignes: [], ...marque });
/** Quatre lieux en chaîne : le bourg nommé à droite, son tenant et une compagnie sous lui ; le gué masqué ; la tour
 *  sous son symbole, nommée dessous ; la cité sous son symbole et son bandeau, nommée à gauche. */
const MONDE: MondeAMontrer = {
  lieux: [
    lieu('bourg', 'Le Bourg', 0.2, 0.3, {
      etiquette: { x: 0.23, y: 0.28, ancre: 'debut' },
      lignes: [{ genre: 'tenant', nom: 'La Guilde du Sel' }, { genre: 'compagnie', nom: 'Les Lanciers Gris' }],
    }),
    lieu('gue', 'Le Gué', 0.5, 0.5),
    lieu('tour', 'La Tour', 0.8, 0.2, { symbole: 'fixture/tour/1', etiquette: { x: 0.8, y: 0.25, ancre: 'milieu' } }),
    lieu('cite', 'La Cité', 0.4, 0.8, { symbole: 'fixture/cite/1', bandeau: true, etiquette: { x: 0.37, y: 0.78, ancre: 'fin' } }),
  ],
  routes: [
    { route: 'bourg-gue', de: 'bourg', vers: 'gue', depuisIci: false },
    { route: 'gue-tour', de: 'gue', vers: 'tour', depuisIci: false },
  ],
  symbole: LARGEUR_DU_SYMBOLE,
  cadre: { w: 100, h: 64 },
  corps: 0.014,
  corpsDuBandeau: 0.018,
  interligne: 1.3,
  halo: 0.2,
  emprise: { x: 0.1, y: 0.05, largeur: 0.8, hauteur: 0.8 },
};

/** Des dessins de fixture, dans un cadre de 50 sur 40. */
const MOTIFS: MotifsDuProjet = {
  largeur: 50, hauteur: 40,
  dessins: { 'fixture/tour/1': '<path class="dessin-tour" d="M0 0L50 40Z"/>', 'fixture/cite/1': '<rect class="dessin-cite" width="50" height="40"/>' },
};

const racine = document.createElement('div');
racine.innerHTML = dessinerLaCarte(MONDE, MOTIFS);
const lieuDe = (id: string) => racine.querySelector<SVGGElement>(`.lieu[data-lieu="${id}"]`)!;
const attributs = (el: Element, noms: string[]) => noms.map((a) => el.getAttribute(a));

describe('la carte du monde des pions (#5584, #5642)', () => {
  it('cadre son dessin sur l’emprise du plan, au repère de son cadre', () => {
    expect(racine.querySelector('svg.carte-du-monde')!.getAttribute('viewBox')).toBe(`${0.1 * 100} ${0.05 * 64} ${0.8 * 100} ${0.8 * 64}`);
  });

  it('dessine un nœud par lieu du plan', () => {
    expect([...racine.querySelectorAll<SVGGElement>('.lieu')].map((g) => g.dataset.lieu)).toEqual(['bourg', 'gue', 'tour', 'cite']);
  });

  it('pose chaque nom au coin et à l’ancre que le plan donne, au corps du plan ; le nom masqué est absent, lisible au survol', () => {
    const texte = (id: string) => lieuDe(id).querySelector('text');
    expect([...attributs(texte('bourg')!, ['x', 'y', 'text-anchor']), texte('bourg')!.querySelector('.nom')!.textContent])
      .toEqual([String(0.23 * 100), String(0.28 * 64), 'start', 'Le Bourg']);
    expect(attributs(texte('tour')!, ['x', 'y', 'text-anchor'])).toEqual([String(0.8 * 100), String(0.25 * 64), 'middle']);
    expect(attributs(texte('cite')!, ['x', 'text-anchor'])).toEqual([String(0.37 * 100), 'end']);
    expect([texte('gue'), lieuDe('gue').querySelector('title')!.textContent]).toEqual([null, 'Le Gué']);
    expect([texte('bourg')!.querySelector<SVGElement>('.nom')!.style.fontSize, texte('cite')!.querySelector<SVGElement>('.nom')!.style.fontSize])
      .toEqual([`${0.014 * 100}px`, `${0.018 * 100}px`]);
  });

  it('écrit sous le nom les lignes du plan, chacune à son genre, à l’interligne du plan', () => {
    const lignes = [...lieuDe('bourg').querySelectorAll('.tenant, .compagnie')];
    expect(lignes.map((l) => [l.getAttribute('class'), l.textContent, l.getAttribute('dy')]))
      .toEqual([['tenant', 'La Guilde du Sel', String(0.014 * 100 * 1.3)], ['compagnie', 'Les Lanciers Gris', String(0.014 * 100 * 1.3)]]);
    expect(lieuDe('tour').querySelectorAll('.tenant, .compagnie')).toHaveLength(0);
  });

  it('pose le dessin d’un lieu à symbole centré sur sa position, large du symbole du plan ; un lieu sans symbole garde son cercle', () => {
    const cote = LARGEUR_DU_SYMBOLE * 100;
    const haut = (cote * 40) / 50;
    const symbole = lieuDe('tour').querySelector('svg.symbole')!;
    expect(attributs(symbole, ['x', 'y', 'width', 'height', 'viewBox']))
      .toEqual([String(80 - cote / 2), String(0.2 * 64 - haut / 2), String(cote), String(haut), '0 0 50 40']);
    expect(symbole.querySelector('path.dessin-tour')!.getAttribute('d')).toBe('M0 0L50 40Z');
    expect(lieuDe('tour').querySelector('circle')).toBeNull();
    expect([lieuDe('gue').querySelector('svg.symbole'), lieuDe('gue').querySelector('circle')!.getAttribute('cx')]).toEqual([null, '50']);
  });

  it('marque le lieu à bandeau d’une capitale, et lui seul', () => {
    expect([...racine.querySelectorAll<SVGGElement>('.lieu.capitale')].map((g) => g.dataset.lieu)).toEqual(['cite']);
    expect(lieuDe('cite').querySelector('rect.dessin-cite')).not.toBeNull();
  });

  it('dessine un segment par route, d’un lieu à l’autre', () => {
    const segments = [...racine.querySelectorAll<SVGLineElement>('line.route')];
    expect(segments.map((l) => l.dataset.route)).toEqual(['bourg-gue', 'gue-tour']);
    const cercle = (id: string) => lieuDe(id).querySelector('circle')!;
    expect(attributs(segments[0], ['x1', 'y1'])).toEqual(attributs(cercle('bourg'), ['cx', 'cy']));
    expect(attributs(segments[0], ['x2', 'y2'])).toEqual(attributs(cercle('gue'), ['cx', 'cy']));
  });
});
