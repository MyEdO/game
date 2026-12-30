/** Les ateliers de Métier d'une ville. LDB 23 l.74 ; EDOC 047 l.42 */
import { collectionDuCatalogue, type Catalogue } from '../data/schemas/catalogue/catalogue';
import type { RefDesignee } from '../data/schemas/grammaire/ref';
import { enFonction, etablissementsBatis } from '../engine/croissances';
import { memeVille, type MondeEnLecture } from '../engine/factions';
import { sertLeMetier } from '../engine/items/gabarit';
import type { IdDeLieu } from '../lib/idDeLieu';
import type { MapPlace } from './worldMap';

/** Un établissement bâti et en fonction de la ville du lieu `lieu` ouvre-t-il un atelier du Métier `metier` (`ateliers` de sa sorte) ?
 *  LDB 23 l.74 ; EDOC 047 l.42 */
export function atelierDansLaVille(places: readonly MapPlace[], lieu: IdDeLieu, monde: MondeEnLecture, metier: RefDesignee, cat: Catalogue): boolean {
  const sortes = collectionDuCatalogue('lieuxServices', cat).filter((x) => x.ateliers?.some((id) => sertLeMetier({ id }, 'atelier', metier, cat))).map((x) => x.id);
  return places.some((p) => memeVille(monde, p.id, lieu) && etablissementsBatis(p, sortes, cat).some((x) => enFonction(p, x, monde)));
}
