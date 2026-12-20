/**
 * Les milieux d'une fixture (MyEdO/game#5491) : la forêt, la forêt de conifères qu'elle contient et la prairie, posées par
 * le seam du catalogue (`catalogueDeTest`), leurs ids frappés par `idDeFixtureSousCatalogue`.
 */
import { catalogueDeTest, idDeFixtureSousCatalogue, livreDe, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { composer, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { bibliothequeAvecLesFactions } from './factionsDeTest.testkit';

const VIDE = catalogueDeTest({});

/** L'id de milieu `id` d'une fixture. */
const milieuDeTest = (id: string) => idDeFixtureSousCatalogue('milieu', id, undefined, VIDE);

export const FORET = milieuDeTest('foret-de-fixture');
export const CONIFERES = milieuDeTest('coniferes-de-fixture');
export const PRAIRIE = milieuDeTest('prairie-de-fixture');
/** La ville, à l'id que lit `enVille` (`src/noyau/worldMap.ts`), et un quartier qu'elle contient. MyEdO/game#7191 */
export const VILLE = milieuDeTest('ville');
export const QUARTIER = milieuDeTest('quartier-de-fixture');

const source = { book: 'mort-sur-le-reik-compagnon', page: 9 };

/** Le document des milieux de la fixture : les conifères sont une forêt, le quartier est la ville. */
export const LIVRE_DES_MILIEUX = {
  'milieux.json': [
    { type: 'milieux', id: FORET, label: 'Forêt', source },
    { type: 'milieux', id: CONIFERES, label: 'Conifères', source, parent: { id: FORET } },
    { type: 'milieux', id: PRAIRIE, label: 'Prairie', source },
    { type: 'milieux', id: VILLE, label: 'Ville', source },
    { type: 'milieux', id: QUARTIER, label: 'Quartier', source, parent: { id: VILLE } },
  ],
} as const satisfies LivreDeTest;

/** Le catalogue des seuls milieux de la fixture. */
export const catalogueDesMilieux = (): Catalogue => catalogueDeTest(LIVRE_DES_MILIEUX);

/** Le catalogue d'une partie de banc (`bibliothequeAvecLesFactions`), ses milieux remplacés par ceux de la fixture. */
export const bibliothequeAvecLesMilieux = (): Catalogue => {
  const { regles, ...documents } = livreDe(bibliothequeAvecLesFactions());
  return composer({ ...documents, ...LIVRE_DES_MILIEUX }, { regles: regles ?? {} });
};
