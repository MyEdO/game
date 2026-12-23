/**
 * Hooks d'HORLOGE (`onDayStart`, `onWake`) — module BUS-OWNED, jumeau hors-combat de
 * `combat/roundHooks.ts` / `combat/turnHooks.ts` : sa boucle `fireTriggers` par PORTEUR EST la
 * machinerie du bus pour les événements de cycle CALENDAIRE, comme celles du Round et du tour le
 * sont pour le cycle de combat. Aucun dispatch par KIND : le porteur peut être un Trait, un Talent,
 * un État, un symptôme, une Mutation — `effectSourcesOf` (source unique) les réunit déjà.
 *
 * Périmètre : le GROUPE (`state.party`), seuls porteurs d'une continuité entre deux journées ; les
 * combattants d'une bataille sont des copies de spawn, sans horloge propre.
 *
 * Cadence : appelé par `runDailyUpkeep` (source unique anti-double-comptage des franchissements de
 * jour) — jamais depuis un flux, jamais deux fois pour la même journée.
 */
import { fireTriggers, effectSourcesOf } from './triggeredEffects';
import { objetDuNarratif } from './monde/resolveursDuNarratif';
import type { DECLENCHEURS_DE_L_HORLOGE } from '../engine/flowCore';
import type { RNG } from '../engine/dice';
import { EXPOSURE_LADDER } from '../engine/corruption';
import type { OpsCtx } from '../engine/ops';
import { crochetsDeCorruption } from './corruptionFlow';
import type { Get, Set as SetFn } from './flowTypes';
import type { EntreeDuJournal } from '../engine/journal';
import type { Combatant } from '../engine/types';

type ExpositionALaCorruption = NonNullable<OpsCtx['onCorruptionExposure']>;

/** Déclencheurs portés par l'HORLOGE de campagne (≠ cycle de combat). */
export type ClockTrigger = (typeof DECLENCHEURS_DE_L_HORLOGE)[number];

/**
 * Déclenche `trigger` sur chaque héros VIVANT de `porteurs`, dans leur ordre (ordre FIGÉ →
 * déroulé RNG déterministe). EARLY-OUT par porteur quand aucune de ses sources ne porte ce
 * déclencheur (coût nul pour la quasi-totalité des héros — patron `fireOwnTestFailed`).
 * Les Influences corruptrices qu'un porteur subit à cette échéance ne lui valent qu'un Test, au pire degré
 * (`EXPOSURE_LADDER`), quand `set` joue ses Expositions. ADE II 04 l.166, l.183
 * Renvoie les lignes produites, que l'appelant range dans le bilan du jour.
 */
export function fireClockTriggers(get: Get, trigger: ClockTrigger, ctx: { rng: RNG; set?: SetFn }, porteurs: readonly Combatant[]): { entree: EntreeDuJournal; actorId: string }[] {
  const lines: { entree: EntreeDuJournal; actorId: string }[] = [];
  const resolveTrapping = objetDuNarratif(get().campaignNarratif);
  for (const h of porteurs) {
    if (h.dead) continue;
    if (!effectSourcesOf(h, resolveTrapping).some((s) => s.effects.some((e) => e.trigger === trigger))) continue;
    const { set } = ctx;
    const expositions = new Map<string, Parameters<ExpositionALaCorruption>>();
    const onCorruptionExposure: ExpositionALaCorruption = (...exposition) => {
      const [cible, degre] = exposition;
      const retenue = expositions.get(cible.id);
      if (!retenue || EXPOSURE_LADDER.indexOf(degre) > EXPOSURE_LADDER.indexOf(retenue[1])) expositions.set(cible.id, exposition);
      return [];
    };
    const entrees = fireTriggers(get, h, trigger, set ? { ...ctx, onCorruptionExposure } : ctx);
    if (set) for (const exposition of expositions.values()) entrees.push(...crochetsDeCorruption(get, set).onCorruptionExposure(...exposition));
    lines.push(...entrees.map((entree) => ({ entree, actorId: h.id })));
  }
  return lines;
}
