import { formatDice } from '../../../engine/dice';
import type { DeDeTable } from '../../../engine/tables';
import { garanti } from '../../../lib/garanti';
import type * as incidentsDeSalve from '../defs/artillery-misfire';
import { deDeTirageDe } from '../rangees';
import type { Catalogue } from './catalogue';

const FICHIER_DE_SALVE = 'artillery-misfire.json' satisfies typeof incidentsDeSalve.file;

export function deDeSalve(de: DeDeTable): DeDeTable {
  if (de.n !== 1) throw new Error(`artillery-misfire.die exige un dé unique : ${formatDice(de)}`);
  return de;
}

/** AA 10 l.264, l.270-277. */
export function artilleryMisfireDie(cat: Catalogue): DeDeTable {
  const table = garanti(cat[FICHIER_DE_SALVE], FICHIER_DE_SALVE, 'table des incidents de tir par salve');
  return deDeSalve(deDeTirageDe<typeof incidentsDeSalve>(table));
}
