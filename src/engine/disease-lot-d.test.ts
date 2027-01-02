import { diseasePassiveOps } from './passifsDeMaladie';
import { enJours, auxDes, tickDisease } from './maladie.testkit';
import { elanFixe } from './elan.testkit';
import { describe, it, expect } from 'vitest';
import { catalogueDu } from './catalogueDu';
import { catalogueDeTest, idDeFixtureSousCatalogue, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { diseaseDefs, contractDisease, applyContraction, hasActiveCapability, contagiousDiseases, Disease } from './disease';
import { makeRNG } from './dice';
import { MINUTES_PER_DAY } from './clock';
import type { CharKey, Combatant } from './types';
import { porteEntretien, applique } from './upkeepPorte.testkit';
import type { OpPassive } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { desDuTest } from './dice.testkit';
import { blessuresSurLeProfil, blessuresDeBase } from './combattantDeTest.testkit';

const source = { book: 'livre-du-banc', page: 1 } as const;
const refs = catalogueDeTest({});
type SymptomesDuBanc = NonNullable<LivreDeTest['symptoms.json']>;
type MaladiesDuBanc = NonNullable<LivreDeTest['maladies.json']>;
const symptome = (id: string, champs: Omit<SymptomesDuBanc[number], 'id' | 'type' | 'label' | 'desc' | 'source'>): SymptomesDuBanc[number] =>
  ({ id, type: 'symptoms', label: id, desc: 'Symptôme du banc', source, ...champs });
const temps = { dice: { n: 1, sides: 10 }, unite: 'days' } as const;
const maladie = (id: string, idDuSymptome: string, apresGuerison?: 'immunite'): MaladiesDuBanc[number] => ({
  id, type: 'maladies', label: id, desc: 'Maladie du banc', source, contractDifficulty: 'accessible',
  incubation: temps, duration: temps, ...(apresGuerison ? { apresGuerison } : {}),
  symptoms: [{ symptom: idDeFixtureSousCatalogue('symptome', idDuSymptome, undefined, refs) }],
});

const physiques = ['capacite-de-combat', 'capacite-de-tir', 'force', 'endurance', 'agilite', 'dexterite'] as const;
const penalites = (amount: number, caracteristiques: readonly CharKey[]) =>
  caracteristiques.map((characteristic) => ({ op: 'testMod' as const, amount, characteristic }));
const catalogue = catalogueDeTest({
  'maladies.json': [
    maladie('bubons-du-banc', 'bubons-du-banc'),
    maladie('convulsions-du-banc', 'convulsions-du-banc'),
    maladie('demangeaisons-du-banc', 'demangeaisons-du-banc'),
    maladie('nausee-du-banc', 'nausee-du-banc'),
    maladie('verole-du-banc', 'toux-du-banc', 'immunite'),
  ],
  'symptoms.json': [
    symptome('bubons-du-banc', { passive: penalites(-10, [...physiques, 'sociabilite']) }),
    symptome('convulsions-du-banc', { passive: penalites(-10, physiques), passiveBySeverity: { moderee: penalites(-20, physiques) } }),
    symptome('demangeaisons-du-banc', { passive: penalites(-10, ['sociabilite']) }),
    symptome('nausee-du-banc', { capabilities: { nausea: true } }),
    symptome('toux-du-banc', { capabilities: { contagious: true } }),
  ],
});

/** Pénalité aux TESTS d'une Caractéristique due aux maladies actives (LDB 20 l.145-170 : « pénalité […] à
 *  tous vos Tests ») — lit les `testMod{characteristic}` passifs des symptômes. */
const pen = (c: Combatant, char: string): number[] =>
  diseasePassiveOps(c, catalogue).map((m) => m.op).filter((o): o is Extract<OpPassive, { op: 'testMod' }> => o.op === 'testMod' && o.characteristic === char).map((o) => o.amount);

/** Lot D — complément Maladies (LDB 20) : la Litanie de la Pestilence au complet + nouveaux symptômes. */

function mk(over: Partial<Combatant> = {}): Combatant {
  return blessuresSurLeProfil({
    id: 'h', label: 'H', camp: 'groupe',
    characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 30, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 },
    wounds: blessuresDeBase(12), advantage: elanFixe(0), conditions: [],
    weapons: [], armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
    skills: [], talents: [], movement: 4,
    ...over,
  }) as Combatant;
}
const active = (name: string): Disease => {
  const dz = contractDisease(name, { incubation: 'instant', duration: enJours(5) }, catalogue)!;
  return dz;
};

describe('Corpus LDB 20 — les 9 maladies de la Litanie de la Pestilence', () => {
  it('toutes présentes dans diseaseDefs()', () => {
    const defs = diseaseDefs(catalogueDu({}));
    for (const n of ['infection-mineure', 'blessure-purulente', 'infection-du-sang', 'courante-galopante',
      'fievre-du-rongeur', 'flux-sanglant', 'peste-noire', 'verole-du-tanneur', 'verole-urticante']) {
      expect(defs[n], n).toBeTruthy();
    }
  });
  it('Fièvre du Rongeur : symptômes du verbatim (LDB 20 l.56)', () => {
    expect(diseaseDefs(catalogueDu({}))['fievre-du-rongeur'].symptoms.map((s) => s.symptom).sort()).toEqual(
      ['blesse', 'convulsions', 'demangeaisons', 'fievre', 'malaise', 'persistant'].sort(),
    );
  });
});

describe('nouveaux symptômes — pénalités (LDB 20 l.95-194)', () => {
  it('bubons : −10 Tests Physiques ET Sociabilité', () => {
    const c = mk({ diseases: [active('bubons-du-banc')] });
    expect(pen(c, 'force')).toContain(-10);
    expect(pen(c, 'sociabilite')).toContain(-10);
  });
  it('convulsions : −10 Physiques (pas la Sociabilité)', () => {
    const c = mk({ diseases: [active('convulsions-du-banc')] });
    expect(pen(c, 'agilite')).toContain(-10);
    expect(pen(c, 'sociabilite')).toEqual([]);
  });
  /**
   * LDB 20 l.151 : « Subissez une pénalité de -10 […] Si le symptôme est indiqué (Modéré), cette pénalité
   * passe à -20. Si le symptôme est indiqué comme (Grave), vous devez être attaché […] ». Le livre ne
   * RECHIFFRE pas (Grave) : le palier grave reprend −20 (arbitrage `maison` porté par `symptoms.json`),
   * faute de quoi aggraver Modéré → Grave ALLÉGERAIT la pénalité.
   */
  it('convulsions : (Grave) n’est JAMAIS plus léger que (Modéré)', () => {
    const par = (severity?: 'moderee' | 'grave'): number => {
      const dz = active('convulsions-du-banc');
      dz.symptoms = dz.symptoms.map((s) => ({ ...s, ...(severity ? { gravite: severity } : {}) }));
      const c = mk({ diseases: [dz] });
      return Math.min(...pen(c, 'agilite'));
    };
    expect(par(undefined)).toBe(-10);
    expect(par('moderee')).toBe(-20);
    expect(par('grave'), '(Grave) conserve au moins la pénalité de (Modéré)').toBeLessThanOrEqual(par('moderee'));
  });
  it('démangeaisons : −10 Sociabilité seulement', () => {
    const c = mk({ diseases: [active('demangeaisons-du-banc')] });
    expect(pen(c, 'sociabilite')).toContain(-10);
    expect(pen(c, 'force')).toEqual([]);
  });
  it('nausée / toux : prédicats pour les câblages (Sonné sur Esquive ratée, contagion)', () => {
    const c = mk({ diseases: [active('nausee-du-banc')] });
    expect(hasActiveCapability(c, 'nausea', catalogue)).toBe(true);
    const v = mk({ diseases: [active('verole-du-banc')] });
    expect(contagiousDiseases(v, catalogue).length).toBe(1);
  });
});

describe('Vérole Urticante — immunité après guérison (LDB 20 l.123)', () => {
  it('guérison naturelle → inscrite dans maladiesSurvecues ; recontraction impossible', () => {
    const c = mk({ diseases: [contractDisease('verole-du-banc', { incubation: 'instant', duration: enJours(1) }, catalogue)!] });
    // Le Test de fin part à la porte ; l'issue est INJECTÉE (réussite) → guérison + immunité.
    const { specs, defer } = porteEntretien();
    tickDisease(c, 2 * MINUTES_PER_DAY, auxDes(makeRNG(3), catalogue), defer, undefined, catalogue);
    for (const s of specs) applique(c, s, { success: true }, desDuTest, catalogue);
    expect(c.diseases).toEqual([]);
    expect(c.maladiesSurvecues).toContain('verole-du-banc');
    const log = applyContraction(c, 'verole-du-banc', false, auxDes(makeRNG(4), catalogue), 0, undefined, catalogue);
    expect(log).toEqual([]);
    expect(c.diseases).toEqual([]);
  });
});
