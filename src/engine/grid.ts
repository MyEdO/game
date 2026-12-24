/**
 * Métriques PURES du plan, grille carrée ou plan sans cases (`Echelle`) — foyer moteur.
 *
 * Le moteur (`scatter`), le store (`path`, `vision`, IA, combat) et le rendu mesurent tous des
 * distances : elles vivent ICI, jamais recopiées au site. Règle 3 (AGENTS.md) : `src/engine`
 * ne dépend d'aucune couche au-dessus de lui — c'est donc le moteur qui porte la primitive et `noyau/monde/path` qui la
 * consomme, pas l'inverse.
 */

import { estContinue, type Echelle } from '../geometry/grid';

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

/** Une coordonnée de la case du pas `i` d'un trajet droit de `de` à `vers` en `pas` pas de grille. */
export const pasDuTrajet = (de: number, vers: number, i: number, pas: number): number => Math.round(de + ((vers - de) * i) / pas);

/** Cases STRICTEMENT entre `a` et `b` (supercover simple sur grille carrée). */
export function tilesBetween(a: GridPt, b: GridPt): GridPt[] {
  const steps = chebyshev(a, b);
  const out: GridPt[] = [];
  for (let i = 1; i < steps; i++) {
    out.push({ x: pasDuTrajet(a.x, b.x, i, steps), y: pasDuTrajet(a.y, b.y, i, steps) });
  }
  return out;
}

/** Distance de règle entre deux points, dans l'unité du plan : Chebyshev sur une grille, euclidienne sur une échelle continue.
 *  LDB 15 l.12 ; CRB 035 l.7 */
export const distanceEntre = (echelle: Echelle, a: GridPt, b: GridPt): number =>
  estContinue(echelle) ? Math.hypot(a.x - b.x, a.y - b.y) : chebyshev(a, b);

// Les conversions MÈTRES → unités du plan, à l'échelle de la scène (`echelleDe`), une par sens d'arrondi de la grille.
//  LDB 15 l.12. Les sites qui divisent par l'échelle sont nommés par `src/noyau/monde/echelle-de-scene.test.ts`.

/** `metres` dans l'unité du plan : exacts sur une échelle continue, en cases arrondies par `enCases` sur une grille. */
export const enUnites = (metres: number, echelle: Echelle, enCases: (cases: number) => number): number =>
  estContinue(echelle) ? Math.max(0, metres) / echelle.metresParUnite : enCases(metres / echelle);

/** Portée → cases entières qu'elle couvre sans la dépasser, plancher d'UNE case dès qu'elle est positive, 0 sinon. */
export const casesDansLaPortee = (metres: number, echelle: Echelle): number => enUnites(metres, echelle, (n) => (metres <= 0 ? 0 : Math.max(1, Math.floor(n))));

/** Portée STRICTE → cases entières qu'elle couvre sans la dépasser, sans plancher (minimum 0). */
export const casesDansLaPorteeSansPlancher = (metres: number, echelle: Echelle): number => enUnites(metres, echelle, (n) => Math.max(0, Math.floor(n)));

/** Disque chiffré en mètres par son rayon ou son diamètre → son rayon en cases, sans plancher. */
export const rayonDuDisque = (span: 'radius' | 'diameter', metres: number, echelle: Echelle): number =>
  casesDansLaPorteeSansPlancher(span === 'diameter' ? metres / 2 : metres, echelle);

/** Seuil « au moins » et rayon d'aura → cases qui l'atteignent ou le dépassent : arrondi au SUPÉRIEUR, plancher d'UNE case
 *  (une aura couvre au moins la case de son porteur). */
export const porteeEnCases = (metres: number, echelle: Echelle): number => enUnites(metres, echelle, (n) => Math.max(1, Math.ceil(n)));
