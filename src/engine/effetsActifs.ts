import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import type { ActiveEffect, Combatant } from './types';
import type { Applique } from './faits';
import { reconcilierLesBlessures } from './conditions';
import { effetAgit } from './suspension';

/** CRB 047 l.41 */
export const EFFET_DU_RABAIS_D_INTERMEDE = 'rabais-d-intermede';

/** L'adversaire battu par un Battement. CRB 021 l.63 */
export const EFFET_BATTU = 'battue';

/** L'adversaire distrait par un Distraire. LDB 10 l.364 ; CRB 021 l.199 */
export const EFFET_DISTRAIT = 'distrait';

/** `c` est-il distrait (`EFFET_DISTRAIT`). LDB 10 l.364 ; CRB 021 l.199 */
export const estDistrait = (c: Pick<Combatant, 'activeEffects'>): boolean => effetAgit(c, EFFET_DISTRAIT);

/** Pose `effect`, à la place de ceux qu'un autre lancer du même sort par le même lanceur a posés sur la même
 *  Caractéristique. LDB 46 l.119 ; LDB 47 l.17 */
export function applyActiveEffect(target: Combatant, effect: ActiveEffect, a: Applique, cat: Catalogue = catalogueDuProcessus()) {
  const { spell: sp, lancement } = effect;
  const remplace = (e: ActiveEffect): boolean => !!sp && e.characteristic === effect.characteristic && e.spell?.spellId === sp.spellId && e.spell.casterId === sp.casterId
    && (lancement === undefined || e.lancement !== lancement);
  target.activeEffects = [...(target.activeEffects ?? []).filter((e) => !remplace(e)), effect];
  reconcilierLesBlessures(target, a, cat);
}
