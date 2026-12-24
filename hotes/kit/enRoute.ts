/** L'écran que tient un panneau de l'hôte en voyage : le bord, la bataille de masse, la nuit ou le trajet.
 *  MyEdO/game#7160 */
import { batailleDuPanneau, type TenueDeLaBataille } from './bataille';
import { bordDuPanneau, type TenueDuBord } from './bord';
import type { DessinsDeLHote } from './elements';
import { nuitDuPanneau, type TenueDeLaNuit } from './nuit';
import { trajetDuPanneau } from './trajet';

/** L'écran en route en table : chacun de ceux qu'il monte nomme ses cadres. */
export const EN_ROUTE = { cadres: [], socle: [] } as const;

/** Ce que l'écran montre : les `zones` du panneau `disposition` de l'hôte, celles du jet qu'il attend, l'`avis` qu'il
 *  porte, et ce que la page tient de chacun. */
export interface VueEnRoute {
  zones: Parameters<typeof trajetDuPanneau>[0];
  duJet?: Parameters<typeof trajetDuPanneau>[4];
  disposition: string;
  avis: string;
  bord: TenueDuBord & { postes: boolean };
  bataille: TenueDeLaBataille;
  nuit: TenueDeLaNuit;
}

/** L'écran que tient `disposition` ; vide pour un panneau qui ne voyage pas. */
export const enRoute = ({ zones, duJet, disposition, avis, bord, bataille, nuit }: VueEnRoute, d: DessinsDeLHote): string =>
  bordDuPanneau(zones, d, disposition, avis, bord) || batailleDuPanneau(zones, d, disposition, avis, bataille)
  || nuitDuPanneau(zones, d, disposition, avis, nuit) || trajetDuPanneau(zones, d, disposition, avis, duJet);
