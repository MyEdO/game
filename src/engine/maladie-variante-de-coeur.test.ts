import { enJours, auxDes, maladieAuxDes, tickDisease, vivreUnJour } from './maladie.testkit';
/**
 * Une maladie et un symptôme partagés, republiés au CRB, jouent leur forme CRB sous le cœur 5e et leur forme LDB sous le
 * cœur 4e, par les lecteurs du moteur ; le `null` d'une variante complète retire le champ ; le jour veillé suit le
 * plancher de la règle du cœur ; l'échec d'un symptôme partagé aggrave dans la maladie du cycle. CRB 039 ; LDB 09 l.265 ;
 * #1816 ; #6165 ; #7047
 */
import { describe, expect, it } from 'vitest';
import { catalogueAvec, sourceDuCoeur } from '../data/catalogueAvec.testkit';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { catalogueDeTest, REGLES_DU_TRAITEMENT, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import type { Coeur } from './modeleDeProgression';
import { MINUTES_PER_DAY } from './clock';
import { combattantDeTest } from './combattantDeTest.testkit';
import { aucunDe } from './dice.testkit';
import { activeSymptoms, contractDisease } from './disease';
import { diseasePassiveOps } from './passifsDeMaladie';
import type { UpkeepDeferTest } from './types';
import { applique, porteEntretien } from './upkeepPorte.testkit';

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
    passiveBySeverity: null, effects: null, onTick: null, aLaFin: null, visiblePassive: null, visibleLocations: null, capabilities: null,
  }],
} as unknown as Symptome;
const jours = (plus: number) => ({ dice: { n: 0, sides: 0, plus }, unite: 'days' });
const MALADIE = {
  id: 'maladie-partagee-de-fixture', type: 'maladies', label: 'Maladie de fixture', desc: 'Maladie de fixture.',
  source: sourceDuCoeur('4e'),
  contractDifficulty: 'accessible', incubation: jours(0), duration: jours(5),
  symptoms: [{ symptom: 'symptome-partage-de-fixture' }, { symptom: 'symptome-du-ldb-de-fixture' }],
  apresGuerison: 'immunite',
  variants: [{
    when: { coeur: '5e' }, source: sourceDuCoeur('5e'),
    contractDifficulty: 'accessible', aggravationInfection: null, testDeContraction: null, incubation: jours(0), duration: jours(2),
    symptoms: [{ symptom: 'symptome-partage-de-fixture' }], apresGuerison: null, infectionPassive: null, infectionPeriodeJours: null,
    contaminatesWaterBarrel: null, dailyTest: null, mutation: null, dureeAuFrais: null, reExposition: null, neToucheQue: null,
    suite: null, endTestDifficulty: null,
  }],
} as unknown as Maladie;

const sous = (coeur: Coeur) => catalogueAvec({ 'maladies.json': [MALADIE], 'symptoms.json': [SYMPTOME] }, { ...catalogueDuProcessus().composition, coeur });

function malade(coeur: Coeur) {
  const cat = sous(coeur);
  const dz = maladieAuxDes(MALADIE.id, aucunDe, undefined, cat)!;
  return { cat, dz, c: combattantDeTest({ diseases: [dz] }) };
}

describe('maladie et symptôme partagés à variante de cœur complète', () => {
  it('la contraction lit la Durée et les symptômes du cœur de la partie', () => {
    expect(malade('4e').dz.durationMinutes).toBe(5 * MINUTES_PER_DAY);
    expect(malade('5e').dz.durationMinutes).toBe(2 * MINUTES_PER_DAY);
    expect(activeSymptoms(malade('4e').c).map((s) => s.inst.symptom)).toEqual(['symptome-partage-de-fixture', 'symptome-du-ldb-de-fixture']);
    expect(activeSymptoms(malade('5e').c).map((s) => s.inst.symptom)).toEqual(['symptome-partage-de-fixture']);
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
      tickDisease(c, MINUTES_PER_DAY, auxDes(aucunDe, cat), (s) => tests.push(s), undefined, cat);
      return tests.filter((s) => s.meta?.symptom === 'symptome-partage-de-fixture').map((s) => [s.kind, s.difficulty]);
    };
    expect(testsDuJour('4e')).toEqual([['maladie-test-quotidien', 'accessible']]);
    expect(testsDuJour('5e')).toEqual([]);
  });
});

it('le jour veillé raccourcit la Durée jusqu’au plancher de la règle du cœur : un jour sous 4e, aucun sous 5e', () => {
  const restant = (coeur: Coeur) => {
    const cat = catalogueDeTest({ 'maladies.json': [{ ...MALADIE, symptoms: [], variants: undefined }], 'regles.json': REGLES_DU_TRAITEMENT, coeur });
    const dz = { ...contractDisease(MALADIE.id, { incubation: 'instant', duration: enJours(2) }, cat)!, vecueJusqua: 0 };
    const c = combattantDeTest({ diseases: [dz] });
    vivreUnJour(c, auxDes(aucunDe, cat), () => {}, true, undefined, cat);
    return c.diseases?.[0]?.minutesLeft;
  };
  expect(restant('4e')).toBe(MINUTES_PER_DAY);
  expect(restant('5e'), 'la Durée épuisée, la maladie est finie (CRB 039 l.201)').toBeUndefined();
});

/** Un symptôme partagé dont la variante 5e porte le Test quotidien, sur une maladie SANS variante : l'échec aggrave le
 *  symptôme dans la maladie du cycle, qu'il ne nomme pas. CRB 039 l.145-147 ; #7047 */
describe('symptôme partagé dont l’échec aggrave sans nommer sa maladie', () => {
  const echec = { op: 'aggravateSymptom', symptom: { id: 'toxine-de-fixture' }, gravite: 'grave', sinon: [{ op: 'kill' }] };
  const nulles = { passive: null, effects: null, aLaFin: null, visiblePassive: null, visibleLocations: null, capabilities: null };
  const inconscient = { grave: [{ op: 'condition', id: { id: 'inconscient' }, resolveWindow: 'none' }] };
  const TOXINE = {
    id: 'toxine-de-fixture', type: 'symptoms', label: 'Toxine de fixture', desc: 'Symptôme de fixture.', source: sourceDuCoeur('4e'),
    onTick: { test: CYCLE_LDB },
    variants: [{
      when: { coeur: '5e' }, source: sourceDuCoeur('5e'), ...nulles, passiveBySeverity: inconscient,
      onTick: { test: { ...CYCLE_LDB, echec: { kind: 'effet', effet: { type: 'ops', ops: [echec], on: 'target' } } } },
    }],
  } as unknown as Symptome;
  const SPASME = {
    id: 'spasme-de-fixture', type: 'symptoms', label: 'Spasme de fixture', desc: 'Symptôme de fixture.', source: sourceDuCoeur('4e'),
    variants: [{
      when: { coeur: '5e' }, source: sourceDuCoeur('5e'), ...nulles, passiveBySeverity: inconscient,
      onTick: { ops: [{ ...echec, symptom: { id: 'spasme-de-fixture' } }] },
    }],
  } as unknown as Symptome;
  const SANS_VARIANTE = {
    id: 'maladie-sans-variante-de-fixture', type: 'maladies', label: 'Maladie sans variante', desc: 'Maladie de fixture.',
    source: sourceDuCoeur('4e'), contractDifficulty: 'accessible', incubation: jours(0), duration: jours(9),
    symptoms: [{ symptom: 'toxine-de-fixture' }, { symptom: 'spasme-de-fixture' }],
  } as unknown as Maladie;
  /** Le porteur de la maladie sans variante, réduite au seul symptôme `symptome` (l'autre aggraverait aussi). */
  const porteur = (coeur: Coeur, symptome = 'toxine-de-fixture') => {
    const cat = catalogueAvec({ 'maladies.json': [SANS_VARIANTE], 'symptoms.json': [TOXINE, SPASME] }, { ...catalogueDuProcessus().composition, coeur });
    const dz = maladieAuxDes(SANS_VARIANTE.id, aucunDe, undefined, cat)!;
    return { cat, c: combattantDeTest({ fate: 0, diseases: [{ ...dz, symptoms: dz.symptoms.filter((s) => s.symptom === symptome) }] }) };
  };
  const severite = (c: ReturnType<typeof porteur>['c'], id: string) => c.diseases?.[0]?.symptoms.find((s) => s.symptom === id)?.gravite;
  const inconscients = (c: ReturnType<typeof porteur>['c'], cat: ReturnType<typeof porteur>['cat'], id: string) =>
    diseasePassiveOps(c, cat).filter((m) => m.src?.id === id).map((m) => m.op);
  /** Un jour de cycle : les Tests différés de la Toxine, ratés par la même route que l'applier de nuit. */
  const jourRate = ({ c, cat }: ReturnType<typeof porteur>) => {
    const { specs, defer } = porteEntretien();
    tickDisease(c, MINUTES_PER_DAY, auxDes(aucunDe, cat), defer, undefined, cat);
    const tests = specs.filter((s) => s.meta?.symptom === 'toxine-de-fixture');
    for (const s of tests) applique(c, s, { success: false }, aucunDe, cat);
    return tests.map((s) => [s.kind, s.difficulty]);
  };

  it('voie différée, sous 5e : le Test du symptôme tombe, 1er échec → Grave et Inconscient, 2e → mort', () => {
    const p = porteur('5e');
    expect(jourRate(p)).toEqual([['maladie-test-quotidien', 'accessible']]);
    expect(severite(p.c, 'toxine-de-fixture')).toBe('grave');
    expect(inconscients(p.c, p.cat, 'toxine-de-fixture')).toEqual(inconscient.grave);
    expect(p.c.dead).toBeFalsy();
    jourRate(p);
    expect(p.c.dead).toBe(true);
  });

  it('voie inline, sous 5e : l’aggravation sans maladie vise la maladie du cycle', () => {
    const p = porteur('5e', 'spasme-de-fixture');
    tickDisease(p.c, MINUTES_PER_DAY, auxDes(aucunDe, p.cat), () => {}, undefined, p.cat);
    expect(severite(p.c, 'spasme-de-fixture')).toBe('grave');
    expect(p.c.dead).toBeFalsy();
    tickDisease(p.c, MINUTES_PER_DAY, auxDes(aucunDe, p.cat), () => {}, undefined, p.cat);
    expect(p.c.dead).toBe(true);
  });

  it('sous 4e, le Test de base du symptôme', () => {
    expect(jourRate(porteur('4e'))).toEqual([['maladie-test-quotidien', 'accessible']]);
  });
});
