/**
 * GRILLE DE CASES projetée (#1176, P3-3 puis P3-5b) — les LIMITES de cases, en traits, dans le repère
 * de projection du plateau. Fonction PURE, sans DOM ni React : elle vit ici, sous l'éditeur ET sous le
 * rendu de jeu, parce que ses DEUX consommateurs en dépendent (la surcouche d'AUTEUR de l'éditeur,
 * la surcouche TACTIQUE de la vue du dessus) et qu'aucun des deux n'a à
 * dépendre de l'autre.
 *
 * POURQUOI ELLE EXISTE : le monde VOLUMIQUE fusionne les faces coplanaires de même matériau : deux
 * cases voisines de même terrain n'ont aucune limite visible. La grille n'est donc pas un effet de bord
 * du dessin mais une surcouche explicite.
 *
 * COÛT : un segment par RANGÉE et par COLONNE (`w + h + 2` chemins), jamais un par case — une carte
 * 32×38 en pose 72, contre 1 216 losanges.
 */
import { tileCenter, type Dims } from './iso';

/** Échelle métrique d'une case, en mètres (LDB 15 l.12). */
export function sceneMetresPerTile(scene: { metresPerTile?: number } | null | undefined): number {
  return scene?.metresPerTile ?? 2;
}

/** L'échelle d'une mesure de règle : les mètres d'une case, qu'un nombre dit et qui arrondit, ou ceux d'une unité d'un
 *  plan sans cases, où la mesure est continue. LDB 15 l.12 ; CRB 035 l.7 */
export type Echelle = number | { metresParUnite: number };

/** L'échelle `echelle` est-elle continue ? */
export const estContinue = (echelle: Echelle | undefined): echelle is { metresParUnite: number } => typeof echelle === 'object';

/** L'échelle des mesures de règle de `scene`, continue quand la scène se joue sans cases (`Scene.deplacement`). */
export function echelleDe(scene: { metresPerTile?: number; deplacement?: 'libre' } | null | undefined): Echelle {
  const metres = sceneMetresPerTile(scene);
  return scene?.deplacement === 'libre' ? { metresParUnite: metres } : metres;
}

/** L'échelle que porte un fait chiffré dans l'unité du plan de `scene` : la sienne quand elle est continue, rien sur des
 *  cases. */
export function echelleDuFait(scene: Parameters<typeof echelleDe>[0]): { echelle?: Echelle } {
  const echelle = echelleDe(scene);
  return estContinue(echelle) ? { echelle } : {};
}

/** Un trait de grille, en coordonnées de PROJECTION (le repère du viewBox qui l'affiche). */
export interface GridLine {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

/**
 * Les traits de la grille d'une carte, au niveau `z` : les `w+1` lignes de colonne et les `h+1`
 * lignes de rangée, posées sur les BORDS de case (les demi-entiers de la grille, la même convention
 * que les coins de `diamondPath`). Projetées par `tileCenter`, donc justes sous toute vue et tout
 * cran — la grille suit la carte, elle n'est pas un quadrillage d'écran. PURE.
 */
export function gridLines(dims: Dims, z = 0): GridLine[] {
  const out: GridLine[] = [];
  const coin = (gx: number, gy: number) => tileCenter(gx - 0.5, gy - 0.5, dims, z);
  for (let x = 0; x <= dims.w; x++) {
    const a = coin(x, 0);
    const b = coin(x, dims.h);
    out.push({ x1: a.cx, y1: a.cy, x2: b.cx, y2: b.cy });
  }
  for (let y = 0; y <= dims.h; y++) {
    const a = coin(0, y);
    const b = coin(dims.w, y);
    out.push({ x1: a.cx, y1: a.cy, x2: b.cx, y2: b.cy });
  }
  return out;
}
