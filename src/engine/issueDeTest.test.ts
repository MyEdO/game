/** L'issue d'un Test : verdict au DR exigé, DR et Maladresse, fabriqués une fois. LDB 12 l.92-94, l.127 ; CRB 024 l.43-46 */
import { describe, expect, it } from 'vitest';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { composer } from '../data/schemas/catalogue/catalogue';
import { LIVRE_D_EXPOSITION } from './expositionDeTest.testkit';
import { issueDeMarge, issueDeTest, type IssueDeTest } from './issueDeTest';
import type { OpsCtx } from './ops';
import { getTestPolicy } from './testPolicy';
import { bumpSL, cibleBrute, ECHEC_SANS_JET, evaluateTest, jetPose } from './tests';
import { drFixe, verdictFixe } from './tests.testkit';

const cat = catalogueDuProcessus();
const jet = (roll: number, target: number) => jetPose(evaluateTest(roll, cibleBrute({ roll, target }), undefined, undefined, cat));

describe('issueDeTest', () => {
  it('un 11 réussi au DR 0 sous un DR exigé de 1 échoue SANS Maladresse', () => {
    expect(issueDeTest(jet(11, 15), { requis: 1 }, cat)).toEqual({ reussi: false, sl: 0, maladresse: false });
  });

  it('un 66 raté est un échec et une Maladresse, un 65 raté non', () => {
    expect(issueDeTest(jet(66, 40), { requis: 0 }, cat)).toEqual({ reussi: false, sl: -2, maladresse: true });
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

  it('sous le verdict tranché par l’appelant, la Maladresse se lit au dé', () => {
    expect(issueDeTest({ ...jet(22, 50), success: verdictFixe(false) }, { branche: false }, cat)).toMatchObject({ reussi: false, maladresse: false });
    expect(issueDeTest(jet(66, 40), { branche: true }, cat)).toMatchObject({ reussi: true, maladresse: true });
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
