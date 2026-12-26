/** Les bords et les pièces d'un navire qui peuvent lâcher une bordée. MDG 14 l.126-130 */
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import type { Combatant, ShipPoste, FireArc } from '../../engine/types';
import { seLargue } from '../../engine/weaponGroup';

/** Ordre de préférence des bords pour « le plus armé » : les BORDÉES (travers) massent les pièces (MDG 12 l.428),
 *  la proue/poupe sont des postes de CHASSE étroits — départage stable à effectif égal. */
export const SHIP_ARC_PREF: FireArc[] = ['tribord', 'babord', 'proue', 'poupe'];

/** Le bord que `pieces` arment le PLUS, départagé par `SHIP_ARC_PREF`. `null` sans pièce montée sur un bord. PUR. */
export function mostArmedSide(pieces: readonly ShipPoste[]): FireArc | null {
  const counts = new Map<FireArc, number>();
  for (const p of pieces) if (p.side) counts.set(p.side, (counts.get(p.side) ?? 0) + 1);
  let best: FireArc | null = null;
  let bestN = 0;
  for (const s of SHIP_ARC_PREF) { const n = counts.get(s) ?? 0; if (n > bestN) { best = s; bestN = n; } }
  return best;
}

/** Pièces d'un navire qui peuvent FAIRE FEU : **chargées** (`loaded !== false`, MDG 12 / LDB 62 l.333), sans coup coincé (DPG 30 l.165-167), hors de celles
 *  qui se larguent (DPG 27 l.115). PUR —
 *  source unique lue par la bordée (`bearingPostes` → `batteryBlock`, commit de `ouvrirLaBordee`) et par
 *  le gate d'offre `pieces-au-navire`. */
export function postesPretsAFaireFeu(ship: Combatant, cat: Catalogue = catalogueDuProcessus()): ShipPoste[] {
  return (ship.postes ?? []).filter((p) => p.loaded !== false && !p.minuterie && !seLargue(p.item, cat));
}

/** Pièces prêtes à faire feu (`postesPretsAFaireFeu`) montées sur le bord `side` : « le bord qui peut lâcher
 *  une bordée ». PUR. */
export function bearingPostes(ship: Combatant, side: FireArc): ShipPoste[] {
  return postesPretsAFaireFeu(ship).filter((p) => p.side === side);
}
