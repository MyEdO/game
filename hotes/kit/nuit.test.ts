// @vitest-environment jsdom
/** Le couchage, le repas et la fiche ont des gestes distincts. MyEdO/game#5236, #6497. */
import { expect, it } from 'vitest';
import { bouton, choix, ligne, type Entite } from '../../src/hote/elements';
import { jeuDuClic, type DessinsDeLHote } from './elements';
import { halteDeNuit } from './nuit';

const dessins: DessinsDeLHote = {
  icone: () => ({ trace: '' }), fond: () => '', paysage: () => '<svg data-bord></svg>', portrait: () => '<i></i>',
  motifs: { largeur: 100, hauteur: 100, dessins: {} }, decor: { largeur: 100, hauteur: 64 },
};
const dormir = bouton('fenetreValider@repos', 'Passer la nuit', { type: 'fenetreValider', args: ['repos'] });
const partir = bouton('fenetreFermer@repos', 'Reprendre la route', { type: 'fenetreFermer', args: ['repos'] });
const chambre = (id: string) => bouton('0', 'Chambre', { type: 'fenetreChoisir', args: ['repos', 'couchage', 'chambre', id] }, id === 'a', id === 'b' ? 'Pleine' : null);
const ration = (id: string) => bouton('1', 'Ration', { type: 'fenetreChoisir', args: ['repos', 'pitance', 'ration', id] });
const heros = (id: string): Entite => ({
  type: 'entite', id: 'heros/' + id, nom: id, ton: 'neutre', elements: [
    { type: 'portrait', id: 'portrait', combattant: id },
    bouton('fiche/' + id, 'Fiche', { fiche: { porteur: id } }),
    choix('couchage', 'Couchage', [chambre(id)], 'liste'),
    choix('pitance', 'Pitance', [ration(id)], 'liste'),
  ],
});

function zones(couche: 'halte-feu' | 'halte-toit' | 'lanterne-navire'): Parameters<typeof halteDeNuit>[0] {
  return {
    'fenetre.titre': [ligne('titre', 'La halte')], 'fenetre.etape': [],
    'fenetre.corps': [{ type: 'paysage', id: 'scene/paysage', paysage: [couche] }, ligne('repos/note', 'Prix du repas')],
    'fenetre.gestes': [partir, dormir], 'fenetre.reglages': [], 'groupe.heros': [heros('a'), heros('b')], 'groupe.gestes': [],
  };
}

it.each(['halte-feu', 'halte-toit'] as const)('conserve tous les gestes et le refus du second dormeur sous %s', (couche) => {
  const page = document.createElement('main');
  page.innerHTML = halteDeNuit(zones(couche), dessins, 'repos', '<div role="alert">Avis</div>');
  expect(page.querySelectorAll('.decor-de-nuit path').length).toBeGreaterThan(20);
  expect(page.textContent).toContain('Prix du repas');
  expect(page.querySelector('[role=alert]')?.textContent).toBe('Avis');
  expect(jeuDuClic(page.querySelector('[data-zone="fenetre.gestes"] .armee'))).toEqual(dormir.jeu);
  expect(jeuDuClic(page.querySelector('[data-zone="fenetre.gestes"] .retour'))).toEqual(partir.jeu);
  const cibles = page.querySelectorAll('[data-zone="groupe.heros"] [data-jeu]');
  expect(cibles).toHaveLength(6);
  expect(jeuDuClic(page.querySelector('.dormeur[aria-pressed=true] i'))).toEqual(chambre('a').jeu);
  expect(page.querySelector('.dormeur:disabled')?.getAttribute('title')).toBe('Pleine');
  expect([...cibles].map(jeuDuClic)).toContainEqual(ration('b').jeu);
  expect(page.querySelector('button button')).toBeNull();
});

it('à bord garde le paysage de la route et hors repos cède la scène', () => {
  expect(halteDeNuit(zones('lanterne-navire'), dessins, 'repos', '')).toContain('data-bord');
  expect(halteDeNuit(zones('halte-feu'), dessins, 'voyage', '')).toBe('');
});
