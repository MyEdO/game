// @vitest-environment jsdom
/** Le registre ne confond ni les établissements homonymes ni lieu et colonie. MyEdO/game#5236, #5993, #6503 */
import { expect, it } from 'vitest';
import { filtrerLesDomaines, registreDesDomaines, type Registre } from './domaines';

const domaines: Registre['domaines'] = ['La côte', 'La forêt'].map((nom, i) => ({
  id: String(i), nom, colonie: i ? null : { ravitaillement: 1, stocks: [], paliers: [], menace: null }, ici: !i, faits: [{ libelle: 'Taille', valeur: '3' }],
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
  expect(registreDesDomaines(registre, { lieu: '1' })).not.toContain('panoramaDeLaColonie');
  expect(registreDesDomaines({ domaines: [], entree: 'lieux' }, { lieu: '0' })).toContain('data-recherche-domaine');
});

it('depuis le panorama en observation, le bâtiment ouvre la fiche de son entreprise sans ordre de jeu', () => {
  const page = document.createElement('main');
  const colonie = { ...domaines[0], etablissements: [
    ...domaines[0].etablissements,
    { id: 'coursiers', nom: 'Les messagers', sorte: 'Service de coursiers', entreprise: true,
      faits: [{ libelle: 'Dette', valeur: '9 CO' }, { libelle: 'Livraisons à pied', valeur: 'Bronze 4' }] },
  ] };
  const registre = { domaines: [colonie, domaines[1]], entree: 'lieux' } as const;
  page.innerHTML = registreDesDomaines(registre, { lieu: colonie.id });
  const panorama = page.querySelector('[data-primitive="panoramaDeLaColonie"]')!;
  expect(panorama.querySelectorAll('button[data-domaine][data-etablissement]')).toHaveLength(2);
  expect(panorama.querySelector('[data-jeu], [data-commande], [aria-pressed]')).toBeNull();
  const dessin = panorama.querySelector('[data-batiment="coursiers"] svg')!;
  const cible = dessin.closest<HTMLElement>('[data-domaine]')!.dataset;
  expect(cible).toMatchObject({ domaine: colonie.id, etablissement: 'coursiers' });
  page.innerHTML = registreDesDomaines(registre, { lieu: cible.domaine!, etablissement: cible.etablissement });
  expect(page.textContent).toContain('Entreprise · Service de coursiers');
  expect(page.textContent).toContain('9 CO');
  expect(page.textContent).toContain('Bronze 4');
  expect(page.querySelector('[data-domaine]:not([data-etablissement])')?.getAttribute('data-domaine')).toBe(colonie.id);
  expect(page.querySelector('[data-batiment]')).toBeNull();
});
