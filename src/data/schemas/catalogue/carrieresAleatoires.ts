import { deDeLaTableTiree, type DeDeTable } from '../../../engine/tables';
import { garanti } from '../../../lib/garanti';
import { memoParIdentite } from '../../../lib/memoParIdentite';
import { tableDeCarrieres as tableAvecPortion } from '../defs/personnages/carrieres-aleatoires';
import {
  coeurDeLaPartie, coeurDeLEntree, collectionDuCatalogue, entreeDe, entreeDeLEdition, estPropose, ouvertParSaRegle, regleActive, type Catalogue, type EntreeDuDataset,
} from './catalogue';

type TableDeCarrieres = EntreeDuDataset<'carrieresAleatoires'>;
type DocumentDeCarrieres<K extends TableDeCarrieres['kind']> = Extract<TableDeCarrieres, { kind: K }>;
type CareerData = EntreeDuDataset<'careers'>;
type SpeciesData = EntreeDuDataset<'species'>;

/** La colonne `id` ; lève hors du Tableau, et pour une espèce sans colonne (`horsDeLaCreation`). LDB 05 l.214-299 */
export const colonneDeCarrieres = (id: string | undefined, cat: Catalogue): DocumentDeCarrieres<'colonne'> =>
  garanti(
    collectionDuCatalogue('carrieresAleatoires', cat)
      .find((d): d is DocumentDeCarrieres<'colonne'> => d.id === id && d.kind === 'colonne'),
    id ?? 'aucune',
    'colonne du Tableau des Classes et Carrières aléatoires',
  );

/** MDG 39 l.9 */
export const portionDeLaColonne = (colonne: string | undefined, cat: Catalogue) =>
  collectionDuCatalogue('carrieresAleatoires', cat).find((d) => d.kind === 'portion' && colonne !== undefined && d.colonne?.id === colonne && estPropose(d, cat));

/** MDG 39 l.9 */
export const porteurDuDeDeCarrieres = (d: TableDeCarrieres, cat: Catalogue) =>
  d.colonne !== undefined ? colonneDeCarrieres(d.colonne.id, cat) : d;

/** Les rangées `entries` dont la carrière, sous l'édition de la partie, se propose (`estPropose`), renumérotées de 1 à leur
 *  total ; toutes, telles quelles, sans livre écarté. #4919 */
function rangeesProposees(entries: TableDeCarrieres['entries'], cat: Catalogue): TableDeCarrieres['entries'] {
  if (!cat.composition.livresEcartes?.length) return entries;
  let total = 0;
  return entries.flatMap((r) => {
    const jouee = entreeDe('careers', carriereSousLEdition(r.id, cat), cat);
    if (!jouee || !estPropose(jouee, cat)) return [];
    const min = total + 1;
    total += r.max - r.min + 1;
    return [{ ...r, min, max: total }];
  });
}

/** LDB 05 l.210-214 ; MDG 39 l.9 */
export function tableDeCarrieres(
  colonne: string | undefined,
  avecPortion: boolean,
  cat: Catalogue,
): { die: DeDeTable; entries: TableDeCarrieres['entries'] } {
  const base = colonneDeCarrieres(colonne, cat);
  const portion = avecPortion ? portionDeLaColonne(colonne, cat) : undefined;
  const entieres = tableAvecPortion(base.entries, portion?.entries);
  const entries = rangeesProposees(entieres, cat);
  return { die: deDeLaTableTiree(entries.length === entieres.length ? base : { die: { n: 1, sides: entries[entries.length - 1]?.max ?? 1 } }), entries };
}

/** La carrière `c` est-elle offerte sous `cat` : ouverte par sa règle (`ouvertParSaRegle`), et de l'édition de la
 *  partie (`entreeDeLEdition`) ou sous la règle `carrieres-crb`. #1816 ; #4898 ; #7066 */
export const carriereOfferte = (c: CareerData, cat: Catalogue): boolean =>
  ouvertParSaRegle(c, cat)
  && (entreeDeLEdition(c, collectionDuCatalogue('careers', cat), coeurDeLaPartie(cat), cat) || !!regleActive('carrieres-crb', cat));

/** Les carrières qui se prennent à la place d'une autre (`aLaPlaceDe`), dans l'ordre du catalogue, par l'id de celle-ci. */
const remplacantes = memoParIdentite((cat: Catalogue): ReadonlyMap<string, readonly CareerData[]> => {
  const parId = new Map<string, CareerData[]>();
  for (const c of collectionDuCatalogue('careers', cat)) {
    if (c.aLaPlaceDe) parId.set(c.aLaPlaceDe.id, [...(parId.get(c.aLaPlaceDe.id) ?? []), c]);
  }
  return parId;
});

/** La carrière `id` sous l'édition de `cat` : elle-même si elle est offerte (`carriereOfferte`), sinon la carrière offerte qui se
 *  prend à sa place (`aLaPlaceDe`) et dont l'édition (`coeurDeLEntree`) est le cœur de la partie, sinon aucune.
 *  CRB 013 l.9-13 ; #1816 */
function sousLEdition(id: string, cat: Catalogue): string[] {
  const c = entreeDe('careers', id, cat);
  if (c && carriereOfferte(c, cat)) return [id];
  const coeur = coeurDeLaPartie(cat);
  const jumelle = remplacantes(cat).get(id)
    ?.find((x) => carriereOfferte(x, cat) && coeurDeLEntree(x, cat) === coeur);
  return jumelle ? [jumelle.id] : [];
}

/** La carrière que joue, sous l'édition de `cat`, une carrière nommée par une donnée (profil de compagnie, plan de
 *  carrière) : elle-même ou sa jumelle (`sousLEdition`), aucune sinon. CRB 013 l.9-13 ; #1816 */
export const carriereSousLEdition = (id: string, cat: Catalogue): string | undefined => sousLEdition(id, cat)[0];

type EntreeARaces = CareerData | EntreeDuDataset<'gods'> | EntreeDuDataset<'talents'> | EntreeDuDataset<'skills'> | NonNullable<EntreeDuDataset<'skills'>['specs']>[number] | NonNullable<EntreeDuDataset<'talents'>['specs']>[number];

/** Les `races` de `e` nomment-elles celle de l'espèce `sp` ? */
const nommeLaRace = (e: EntreeARaces, sp: SpeciesData): boolean => e.races?.some((race) => race === sp.refChar.id) ?? false;

/** Le Talent, la Compétence, la Spécialisation ou le dieu `e` est-il réservé à d'autres races que celle de l'espèce `speciesId` : sans `races`, ou
 *  pour un porteur sans espèce au catalogue, jamais. DPG 21 l.5, l.37 */
export function fermeeALaRace(e: EntreeARaces | undefined, speciesId: string | undefined, cat: Catalogue): boolean {
  const sp = entreeDe('species', speciesId, cat);
  return e?.races !== undefined && sp !== undefined && !nommeLaRace(e, sp);
}

/** La carrière `c` se tire-t-elle pour `sp` : proposée (`estPropose`), ouverte par sa règle, sa race dans ses `races`, et une carrière sous
 *  l'édition de la partie (`carriereSousLEdition`), elle-même ou sa jumelle. CRB 013 l.9-13 ; #1816 */
const admiseAuTirage = (c: CareerData | undefined, sp: SpeciesData, cat: Catalogue): boolean =>
  c !== undefined && estPropose(c, cat) && ouvertParSaRegle(c, cat) && nommeLaRace(c, sp) && carriereSousLEdition(c.id, cat) !== undefined;

/** Les carrières admises au tirage (`admiseAuTirage`) à la place de `tiree`, et celles qu'y offre la colonne de l'espèce
 *  (`auChoix`), sous l'édition de la partie. ADE I 40 l.9-23 ; MCLB 54 l.11 ; AA 24 l.23-28 ; VDM 14 l.11 ; #1816 ;
 *  Lustria 82 l.374-384 ; Lustria 67 l.64, l.75 */
export function substitutionsDe(tiree: string, sp: SpeciesData, cat: Catalogue): string[] {
  const offertes = ((sp.refCareer && colonneDeCarrieres(sp.refCareer.id, cat).auChoix) ?? []).flatMap((choix) => {
    const c = choix.tiree.id === tiree ? entreeDe('careers', choix.offerte.id, cat) : undefined;
    return c && estPropose(c, cat) && ouvertParSaRegle(c, cat) && carriereSousLEdition(c.id, cat) !== undefined ? [c.id] : [];
  });
  return [...offertes, ...(remplacantes(cat).get(tiree) ?? [])
    .filter((c) => (c.especesALaPlaceDe?.some((e) => e === sp.id) ?? true)
      && admiseAuTirage(c, sp, cat))
    .map((c) => c.id)];
}

/** AA 10 l.5-24 ; VDM 14 l.17-31 */
export function varianteDe(tiree: string, sp: SpeciesData, cat: Catalogue): DocumentDeCarrieres<'variante'> | undefined {
  if (!colonneDeCarrieres(sp.refCareer?.id, cat).tableauDuLdb) return undefined;
  return collectionDuCatalogue('carrieresAleatoires', cat)
    .find((d): d is DocumentDeCarrieres<'variante'> => d.kind === 'variante' && d.carriere?.id === tiree && estPropose(d, cat));
}

/** La carrière tirée par `jet`, puis ses substitutions et celles de la carrière du premier lancer, chacune sous l'édition
 *  de la partie (`sousLEdition`). AA 10 l.5-9 ; VDM 14 l.17-19 ; ADE I 40 l.9-23 ; CRB 013 l.9-13 ; DPG 20 l.739, l.834 */
export function offreDuJet(sp: SpeciesData, jet: { id: string; second?: { id: string } }, cat: Catalogue): string[] {
  const finale = jet.second && admiseAuTirage(entreeDe('careers', jet.second.id, cat), sp, cat) ? jet.second.id : jet.id;
  return [...new Set([finale, ...[finale, jet.id].flatMap((id) => substitutionsDe(id, sp, cat))].flatMap((id) => sousLEdition(id, cat)))];
}

/** Les carrières que tire `sp` ; aucune sans colonne (`horsDeLaCreation`). LDB 05 l.208-214 ; MDG 39 l.9 ; AA 10 l.5-24 ;
 *  VDM 14 l.17-31 */
export function carrieresTirables(sp: SpeciesData, avecPortion: boolean, cat: Catalogue): CareerData[] {
  if (sp.refCareer === undefined) return [];
  const ids = new Set(tableDeCarrieres(sp.refCareer.id, avecPortion, cat).entries.flatMap(({ id }) => [
    ...offreDuJet(sp, { id }, cat),
    ...(varianteDe(id, sp, cat)?.entries ?? []).flatMap((second) => offreDuJet(sp, { id, second }, cat)),
  ]));
  return collectionDuCatalogue('careers', cat).filter((c) => ids.has(c.id));
}

/** Les carrières de la table de `sp`, avec ou sans le remplacement de sa portion (`carrieresTirables`), et celles du
 *  catalogue qui lui sont ouvertes (`ouverteSelon`), mémoïsées par
 *  identité du catalogue puis par les champs de l'espèce que lit `carrieresTirables`, les mêmes sous chaque modèle de
 *  progression (`especeDuModele`). */
const tablesDuCatalogue = memoParIdentite((_cat: Catalogue) => new Map<string, { table: ReadonlySet<string>; ouvertes: readonly CareerData[] }>());
function surLaTable(sp: SpeciesData, cat: Catalogue): { table: ReadonlySet<string>; ouvertes: readonly CareerData[] } {
  const tables = tablesDuCatalogue(cat);
  const cle = `${sp.id}|${sp.refCareer?.id}|${sp.refChar.id}`;
  let lue = tables.get(cle);
  if (!lue) {
    const table = new Set([false, true].flatMap((avecPortion) => carrieresTirables(sp, avecPortion, cat).map((c) => c.id)));
    lue = { table, ouvertes: collectionDuCatalogue('careers', cat).filter((c) => ouverteSelon(c, sp, table, cat)) };
    tables.set(cle, lue);
  }
  return lue;
}

const ouverteSelon = (c: CareerData, sp: SpeciesData, table: ReadonlySet<string>, cat: Catalogue): boolean =>
  carriereOfferte(c, cat) && (nommeLaRace(c, sp) || table.has(c.id));

/** La carrière `c` est-elle ouverte au choix de l'espèce `sp` : offerte (`carriereOfferte`), et sa race dans ses `races`, ou
 *  sur la table de l'espèce (`surLaTable`). LDB 05 l.208, l.310-312 ; CRB 013 l.7 ; CRB 048 l.72 ; CRB 102 l.19 */
export const carriereOuverteA = (c: CareerData, sp: SpeciesData, cat: Catalogue): boolean => ouverteSelon(c, sp, surLaTable(sp, cat).table, cat);

/** Les carrières ouvertes au choix de `sp` (`carriereOuverteA`), aucune sans espèce ; toutes les carrières offertes
 *  (`carriereOfferte`) si `ignoreRestrictions`, espèce ou non, sauf celles que leurs `races` réservent à des races
 *  sans espèce ou aux espèces `horsDeLaCreation`. Une espèce `horsDeLaCreation` garde ses restrictions. LDB 05 l.208, l.310-316 ; CRB 013 l.7 ; ADE3 72 */
export function careersForSpecies(sp: SpeciesData | undefined, ignoreRestrictions: boolean, cat: Catalogue): CareerData[] {
  if (ignoreRestrictions && !sp?.horsDeLaCreation) {
    const deLaCreation = new Set<string | undefined>(collectionDuCatalogue('species', cat).flatMap((e) => (e.horsDeLaCreation ? [] : [e.refChar.id])));
    return collectionDuCatalogue('careers', cat).filter((c) => carriereOfferte(c, cat) && (c.races?.some((race) => deLaCreation.has(race)) ?? true));
  }
  return sp ? [...surLaTable(sp, cat).ouvertes] : [];
}
