import { collectionDuCatalogue, entreeDeLaCollection, type Catalogue, type EntreeDuDataset } from './catalogue';
import { garanti } from '../../../lib/garanti';
import { memoParIdentite } from '../../../lib/memoParIdentite';
import { deDeLaTableTiree, type DeDeTable } from '../../../engine/tables';

type DocumentDeCritiques = EntreeDuDataset<'critiquesDeCoque'>;

export type ShipCritEntry = DocumentDeCritiques['entries'][number];
/** Ce qu'un Critique de coque (`crewHit`) ou un Problème de véhicule (`victimes`) fait à ceux que la coque porte : QUI
 *  encaisse (`crewTarget`), des ops certaines (`ops`) et une épreuve (`test`). MDG 13 l.763 ; MSRC 07 l.78-94 ; SWC 05 l.95 */
export type ShipCrewHit = NonNullable<ShipCritEntry['crewHit']>;
export type CrewTarget = ShipCrewHit['crewTarget'];

/** Table de hauteur de chute (« Tomber du gréement », `MDG 13 l.684-688`) — la cible de l'op `fall`
 *  (`{ hauteurM: { table } }`) ; ses bandes lisent la hauteur PAR CLÉ de station (`stations.json`). */
type FallHeightTable = NonNullable<EntreeDuDataset<'tablesDeCoque'>['tablesDeChute']>[number];

/** Les Critiques d'une localisation de coque, son dé et les fourchettes de ses rangées quand ils se tirent. */
export interface ShipCritTable {
  document: DocumentDeCritiques;
  tirage: { die: DeDeTable; rows: readonly (ShipCritEntry & { min: number; max: number })[] } | null;
}

/** Les documents de Critiques de coque. MDG 13 l.694-766 ; MSRC 07 l.72-94 */
export const documentsDeCritiques = memoParIdentite((cat: Catalogue): readonly ShipCritTable[] =>
  collectionDuCatalogue('critiquesDeCoque', cat).map((document) => ({
    document,
    tirage: document.die ? {
      die: deDeLaTableTiree({ die: document.die }),
      rows: document.entries.map((r) => ({ ...r, min: garanti(r.min, r.id, 'borne basse'), max: garanti(r.max, r.id, 'borne haute') })),
    } : null,
  })));

/** Les Critiques de la table de coque `table` à la localisation `localisation`. */
export const critiquesDeLaTable = (table: string, localisation: string, cat: Catalogue): ShipCritTable | undefined =>
  documentsDeCritiques(cat).find(({ document }) => document.localisation.id === localisation && document.tables.some((id) => id === table));

/** Les rangées de Critique de coque, chacune à son document. */
export const rangeesDeCritiqueDeCoque = memoParIdentite((cat: Catalogue): readonly { document: DocumentDeCritiques; rangee: ShipCritEntry }[] =>
  collectionDuCatalogue('critiquesDeCoque', cat).flatMap((document) => document.entries.map((rangee) => ({ document, rangee }))));

/** MDG 13 l.678-688 */
export const findFallTable = (id: string, cat: Catalogue): FallHeightTable | undefined =>
  entreeDeLaCollection(collectionDuCatalogue('tablesDeCoque', cat).flatMap((table) => table.tablesDeChute ?? []), id, cat);
