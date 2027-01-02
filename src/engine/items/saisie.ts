/** Les biens que retient un effet (`ActiveEffect.objetsRetenus`), op `confisquer`. LDB 40 l.78 */
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { bourseBrass, bourseInstanceOf, setBourseBrass } from '../bourse';
import { type FaitDArgent, type FaitDePossession, faitDArgent, faitDePossession, objetPossede } from '../faits';
import type { FabriqueDId } from '../fabriqueDId';
import { fromBrass, toBrass } from '../money';
import type { Combatant, ItemInstance } from '../types';
import { unitesDeLObjet } from './inventaire';
import { rangerLesObjets } from './reception';

/** L'effet durable qui retient des biens déposés, rendus quand il se lève. */
export const EFFET_DU_DEPOT = 'affaires-saisies';

/** `it`, rangé hors du sac de son porteur. */
export const aRetenir = (it: ItemInstance): ItemInstance => ({ ...structuredClone(it), equipped: false, inside: undefined });

/** Le contenu de la Bourse de `c`, à retenir ; rien d'une Bourse vide. */
export function bourseARetenir(c: Combatant): ItemInstance[] {
  const [it, sous] = [bourseInstanceOf(c), bourseBrass(c)];
  return it && sous > 0 ? [{ ...aRetenir(it), money: fromBrass(sous) }] : [];
}

/** `c` retrouve les `objets` retenus : le contenu d'une Bourse rejoint la sienne ; `dire` reçoit chaque fait. */
export function rendreLesRetenus(c: Combatant, objets: readonly ItemInstance[], idNeuf: FabriqueDId, cat: Catalogue, dire: (c: Combatant, f: FaitDArgent | FaitDePossession) => void): void {
  for (const it of objets) {
    if (it.money === undefined) { dire(c, faitDePossession(c, objetPossede(rangerLesObjets(c, [it], cat)[0], cat), unitesDeLObjet(it))); continue; }
    const sous = toBrass(it.money);
    setBourseBrass(c, bourseBrass(c) + sous, idNeuf, cat);
    dire(c, faitDArgent(c, sous));
  }
}
