/**
 * Métriques PURES de la grille carrée — foyer moteur, sans aucune dépendance (module feuille).
 *
 * Le moteur (`scatter`), le store (`path`, `vision`, IA, combat) et le rendu mesurent tous des
 * distances de cases : elles vivent ICI, jamais recopiées au site. Règle 3 (AGENTS.md) : `src/engine`
 * ne dépend d'aucune couche au-dessus de lui — c'est donc le moteur qui porte la primitive et `noyau/monde/path` qui la
 * consomme, pas l'inverse.
 */

/** Point de grille. Métrique PLANE : l'empilement `z` d'une scène ne participe pas à la distance
 *  (la verticale se mesure à part, `verticalTiles`), d'où les seuls `x`/`y` requis ici. */
export interface GridPt {
  x: number;
  y: number;
}

/** Distance « roi d'échecs » (Chebyshev) sur la grille carrée : la diagonale vaut 1.
 *  C'est la distance de COMBAT (portée de mêlée, bandes de tir) — un ennemi en diagonale
 *  est à portée de contact. Le DÉPLACEMENT suit la MÊME métrique (grille 8-connexe,
 *  cf. `NEIGHBORS` de `noyau/monde/path`) : une diagonale = 1 pas → portée et déplacement s'accordent. */
export function chebyshev(a: GridPt, b: GridPt): number {
  return Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
}

// Trois conversions MÈTRES → cases, à l'échelle de la scène (`metresPerTile`, `sceneMetresPerTile`), une par sens
//  d'arrondi. LDB 15 l.12. Les sites qui divisent par l'échelle sont nommés par `src/noyau/monde/echelle-de-scene.test.ts`.

/** Portée → cases entières qu'elle couvre sans la dépasser, plancher d'UNE case dès qu'elle est positive, 0 sinon. */
export const casesDansLaPortee = (metres: number, metresPerTile: number): number => (metres <= 0 ? 0 : Math.max(1, Math.floor(metres / metresPerTile)));

/** Portée STRICTE → cases entières qu'elle couvre sans la dépasser, sans plancher (minimum 0). */
export const casesDansLaPorteeSansPlancher = (metres: number, metresPerTile: number): number => Math.max(0, Math.floor(metres / metresPerTile));

/** Disque chiffré en mètres par son rayon ou son diamètre → son rayon en cases, sans plancher. */
export const rayonDuDisque = (span: 'radius' | 'diameter', metres: number, metresPerTile: number): number =>
  casesDansLaPorteeSansPlancher(span === 'diameter' ? metres / 2 : metres, metresPerTile);

/** Seuil « au moins » et rayon d'aura → cases qui l'atteignent ou le dépassent : arrondi au SUPÉRIEUR, plancher d'UNE case
 *  (une aura couvre au moins la case de son porteur). */
export const porteeEnCases = (metres: number, metresPerTile: number): number => Math.max(1, Math.ceil(metres / metresPerTile));
