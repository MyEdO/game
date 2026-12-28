/**
 * Une coque de navire sous les coups personnels, lue par `applyHit` (`combat.ts`). MDG 13 l.603-605, l.610-637 ; LDB 85
 */
import type { Combatant, Weapon } from './types';
import type { ShipSize } from '../data';
import { ammoFamily } from './items/munitions';
import { hullShipSize, tableDeLaCoque } from './shipBuild';
import { SHIP_SIZE_ORDER } from './coque';
import { bonus, effectiveChar } from './characteristics';
import { SIZE_ORDER, effectiveSize, type SizeCategory } from './size';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';

/** Ce que le tableau des Tailles fait du Bonus d'Endurance de la coque : `mult`, `flat`, `null` sans Dégât. MDG 13 l.614, l.618-637 */
export function meleeVsHullBE(shipSize: ShipSize, attackerSize: SizeCategory): { mult: number } | { flat: number } | null {
  const gap = SIZE_ORDER[effectiveSize(attackerSize)] - SHIP_SIZE_ORDER[shipSize];
  switch (gap) {
    case 1: return { mult: 4 };
    case 2: return { mult: 3 };
    case 3: return { mult: 2 };
    case 4: return { flat: 0 };
    case 5: return { flat: -1 };
    case 6: return { flat: -2 };
    default: return null; // MDG 13 l.614
  }
}

/** `w` est-elle une pièce d'artillerie (`ammoFamily`) ? MDG 13 l.605 */
export function isArtilleryWeapon(w: Weapon, cat: Catalogue = catalogueDuProcessus()): boolean {
  return ammoFamily(w.subType, cat) === 'artillerie';
}

/** Ce que la table de la coque `target` fait d'un coup personnel : `null` sans `comparaisonDesTailles` ; `blocked`, sans
 *  Blessure ; `extraTB`, ajouté au Bonus d'Endurance encaissé. MDG 13 l.605, l.614 ; LDB 13 l.159-163 ; DPG 28 l.23 */
export function hullHitAdjust(attackerSize: SizeCategory | undefined, weapon: Weapon, target: Combatant, cat: Catalogue = catalogueDuProcessus()):
  | { blocked: 'petites-armes' | 'taille' }
  | { extraTB: number }
  | null {
  const size = hullShipSize(target, cat);
  if (!size || !tableDeLaCoque(target, cat)?.comparaisonDesTailles) return null;
  if (weapon.type === 'distance') return isArtilleryWeapon(weapon, cat) ? { extraTB: 0 } : { blocked: 'petites-armes' };
  const f = meleeVsHullBE(size, effectiveSize(attackerSize));
  if (!f) return { blocked: 'taille' };
  return { extraTB: 'mult' in f ? (f.mult - 1) * bonus(effectiveChar(target, 'endurance', cat)) : f.flat };
}
