/**
 * Le dé des unités qu'un Talent donne à un Test réussi, au mieux, et la dispense qu'il en donne : `evaluateTest`
 * convertit seul les unités, `talentQuiDispense` juge seul la dispense. CRB 021 l.530, l.562, l.680
 */
import { describe, expect, it } from 'vitest';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import type { LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { combattantDeTest } from './combattantDeTest.testkit';
import { sourcesDAvantage } from './porteeDUnTest';
import { talentQuiDispense } from './talentsPossedes';
import { avecSource, bumpSL, cibleBrute, cibleDuTest, evaluateTest, jetPose, moduleParLeSolde, reussiteForcee, type Cible } from './tests';
import { probabiliteDeReussite } from './probabilitesDeTest';
import { getTestPolicy } from './testPolicy';
import { JET_DE_TEST } from './tests.testkit';
import { DIFFICULTE_PAR_DEFAUT, type Difficulty, type LigneDeSource } from './types';
import { talentTestSLBonus } from './drDuPorteur.testkit';

type Talent = NonNullable<LivreDeTest['talents.json']>[number];
type Match = NonNullable<Talent['test']>['matches'][number];
const talent = (id: string, matches: Match[]): Talent =>
  ({ id, type: 'talents', label: id, source: { book: 'core-rulebook-5e', page: 1 }, max: 1, test: { matches } });
const CAT = catalogueAvec({ 'talents.json': [
  talent('aux-unites', [{ skill: { id: 'ragot' }, donne: 'unites' }]),
  talent('dispense', [
    { skill: { id: 'ramer' }, contexte: 'perilDesEaux', jusqua: 'intermediaire', donne: 'dispense' },
    { skill: { id: 'resistance' }, contexte: 'premierJourEnMer', donne: 'dispense' },
  ]),
] }, { regles: {}, coeur: '5e' });
const porteur = (talentId: string) => combattantDeTest({ camp: 'groupe', talents: [{ id: talentId, times: 1 }] });
const UNITES: LigneDeSource = { label: 'u', famille: 'jet', sens: 'unites', cause: 'talents/u' };
const p5 = getTestPolicy(CAT);
const cible = (valeur: number, difficulty: Difficulty = DIFFICULTE_PAR_DEFAUT): Cible => avecSource(cibleDuTest(valeur, difficulty, 0, p5), UNITES);
const issue = (de: number, c: Cible) => { const { success, sl } = evaluateTest(de, c, undefined, p5, CAT); return [success, sl]; };

describe('le dé des unités, après le jet, au mieux (CRB 021 l.680)', () => {
  it.each<[string, number, number, number]>([
    ['07 : les unités', 7, 63, 7],
    ['47 : les unités', 47, 63, 7],
    ['41 : le DR', 41, 63, 2],
    ['40 : une unité de 0 vaut 0', 40, 63, 2],
    ['88 : le double garde son plancher, les unités le dépassent', 88, 95, 8],
    ['33 : le plancher du double dépasse les unités', 33, 63, 5],
  ])('%s', (_cas, de, valeur, sl) => {
    expect(issue(de, cible(valeur))).toEqual([true, sl]);
  });

  it('un Test raté garde son DR', () => {
    expect(issue(79, cible(63))).toEqual([false, -1]);
    expect(issue(99, cible(63))).toEqual(issue(99, cibleDuTest(63, 'intermediaire', 0, p5)));
  });

  it('les modificateurs de DR s’ajoutent aux unités, à la pose comme après elle (CRB 024 l.58-63)', () => {
    expect(issue(37, cible(63, 'difficile'))).toEqual([true, 5]);
    const pose = jetPose(evaluateTest(47, cible(63), undefined, p5, CAT));
    expect(bumpSL(pose, 1, p5).sl).toBe(8);
    expect(evaluateTest(41, cibleBrute(pose), undefined, p5, CAT).sl).toBe(2);
  });

  it('une réussite forcée garde le DR imposé, et une ré-évaluation avec lui', () => {
    const force = jetPose(reussiteForcee(JET_DE_TEST, 47, cible(63), { impose: 9 }, undefined, p5, CAT));
    expect([force.sl, bumpSL(force, 1, p5).sl]).toEqual([9, 10]);
  });

  it('ni Avantage ni Désavantage : les chances et le solde n’en changent pas', () => {
    expect(probabiliteDeReussite(cible(43), p5, CAT)).toBe(probabiliteDeReussite(cibleDuTest(43, 'intermediaire', 0, p5), p5, CAT));
    expect(moduleParLeSolde(61, cible(43), 0, p5)).toEqual({ roll: 61, dr: 0 });
  });

  it('le Talent pose une source, et aucun DR par Niveau (CRB 021 l.5)', () => {
    const c = porteur('aux-unites');
    const sources = (id: 'ragot' | 'charme') => sourcesDAvantage(c, { skill: { id } }, () => false, CAT).map((s) => [s.sens, s.cause]);
    expect([sources('ragot'), sources('charme')]).toEqual([[['unites', 'talents/aux-unites']], []]);
    expect(talentTestSLBonus(c, { skill: { id: 'ragot' } }, () => true, CAT)).toBe(0);
  });
});

describe('la dispense d’un Test (CRB 021 l.530, l.562)', () => {
  const RAMER = { skill: { id: 'ramer' as const }, contexte: 'perilDesEaux' as const };
  const juge = (id: string, q: Parameters<typeof talentQuiDispense>[1], d: Difficulty) => talentQuiDispense(porteur(id), q, d, () => false, CAT);
  it.each<[Difficulty, string | undefined]>([
    ['tresFacile', 'dispense'], ['accessible', 'dispense'], ['intermediaire', 'dispense'], ['complexe', undefined], ['difficile', undefined],
  ])('jusqu’à Intermédiaire : %s', (d, attendu) => {
    expect(juge('dispense', RAMER, d)).toBe(attendu);
  });
  it('sans plafond, toute Difficulté ; hors du contexte ou sans le Talent, rien', () => {
    expect(juge('dispense', { skill: { id: 'resistance' }, contexte: 'premierJourEnMer' }, 'tresDifficile')).toBe('dispense');
    expect(juge('dispense', { skill: { id: 'ramer' } }, 'accessible')).toBeUndefined();
    expect(juge('aux-unites', RAMER, 'accessible')).toBeUndefined();
  });
  it('la dispense n’est ni un Avantage, ni un DR', () => {
    expect(sourcesDAvantage(porteur('dispense'), RAMER, () => true, CAT)).toEqual([]);
    expect(talentTestSLBonus(porteur('dispense'), RAMER, () => true, CAT)).toBe(0);
  });
});
