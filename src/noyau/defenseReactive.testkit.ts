import type { Get, Set as SetFn } from './flowTypes';
import type { Combatant, Weapon } from '../engine/types';
import type { SuiteDeCoup } from './pendings/coup';
import { applyIncomingMeleeAdvantage } from './combat/arme';
import { coupGratuit, resolveAttack } from './combat/resolution';
import { maybeOpenDefense } from './combat/defense';
import { jeterLeD100 } from './battleRng.testkit';

/** La frappe d'office de `attaquant` sur `defenseur`, son jet tombé, opposée dans la fenêtre du défenseur tenu
 *  (`combat/enchainement.porterLeCoup`) ; `false` quand elle ne s'ouvre pas, le coup n'étant alors pas appliqué. */
export function ouvrirLaDefense(get: Get, set: SetFn, attaquant: Combatant, defenseur: Combatant, arme: Weapon, suite: SuiteDeCoup, fromCharge?: boolean): boolean {
  applyIncomingMeleeAdvantage(get, attaquant, defenseur, arme);
  const coup = resolveAttack(get, attaquant, defenseur, arme, jeterLeD100, undefined, fromCharge, undefined, undefined, undefined, undefined, undefined, undefined, coupGratuit(suite));
  return !!coup && maybeOpenDefense(get, set, attaquant, defenseur, arme, coup, suite);
}
