import { describe, expect, it } from 'vitest';
import { catalogueDuProcessus } from './catalogueDuProcessus';
import { gardeRobe } from './index';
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
    /** La forme qu'une tenue donne à l'arme de son métier. */
    const deMetier: ReadonlySet<string> = new Set(gardeRobe.flatMap((l) => (l.kind === 'tenue' && l.arme ? [l.arme.id] : [])));
    for (const { id } of collectionDuCatalogue('creatures', cat)) {
      const c = spawnEnemy({ ref: id }, id, { x: 0, y: 0 }, sourceDeLaGraine, undefined, cat);
      const portee = porteeDuCombattant(c, cat);
      if (!portee) continue;
      for (const { arme, hand } of armesDuCombattant(c, cat).tenues.filter(({ arme }) => estUneVraieArme(arme))) {
        // L'habit de son auteur lui met autre chose en main gauche : l'arme y cède sa place.
        if (hand === 'secondaire' && portee.portees.some(({ cle, point }) => cle.champ === 'piece' && point === 'main_libre')) continue;
        const [apparence] = apparencesCandidates(arme, cat);
        if (!portee.portees.some(({ cle, point }) => cle.champ === 'apparence' && (cle.id === apparence || deMetier.has(cle.id)) && point === hand))
          fautes.push(`${id} : « ${arme.label} » absente de sa main ${hand}`);
      }
      for (const ligne of portee.rapport) fautes.push(`${id} : ${ligne}`);
    }
    expect(fautes).toEqual([]);
  });

  it('nulle créature ne range sur elle une arme de la forme de celle qu’elle tient des deux mains', () => {
    const cat = catalogueDuProcessus();
    const fautes: string[] = [];
    for (const { id } of collectionDuCatalogue('creatures', cat)) {
      const portees = porteeDuCombattant(spawnEnemy({ ref: id }, id, { x: 0, y: 0 }, sourceDeLaGraine, undefined, cat), cat)?.portees.filter(({ cle }) => cle.champ === 'apparence') ?? [];
      const aDeuxMains = new Set(portees.filter(({ point, mains }) => point === 'main' && mains === 2).map(({ cle }) => cle.id));
      for (const { cle, point } of portees) if (point !== 'main' && point !== 'secondaire' && aDeuxMains.has(cle.id)) fautes.push(`${id} : ${cle.id}`);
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
