/** L'issue d'un Test : verdict au DR exigé, DR et Maladresse, fabriqués une fois. LDB 12 l.92-94, l.127 ; CRB 024 l.43-46 */
import { describe, expect, it } from 'vitest';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { composer } from '../data/schemas/catalogue/catalogue';
import { LIVRE_D_EXPOSITION } from './expositionDeTest.testkit';
import { issueDeLaCible, issueDeMarge, issueDeTest, type IssueDeTest } from './issueDeTest';
import type { OpsCtx } from './ops/contexte';
import { getTestPolicy } from './testPolicy';
import { bumpSL, cibleBrute, ECHEC_SANS_JET, evaluateTest, jetPose } from './tests';
import { drFixe, verdictFixe } from './tests.testkit';

const cat = catalogueDuProcessus();
const jet = (roll: number, target: number) => jetPose(evaluateTest(roll, cibleBrute({ roll, target }), undefined, undefined, cat));

describe('issueDeTest', () => {
  it('une réussite sur un double est Critique, un échec ou un autre dé non', () => {
    expect([[33, 40], [66, 40], [32, 40]].map(([roll, valeur]) => issueDeTest(jet(roll, valeur), { requis: 0 }, cat).critique)).toEqual([true, undefined, undefined]);
  });

  it('un 11 réussi au DR 0 sous un DR exigé de 1 échoue SANS Maladresse', () => {
    expect(issueDeTest(jet(11, 15), { requis: 1 }, cat)).toEqual({ reussi: false, sl: 0, maladresse: false, double: true });
  });

  it('un 66 raté est un échec et une Maladresse, un 65 raté non', () => {
    expect(issueDeTest(jet(66, 40), { requis: 0 }, cat)).toEqual({ reussi: false, sl: -2, maladresse: true, double: true });
    expect(issueDeTest(jet(65, 40), { requis: 0 }, cat)).toMatchObject({ reussi: false, maladresse: false });
  });

  it('en 5e, un double raté que le DR final sauve n’est pas une Maladresse', () => {
    const cinq = composer(LIVRE_D_EXPOSITION, { coeur: '5e', regles: {} });
    const policy = getTestPolicy(cinq);
    const rate = jetPose(evaluateTest(66, cibleBrute({ roll: 66, target: 60 }), undefined, policy, cinq));
    expect(issueDeTest(rate, { requis: 0 }, cinq)).toMatchObject({ reussi: false, maladresse: true });
    expect(issueDeTest(bumpSL(rate, 1, policy), { requis: 0 }, cinq)).toMatchObject({ reussi: true, maladresse: false });
  });

  it('sans jet : échec, DR 0, sans Maladresse', () => {
    expect(issueDeTest(ECHEC_SANS_JET, { requis: 0 }, cat)).toEqual({ reussi: false, sl: 0, maladresse: false });
  });

  it('opposé : le verdict et le DR net de l’opposition, la Maladresse au dé du jeteur', () => {
    expect(issueDeTest({ ...jet(22, 50), success: verdictFixe(false) }, { gagne: false, net: -2 }, cat)).toEqual({ reussi: false, sl: -2, maladresse: false, double: true });
    expect(issueDeTest(jet(66, 40), { gagne: true, net: 3 }, cat)).toEqual({ reussi: true, sl: 3, maladresse: true, double: true });
  });

  it('opposé en 5e : le bonus de DR qui sauve le double raté lève la Maladresse', () => {
    const cinq = composer(LIVRE_D_EXPOSITION, { coeur: '5e', regles: {} });
    const policy = getTestPolicy(cinq);
    const rate = jetPose(evaluateTest(66, cibleBrute({ roll: 66, target: 60 }), undefined, policy, cinq));
    expect(issueDeTest(rate, { gagne: true, net: 1 }, cinq)).toMatchObject({ maladresse: true });
    expect(issueDeTest(bumpSL(rate, 1, policy), { gagne: true, net: 2 }, cinq)).toMatchObject({ maladresse: false });
  });

  it('sous la règle des doubles, le jet au double porte son verdict naturel au palier Stupéfiant, que l’issue soit atteinte ou non', () => {
    const doubles = composer(LIVRE_D_EXPOSITION, { coeur: '4e', regles: { 'test-critiques-doubles': true } });
    const palier = (roll: number, lecture: Parameters<typeof issueDeTest>[1], c = doubles) => issueDeTest(jet(roll, 40), lecture, c).stupefiant;
    expect([palier(66, { requis: 0 }), palier(11, { requis: 6 }), palier(33, { gagne: false, net: -1 }), palier(65, { requis: 0 }), palier(66, { requis: 0 }, cat), palier(66, { requis: 0, rangees: [] })])
      .toEqual(['echec', 'reussite', 'reussite', undefined, undefined, undefined]);
  });

  it('de groupe : une Maladresse d’un seul suffit, le total sans rangée n’en est jamais une', () => {
    const total = { roll: 0, target: 0, success: verdictFixe(false), sl: drFixe(-2) };
    const lue = (...rangees: Parameters<typeof jet>[]) => issueDeTest(total, { requis: 0, rangees: rangees.map((r) => jet(...r)) }, cat);
    expect(lue([65, 40], [10, 40])).toEqual({ reussi: false, sl: -2, maladresse: false });
    expect(lue([66, 40], [10, 40])).toEqual({ reussi: false, sl: -2, maladresse: true });
    expect(lue()).toEqual({ reussi: false, sl: -2, maladresse: false });
  });

  it('combiné : une Maladresse rate toutes les lectures du dé', () => {
    const lue = (roll: number, ...cibles: number[]) => issueDeTest(jet(roll, Math.min(...cibles)), { requis: 0, lectures: cibles.map((c) => jet(roll, c)) }, cat);
    expect(lue(55, 40, 60)).toEqual({ reussi: false, sl: -1, maladresse: false, double: true });
    expect(lue(66, 40, 60)).toEqual({ reussi: false, sl: -2, maladresse: true, double: true });
    expect(lue(65, 40, 60)).toMatchObject({ maladresse: false });
  });

  it('la cible d’un Sort opposé : son verdict et sa Maladresse, la marge du lanceur', () => {
    expect(issueDeLaCible(jet(66, 40), { resiste: false, marge: 5 }, cat)).toEqual({ reussi: false, sl: 5, maladresse: true, double: true });
    expect(issueDeLaCible(jet(65, 40), { resiste: false, marge: 5 }, cat)).toEqual({ reussi: false, sl: 5, maladresse: false });
    expect(issueDeLaCible({ ...jet(66, 40), success: verdictFixe(true), forcee: true }, { resiste: true, marge: 0 }, cat)).toEqual({ reussi: true, sl: 0, maladresse: false, double: true });
  });

  it('la marge d’une touche garde son DR, sans Maladresse', () => {
    expect(issueDeMarge(-3)).toEqual({ reussi: false, sl: -3, maladresse: false });
  });
});

describe('le type refuse l’issue partielle', () => {
  it('ni littéral, ni DR séparé', () => {
    // @ts-expect-error une issue se fabrique par `issueDeTest` ou `issueDeMarge`
    const forgee: IssueDeTest = { reussi: verdictFixe(false), sl: drFixe(-2), maladresse: true };
    // @ts-expect-error TS2353 : le DR d'un contexte d'ops voyage dans son `issue`
    const partiel: Partial<OpsCtx> = { sl: -2 };
    expect([forgee, partiel]).toHaveLength(2);
  });
});
