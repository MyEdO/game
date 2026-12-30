/**
 * Foyer COQUE — vocabulaire UNIQUE des Dégâts/soins de coque (MSRC 29, MDG 13-15) : les Dégâts reçus (bélier,
 * échouage, collision) se déduisent du BE et des PA de la coque par l'op `wounds` (MSRC 29 l.5 ; MDG 54 l.59) ; ceux de
 * la coque même, dont la réparation temporaire cède, non (`sansDeduction` ; MSRC 30 l.13 ; MDG 69 l.15).
 *
 * SOURCE UNIQUE de la coque : `state.vessel.wounds` (#296). Le Combattant-coque de trajet
 * (`travelPlan.vehicle`) reste une COPIE DE TRAVAIL nécessaire à `applyOps` (langue unique des effets)
 * et au combat ; sa mutation passe TOUJOURS par `damageHull`/`healHull` ci-dessous, jamais un accès
 * direct à `.wounds`. La PERSISTANCE vers `vessel.wounds` (le seam qui rend cette copie de travail
 * réconciliable) vit dans `damageVesselHull`/`healVesselHull` (`voyageEnMer/coque.ts`, réutilisées par
 * `riverVoyageFlow.ts`) — UNE écriture par appel, jamais un chemin bare parallèle.
 */
import type { EntreeDuJournal } from '../../engine/journal';
import type { Combatant } from '../../engine/types';
import { applyOps } from '../../engine/ops';
import type { OpsCtx } from '../../engine/ops/contexte';

/** Le lot des Dégâts d'une coque : sa source, et `sansDeduction` quand ni BE ni PA ne s'en déduisent. */
export type LotDeCoque = Pick<OpsCtx, 'label' | 'source'> & { sansDeduction?: true };

/** Inflige `amount` Dégâts au Combattant-coque, BE et PA de la coque déduits sauf `sansDeduction`.
 *  MSRC 29 l.5 ; MDG 54 l.59. Mute `hull` en place ; renvoie le journal `applyOps`, ses faits sous la source de `lot`
 *  (`sourceDuLot`). */
export function damageHull(hull: Combatant, amount: number, { sansDeduction, ...lot }: LotDeCoque & Pick<OpsCtx, 'idNeuf'>): EntreeDuJournal[] {
  if (amount <= 0) return [];
  return applyOps(hull, [{ op: 'wounds', amount, ignoreTB: !!sansDeduction, ignoreAP: !!sansDeduction }], { ...lot, auteurId: null });
}

/** Restaure `amount` Blessures de coque (plafonné au max) au Combattant-coque. Mute `hull` en place ;
 *  renvoie le journal `applyOps`, ses faits sous la source de `lot` (`sourceDuLot`). */
export function healHull(hull: Combatant, amount: number, lot: Pick<OpsCtx, 'idNeuf' | 'label' | 'source'>): EntreeDuJournal[] {
  if (amount <= 0) return [];
  return applyOps(hull, [{ op: 'heal', amount }], { ...lot, auteurId: null });
}
