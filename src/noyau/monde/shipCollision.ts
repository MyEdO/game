/**
 * COLLISION / ÉPERONNAGE appliqué (MDG 66 l.3-44) — couche STATE mince au-dessus du résolveur PUR
 * `engine/collision.ts` : (1) mapper une coque-`Combatant` en `CollisionShip`, (2) appeler `resolveCollision`,
 * (3) APPLIQUER les Dégâts à chaque coque via `applyOps` (op `wounds`, qui en fait la mitigation).
 */
import { entreeDeGeste, type EntreeDuJournal } from '../../engine/journal';
import type { FabriqueDId } from '../../engine/fabriqueDId';
import type { Combatant } from '../../engine/types';
import { collisionIndex, resolveCollision, type CollisionShip, type CollisionDamage } from '../../engine/collision';
import { belierRam, hullNavalTraits } from '../../engine/navalTraits';
import { applyOps } from '../../engine/ops';
import { nomDe } from '../../engine/nom';
import { mApresAvarie, propulsionAvarieeDuNavire } from '../../engine/shipCritical';
import { garanti } from '../../lib/garanti';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';

/** Mappe une coque-`Combatant` en `CollisionShip` (vue Dégâts) : IC = `collisionIndex` ; M = celui de sa propulsion en vigueur
 *  sur la `voie`, après avarie ; Bélier lu dans les Traits du TYPE + Améliorations d'INSTANCE (`belierRam`) ; `struck`, où elle
 *  est frappée ; `maneuverDR`, ce que sa barre y a mis. PUR. */
function toCollisionShip(hull: Combatant, voie: string | undefined, maneuverDR: number, struck?: CollisionShip['struck'], cat: Catalogue = catalogueDuProcessus()): CollisionShip {
  const { m: conception, avarie } = garanti(propulsionAvarieeDuNavire(hull.creatureId, hull.upgrades, voie, hull, undefined, cat), hull.creatureId, 'propulsion du navire');
  const m = mApresAvarie(conception, avarie);
  return { ic: collisionIndex(hull, cat), m, belier: belierRam(hullNavalTraits(hull, cat), cat), maneuverDR, ...(struck ? { struck } : {}) };
}

/**
 * Applique une collision entre `causer` (qui percute) et `victim`, frappée en `opts.struck`, les DR signés des deux barres en `opts.drs` : résout
 * (`resolveCollision`, PUR) puis applique les Dégâts bruts de CHAQUE coque sur sa Localisation Coque via l'op `wounds`,
 * qui en fait la mitigation (Bonus d'Endurance, PA de coque, `extraAP`). Mute les deux coques. Renvoie le geste `percuter` suivi des faits des deux coques, et les Dégâts résolus. MDG 66 l.23-43
 */
export function applyShipCollision(
  causer: Combatant, victim: Combatant, voie: string | undefined, opts: { frontal?: boolean; ramProue?: boolean; fuyante?: boolean; struck?: CollisionShip['struck']; drs?: { causeur?: number; victime?: number } }, idNeuf: FabriqueDId, cat: Catalogue = catalogueDuProcessus()
): { lines: EntreeDuJournal[]; causer: CollisionDamage; victim: CollisionDamage } {
  const res = resolveCollision(toCollisionShip(causer, voie, opts.drs?.causeur ?? 0, undefined, cat), toCollisionShip(victim, voie, opts.drs?.victime ?? 0, opts.struck, cat), opts);
  const lines: EntreeDuJournal[] = [entreeDeGeste({ id: causer.id, nom: nomDe(causer) }, { verbe: 'percuter', cible: { id: victim.id, nom: nomDe(victim) }, ...(opts.frontal ? { deFront: true as const } : {}) })];
  // Dégâts sur la Coque (MDG 66 l.43), mitigés DANS l'op : BE + PA de coque + extraAP (armorBonus situationnel).
  lines.push(...applyOps(victim, [{ op: 'wounds', amount: res.victim.damage, ignoreTB: false, ignoreAP: false, extraAP: res.victim.armorBonus }], { idNeuf, auteurId: causer.id }));
  lines.push(...applyOps(causer, [{ op: 'wounds', amount: res.causer.damage, ignoreTB: false, ignoreAP: false, extraAP: res.causer.armorBonus }], { idNeuf, auteurId: null }));
  return { lines, causer: res.causer, victim: res.victim };
}
