import type { Combatant, ActiveEffect } from '../types';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { itemCapability } from '../capabilities';
import type { RuleId } from '../ruleRefs';
import { gabaritDObjet } from './gabarit';
import type { GabaritDObjet } from './gabarit';

/** La règle chiffrée de la retenue. AA 08 l.236 */
export const RETENUE = 'retenue-du-gantelet-verrouille' satisfies RuleId;

/** La retenue d'un gantelet verrouillé, reconnue à sa source : un objet qui empêche le lâcher forcé. AA 08 l.236 */
export function estUneRetenue(e: ActiveEffect, cat: Catalogue): boolean {
  const objet = e.source?.kind === 'objet' ? gabaritDObjet(e.source.id, undefined, undefined, cat) : null;
  return !!objet && estUnGanteletVerrouille(objet);
}

/** AA 08 l.236, l.238 */
export const ROUNDS_DE_RETENUE = 2;

/** Gantelet verrouillé, lu par sa capacité `preventForcedDrop`. AA 08 l.234 */
export function estUnGanteletVerrouille(it: GabaritDObjet): boolean {
  return itemCapability(it, 'preventForcedDrop');
}

/** La retenue que `c` vient de recevoir (absente d'`avant`) dure tant que dure sa `cause`, et au moins autant que les
 *  effets en Rounds posés avec elle (`applyOps`, `OpsCtx.causeDeRetenue`). AA 08 l.236 */
export function lierLaRetenue(
  c: Combatant,
  avant: ReadonlySet<ActiveEffect>,
  cause: NonNullable<ActiveEffect['tantQue']>,
  cat: Catalogue,
): void {
  const neufs = (c.activeEffects ?? []).filter((e) => !avant.has(e));
  const retenue = neufs.find((e) => estUneRetenue(e, cat));
  if (retenue?.duration.scale !== 'rounds') return;
  if (!('sequelles' in cause) || cause.sequelles.length) retenue.tantQue = cause;
  retenue.duration = { scale: 'rounds', left: Math.max(retenue.duration.left, ...neufs.map((e) => (e.duration.scale === 'rounds' ? e.duration.left : 0))) };
}
