/**
 * COLLISION / ÉPERONNAGE appliqué (MDG 13 l.423-465) — couche STATE mince au-dessus du résolveur PUR
 * `engine/collision.ts`. La RÉSOLUTION (Indice de Collision, frontal/poupe, Bélier) reste du DOMAINE ; ce
 * module ne fait que (1) mapper une coque-`Combatant` en `CollisionShip`, (2) appeler `resolveCollision`,
 * (3) APPLIQUER les Dégâts à chaque coque via la langue UNIQUE `applyOps` (op `wounds` : la mitigation BE +
 * PA de coque + `extraAP` situationnel reste DANS l'op, jamais pré-calculée ici). Aucune règle recodée.
 */
import { ligneDeTexte, type EntreeDuJournal } from '../../engine/journal';
import type { FabriqueDId } from '../../engine/fabriqueDId';
import type { Combatant } from '../../engine/types';
import { collisionIndex, resolveCollision, type CollisionShip, type CollisionDamage } from '../../engine/collision';
import { belierRam, hullNavalTraits } from '../../engine/navalTraits';
import { applyOps } from '../../engine/ops';
import { type RNG } from '../../engine/dice';
import { nomDe } from '../../engine/nom';
import { t } from '../../i18n';
import type { MilieuDeNavigation } from '../../engine/shipBuild';
import { avarieDeVoile, propulsionAvarieeDuNavire } from '../../engine/shipCritical';
import { garanti } from '../../lib/garanti';

/** Mappe une coque-`Combatant` en `CollisionShip` (vue Dégâts) : IC = `collisionIndex` (Bonus d'Endurance +
 *  Bonus de Blessures) ; M = `propulsionDuNavire` dans le `milieu` du flux ; Bélier lu dans
 *  les Traits du TYPE + Améliorations d'INSTANCE (`belierRam`). PUR. */
function toCollisionShip(hull: Combatant, milieu: MilieuDeNavigation): CollisionShip {
  const propulsion = garanti(propulsionAvarieeDuNavire(hull.creatureId, hull.upgrades, milieu, hull.critEntriesSuffered), hull.creatureId, 'propulsion du navire');
  const avarie = propulsion.mode === 'voile' ? avarieDeVoile(hull.critEntriesSuffered) : undefined;
  const m = avarie ? Math.max(0, propulsion.m + avarie.mMod) * avarie.facteur : propulsion.m;
  return { ic: collisionIndex(hull), m, belier: belierRam(hullNavalTraits(hull)) };
}

/**
 * Applique une collision entre `causer` (qui percute) et `victim` : résout (`resolveCollision`, PUR) puis
 * applique les Dégâts bruts de CHAQUE coque sur sa Localisation Coque via l'op `wounds` — la mitigation
 * (Bonus d'Endurance + PA de coque + `extraAP` = PA situationnels poupe/Bélier) est faite PAR l'op. Mute les
 * deux coques (RNG injecté ; les montants sont constants → déterministe). Renvoie les lignes + les Dégâts résolus.
 */
export function applyShipCollision(
  causer: Combatant, victim: Combatant, milieu: MilieuDeNavigation, opts: { frontal?: boolean; ramProue?: boolean }, rng: RNG, idNeuf: FabriqueDId,
): { lines: EntreeDuJournal[]; causer: CollisionDamage; victim: CollisionDamage } {
  const res = resolveCollision(toCollisionShip(causer, milieu), toCollisionShip(victim, milieu), opts);
  const lines: EntreeDuJournal[] = [ligneDeTexte(t(opts.frontal ? 'cf.percuteNavireDePleinFouet' : 'cf.percuteNavire', { name: nomDe(causer), cible: nomDe(victim) }))];
  // Dégâts sur la Coque (l.464), mitigés DANS l'op : BE + PA de coque + extraAP (armorBonus situationnel).
  lines.push(...applyOps(victim, [{ op: 'wounds', amount: res.victim.damage, ignoreTB: false, ignoreAP: false, extraAP: res.victim.armorBonus }], { idNeuf, rng, auteurId: causer.id }));
  lines.push(...applyOps(causer, [{ op: 'wounds', amount: res.causer.damage, ignoreTB: false, ignoreAP: false, extraAP: res.causer.armorBonus }], { idNeuf, rng, auteurId: null }));
  return { lines, causer: res.causer, victim: res.victim };
}
