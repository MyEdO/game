import { plageNaturelle, type DiceSpec } from '../../../engine/dice';
import { tableOuverte, type DeDeTable } from '../../../engine/tables';
import { garanti } from '../../../lib/garanti';
import { memoParIdentite } from '../../../lib/memoParIdentite';
import type * as tablesDEffets from '../defs/regles/tables';
import { deDeTirageDe, type RangeeDe } from '../rangees';
import { collectionDuCatalogue, entreeDe, type Catalogue, type EntreeDuDataset } from './catalogue';
import type { CatalogStake } from './enjeuDeCascade';
import { seulementNommee } from '../grammaire/valeurs/plages';

export type EffectTableRow = RangeeDe<typeof tablesDEffets>;
type EffectTable = EntreeDuDataset<'effectTables'>;
type RangeeNommee = { table: EffectTable; rangee: EffectTableRow & { id: string } };
type EffectTableLue = Omit<EffectTable, 'entries'> & { entries: (EffectTableRow & { min: number; max: number })[] };

/** La table telle qu'on la tire : sans les rangées seulement nommées. SWC 05 l.95, l.171-174 */
const projeterTable = (table: EffectTable): EffectTableLue => {
  const entries = table.borneHauteOuverte || table.borneBasseOuverte
    ? tableOuverte(table.entries)
    : table.entries.filter((rangee) => !seulementNommee(rangee)).map((rangee, i) => ({
      ...rangee,
      min: garanti(rangee.min, table.id, `borne basse de la rangée ${i + 1} de la table d’effets fermée`),
      max: garanti(rangee.max, table.id, `borne haute de la rangée ${i + 1} de la table d’effets fermée`),
    }));
  return { ...table, entries };
};

const tablesLues = memoParIdentite((_cat: Catalogue) => memoParIdentite(projeterTable));

/** Une table à rangées identifiées peut rendre la fiche Codex de chaque issue à la porte de jet. */
export function issueDeTable<R extends { id?: string }>({ entries, stake }: {
  entries: readonly R[];
  stake?: CatalogStake;
}): { entries: (R & { id: string })[]; stake: CatalogStake } | undefined {
  if (!stake || entries.length === 0 || !entries.every((r): r is R & { id: string } => r.id !== undefined)) return undefined;
  return { entries: [...entries], stake };
}

type Etapes = EntreeDuDataset<'generateurs'>['etapes'];
type TableTirable = Extract<Etapes[number]['tirage'], { sur: 'table' }>['table'];

/** Le dé et les rangées de la table que tire une étape de générateur ; `undefined` : absente de `cat`, ou non tirable
 *  (`issueDeTable`). LDB 04 l.93-101 */
export function tableDeLEtape({ type, id }: TableTirable, cat: Catalogue): { die: DiceSpec; entries: readonly { id: string }[] } | undefined {
  if (type === 'especesAleatoires') return entreeDe('especesAleatoires', id, cat);
  const table = entreeDe('effectTables', id, cat);
  const issue = table && issueDeTable(table);
  return table?.die && issue && { die: table.die, entries: issue.entries };
}

/** Le dé de l'étape `id` parmi `etapes`, que ses tables ont en commun (`defs/regles/generateurs.ts`) ; `undefined` : étape inconnue,
 *  ou sans table tirable. LDB 05 l.204-299 ; MyEdO/game#7489 */
export function deDeLEtape(etapes: Etapes, id: string, cat: Catalogue): DiceSpec | undefined {
  const tableDe = (etape: string) => {
    const tirage = etapes.find((e) => e.id === etape)?.tirage;
    const table = tirage && tirage.sur !== 'carrieres' ? (tirage.sur === 'table' ? tirage.table : Object.values(tirage.tables)[0]) : undefined;
    return table && tableDeLEtape(table, cat);
  };
  const tirage = etapes.find((e) => e.id === id)?.tirage;
  if (tirage?.sur !== 'carrieres') return tableDe(id)?.die;
  const espece = entreeDe('species', tableDe(tirage.etape.id)?.entries[0]?.id ?? '', cat);
  return espece && entreeDe('carrieresAleatoires', espece.refCareer?.id, cat)?.die;
}

/** Les fautes des dés `des` qu'un auteur impose à `gen`, chemin relatif à `des` : une étape que `gen` n'a pas, un dé que la
 *  table de son étape ne jette pas. MyEdO/game#7489 */
export function fautesDesDesImposes(gen: EntreeDuDataset<'generateurs'>, des: Readonly<Record<string, number>>, cat: Catalogue): { chemin: string[]; message: string }[] {
  return Object.entries(des).flatMap(([id, de]) => {
    const etape = gen.etapes.find((e) => e.id === id);
    if (!etape) return [{ chemin: [id], message: `« ${gen.label} » n’a pas d’étape « ${id} »` }];
    const die = deDeLEtape(gen.etapes, id, cat);
    if (!die) return [];
    const { min, max } = plageNaturelle(die);
    return de < min || de > max ? [{ chemin: [id], message: `étape « ${etape.label} » : dé ${de} hors de sa table (${min} à ${max})` }] : [];
  });
}

/** VDM 75 l.326 */
export function findEffectTableById(id: string, cat: Catalogue): EffectTableLue {
  const t = entreeDe('effectTables', id, cat);
  if (!t) throw new Error(`findEffectTableById : table d'effets « ${id} » introuvable (tables.json)`);
  return tablesLues(cat)(t);
}

/** La rangée `id` de la table `table`, tirée ou seulement nommée ; `undefined` : absente. */
export const rangeeNommee = (table: string, id: string, cat: Catalogue): EffectTableRow | undefined =>
  entreeDe('effectTables', table, cat)?.entries.find((r) => r.id === id);

/** Ce qui déplace un vortex à son Tableau de mouvements `id` : sa distance et son Test de trajectoire. VDM 10 l.78-82 */
export const deplacementDuVortex = ({ id }: { id: string }, cat: Catalogue): NonNullable<EffectTable['deplacement']> =>
  garanti(findEffectTableById(id, cat).deplacement, id, 'déplacement du Tableau de mouvements');

/** Le dé porté par la table d'effets du catalogue. */
export function effectTableDie(id: string, cat: Catalogue): DeDeTable {
  return deDeTirageDe<typeof tablesDEffets>(collectionDuCatalogue('effectTables', cat), id);
}

export const rangeesNommees = memoParIdentite((cat: Catalogue): readonly RangeeNommee[] =>
  collectionDuCatalogue('effectTables', cat).flatMap((table) =>
    table.entries.filter((rangee): rangee is typeof rangee & { id: string } => rangee.id !== undefined).map((rangee) => ({ table, rangee }))));

/** La rangée d'id `id`, quelle que soit sa table, des tables d'effets de `cat`, `undefined` sans elle. */
export const rangeeDUneTable = (id: string | undefined, cat: Catalogue): RangeeNommee['rangee'] | undefined => rangeesNommees(cat).find((r) => r.rangee.id === id)?.rangee;
