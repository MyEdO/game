import { maladieAuxDes } from './maladie.testkit';
/** Une maladie de fixture que guérit un Test de Guérison, et une autre dont le symptôme s'incise. CRB 039 l.67, l.153 */
import { composer, bibliothequeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDeTest, idDeFixtureSousCatalogue, livreDe, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { type Disease } from './disease';
import { desDuTest } from './dice.testkit';
import { garanti } from '../lib/garanti';

const refs = catalogueDeTest({});
export const PLAIE_DE_TEST = idDeFixtureSousCatalogue('maladie', 'plaie-de-test', undefined, refs);
export const PESTE_DE_TEST = idDeFixtureSousCatalogue('maladie', 'peste-de-test', undefined, refs);
export const ABCES_DE_TEST = idDeFixtureSousCatalogue('symptome', 'abces-de-test', undefined, refs);

const source = { book: 'core-rulebook-5e', page: 180 };
const incubation = { dice: { n: 0, sides: 0, plus: 0 }, unit: 'days' } as const;
const ENTREES = {
  'maladies.json': [
    { type: 'maladies', id: PLAIE_DE_TEST, label: 'Plaie de test', source, contractDifficulty: 'facile', incubation, duration: 'jusquAuTraitement', symptoms: [], traitement: 'complexe' },
    { type: 'maladies', id: PESTE_DE_TEST, label: 'Peste de test', source, contractDifficulty: 'facile', incubation, duration: { dice: { n: 0, sides: 0, plus: 30 }, unit: 'days' }, symptoms: [{ symptomId: ABCES_DE_TEST }] },
  ],
  'symptoms.json': [{
    type: 'symptoms', id: ABCES_DE_TEST, label: 'Abcès de test', source,
    passive: [{ op: 'charDRBonus', characteristic: 'force', bonus: -1 }],
    incision: { test: { skill: { id: 'resistance' }, difficulty: 'complexe' }, contracteSiRate: { id: PLAIE_DE_TEST } },
  }],
} satisfies LivreDeTest;

/** `fond` et ces deux maladies. */
export function avecLesMaladiesASoigner(fond: Catalogue): Catalogue {
  const livre = livreDe(fond);
  const plus = catalogueDeTest({
    ...livre, coeur: fond.composition.coeur,
    'maladies.json': [...(livre['maladies.json'] ?? []), ...ENTREES['maladies.json']],
    'symptoms.json': [...(livre['symptoms.json'] ?? []), ...ENTREES['symptoms.json']],
  });
  return composer({ ...bibliothequeDe(fond), 'maladies.json': bibliothequeDe(plus)['maladies.json'], 'symptoms.json': bibliothequeDe(plus)['symptoms.json'] }, fond.composition);
}

/** La maladie `id` de fixture, déclarée. */
export const maladieDeclareeDeTest = (id: string, cat: Catalogue): Disease => garanti(maladieAuxDes(id, desDuTest, { incubation: 'instant' }, cat), id, 'maladie de fixture');
