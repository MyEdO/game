// Types de `construire.mjs` pour ses consommateurs TypeScript — même convention que `scripts/source/projetLivre.d.mts`. #6458
import type { PaquetLu } from '../../../src/hote/plateauxDesProjets';

export function lireLesPaquets(): PaquetLu[];
