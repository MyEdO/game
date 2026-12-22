import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { locationLabel } from '../engine/combat';
import { deDeLaTableTiree, findTableEntry } from '../engine/tables';
import type { BodyShape } from '../engine/types';
import { t } from '../i18n';
import { garanti } from '../lib/garanti';
import { memoParIdentite } from '../lib/memoParIdentite';
import type { TableStepDef } from './cascade';

/** Les tables de Localisation par forme du corps (`localisation.json`), tirées au d100. LDB 13 l.137 ; LDB 76 l.25 ;
 *  LDB 20 l.176 */
export const tablesDeLocalisation = memoParIdentite((cat: Catalogue) => new Map<string, TableStepDef>(
  Object.entries(cat['localisation.json']?.personnage.shapes ?? {}).map(([forme, rangees]) => {
    const rows = rangees.map((r) => ({ min: r.min, max: r.max, id: r.loc, label: locationLabel(r.loc, forme as BodyShape) }));
    return [`localisation-${forme}`, {
      label: t('step.localisation'),
      die: deDeLaTableTiree({ die: { n: 1, sides: 100 } }),
      rows,
      lines: (die) => [garanti(findTableEntry(rows, die).label, forme, 'Localisation')],
    }];
  }),
));

/** La table de Localisation de la forme `forme`, celle de l'humanoïde à défaut, comme `hitLocationByShape`. LDB 76 l.25 */
export const tableDeLocalisation = (forme: BodyShape, cat: Catalogue): string =>
  `localisation-${cat['localisation.json']?.personnage.shapes[forme] ? forme : 'humanoide'}`;
