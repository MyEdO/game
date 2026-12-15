/** Les lecteurs de test du journal de combat (`BattleState.log`). */
import type { FaitApplique } from '../engine/faits';
import type { CombatEvent, CombatEventKind } from './combatLog';

/** Les faits de genre `genre` de `log`, chacun avec le kind de son évènement, dans leur ordre. */
export const faitsDuJournal = <G extends FaitApplique['genre']>(log: readonly CombatEvent[], genre: G): { kind: CombatEventKind; fait: Extract<FaitApplique, { genre: G }> }[] =>
  log.flatMap((e) => (e.entree.sorte === 'fait' && e.entree.fait.genre === genre ? [{ kind: e.kind, fait: e.entree.fait as Extract<FaitApplique, { genre: G }> }] : []));

/** Le nombre de tours perdus posés sur `cible` que dit `log` : ses faits `effet` de l'op `loseTurn`, à `valeur` 1. */
export const toursPerdusPosesSur = (log: readonly CombatEvent[], cible: string): number =>
  faitsDuJournal(log, 'effet').filter(({ fait }) => fait.cible === cible && 'op' in fait && fait.op.op === 'loseTurn' && fait.valeur === 1).length;
