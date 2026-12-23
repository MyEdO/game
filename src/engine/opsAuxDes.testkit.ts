/** Les ops jouées par une suite sans séquence : chaque dé que la porte demanderait (`demandesDeDes`) tombe tour à tour. */
import { rollDice, type DiceSpec, type RNG } from './dice';
import { demandesDeDes } from './faitsDOp';
import type { Applique } from './faits';
import { applyOps, type GameOp, type OpsCtx } from './ops';
import type { Combatant } from './types';

/** Joue `ops` sur `cible`, `lancer` rendant la face de chaque dé, demandé une fois tombés ceux dont il dépend. */
export function opsAuxFaces(cible: Combatant, ops: GameOp[], ctx: Omit<OpsCtx, 'des'>, lancer: (spec: DiceSpec) => number): Applique {
  const des = new Map<string, number>();
  for (;;) {
    const demande = demandesDeDes(ops, cible, { ...ctx, des }).find((d) => !des.has(d.cle));
    if (!demande) return applyOps(cible, ops, { ...ctx, des });
    des.set(demande.cle, lancer(demande.spec));
  }
}

export const opsAuxDes = (cible: Combatant, ops: GameOp[], ctx: Omit<OpsCtx, 'des'>, rng: RNG): Applique =>
  opsAuxFaces(cible, ops, ctx, (spec) => rollDice(spec, rng));
