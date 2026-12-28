/**
 * La fiche de Codex d'un gabarit de créature dit ce qu'il change au profil, celle d'un navire son équipage, son allure et ses
 * Traits : tout ce que la donnée porte. Fixtures déclarées au seam des datasets. #7656
 */
import { describe, expect, it } from 'vitest';
import { poserLeDataset } from '../../data/datasetDeTest.testkit';
import { composer } from '../../data/schemas/catalogue/catalogue';
import { BIBLIOTHEQUE } from '../../data/_racines-vivantes.generated';
import { codexLookupById } from './registry';
import type { CodexRow } from './fiche';

const SOURCE = { book: 'livre-de-base', page: 0 };
const gabarit = (id: string, plus: object) => ({ id, type: 'creatureTemplates', label: id, source: SOURCE, characteristics: {}, ...plus });

poserLeDataset('creatureTemplates', (livre) => [...livre,
  gabarit('complet-de-test', {
    characteristics: { force: 10, agilite: -5 }, caracteristiquesFixees: { intelligence: 0 }, moitie: { characteristics: ['capacite-de-tir'], traits: ['vol'] },
    movement: -1, skills: [{ plus: 20, emplacements: [{ id: 'calme' }] }, { plus: 5, emplacements: [{ id: 'esquive' }] }],
    talents: [{ id: 'coup-puissant', times: 2 }], ajouteTraits: [{ id: 'armure', value: 3 }], retireTraits: ['fabrique'],
    spells: { mineure: 3, domain: 2, parDomaine: [{ domain: { id: 'necromancie' }, count: 1 }] }, dotations: [{ id: 'dague' }],
    options: [
      { id: 'arc', dotations: [{ id: 'arc' }] },
      { id: 'tireur', skills: [{ plus: 10, emplacements: [{ id: 'projectiles', spec: 'arc' }] }], requiert: { id: 'arc' }, pour: ['gobelin'] },
      { id: 'cuirasse', ajouteTraits: [{ id: 'armure', value: 5, matiere: 'chaos' }] },
    ],
    exclut: ['troll'], exclusif: 'groupe-de-test', requiert: { id: 'voisin-de-test' },
  }),
  gabarit('voisin-de-test', { exclusif: 'groupe-de-test', seulement: ['ogre'], admet: { traits: ['vol'], tailleMax: 'grande' } }),
] as never);
poserLeDataset('vehicles', (livre) => [...livre, {
  ...livre.find((v) => v.id === 'barge-fluviale')!, id: 'navire-de-test', label: 'navire-de-test',
  propulsions: [{ propulsion: { id: 'voile' }, m: 7, crew: 12 }], manoeuvre: -1, ship: { crew: 20, longueurM: 40, capacity: 650, traits: [{ id: 'renforce', value: 2 }] },
}] as never);

const fiche = (categorie: string, id: string) => codexLookupById(categorie, id, BIBLIOTHEQUE, composer(BIBLIOTHEQUE, { regles: {}, coeur: '4e' }))!;
const dit = (r: CodexRow): string => (r.t === 'kv' ? `${r.k} : ${r.v}` : r.t === 'ref' ? r.show : 'label' in r ? r.label : r.t);
const sections = (categorie: string, id: string) => Object.fromEntries(fiche(categorie, id).sections!.map((s) => [s.title, s.rows.map(dit)]));
const faits = (categorie: string, id: string) => Object.fromEntries(fiche(categorie, id).meta!.map((f) => [f.label, f.value]));

describe('la fiche d’un gabarit de créature', () => {
  it('dit chaque changement au profil', () => {
    expect(faits('creatureTemplates', 'complet-de-test')).toEqual({ Mouvement: '−1', 'Après le gabarit': 'voisin-de-test' });
    expect(sections('creatureTemplates', 'complet-de-test')).toEqual({
      'Caractéristiques à ajouter': ['CT : ÷ 2', 'F : +10', 'Ag : −5', 'Int : = 0'],
      Compétences: ['+20', 'Calme', '+5', 'Esquive'],
      Talents: ['Coup puissant 2'],
      'Traits ajoutés': ['Armure 3'],
      'Traits retirés': ['Fabriqué'],
      'Indice divisé par deux': ['Vol'],
      Sorts: ['Magie mineure : 3', 'Son Domaine et les Arcanes : 2', 'Nécromancie : 1'],
      Possessions: ['Dague'],
      'Au choix, en plus': ['Arc : —', 'Projectiles (Arc) +10 : avec Arc, Gobelin', 'Armure 5 (armure du Chaos) : —'],
      'Jamais pour ces créatures': ['Troll'],
      'Jamais avec ces gabarits': ['voisin-de-test'],
    });
  });

  it('dit les créatures qui le prennent, par leur nom puis par leur profil', () => {
    expect(fiche('creatureTemplates', 'voisin-de-test').sections!.filter((s) => s.title === 'Pour ces créatures seulement').map((s) => s.rows.map(dit)))
      .toEqual([['Ogre'], ['Traits : Vol', 'Taille maximale : Grande']]);
  });
});

describe('la fiche d’un navire', () => {
  it('dit sa taille, son équipage, sa manœuvre, sa capacité, son allure et ses Traits', () => {
    expect(faits('vehicles', 'navire-de-test')).toMatchObject({ Longueur: '40 m', Équipage: '20', Manœuvrabilité: '−1 DR', Capacité: '650' });
    expect(sections('vehicles', 'navire-de-test')).toMatchObject({ Propulsions: ['Voile : M7 (équipage 12)'], 'Traits de navire': ['Renforcé 2'] });
  });

  it('tait la manœuvre nulle ; un véhicule de route garde son chargement', () => {
    expect(faits('vehicles', 'barge-fluviale').Manœuvrabilité).toBeUndefined();
    expect(faits('vehicles', 'charrette').Chargement).toBe('25');
  });
});
