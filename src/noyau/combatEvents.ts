/**
 * Bus d'événements de combat — SOURCE UNIQUE de dispatch. À chaque moment canonique du cycle de
 * vie/combat, `emitCombatEvent(event, ctx)` :
 *   (a) joue les abonnés MACHINERIE (table `crochetsDeCombat`, lue par `combatHooks`, ordonnés par `order`) — règles de l'arène
 *       qui ne nomment AUCUNE entité (tick de durées, zones, mort…) ; PUIS
 *   (b) diffuse l'événement aux TRIGGERS DE DONNÉES des entités de `audience` (`fireTriggers` →
 *       `TraitData`/`QualityData`/`Talent`/`État` `.effects`).
 * Les deux journalisent via le même `sink`. Module FEUILLE : n'importe RIEN de combatFlow (ré-exporté
 * par le baril) → pas de cycle. Voir docs/combat-events-coherence.md.
 *
 * `battle` nul (coup encaissé hors bataille, #3984) : la machinerie, qui lit la bataille (`CombatHookCtx.battle`), ne
 * joue pas ; les triggers de données jouent. `.claude/rules/moteur-et-flux.md:13`.
 *
 * `audience` = les entités qui REÇOIVENT l'événement comme trigger de données. Défaut : `self` seul (ou
 * aucune si absent). Lifecycle « pour tout le monde » (début/fin de combat, début/fin de Round) : passer
 * la liste des combattants concernés. Réaction ciblée (à la touche, sur la victime…) : `audience: [x]`.
 */
import { relitLaBataille, runCombatHooks, type CombatHookCtx } from './combatHooks';
import { inBattleId } from './monde/combatants';
import { applyTriggeredEffects, fireTriggers, type TriggerCtx } from './triggeredEffects';
import type { EffectTrigger, TriggeredEffect } from '../engine/flowCore';
import type { Combatant } from '../engine/types';
import type { BattleState } from './etat';

export interface CombatEventCtx extends Omit<CombatHookCtx, 'battle'> {
  battle: BattleState | null;
  /** Entités recevant l'événement comme trigger de DONNÉES (défaut : `self` seul, sinon aucune). */
  audience?: Combatant[];
  /** Contexte transmis aux triggers de données (victim/woundsDealt/location/attackKind/rng…). `set` est
   *  injecté depuis `ctx.set` (routage cadence-aware des Tests de trigger). */
  triggerCtx?: Omit<TriggerCtx, 'set'>;
  /** Des effets de `self` hors de ses sources : les attributs du Sort dont naît l'événement (`effetsDesAttributs`), joués avant
   *  l'audience. TOS 27 l.19 */
  attributs?: TriggeredEffect[];
}

/** Rend le nombre d'effets de DONNÉES exercés (passés par l'enveloppe `ciblesDeLEffet`). */
export function emitCombatEvent(event: EffectTrigger, ctx: CombatEventCtx): number {
  // (a) Machinerie : hooks moteur ordonnés, sous bataille.
  if (ctx.battle) runCombatHooks(event, { ...ctx, battle: ctx.battle });
  // (b) Données : triggers d'entités.
  const audience = ctx.audience ?? (ctx.self ? [ctx.self] : []);
  const exercices = { n: 0 };
  if (ctx.self && ctx.attributs?.length) {
    for (const entree of applyTriggeredEffects(ctx.get, ctx.self, ctx.attributs, event, { ...ctx.triggerCtx, set: ctx.set, exercices })) ctx.sink(entree, ctx.self);
  }
  for (const recu of audience) {
    const actor = (relitLaBataille(event) ? inBattleId(ctx.get().battle, recu.id) : undefined) ?? recu;
    for (const entree of fireTriggers(ctx.get, actor, event, { ...ctx.triggerCtx, set: ctx.set, exercices })) {
      ctx.sink(entree, actor);
    }
  }
  return exercices.n;
}
