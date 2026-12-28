import { formatDice } from '../../../engine/dice';
import type { DeDeTable } from '../../../engine/tables';
import type * as incidentsDeSalve from '../defs/combat/artillery-misfire';
import { deDeTirageDe } from '../rangees';
import type { Catalogue } from './catalogue';

/** AA 10 l.264, l.270-277. */
export function artilleryMisfireDie(cat: Catalogue): DeDeTable {
  const table = cat['artillery-misfire.json'];
  if (!table) throw new Error('Table des incidents de tir par salve absente du catalogue : artillery-misfire.json');
  const de = deDeTirageDe<typeof incidentsDeSalve>(table);
  if (de.n !== 1) throw new Error(`artillery-misfire.die exige un dé unique : ${formatDice(de)}`);
  return de;
}
