/**
 * Les factions d'une fixture (MyEdO/game#5473) : deux factions posées par le seam du catalogue (`catalogueDeTest`), la
 * guilde hostile à la ligue, la ligue sans relation déclarée ; leurs ids frappés par `idDeFixtureSousCatalogue`. La
 * confrérie s'y ajoute avec le Groupe qu'elle accorde à ses membres (`grantGroups`, #5513).
 */
import { catalogueDeTest, idDeFixtureSousCatalogue, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { composer, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { BIBLIOTHEQUE } from '../data/_racines-vivantes.generated';
import { factions, groups, jauges } from '../data';

const VIDE = catalogueDeTest({});

/** L'id de faction `id` d'une fixture. */
export const factionDeTest = (id: string) => idDeFixtureSousCatalogue('faction', id, undefined, VIDE);

export const GUILDE = factionDeTest('guilde-de-fixture');
export const LIGUE = factionDeTest('ligue-de-fixture');
export const CONFRERIE = factionDeTest('confrerie-de-fixture');

/** Le Groupe d'appartenance qu'accorde la confrérie à ses membres. */
export const GROUPE_DE_LA_CONFRERIE = idDeFixtureSousCatalogue('groupe', 'confreres-de-fixture', undefined, VIDE);

/** Le document des factions de la fixture. */
export const LIVRE_DES_FACTIONS = {
  'factions.json': [
    { type: 'factions', id: GUILDE, label: 'La guilde', source: { book: 'livre-de-base', page: 1 }, relations: [{ faction: { id: LIGUE }, attitude: 'hostile' }] },
    { type: 'factions', id: LIGUE, label: 'La ligue', source: { book: 'livre-de-base', page: 1 } },
  ],
} as const satisfies LivreDeTest;

/** Une faction rivale de la guilde, et une en guerre avec elle. MyEdO/game#7191 */
export const JALOUSE = factionDeTest('jalouse-de-fixture');
export const BELLIGERANTE = factionDeTest('belligerante-de-fixture');
/** Les entrées de la jalouse et de la belligérante, à ajouter aux factions de la fixture. MyEdO/game#7191 */
export const FACTIONS_DES_CRANS = [
  { type: 'factions', id: JALOUSE, label: 'La jalouse', source: { book: 'livre-de-base', page: 1 }, relations: [{ faction: { id: GUILDE }, attitude: 'rival' }] },
  { type: 'factions', id: BELLIGERANTE, label: 'La belligérante', source: { book: 'livre-de-base', page: 1 }, relations: [{ faction: { id: GUILDE }, attitude: 'guerre' }] },
] as const;

/** Le catalogue des factions de la fixture et de la jauge qui dit leurs attitudes. */
export const catalogueDesFactions = (): Catalogue =>
  catalogueDeTest({ ...LIVRE_DES_FACTIONS, 'jauges.json': jauges.filter((j) => j.id === 'entente') });

/** Une faction qui n'admet que des nains, trois membres vivants au plus. MyEdO/game#5215 */
export const CHAPITRE = factionDeTest('chapitre-de-fixture');
/** L'entrée du chapitre, à ajouter aux factions de la fixture. MyEdO/game#5215 */
export const LE_CHAPITRE = { type: 'factions', id: CHAPITRE, label: 'Le chapitre', source: { book: 'livre-de-base', page: 1 }, especes: ['nain'], effectifMax: 3 } as const;

/** La couleur d'affichage de la guilde et de la ligue dans `catalogueDesFactionsEnCouleur`. */
export const COULEURS_DES_FACTIONS = { [GUILDE]: '#a01010', [LIGUE]: '#1030a0' } as const;

/** Le catalogue des seules factions de la fixture, chacune à sa couleur d'affichage (`COULEURS_DES_FACTIONS`, MyEdO/game#5490). */
export const catalogueDesFactionsEnCouleur = (): Catalogue => catalogueDeTest({
  'factions.json': LIVRE_DES_FACTIONS['factions.json'].map((f) => ({ ...f, couleur: COULEURS_DES_FACTIONS[f.id] })),
});

/** Les factions de la fixture en tête, puis celles de la bibliothèque, que ses autres documents désignent. */
export const FACTIONS_DU_BANC = [...LIVRE_DES_FACTIONS['factions.json'], ...factions];

/** Le catalogue de la bibliothèque, les factions de la fixture en tête des siennes : celui d'une partie de banc. */
export const bibliothequeAvecLesFactions = (): Catalogue => composer({ ...BIBLIOTHEQUE, 'factions.json': FACTIONS_DU_BANC }, { regles: {} });

/** Le catalogue d'une partie de banc (`bibliothequeAvecLesFactions`), la confrérie ajoutée à ses factions et son Groupe aux
 *  Groupes de la bibliothèque. */
export const bibliothequeAvecLaConfrerie = (): Catalogue => composer({
  ...BIBLIOTHEQUE,
  'factions.json': [...FACTIONS_DU_BANC, { type: 'factions', id: CONFRERIE, label: 'La confrérie', source: { book: 'livre-de-base', page: 1 }, grantGroups: [GROUPE_DE_LA_CONFRERIE] }],
  'groups.json': [...groups, { type: 'groups', id: GROUPE_DE_LA_CONFRERIE, label: 'Confrères' }],
}, { regles: {} });

/** Le catalogue d'une partie de banc (`bibliothequeAvecLesFactions`), le chapitre ajouté à ses factions. */
export const bibliothequeAvecLeChapitre = (): Catalogue => composer({ ...BIBLIOTHEQUE, 'factions.json': [...LIVRE_DES_FACTIONS['factions.json'], LE_CHAPITRE] }, { regles: {} });
