// Types de `rendreDesarme.testkit.mjs` pour ses consommateurs TypeScript — même convention que `porteDuSource.d.mts`.

/** Les rendus (`cible → texte`) des générateurs de `GENERATORS` dont `scripts` sont les chemins relatifs à la racine du
 *  dépôt, joués ensemble par un seul enfant désarmé à la racine du dépôt. */
export function rendreDesarme(...scripts: string[]): Map<string, string>;
