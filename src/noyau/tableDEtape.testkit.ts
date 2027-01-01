import { tablesPosees } from './tablesPosees';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';

/** TOUS les ids tirables à cet instant — écrits au code + familles, sans doublon. */
export function tableStepIds(cat: Catalogue = catalogueDuProcessus()): string[] {
  const { tablesTirables, famillesTirables } = tablesPosees();
  return [...new Set([...Object.keys(tablesTirables), ...famillesTirables.flatMap((f) => [...f(cat).keys()])])];
}
