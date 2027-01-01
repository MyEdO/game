import type { Depot } from '../gitPorte.mjs';

/** La valeur de l'attribut `nom` sur `chemin` (`check-attr`), `null` si git ne répond pas. */
export function attributDe(depot: Depot, chemin: string, nom: string): string | null;
/** Les fichiers que l'image `arbre` (une ref, `INDEX`, `SUIVI` ou `TRAVAIL`) porte sous `dossiers`, chemins POSIX. */
export function listerImage(depot: Depot, arbre: string, ...dossiers: string[]): string[];
/** Les fichiers ignorés de l'arbre de travail que couvrent les pathspecs, chemins POSIX. */
export function fichiersIgnoresDe(depot: Depot, ...pathspecs: string[]): string[];

/** Le texte de chaque chemin de `rels` dans l'image `arbre` (une ref ou `INDEX`), `null` s'il y est absent. */
export function lireEnLot(depot: Depot, arbre: string, rels: readonly string[]): Map<string, string | null>;

/** Une entrée d'image (`entreesDe`) : mode et sha du blob. */
export type EntreeDImage = { mode: string; sha: string };
/** La valeur de l'attribut `nom` sur chacun des `chemins` (`check-attr --stdin`). */
export function attributsDe(depot: Depot, chemins: readonly string[], nom: string): Map<string, string>;
/** Les entrées de `chemins` dans l'image `arbre` (une ref, ou `INDEX`). */
export function entreesDe(depot: Depot, arbre: string, chemins: readonly string[], opts?: { index?: string | null }): Map<string, EntreeDImage>;
/** Le dernier commit de `de..vers` qui ajoute `chemin`, `null` sans lui. */
export function ajoutDe(depot: Depot, de: string, vers: string, chemin: string): string | null;
/** Le contenu du blob `sha`, en octets ; sous `chemin`, filtré pour l'arbre de travail. */
export function contenuDuBlob(depot: Depot, sha: string, opts?: { chemin?: string }): Buffer;
/** Le sha de blob de chacun des fichiers `chemins` de l'arbre de travail. */
export function shasDuTravail(depot: Depot, chemins: readonly string[]): Map<string, string>;
/** La fusion à trois au style diff3, marqueurs de `taille` caractères, ou `{ binaire: true }`. */
export function fusionDiff3(
  depot: Depot,
  fichiers: { ours: string; base: string; theirs: string },
  labels: { ours: string; base: string; theirs: string },
  taille: number,
): { texte: string; conflit: boolean } | { binaire: true };
