import { elanFixe } from './elan.testkit';
import { describe, it, expect } from 'vitest';
import { catalogueDu } from './catalogueDu';
import { catalogueDeTest, idDeFixtureSousCatalogue, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import {
  diseaseDefs, contractDisease, applyContraction, tickDisease, diseasePassiveOps,
  diseaseBlesseCount, hasActiveCapability, contagiousDiseases, Disease,
} from './disease';
import { makeRNG } from './dice';
import { MINUTES_PER_DAY } from './clock';
import type { CharKey, Combatant } from './types';
import { porteEntretien, applique } from './upkeepPorte.testkit';
import type { GameOp } from './ops';
import { desDuTest } from './dice.testkit';
import { blessuresSurLeProfil, blessuresDeBase } from './combattantDeTest.testkit';
import { faitsDe } from './faits';
import { campOf } from './relations';

const source = { book: 'livre-du-banc', page: 1 } as const;
const refs = catalogueDeTest({});
type SymptomesDuBanc = NonNullable<LivreDeTest['symptoms.json']>;
type MaladiesDuBanc = NonNullable<LivreDeTest['maladies.json']>;
const symptome = (id: string, champs: Omit<SymptomesDuBanc[number], 'id' | 'type' | 'label' | 'desc' | 'source'>): SymptomesDuBanc[number] =>
  ({ id, type: 'symptoms', label: id, desc: 'Symptôme du banc', source, ...champs });
const temps = { dice: { n: 1, sides: 10 }, unit: 'days' } as const;
const maladie = (id: string, idDuSymptome: string, apresGuerison?: 'immunite'): MaladiesDuBanc[number] => ({
  id, type: 'maladies', label: id, desc: 'Maladie du banc', source, contractDifficulty: 'accessible',
  incubation: temps, duration: temps, ...(apresGuerison ? { apresGuerison } : {}),
  symptoms: [{ symptomId: idDeFixtureSousCatalogue('symptome', idDuSymptome, undefined, refs) }],
});

const physiques = ['capacite-de-combat', 'capacite-de-tir', 'force', 'endurance', 'agilite', 'dexterite'] as const;
const penalites = (amount: number, caracteristiques: readonly CharKey[]) =>
  caracteristiques.map((characteristic) => ({ op: 'testMod' as const, amount, characteristic }));
const catalogue = catalogueDeTest({
  'maladies.json': [
    maladie('bubons-du-banc', 'bubons-du-banc'),
    maladie('convulsions-du-banc', 'convulsions-du-banc'),
    maladie('demangeaisons-du-banc', 'demangeaisons-du-banc'),
    maladie('gangrene-du-banc', 'gangrene'),
    maladie('nausee-du-banc', 'nausee-du-banc'),
    maladie('verole-du-banc', 'toux-du-banc', 'immunite'),
  ],
  'symptoms.json': [
    symptome('bubons-du-banc', { passive: penalites(-10, [...physiques, 'sociabilite']) }),
    symptome('convulsions-du-banc', { passive: penalites(-10, physiques), passiveBySeverity: { moderee: penalites(-20, physiques) } }),
    symptome('demangeaisons-du-banc', { passive: penalites(-10, ['sociabilite']) }),
    symptome('gangrene', { capabilities: { blocksHealing: true, amputation: true }, passive: penalites(-10, ['sociabilite']) }),
    symptome('nausee-du-banc', { capabilities: { nausea: true } }),
    symptome('toux-du-banc', { capabilities: { contagious: true } }),
  ],
});

/** Pénalité aux TESTS d'une Caractéristique due aux maladies actives (LDB 20 l.151-176 : « pénalité […] à
 *  tous vos Tests ») — lit les `testMod{characteristic}` passifs des symptômes. */
const pen = (c: Combatant, char: string): number[] =>
  diseasePassiveOps(c, catalogue).map((m) => m.op).filter((o): o is Extract<GameOp, { op: 'testMod' }> => o.op === 'testMod' && o.characteristic === char).map((o) => o.amount);

/** Lot D — complément Maladies (LDB 20) : la Litanie de la Pestilence au complet + nouveaux symptômes. */

function mk(over: Partial<Combatant> = {}): Combatant {
  return blessuresSurLeProfil({
    id: 'h', label: 'H', kind: 'heros',
    characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 30, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 },
    wounds: blessuresDeBase(12), advantage: elanFixe(0), conditions: [],
    weapons: [], armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
    skills: [], talents: [], movement: 4,
    ...over,
  }) as Combatant;
}
const active = (name: string): Disease => {
  const dz = contractDisease(name, makeRNG(1), { incubation: 0, duration: 5 }, catalogue)!;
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
  it('Fièvre du Rongeur : symptômes du verbatim (l.55)', () => {
    expect(diseaseDefs(catalogueDu({}))['fievre-du-rongeur'].symptoms.map((s) => s.symptomId).sort()).toEqual(
      ['blesse', 'convulsions', 'demangeaisons', 'fievre', 'malaise', 'persistant'].sort(),
    );
  });
});

describe('nouveaux symptômes — pénalités (LDB 20 l.99-200)', () => {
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
   * LDB 20 l.157 : « Subissez une pénalité de -10 […] Si le symptôme est indiqué (Modéré), cette pénalité
   * passe à -20. Si le symptôme est indiqué comme (Grave), vous devez être attaché […] ». Le livre ne
   * RECHIFFRE pas (Grave) : le palier grave reprend −20 (arbitrage `maison` porté par `symptoms.json`),
   * faute de quoi aggraver Modéré → Grave ALLÉGERAIT la pénalité.
   */
  it('convulsions : (Grave) n’est JAMAIS plus léger que (Modéré)', () => {
    const par = (severity?: 'moderee' | 'grave'): number => {
      const dz = active('convulsions-du-banc');
      dz.symptoms = dz.symptoms.map((s) => ({ ...s, ...(severity ? { severity } : {}) }));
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
  it('gangrène : compte comme Blessé (bloque 1 PB de guérison) + −10 Soc', () => {
    const c = mk({ diseases: [active('gangrene-du-banc')] });
    expect(diseaseBlesseCount(c, catalogue)).toBeGreaterThanOrEqual(1);
    expect(pen(c, 'sociabilite')).toContain(-10);
  });
  it('nausée / toux : prédicats pour les câblages (Sonné sur Esquive ratée, contagion)', () => {
    const c = mk({ diseases: [active('nausee-du-banc')] });
    expect(hasActiveCapability(c, 'nausea', catalogue)).toBe(true);
    const v = mk({ diseases: [active('verole-du-banc')] });
    expect(contagiousDiseases(v, catalogue).length).toBe(1);
  });
});

describe('Vérole Urticante — immunité après guérison (l.97)', () => {
  it('guérison naturelle → inscrite dans maladiesSurvecues ; recontraction impossible', () => {
    const c = mk({ diseases: [contractDisease('verole-du-banc', makeRNG(2), { incubation: 0, duration: 1 }, catalogue)!] });
    // Le Test de fin part à la porte ; l'issue est INJECTÉE (réussite) → guérison + immunité.
    const { specs, defer } = porteEntretien();
    tickDisease(c, 2 * MINUTES_PER_DAY, makeRNG(3), defer, undefined, undefined, catalogue);
    for (const s of specs) applique(c, s, { success: true }, desDuTest, catalogue);
    expect(c.diseases).toEqual([]);
    expect(c.maladiesSurvecues).toContain('verole-du-banc');
    const log = applyContraction(c, 'verole-du-banc', false, makeRNG(4), 0, undefined, catalogue);
    expect(log).toEqual([]);
    expect(c.diseases).toEqual([]);
  });
});

describe('gangrène — progression journalière (l.135+)', () => {
  it('échecs cumulés > BE → Localisation perdue (journalisée)', () => {
    const c = mk({ diseases: [contractDisease('gangrene-du-banc', makeRNG(5), { incubation: 0, duration: 30 }, catalogue)!] });
    // Le Test journalier de Gangrène part à la porte (« Test de Résistance Accessible (+20) »,
    // LDB 20 l.176) ; issues INJECTÉES : tout raté, BE 0 → Localisation perdue dès le 1er échec.
    const { specs, defer } = porteEntretien();
    tickDisease(c, 3 * MINUTES_PER_DAY, makeRNG(6), defer, 0, undefined, catalogue);
    const gangrenes = specs.filter((s) => s.kind === 'maladie-gangrene');
    expect(gangrenes.length, 'un Test par journée pleine').toBe(3);
    expect(gangrenes[0].test, 'la porte sait ce qui est testé').toEqual({ skill: { id: 'resistance' } });
    expect(gangrenes[0].difficulty).toBe('accessible');
    const log = gangrenes.flatMap((s) => applique(c, s, { success: false }, desDuTest, catalogue));
    expect(faitsDe(log)[0], 'BE 0 : le premier échec perd la Localisation').toEqual(
      { genre: 'maladie', cible: c.id, camp: campOf(c), id: 'gangrene-du-banc', issue: 'gangrene', echecs: 1, perdue: true, valeur: 1 });
    expect(c.diseases![0].gangreneLost).toBe(true);
  });
});
