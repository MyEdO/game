/**
 * COLLISIONS & ÉPERONNAGE d'un navire — couche PURE de MDG 59 « Navigation maritime » (l.423-465).
 *
 * Indice de Collision (l.444) = Bonus d'Endurance + Bonus de Blessures restantes (chiffre des dizaines).
 * Quand un vaisseau en percute un autre, CHACUN des deux reçoit l'IC de L'AUTRE + le M du navire qui a
 * causé la collision ; une collision FRONTALE ajoute le M TOTAL des deux (l.462). Facteurs (l.452-462) :
 * milieu de coque → Dégâts ×2 ; poupe → +2 PA ; la victime qui s'éloigne directement → −son M à tous les Dégâts (min 0) ;
 * la manœuvre (DR signé, des DEUX navires) ajuste l'IC des deux. Les coups touchent la Coque (l.464).
 */
import type { Combatant } from './types';
import { bonus, bonusDe } from './characteristics';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';

/** Indice de Collision (MDG 66 l.23) = Bonus d'Endurance + Bonus de Blessures restantes. PUR. */
export function collisionIndex(hull: Combatant, cat: Catalogue = catalogueDuProcessus()): number {
  return bonusDe(hull, 'endurance', undefined, cat) + bonus(hull.wounds.current);
}

/** Un navire impliqué dans une collision (vu côté Dégâts : IC, M, facteurs de localisation/manœuvre). */
export interface CollisionShip {
  /** Indice de Collision (`collisionIndex`). */
  ic: number;
  /** Mouvement du navire. */
  m: number;
  /** Localisation du coup sur CE navire : milieu → Dégâts ×2 ; poupe → +2 PA (MDG 66 l.38/MDG 66 l.37). */
  struck?: 'milieu' | 'poupe';
  /** DR de Manœuvre de CE navire, SIGNÉ : + aggrave, − limite l'IC des DEUX navires (MDG 66 l.39-42). */
  maneuverDR?: number;
  /** CE navire porte un **Bélier** (Trait/Amélioration, MDG 56 l.29) : `ic` ajouté à son Indice de Collision
   *  quand il éperonne de sa proue, `ap` = PA frontaux. VALEURS lues en DONNÉE (catalogue `naval-traits.json`)
   *  via `belierRam(traits)` (`navalTraits.ts`) — rien de codé ici. Absent = pas de Bélier. */
  belier?: { ic: number; ap: number };
}

/** Un choc de deux navires où la barre de l'un, puis de l'autre, attend de manœuvrer : `fuyante`, la victime s'éloigne tout droit du causeur ; `drs`, ce que chacune y a mis, signé (positif, il
 *  aggrave) ; `sens`, ce que tente celle qui jette. MDG 66 l.34-40 */
export interface ChocDeNavires {
  causeur: string; victime: string; frontal: boolean; fuyante: boolean; struck?: CollisionShip['struck'];
  drs: { causeur?: number; victime?: number }; sens?: SensDuChoc;
}
type SensDuChoc = 'limiter' | 'aggraver';

/** Les Dégâts qu'un navire encaisse d'une collision. */
export interface CollisionDamage {
  /** Dégâts BRUTS (avant Bonus d'Endurance + PA de la coque, appliqués ensuite par applyOps sur la Coque). */
  damage: number;
  /** Bonus de PA pour ce coup : poupe → +2 (MDG 66 l.35). Appliqué à la résolution des Dégâts, pas avant. */
  armorBonus: number;
}

/** Une collision résolue : les Dégâts de celui qui la cause et de celui qui la subit, et si elle est frontale. */
export interface CollisionResolved {
  causer: CollisionDamage;
  victim: CollisionDamage;
  frontal: boolean;
}

/** Dégâts bruts reçus par `taker`, l'IC EFFECTIF de l'autre navire et le terme de M déjà calculés.
 *  `extraAP` = PA additionnels du coup (ex. les 5 PA frontaux d'un Bélier), cumulés à la poupe (+2) ; `fuite` = M de
 *  la victime qui s'éloigne directement. */
function partyDamage(taker: CollisionShip, otherEffIC: number, mTerm: number, extraAP: number, fuite: number): CollisionDamage {
  let damage = otherEffIC + mTerm;
  if (taker.struck === 'milieu') damage *= 2;        // milieu de coque (MDG 66 l.36)
  return { damage: Math.max(0, damage - fuite), armorBonus: (taker.struck === 'poupe' ? 2 : 0) + extraAP };
}

/**
 * Résout une collision/éperonnage (MDG 66 l.25-43) entre le `causer` (qui percute) et la `victim`.
 * La manœuvre des DEUX (DR signé) ajuste l'IC des deux avant le calcul. **Bélier** (MDG 56 l.29, valeurs en
 * DONNÉE) : si le causeur frappe de sa PROUE (`ramProue`, ou collision `frontal`), son Bélier ajoute `ic` à son
 * Indice de Collision (la victime encaisse d'autant) et lui octroie `ap` PA frontaux contre le choc qu'il porte ;
 * une collision frontale frappe aussi la proue de la victime → son éventuel Bélier la protège également. PUR —
 * les Dégâts bruts produits sont à appliquer sur la Localisation Coque via `applyOps` (Bonus d'Endurance + PA).
 */
export function resolveCollision(
  causer: CollisionShip, victim: CollisionShip, opts: { frontal?: boolean; ramProue?: boolean; fuyante?: boolean } = {},
): CollisionResolved {
  const icAdjust = (causer.maneuverDR ?? 0) + (victim.maneuverDR ?? 0);
  const mTerm = opts.frontal ? causer.m + victim.m : causer.m;
  const fuite = opts.fuyante ? victim.m : 0; // MDG 66 l.34
  const causerProue = !!(opts.ramProue || opts.frontal); // le causeur frappe de sa proue
  const causerRamIC = causer.belier && causerProue ? causer.belier.ic : 0;  // Bélier offensif → victime encaisse +ic
  const causerAP = causer.belier && causerProue ? causer.belier.ap : 0;     // Bélier défensif (sa proue encaisse)
  const victimAP = victim.belier && opts.frontal ? victim.belier.ap : 0;    // collision frontale → la proue de la victime encaisse aussi
  return {
    causer: partyDamage(causer, victim.ic + icAdjust, mTerm, causerAP, fuite),
    victim: partyDamage(victim, causer.ic + causerRamIC + icAdjust, mTerm, victimAP, fuite),
    frontal: !!opts.frontal,
  };
}
