// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { LARGEUR_DU_SYMBOLE, idDeLieuSchema } from '../../src/noyau';
import { dessinerLaCarte, type MondeAMontrer } from './carte';

/** Trois lieux en chaîne, le bourg tenu par une faction où se tient une compagnie. */
const lieu = (id: string, nom: string, x: number, y: number) => ({ id, nom, x, y, ici: false, trajets: [] });
const MONDE: MondeAMontrer = {
  plan: {
    lieux: [lieu('bourg', 'Le Bourg', 0.2, 0.3), lieu('gue', 'Le Gué', 0.5, 0.5), lieu('tour', 'La Tour', 0.8, 0.2)],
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

const racine = document.createElement('div');
racine.innerHTML = dessinerLaCarte(MONDE);
const lieuDe = (id: string) => racine.querySelector<SVGGElement>(`.lieu[data-lieu="${id}"]`)!;

describe('la carte du monde des pions (#5584)', () => {
  it('dessine un nœud par lieu du plan, qui porte son nom', () => {
    expect([...racine.querySelectorAll<SVGGElement>('.lieu')].map((g) => [g.dataset.lieu, g.querySelector('.nom')!.textContent]))
      .toEqual([['bourg', 'Le Bourg'], ['gue', 'Le Gué'], ['tour', 'La Tour']]);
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
