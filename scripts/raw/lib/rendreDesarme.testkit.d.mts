// Types de `rendreDesarme.testkit.mjs` pour ses consommateurs TypeScript — même convention que `porteDuSource.d.mts`.

/** Le rendu (`cible → texte`) du générateur de `GENERATORS` dont `script` est le chemin relatif à la racine du dépôt,
 *  joué par un enfant désarmé à la racine du dépôt. */
export function rendreDesarme(...scripts: string[]): Map<string, string>;
