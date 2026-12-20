/**
 * Le Test de fin de Durée a un seul déclarant : la maladie (`endTestDifficulty`) ou un symptôme à capacité `endTest`.
 * LDB 20 l.200 ; MDG 14 l.220
 */
import { describe, expect, it } from 'vitest';
import { schema } from './maladies';
import { parserSousCatalogue } from '../catalogue/references';
import { AUX_ARMES_DE_TEST, catalogueDeTest, idDeFixtureSousCatalogue, type LivreDeTest } from '../catalogue/catalogueDeTest.testkit';

type MaladieDuBanc = NonNullable<LivreDeTest['maladies.json']>[number];
const source = { book: 'aux-armes', page: 1 };
const vide = catalogueDeTest({});
const persistant = idDeFixtureSousCatalogue('symptome', 'persistant-du-banc', undefined, vide);
const nausee = idDeFixtureSousCatalogue('symptome', 'nausee-du-banc', undefined, vide);
const catalogue = catalogueDeTest({
  ...AUX_ARMES_DE_TEST,
  'symptoms.json': [
    { type: 'symptoms', id: persistant, label: 'Persistant du banc', source, capabilities: { endTest: true } },
    { type: 'symptoms', id: nausee, label: 'Nausée du banc', source },
  ],
});
const unJour = { dice: { n: 0, sides: 0, plus: 1 }, unit: 'days' } as const;
const maladie = (details: Partial<MaladieDuBanc>): MaladieDuBanc => ({
  type: 'maladies', id: 'roulis-du-banc', label: 'Roulis du banc', desc: 'Texte du banc.', source, contractDifficulty: 'intermediaire', incubation: unJour, duration: unJour,
  symptoms: [{ symptomId: nausee }], ...details,
});
const messages = (r: ReturnType<typeof parserSousCatalogue>): string => (r.success ? '' : r.error.issues.map((i) => i.message).join(' '));

describe('un seul déclarant du Test de fin de Durée', () => {
  it.each([
    ['la maladie seule', maladie({ endTestDifficulty: 'intermediaire' })],
    ['le symptôme Persistant seul', maladie({ symptoms: [{ symptomId: persistant, difficulty: 'intermediaire' }] })],
  ])('%s : admis', (_cas, entree) => {
    expect(messages(parserSousCatalogue(schema, [entree], catalogue))).toBe('');
  });

  it.each([
    ['dans ses symptômes', maladie({ endTestDifficulty: 'intermediaire', symptoms: [{ symptomId: persistant, difficulty: 'intermediaire' }] })],
    ['dans une phase suivante', maladie({ endTestDifficulty: 'intermediaire', suite: [{ duree: unJour, symptoms: [persistant] }] })],
  ])('la maladie et un symptôme Persistant %s : refusé, le symptôme nommé', (_cas, entree) => {
    expect(messages(parserSousCatalogue(schema, [entree], catalogue))).toContain(`le symptôme « ${persistant} » déclare déjà le Test de fin de Durée.`);
  });
});
