/**
 * Les factions d'une fixture (MyEdO/game#5473) : deux factions posées par le seam du catalogue (`catalogueDeTest`), la
 * guilde hostile à la ligue, la ligue sans relation déclarée ; leurs ids frappés par `idDeFixtureSousCatalogue`.
 */
import { catalogueDeTest, idDeFixtureSousCatalogue, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { composer, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { BIBLIOTHEQUE } from '../data/_racines-vivantes.generated';

const VIDE = catalogueDeTest({});

/** L'id de faction `id` d'une fixture. */
export const factionDeTest = (id: string) => idDeFixtureSousCatalogue('faction', id, undefined, VIDE);

export const GUILDE = factionDeTest('guilde-de-fixture');
export const LIGUE = factionDeTest('ligue-de-fixture');

/** Le document des factions de la fixture. */
export const LIVRE_DES_FACTIONS = {
  'factions.json': [
    { type: 'factions', id: GUILDE, label: 'La guilde', source: { book: 'livre-de-base', page: 1 }, relations: [{ faction: { id: LIGUE }, attitude: 'hostile' }] },
    { type: 'factions', id: LIGUE, label: 'La ligue', source: { book: 'livre-de-base', page: 1 } },
  ],
} as const satisfies LivreDeTest;

/** Le catalogue des seules factions de la fixture. */
export const catalogueDesFactions = (): Catalogue => catalogueDeTest(LIVRE_DES_FACTIONS);

/** Le catalogue de la bibliothèque, ses factions remplacées par celles de la fixture : celui d'une partie de banc. */
export const bibliothequeAvecLesFactions = (): Catalogue => composer({ ...BIBLIOTHEQUE, ...LIVRE_DES_FACTIONS }, { regles: {} });
