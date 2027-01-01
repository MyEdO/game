import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import type { ActiveEffect, Combatant } from './types';
import type { Applique } from './faits';
import { COND, finDEffet, hasCondition, purgerLesEtats, releaseConditionLocks, removeActiveEffects } from './conditions';
import { aUnVerrouLevePar } from './verrousDEtat';
import { estLEffet } from './cibleDesignee';

const souillure = (e: ActiveEffect): boolean => estLEffet(e, 'souille');

/** `c` porte-t-il ce que la toilette retire (`faireLaToilette`) ? */
export const aLaver = (c: Combatant, cat: Catalogue): boolean =>
  (c.activeEffects ?? []).some(souillure) || hasCondition(c, COND.besmirched, cat) || aUnVerrouLevePar(c, 'toilette');

/** CE QUE LA TOILETTE RETIRE à `c`, lavé et changé : l'effet durable `souille`, l'État Souillé, et le verrou `toilette` des États qu'elle
 *  libère. LDB 46 l.68 ; VDM 10 l.238 ; CRB 042 l.47 ; PDTC 27 l.69 */
export function faireLaToilette(c: Combatant, cat: Catalogue): Applique {
  const suites: Applique = [];
  const faits = removeActiveEffects(c, souillure, suites, cat).map((e) => finDEffet(c, e));
  return [...faits, ...suites, ...purgerLesEtats(c, (x) => x.id === COND.besmirched, cat), ...releaseConditionLocks(c, 'toilette', cat)];
}
