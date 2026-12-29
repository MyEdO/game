import { collectionDuCatalogue, type Catalogue, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import { refLabel } from '../data/schemas/catalogue/libelles';
import type { coteDeCoqueSchema } from '../data/schemas/grammaire/localisation';
import type { z } from 'zod';
import { locationLabel, type ShipRig } from '../engine/combat';
import { formeDeLocalisation } from '../engine/localisationDuCoup';
import { deDeLaTableTiree, findTableEntry } from '../engine/tables';
import { LOCALISATIONS_DE_COUP } from '../engine/localisations';
import type { BodyShape, HitLocation } from '../engine/types';
import { t } from '../i18n';
import { garanti } from '../lib/garanti';
import { memoParIdentite } from '../lib/memoParIdentite';
import type { TableStepDef } from './cascade';

/** La table d'une jambe tirée. LDB 14 l.29 ; CRB 037 l.45 */
export const TABLE_DE_LA_JAMBE = 'localisation-jambe';

/** La table d'un membre tiré, par ce que nomme la règle qui l'impose. CRB 037 l.45 ; DSLF 090 l.11, l.31 */
export const TABLES_DE_MEMBRE = { jambe: TABLE_DE_LA_JAMBE, membre: 'localisation-membre' } as const;

/** Une Localisation tirée parmi `lieux`, à dé d'autant de faces. */
const tableDesLieux = (lieux: readonly HitLocation[]): TableStepDef => {
  const rows = lieux.map((loc, i) => ({ min: i + 1, max: i + 1, id: loc, label: locationLabel(loc) }));
  return { label: t('step.localisation'), die: deDeLaTableTiree({ die: { n: 1, sides: lieux.length } }), rows, lines: (die) => [garanti(findTableEntry(rows, die).label, 'membre', 'Localisation')] };
};

/** Les tables de Localisation par forme du corps (`localisation.json`), tirées au d100. LDB 13 l.137 ; LDB 76 l.25 ;
 *  LDB 20 l.176 */
export const tablesDeLocalisation = memoParIdentite((cat: Catalogue) => new Map<string, TableStepDef>([
  [TABLES_DE_MEMBRE.jambe, tableDesLieux(['jambeG', 'jambeD'])],
  [TABLES_DE_MEMBRE.membre, tableDesLieux(['brasG', 'brasD', 'jambeG', 'jambeD'])],
  ...Object.entries(cat['localisation.json']?.shapes ?? {}).map(([forme, rangees]): [string, TableStepDef] => {
    const rows = rangees.map((r) => ({ min: r.min, max: r.max, id: r.localisation, label: locationLabel(r.localisation, forme as BodyShape) }));
    return [`localisation-${forme}`, {
      label: t('step.localisation'),
      die: deDeLaTableTiree({ die: { n: 1, sides: 100 } }),
      rows,
      lines: (die) => [garanti(findTableEntry(rows, die).label, forme, 'Localisation')],
    }];
  }),
]));

/** L'id tirable de la colonne `colonne` de la table de coque `table`. */
const idDeLaColonne = (table: string, colonne: string): string => `localisation-${table}-${colonne}`;

/** L'id tirable de la localisation d'un coup sur une coque : sa table, à la colonne de son gréement ou du côté `cote` de
 *  l'attaque ; `undefined` sans tirage, ou sans colonne à lire. MDG 13 l.571-580 ; MSRC 07 l.48-58 ; EER 014 l.49-58 */
export function tableDeLocalisationDeNavire(
  table: EntreeDuDataset<'tablesDeCoque'> | undefined, greement: ShipRig | null, cote: z.output<typeof coteDeCoqueSchema> = 'cote',
): string | undefined {
  if (!table?.tirage) return undefined;
  const colonne = { aucun: 'localisation', propulsion: greement, cote }[table.tirage.selon];
  return colonne ? idDeLaColonne(table.id, colonne) : undefined;
}

/** Les localisations de coque, une table tirable par table et par colonne. MDG 13 l.571-580 ; MSRC 07 l.48-58 ; EER 014 l.53-58 */
export const tablesDeLocalisationDeNavire = memoParIdentite((cat: Catalogue) => {
  const tables = new Map<string, TableStepDef>();
  for (const { id: table, tirage } of collectionDuCatalogue('tablesDeCoque', cat)) {
    const colonnes = new Map<string, { min: number; max: number; id: string; label: string }[]>();
    for (const { min, max, ...lieux } of tirage?.entries ?? []) {
      for (const [colonne, lieu] of Object.entries(lieux)) {
        const rangee = { min, max, id: lieu.id, label: refLabel('localisationsDeCoque', lieu, undefined, cat) };
        colonnes.set(colonne, [...(colonnes.get(colonne) ?? []), rangee]);
      }
    }
    for (const [colonne, rows] of colonnes) {
      tables.set(idDeLaColonne(table, colonne), {
        label: t('step.localisation'),
        die: deDeLaTableTiree({ die: { n: 1, sides: 100 } }),
        rows,
        lines: (die) => [findTableEntry(rows, die).label],
      });
    }
  }
  return tables;
});

/** La table de Localisation d'un corps de forme `forme` (`formeDeLocalisation`). LDB 76 l.25 */
export const tableDeLocalisation = (forme: BodyShape, cat: Catalogue): string =>
  `localisation-${formeDeLocalisation(forme, cat)}`;

/** La Localisation de la rangée tirée `id`. */
export const localisationTiree = (id: string | undefined): HitLocation =>
  garanti(LOCALISATIONS_DE_COUP.find((l) => l === id), id ?? 'aucune rangée', 'Localisation tirée');

/** La Localisation que le dé `die` lit sur la table `tableId`. */
export const lieuTire = (tableId: string, die: number | undefined, cat: Catalogue): HitLocation =>
  localisationTiree(findTableEntry(garanti(tablesDeLocalisation(cat).get(tableId), tableId, 'table de Localisation').rows, garanti(die, tableId, 'dé de Localisation')).id);
