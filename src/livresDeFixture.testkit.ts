/** Les livres et les réfs de fixture de la grammaire. */
import { type DeclarationExposition } from './data/schemas/grammaire/document';
import { catalogueAvec } from './data/catalogueAvec.testkit';

/** Deux livres de FIXTURE, déclarés au catalogue de la suite : l'un EXTRAIT (`abbr` + `dir`, `estLivreExtrait`),
 *  donc adressable ; l'autre SANS extraction, où une prose reste inline légitimement (verrou V3, `grammaire/prose.ts`). */
export const LIVRE_EXTRAIT = { id: 'livre-de-fixture-extrait', type: 'books', label: 'Livre de fixture extrait', abbr: 'LFE', dir: 'Livre de fixture' };
const LIVRE_NON_EXTRAIT = { id: 'livre-de-fixture-non-extrait', type: 'books', label: 'Livre de fixture non extrait' };
export const CATALOGUE = catalogueAvec({ 'books.json': [LIVRE_EXTRAIT, LIVRE_NON_EXTRAIT] as never });
export const SOURCE_EXTRAITE = { book: LIVRE_EXTRAIT.id, page: 118 };
export const FRAGMENT = { kind: 'blocs', sec: 'les-tests', secOcc: 1, b0: 0, b1: 2, sum: '0123456789abcdef' } as const;
export const ADRESSE = { book: LIVRE_EXTRAIT.id, ch: '13', parts: [FRAGMENT] };
export const SOURCE_SANS_EXTRACTION = { book: LIVRE_NON_EXTRAIT.id, page: 1 };
export const EXPOSITION: DeclarationExposition = { codex: { keys: ['talents'] }, edit: { dataset: 'talents.json' } };
