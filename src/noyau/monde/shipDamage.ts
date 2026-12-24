/**
 * Foyer COQUE — vocabulaire UNIQUE des Dégâts/soins de coque (MSRC 7, MDG 13-15) : les Dégâts de coque se perdent tels
 * quels (réparation temporaire, valeur déjà réduite en mer) ou `reduits` par BE et PA (péril de rivière, échouage),
 * `ignoreTB`/`ignoreAP` du GameOp `wounds` (LDB 18) l'expriment directement.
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

/** Inflige `amount` Dégâts de coque au Combattant-coque, moins ses BE et PA s'ils sont `reduits`. Mute `hull` en
 *  place ; renvoie le journal `applyOps`, ses faits sous la source de `lot` (`sourceDuLot`). */
export function damageHull(hull: Combatant, amount: number, lot: Pick<OpsCtx, 'idNeuf' | 'label' | 'source'>, reduits = false): EntreeDuJournal[] {
  if (amount <= 0) return [];
  return appliquerLesOps(hull, [{ op: 'wounds', amount, ignoreTB: !reduits, ignoreAP: !reduits }], { ...lot, auteurId: null });
}

/** Restaure `amount` Blessures de coque (plafonné au max) au Combattant-coque. Mute `hull` en place ;
 *  renvoie le journal `applyOps`, ses faits sous la source de `lot` (`sourceDuLot`). */
export function healHull(hull: Combatant, amount: number, lot: Pick<OpsCtx, 'idNeuf' | 'label' | 'source'>): EntreeDuJournal[] {
  if (amount <= 0) return [];
  return appliquerLesOps(hull, [{ op: 'heal', amount }], { ...lot, auteurId: null });
}
