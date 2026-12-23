// @vitest-environment jsdom
import { expect, it } from 'vitest';
import { bouton, ligne } from '../../src/hote/elements';
import { jeuDuClic, type DessinsDeLHote } from './elements';
import { decisionDuGroupe, decisionEnScene } from './decision';

const dessins: DessinsDeLHote = {
  icone: () => ({ trace: '' }), fond: () => '', paysage: () => '', portrait: () => '',
  motifs: { largeur: 100, hauteur: 100, dessins: {} }, decor: { largeur: 100, hauteur: 64 },
};
it.each(['butin', 'destin', 'corruption', 'cascade/competence'])(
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

it.each(['cascade/competence', 'corruption', ''])('le jet actif utilise le bandeau commun quelle que soit la disposition « %s »', (disposition) => {
  const action = bouton('valider', 'Valider', { type: 'jetValider', args: ['cascade'] });
  const page = document.createElement('div');
  page.innerHTML = decisionDuGroupe({
    'fenetre.titre': [ligne('titre', 'Résistance')], 'fenetre.etape': [],
    'fenetre.corps': [{ type: 'jet', id: 'test', ton: 'reussite', qui: 'Mira', combattant: null, libelle: 'Résistance',
      cible: '≤ 45', resultat: '32', dr: 'DR +1', verdict: 'Réussite', modificateurs: [], detail: null }],
    'fenetre.gestes': [action], 'fenetre.reglages': [],
  }, dessins, disposition);
  expect(page.querySelector('[data-place="fenetre/gauche"] .camp-du-jet')?.textContent).toContain('Mira');
  expect(page.querySelector('[data-place="fenetre/centre"]')?.textContent).toContain('Réussite · DR +1');
  expect(jeuDuClic(page.querySelector('#suites [data-jeu]'))).toEqual(action.jeu);
});

it('ouverte pendant l’interlude, la fenêtre prend le bas de sa scène, qui reste derrière elle sans son bandeau ni ses gestes', () => {
  const lancer = bouton('lancer', 'Lancer', { type: 'jetLancer', args: ['cascade'] });
  const clore = bouton('clore', 'Clore', { type: 'fenetreFermer', args: ['interlude'] });
  const repit = { selection: {}, zones: {
    'fenetre.titre': [ligne('titre', 'Entre deux aventures')], 'fenetre.gestes': [clore],
    'fenetre.corps': [{ type: 'entite' as const, id: 'repit/mira', nom: 'Mira', ton: 'neutre' as const, elements: [] }],
  } };
  const page = document.createElement('div');
  page.innerHTML = decisionEnScene({ 'fenetre.titre': [ligne('titre', 'Ragot')], 'fenetre.corps': [ligne('texte', 'Détail')], 'fenetre.gestes': [lancer] }, dessins, { repit });
  expect(page.querySelector('.interlude #titre')?.textContent).toContain('Entre deux aventures');
  expect(page.querySelector('.interlude .scene-fixe > .fenetre-au-role')?.textContent).toContain('Ragot');
  expect([...page.querySelectorAll('[data-jeu]')].map((b) => jeuDuClic(b))).toEqual([lancer.jeu]);
});
