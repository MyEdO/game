/** L'image d'une emprise seule, sans moteur 3D : ce que l'Atelier des villes montre de chaque valeur offerte. MyEdO/game#7264 */
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { encombrementDHabillage, estHabillageDeMur } from '../../data/schemas/grammaire/encombrementDesAjouts';
import type { LotDeBati } from '../monde/bati/atelier';
import { atelierDuMonde } from '../monde/bati/atelierDuMonde';
import type { RepereTrace } from '../monde/bati/tracerEmprise';
import { type Emprise } from '../monde/scene';
import { decorsDuBati } from '../monde/volume/passagesDuCorps';
import { emptyScene } from '../monde/sceneNeuve';

type Vecteur = readonly [number, number, number];
const { abs, cos, floor, hypot, max, min, sin } = Math;
/** L'angle (rad) dont l'œil s'écarte de l'axe de la façade, et celui dont il la surplombe. */
const DE_BIAIS = 0.55, DE_HAUT = 0.32;
/** Autour d'un ajout, ce que l'image montre du mur (fois sa taille), et son moindre cadre (m). */
const MARGE = 1.8, CADRE_M = 2.4;
/** D'où vient le jour, et ce qu'il laisse à l'ombre. */
const JOUR: Vecteur = [0.42, 0.78, 0.46], OMBRE = 0.42;
const produit = (a: Vecteur, b: Vecteur) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

interface Regard { droite: Vecteur; haut: Vecteur; vers: Vecteur; centre: Vecteur; largeurM: number }

/** Le côté montré : celui de l'ajout `rang`, sinon celui de la porte ; son milieu (m), son abscisse, à droite de qui le regarde, et son dehors. */
function coteMontre(e: Emprise, { metresPerTile: m }: RepereTrace, rang?: number) {
  const ajout = rang === undefined ? undefined : e.ajouts?.[rang], porte = e.ajouts?.find((a) => a.type === 'porteDeFacade');
  const cote = (ajout && 'cote' in ajout ? ajout.cote : undefined) ?? porte?.cote ?? 0, n = e.contour.length;
  const a = e.contour[cote % n], b = e.contour[(cote + 1) % n], L = hypot(b.x - a.x, b.y - a.y);
  const aire = e.contour.reduce((s, p, i) => s + p.x * e.contour[(i + 1) % n].y - e.contour[(i + 1) % n].x * p.y, 0), sens = aire > 0 ? 1 : -1;
  const dehors = [((b.y - a.y) * sens) / L, ((a.x - b.x) * sens) / L] as const;
  return { ajout, milieu: [((a.x + b.x) / 2) * m, ((a.y + b.y) / 2) * m] as const, u: [dehors[1], -dehors[0]] as const, dehors };
}

/** L'étendue (m) de l'ajout au mur : `x` du milieu du côté, `y` du sol. */
function placeDeLAjout(e: Emprise, a: NonNullable<Emprise['ajouts']>[number]) {
  const x = 'x' in a && typeof a.x === 'number' ? a.x : 0;
  if (e.batisseur?.type === 'maisonMarchande' && estHabillageDeMur(a)) {
    const { bas, haut, demi, decalage = 0 } = encombrementDHabillage(a, e.batisseur);
    return { x: x + decalage, y: (bas + haut) / 2, taille: max(2 * demi, haut - bas) };
  }
  const y = 'y' in a && typeof a.y === 'number' ? a.y : 1.5;
  return { x, y, taille: max('w' in a && typeof a.w === 'number' ? a.w : 1, 'h' in a && typeof a.h === 'number' ? a.h : 1, 'hauteurM' in a && typeof a.hauteurM === 'number' ? a.hauteurM : 1) };
}

/** D'où se regarde l'emprise, bâtie en `lots`, ou son ajout de rang `rang`. */
function regardDe(e: Emprise, lots: readonly LotDeBati[], rep: RepereTrace, rang: number | undefined, proportion: number): Regard {
  const { ajout, milieu, u, dehors } = coteMontre(e, rep, rang), c = cos(DE_BIAIS), s = sin(DE_BIAIS), h = cos(DE_HAUT);
  const vers: Vecteur = [h * (dehors[0] * c + u[0] * s), sin(DE_HAUT), h * (dehors[1] * c + u[1] * s)];
  const r = hypot(vers[0], vers[2]), droite: Vecteur = [vers[2] / r, 0, -vers[0] / r];
  const haut: Vecteur = [vers[1] * droite[2], vers[2] * droite[0] - vers[0] * droite[2], -vers[1] * droite[0]];
  if (ajout) {
    const { x, y, taille } = placeDeLAjout(e, ajout);
    return { droite, haut, vers, centre: [milieu[0] + u[0] * x, y, milieu[1] + u[1] * x], largeurM: max(CADRE_M, taille * MARGE) * proportion };
  }
  let [x0, x1, y0, y1] = [Infinity, -Infinity, Infinity, -Infinity];
  for (const { positions: p } of lots) for (let i = 0; i < p.length; i += 3) {
    const q: Vecteur = [p[i], p[i + 1], p[i + 2]], x = produit(q, droite), y = produit(q, haut);
    x0 = min(x0, x); x1 = max(x1, x); y0 = min(y0, y); y1 = max(y1, y);
  }
  const [cx, cy] = [(x0 + x1) / 2, (y0 + y1) / 2];
  return { droite, haut, vers, centre: [droite[0] * cx + haut[0] * cy, haut[1] * cy, droite[2] * cx + haut[2] * cy], largeurM: 1.06 * max(x1 - x0, (y1 - y0) * proportion) };
}

/** Les pixels (RVBA) des `lots` vus de `regard`, en projection droite, le plus proche devant. */
function peindre(lots: readonly LotDeBati[], { droite, haut, vers, centre, largeurM }: Regard, L: number, H: number): Uint8ClampedArray {
  const pixels = new Uint8ClampedArray(4 * L * H), fond = new Float32Array(L * H).fill(-Infinity), k = L / largeurM;
  const [cx, cy] = [produit(centre, droite), produit(centre, haut)];
  for (const { positions: p, couleurs, indices } of lots) for (let t = 0; t < indices.length; t += 3) {
    const [A, B, C] = [0, 1, 2].map((i) => {
      const j = 3 * indices[t + i], q: Vecteur = [p[j], p[j + 1], p[j + 2]];
      return { q, x: (produit(q, droite) - cx) * k + L / 2, y: H / 2 - (produit(q, haut) - cy) * k, z: produit(q, vers) };
    });
    const aire = (B.x - A.x) * (C.y - A.y) - (C.x - A.x) * (B.y - A.y);
    if (abs(aire) < 1e-6) continue;
    const [e, f] = [[B.q[0] - A.q[0], B.q[1] - A.q[1], B.q[2] - A.q[2]], [C.q[0] - A.q[0], C.q[1] - A.q[1], C.q[2] - A.q[2]]];
    const n: Vecteur = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]], face = produit(n, vers) < 0 ? -1 : 1;
    const jour = OMBRE + (1 - OMBRE) * max(0, (face * produit(n, JOUR)) / hypot(...n)), c = 3 * indices[t];
    const teinte = [0, 1, 2].map((i) => 255 * min(1, (couleurs[c + i] / 65535) * jour) ** (1 / 2.2));
    for (let y = max(0, floor(min(A.y, B.y, C.y))); y < min(H, max(A.y, B.y, C.y)); y++) for (let x = max(0, floor(min(A.x, B.x, C.x))); x < min(L, max(A.x, B.x, C.x)); x++) {
      const [X, Y] = [x + 0.5, y + 0.5];
      const b = ((X - A.x) * (C.y - A.y) - (C.x - A.x) * (Y - A.y)) / aire, g = ((B.x - A.x) * (Y - A.y) - (X - A.x) * (B.y - A.y)) / aire;
      if (b < 0 || g < 0 || b + g > 1) continue;
      const z = A.z + b * (B.z - A.z) + g * (C.z - A.z), i = y * L + x;
      if (z <= fond[i]) continue;
      fond[i] = z;
      pixels.set([teinte[0], teinte[1], teinte[2], 255], 4 * i);
    }
  }
  return pixels;
}

/** Les pixels (RVBA, `L` sur `H`) de l'emprise `e` bâtie seule, vue de biais, ou de son ajout de rang `rang`, au mur. */
export function vignetteDuTrace(e: Emprise, rep: RepereTrace, cat: Catalogue, [L, H]: readonly [number, number], rang?: number): Uint8ClampedArray {
  const scene = { ...emptyScene('trace', 1, 1, cat), ...rep, emprises: [e] }, { lots } = atelierDuMonde(scene, decorsDuBati(scene, cat));
  return peindre(lots, regardDe(e, lots, rep, rang, L / H), L, H);
}
