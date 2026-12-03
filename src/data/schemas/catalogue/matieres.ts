import type { MaterialDomain, MatiereDe } from '../materials.types';
import { collectionDuCatalogue, type Catalogue } from './catalogue';

/** Les entrées du domaine dans l'ordre authoré du catalogue reçu. */
export function matieresDuCatalogue<D extends MaterialDomain>(domain: D, cat: Catalogue): MatiereDe<D>[] {
  return collectionDuCatalogue('materials', cat).filter((m): m is MatiereDe<D> => m.domain === domain);
}
