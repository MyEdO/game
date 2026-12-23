// @vitest-environment jsdom
import { expect, it } from 'vitest';
import { bouton, ligne } from '../../src/hote/elements';
import { jeuDuClic, type DessinsDeLHote } from './elements';
import { decisionDuGroupe, decisionEnScene } from './decision';

const dessins: DessinsDeLHote = {
  icone: () => ({ trace: '' }), fond: () => '', paysage: () => '', portrait: () => '',
  motifs: { largeur: 100, hauteur: 100, dessins: {} }, decor: { largeur: 100, hauteur: 64 },
};
it.each(['butin', 'destin', 'corruption'])(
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

it.each([
  ['Accepter le colis', 'Accepter le colis', 'Mira'],
  ['Le prédateur bondit. Encaisser son attaque plutôt que de le laisser faire ?', 'Décision', 'Le prédateur bondit. Encaisser son attaque plutôt que de le laisser faire ?Mira'],
])('le choix d’une cascade sans dé dit sa question et le prix de chaque carte, son titre au ruban s’il est court : %s', (titre, ruban, consigne) => {
    const page = document.createElement('div'), oui = { ...bouton('oui', 'Oui', { type: 'fenetreChoisir', args: ['cascade', 'choix', 'oui'] }), detail: 'Bourse : +200 CO' };
    page.innerHTML = decisionEnScene({ 'fenetre.titre': [ligne('titre', titre)], 'fenetre.etape': [ligne('etape', 'Mira')],
      'fenetre.reglages': [{ type: 'choix', id: 'choix', libelle: 'Réponse', ton: 'neutre', focus: false, refus: null, valeurs: [oui, { ...oui, id: 'non', libelle: 'Non', detail: null }] }] }, dessins, { disposition: 'cascade/choix' });
    expect(page.querySelector('#jet > .ruban')?.textContent).toBe(ruban);
    expect(page.querySelector('#jet [data-place="fenetre/gauche"]')?.textContent).toBe(consigne);
    expect([...page.querySelectorAll('#jet [data-place^="fenetre/carte-"]')].map((c) => c.textContent)).toEqual(['OuiBourse : +200 CO', 'Non']);
  },
);

const jet = { type: 'jet' as const, id: 'jet', ton: 'reussite' as const, qui: 'Mira', combattant: null, libelle: 'Résistance',
  cible: '≤ 45', resultat: '32', dr: 'DR +1', verdict: 'Réussite', modificateurs: [], detail: null };

it.each(['cascade/competence', 'corruption', ''])('le jet se lit à la fenêtre du combat, à même la scène, quelle que soit la disposition « %s »', (disposition) => {
  const action = bouton('valider', 'Valider', { type: 'jetValider', args: ['cascade'] });
  const page = document.createElement('div');
  page.innerHTML = decisionEnScene({
    'fenetre.titre': [ligne('titre', 'Résistance')], 'fenetre.corps': [jet], 'fenetre.gestes': [action], 'fenetre.reglages': [],
  }, dessins, { disposition, avis: 'Refusé' });
  expect(page.querySelector('.scene-fixe > #jet [data-place="fenetre/gauche"] .camp')?.textContent).toContain('Mira');
  expect(page.querySelector('.scene-fixe > .avis-de-la-scene')?.textContent).toBe('Refusé');
  expect(jeuDuClic(page.querySelector('#suites [data-jeu]'))).toEqual(action.jeu);
});

it('ceux qui portent chacun leur Test tiennent dans la même fenêtre, celui qui joue en lumière, sans colonne à part', () => {
  const lancer = bouton('lancer', 'Lancer', { type: 'jetLancer', args: ['cascade'] });
  const heros = ['Mira', 'Tomas'].map((nom, k) => ({ type: 'entite' as const, id: `heros/${k}`, ton: 'neutre' as const, nom, elements: [
    { ...jet, id: `jet/${k}`, qui: nom, ...(k ? { resultat: null, dr: null, verdict: null } : {}) }, ...(k ? [lancer] : []),
  ] }));
  const page = document.createElement('div');
  page.innerHTML = decisionEnScene({ 'fenetre.titre': [ligne('titre', 'Campement')], 'groupe.heros': heros }, dessins, { disposition: 'cascade/epreuve' });
  expect([...page.querySelectorAll('#jet .lanceur')].map((l) => l.classList.contains('courant'))).toEqual([false, true]);
  expect(page.querySelector('#jet [data-place="fenetre/gauche"]')?.textContent).toContain('Tomas');
  expect(page.querySelector('.decideurs')).toBeNull();
  expect([...page.querySelectorAll('#suites [data-jeu]')].map((b) => jeuDuClic(b))).toEqual([lancer.jeu]);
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
  expect(page.querySelector('.interlude .scene-fixe > #jet')?.textContent).toContain('Ragot');
  expect([...page.querySelectorAll('[data-jeu]')].map((b) => jeuDuClic(b))).toEqual([lancer.jeu]);
});
