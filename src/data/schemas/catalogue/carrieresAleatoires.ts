import { deDeLaTableTiree, type DeDeTable } from '../../../engine/tables';
import { garanti } from '../../../lib/garanti';
import { tableDeCarrieres as tableAvecPortion } from '../defs/carrieres-aleatoires';
import { collectionDuCatalogue, entreeDe, ouvertParSaRegle, type Catalogue, type EntreeDuDataset } from './catalogue';

type TableDeCarrieres = EntreeDuDataset<'carrieresAleatoires'>;
type DocumentDeCarrieres<K extends TableDeCarrieres['kind']> = Extract<TableDeCarrieres, { kind: K }>;
type CareerData = EntreeDuDataset<'careers'>;
type SpeciesData = EntreeDuDataset<'species'>;

/** LDB 05 l.214-299 */
export const colonneDeCarrieres = (id: string, cat: Catalogue): DocumentDeCarrieres<'colonne'> =>
  garanti(
    collectionDuCatalogue('carrieresAleatoires', cat)
      .find((d): d is DocumentDeCarrieres<'colonne'> => d.id === id && d.kind === 'colonne'),
    id,
    'colonne du Tableau des Classes et Carrières aléatoires',
  );

/** MDG 09 l.9 */
export const portionDeLaColonne = (colonne: string, cat: Catalogue) =>
  collectionDuCatalogue('carrieresAleatoires', cat).find((d) => d.kind === 'portion' && d.colonne === colonne);

/** MDG 09 l.9 */
export const porteurDuDeDeCarrieres = (d: TableDeCarrieres, cat: Catalogue) =>
  d.colonne !== undefined ? colonneDeCarrieres(d.colonne, cat) : d;

/** LDB 05 l.210-214 ; MDG 09 l.9 */
export function tableDeCarrieres(
  colonne: string,
  avecPortion: boolean,
  cat: Catalogue,
): { die: DeDeTable; entries: TableDeCarrieres['entries'] } {
  const base = colonneDeCarrieres(colonne, cat);
  const portion = avecPortion ? portionDeLaColonne(colonne, cat) : undefined;
  return { die: deDeLaTableTiree(base), entries: tableAvecPortion(base.entries, portion?.entries) };
}

const admiseAuTirage = (c: CareerData | undefined, sp: SpeciesData, cat: Catalogue): boolean =>
  c !== undefined && ouvertParSaRegle(c, cat) && c.races?.includes(sp.refChar) === true;

/** ADE I 07 l.9-23 ; Middenheim 09 l.57 ; AA 05 l.135-140 ; VDM 03 l.11 */
export function substitutionsDe(tiree: string, sp: SpeciesData, cat: Catalogue): string[] {
  return collectionDuCatalogue('careers', cat)
    .filter((c) => c.aLaPlaceDe?.id === tiree
      && (c.especesALaPlaceDe?.some((e) => e === sp.id) ?? true)
      && admiseAuTirage(c, sp, cat))
    .map((c) => c.id);
}

/** AA 02 l.109-128 ; VDM 03 l.17-31 */
export function varianteDe(tiree: string, sp: SpeciesData, cat: Catalogue): DocumentDeCarrieres<'variante'> | undefined {
  if (!colonneDeCarrieres(sp.refCareer, cat).tableauDuLdb) return undefined;
  return collectionDuCatalogue('carrieresAleatoires', cat)
    .find((d): d is DocumentDeCarrieres<'variante'> => d.kind === 'variante' && d.carriere === tiree);
}

/** AA 02 l.109-113 ; VDM 03 l.17-19 ; ADE I 07 l.9-23 */
export function offreDuJet(sp: SpeciesData, jet: { id: string; second?: { id: string } }, cat: Catalogue): string[] {
  const finale = jet.second && admiseAuTirage(entreeDe('careers', jet.second.id, cat), sp, cat) ? jet.second.id : jet.id;
  return [finale, ...substitutionsDe(finale, sp, cat)];
}

/** LDB 05 l.208-214 ; MDG 09 l.9 ; AA 02 l.109-128 ; VDM 03 l.17-31 */
export function carrieresTirables(sp: SpeciesData, avecPortion: boolean, cat: Catalogue): CareerData[] {
  const ids = new Set(tableDeCarrieres(sp.refCareer, avecPortion, cat).entries.flatMap(({ id }) => [
    ...offreDuJet(sp, { id }, cat),
    ...(varianteDe(id, sp, cat)?.entries ?? []).flatMap((second) => offreDuJet(sp, { id, second }, cat)),
  ]));
  return collectionDuCatalogue('careers', cat).filter((c) => ids.has(c.id));
}

/** LDB 05 l.208-214, l.314-316 ; MDG 09 l.9 */
export function careersForSpecies(sp: SpeciesData, ignoreRestrictions: boolean, cat: Catalogue): CareerData[] {
  const careers = collectionDuCatalogue('careers', cat);
  if (ignoreRestrictions) return careers.filter((c) => ouvertParSaRegle(c, cat));
  const ids = new Set([false, true].flatMap((avecPortion) => carrieresTirables(sp, avecPortion, cat).map((c) => c.id)));
  return careers.filter((c) => ids.has(c.id));
}
