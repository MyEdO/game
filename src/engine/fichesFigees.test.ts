import { describe, expect, it } from 'vitest';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { combattantDeTest } from './combattantDeTest.testkit';
import { collecteDeLaFiche, surFichesFigees } from './fichesFigees';
import { idsDeTest } from './idsDeTest.testkit';
import { applyOps } from './ops';
import { effectiveTalents } from './talentsPossedes';
import { passiveMods } from './trauma';

const CAT = catalogueDuProcessus();

describe('les fiches figées', () => {
  it('une collecte ne s’y fait qu’une fois, et rend une liste neuve', () => {
    const c = combattantDeTest();
    let fois = 0;
    const lire = () => collecteDeLaFiche(c, 'essai', CAT, () => [++fois]);
    surFichesFigees([c], () => { lire().push(9); surFichesFigees([c], lire); expect(lire()).toEqual([1]); });
    expect(lire()).toEqual([2]);
  });

  it('un clone, et la fiche rendue à l’écriture, se relisent', () => {
    const c = combattantDeTest({ talents: [{ talentId: 'sans-peur', times: 1 }] });
    surFichesFigees([c], () => {
      passiveMods(c, CAT); effectiveTalents(c, CAT);
      const clone = { ...structuredClone(c), talents: [], conditions: [{ id: 'extenue', value: 1 }] };
      expect(effectiveTalents(clone, CAT)).toEqual([]);
      expect(passiveMods(clone, CAT).length).toBeGreaterThan(passiveMods(c, CAT).length);
    });
    c.talents = [];
    applyOps(c, [{ op: 'condition', id: { id: 'extenue' } }], { idNeuf: idsDeTest, catalogue: CAT, auteurId: c.id, onTempsDeMaladie: () => {}, onTestImpose: () => {} });
    expect(effectiveTalents(c, CAT)).toEqual([]);
    expect(passiveMods(c, CAT).some(({ op }) => op.op === 'testMod')).toBe(true);
  });
});
