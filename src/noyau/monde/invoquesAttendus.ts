/**
 * CE QU'UN SORT FERAIT VENIR : le nombre attendu des créatures d'une op `summon`, dans la limite des corps qu'elle relève.
 */
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import type { GameOp } from '../../data/schemas/grammaire/mecanique/typesDesOps';
import { totalDuDe, type DiceSpec } from '../../engine/dice';
import { slBonus, valeurAuDR, valeurAuxDes } from '../../engine/formule';
import type { Combatant } from '../../engine/types';
import type { OpEvalCtx } from './aiSpellValue';
import { finite } from './chanceDeToucher';
import type { DrsDesOps } from './chanceDuTest';

type Invocation = Extract<GameOp, { op: 'summon' }>;

/** Un dé à sa moyenne. */
export const deMoyen = (d: DiceSpec): number => totalDuDe(d, d.n * (d.sides + 1) / 2);

/** Les corps que `corps` laisse à relever à l'op `summon` ; sans borne quand elle n'en relève aucun. LDB 50 l.94 */
export const corpsRestants = (op: Invocation, corps: OpEvalCtx['corps']): number => (op.corps && corps?.get(op.corps.join())) ?? Infinity;

/** Les créatures qu'appelle l'op `summon`, à l'espérance de ses dés, dans la limite des corps à relever. LDB 50 l.94 */
export function invoquesAttendus(op: Invocation, caster: Combatant, corps: OpEvalCtx['corps'], drs: DrsDesOps, cat: Catalogue): number {
  const parDR = op.countParDR && { ...op.countParDR, amount: valeurAuDR(op.countParDR.amount, caster, drs, cat) };
  return Math.min(corpsRestants(op, corps), Math.max(1, Math.round(finite(valeurAuxDes(op.count, caster, deMoyen, cat, undefined, undefined, undefined, undefined, drs), 1)) + slBonus(drs, parDR)));
}
