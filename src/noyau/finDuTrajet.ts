/**
 * La FIN d'un trajet, du groupe comme d'une compagnie du tour : son émetteur, le trajet qui se retire sans arriver, et celui qui perd
 * le bateau qui le portait. L'arrivée a sa Phase (`noyau/arriveeDuVoyage.ts`).
 * DSLF 079 l.69 ; Lustria 83 l.133 ; MyEdO/game#8014 ; MyEdO/game#6516
 */
import { garanti } from '../lib/garanti';
import { effectifDesVoyageurs, type VoyageursDuTrajet } from './compagnies';
import { emitCombatEvent } from './combatEvents';
import { entreesDeLEmission } from './effets/journal';
import type { Get, Set } from './flowTypes';
import { sansLaCompagnie } from './tourDeCampagne/deroule';
import { avecLeTour } from './tourDeCampagne/journal';
import { bateauPerdu, changerLesEtapes, rebrousse, trajetSansBateau } from './voyageursDuTrajet';
import { routeEnMer } from './worldMap';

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

/** Le bateau `uid` n'est plus à ceux qui comptaient sur lui : la compagnie qu'il portait finit son trajet à pied, le long de la rive, une Étape
 *  de plus ; en mer, elle rebrousse chemin (`rebrousse`) à bord du premier navire qui passe, et le voyage qu'elle faisait finit (`emettreLaFinDuVoyage`) ; l'ordre de partir sur lui tombe. Lustria 83 l.133 ; l'Étape et le
 *  retour en mer sont des valeurs maison */
function perdreLeBateau(get: Get, set: Set, uid: string): void {
  const tour = get().tourDeCampagne;
  if (!tour) return;
  const ordres = Object.fromEntries(Object.entries(tour.ordres).filter(([, o]) => !(o?.verbe === 'deplacer' && o.bateau === uid)));
  const [compagnie, porte] = Object.entries(tour.trajets).find(([, t]) => t?.bateau === uid) ?? [];
  if (compagnie === undefined || !porte) return void set({ tourDeCampagne: { ...tour, ordres } });
  const route = garanti(get().worldMap?.routes.find((r) => r.id === porte.route), porte.route, 'route du trajet');
  const trajet = trajetSansBateau(porte, route, get().catalogue);
  const enMer = routeEnMer(route, get().catalogue);
  set({ tourDeCampagne: { ...tour, ordres, trajets: { ...tour.trajets, [compagnie]: enMer ? rebrousse(trajet, get().gameTime) : trajet } } });
  if (trajet.etapes !== undefined) changerLesEtapes(set, { compagnie }, 1);
  if (enMer) emettreLaFinDuVoyage(get, set, { compagnie });
}

/** Chaque bateau qu'un trajet ou un ordre nomme et que sa compagnie n'a plus (`possessions`) est perdu pour lui (`perdreLeBateau`), quel que soit
 *  le geste qui l'en a privée. MyEdO/game#6516 */
export function quitterLesBateauxPerdus(get: Get, set: Set): void {
  const s = get();
  const { ordres = {}, trajets = {} } = s.tourDeCampagne ?? {};
  const nommes = [...Object.entries(trajets).map(([id, t]) => [id, t?.bateau] as const), ...Object.entries(ordres).map(([id, o]) => [id, o?.verbe === 'deplacer' ? o.bateau : undefined] as const)];
  for (const [compagnie, uid] of nommes) if (uid !== undefined && bateauPerdu(s, compagnie, uid)) perdreLeBateau(get, set, uid);
}
