import type { FabriqueDId } from '../../engine/fabriqueDId';
import type { RNG } from '../../engine/dice';
import type { Combatant } from '../../engine/types';
import type { Flow } from '../../engine/flowCore';
import type { GameOp } from '../../engine/ops';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { runPureFlowLines } from '../combat/flowEval';
import { zonesRoundTick, type BattleZone } from './zones';

/** Le `perRound` qui joue `ops` sur l'occupant. */
export const surLOccupant = (...ops: GameOp[]): Flow => ({ kind: 'effet', effet: { type: 'ops', on: 'target', ops } });

/** La fin de Round des `zones` sans store : un `perRound` sans Test, joué par l'hôte pur. */
export const finDeRoundDesZones = (zones: BattleZone[], combatants: Combatant[], rng: RNG, idNeuf: FabriqueDId, cat: Catalogue = catalogueDuProcessus()): ReturnType<typeof zonesRoundTick> =>
  zonesRoundTick(zones, combatants, (occupant, flow, ctx) => runPureFlowLines(occupant, ctx.caster, flow, { ...ctx, rng, idNeuf, catalogue: cat }), cat);
