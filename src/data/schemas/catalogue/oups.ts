import type { DeDeTable } from '../../../engine/tables';
import { memoParIdentite } from '../../../lib/memoParIdentite';
import type * as tableauDesOups from '../defs/oups';
import { deDeTirageDe, type RangeeDe } from '../rangees';
import { collectionDuCatalogue, type Catalogue } from './catalogue';

type LigneDesOups = RangeeDe<typeof tableauDesOups>;
type BandeDesOups = Exclude<LigneDesOups, { kind: 'misfire' }>;
export type OupsKind = BandeDesOups['kind'];

/** LDB 14 l.21-30 */
export const oupsTable = memoParIdentite((cat: Catalogue): BandeDesOups[] =>
  collectionDuCatalogue('oups', cat).filter((e): e is BandeDesOups => e.kind !== 'misfire'));

/** LDB 14 l.34 */
export const oupsMisfire = (cat: Catalogue) =>
  collectionDuCatalogue('oups', cat).find((e) => e.kind === 'misfire')!;

/** Le dé du Tableau des Oups ! */
export const oupsDie = (cat: Catalogue): DeDeTable => deDeTirageDe<typeof tableauDesOups>(cat['oups.json']);
