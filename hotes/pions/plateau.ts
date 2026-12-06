/**
 * LE PLATEAU DES PIONS (#5200) : la carte tactique d'une scène telle que le groupe la connaît (`TerrainEnVue`,
 * `src/hote/projection.ts`), dessinée en cases isométriques (`src/geometry/iso.ts`) : les cases connues teintes de
 * leur terrain, voilées si elles ne sont qu'explorées, les arêtes par leur pièce, les décors en volumes. Le projet
 * qui l'affiche l'habille (`Habillage`) : le décor hors des cases.
 */
import { depth, diamondPath, tileCenter, TH, TW, type Dims } from '../../src/geometry/iso';
import type { FaceEnVue, TerrainEnVue } from '../../src/hote/projection';
import type { Boite } from '../kit/effets';

/** Ce qu'un habillage sait du plateau qu'il entoure : ses dimensions en cases, le point du dessin d'une coordonnée de
 *  grille (continue, hors de la carte comprise) et la boîte du dessin. */
export interface CadreDuPlateau {
  w: number;
  h: number;
  point(x: number, y: number): [number, number];
  boite: Boite;
}

/** Le décor d'un projet hors des cases, dessiné sous elles. */
export interface Habillage {
  autour?(cadre: CadreDuPlateau): string;
}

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

/** Le pied d'un pion dans sa boîte (`.pion`, `pions.css`, `transform-origin`). */
export const PIED_DU_PION = [50, 130] as const;

/** La position d'un pion de `n` cases de côté posé en (x, y) sur `plateau` : son centre au sol, le coin de sa boîte,
 *  son rang de profondeur et son échelle. */
export function placeDuPion(plateau: Plateau, x: number, y: number, n: number): { px: number; py: number; gauche: number; haut: number; rang: number; echelle: number } {
  const [px, py] = plateau.centre(x, y, n);
  return { px, py, gauche: px - PIED_DU_PION[0], haut: py - PIED_DU_PION[1], rang: Math.round(py), echelle: ECHELLE_DES_FIGURINES * (n > 1 ? 1.5 : 1) };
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

/** La teinte `couleur` (`#rrggbb`) assombrie de la part `k` (0 : inchangée). */
function assombrie(couleur: string, k: number): string {
  const n = Number.parseInt(couleur.slice(1, 7), 16);
  const canal = (decalage: number) => Math.round(((n >> decalage) & 255) * (1 - k));
  return `rgb(${canal(16)},${canal(8)},${canal(0)})`;
}

/** Le bloc plein de la case (x, y), haut de `hauteur` pixels, teint de `couleur` : ses deux flancs tournés vers le
 *  regard (les côtés +x et +y), puis son dessus. */
function bloc(point: (x: number, y: number) => [number, number], x: number, y: number, hauteur: number, couleur: string): string {
  const [n, e, sud, o] = [point(x - 0.5, y - 0.5), point(x + 0.5, y - 0.5), point(x + 0.5, y + 0.5), point(x - 0.5, y + 0.5)];
  const leve = ([px, py]: [number, number]) => `${px},${py - hauteur}`;
  return pan(e, sud, hauteur, assombrie(couleur, 0.35)) + pan(sud, o, hauteur, assombrie(couleur, 0.2))
    + `<path d="M${leve(n)}L${leve(e)}L${leve(sud)}L${leve(o)}Z" fill="${couleur}" ${TRAIT}/>`;
}

/** Les faces `faces` d'un décor en volume, projetées (`projete`) : chacune tournée vers le regard, son sens de parcours
 *  à l'écran (`FaceEnVue`, faces orientées vers le dehors), de la plus lointaine à la plus proche, ombrée selon sa
 *  pente. */
function volumeDesFaces(faces: readonly FaceEnVue[], projete: (x: number, y: number, hM: number) => [number, number]): string {
  return faces.map((f) => {
    const ecran = f.sommets.map(([x, y, hM]) => projete(x, y, hM));
    let aire = 0;
    for (let i = 0; i < ecran.length; i++) {
      const [a, b] = [ecran[i], ecran[(i + 1) % ecran.length]];
      aire += a[0] * b[1] - b[0] * a[1];
    }
    const centre = f.sommets.reduce(([sx, sy, sh], [x, y, hM]) => [sx + x, sy + y, sh + hM], [0, 0, 0]).map((v) => v / f.sommets.length);
    const plate = f.sommets.every(([, , hM]) => Math.abs(hM - f.sommets[0][2]) < 1e-6);
    return { ecran, aire, profondeur: centre[0] + centre[1], haut: centre[2], ombre: plate ? 0 : 0.25, couleur: f.couleur };
  }).filter((f) => f.aire * SENS_DES_FACES_VUES > 1e-6)
    .sort((a, b) => a.profondeur - b.profondeur || a.haut - b.haut)
    .map((f) => `<path d="M${f.ecran.map(pt).join('L')}Z" fill="${assombrie(f.couleur, f.ombre)}" ${TRAIT}/>`).join('');
}

/** Le signe de l'aire à l'écran (repère y vers le bas) d'une face tournée vers le regard. */
const SENS_DES_FACES_VUES = -1;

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
  const pixelsParMetre = HAUTEUR_D_ARETE / terrain.metresParCase;
  const projete = (x: number, y: number, hM: number): [number, number] => { const [px, py] = point(x, y); return [px, py - hM * pixelsParMetre]; };
  const blocs: [number, string][] = [];
  terrain.cases.forEach((c, i) => {
    if (!c) return;
    const x = i % w, y = Math.floor(i / w);
    const voile = c.vue === 1 ? ' opacity=".45"' : '';
    s += `<path class="case" data-cle="${x},${y}" d="${diamondPath(x, y, dims)}" fill="${c.couleur}" stroke="#00000033"${voile}/>`;
    if (c.hauteurM > 0) blocs.push([depth(x, y, dims), `<g class="bloc" data-cle="${x},${y}"${voile}>${bloc(point, x, y, c.hauteurM * pixelsParMetre, c.couleur)}</g>`]);
  });
  const debout: [number, string][] = [
    ...blocs,
    ...terrain.aretes.map((a): [number, string] => {
      const [d, f] = [point(a.milieu.x - a.sens.x / 2, a.milieu.y - a.sens.y / 2), point(a.milieu.x + a.sens.x / 2, a.milieu.y + a.sens.y / 2)];
      return [depth(a.milieu.x, a.milieu.y, dims), `<g class="arete" data-cle="${a.cle}" data-piece="${a.piece}">${dessinDeLArete(a.piece, a.palette, d, f)}</g>`];
    }),
    ...terrain.decors.map((e): [number, string] => {
      const [cx, cy] = point(e.pos[0], e.pos[1]);
      return [depth(e.pos[0], e.pos[1], dims), `<g class="decor" data-cle="${e.id}">${e.faces ? volumeDesFaces(e.faces, projete) : volume(cx, cy)}</g>`];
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
