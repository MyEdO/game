import type { Depot } from '../gitPorte.mjs';

/** La base commune de `a` et `b` (`merge-base`), `null` sans elle ; avec plusieurs `b`, celle de `a` et de leur fusion. */
export function baseCommune(depot: Depot, a: string, ...b: string[]): string | null;
/** Les meilleurs ancêtres communs de tous les `commits` (`merge-base --all --octopus`), aucun sans eux. */
export function basesCommunes(depot: Depot, commits: readonly string[]): string[];
/** Le sha du commit `ref`, `null` s'il est absent. */
export function shaDe(depot: Depot, ref: string, opts?: { court?: boolean }): string | null;
/** Les commits d'une plage, du plus ancien au plus récent. */
export function journalDe(depot: Depot, revisions: readonly string[], opts?: { depuis?: string }): { sha: string; date: string; message: string }[] | null;
/** Les commits de `tete` absents de `amont` (`git cherry`). */
export function ceriseDe(depot: Depot, amont: string, tete: string): { signe: '+' | '-'; sha: string }[];
