import type { DeDeTable } from '../../../engine/tables';
import { memoParIdentite } from '../../../lib/memoParIdentite';
import type * as tableauDesOups from '../defs/oups';
import { datasetDe } from '../datasets';
import { deDeTirageDe, type RangeeDe } from '../rangees';
import type { TableauDeMaladresse } from '../../../engine/oups';
import { collectionDuCatalogue, entreeDe, type Catalogue } from './catalogue';

type LigneDesOups = RangeeDe<typeof tableauDesOups>;
type BandeDesOups = Exclude<LigneDesOups, { kind: 'misfire' }>;
export type OupsKind = BandeDesOups['kind'];

/** LDB 14 l.21-30 */
export const oupsTable = memoParIdentite((cat: Catalogue): BandeDesOups[] =>
  collectionDuCatalogue('oups', cat).filter((e): e is BandeDesOups => e.kind !== 'misfire'));

/** LDB 14 l.34 */
export const oupsMisfire = (cat: Catalogue) =>
  collectionDuCatalogue('oups', cat).find((e) => e.kind === 'misfire')!;

/** Le document du Tableau des Oups ! */
export const documentDesOups = (cat: Catalogue) => datasetDe<typeof tableauDesOups>(cat['oups.json']);

/** Ce qui fait l'Incident de Tir du cœur. LDB 14 l.34 ; CRB 036 l.102 */
export const incidentDeTirDuCoeur = (cat: Catalogue) => documentDesOups(cat).incidentDeTir;

/** La table de l'Incident de Tir que nomme `tableau`, d'une Qualité d'arme ou du cœur ; absente quand le jet de la
 *  Maladresse le résout. CRB 036 l.108-113 ; DPG 27 l.13-18 */
export const tableDIncidentDeTir = (cat: Catalogue, tableau: TableauDeMaladresse = 'incidentDeTir') => {
  const [, qualite] = tableau.split(':');
  return (qualite === undefined ? incidentDeTirDuCoeur(cat) : entreeDe('qualities', qualite, cat)?.capabilities?.incidentDeTir)?.table;
};

/** Le dé du Tableau des Oups ! */
export const oupsDie = (cat: Catalogue): DeDeTable => deDeTirageDe<typeof tableauDesOups>(cat['oups.json']);
