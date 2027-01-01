import type { EntreeDuJournal, FaitDuTour } from '../engine/journal';
import type { IdDeCompagnie } from './designations';

interface FouilleAuJournal { fait: Extract<FaitDuTour, { genre: 'fouille' }>; debut: number; fin: number }

/** Du journal `entrees`, la dernière fouille de la compagnie `compagnie`, au tour `numero` s'il est dit : son fait (`fouille`), son
 *  rang `debut` et celui du fait du tour suivant, où elle finit ; `null` : aucune. PUR. MyEdO/game#7875 */
export function fouilleAuJournal(entrees: readonly EntreeDuJournal[], compagnie: IdDeCompagnie, numero?: number): FouilleAuJournal | null {
  let trouvee: FouilleAuJournal | null = null as FouilleAuJournal | null;
  for (const [rang, e] of entrees.entries()) {
    if (e.sorte !== 'tour') continue;
    if (trouvee?.fin === entrees.length) trouvee.fin = rang;
    if (e.fait.genre === 'fouille' && e.fait.compagnie.id === compagnie && (numero ?? e.fait.numero) === e.fait.numero) trouvee = { fait: e.fait, debut: rang, fin: entrees.length };
  }
  return trouvee;
}
