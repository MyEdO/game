import type { Get, Set as SetFn } from './flowTypes';
import type { Combatant, Weapon } from '../engine/types';
import type { SuiteDeCoup } from './pendings';
import { applyIncomingMeleeAdvantage, coupGratuit, maybeOpenDefense, resolveAttack } from './combatFlow';
import { jeterLeD100 } from './battleRng.testkit';

/** La frappe d'office de `attaquant` sur `defenseur`, son jet tombé, opposée dans la fenêtre du défenseur tenu
 *  (`combatFlow.porterLeCoup`) ; `false` quand elle ne s'ouvre pas, le coup n'étant alors pas appliqué. */
export function ouvrirLaDefense(get: Get, set: SetFn, attaquant: Combatant, defenseur: Combatant, arme: Weapon, suite?: SuiteDeCoup, fromCharge?: boolean): boolean {
  applyIncomingMeleeAdvantage(get, attaquant, defenseur, arme);
  const coup = resolveAttack(get, attaquant, defenseur, arme, jeterLeD100, undefined, fromCharge, undefined, undefined, undefined, undefined, undefined, undefined, coupGratuit(suite));
  return !!coup && maybeOpenDefense(get, set, attaquant, defenseur, arme, coup, suite);
}
