// @vitest-environment jsdom
/** L'épreuve hors d'un combat à la fenêtre du bas de l'ancien kit. MyEdO/game#7160, #7875 */
import { expect, it } from 'vitest';
import { bouton, ligne, type Jet } from '../../src/hote/elements';
import { jeuDuClic, type DessinsDeLHote } from '../kit/elements';
import { epreuveDuGroupe, fenetreHorsDuCombat } from './epreuve';

const dessins: DessinsDeLHote = {
  icone: () => ({ trace: '' }), fond: () => '', paysage: () => '', portrait: (id) => `<i data-qui="${id}"></i>`,
  motifs: { largeur: 100, hauteur: 100, dessins: {} }, decor: { largeur: 100, hauteur: 64 },
};
const poser = (html: string) => Object.assign(document.createElement('main'), { innerHTML: html });

it('chaque testeur de la bande garde ses gestes : ceux du Test en cours en plaques, ceux des autres repliés à leur nom', () => {
  const partir = bouton('jetLancer@cascade*', 'Tout lancer', { type: 'jetLancer', args: ['cascade'] });
  const jet = (qui: string, k: number): Jet => ({ type: 'jet', id: `rangee/${k}`, ton: 'neutre', qui, combattant: qui, libelle: 'Initiative', cible: '≤ 32', resultat: null, dr: null, verdict: null, modificateurs: [], detail: null });
  const quatre = (qui: string) => ['Relancer', 'Ajouter un DR', 'Réussir à coup sûr', 'Pactiser'].map((nom, k) =>
    bouton(`jetGeste${k}@cascadeEnBande/${qui}`, nom, { type: 'jetRelancer', args: ['cascadeEnBande', qui, String(k)] }));
  const bande = ['wanda', 'harbull', 'werner'], gestes = [partir, ...bande.flatMap(quatre)];
  const page = poser(epreuveDuGroupe({ 'fenetre.corps': bande.map(jet), 'fenetre.gestes': gestes }, dessins));
  expect(page.querySelectorAll('#suites [data-place^="fenetre/plaque-"]'), 'les quatre gestes de Wanda et la suite').toHaveLength(5);
  const replies = page.querySelector('.menu-de-gestes')!.textContent!;
  expect(bande.filter((qui) => replies.includes(qui))).toEqual(['harbull', 'werner']);
  expect([...page.querySelectorAll('[data-jeu]')].map(jeuDuClic), 'aucun geste perdu').toEqual(expect.arrayContaining(gestes.map((g) => g.jeu)));
});

it('un choix de plus de réponses que de cartes, même donné en liste, se pagine au large et garde sa consigne', () => {
  const page = poser(fenetreHorsDuCombat({ 'fenetre.titre': [ligne('titre', 'Journée de route')], 'fenetre.etape': [ligne('etape', 'Mira')],
    'fenetre.reglages': [{ type: 'liste', id: 'choix', libelle: 'Choisir', ton: 'neutre', focus: false, refus: null,
      valeurs: ['Naviguer', 'Camper', 'Cuisiner', 'Chasser', 'Récupérer'].map((n) => bouton(n, n, { type: 'fenetreChoisir', args: ['cascade', 'choix', n] })) }] }, dessins));
  expect(page.querySelector('#jet [data-place="fenetre/gauche"]')?.textContent).toBe('Mira');
  expect([...page.querySelectorAll('#jet [data-place="fenetre/large"] .paginee > .carte:not([hidden])')].map((c) => c.textContent)).toEqual(['Naviguer', 'Camper', 'Cuisiner']);
});
