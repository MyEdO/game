// @vitest-environment jsdom
/** Le décor du récit change avec la destination. MyEdO/game#4411. */
import { expect, it } from 'vitest';
import { bouton, ligne, puce } from '../../src/hote/elements';
import { jeuDuClic, type DessinsDeLHote } from './elements';
import { routeDeVoyage } from './route';

const dessins: DessinsDeLHote = {
  icone: () => ({ trace: '' }), fond: () => '', paysage: () => '', portrait: () => '',
  pnj: (role) => `<svg data-role="${role}" viewBox="0 0 100 150"></svg>`,
  motifs: { largeur: 100, hauteur: 100, dessins: {} }, decor: { largeur: 100, hauteur: 64 },
};
const suite = bouton('fenetreFermer@recitDeVoyage', 'Continuer', { type: 'fenetreFermer', args: ['recitDeVoyage'] });
const fiche = bouton('fiche/soldat', 'Fiche', { fiche: { porteur: 'soldat' } });

it('projette trois cours distinctes et ne propose que les gestes ouverts par le récit', () => {
  const page = document.createElement('main');
  const cours = new Set<string>();
  for (const [enceinte, nom] of [['rempart', 'Rempart de pierre'], ['palissade', 'Palissade de bois'], ['aucune', 'Sans enceinte']]) {
    page.innerHTML = routeDeVoyage({
      'fenetre.titre': [ligne('titre', 'Voyage')], 'fenetre.etape': [],
      'fenetre.corps': [
        ligne('recit/issue', 'Arrivée à Bourg B'), ligne('recit/duree', 'Voyage de 2 h.'),
        { type: 'entite', id: 'arrivee/' + enceinte, nom: 'Bourg B', ton: 'neutre', elements: [
          { type: 'entite', id: 'service/logis', ton: 'neutre', nom: 'Le relais', elements: [ligne('accueil', 'Il reste <un lit>')] },
          puce('depart/r1', 'Bourg A', '30 km'),
        ] },
      ],
      'fenetre.reglages': [], 'fenetre.gestes': [suite],
      'groupe.heros': [{ type: 'entite', id: 'heros/soldat', ton: 'neutre', nom: 'Soldat', elements: [fiche] }],
      'groupe.gestes': [], 'exploration.gestes': [],
    }, dessins, 'recitDeVoyage', '');
    expect(page.textContent).toContain(nom);
    expect(page.textContent).toContain('Il reste <un lit>');
    expect(page.textContent).toContain('30 km');
    expect(page.querySelectorAll('[data-jeu]')).toHaveLength(2);
    expect(jeuDuClic(page.querySelector('[data-zone="fenetre.gestes"] [data-jeu]'))).toEqual(suite.jeu);
    expect(jeuDuClic(page.querySelector('[data-zone="groupe.heros"] [data-jeu]'))).toEqual(fiche.jeu);
    const cour = page.querySelector('.paysage-route svg svg')!;
    expect(cour.querySelector('[data-role="marchand"]')).not.toBeNull();
    expect(cour.querySelectorAll('[data-role="soldat"]')).toHaveLength(enceinte === 'palissade' ? 3 : 2);
    cours.add(cour.innerHTML.replace(/relais-\w+-/g, ''));
  }
  expect(cours.size).toBe(3);
});
