/**
 * La part de DR qu'une réussite seule reçoit (`Cible.reussite`) et celle de toute issue, que la porte des jets lit au
 * porteur (`poserLaLectureDuPorteur`) : le verdict du DR final, puis la réussite. #6808
 * LDB 10 l.19 ; MDG 82 l.17 ; LDB 17 l.68 ; CRB 024 l.63
 */
import { afterEach, describe, expect, it } from 'vitest';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { getTestPolicy } from './testPolicy';
import {
  bumpSL,
  cibleBrute,
  cibleDe,
  cibleDuJetDeCombat,
  evaluateTest,
  forcedTR,
  jeterLeDe,
  poserLaLectureDuPorteur,
  rejeuSansLaLigne,
  type TestResult,
} from './tests';
import { seuilDeReussite } from './probabilitesDeTest';
import { JET_DE_TEST } from './tests.testkit';

const CAT = { '4e': catalogueAvec({}), '5e': catalogueAvec({}, { regles: {}, coeur: '5e' }) };
const P = { '4e': getTestPolicy(CAT['4e']), '5e': getTestPolicy(CAT['5e']) };
type Coeur = keyof typeof P;
const cible = (coeur: Coeur) => cibleDuJetDeCombat(45, 'intermediaire', 0, P[coeur]);
const sous = <T>(toute: number, reussite: number, corps: () => T): T => {
  const precedente = poserLaLectureDuPorteur(() => ({ toute, reussite }));
  try { return corps(); } finally { poserLaLectureDuPorteur(precedente); }
};
/** Le dé `de` contre 45, son porteur ajoutant `toute` et `reussite`. */
const jeter = (coeur: Coeur, de: number, toute: number, reussite: number): TestResult =>
  sous(toute, reussite, () => jeterLeDe(JET_DE_TEST, de, cible(coeur), undefined, P[coeur], CAT[coeur]));
const lu = (t: Pick<TestResult, 'success' | 'sl'>) => [t.success, t.sl];

afterEach(() => { poserLaLectureDuPorteur(undefined); });

describe('un modificateur posé après le dé rejuge le jet (CRB 024 l.63)', () => {
  it('45 au dé 31, −2 DR, part de réussite 2 : échec à −1, la part perdue mais rangée', () => {
    const t = bumpSL(jeter('5e', 31, 0, 2), -2, P['5e']);
    expect(lu(t)).toEqual([false, -1]);
    expect([t.drDeReussite, t.drComptes]).toEqual([2, -2]);
  });

  it('45 au dé 48, +2 DR, part de réussite 1 : réussite à +3', () => {
    const t = jeter('5e', 48, 0, 1);
    expect(t.success, 'prémisse : le dé nu échoue').toBe(false);
    expect(lu(bumpSL(t, 2, P['5e']))).toEqual([true, 3]);
  });

  it('le seuil annoncé ne compte pas la part de réussite', () => {
    const seuil = (reussite: number) => seuilDeReussite(jeter('5e', 23, 0, reussite), P['5e'], CAT['5e']);
    expect(seuil(3)).toBe(seuil(0));
  });
});

describe.each(['4e', '5e'] as const)('au %s', (coeur) => {
  it('la part de toute issue compte à la réussite et à l’échec, celle de réussite à la seule réussite', () => {
    const ecart = (de: number) => jeter(coeur, de, -1, 2).sl - jeter(coeur, de, 0, 0).sl;
    expect([ecart(10), ecart(90)]).toEqual([1, -1]);
  });

  it('le même dé relu rend la même issue ; un dé neuf ne garde aucune part', () => {
    const t = jeter(coeur, 10, -1, 2);
    expect(lu(evaluateTest(10, cibleBrute(t), undefined, P[coeur], CAT[coeur]))).toEqual(lu(t));
    expect([cibleDe(t).dr, cibleDe(t).reussite]).toEqual([0, 0]);
  });

  it('une réussite forcée au plancher garde les parts de son dé, et le plancher se vérifie après elles', () => {
    const force = (toute: number, reussite: number, plancher: number) => sous(toute, reussite, () => forcedTR(JET_DE_TEST, 10, cible(coeur), { plancher }, undefined, P[coeur], CAT[coeur]).sl);
    const nu = force(0, 0, 1);
    expect([force(-1, 2, 1), force(-1, 2, 9), force(-9, 0, 1)]).toEqual([nu + 1, 9, 1]);
  });

  it('forcée sur un dé qui échoue, elle reçoit la part de réussite, et la garde au +1 DR', () => {
    const t = sous(0, 3, () => forcedTR(JET_DE_TEST, 52, cible(coeur), { plancher: 1 }, undefined, P[coeur], CAT[coeur]));
    expect([t.sl, bumpSL(t, 1, P[coeur]).sl]).toEqual([2, 3]);
  });

  it('un DR imposé reçoit ensuite les parts (LDB 10 l.1012-1016)', () => {
    const t = sous(-1, 2, () => forcedTR(JET_DE_TEST, 1, cible(coeur), { impose: 4 }, undefined, P[coeur], CAT[coeur]));
    expect([t.sl, bumpSL(t, 1, P[coeur]).sl]).toEqual([5, 6]);
  });
});

it('le rejeu sans une ligne rend la part au jet qui reste réussi, et la retire à celui qui échoue', () => {
  const sans = (de: number) => rejeuSansLaLigne(jeter('4e', de, 0, 2), { label: 'Ligne', value: 20, famille: 'jet' }, P['4e']);
  expect([lu(sans(10)), lu(sans(40))]).toEqual([[true, 3], [false, -2]]);
});
