/** Les pièces que garde une coque à ses postes de série, et ce qu'un échange y change. DPG 27 l.96 ; DPG 29 l.38 */
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { estUnAeronef } from './airNavigation';
import type { CorpsDuNavire } from './corpsDuNavire';
import type { AuthoredShipPoste } from './types';
import { postesDeLaCoque } from './vehicle';

/** L'uid de la pièce que tient chacun des postes d'auteur `postes` du navire `navire` : son engin, et son rang parmi ceux du
 *  même engin, communs à toute scène qui pose ce navire. */
export const uidsDesPieces = (navire: { uid: string }, postes: readonly AuthoredShipPoste[]): string[] =>
  postes.map(({ engin }, i) => `${navire.uid}-${engin.id}-${postes.slice(0, i).filter((p) => p.engin.id === engin.id).length}`);

/** L'Encombrement que chaque pièce échangée, encore en état, ajoute à celui de la pièce de série dont elle tient le poste. */
function ecartsDesPieces(navire: Pick<CorpsDuNavire, 'vehicleId' | 'pieces'> & { uid: string }, cat: Catalogue): number[] {
  if (!navire.pieces) return [];
  const serie = postesDeLaCoque(undefined, entreeDe('vehicles', navire.vehicleId, cat)) ?? [];
  const uids = uidsDesPieces(navire, serie);
  return navire.pieces.flatMap(({ item }) => {
    const auteur = serie[uids.indexOf(item.uid)];
    return auteur && !item.destroyed && item.trappingId !== auteur.engin.id ? [item.enc - (entreeDe('siegeEngines', auteur.engin.id, cat)?.enc ?? 0)] : [];
  });
}

/** L'Encombrement que les pièces échangées de `navire` prennent sur sa Contenance. MDG 12 l.21-37 */
export const surpoidsDesPieces = (navire: Parameters<typeof ecartsDesPieces>[0], cat: Catalogue): number =>
  Math.max(0, ecartsDesPieces(navire, cat).reduce((n, enc) => n + enc, 0));

/** Une pièce plus lourde que celle de série rend-elle instable la nacelle de `navire` ? DPG 29 l.38 */
export const nacelleInstable = (navire: Parameters<typeof ecartsDesPieces>[0], cat: Catalogue): true | undefined =>
  (estUnAeronef(navire.vehicleId, cat) && ecartsDesPieces(navire, cat).some((enc) => enc > 0)) || undefined;
