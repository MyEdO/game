/**
 * Les champs de Talent du CRB que le moteur lit seul, un cas positif et un cas négatif, sur des Talents de fixture : le
 * seuil de Corruption en formule (CRB 021 l.494 ; LDB 10), les Blessures guéries en plus à la récupération
 * (CRB 021 l.534), la source qui lève un malus (CRB 021 l.652) et la réussite d'office au Test opposé
 * (CRB 021 l.514). #7376
 */
import { describe, expect, it } from 'vitest';
import { catalogueAvec, sourceDuCoeur } from '../data/catalogueAvec.testkit';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import type { LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { combattantDeTest, blessuresDeBase } from './combattantDeTest.testkit';
import { corruptionThreshold } from './corruption';
import type { Coeur } from './modeleDeProgression';
import { restoreFortune } from './fortune';
import { applyRecoveryDay } from './rest';
import { avecSource, cibleDuTest, drCompte, evaluateTest, moduleParLeSolde, sommeDesDRComptes } from './tests';
import { resolveOpposed } from './testOppose';
import { getTestPolicy } from './testPolicy';
import { drFixe } from './tests.testkit';
import type { Combatant, LigneDeSource } from './types';
import { prendreLUsageDeSeance, usagesDeSeancePris } from './usagesDeSeance';

type Combat = NonNullable<NonNullable<LivreDeTest['talents.json']>[number]['combat']>;
const TALENT = 'talent-de-fixture';
const COEURS = ['4e', '5e'] as const;
const livre = (combat: Combat, coeur: Coeur = '5e'): Catalogue => catalogueAvec({
  'talents.json': [{ id: TALENT, type: 'talents', label: TALENT, source: sourceDuCoeur(coeur), max: 3, test: null, combat }],
}, { regles: {}, coeur });
const porteur = (times: number, over: Parameters<typeof combattantDeTest>[0] = {}): Combatant => combattantDeTest({
  id: 'porteur', camp: 'groupe', characteristics: { endurance: 40, 'force-mentale': 30 }, talents: times ? [{ talentId: TALENT, times }] : [], ...over,
});

describe('corruptionThreshold : une formule par niveau', () => {
  it.each(COEURS)('au cœur %s : un nombre par niveau, ou le double du seuil ; rien sans le Talent', (coeur) => {
    const seuil = (combat: Combat, times: number) => corruptionThreshold(porteur(times), livre(combat, coeur));
    const doublant: Combat = { corruptionThreshold: { sum: [{ bonusOf: 'force-mentale' }, { bonusOf: 'endurance' }] } };
    expect([0, 1, 3].map((n) => seuil({ corruptionThreshold: 1 }, n))).toEqual([7, 8, 10]);
    expect([0, 1].map((n) => seuil(doublant, n))).toEqual([7, 14]);
  });
});

describe('guerisonEnPlus : à la récupération', () => {
  const guerir = (times: number, test: { sl: number; success: boolean } | null, journeesDeRepos: number) => {
    const c = porteur(times, { wounds: blessuresDeBase(30, 5) });
    applyRecoveryDay(c, test, [], livre({ guerisonEnPlus: 2 }, '4e'), { journeesDeRepos });
    return c.wounds.current - 5;
  };
  it('deux de plus quand le Test guérit ; rien sans Test, ni quand rien ne guérit', () => {
    const reussi = { sl: 1, success: true };
    expect([guerir(0, reussi, 0), guerir(1, reussi, 0)]).toEqual([5, 7]);
    expect([guerir(1, { sl: -1, success: false }, 1), guerir(0, null, 1), guerir(1, null, 1)], 'le repos seul, avec puis sans Test').toEqual([6, 4, 4]);
    expect(guerir(1, { sl: -1, success: false }, 0)).toBe(0);
  });
});

describe('la source sansMalus', () => {
  const LEVE: LigneDeSource = { label: 'Levée', famille: 'jet', ref: { category: 'talents', id: TALENT }, sens: 'sansMalus', cause: 'levee', leve: { valeur: -10, dr: -2 } };
  it('rend à la cible sa valeur et son DR, une fois, et tait les DR négatifs comptés après le dé', () => {
    const cible = cibleDuTest(40, 'intermediaire');
    const levee = avecSource(avecSource(cible, LEVE), LEVE);
    expect([levee.valeur - cible.valeur, levee.dr - cible.dr]).toEqual([10, 2]);
    expect([drCompte(cible, -1), drCompte(levee, -1), drCompte(levee, 1)]).toEqual([-1, 0, 1]);
    const mods = [-2, 1].map((dr) => ({ label: 'm', dr, famille: 'jet' as const, ref: { category: 'regles', id: 'x' } }));
    expect([sommeDesDRComptes(cible, mods), sommeDesDRComptes(levee, mods)]).toEqual([-1, 1]);
  });
  it('lève le DR d’un Désavantage en trop, jamais l’inversion du dé', () => {
    const policy = getTestPolicy(livre({}));
    const cible = cibleDuTest(40, 'intermediaire');
    expect(moduleParLeSolde(17, cible, -2, policy)).toEqual({ roll: 71, dr: -1 });
    expect(moduleParLeSolde(17, avecSource(cible, LEVE), -2, policy)).toEqual({ roll: 71, dr: 0 });
  });
});

describe('la réussite d’office au Test opposé', () => {
  it('l’emporte malgré un DR moindre ; sans elle, le DR tranche', () => {
    const att = { ...evaluateTest(11, cibleDuTest(80)), sl: drFixe(7) };
    const def = { ...evaluateTest(1, cibleDuTest(30)), sl: drFixe(0) };
    expect(resolveOpposed(att, def).winner).toBe('attaquant');
    expect(resolveOpposed(att, { ...def, dOffice: true }).winner).toBe('defenseur');
  });
});

describe('le registre des usages par séance', () => {
  it('compte par entité et Spécialisation ; la séance neuve le vide, pour un héros comme pour un autre', () => {
    for (const camp of ['groupe', 'neutre'] as const) {
      const c = porteur(1, { camp });
      prendreLUsageDeSeance(c, { id: TALENT, spec: 'a' });
      expect([{ id: TALENT, spec: 'a' }, { id: TALENT, spec: 'b' }, { id: TALENT }].map((de) => usagesDeSeancePris(c, de))).toEqual([1, 0, 0]);
      expect(restoreFortune(c).heros.usagesDeSeance).toBeUndefined();
    }
  });
});
