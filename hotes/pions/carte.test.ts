// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { LARGEUR_DU_SYMBOLE, idDeLieuSchema } from '../../src/noyau';
import { dessinerLaCarte, type MondeAMontrer, type MotifsDuProjet } from './carte';

/** Un lieu du plan, sans symbole ni bandeau sauf `marque`. */
const lieu = (id: string, nom: string, x: number, y: number, marque: { symbole?: string; bandeau?: true } = {}) => ({ id, nom, x, y, ici: false, trajets: [], ...marque });
/** Quatre lieux en chaîne, le bourg tenu par une faction où se tient une compagnie, la cité sous son symbole et son
 *  bandeau, la tour sous son symbole. */
const MONDE: MondeAMontrer = {
  plan: {
    lieux: [
      lieu('bourg', 'Le Bourg', 0.2, 0.3), lieu('gue', 'Le Gué', 0.5, 0.5), lieu('tour', 'La Tour', 0.8, 0.2, { symbole: 'fixture/tour/1' }),
      lieu('cite', 'La Cité', 0.4, 0.8, { symbole: 'fixture/cite/1', bandeau: true }),
    ],
    routes: [
      { route: 'bourg-gue', de: 'bourg', vers: 'gue', depuisIci: false },
      { route: 'gue-tour', de: 'gue', vers: 'tour', depuisIci: false },
    ],
    symbole: LARGEUR_DU_SYMBOLE,
  },
  lieux: [{
    lieu: idDeLieuSchema.parse('bourg'),
    tenue: { tenant: { genre: 'faction', id: 'guilde', nom: 'La Guilde du Sel' }, presentes: [] },
    compagnies: [{ id: 'lanciers', nom: 'Les Lanciers Gris' }],
  }],
};

/** Des dessins de fixture, dans un cadre de 50 sur 40. */
const MOTIFS: MotifsDuProjet = {
  largeur: 50, hauteur: 40,
  dessins: { 'fixture/tour/1': '<path class="dessin-tour" d="M0 0L50 40Z"/>', 'fixture/cite/1': '<rect class="dessin-cite" width="50" height="40"/>' },
};

const racine = document.createElement('div');
racine.innerHTML = dessinerLaCarte(MONDE, MOTIFS);
const lieuDe = (id: string) => racine.querySelector<SVGGElement>(`.lieu[data-lieu="${id}"]`)!;

describe('la carte du monde des pions (#5584)', () => {
  it('dessine un nœud par lieu du plan, qui porte son nom', () => {
    expect([...racine.querySelectorAll<SVGGElement>('.lieu')].map((g) => [g.dataset.lieu, g.querySelector('.nom')!.textContent]))
      .toEqual([['bourg', 'Le Bourg'], ['gue', 'Le Gué'], ['tour', 'La Tour'], ['cite', 'La Cité']]);
  });

  it('pose le dessin d’un lieu à symbole centré sur sa position, large du symbole du plan, le nom sous lui ; un lieu sans symbole garde son cercle', () => {
    const cote = LARGEUR_DU_SYMBOLE * 1000;
    const haut = (cote * 40) / 50;
    const symbole = lieuDe('tour').querySelector('svg.symbole')!;
    expect(['x', 'y', 'width', 'height', 'viewBox'].map((a) => symbole.getAttribute(a)))
      .toEqual([String(800 - cote / 2), String(128 - haut / 2), String(cote), String(haut), '0 0 50 40']);
    expect(symbole.querySelector('path.dessin-tour')!.getAttribute('d')).toBe('M0 0L50 40Z');
    expect(lieuDe('tour').querySelector('circle')).toBeNull();
    expect(Number(lieuDe('tour').querySelector('text')!.getAttribute('y'))).toBeGreaterThan(128 + haut / 2);
    expect([lieuDe('gue').querySelector('svg.symbole'), lieuDe('gue').querySelector('circle')!.getAttribute('cx')]).toEqual([null, '500']);
  });

  it('marque le lieu à bandeau d’une capitale, et lui seul', () => {
    expect([...racine.querySelectorAll<SVGGElement>('.lieu.capitale')].map((g) => g.dataset.lieu)).toEqual(['cite']);
    expect(lieuDe('cite').querySelector('rect.dessin-cite')).not.toBeNull();
  });

  it('dessine un segment par route, d’un lieu à l’autre', () => {
    const segments = [...racine.querySelectorAll<SVGLineElement>('line.route')];
    expect(segments.map((l) => l.dataset.route)).toEqual(['bourg-gue', 'gue-tour']);
    const cercle = (id: string) => lieuDe(id).querySelector('circle')!;
    expect([segments[0].getAttribute('x1'), segments[0].getAttribute('y1')]).toEqual([cercle('bourg').getAttribute('cx'), cercle('bourg').getAttribute('cy')]);
    expect([segments[0].getAttribute('x2'), segments[0].getAttribute('y2')]).toEqual([cercle('gue').getAttribute('cx'), cercle('gue').getAttribute('cy')]);
  });

  it('nomme sous un lieu occupé son tenant et ses compagnies, et rien sous un lieu libre', () => {
    expect(lieuDe('bourg').querySelector('.tenant')!.textContent).toBe('La Guilde du Sel');
    expect([...lieuDe('bourg').querySelectorAll('.compagnie')].map((c) => c.textContent)).toEqual(['Les Lanciers Gris']);
    expect(lieuDe('gue').querySelectorAll('.tenant, .compagnie')).toHaveLength(0);
  });
});
