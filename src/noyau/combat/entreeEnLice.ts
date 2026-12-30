/** L'entrée en lice de combattants inscrits à la bataille : tous à l'ouverture, un renfort ensuite. MyEdO/game#5211 */
import type { Get, Set as SetFn } from '../flowTypes';
import type { Combatant } from '../../engine/types';
import type { EntreeDuJournal } from '../../engine/journal';
import { isOutOfAction } from '../../engine/conditions';
import { jaugesTenues } from '../../engine/jauges';
import { emitCombatEvent } from '../combatEvents';
import { ev, prolonger } from '../combatLog';
import { gaterLaPoudreAuDebutDuCombat, stampEnvWeatherAtCombatStart } from './meteo';
import { ouvrirLaPhaseDInitiative, rangerLesRenforts } from './initiativeDeCombat';

/** Le puits de journal des évènements de l'entrée en combat et du Round 1. */
export const auJournalDuCombat = (get: Get) => (entree: EntreeDuJournal, c?: Combatant): void => {
  const vivante = get().battle!;
  vivante.log = prolonger(get(), vivante.log, [ev('detail', entree, c?.id)]);
};

/** Le combat commence pour les combattants `ids` : leurs jauges remises, leurs effets « début de combat », le temps du lieu sur eux
 *  et sur leur poudre. EW 18 l.9 ; EDOC 08 l.82 ; MDG 13 l.185 */
export function commencerLeCombatDe(get: Get, set: SetFn, ids: readonly string[]): void {
  const { battle, catalogue } = get();
  if (!battle) return;
  const entrants = battle.combatants.filter((c) => ids.includes(c.id));
  for (const c of entrants) for (const { id, remiseAuCombat } of c.jauges ? jaugesTenues(c, catalogue) : []) if (remiseAuCombat) delete c.jauges![id];
  emitCombatEvent('onCombatStart', { get, set, battle, sink: auJournalDuCombat(get), audience: entrants.filter((c) => !isOutOfAction(c, catalogue)) });
  stampEnvWeatherAtCombatStart(get, set, ids);
  gaterLaPoudreAuDebutDuCombat(get, set, ids);
}

/** Les renforts `ids`, inscrits à la bataille (`prendrePart`), y commencent leur combat (`commencerLeCombatDe`), puis
 *  déterminent leur Initiative, qui les range dans l'ordre (`rangerLesRenforts`). LDB 13 l.21-31 ; CRB 033 l.21-29 */
export function accueillirLesRenforts(get: Get, set: SetFn, ids: readonly string[]): void {
  if (!ids.length) return;
  commencerLeCombatDe(get, set, ids);
  const entrants = (get().battle?.combatants ?? []).filter((c) => ids.includes(c.id));
  if (!ouvrirLaPhaseDInitiative(get, set, entrants, { apresSequence: [{ verbe: 'rangerLesRenforts', ids }] })) rangerLesRenforts(get, set, ids);
}
