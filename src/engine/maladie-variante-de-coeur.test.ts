/**
 * Une maladie et un symptôme partagés, republiés au CRB, jouent leur forme CRB sous le cœur 5e et leur forme LDB sous le
 * cœur 4e, par les lecteurs du moteur ; le `null` d'une variante complète retire le champ ; le jour veillé suit le
 * plancher de la règle du cœur. CRB 039 ; LDB 09 l.265 ; #1816 ; #6165
 */
import { describe, expect, it } from 'vitest';
import { catalogueAvec, sourceDuCoeur } from '../data/catalogueAvec.testkit';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { catalogueDeTest, REGLES_DU_TRAITEMENT, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import type { Coeur } from './modeleDeProgression';
import { MINUTES_PER_DAY } from './clock';
import { combattantDeTest } from './combattantDeTest.testkit';
import { aucunDe } from './dice.testkit';
import { activeSymptoms, contractDisease, tickDisease } from './disease';
import { diseasePassiveOps } from './passifsDeMaladie';
import { dailyDiseaseUpkeep } from './rest';
import type { UpkeepDeferTest } from './types';

type Maladie = NonNullable<LivreDeTest['maladies.json']>[number];
type Symptome = NonNullable<LivreDeTest['symptoms.json']>[number];

const CYCLE_LDB = {
  kind: 'test', test: { skill: { id: 'resistance' }, difficulty: 'accessible' },
  reussite: { kind: 'sequence', etapes: [] },
  echec: { kind: 'effet', effet: { type: 'ops', ops: [{ op: 'kill' }], on: 'target' } },
};
const SYMPTOME = {
  id: 'symptome-partage-de-fixture', type: 'symptoms', label: 'Symptôme de fixture', desc: 'Symptôme de fixture.',
  source: sourceDuCoeur('4e'),
  passive: [{ op: 'testMod', amount: -10, characteristic: 'sociabilite' }],
  onTick: { test: CYCLE_LDB },
  variants: [{
    when: { coeur: '5e' }, source: sourceDuCoeur('5e'),
    passive: [{ op: 'charDRBonus', characteristic: 'sociabilite', bonus: -1 }],
    passiveBySeverity: null, effects: null, onTick: null, visiblePassive: null, visibleLocations: null, capabilities: null,
  }],
} as unknown as Symptome;
const jours = (plus: number) => ({ dice: { n: 0, sides: 0, plus }, unit: 'days' });
const MALADIE = {
  id: 'maladie-partagee-de-fixture', type: 'maladies', label: 'Maladie de fixture', desc: 'Maladie de fixture.',
  source: sourceDuCoeur('4e'),
  contractDifficulty: 'accessible', incubation: jours(0), duration: jours(5),
  symptoms: [{ symptomId: 'symptome-partage-de-fixture' }, { symptomId: 'symptome-du-ldb-de-fixture' }],
  immuneAfterCure: true,
  variants: [{
    when: { coeur: '5e' }, source: sourceDuCoeur('5e'),
    contractDifficulty: 'accessible', aggravationInfection: null, testDeContraction: null, incubation: jours(0), duration: jours(2),
    symptoms: [{ symptomId: 'symptome-partage-de-fixture' }], immuneAfterCure: null, infectionPassive: null,
    contaminatesWaterBarrel: null, dailyTest: null, mutation: null, dureeAuFrais: null, reExposition: null, neToucheQue: null,
    suite: null, endTestDifficulty: null,
  }],
} as unknown as Maladie;

const sous = (coeur: Coeur) => catalogueAvec({ 'maladies.json': [MALADIE], 'symptoms.json': [SYMPTOME] }, { ...catalogueDuProcessus().composition, coeur });

function malade(coeur: Coeur) {
  const cat = sous(coeur);
  const dz = contractDisease(MALADIE.id, aucunDe, undefined, cat)!;
  return { cat, dz, c: combattantDeTest({ diseases: [dz] }) };
}

describe('maladie et symptôme partagés à variante de cœur complète', () => {
  it('la contraction lit la Durée et les symptômes du cœur de la partie', () => {
    expect(malade('4e').dz.durationMinutes).toBe(5 * MINUTES_PER_DAY);
    expect(malade('5e').dz.durationMinutes).toBe(2 * MINUTES_PER_DAY);
    expect(activeSymptoms(malade('4e').c).map((s) => s.symptomId)).toEqual(['symptome-partage-de-fixture', 'symptome-du-ldb-de-fixture']);
    expect(activeSymptoms(malade('5e').c).map((s) => s.symptomId)).toEqual(['symptome-partage-de-fixture']);
  });

  it('les passifs du symptôme suivent sa variante de cœur', () => {
    const passifs = (coeur: Coeur) => {
      const { c, cat } = malade(coeur);
      return diseasePassiveOps(c, cat).filter((m) => m.src?.id === 'symptome-partage-de-fixture').map((m) => m.op);
    };
    expect(passifs('4e')).toEqual([{ op: 'testMod', amount: -10, characteristic: 'sociabilite' }]);
    expect(passifs('5e')).toEqual([{ op: 'charDRBonus', characteristic: 'sociabilite', bonus: -1 }]);
  });

  it('le cycle quotidien joue le Test du LDB sous 4e, et rien sous 5e où la variante retire `onTick`', () => {
    const testsDuJour = (coeur: Coeur) => {
      const { c, cat } = malade(coeur);
      const tests: Parameters<UpkeepDeferTest>[0][] = [];
      tickDisease(c, MINUTES_PER_DAY, aucunDe, (s) => tests.push(s), 0, undefined, cat);
      return tests.filter((s) => s.meta?.symptomId === 'symptome-partage-de-fixture').map((s) => [s.kind, s.difficulty]);
    };
    expect(testsDuJour('4e')).toEqual([['maladie-test-quotidien', 'accessible']]);
    expect(testsDuJour('5e')).toEqual([]);
  });
});

it('le jour veillé raccourcit la Durée jusqu’au plancher de la règle du cœur : un jour sous 4e, aucun sous 5e', () => {
  const restant = (coeur: Coeur) => {
    const cat = catalogueDeTest({ 'maladies.json': [{ ...MALADIE, symptoms: [], variants: undefined }], 'regles.json': REGLES_DU_TRAITEMENT, coeur });
    const dz = contractDisease(MALADIE.id, aucunDe, { incubation: 0, duration: 2 }, cat)!;
    const c = combattantDeTest({ diseases: [dz] });
    dailyDiseaseUpkeep(c, aucunDe, () => {}, true, undefined, cat);
    return c.diseases?.[0]?.minutesLeft;
  };
  expect(restant('4e')).toBe(MINUTES_PER_DAY);
  expect(restant('5e')).toBe(0);
});
