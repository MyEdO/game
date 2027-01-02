import { dataLabel } from '../data/schemas/dataLabel';
import type { PlayerText } from '../i18n/playerText';
import { garanti } from '../lib/garanti';
import type { IdDeLieu } from '../lib/idDeLieu';
import type { Get } from './flowTypes';

/** Où le groupe passe la nuit : un lieu nommé (scène, établissement, navire), ou la route d'une halte de voyage par les
 *  ids de ses deux extrémités. */
export type LieuDuRepos = { nom: PlayerText } | { route: { de: IdDeLieu; vers: IdDeLieu } };

/** Le lieu de la scène COURANTE, pour une nuit qui s'y passe (bouton de Repos, hôtellerie de ville,
 *  effet `rest`, attente de l'aube au départ). */
export function sceneLieu(get: Get): LieuDuRepos {
  return { nom: dataLabel(garanti(get().scene, undefined, 'scène de la nuit').label) };
}

/** Le lieu d'une halte de nuit SUR LA ROUTE du voyage (terre et fleuve) : ses deux extrémités. */
export function routeLieu(plan: { fromPlaceId: IdDeLieu; toPlaceId: IdDeLieu }): LieuDuRepos {
  return { route: { de: plan.fromPlaceId, vers: plan.toPlaceId } };
}
