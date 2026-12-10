// Types de `projetLivre.mjs` pour ses consommateurs TypeScript — même convention que `adresses.d.mts`.
import type { CorpusForge } from './porteDuSource.mjs';
import type { PaquetLu } from '../../src/hote/plateauxDesProjets';

export function lireProjetLivre(rel: string, racine?: string, corpus?: CorpusForge): unknown;
export function lireLesPaquets(): PaquetLu[];
