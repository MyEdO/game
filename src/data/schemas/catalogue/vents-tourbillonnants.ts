import type { DeDeTable } from '../../../engine/tables';
import type * as vents from '../defs/magie/vents-tourbillonnants';
import { deDeTirageDe } from '../rangees';
import type { Catalogue } from './catalogue';

/** Dé de la table des Vents Tourbillonnants (LDB 46 l.183-189). */
export function deDesVents(cat: Catalogue): DeDeTable {
  return deDeTirageDe<typeof vents>(cat['vents-tourbillonnants.json']);
}

/** Le document de la table des Vents Tourbillonnants : l'id et le libellé de son tirage. LDB 46 l.183-189 */
export const documentDesVents = (cat: Catalogue) => cat['vents-tourbillonnants.json'];
