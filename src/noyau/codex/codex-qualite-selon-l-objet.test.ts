/** La fiche d'une Qualité : ce qu'elle donne selon l'objet, au fourreau, et la fiche de celle qu'elle confère. ADE II 21 l.210, l.222 */
import { describe, expect, it } from 'vitest';
import { catalogueAvec } from '../../data/catalogueAvec.testkit';
import { qualiteDeFixture } from '../../engine/bouclierDuCrb.testkit';
import { categoryByKey } from './registry';
import { bibliothequeDe } from '../../data/schemas/catalogue/catalogue';

const qualite = (id: string, champs: object) => ({ ...qualiteDeFixture(id, {}), ...champs });
const cat = catalogueAvec({
  'qualities.json': [
    qualite('donnee-fx', {}), qualite('otee-fx', {}),
    qualite('double-fx', { agit: 'fourreau', selonLObjet: [
      { type: 'melee', confere: [{ id: 'donnee-fx' }], remove: ['otee-fx'] },
      { type: 'distance', passive: [{ op: 'charMod', characteristic: 'initiative', mod: 10 }] },
    ] }),
  ],
} as never, { regles: {}, coeur: '4e' }); // ids de fixture hors de l'index des ids (`catalogueAvec`)
const fiche = (id: string) => categoryByKey('qualities', bibliothequeDe(cat), cat)!.items.find((i) => i.id === id)!;
const texte = (v: unknown) => JSON.stringify(v ?? []);

describe('la fiche d’une Qualité au Codex', () => {
  it('chaque type d’arme a ses sections, qui citent les Qualités conférées et retirées', () => {
    const sections = fiche('double-fx').sections!.map((s) => [s.title, texte(s.rows)] as const);
    expect(sections.slice(0, 3).map(([titre]) => titre)).toEqual(['Qualités conférées (Corps à corps)', 'Qualités retirées (Corps à corps)', 'Modificateurs (À distance)']);
    expect(sections.map(([, rangees]) => ['donnee-fx', 'otee-fx'].filter((id) => rangees.includes(id))).slice(0, 2)).toEqual([['donnee-fx'], ['otee-fx']]);
  });
  it('dit qu’elle agit au fourreau, et la Qualité conférée la cite en retour', () => {
    expect(texte(fiche('double-fx').meta)).toContain('Même au fourreau');
    expect(texte(fiche('donnee-fx').sections)).toContain('double-fx');
  });
});

/** DPG 33 l.7, l.29-33, l.43 ; DPG 34 l.119 ; DPG 26 l.43 */
describe('les runes et leurs formes au Codex', () => {
  const source = { book: 'guide-des-nains', page: 1 };
  const objet = (id: string, champs: object = {}) => ({ id, type: 'trappings', label: id, accord: 'féminin', categorie: 'trapping', subType: null, qualities: [], price: null, availability: null, source, ...champs });
  const runique = catalogueAvec({
    'trappings.json': [objet('support-fx'), objet('voisin-fx', { consumable: { id: 'support-fx' } }), objet('etendu-fx'), objet('enclume-fx', { modsDOuvrage: [{ skill: { id: 'forgeage-de-runes' }, value: 20 }] })],
    'artefacts.json': [{ id: 'forme-fx', type: 'artefacts', label: 'Forme fx', accord: 'feminin', source, maison: 'raison-fx', runique: {
      supports: { groupes: ['escrime'], matiere: 'metal', objets: ['support-fx'] }, voisins: { objets: ['voisin-fx'] }, malusDesVoisins: -20, etendueA: ['etendu-fx'], radiusM: 6, supportsAuRayonDouble: ['support-fx'],
    } }],
    'qualities.json': [
      qualite('rune-fx', { artefacts: ['forme-fx'], rune: { dr: 10 } }), qualite('reine-fx', { artefacts: ['forme-fx'], rune: { dr: 20, majeure: true } }), qualite('trouvee-fx', { artefacts: ['forme-fx'], rune: {} }),
    ],
  } as never, { regles: {}, coeur: '4e' }); // ids de fixture hors de l'index des ids (`catalogueAvec`)
  const vue = (categorie: string, id: string) => categoryByKey(categorie, bibliothequeDe(runique), runique)!.items.find((i) => i.id === id)!;
  const faits = (categorie: string, id: string) => Object.fromEntries((vue(categorie, id).meta ?? []).map((f) => [f.label, f.value]));
  const montres = (categorie: string, id: string) => Object.fromEntries((vue(categorie, id).sections ?? []).map((s) => [s.title, s.rows.map((r) => ('show' in r ? r.show : texte(r)))]));

  it('un objet aux effets d’un autre le nomme', () => {
    expect(montres('trappings', 'voisin-fx')['Mêmes effets que']).toEqual([expect.stringContaining('support-fx')]);
  });

  it('une rune dit ses DR, ou qu’elle ne se grave pas, et si elle est maîtresse', () => {
    expect(['rune-fx', 'reine-fx', 'trouvee-fx'].map((id) => [faits('qualities', id)['DR pour la graver'], faits('qualities', id)['Rune maîtresse']]))
      .toEqual([['10', undefined], ['20', 'une seule par objet'], ['ne se grave pas', undefined]]);
  });
  it.each([['qualities', 'rune-fx'], ['artefacts', 'forme-fx']])('%s : les supports, les voisins à leur malus et les pièces étendues', (categorie, id) => {
    expect(montres(categorie, id)).toMatchObject({
      'Supports : Forme fx': ['Escrime (métal)', 'support-fx'], 'Supports voisins (-20 au Test) : Forme fx': ['voisin-fx'], 'Bienfait étendu : Forme fx': ['etendu-fx'],
    });
  });
  it('seule la section des voisins porte la raison maison de sa forme', () => {
    expect((vue('qualities', 'rune-fx').sections ?? []).filter((s) => s.maison !== undefined).map((s) => [s.title, s.maison])).toEqual([['Supports voisins (-20 au Test) : Forme fx', 'raison-fx']]);
  });
  it('une forme dit son rayon et ce qui le double, un objet ce qu’il ajoute aux ouvrages', () => {
    expect([faits('artefacts', 'forme-fx')['Rayon de la rune'], montres('artefacts', 'forme-fx')['Supports au rayon doublé'], montres('trappings', 'enclume-fx')['Tests étendus des ouvrages']])
      .toEqual(['6 m', ['support-fx'], ['Forgeage de runes +20']]);
  });
});
