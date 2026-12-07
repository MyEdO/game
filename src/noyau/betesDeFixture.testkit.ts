/**
 * LA BÊTE DE FIXTURE : une créature du bestiaire et son profil de monture, déclarés ici, sans aucune entrée de
 * `src/data/*.json`. Une suite les ajoute au catalogue de sa partie (`catalogueAvec`).
 */
import type { LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { idDeFixture } from '../data/idDeFixture.testkit';
import { profilDeStatbloc } from './pnjPriant.testkit';

const SOURCE = { book: 'livre-de-base', page: 1 } as const;

/** L'id de la créature de fixture, montable. */
export const BETE_DE_FIXTURE = idDeFixture('creature', 'bete-de-fixture');

/** L'espèce d'apparence de la créature de fixture, un plan de bestiaire sans rendu. */
const ESPECE_DE_FIXTURE = idDeFixture('planDeBestiaire', 'bete-de-fixture');

/** La créature de fixture, son espèce d'apparence et son profil de monture (M 4, E 20, sans trot). */
export const LIVRE_DE_LA_BETE: Pick<LivreDeTest, 'creatures.json' | 'montures.json' | 'planDeBestiaire.json'> = {
  'creatures.json': [{
    id: BETE_DE_FIXTURE, type: 'creatures', label: 'Bête de fixture', title: null, folder: null, char: profilDeStatbloc(),
    traits: [], optionals: [], skills: [], talents: [], trappings: [], spells: [], source: SOURCE,
    appearance: { species: ESPECE_DE_FIXTURE },
  }],
  'planDeBestiaire.json': [{ id: ESPECE_DE_FIXTURE, type: 'planDeBestiaire', label: 'Plan de la bête de fixture', omis: 'Fixture sans rendu.', localisations: 'humanoide', maison: 'fixture' }],
  'montures.json': [{
    id: 'monture-de-fixture', type: 'montures', label: 'Monture de fixture', creatureIds: [BETE_DE_FIXTURE],
    m: 4, e: 20, trot: false, encPortee: 8, source: SOURCE,
  }],
};
