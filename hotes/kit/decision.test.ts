// @vitest-environment jsdom
import { expect, it } from 'vitest';
import { bouton, ligne } from '../../src/hote/elements';
import { jeuDuClic, type DessinsDeLHote } from './elements';
import { decisionDuGroupe } from './decision';

const dessins: DessinsDeLHote = {
  icone: () => ({ trace: '' }), fond: () => '', paysage: () => '', portrait: () => '',
  motifs: { largeur: 100, hauteur: 100, dessins: {} }, decor: { largeur: 100, hauteur: 64 },
};
it.each(['butin', 'finDeSeance', 'soins', 'infirmerie', 'destin', 'corruption', 'cascade/competence'])(
  'préserve les choix et les refus de %s', (disposition) => {
    const action = bouton('valider', 'Valider', { type: 'fenetreValider', args: [disposition] });
    const page = document.createElement('div');
    page.innerHTML = decisionDuGroupe({
      'fenetre.titre': [ligne('titre', 'Une décision')], 'fenetre.etape': [],
      'fenetre.corps': [ligne('texte', 'Détail')], 'fenetre.gestes': [action],
      'fenetre.reglages': [{ ...action, id: 'refus', refus: 'Indisponible' }],
    }, dessins, disposition);
    expect(page.textContent).toContain('Détail');
    expect(page.querySelector('[data-id="refus"]:disabled')?.getAttribute('data-bulle')).toBe('Indisponible');
    expect(jeuDuClic(page.querySelector('[data-id="valider"]'))).toEqual(action.jeu);
  },
);
