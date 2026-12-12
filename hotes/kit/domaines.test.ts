// @vitest-environment jsdom
/** Le registre ne confond ni les établissements homonymes ni lieu et colonie. MyEdO/game#5236, #5993, #6503 */
import { expect, it } from 'vitest';
import { filtrerLesDomaines, registreDesDomaines, type Registre } from './domaines';

const domaines: Registre['domaines'] = ['La côte', 'La forêt'].map((nom, i) => ({
  id: String(i), nom, colonie: !i, ici: !i, faits: [{ libelle: 'Taille', valeur: '3' }],
  etablissements: [{
    id: 'moulin', nom: 'Le moulin', sorte: 'Atelier', entreprise: !!i,
    faits: [{ libelle: 'Tenu par', valeur: i ? '<Meunier>' : 'Village' }],
  }],
}));

it('les filtres reconnaissent les accents et le quartier, sans confondre les deux moulins', () => {
  const page = document.createElement('main');
  const registre = { domaines, entree: 'etablissements' } as const;
  page.innerHTML = registreDesDomaines(registre);
  filtrerLesDomaines(page, 'moulin foret');
  const visibles = page.querySelectorAll('[data-resultats] > :not([hidden])');
  expect(visibles).toHaveLength(1);
  expect(visibles[0].querySelector('[data-domaine]')?.getAttribute('data-domaine')).toBe('1');
  filtrerLesDomaines(page, 'auberge');
  expect(page.querySelector('[data-aucun-domaine]')?.hasAttribute('hidden')).toBe(false);
  page.innerHTML = registreDesDomaines(registre, { lieu: '1', etablissement: 'moulin' });
  expect(page.textContent).toContain('Entreprise');
  expect(page.textContent).toContain('<Meunier>');
  expect(page.textContent).not.toContain('Village');
  expect(page.querySelector('meunier')).toBeNull();
});

it('une colonie ouvre ses structures, un lieu ordinaire reste un lieu', () => {
  const registre = { domaines, entree: 'lieux' } as const;
  expect(registreDesDomaines(registre, { lieu: '0' })).toContain('Colonie');
  expect(registreDesDomaines(registre, { lieu: '0' })).toContain('data-etablissement="moulin"');
  expect(registreDesDomaines(registre, { lieu: '1' })).not.toContain('Colonie');
  expect(registreDesDomaines({ domaines: [], entree: 'lieux' }, { lieu: '0' })).toContain('data-recherche-domaine');
});
