import { describe, expect, it } from 'vitest';
import { creatures } from '../../data';
import { apparencesCandidates, estUneVraieArme } from '../../engine/items';
import { spawnEnemy } from '../monde/spawn';
import { armesDuCombattant } from '../equipementDessine';
import { porteeDuCombattant } from './combattant';

describe('les armes du bestiaire (#5409)', () => {
  it('toute créature rendue tient chacune de ses vraies armes à sa main, sans rapport', () => {
    const fautes: string[] = [];
    for (const { id } of creatures) {
      const c = spawnEnemy({ ref: id }, id, { x: 0, y: 0 });
      const portee = porteeDuCombattant(c);
      if (!portee) continue;
      for (const { arme, hand } of armesDuCombattant(c).tenues.filter(({ arme }) => estUneVraieArme(arme))) {
        const [apparence] = apparencesCandidates(arme);
        if (!portee.portees.some(({ cle, point }) => cle.champ === 'apparence' && cle.id === apparence && point === hand))
          fautes.push(`${id} : « ${arme.label} » absente de sa main ${hand}`);
      }
      for (const ligne of portee.rapport) fautes.push(`${id} : ${ligne}`);
    }
    expect(fautes).toEqual([]);
  });
});
