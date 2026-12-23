import { describe, expect, it } from 'vitest';
import { catalogueDuProcessus } from './catalogueDuProcessus';
import { collectionDuCatalogue } from './schemas/catalogue/catalogue';
import { apparencesCandidates, estUneVraieArme } from '../engine/items';
import { spawnEnemy } from '../noyau/monde/spawn';
import { armesDuCombattant } from '../noyau/equipementDessine';
import { porteeDuCombattant } from '../noyau/apparence/combattant';
import { sourceDeLaGraine } from '../noyau/rollSeam';

describe('les armes du bestiaire (#5409)', () => {
  it('toute créature rendue tient chacune de ses vraies armes à sa main, sans rapport', () => {
    const cat = catalogueDuProcessus();
    const fautes: string[] = [];
    for (const { id } of collectionDuCatalogue('creatures', cat)) {
      const c = spawnEnemy({ ref: id }, id, { x: 0, y: 0 }, sourceDeLaGraine, undefined, cat);
      const portee = porteeDuCombattant(c, cat);
      if (!portee) continue;
      for (const { arme, hand } of armesDuCombattant(c, cat).tenues.filter(({ arme }) => estUneVraieArme(arme))) {
        const [apparence] = apparencesCandidates(arme, cat);
        if (!portee.portees.some(({ cle, point }) => cle.champ === 'apparence' && cle.id === apparence && point === hand))
          fautes.push(`${id} : « ${arme.label} » absente de sa main ${hand}`);
      }
      for (const ligne of portee.rapport) fautes.push(`${id} : ${ligne}`);
    }
    expect(fautes).toEqual([]);
  });
});
