/** LDB 20 l.145, l.212-215 ; EDOC 08 l.104-108 ; #1657 B2b */
import { describe, it, expect } from 'vitest';
import type { z } from 'zod';
import type { Difficulty } from './types';
import { MINUTES_PER_DAY } from './clock';
import { contractDisease, symptomOnTick, tickDisease } from './disease';
import { catalogueDu } from './catalogueDu';
import { flowSchema, noeudTestFixe, type gameOpSchema } from '../data/schemas/grammaire/mecanique';
import { schema as schemaDesSymptomes } from '../data/schemas/defs/symptoms';
import { schema as schemaDesMaladies } from '../data/schemas/defs/maladies';
import { combattantDeTest } from './combattantDeTest.testkit';
import { desEnSuite } from './dice.testkit';
import { porteEntretien } from './upkeepPorte.testkit';
import { parserSousCatalogue } from '../data/schemas/catalogue/references';
import { collectionDuCatalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDeTest, idDeFixtureSousCatalogue, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';

const vide = catalogueDeTest({});
const ldb = { book: 'livre-de-base', page: 190 };
const edoc = { book: 'ennemi-dans-l-ombre-compagnon', page: 33 };
const resistance = idDeFixtureSousCatalogue('skill', 'resistance', undefined, vide);
const toxine = idDeFixtureSousCatalogue('symptome', 'toxine-du-banc', undefined, vide);
const fievre = idDeFixtureSousCatalogue('symptome', 'fievre-du-banc', undefined, vide);
const maladieId = idDeFixtureSousCatalogue('maladie', 'pneumonie-du-banc', undefined, vide);
const test = { skill: { id: resistance } };
type OpDAuteur = z.output<typeof gameOpSchema>;
const effet = (...ops: OpDAuteur[]) => ({ kind: 'effet' as const, effet: { type: 'ops' as const, on: 'target' as const, ops } });
const noeud = (difficulty: Difficulty, ...ops: OpDAuteur[]) => ({
  kind: 'test' as const, test: { ...test, difficulty },
  reussite: { kind: 'sequence' as const, etapes: [] },
  echec: effet(...ops),
});
const symptome = {
  id: toxine, type: 'symptoms', label: 'Toxine du banc', source: ldb, desc: 'Fixture.',
  onTick: { test: noeud('tresFacile', { op: 'kill' }), difficultyBySeverity: { moderee: 'facile', grave: 'accessible' } },
} satisfies NonNullable<LivreDeTest['symptoms.json']>[number];
const aggravation = {
  op: 'aggravateSymptom', disease: { id: maladieId }, symptom: { id: fievre }, severity: 'grave',
  otherwise: [{ op: 'grantSymptom', disease: { id: maladieId }, symptom: { id: toxine } }],
} satisfies OpDAuteur;
const maladie = {
  id: maladieId, type: 'maladies', label: 'Pneumonie du banc', source: edoc, desc: 'Fixture.',
  contractDifficulty: 'intermediaire',
  incubation: { dice: { n: 0, sides: 0 }, unit: 'hours' },
  duration: { dice: { n: 3, sides: 10 }, unit: 'days' },
  symptoms: [{ symptomId: fievre }],
  dailyTest: { symptomId: fievre, test: noeud('intermediaire', aggravation) },
} satisfies NonNullable<LivreDeTest['maladies.json']>[number];
const cat = catalogueDeTest({
  'books.json': collectionDuCatalogue('books', catalogueDu({})).filter(({ id }) => id === ldb.book || id === edoc.book),
  'skills.json': [{
    type: 'skills', id: resistance, label: 'Résistance', characteristic: 'endurance', acces: 'base',
    source: { ...ldb, page: 129, note: 'LDB 09 l.467' },
  }],
  'symptoms.json': [symptome, { id: fievre, type: 'symptoms', label: 'Fièvre du banc', source: { ...ldb, page: 189 }, desc: 'Fixture.' }],
  'maladies.json': [maladie],
});

describe('schéma des nœuds de cycle de maladie', () => {
  it('les deux documents acceptent leur forme complète et refusent un Test dont la Difficulté disparaît', () => {
    const sansDifficulte = <N extends { test: { difficulty: string } }>(n: N) => {
      const { difficulty: _omise, ...testSansDifficulte } = n.test;
      return { ...n, test: testSansDifficulte };
    };
    expect(parserSousCatalogue(schemaDesSymptomes, [symptome], cat).success).toBe(true);
    expect(parserSousCatalogue(schemaDesMaladies, [maladie], cat).success).toBe(true);
    const refusDesSymptomes = parserSousCatalogue(schemaDesSymptomes, [{
      ...symptome, onTick: { ...symptome.onTick, test: sansDifficulte(symptome.onTick.test) },
    }], cat);
    const refusDesMaladies = parserSousCatalogue(schemaDesMaladies, [{
      ...maladie, dailyTest: { ...maladie.dailyTest, test: sansDifficulte(maladie.dailyTest.test) },
    }], cat);
    for (const refus of [refusDesSymptomes, refusDesMaladies]) {
      expect(refus.success).toBe(false);
      expect(refus.error?.issues).toContainEqual(expect.objectContaining({
        path: expect.arrayContaining(['test', 'difficulty']),
        message: expect.stringContaining('`difficulty` exigée'),
      }));
    }
  });

  it('le cycle accepte une épreuve ou une conséquence certaine', () => {
    const valide = (onTick: unknown) => parserSousCatalogue(schemaDesSymptomes, [{ ...symptome, onTick }], cat).success;
    expect(valide(symptome.onTick)).toBe(true);
    expect(valide({ ops: [{ op: 'kill' }] })).toBe(true);
    expect(valide({ ...symptome.onTick, ops: [{ op: 'kill' }] })).toBe(false);
    expect(valide({ afterDays: 3 })).toBe(false);
    expect(valide({ ops: [{ op: 'kill' }], difficultyBySeverity: { grave: 'facile' } })).toBe(false);
  });

  it('refuse la réussite peuplée et les embranchements dans l’échec du cycle', () => {
    const branche = effet({ op: 'kill' });
    const avecReussite = { ...symptome.onTick.test, reussite: branche };
    const avecEmbranchement = { ...symptome.onTick.test, echec: {
      kind: 'si', condition: { kind: 'flag', expr: 'x' }, alors: branche,
    } };
    expect(parserSousCatalogue(noeudTestFixe(flowSchema), avecReussite, cat).success).toBe(true);
    for (const [n, chemin, attendu] of [
      [avecReussite, 'reussite', 'ne serait jamais jouée'],
      [avecEmbranchement, 'echec', 'EMBRANCHEMENT'],
    ] as const) {
      const refus = parserSousCatalogue(schemaDesSymptomes, [{ ...symptome, onTick: { ...symptome.onTick, test: n } }], cat);
      expect(refus.success).toBe(false);
      expect(refus.error?.issues).toContainEqual(expect.objectContaining({
        path: [0, 'onTick', 'test', chemin],
        message: expect.stringContaining(attendu),
      }));
    }
  });
});

describe('le moteur diffère l’épreuve écrite dans le nœud', () => {
  it.each([
    { severity: undefined, difficulty: 'tresFacile' },
    { severity: 'moderee', difficulty: 'facile' },
    { severity: 'grave', difficulty: 'accessible' },
  ] as const)('le cycle Toxine transmet $difficulty et sa branche d’échec', ({ severity, difficulty }) => {
    const inst = { symptomId: toxine, severity };
    const opsEchec = [{ op: 'kill' }];
    expect(symptomOnTick(inst, cat)).toEqual({ difficulty, test, onFail: opsEchec });

    const c = combattantDeTest({ diseases: [{
      id: 'toxine-aigue-du-banc', phase: 'active', symptoms: [inst],
      minutesLeft: 3 * MINUTES_PER_DAY, durationMinutes: 3 * MINUTES_PER_DAY,
    }] });
    const { specs, defer } = porteEntretien();
    tickDisease(c, MINUTES_PER_DAY, desEnSuite([]), defer, undefined, undefined, cat);
    expect(specs).toMatchObject([{
      kind: 'maladie-test-quotidien', difficulty, test,
      meta: { diseaseName: 'toxine-aigue-du-banc', symptomId: toxine, opsEchec },
    }]);
  });

  it('le Test quotidien déclaré sur la maladie remonte avec le symptôme mis en jeu', () => {
    const c = combattantDeTest({ diseases: [
      contractDisease(maladieId, desEnSuite([]), { incubation: 0, duration: 30 }, cat)!,
    ] });
    const { specs, defer } = porteEntretien();
    tickDisease(c, MINUTES_PER_DAY, desEnSuite([]), defer, undefined, undefined, cat);
    expect(specs).toMatchObject([{
      kind: 'maladie-test-quotidien', difficulty: 'intermediaire', test,
      meta: { diseaseName: maladieId, symptomId: fievre, opsEchec: [aggravation] },
    }]);
  });
});
