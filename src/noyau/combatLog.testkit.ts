/** Les lecteurs de test du journal de combat (`BattleState.log`). */
import type { FaitApplique } from '../engine/faits';
import type { CombatEvent, CombatEventKind } from './combatLog';

/** Les faits de genre `genre` de `log`, chacun avec le kind de son évènement, dans leur ordre. */
export const faitsDuJournal = <G extends FaitApplique['genre']>(log: readonly CombatEvent[], genre: G): { kind: CombatEventKind; fait: Extract<FaitApplique, { genre: G }> }[] =>
  log.flatMap((e) => (e.entree.sorte === 'fait' && e.entree.fait.genre === genre ? [{ kind: e.kind, fait: e.entree.fait as Extract<FaitApplique, { genre: G }> }] : []));
