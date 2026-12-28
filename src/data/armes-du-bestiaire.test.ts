import { describe, expect, it } from 'vitest';
import { catalogueDuProcessus } from './catalogueDuProcessus';
import { collectionDuCatalogue } from './schemas/catalogue/catalogue';
import { apparencesCandidates } from '../engine/items/apparence';
import { estUneVraieArme, peutEtreTenu } from '../engine/items/armesDuPorteur';
import { uidDeLArmeDuTrait, weaponFromTrait } from '../engine/creatureEquip';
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

  it('une arme de mêlée de la dotation est celle que le Trait Arme désigne, jamais une seconde (LDB 85 l.31-35)', () => {
    const cat = catalogueDuProcessus();
    const fautes: string[] = [];
    for (const { id } of collectionDuCatalogue('creatures', cat)) {
      const c = spawnEnemy({ ref: id }, id, { x: 0, y: 0 }, sourceDeLaGraine, undefined, cat);
      const traits = c.traits ?? [];
      const designees = new Set(traits.map(uidDeLArmeDuTrait));
      const objets = (c.items ?? []).filter((i) => i.kind === 'melee' && peutEtreTenu(i, cat) && !designees.has(i.uid));
      const sansObjet = traits.filter((t) => t.arg === undefined && uidDeLArmeDuTrait(t) === undefined && weaponFromTrait(t, undefined, undefined, cat)?.type === 'melee')
        .filter((t) => estUneVraieArme(weaponFromTrait(t, undefined, undefined, cat)!));
      if (objets.length && sansObjet.length) fautes.push(`${id} : ${objets.map((i) => i.trappingId).join(', ')}`);
    }
    expect(fautes).toEqual([]);
  });
});
