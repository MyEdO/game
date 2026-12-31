import type { Combatant } from './types';

/** id de créature de la forme actuelle (op `polymorph` ou `transform` en cours), sinon `undefined`
 *  (forme de base). Le DERNIER effet `morphRef` actif l'emporte ; restitué seul à l'expiration de l'effet. */
export function liveMorphRef(c: Combatant): string | undefined {
  let ref: string | undefined;
  for (const e of c.activeEffects ?? []) if (e.morphRef) ref = e.morphRef;
  return ref;
}
