// @vitest-environment jsdom
/** Le socle choisit un héros. Les postes et la station conservent leurs gestes distincts. MyEdO/game#5236. */
import { expect, it } from 'vitest';
import { bouton, puce, type Entite } from '../../src/hote/elements';
import { bordDuNavire } from './bord';
import { jeuDuClic, type DessinsDeLHote } from './elements';

const dessins: DessinsDeLHote = {
  icone: () => ({ trace: '' }), fond: () => '', paysage: () => '', portrait: () => '',
  motifs: { largeur: 100, hauteur: 100, dessins: {} }, decor: { largeur: 100, hauteur: 64 },
};
const navire: Entite = { type: 'entite', id: 'bord/navire', nom: 'La Sterne', ton: 'neutre',
  elements: [puce('jour', 'Jour', '8'), puce('marins', 'Marins', '15')] };
const membre = (id: string): Entite => ({
  type: 'entite', id: 'bord/heros/' + id, nom: id, ton: 'neutre',
  elements: [
    bouton('poste/capitaine', 'Capitaine', { type: 'affecterAuRoleABord', args: [id, 'capitaine'] }),
    bouton('station/pont', 'Pont', { type: 'affecterALaStation', args: [id, 'pont'] }, true),
  ],
});

it('le rôle et la station se règlent pour le héros choisi, avec retour à la traversée', () => {
  const z = { 'fenetre.corps': [navire, membre('greta'), membre('mira')], 'fenetre.gestes': [], 'groupe.heros': [] };
  const page = document.createElement('div');
  expect(bordDuNavire(z, dessins, 'voyage', '')).toBe('');
  page.innerHTML = bordDuNavire(z, dessins, 'postesDeBord', '', 'mira');
  expect(page.querySelector('[data-bord-heros="mira"]')?.getAttribute('aria-pressed')).toBe('true');
  expect(jeuDuClic(page.querySelector('[data-id="poste/capitaine"]'))).toEqual({ type: 'affecterAuRoleABord', args: ['mira', 'capitaine'] });
  expect(jeuDuClic(page.querySelector('[data-id="station/pont"]'))).toEqual({ type: 'affecterALaStation', args: ['mira', 'pont'] });
  expect(page.querySelector('[data-bord="retour"]')).not.toBeNull();
});

it('une semaine reste ouverte jusqu’à validation, les refus et les choix sont individuels', () => {
  const activite = { type: 'fenetreChoisir', args: ['activitesEnMer', 'activite', 'cartographie', 'greta'] };
  const valider = { type: 'fenetreValider', args: ['activitesEnMer'] };
  const h = membre('greta');
  h.elements = [
    bouton('activite/cartographie', 'Cartographie', activite),
    bouton('activite/entrainement-equipage', 'Entraînement', activite, false, 'Aucun marin'),
  ];
  const z = { 'fenetre.corps': [navire, h], 'fenetre.gestes': [bouton('fenetreValider@activitesEnMer', 'Valider', valider)], 'groupe.heros': [] };
  const page = document.createElement('div');
  page.innerHTML = bordDuNavire(z, dessins, 'activitesEnMer', '');
  expect(jeuDuClic(page.querySelector('[data-id="activite/cartographie"]'))).toEqual(activite);
  expect(page.querySelector('button[disabled][data-bulle="Aucun marin"]')).not.toBeNull();
  expect(jeuDuClic(page.querySelector('[data-zone="fenetre.gestes"] button'))).toEqual(valider);
  expect(page.querySelector('[data-bord="retour"]')).toBeNull();
});
