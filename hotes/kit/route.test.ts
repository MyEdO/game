// @vitest-environment jsdom
/** Le trajet à pied, la traversée et le récit de la route. MyEdO/game#5236, #6504. */
import { expect, it } from 'vitest';
import { bouton, choix, ligne, type Paysage } from '../../src/hote/elements';
import { jeuDuClic, type DessinsDeLHote } from './elements';
import { routeDeVoyage } from './route';

const dessins: DessinsDeLHote = {
  icone: () => ({ trace: '' }), fond: () => '', paysage: (ids) => ids.map((id) => `<g data-couche="${id}"/>`).join(''), portrait: () => '',
  motifs: { largeur: 100, hauteur: 100, dessins: {} }, decor: { largeur: 100, hauteur: 64 },
};
const partir = bouton('jetLancer@cascade', 'Tout résoudre', { type: 'jetLancer', args: ['cascade'] });
const lancer = bouton('jetLancer@cascadeEnBande', 'Lancer', { type: 'jetLancer', args: ['cascadeEnBande', 'soldat'] });
const fiche = bouton('fiche/soldat', 'Fiche', { fiche: { porteur: 'soldat' } });
const cadence = bouton('jourParJour', 'Jour par jour', { type: 'fixerLaCadence', args: ['jourParJour'] });

function zones(paysage: Paysage['paysage']): Parameters<typeof routeDeVoyage>[0] {
  return {
    'fenetre.titre': [ligne('titre', 'Voyage')], 'fenetre.etape': [ligne('etape', 'Postes de l’étape')],
    'fenetre.corps': [
      { type: 'paysage', id: 'scene/paysage', paysage }, ligne('scene/jour', 'Festag'),
      ligne('voyage/titre', 'Route du comptoir'), choix('voyage/cadence', 'Cadence', [cadence]),
    ],
    'fenetre.reglages': [], 'fenetre.gestes': [{ ...partir, focus: true }],
    'groupe.heros': [{ type: 'entite', id: 'heros/soldat', ton: 'neutre', nom: 'Héros <A>', elements: [fiche, lancer] }],
    'groupe.gestes': [], 'exploration.gestes': [],
  };
}

it('la route et la mer gardent leurs calques, la cadence et les commandes des deux zones de la recette', () => {
  for (const couche of ['equipage-pied', 'relief-mer'] as const) {
    const page = document.createElement('div');
    page.innerHTML = routeDeVoyage(zones(['ciel-jour', couche]), dessins, 'voyage', '<span role="alert">Refus</span>');
    expect(page.querySelector(`[data-couche="${couche}"]`)).not.toBeNull();
    expect(page.textContent).toContain('Héros <A>');
    expect(page.querySelector('button button')).toBeNull();
    expect(page.querySelector('[role=alert]')?.textContent).toBe('Refus');
    expect(jeuDuClic(page.querySelector('[data-zone="fenetre.gestes"] .armee'))).toEqual(partir.jeu);
    expect(jeuDuClic(page.querySelector('[data-id="jourParJour"]'))).toEqual(cadence.jeu);
    expect([...page.querySelectorAll('[data-zone="groupe.heros"] [data-jeu]')].map(jeuDuClic)).toEqual([lancer.jeu, fiche.jeu]);
  }
});

it('le récit permet de continuer et les autres dispositions gardent leur propre écran', () => {
  const z = zones([]);
  const suite = bouton('suite', 'Continuer', { type: 'fenetreFermer', args: ['recitDeVoyage'] });
  const page = document.createElement('div');
  page.innerHTML = routeDeVoyage({ ...z, 'fenetre.corps': [ligne('recit/issue', 'Arrivée')], 'fenetre.gestes': [suite] }, dessins, 'recitDeVoyage', '');
  expect(jeuDuClic(page.querySelector('[data-zone="fenetre.gestes"] [data-jeu]'))).toEqual(suite.jeu);
  expect(routeDeVoyage(z, dessins, 'repos', '')).toBe('');
  expect(routeDeVoyage(z, dessins, 'interlude', '')).toBe('');
});
