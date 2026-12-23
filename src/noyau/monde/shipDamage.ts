/**
 * Foyer COQUE — vocabulaire UNIQUE des Dégâts/soins de coque (MSRC 7, MDG 13-15) : les Dégâts reçus (bélier,
 * échouage, collision, réparation temporaire) se déduisent du BE et des PA de la coque par l'op `wounds`.
 * MSRC 07 l.46 ; MDG 12 l.58
 *
 * SOURCE UNIQUE de la coque : `state.vessel.wounds` (#296). Le Combattant-coque de trajet
 * (`travelPlan.vehicle`) reste une COPIE DE TRAVAIL nécessaire à `applyOps` (langue unique des effets)
 * et au combat ; sa mutation passe TOUJOURS par `damageHull`/`healHull` ci-dessous, jamais un accès
 * direct à `.wounds`. La PERSISTANCE vers `vessel.wounds` (le seam qui rend cette copie de travail
 * réconciliable) vit dans `damageVesselHull`/`healVesselHull` (`seaVoyageFlow.ts`, réutilisées par
 * `riverVoyageFlow.ts`) — UNE écriture par appel, jamais un chemin bare parallèle.
 */
import type { EntreeDuJournal } from '../../engine/journal';
import type { Combatant } from '../../engine/types';
import { appliquerLesOps, type OpsCtx } from '../../engine/ops';

/** Inflige `amount` Dégâts, BE et PA de la coque déduits, au Combattant-coque. MSRC 07 l.46 ; MDG 12 l.58. Mute `hull` en
 *  place ; renvoie le journal `applyOps`, ses faits sous la source de `lot` (`sourceDuLot`). */
export function damageHull(hull: Combatant, amount: number, lot: Pick<OpsCtx, 'idNeuf' | 'label' | 'source'>): EntreeDuJournal[] {
  if (amount <= 0) return [];
  return appliquerLesOps(hull, [{ op: 'wounds', amount, ignoreTB: false, ignoreAP: false }], { ...lot, auteurId: null });
}

/** Restaure `amount` Blessures de coque (plafonné au max) au Combattant-coque. Mute `hull` en place ;
 *  renvoie le journal `applyOps`, ses faits sous la source de `lot` (`sourceDuLot`). */
export function healHull(hull: Combatant, amount: number, lot: Pick<OpsCtx, 'idNeuf' | 'label' | 'source'>): EntreeDuJournal[] {
  if (amount <= 0) return [];
  return appliquerLesOps(hull, [{ op: 'heal', amount }], { ...lot, auteurId: null });
}
