/**
 * LE PLATEAU DES PIONS (#5200) : la carte tactique d'une scène telle que le groupe la connaît (`TerrainEnVue`,
 * `src/hote/projection.ts`), dessinée en cases isométriques (`src/geometry/iso.ts`) : les cases connues teintes de
 * leur terrain, voilées si elles ne sont qu'explorées, les arêtes par leur pièce, les décors en volumes. Le projet
 * qui l'affiche l'habille (`Habillage`) : le décor hors des cases, et la figurine de chaque pion.
 */
import { depth, diamondPath, tileCenter, TH, TW, type Dims } from '../../src/geometry/iso';
import type { CombattantProjete, TerrainEnVue } from '../../src/hote/projection';

/** Ce qu'un habillage sait du plateau qu'il entoure : ses dimensions en cases, le point du dessin d'une coordonnée de
 *  grille (continue, hors de la carte comprise) et la boîte du dessin. */
export interface CadreDuPlateau {
  w: number;
  h: number;
  point(x: number, y: number): [number, number];
  boite: Boite;
}

/** Le point d'entrée d'affichage d'un projet : le décor hors des cases (`autour`, dessiné sous elles) et la figurine
 *  d'un pion (boîte 100 × 150, pied en (50, 130)). */
export interface Habillage {
  autour?(cadre: CadreDuPlateau): string;
  figurine(pion: CombattantProjete): string;
}

/** Un rectangle du dessin, en pixels. */
export interface Boite { x: number; y: number; largeur: number; hauteur: number }

/** Un plateau dessiné : le terrain qu'il montre, son `<svg>` (posé dans le repère du plateau), la fenêtre à montrer et le
 *  centre au sol d'un pion de `n` cases de côté posé en (x, y). */
export interface Plateau {
  terrain: TerrainEnVue;
  svg: string;
  cadrage: Boite;
  centre(x: number, y: number, n: number): [number, number];
}

/** L'échelle d'une figurine (dessinée pour une case de 92 px de large) sur la case isométrique. */
export const ECHELLE_DES_FIGURINES = TW / 92;
/** Les cases dessinées autour de la carte, où l'habillage pose son décor. */
const MARGE = 3;
/** La hauteur d'un pan d'arête, en pixels. */
const HAUTEUR_D_ARETE = TH * 1.25;
/** La place au-dessus de la carte que le cadrage garde pour les figurines. */
const TETE = 150 * ECHELLE_DES_FIGURINES;
const TRAIT = 'stroke="#15131a" stroke-width=".9" stroke-linejoin="round"';

/** La position d'un pion de `n` cases de côté posé en (x, y) sur `plateau` : son centre au sol, le coin de sa boîte,
 *  son rang de profondeur et son échelle. */
export function placeDuPion(plateau: Plateau, x: number, y: number, n: number): { px: number; py: number; gauche: number; haut: number; rang: number; echelle: number } {
  const [px, py] = plateau.centre(x, y, n);
  return { px, py, gauche: px - 50, haut: py - 130, rang: Math.round(py), echelle: ECHELLE_DES_FIGURINES * (n > 1 ? 1.5 : 1) };
}

const pt = ([x, y]: readonly [number, number]) => `${x},${y}`;

/** Un pan dressé de `a` à `b`, de `hauteur` pixels. */
const pan = (a: [number, number], b: [number, number], hauteur: number, teinte: string, extra = '') =>
  `<path d="M${pt(a)}L${pt(b)}L${b[0]},${b[1] - hauteur}L${a[0]},${a[1] - hauteur}Z" fill="${teinte}" ${TRAIT}${extra ? ` ${extra}` : ''}/>`;

/** Le point à la part `t` de `a` à `b`. */
const entre = (a: [number, number], b: [number, number], t: number): [number, number] => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

/** Le dessin d'une arête de `a` à `b` selon sa pièce, teint de sa palette. */
function dessinDeLArete(piece: TerrainEnVue['aretes'][number]['piece'], palette: Record<string, string>, a: [number, number], b: [number, number]): string {
  const corps = palette.corps ?? '#8a8478';
  const bois = palette.accent ?? palette.planche ?? palette.bois ?? '#6a4c2e';
  const H = HAUTEUR_D_ARETE;
  const [g1, g2] = [entre(a, b, 0.2), entre(a, b, 0.8)];
  switch (piece) {
    case 'mur': return pan(a, b, H, corps);
    case 'porte-fermee': return pan(a, b, H, corps) + pan(g1, g2, H * 0.85, bois);
    case 'porte-ouverte': return pan(a, g1, H, corps) + pan(g2, b, H, corps) + `<path d="M${g1[0]},${g1[1] - H}L${g2[0]},${g2[1] - H}" stroke="${corps}" stroke-width="3"/>`;
    case 'breche': return pan(a, b, H * 0.3, palette.gravats ?? corps);
    case 'fenetre': case 'fenetre-close': {
      const [h1, h2] = [entre(a, b, 0.3), entre(a, b, 0.7)];
      const vitre = piece === 'fenetre' ? palette.vitre ?? '#9ab8c8' : bois;
      return pan(a, b, H, corps) + `<path d="M${h1[0]},${h1[1] - H * 0.4}L${h2[0]},${h2[1] - H * 0.4}L${h2[0]},${h2[1] - H * 0.8}L${h1[0]},${h1[1] - H * 0.8}Z" fill="${vitre}" ${TRAIT}/>`;
    }
    case 'echelle': {
      let barreaux = '';
      for (let k = 1; k < 5; k++) barreaux += `M${g1[0]},${g1[1] - (H * k) / 5}L${g2[0]},${g2[1] - (H * k) / 5}`;
      return `<path d="M${pt(g1)}l0,${-H}M${pt(g2)}l0,${-H}${barreaux}" stroke="${bois}" stroke-width="2" fill="none"/>`;
    }
  }
}

/** Un volume de décor posé au centre (cx, cy) d'une case : une caisse isométrique. */
function volume(cx: number, cy: number): string {
  const a = TW * 0.24, b = TH * 0.24, h = TH * 0.6;
  return `<path d="M${cx - a},${cy - h}L${cx},${cy + b - h}L${cx},${cy + b}L${cx - a},${cy}Z" fill="#7a5a3a" ${TRAIT}/>`
    + `<path d="M${cx},${cy + b - h}L${cx + a},${cy - h}L${cx + a},${cy}L${cx},${cy + b}Z" fill="#5a3f26" ${TRAIT}/>`
    + `<path d="M${cx},${cy - b - h}L${cx + a},${cy - h}L${cx},${cy + b - h}L${cx - a},${cy - h}Z" fill="#9a7a52" ${TRAIT}/>`;
}

/** Le plateau du terrain `terrain`, habillé de `habillage` (son décor hors des cases). */
export function dessinerLePlateau(terrain: TerrainEnVue, habillage?: Habillage): Plateau {
  const { w, h } = terrain;
  const dims: Dims = { w, h };
  const point = (x: number, y: number): [number, number] => { const c = tileCenter(x, y, dims); return [c.cx, c.cy]; };
  const [gauche, droite] = [point(-0.5 - MARGE, h - 0.5 + MARGE)[0], point(w - 0.5 + MARGE, -0.5 - MARGE)[0]];
  const [haut, bas] = [point(-0.5 - MARGE, -0.5 - MARGE)[1] - 160, point(w - 0.5 + MARGE, h - 0.5 + MARGE)[1] + 20];
  const boite = { x: gauche, y: haut, largeur: droite - gauche, hauteur: bas - haut };
  let s = habillage?.autour?.({ w, h, point, boite }) ?? '';
  terrain.cases.forEach((c, i) => {
    if (!c) return;
    const x = i % w, y = Math.floor(i / w);
    s += `<path class="case" data-cle="${x},${y}" d="${diamondPath(x, y, dims)}" fill="${c.couleur}" stroke="#00000033"${c.vue === 1 ? ' opacity=".45"' : ''}/>`;
  });
  const debout: [number, string][] = [
    ...terrain.aretes.map((a): [number, string] => {
      const [d, f] = [point(a.milieu.x - a.sens.x / 2, a.milieu.y - a.sens.y / 2), point(a.milieu.x + a.sens.x / 2, a.milieu.y + a.sens.y / 2)];
      return [depth(a.milieu.x, a.milieu.y, dims), `<g class="arete" data-cle="${a.cle}" data-piece="${a.piece}">${dessinDeLArete(a.piece, a.palette, d, f)}</g>`];
    }),
    ...terrain.decors.map((e): [number, string] => {
      const [cx, cy] = point(e.pos[0], e.pos[1]);
      return [depth(e.pos[0], e.pos[1], dims), `<g class="decor" data-cle="${e.id}">${volume(cx, cy)}</g>`];
    }),
  ];
  for (const [, dessin] of debout.sort((x, y) => x[0] - y[0])) s += dessin;
  const coins = [point(-0.5, -0.5), point(w - 0.5, -0.5), point(w - 0.5, h - 0.5), point(-0.5, h - 0.5)];
  const dessus = habillage?.autour ? point(-MARGE, -MARGE)[1] - 110 * ECHELLE_DES_FIGURINES : coins[0][1] - TETE;
  return {
    terrain,
    svg: `<svg class="plateau-sol" viewBox="${boite.x} ${boite.y} ${boite.largeur} ${boite.hauteur}" width="${boite.largeur}" height="${boite.hauteur}" style="left:${boite.x}px;top:${boite.y}px" aria-hidden="true">${s}</svg>`,
    cadrage: { x: coins[3][0] - TW / 2, y: dessus, largeur: coins[1][0] - coins[3][0] + TW, hauteur: coins[2][1] + TH - dessus },
    centre: (x, y, n) => point(x + (n - 1) / 2, y + (n - 1) / 2),
  };
}
