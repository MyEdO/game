// @vitest-environment jsdom
/** Le décor du récit change avec la destination. MyEdO/game#4411. */
import { expect, it } from 'vitest';
import { bouton, entite, ligne } from '../../src/hote/elements';
import { jeuDuClic, type DessinsDeLHote } from './elements';
import { routeDeVoyage } from './route';

const dessins: DessinsDeLHote = {
  icone: () => ({ trace: '' }), fond: () => '', paysage: () => '', portrait: () => '',
  motifs: { largeur: 100, hauteur: 100, dessins: {} }, decor: { largeur: 100, hauteur: 64 },
};
const suite = bouton('fenetreFermer@recitDeVoyage', 'Continuer', { type: 'fenetreFermer', args: ['recitDeVoyage'] });
const fiche = bouton('fiche/soldat', 'Fiche', { fiche: { porteur: 'soldat' } });

it('projette trois cours distinctes et ne propose que les gestes ouverts par le récit', () => {
  const page = document.createElement('main');
  const cours = new Set<string>();
  for (const enceinte of ['rempart', 'palissade', 'aucune']) {
    page.innerHTML = routeDeVoyage({
      'fenetre.titre': [ligne('titre', 'Voyage')], 'fenetre.etape': [],
      'fenetre.corps': [
        ligne('recit/issue', 'Arrivée à Bourg B'), ligne('recit/duree', 'Voyage de 2 h.'), entite('recit/jour/0', 'Jour 1', [ligne('e', 'Une roue casse')]),
        entite(`arrivee/${enceinte}`, 'Bourg B', []),
      ],
      'fenetre.reglages': [], 'fenetre.gestes': [suite],
      'exploration.lieu': [entite('lieu', 'Bourg B', [ligne('sous', enceinte), ligne('recit', 'Une halte.', 'neutre', 'Arrivée à Bourg B · Voyage de 2 h.')])],
      'escale.services': [entite('service/logis', 'Le relais', [ligne('accueil', 'Il reste <un lit>')])],
      'escale.departs': [entite('depart/r1', 'Bourg A', [ligne('sous', '30 km')])],
      'groupe.heros': [entite('heros/soldat', 'Soldat', [fiche])],
      'groupe.gestes': [], 'exploration.gestes': [],
    }, dessins, 'recitDeVoyage', '');
    for (const dit of [enceinte, 'Il reste <un lit>', '30 km', 'Une halte.', 'Arrivée à Bourg B', 'Une roue casse']) expect(page.textContent).toContain(dit);
    expect([...page.querySelectorAll('[data-jeu]')].map(jeuDuClic)).toEqual(expect.arrayContaining([suite.jeu, fiche.jeu]));
    expect(page.querySelectorAll('[data-jeu]')).toHaveLength(2);
    cours.add(page.querySelector('svg svg')!.innerHTML.replace(/relais-\w+-/g, ''));
  }
  expect(cours.size).toBe(3);
});
