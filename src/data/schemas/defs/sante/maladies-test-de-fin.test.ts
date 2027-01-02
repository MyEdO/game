/**
 * Les Tests d'une maladie ont chacun un seul déclarant : la fin de Durée (`endTestDifficulty`, `epreuveTiree`, ou un symptôme
 * à `persistance`), la Contraction (`contractDifficulty` ou `epreuveTiree`). LDB 20 l.194 ; MDG 75 l.19 ;
 * Lustria 79 l.111-126. Sa contagion a une seule cadence : son symptôme contagieux ou `contagionParContact`. MSR 53 l.21
 */
import { describe, expect, it } from 'vitest';
import { schema } from './maladies';
import { tableTotale } from '../../../../lib/tableTotale';
import { parserSousCatalogue } from '../../catalogue/references';
import { AUX_ARMES_DE_TEST, catalogueDeTest, idDeFixtureSousCatalogue, type LivreDeTest } from '../../catalogue/catalogueDeTest.testkit';

type MaladieDuBanc = NonNullable<LivreDeTest['maladies.json']>[number];
const source = { book: 'aux-armes', page: 1 };
const vide = catalogueDeTest({});
const persistant = idDeFixtureSousCatalogue('symptome', 'persistant-du-banc', undefined, vide);
const toux = idDeFixtureSousCatalogue('symptome', 'toux-du-banc', undefined, vide);
const resistance = idDeFixtureSousCatalogue('skill', 'resistance', undefined, vide);
const nausee = idDeFixtureSousCatalogue('symptome', 'nausee-du-banc', undefined, vide);
const catalogue = catalogueDeTest({
  ...AUX_ARMES_DE_TEST,
  'skills.json': [{ type: 'skills', id: resistance, label: 'Résistance du banc', characteristic: 'endurance', acces: 'base', source }],
  'symptoms.json': [
    { type: 'symptoms', id: persistant, label: 'Persistant du banc', source, persistance: { kind: 'sequence', etapes: [] } },
    { type: 'symptoms', id: toux, label: 'Toux du banc', source, capabilities: { contagious: true } },
    { type: 'symptoms', id: nausee, label: 'Nausée du banc', source },
  ],
});
const unJour = { dice: { n: 0, sides: 0, plus: 1 }, unite: 'days' } as const;
const maladie = (details: Partial<MaladieDuBanc>): MaladieDuBanc => ({
  type: 'maladies', id: 'roulis-du-banc', label: 'Roulis du banc', desc: 'Texte du banc.', source, contractDifficulty: 'intermediaire', incubation: unJour, duration: unJour,
  symptoms: [{ symptom: nausee }], ...details,
});
const messages = (r: ReturnType<typeof parserSousCatalogue>): string => (r.success ? '' : r.error.issues.map((i) => i.message).join(' '));

describe('un seul déclarant du Test de fin de Durée', () => {
  it.each([
    ['la maladie seule', maladie({ endTestDifficulty: 'intermediaire' })],
    ['le symptôme Persistant seul', maladie({ symptoms: [{ symptom: persistant, difficulty: 'intermediaire' }] })],
  ])('%s : admis', (_cas, entree) => {
    expect(messages(parserSousCatalogue(schema, [entree], catalogue))).toBe('');
  });

  it.each([
    ['dans ses symptômes', maladie({ endTestDifficulty: 'intermediaire', symptoms: [{ symptom: persistant, difficulty: 'intermediaire' }] })],
    ['dans une phase suivante', maladie({ endTestDifficulty: 'intermediaire', suite: [{ duration: unJour, symptoms: [persistant] }] })],
  ])('la maladie et un symptôme Persistant %s : refusé, le symptôme nommé', (_cas, entree) => {
    expect(messages(parserSousCatalogue(schema, [entree], catalogue))).toContain(`le symptôme « ${persistant} » déclare déjà le Test de fin de Durée.`);
  });
});

describe('l’épreuve tirée déclare seule les Tests de la maladie (Lustria 79 l.111-126)', () => {
  const epreuveTiree: MaladieDuBanc['epreuveTiree'] = { die: { n: 1, sides: 10 }, entries: [{ min: 1, max: 10, test: { skill: { id: resistance }, difficulty: 'difficile' } }] };
  const tiree = (details: Partial<MaladieDuBanc> = {}): MaladieDuBanc => ({ ...maladie({ epreuveTiree, ...details }), contractDifficulty: details.contractDifficulty });

  it('seule : admise', () => {
    expect(messages(parserSousCatalogue(schema, [tiree()], catalogue))).toBe('');
  });

  it.each([
    ['avec une Difficulté de contraction', tiree({ contractDifficulty: 'facile' }), 'ou de l’Épreuve tirée seule'],
    ['avec un Test de fin déclaré', tiree({ endTestDifficulty: 'facile' }), 'ou de l’Épreuve tirée seule'],
    ['avec un symptôme Persistant', tiree({ symptoms: [{ symptom: persistant, difficulty: 'facile' }] }), 'déclare déjà le Test de fin de Durée'],
    ['avec un symptôme contagieux', tiree({ symptoms: [{ symptom: toux }] }), 'est contagieux'],
    ['absente, sans Difficulté de contraction', tiree({ epreuveTiree: undefined }), 'ou de l’Épreuve tirée seule'],
  ])('%s : refusée', (_cas, entree, message) => {
    expect(messages(parserSousCatalogue(schema, [entree], catalogue))).toContain(message);
  });
});

describe('la contagion par contact est la seule cadence de la maladie (MSR 53 l.21 ; LDB 20 l.200)', () => {
  const contact = { contagionParContact: true } as const;
  const epreuveTiree: MaladieDuBanc['epreuveTiree'] = { die: { n: 1, sides: 10 }, entries: [{ min: 1, max: 10, test: { skill: { id: resistance }, difficulty: 'difficile' } }] };
  const symptoms = [{ symptom: toux }];
  const absents = tableTotale([
    'epreuveTiree', 'aggravationInfection', 'testDeContraction', 'apresGuerison', 'infectionPassive', 'infectionPeriodeJours', 'contaminatesWaterBarrel', 'dailyTest', 'mutation',
    'dureeAuFrais', 'reExposition', 'neToucheQue', 'epargne', 'suite', 'endTestDifficulty', 'traitement',
    'selonLePorteur', 'prolongations', 'jusquALaMort', 'destin', 'aLaMort', 'expositionQuotidienne', 'parasite',
  ], () => null);
  const variante = (details: Partial<MaladieDuBanc>) => {
    const { type: _type, id: _id, label: _label, ...edition } = maladie(details);
    return [{ when: { coeur: '5e' }, ...absents, ...edition }] as unknown as MaladieDuBanc['variants'];
  };

  it.each([
    ['à la base', maladie(contact)],
    ['à la variante d’une maladie toussée', maladie({ symptoms, variants: variante(contact) })],
  ])('%s : admise', (_cas, entree) => {
    expect(messages(parserSousCatalogue(schema, [entree], catalogue))).toBe('');
  });

  it.each([
    ['avec un symptôme contagieux', maladie({ ...contact, symptoms }), 'est contagieux'],
    ['avec un symptôme contagieux de phase', maladie({ ...contact, suite: [{ duration: unJour, symptoms: [toux] }] }), 'est contagieux'],
    ['avec une Épreuve tirée', { ...maladie({ ...contact, epreuveTiree }), contractDifficulty: undefined }, 'pas une Épreuve tirée'],
    ['à la variante toussée', maladie({ variants: variante({ ...contact, symptoms }) }), 'est contagieux'],
  ])('%s : refusée', (_cas, entree, message) => {
    expect(messages(parserSousCatalogue(schema, [entree], catalogue))).toContain(message);
  });
});
