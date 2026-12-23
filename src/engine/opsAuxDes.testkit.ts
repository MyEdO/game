/** Les ops jouées par une suite sans séquence : chaque dé que la porte demanderait (`demandesDeDes`) tombe sur `rng`. */
import { rollDice, RNG_FERME, type RNG } from './dice';
import { demandesDeDes } from './faitsDOp';
import type { Applique } from './faits';
import { appliquerLesOps, type GameOp, type OpsCtx } from './ops';
import type { Combatant } from './types';

export function opsAuxDes(cible: Combatant, ops: GameOp[], ctx: Omit<OpsCtx, 'rng' | 'des'>, rng: RNG): Applique {
  const demandes = demandesDeDes(ops, cible, { ...ctx, rng: RNG_FERME });
  return appliquerLesOps(cible, ops, { ...ctx, des: new Map(demandes.map((d) => [d.cle, rollDice(d.spec, rng)])) });
}
