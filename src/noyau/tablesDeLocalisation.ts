import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { locationLabel, type ShipRig } from '../engine/combat';
import { shipLocationLabel } from '../engine/shipCritical';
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
  ...Object.entries(cat['localisation.json']?.personnage.shapes ?? {}).map(([forme, rangees]): [string, TableStepDef] => {
    const rows = rangees.map((r) => ({ min: r.min, max: r.max, id: r.loc, label: locationLabel(r.loc, forme as BodyShape) }));
    return [`localisation-${forme}`, {
      label: t('step.localisation'),
      die: deDeLaTableTiree({ die: { n: 1, sides: 100 } }),
      rows,
      lines: (die) => [garanti(findTableEntry(rows, die).label, forme, 'Localisation')],
    }];
  }),
]));

const GREEMENTS: readonly ShipRig[] = ['avirons', 'voile', 'mixte'];
const TABLE_NAVALE_PAR_DEFAUT = 'navire';

/** L'id de la table de Localisation d'un bateau : sa table (`hull.locationTable`, la maritime à défaut) lue à la colonne
 *  de son gréement. MDG 13 l.573-582 ; MSRC 07 l.48-58 */
export const tableDeLocalisationDeNavire = (table: string | null | undefined, greement: ShipRig): string =>
  `localisation-${table ?? TABLE_NAVALE_PAR_DEFAUT}-${greement}`;

/** Les Localisations de bateau, une table tirable par livre et par gréement. MDG 13 l.573-582 ; MSRC 07 l.48-58 */
export const tablesDeLocalisationDeNavire = memoParIdentite((cat: Catalogue) => new Map<string, TableStepDef>(
  ([TABLE_NAVALE_PAR_DEFAUT, 'navire-fluvial'] as const).flatMap((id) => {
    const entries = cat['localisation.json']?.[id]?.entries;
    return entries ? GREEMENTS.map((greement): [string, TableStepDef] => {
      const rows = entries.map((r) => ({ min: r.min, max: r.max, id: r[greement], label: shipLocationLabel(r[greement]) }));
      return [tableDeLocalisationDeNavire(id, greement), {
        label: t('step.localisation'),
        die: deDeLaTableTiree({ die: { n: 1, sides: 100 } }),
        rows,
        lines: (die) => [garanti(findTableEntry(rows, die).label, id, 'Localisation de navire')],
      }];
    }) : [];
  }),
));

/** La table de Localisation de la forme `forme`, celle de l'humanoïde à défaut, comme `hitLocationByShape`. LDB 76 l.25 */
export const tableDeLocalisation = (forme: BodyShape, cat: Catalogue): string =>
  `localisation-${cat['localisation.json']?.personnage.shapes[forme] ? forme : 'humanoide'}`;

/** La Localisation de la rangée tirée `id`. */
export const localisationTiree = (id: string | undefined): HitLocation =>
  garanti(LOCALISATIONS_DE_COUP.find((l) => l === id), id ?? 'aucune rangée', 'Localisation tirée');

/** La Localisation que le dé `die` lit sur la table `tableId`. */
export const lieuTire = (tableId: string, die: number | undefined, cat: Catalogue): HitLocation =>
  localisationTiree(findTableEntry(garanti(tablesDeLocalisation(cat).get(tableId), tableId, 'table de Localisation').rows, garanti(die, tableId, 'dé de Localisation')).id);
