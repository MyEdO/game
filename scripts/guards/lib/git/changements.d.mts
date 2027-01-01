import type { Depot } from '../gitPorte.mjs';

/** Ce qui change de `avant` à `apres` (une ref, `INDEX` ou `SUIVI`) : ses renommages, chemin d'avant ↦ chemin d'après. */
export function ceQuiChange(depot: Depot, avant: string, apres: string): { renommages(pathspecs?: readonly string[]): Map<string, string> };
