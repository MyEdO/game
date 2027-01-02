import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import type { ActiveEffect, Combatant, ConditionInstance } from './types';
import type { Applique } from './faits';
import { finDEffet, purgerLesEtats, removeActiveEffects } from './conditions';
import { aUnVerrouLevePar } from './verrousDEtat';
import { estLEffet } from './cibleDesignee';
import { releaseConditionLocks } from './poseDesEtats';

const souillure = (e: ActiveEffect): boolean => estLEffet(e, 'souille');

const partALaToilette = (cat: Catalogue) => ({ id }: ConditionInstance): boolean => entreeDe('etats', id, cat)?.retireParLaToilette === true;

/** `c` porte-t-il ce que la toilette retire (`faireLaToilette`) ? */
export const aLaver = (c: Combatant, cat: Catalogue): boolean =>
  (c.activeEffects ?? []).some(souillure) || c.conditions.some(partALaToilette(cat)) || aUnVerrouLevePar(c, 'toilette');

/** CE QUE LA TOILETTE RETIRE à `c`, lavé et changé : l'effet durable `souille`, tout État qui déclare `retireParLaToilette`, et le verrou `toilette` des États qu'elle
 *  libère. LDB 46 l.68 ; VDM 10 l.238 ; CRB 042 l.47 ; PDTC 27 l.69 */
export function faireLaToilette(c: Combatant, cat: Catalogue): Applique {
  const suites: Applique = [];
  const faits = removeActiveEffects(c, souillure, suites, cat).map((e) => finDEffet(c, e));
  return [...faits, ...suites, ...purgerLesEtats(c, partALaToilette(cat), cat), ...releaseConditionLocks(c, 'toilette', cat)];
}
