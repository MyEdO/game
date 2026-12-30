import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { entreeDe } from '../../data/schemas/catalogue/catalogue';
import type { ItemInstance } from '../types';
import { rendreInconnu } from './connaissance';

/** L'objet `it`, que le groupe n'a pas identifié (`rendreInconnu`). ADE II 21 l.41 */
export function objetInconnu(it: ItemInstance, cat: Catalogue = catalogueDuProcessus()): ItemInstance {
  const inconnu = structuredClone(it);
  rendreInconnu(inconnu, entreeDe('trappings', it.trappingId, cat), cat);
  return inconnu;
}
