import type { Combatant, ActiveEffect } from '../types';
import { entreeDe, type Catalogue } from '../../data/schemas/catalogue/catalogue';
import { garanti } from '../../lib/garanti';
import { itemCapability } from '../capabilities';
import type { RuleId } from '../ruleRefs';
import { gabaritDObjet } from './gabarit';
import type { GabaritDObjet } from './gabarit';

/** La règle chiffrée de la retenue. AA 55 l.15 */
export const RETENUE = 'retenue-du-gantelet-verrouille' satisfies RuleId;

/** La retenue d'un gantelet verrouillé, reconnue à sa source : un objet qui empêche le lâcher forcé. AA 55 l.15 */
export function estUneRetenue(e: ActiveEffect, cat: Catalogue): boolean {
  const objet = e.source?.kind === 'objet' ? gabaritDObjet(e.source.id, undefined, undefined, cat) : null;
  return !!objet && estUnGanteletVerrouille(objet);
}

/** Les Rounds que dure la retenue, celui en cours compris. AA 55 l.15, l.17 */
export const roundsDeRetenue = (cat: Catalogue): number => garanti(entreeDe('regles', RETENUE, cat)?.roundsDeRetenue, RETENUE, 'durée de la retenue');

/** Gantelet verrouillé, lu par sa capacité `preventForcedDrop`. AA 55 l.13 */
export function estUnGanteletVerrouille(it: GabaritDObjet): boolean {
  return itemCapability(it, 'preventForcedDrop');
}

/** La retenue que `c` vient de recevoir (absente d'`avant`) dure tant que dure sa `cause`, et au moins autant que les
 *  effets en Rounds posés avec elle (`applyOps`, `OpsCtx.causeDeRetenue`). AA 55 l.15 */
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
