/** LES EFFETS DÉCLENCHÉS D'UNE SOURCE : tagués de l'entité qui les porte, paramétrés par son instance. */
import { type TriggeredEffect } from '../engine/flowCore';
import { sourceDuCodex, type EffectSource } from '../engine/types';
import type { PassiveMod } from '../engine/ops/passifs';
import { difficulteDeLArg } from '../engine/tests';
import { avecLArgument, type ArgumentDInstance } from '../engine/marcheDuFlux';

/** TAGUE des effets authorés de l'ENTITÉ dont ils sont tirés — « les GameOps sont rattachés à quelque
 *  chose » (arbitrage user 2026-07-18). Cette identité voyage jusqu'à l'`OpsCtx` du dispatch, où
 *  `applyOps` la stampe sur les `ActiveEffect` posés : une pastille d'effet ouvre alors la fiche de son
 *  trait/talent/qualité/symptôme/État. Rend une COPIE, jamais authorée en JSON. */
export function withSource(effects: TriggeredEffect[], source: EffectSource | undefined): TriggeredEffect[] {
  return effects.map((e) => structuredClone(e.source || !source ? e : { ...e, source })); // #2097
}

/** Les effets déclenchés que porte le passif `m`, au nom de sa source. DPG 34 l.277, l.331, l.355 */
export function effetsDuPassif({ op, src }: PassiveMod): TriggeredEffect[] {
  const source = op.op === 'effetsDeclenches' && src && sourceDuCodex(src);
  return source ? withSource(op.effects, source) : [];
}

/** PARAMÈTRE un effet de Trait ou de Qualité par l'ARGUMENT d'instance du porteur (`avecLArgument`), la Difficulté de ses Tests et
 *  États `argDifficulty` étant celle que désigne l'arg (`difficulteDeLArg`). Immuable. LDB 85 l.423-425 */
export function withArg(effects: TriggeredEffect[], arg?: string, value?: number): TriggeredEffect[] {
  return paramettre(effects, { arg, valeur: value, ...(arg ? { difficulty: difficulteDeLArg(arg) } : {}) });
}

/** Les effets `effects` à l'argument de `instance`. */
export const paramettre = (effects: TriggeredEffect[], instance: ArgumentDInstance): TriggeredEffect[] =>
  effects.map((eff) => ({ ...eff, flow: avecLArgument(eff.flow, instance) }));
