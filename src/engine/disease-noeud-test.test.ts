import { enJours, auxDes, tickDisease } from './maladie.testkit';
/** LDB 20 l.139, l.206-209 ; EDOC 052 l.57-61 ; #1657 B2b */
import { describe, it, expect } from 'vitest';
import type { z } from 'zod';
import type { Difficulty } from './types';
import { MINUTES_PER_DAY } from './clock';
import { contractDisease, symptomOnTick } from './disease';
import { catalogueDu } from './catalogueDu';
import { flowSchema, mecaniqueDe, passifsDe, type gameOpSchema } from '../data/schemas/grammaire/mecanique/declarationsRecursives';
import { noeudTestFixe } from '../data/schemas/grammaire/mecanique/tests';
import { schema as schemaDesSymptomes } from '../data/schemas/defs/sante/symptoms';
import { schema as schemaDesMaladies } from '../data/schemas/defs/sante/maladies';
import { combattantDeTest } from './combattantDeTest.testkit';
import { desEnSuite } from './dice.testkit';
import { porteEntretien } from './upkeepPorte.testkit';
import { parserSousCatalogue } from '../data/schemas/catalogue/references';
import { collectionDuCatalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDeTest, idDeFixtureSousCatalogue, livreDe, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';

const vide = catalogueDeTest({});
const ldb = { book: 'livre-de-base', page: 190 };
const edoc = { book: 'ennemi-dans-l-ombre-compagnon', page: 33 };
const resistance = idDeFixtureSousCatalogue('skill', 'resistance', undefined, vide);
const toxine = idDeFixtureSousCatalogue('symptome', 'toxine-du-banc', undefined, vide);
const fievre = idDeFixtureSousCatalogue('symptome', 'fievre-du-banc', undefined, vide);
const maladieId = idDeFixtureSousCatalogue('maladie', 'pneumonie-du-banc', undefined, vide);
const toxineAigueId = idDeFixtureSousCatalogue('maladie', 'toxine-aigue-du-banc', undefined, vide);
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
  op: 'aggravateSymptom', disease: { id: maladieId }, symptom: { id: fievre }, gravite: 'grave',
  sinon: [{ op: 'grantSymptom', disease: { id: maladieId }, symptom: { id: toxine } }],
} satisfies OpDAuteur;
const maladie = {
  id: maladieId, type: 'maladies', label: 'Pneumonie du banc', source: edoc, desc: 'Fixture.',
  contractDifficulty: 'intermediaire',
  incubation: { dice: { n: 0, sides: 0 }, unite: 'hours' },
  duration: { dice: { n: 3, sides: 10 }, unite: 'days' },
  symptoms: [{ symptom: fievre }],
  dailyTest: { symptom: fievre, test: noeud('intermediaire', aggravation) },
} satisfies NonNullable<LivreDeTest['maladies.json']>[number];
const cat = catalogueDeTest({
  'books.json': collectionDuCatalogue('books', catalogueDu({})).filter(({ id }) => id === ldb.book || id === edoc.book),
  'skills.json': [{
    type: 'skills', id: resistance, label: 'Résistance', characteristic: 'endurance', acces: 'base',
    source: { ...ldb, page: 129, note: 'LDB 09 l.465' },
  }],
  'symptoms.json': [symptome, { id: fievre, type: 'symptoms', label: 'Fièvre du banc', source: { ...ldb, page: 189 }, desc: 'Fixture.' }],
  'maladies.json': [maladie, { ...maladie, id: toxineAigueId, label: 'Toxine aiguë du banc', dailyTest: undefined }],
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
  it('la suspension de Talents sans durée ne s’écrit qu’au passif d’un symptôme (CRB 039 l.187)', () => {
    const flair = idDeFixtureSousCatalogue('talent', 'flair-du-banc', undefined, vide);
    const avecTalent = catalogueDeTest({ ...livreDe(cat), 'talents.json': [{ id: flair, type: 'talents', label: 'Flair du banc', max: 1, test: null, desc: '', source: ldb }] });
    const suspension = { op: 'suppressTalents', talents: [{ id: flair }] };
    expect([
      parserSousCatalogue(schemaDesSymptomes, [{ ...symptome, passive: [suspension] }], avecTalent).success,
      parserSousCatalogue(passifsDe(), [suspension], avecTalent).success,
      parserSousCatalogue(passifsDe(mecaniqueDe({ 'charMod.min': 'admis' }).gameOp), [suspension], avecTalent).success,
    ]).toEqual([true, false, false]);
  });
  it('le Test à la fin d’un symptôme admet un `si` dans son échec, refuse la réussite peuplée et tout Test ou choix imbriqué (LDB 20 l.157)', () => {
    const branche = effet({ op: 'kill' });
    const aLaTete = { kind: 'si', condition: { kind: 'location', is: 'tete' }, alors: branche };
    const fin = (n: object) => parserSousCatalogue(schemaDesSymptomes, [{ ...symptome, aLaFin: { ...symptome.onTick.test, ...n } }], cat);
    expect(fin({ echec: aLaTete }).success).toBe(true);
    for (const [n, chemin, attendu] of [
      [{ reussite: branche }, 'reussite', 'ne serait jamais jouée'],
      [{ echec: { ...aLaTete, alors: symptome.onTick.test } }, 'echec', 'nœud interactif (« test »)'],
      [{ echec: { kind: 'sequence', etapes: [{ kind: 'choix', invite: 'Fixture.', options: [{ id: 'oui', label: 'Oui', flow: branche }, { id: 'non', label: 'Non' }] }] } }, 'echec', 'nœud interactif (« choix »)'],
    ] as const) {
      const refus = fin(n);
      expect(refus.success).toBe(false);
      expect(refus.error?.issues).toContainEqual(expect.objectContaining({ path: [0, 'aLaFin', chemin], message: expect.stringContaining(attendu) }));
    }
  });
});

describe('la perte localisée d’un symptôme (LDB 20 l.170)', () => {
  it.each(['aLaLocalisation', 'aLaPerte'])('%s admet l’op sans maladie, refuse un Test', (champ) => {
    const issues = (flow: object) => parserSousCatalogue(schemaDesSymptomes, [{ ...symptome, perteLocalisee: { test: noeud('difficile'), aLaPerte: effet(), [champ]: flow } }], cat).error?.issues;
    expect(issues(effet({ op: 'contractDisease', contraction: false }))).toBeUndefined();
    expect(issues(symptome.onTick.test)).toEqual([expect.objectContaining({ path: [0, 'perteLocalisee', champ], message: expect.stringContaining('nœud interactif (« test »)') })]);
  });
});

describe('la persistance d’un symptôme (LDB 20 l.194)', () => {
  const persistance = (flow: object) => parserSousCatalogue(schemaDesSymptomes, [{ ...symptome, persistance: flow }], cat).error?.issues;
  it('admet un `si`, refuse un Test et une maladie hors du catalogue', () => {
    const auDR = { kind: 'si', condition: { kind: 'slThreshold', op: '<=', value: -2 }, alors: effet({ op: 'kill' }) };
    expect(persistance(auDR)).toBeUndefined();
    expect(persistance({ ...auDR, sinon: symptome.onTick.test })).toEqual([expect.objectContaining({ path: [0, 'persistance'], message: expect.stringContaining('nœud interactif (« test »)') })]);
    expect(persistance(effet({ op: 'contractDisease', disease: { id: idDeFixtureSousCatalogue('maladie', 'maladie-fantome', undefined, vide) } }))).toEqual([
      expect.objectContaining({ path: [0, 'persistance', 'effet', 'ops', 0, 'disease', 'id'], message: expect.stringContaining('« maladie-fantome » est absent du catalogue') }),
    ]);
  });
});

describe('le moteur diffère l’épreuve écrite dans le nœud', () => {
  it.each([
    { severity: undefined, difficulty: 'tresFacile' },
    { severity: 'moderee', difficulty: 'facile' },
    { severity: 'grave', difficulty: 'accessible' },
  ] as const)('le cycle Toxine transmet $difficulty et sa branche d’échec', ({ severity, difficulty }) => {
    const inst = { symptom: toxine, gravite: severity };
    const opsEchec = [{ op: 'kill' }];
    expect(symptomOnTick(inst, cat)).toEqual({ difficulty, test, onFail: opsEchec });

    const c = combattantDeTest({ diseases: [{
      id: toxineAigueId, phase: 'active', symptoms: [inst],
      minutesLeft: 3 * MINUTES_PER_DAY, durationMinutes: 3 * MINUTES_PER_DAY,
    }] });
    const { specs, defer } = porteEntretien();
    tickDisease(c, MINUTES_PER_DAY, auxDes(desEnSuite([]), cat), defer, undefined, cat);
    expect(specs).toMatchObject([{
      kind: 'maladie-test-quotidien', difficulty, test,
      meta: { source: { kind: 'maladie', id: toxineAigueId }, symptom: toxine, opsEchec },
    }]);
  });

  it('le Test quotidien déclaré sur la maladie remonte avec le symptôme mis en jeu', () => {
    const c = combattantDeTest({ diseases: [
      contractDisease(maladieId, { incubation: 'instant', duration: enJours(30) }, cat)!,
    ] });
    const { specs, defer } = porteEntretien();
    tickDisease(c, MINUTES_PER_DAY, auxDes(desEnSuite([]), cat), defer, undefined, cat);
    expect(specs).toMatchObject([{
      kind: 'maladie-test-quotidien', difficulty: 'intermediaire', test,
      meta: { source: { kind: 'maladie', id: maladieId }, symptom: fievre, opsEchec: [aggravation] },
    }]);
  });
});
