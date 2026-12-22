/**
 * COLLISION / ÉPERONNAGE appliqué (MDG 13 l.423-465) — couche STATE mince au-dessus du résolveur PUR
 * `engine/collision.ts` : (1) mapper une coque-`Combatant` en `CollisionShip`, (2) appeler `resolveCollision`,
 * (3) APPLIQUER les Dégâts à chaque coque via `applyOps` (op `wounds`, qui en fait la mitigation).
 */
import { entreeDeGeste, type EntreeDuJournal } from '../../engine/journal';
import type { FabriqueDId } from '../../engine/fabriqueDId';
import type { Combatant } from '../../engine/types';
import { collisionIndex, resolveCollision, type CollisionShip, type CollisionDamage } from '../../engine/collision';
import { belierRam, hullNavalTraits } from '../../engine/navalTraits';
import { applyOps } from '../../engine/ops';
import { type RNG } from '../../engine/dice';
import { nomDe } from '../../engine/nom';
import { mApresAvarie, propulsionAvarieeDuNavire } from '../../engine/shipCritical';
import { garanti } from '../../lib/garanti';

/** Mappe une coque-`Combatant` en `CollisionShip` (vue Dégâts) : IC = `collisionIndex` ; M = celui de sa propulsion en vigueur
 *  sur la `voie`, après avarie ; Bélier lu dans les Traits du TYPE + Améliorations d'INSTANCE (`belierRam`) ; `struck`, où elle
 *  est frappée. PUR. */
function toCollisionShip(hull: Combatant, voie: string | undefined, struck?: CollisionShip['struck']): CollisionShip {
  const { m: conception, avarie } = garanti(propulsionAvarieeDuNavire(hull.creatureId, hull.upgrades, voie, hull.critEntriesSuffered), hull.creatureId, 'propulsion du navire');
  const m = mApresAvarie(conception, avarie);
  return { ic: collisionIndex(hull), m, belier: belierRam(hullNavalTraits(hull)), ...(struck ? { struck } : {}) };
}

/**
 * Applique une collision entre `causer` (qui percute) et `victim`, frappée en `opts.struck` : résout
 * (`resolveCollision`, PUR) puis applique les Dégâts bruts de CHAQUE coque sur sa Localisation Coque via l'op `wounds`,
 * qui en fait la mitigation (Bonus d'Endurance, PA de coque, `extraAP`). Mute les deux coques (RNG injecté ; les
 * montants sont constants → déterministe). Renvoie le geste `percuter` suivi des faits des deux coques, et les Dégâts résolus. MDG 13 l.444-464
 */
export function applyShipCollision(
  causer: Combatant, victim: Combatant, voie: string | undefined, opts: { frontal?: boolean; ramProue?: boolean; struck?: CollisionShip['struck'] }, rng: RNG, idNeuf: FabriqueDId,
): { lines: EntreeDuJournal[]; causer: CollisionDamage; victim: CollisionDamage } {
  const res = resolveCollision(toCollisionShip(causer, voie), toCollisionShip(victim, voie, opts.struck), opts);
  const lines: EntreeDuJournal[] = [entreeDeGeste({ id: causer.id, nom: nomDe(causer) }, { verbe: 'percuter', cible: { id: victim.id, nom: nomDe(victim) }, ...(opts.frontal ? { deFront: true as const } : {}) })];
  // Dégâts sur la Coque (l.464), mitigés DANS l'op : BE + PA de coque + extraAP (armorBonus situationnel).
  lines.push(...applyOps(victim, [{ op: 'wounds', amount: res.victim.damage, ignoreTB: false, ignoreAP: false, extraAP: res.victim.armorBonus }], { idNeuf, rng, auteurId: causer.id }));
  lines.push(...applyOps(causer, [{ op: 'wounds', amount: res.causer.damage, ignoreTB: false, ignoreAP: false, extraAP: res.causer.armorBonus }], { idNeuf, rng, auteurId: null }));
  return { lines, causer: res.causer, victim: res.victim };
}
