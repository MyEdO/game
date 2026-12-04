import type { DeDeTable } from '../../../engine/tables';
import type * as vents from '../defs/vents-tourbillonnants';
import { deDeTirageDe } from '../rangees';
import type { Catalogue } from './catalogue';

/** Dé de la table des Vents Tourbillonnants (LDB 46 l.183-190). */
export function deDesVents(cat: Catalogue): DeDeTable {
  return deDeTirageDe<typeof vents>(cat['vents-tourbillonnants.json']);
}
