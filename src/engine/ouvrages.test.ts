/** LDB 23 l.74-100 ; CRB 048 l.98-127 ; LSS 42 l.15-73 */
import { describe, expect, it } from 'vitest';
import { resolution } from './resolution.testkit';
import { craftSpecOf, ouvrageDArtisanat } from './activities';
import { coteDeLaPose, coteDeLOuvrage, ouvrageDePoseDe, optionsPrises, ouvragesPoursuivis } from './ouvrages';
import { BAREME_DE_TEST } from './ouvrages.testkit';
import type { OuvrageEnCours } from './types';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { parserSousCatalogue } from '../data/schemas/catalogue/references';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { ouvrageDActiviteSchema, type OuvrageFixe } from '../data/schemas/grammaire/ouvrage';

const source = { book: 'livre-de-test', page: 1 };
const cat = catalogueDeTest({
  'books.json': [{ id: 'livre-de-test', type: 'books', label: 'Livre de test', abbr: 'T', langue: 'VF', folder: null }],
  'regles.json': [BAREME_DE_TEST],
  'trappings.json': [
    { id: 'objet-d-argent', type: 'trappings', label: 'Objet', accord: 'masculin', categorie: 'trapping', subType: null, availability: 'rare', qualities: [], price: { gold: 0, silver: 5, brass: 0 }, source },
  ],
});

describe('coteDeLOuvrage — les DR à réunir, écart après écart', () => {
  it('ajoute, retranche, puis divise par deux en arrondissant au supérieur, dans l’ordre reçu', () => {
    expect(coteDeLOuvrage(10, [{ dr: 5 }])).toBe(15);
    expect(coteDeLOuvrage(10, [{ moitie: true }, { moitie: true }])).toBe(3);
    expect(coteDeLOuvrage(10, [{ moitie: true }, { dr: 5 }])).toBe(10);
    expect(coteDeLOuvrage(10, [{ dr: 5 }, { moitie: true }])).toBe(8);
  });
  it('garde un DR au moins', () => {
    expect(coteDeLOuvrage(5, [{ dr: -4 }, { dr: -4 }])).toBe(1);
    expect(coteDeLOuvrage(0, [])).toBe(1);
  });
});

describe('ouvrageDArtisanat — coté par le barème de la partie', () => {
  const objet = entreeDe('trappings', 'objet-d-argent', cat)!;
  it('DR de la gamme de prix, moitié par Défaut, puis Atouts, chacun compté', () => {
    const { dr, difficulty, materialsBrass } = ouvrageDArtisanat(objet, { atouts: ['a', 'a'], defauts: ['d'] }, undefined, cat)!;
    expect([dr, difficulty, materialsBrass]).toEqual([4 + 2 * 3, 'complexe', 30]);
  });
  it('sans Disponibilité cotée, l’objet ne se fabrique pas', () => {
    expect(craftSpecOf({ price: objet.price, availability: 'ND' }, 1, cat)).toBeNull();
  });
});

describe('optionsPrises — les options d’un travail à DR fixe', () => {
  const travail: OuvrageFixe = {
    cote: 'fixe', dr: 5,
    options: [
      { id: 'taille', label: 'Taille', valeurs: [{ id: 'petite', label: 'Petite' }, { id: 'grande', label: 'Grande', dr: 5 }] },
      { id: 'soins', label: 'Soins', auPlus: 2, valeurs: [{ id: 'poli', label: 'Poli', dr: 1 }, { id: 'grave', label: 'Gravé', dr: 2 }] },
    ],
  };
  const prises = (choix: Record<string, string[]>, ouverte: (id: string) => boolean = () => true) => optionsPrises(travail, choix, (v) => ouverte(v.id)).map((g) => [g.groupe, g.valeurs.map((v) => v.id)]);
  it('un choix unique laissé vide prend sa première valeur ouverte ; un choix libre reste vide', () => {
    expect(prises({})).toEqual([['taille', ['petite']], ['soins', []]]);
    expect(prises({}, (id) => id !== 'petite')).toEqual([['taille', ['grande']], ['soins', []]]);
  });
  it('les choix se lisent dans l’ordre de la donnée', () => {
    expect(prises({ soins: ['grave', 'poli'], taille: ['grande'] })).toEqual([['taille', ['grande']], ['soins', ['poli', 'grave']]]);
  });
});

describe('ouvragesPoursuivis — ce que poursuit une Activité', () => {
  const objet = (aConstruire?: true) => ({ id: 'dague' as const, atouts: [], defauts: [], difficulty: 'accessible' as const, ...(aConstruire ? { aConstruire } : {}) });
  const ouvrages: OuvrageEnCours[] = [
    { uid: 'a', activite: 'artisanat-4e', fait: 0, cible: 5, objet: objet() },
    { uid: 'b', activite: 'inventer', fait: 0, cible: 5, objet: objet(true) },
    { uid: 'c', activite: 'travail', fait: 0, cible: 5 },
  ];
  const suivis = (def: Parameters<typeof ouvragesPoursuivis>[1]) => ouvragesPoursuivis({ ouvrages }, def).map((o) => o.uid);
  it('l’Artisanat, tout objet, une invention planifiée comprise ; un travail à DR fixe, les siens', () => {
    expect(suivis({ id: 'artisanat-5e', ouvrage: { cote: 'bareme' } })).toEqual(['a', 'b']);
    expect(suivis({ id: 'travail', ouvrage: { cote: 'fixe', dr: 5 } })).toEqual(['c']);
  });
});

describe('coteDeLaPose — la gravure (DPG 33 l.7-19)', () => {
  const rune = (id: string, champs: object) => ({ id, type: 'qualities', label: id, desc: id, polarite: 'atout', subType: 'arme', source, capabilities: { objetMagique: true }, rune: champs });
  const activite = (ouvrage: object) => ({ id: 'graver', type: 'activities', label: 'Graver', icon: 'navigation/activite', contexts: ['interlude'], resolution: resolution({ skill: { id: 'metier' }, difficulty: 'intermediaire' }), ouvrage, source });
  const gravure = { cote: 'rune', difficulties: { ordinaire: 'accessible', majeure: 'complexe' }, outilsDe: { id: 'metier' } };
  const lu = (ouvrage: object) => catalogueDeTest({ ...livreDe(cat), 'qualities.json': [rune('simple', { dr: 7 }), rune('reine', { dr: 9, majeure: true })], 'activities.json': [activite(ouvrage)] } as never); // ids de fixture hors de l'index des ids
  it('les DR de la fiche de la rune, à la Difficulté de sa sorte', () => {
    const c = lu(gravure);
    const o = ouvrageDePoseDe(entreeDe('activities', 'graver', c)!)!;
    const objet = { uid: 'o', label: 'O', kind: 'misc', qualities: [] } as never; // la rune ne lit pas l'objet
    expect(['simple', 'reine'].map((id) => coteDeLaPose(o, id, objet, c))).toEqual([{ dr: 7, difficulty: 'accessible' }, { dr: 9, difficulty: 'complexe' }]);
  });
  it('la donnée dit les deux Difficultés et le Métier des outils', () => {
    const refuses = (ouvrage: object) => !parserSousCatalogue(ouvrageDActiviteSchema, ouvrage, catalogueDuProcessus()).success;
    expect([gravure, { ...gravure, difficulties: { ordinaire: 'accessible' } }, { cote: 'rune', difficulties: gravure.difficulties }, { ...gravure, dr: 3 }].map(refuses)).toEqual([false, true, true, true]);
  });
});
