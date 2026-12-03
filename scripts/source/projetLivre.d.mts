// Types de `projetLivre.mjs` pour ses consommateurs TypeScript — même convention que `adresses.d.mts`.
import type { CorpusForge } from './porteDuSource.mjs';

export function lireProjetLivre(rel: string, racine?: string, corpus?: CorpusForge): unknown;
