// Types de `rendreDesarme.testkit.mjs` pour ses consommateurs TypeScript — même convention que `porteDuSource.d.mts`.

/** Les rendus réunis (`cible → texte`) des générateurs de `GENERATORS` dont `scripts` sont les chemins relatifs à la
 *  racine du dépôt, joués par UN enfant désarmé à la racine du dépôt. */
export function rendreDesarme(...scripts: string[]): Map<string, string>;
