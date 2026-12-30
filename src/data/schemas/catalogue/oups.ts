import type { DeDeTable } from '../../../engine/tables';
import { memoParIdentite } from '../../../lib/memoParIdentite';
import type * as tableauDesOups from '../defs/combat/oups';
import { datasetDe } from '../datasets';
import { deDeTirageDe, type RangeeDe } from '../rangees';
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

/** La table de l'Incident de Tir du cœur ; absente quand le jet de la Maladresse le résout. CRB 036 l.108-113 */
export const tableDIncidentDeTir = (cat: Catalogue) => incidentDeTirDuCoeur(cat).table;

/** Une table de l'Incident de Tir : celle du cœur, ou celle des ratés d'une arme ou d'une munition, par son id. DPG 30 l.161-167 ; LRCC 21 l.137-203 */
export type TableDIncident = 'incidentDeTir' | `incidentDeTir:${string}`;

/** Les ratés propres à la possession `id` et la table où ils se tirent ; `undefined` : l'Incident de Tir du cœur. DPG 30 l.159-167 ; LRCC 21 l.137-203 */
export function ratesPropresDe(id: string | undefined, cat: Catalogue) {
  const incident = entreeDe('trappings', id, cat)?.incidentDeTir;
  return incident && { ...incident, tableau: `incidentDeTir:${id!}` as const };
}

type TableDeRates = NonNullable<ReturnType<typeof ratesPropresDe>>['table'];
/** Chaque table de l'Incident de Tir du catalogue, celle du cœur devant. CRB 036 l.108-113 ; DPG 30 l.161-167 */
export const tablesDIncidentDeTir = memoParIdentite((cat: Catalogue): ReadonlyMap<TableDIncident, TableDeRates> => {
  const duCoeur = cat['oups.json'] && tableDIncidentDeTir(cat);
  return new Map<TableDIncident, TableDeRates>([
    ...(duCoeur ? [['incidentDeTir', duCoeur] as const] : []),
    ...(cat['trappings.json'] ? collectionDuCatalogue('trappings', cat) : []).flatMap(({ id }) => {
      const incident = ratesPropresDe(id, cat);
      return incident ? [[incident.tableau, incident.table] as const] : [];
    }),
  ]);
});

/** Le dé du Tableau des Oups ! */
export const oupsDie = (cat: Catalogue): DeDeTable => deDeTirageDe<typeof tableauDesOups>(cat['oups.json']);
