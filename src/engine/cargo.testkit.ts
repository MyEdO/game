import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { collectionDuCatalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { isEchangeable, type CargoDef, type Voie } from './cargo';

/** Les marchandises d'une voie, dans l'ordre du catalogue. */
export const marchandisesDe = (voie: Voie, cat: Catalogue = catalogueDuProcessus()): readonly CargoDef[] =>
  collectionDuCatalogue('cargoes', cat).filter(isEchangeable).filter((c) => c.voie === voie);
