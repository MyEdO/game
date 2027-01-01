// @vitest-environment jsdom
/** Le registre ne confond ni les établissements homonymes ni lieu et colonie. MyEdO/game#5236, #5993, #6503 */
import { expect, it } from 'vitest';
import { filtrerLeRegistre, registreDeScene, type Consultation, type Registre } from './registreDeScene';

const domaines: Registre['domaines'] = ['La côte', 'La forêt'].map((nom, i) => ({
  id: String(i), nom, colonie: i ? null : { ravitaillement: 0, stocks: [], paliers: [], menaces: [] }, ici: !i, faits: [{ libelle: 'Taille', valeur: '3' }],
  etablissements: [{
    id: 'moulin', nom: 'Le moulin', sorte: 'Atelier', entreprise: !!i,
    faits: [{ libelle: 'Tenu par', valeur: i ? '<Meunier>' : 'Village' }],
  }],
}));
/** La page du registre `r` à `choix`, posée. */
const lire = (r: Registre, choix?: Consultation) => {
  const page = document.createElement('main'), { titre, sousTitre, corps, pied } = registreDeScene(r, choix);
  page.innerHTML = corps + pied;
  return { titre, sousTitre, page, cibles: [...page.querySelectorAll<HTMLElement>('[data-domaine]')].map((b) => ({ ...b.dataset })) };
};

it('les filtres reconnaissent les accents et le quartier, sans confondre les deux moulins', () => {
  const registre = { domaines, entree: 'etablissements' } as const;
  const { page, sousTitre } = lire(registre);
  expect(sousTitre).toBe('2 établissements · 1 entreprise');
  const visibles = () => [...page.querySelectorAll<HTMLElement>('[data-resultats] > :not([hidden])')].map((b) => b.dataset.domaine);
  filtrerLeRegistre(page, 'moulin foret');
  expect([visibles(), page.querySelector('[data-aucun-domaine]')!.hasAttribute('hidden')]).toEqual([['1'], true]);
  filtrerLeRegistre(page, 'auberge');
  expect([visibles(), page.querySelector('[data-aucun-domaine]')!.hasAttribute('hidden')]).toEqual([[], false]);
  const moulin = lire(registre, { lieu: '1', etablissement: 'moulin' });
  expect([moulin.titre, moulin.sousTitre, moulin.page.querySelector('dd')!.textContent, moulin.page.querySelector('meunier')]).toEqual(['Le moulin', 'Entreprise · Atelier', '<Meunier>', null]);
  expect(moulin.cibles, 'la fiche mène au lieu').toEqual([{ domaine: '1' }]);
});

it('une colonie ouvre ses structures, un lieu ordinaire reste un lieu', () => {
  const registre = { domaines, entree: 'lieux' } as const;
  expect(lire(registre).sousTitre).toBe('2 lieux · 1 colonie');
  const colonie = lire(registre, { lieu: '0' });
  expect([colonie.titre, colonie.sousTitre, colonie.cibles]).toEqual(['La côte', 'Colonie', [{ domaine: '0', etablissement: 'moulin' }]]);
  expect(lire(registre, { lieu: '1' }).sousTitre).toBe('Lieu');
  expect(lire({ domaines: [], entree: 'lieux' }, { lieu: '0' }).page.querySelector('[data-recherche-domaine]'), 'une fiche absente rend la liste').not.toBeNull();
});

it('le pied d’une fiche offre la partie du groupe, la visite et la carte, quand le lieu les a', () => {
  const pied = (r: Partial<Registre>) => [...lire({ domaines, entree: 'lieux', ...r }, { lieu: '1' }).page.querySelectorAll('.gs-outil, .gs-appel')].map((b) => b.textContent);
  expect(pied({})).toEqual(['Liste', 'Sur la carte']);
  expect(pied({ carte: false, joueur: true, lieuxAExplorer: new Set(['1']) })).toEqual(['Liste', 'Explorer en 3D', 'Jouer d’ici']);
});
