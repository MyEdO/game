import { expect, it } from 'vitest';
import { catalogueDeTest, idDeFixtureSousCatalogue } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { DESIGNATIONS } from './designations';
import type { Jeu } from './etat';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';

/** LDB 77 l.7 */
it('déduplique les profils standard des espèces et nomme les créatures du catalogue de la partie', () => {
  const vide = catalogueDeTest({});
  const commun = idDeFixtureSousCatalogue('creature', 'profil-commun', undefined, vide);
  const second = idDeFixtureSousCatalogue('creature', 'profil-second', undefined, vide);
  const source = { book: 'livre-de-base' as const, page: 1 };
  const baseChar = {
    'capacite-de-combat': 0, 'capacite-de-tir': 0, force: 0, endurance: 0, initiative: 0,
    agilite: 0, dexterite: 0, intelligence: 0, 'force-mentale': 0, sociabilite: 0,
  };
  const espece = {
    type: 'species' as const, source, family: 'Famille de test', refChar: 'humain' as const, refCareer: 'humain' as const,
    movement: 4, fate: { fate: 0, resilience: 0, extra: 0 }, baseChar, skills: [], talents: [], grantGroups: [],
  };
  const creature = {
    type: 'creatures' as const, source, title: null, folder: null, char: { ...baseChar, M: 4, B: 1 },
    appearance: { species: 'humain' as const }, traits: [], optionals: [], skills: [], talents: [], trappings: [], spells: [],
  };
  const partie = (profilDeLaSecondeEspece: typeof commun, nomCommun: string): Jeu & CatalogueDeLaPartie => ({
    catalogue: catalogueDeTest({
      'species.json': [
        { ...espece, id: 'espece-une', label: 'Première espèce', profilStandard: { id: commun } },
        { ...espece, id: 'espece-deux', label: 'Seconde espèce', profilStandard: { id: profilDeLaSecondeEspece } },
      ],
      'creatures.json': [
        { ...creature, id: commun, label: nomCommun },
        { ...creature, id: second, label: 'Second profil' },
      ],
    }),
  } as Jeu & CatalogueDeLaPartie);

  const a = partie(commun, 'Profil du premier livre');
  const b = partie(second, 'Profil du second livre');
  const profils = DESIGNATIONS.IdDeProfilStandard;
  for (const [etat, ids, nomCommun] of [
    [a, [commun], 'Profil du premier livre'],
    [b, [commun, second], 'Profil du second livre'],
    [a, [commun], 'Profil du premier livre'],
  ] as const) {
    expect(profils.lire(etat)).toEqual(ids);
    const nom = profils.nom(etat);
    expect(nom(commun)).toBe(nomCommun);
    expect(nom('profil-absent')).toBeNull();
  }
});
