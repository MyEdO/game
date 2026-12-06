/** Les lecteurs de test du journal de combat (`BattleState.log`). */
import type { FaitApplique } from '../engine/faits';
import type { CombatEvent, CombatEventKind } from './combatLog';

/** Les faits de retrait de `log` (`sortirDeLaRencontre`), chacun avec le kind de son évènement, dans leur ordre. */
export const retraitsDuJournal = (log: readonly CombatEvent[]): { kind: CombatEventKind; fait: Extract<FaitApplique, { genre: 'retrait' }> }[] =>
  log.flatMap((e) => (e.entree.sorte === 'fait' && e.entree.fait.genre === 'retrait' ? [{ kind: e.kind, fait: e.entree.fait }] : []));
