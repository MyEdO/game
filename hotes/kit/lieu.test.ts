// @vitest-environment jsdom
/** Le registre de l'interlude reste séparé des héros. MyEdO/game#5236, #6503, #5481 */
import { expect, it } from 'vitest';
import type { Entite } from '../../src/hote/elements';
import { appelDuFormulaire, type DessinsDeLHote } from './elements';
import { lieu } from './lieu';

const dessins: DessinsDeLHote = {
  icone: () => ({ trace: '' }), fond: () => '', paysage: () => '', portrait: () => '',
  motifs: { largeur: 100, hauteur: 100, dessins: {} }, decor: { largeur: 100, hauteur: 64 },
};
const soldat: Entite = {
  type: 'entite', id: 'repit/soldat', nom: 'Soldat', ton: 'neutre',
  elements: [{
    type: 'formulaire', verbe: 'fenetreChoisir', id: 'apport/soldat', refus: null, focus: false, libelle: 'Apport',
    champs: [
      { type: 'fixe', id: 'fenetre', nom: 'fenetre', valeur: 'interlude', optionnel: false },
      { type: 'fixe', id: 'axe', nom: 'axe', valeur: 'apport', optionnel: false },
      { type: 'saisieNombre', id: 'valeur', nom: 'valeur', valeur: 0, min: 0, max: 2400, pas: 1, libelle: 'Apport', optionnel: false, ton: 'neutre' },
      { type: 'fixe', id: 'pid', nom: 'pid', valeur: 'soldat', optionnel: false },
    ],
  }],
};
const colonie: Entite = {
  type: 'entite', id: 'domaine/comptoir', nom: 'Comptoir', ton: 'neutre',
  elements: [{ type: 'entite', id: 'etablissement/ferme', nom: 'Ferme', ton: 'neutre',
    elements: [{ type: 'puce', id: 'fait/0', libelle: 'Structure', valeur: 'Vacante', ton: 'neutre', detail: null, jeu: null }] }],
};

it('le domaine ouvre ses structures sans prendre une place du groupe ni devenir un héros sélectionnable', () => {
  const page = document.createElement('main');
  page.innerHTML = lieu({ 'fenetre.corps': [colonie, soldat] }, dessins, { service: 'domaines' });
  expect(page.querySelectorAll('.habitant')).toHaveLength(1);
  expect(page.querySelector('.habitant')?.textContent).toContain('Soldat');
  expect(page.querySelector('[data-service="domaines"]')?.getAttribute('aria-pressed')).toBe('true');
  expect(page.querySelector('.services')?.textContent).toContain('Ferme');
  expect(page.querySelector('.services')?.textContent).toContain('Vacante');
});

it('l’apport saisi passe au bon associé par un argument numérique', () => {
  const page = document.createElement('main');
  page.innerHTML = lieu({ 'fenetre.corps': [soldat] }, dessins);
  expect(page.querySelector('[data-service="domaines"]')).toBeNull();
  const formulaire = page.querySelector('form')!;
  formulaire.querySelector('input[type="number"]')!.setAttribute('value', '240');
  expect(appelDuFormulaire(formulaire)).toEqual({ type: 'fenetreChoisir', args: ['interlude', 'apport', 240, 'soldat'] });
});
