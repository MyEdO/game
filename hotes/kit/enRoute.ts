/** L'écran que tient un panneau de l'hôte en voyage : le bord, la bataille rangée, les tables de jeu, la nuit ou la route.
 *  MyEdO/game#7160 */
import { batailleDeScene } from './batailleDeScene';
import { bordDeScene } from './bordDeScene';
import type { DessinsDeLHote } from './elements';
import { nuitDeScene } from './nuitDeScene';
import { taverneDeScene, type TenueDeLaTaverne } from './taverneDeScene';
import { routeDeScene, type VueDeLaRoute } from './routeDeScene';

/** L'écran en route en table : chacun de ceux qu'il monte nomme ses cadres. */
export const EN_ROUTE = { cadres: [], socle: [] } as const;

/** Ce que l'écran montre : les `zones` du panneau `disposition` de l'hôte, celles du jet qu'il attend, et ce que la page
 *  tient : les postes du bord ouverts sur un membre, la Scène de la bataille qu'on règle, la table
 *  de jeu ouverte. */
export interface VueEnRoute extends VueDeLaRoute {
  bord: { postes: boolean; membre: string };
  bataille: string;
  taverne: TenueDeLaTaverne;
}

/** L'écran que tient `disposition` ; vide pour un panneau qui ne voyage pas. */
export function enRoute(v: VueEnRoute, d: DessinsDeLHote): string {
  const { zones, refus, disposition, bord } = v;
  if (disposition === 'activitesEnMer' || bord.postes) return bordDeScene({ zones, membre: bord.membre, refus }, d);
  if (disposition === 'batailleDeMasse') return batailleDeScene({ zones, ouverte: v.bataille, refus }, d);
  if (disposition === 'jeuxDeTaverne') return taverneDeScene({ zones, tenue: v.taverne, refus }, d);
  return disposition === 'repos' ? nuitDeScene({ zones, refus }, d) : routeDeScene(v, d);
}
