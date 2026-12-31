/** Une maladie contractée avec sa propre Durée finit à son terme, sous chaque cœur : celles des coups-de-poing maudits.
 *  VDM 78 l.131 */
import { describe, expect, it } from 'vitest';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { catalogueDu } from '../engine/catalogueDu';
import { MINUTES_PER_DAY } from '../engine/clock';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { deFixe } from '../engine/dice.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { lancerLesDureesEnAttente } from '../engine/disease';
import { auxDes, vivreUnJour } from '../engine/maladie.testkit';
import { applyOps } from '../engine/ops';
import type { UpkeepDeferTest } from '../engine/types';
import { garanti } from '../lib/garanti';
import { catalogueDuJeu5e } from './banc.testkit';

const TABLE = 'vdm-maladie-coups-de-poing-maudits';
const rangees = garanti(entreeDe('effectTables', TABLE, catalogueDu({})), TABLE, 'table').entries;

describe.each([['4e', catalogueDu({})], ['5e', catalogueDuJeu5e()]] as const)('les maladies des coups-de-poing maudits, en %s', (_coeur, cat) => {
  it.each(rangees.map((r) => [r.label, r.ops] as const))('%s : deux jours d’incubation, un jour de maladie après un Test de Sociabilité, aucun Test de fin', (_nom, ops) => {
    const c = combattantDeTest({ id: 'h' });
    const ouvrir = auxDes(deFixe(2), cat);
    applyOps(c, ops, { auteurId: null, idNeuf: idsDeTest, now: 0, catalogue: cat, onTempsDeMaladie: ouvrir });
    const differes: string[] = [];
    const defer: UpkeepDeferTest = (s) => { differes.push(s.kind); };
    const phases = [1, 2, 3, 4].map((jour) => {
      vivreUnJour(c, ouvrir, defer, false, undefined, cat);
      if (jour === 3) lancerLesDureesEnAttente(c, 'sociabilite');
      return c.diseases?.map((d) => [d.phase, d.minutesLeft / MINUTES_PER_DAY]);
    });
    expect(phases).toEqual([[['incubation', 1]], [['active', 1]], [['active', 1]], []]);
    expect(differes.filter((k) => ['maladie-persistance', 'maladie-fin-de-duree', 'epreuve-de-maladie'].includes(k))).toEqual([]);
  });
});
