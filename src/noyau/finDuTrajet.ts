/**
 * La FIN d'un trajet, du groupe comme d'une compagnie du tour : son émetteur, et le trajet qui se retire sans arriver. L'arrivée a sa Phase
 * (`noyau/arriveeDuVoyage.ts`).
 * DSLF 079 l.69 ; MyEdO/game#8014
 */
import { effectifDesVoyageurs, type VoyageursDuTrajet } from './compagnies';
import { emitCombatEvent } from './combatEvents';
import { entreesDeLEmission } from './effets/journal';
import type { Get, Set } from './flowTypes';
import { sansLaCompagnie } from './tourDeCampagne/deroule';
import { avecLeTour } from './tourDeCampagne/journal';

/** ÉMETTEUR UNIQUE d'`onFinDuVoyage` : le voyage des `voyageurs` vers leur lieu d'arrivée finit. DSLF 079 l.69 */
export function emettreLaFinDuVoyage(get: Get, set: Set, voyageurs: VoyageursDuTrajet): void {
  const audience = effectifDesVoyageurs(get(), voyageurs).filter((h) => !h.dead);
  get().ecrireAuJournal(entreesDeLEmission(get, set, (sink) => emitCombatEvent('onFinDuVoyage', { get, set, battle: null, audience, sink })));
}

/** PORTE UNIQUE d'un trajet qui se retire sans arriver : celui des `voyageurs`, s'ils en ont un, et la fin de leur voyage. MyEdO/game#8014 */
export function quitterLeTrajet(get: Get, set: Set, voyageurs: VoyageursDuTrajet): void {
  if (voyageurs === 'groupe') {
    if (!get().travelPlan) return;
    set({ travelPlan: null });
  } else {
    const { compagnie } = voyageurs;
    if (!get().tourDeCampagne?.trajets[compagnie]) return;
    avecLeTour(set, (tour) => ({ ...tour, trajets: sansLaCompagnie(tour.trajets, compagnie) }));
  }
  emettreLaFinDuVoyage(get, set, voyageurs);
}
