/** Le sommeil d'un combattant : les effets qui tiennent son Inconscient et qu'un réveil peut ôter. */
import { porteursDeLEtat } from './conditions';
import { effetsAgissants } from './suspension';
import type { ActiveEffect, Combatant } from './types';
import { COND } from './etatsNommes';

/** Les effets qui tiennent `c` endormi : ceux qui portent son Inconscient et dont la source dit ce qui l'éveille (`onStartled`) ou
 *  ce que coûte son réveil (`onReveilDuDormeur`) ; aucun sans Blessures, ni sous un Inconscient qu'il subit d'ailleurs.
 *  LDB 47 l.275 ; LDB 16 l.113 ; MSRC 10 l.157 */
export function sommeilsDe(c: Combatant): ActiveEffect[] {
  if (c.wounds.current <= 0 || !c.conditions.find((x) => x.id === COND.inconscient)?.derivedFrom?.stacks) return [];
  return effetsAgissants(c).filter(({ effects }) => effects?.some((x) => x.trigger === 'onStartled' || x.trigger === 'onReveilDuDormeur'))
    .flatMap((e) => porteursDeLEtat(c, COND.inconscient, e.source));
}

/** `c` dort-il (`sommeilsDe`) ? */
export const isMagicallyAsleep = (c: Combatant): boolean => sommeilsDe(c).length > 0;
