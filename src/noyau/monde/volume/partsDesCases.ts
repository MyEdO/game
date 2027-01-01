/**
 * LE RASTER DE L'ŒIL d'une scène à emprises (MyEdO/game#7142, conception « ville » § 4.3) : les points de l'œil au pas
 * de `PAS_M`, calés sur le coin de chaque case (64 par case de 2 m), libres hors de toute emprise dilatée de
 * `RAYON_DE_L_OEIL_M`, et, pour chaque case, sa PART PRINCIPALE : la plus grande composante 4-connexe de ses points
 * libres. Le pas local de la sonde `regles-de-grille.mjs` / `cases-couvertes.mjs`. Lu par les cases couvertes. PUR.
 */
import { RAYON_DE_L_OEIL_M } from '../relief';
import { carreDeLaDistanceAuSegment, contourDuNiveau, dansLeContour, seCoupent } from '../../../geometry/contour';
import { sceneMetresPerTile } from '../../../geometry/grid';
import { boiteDe } from '../../../geometry/indexDeBoites';
import type { Conduit } from '../bati/cheminees';
import type { EscalierDuBati } from '../bati/escaliersDuBati';
import type { DecoupeDOffice } from '../batiment/trainsDeVie';
import { memoByRefDeps } from '../sceneMemo';
import type { Emprise, Scene } from '../scene';

/** Le pas du raster, en mètres. */
const PAS_M = 0.25;

/** Le raster de l'œil sur la boîte des emprises d'une scène. Les cases de la boîte se rangent rangée par rangée depuis
 *  (`x0`, `y0`) ; les points de même, `largeur · parCote` par rangée, le point (0, 0) au coin nord-ouest de la case
 *  (`x0`, `y0`). Une case hors de la boîte n'a aucun point bâti : sa part principale compte `parCote²` points. */
export interface PartsDesCases {
  /** La case du coin nord-ouest de la boîte. */
  readonly x0: number;
  readonly y0: number;
  /** La taille de la boîte, en cases. */
  readonly largeur: number;
  readonly hauteur: number;
  /** Les points d'un côté de case, et leur pas en mètres. */
  readonly parCote: number;
  readonly pasM: number;
  /** Par case de la boîte, le nombre de points de sa part principale ; 0 quand aucun de ses points n'est libre. */
  readonly taille: Int32Array;
  /** Par point de la boîte, l'indice de la case dont il est la part principale ; -1 hors de toute part principale. */
  readonly part: Int32Array;
}

type EmpriseAuSol = Pick<Emprise, 'contour' | 'batisseur'>;
type PlanDesEmprises = Pick<Scene, 'metresPerTile'> & { emprises?: readonly EmpriseAuSol[] };

const contoursDesNiveaux = memoByRefDeps<EmpriseAuSol, Point[][]>();

/** Le contour de `emprise` à son `niveau` (0 au rez comme en cave), `retraitsDeNiveau` compris, en cases de `mpc` mètres. */
export function contourAuNiveau(emprise: EmpriseAuSol, niveau: number, mpc: number): Point[] {
  const { contour, batisseur: b } = emprise;
  if (b?.type !== 'maisonMarchande' || !b.retraitsDeNiveau?.length) return contour;
  return contoursDesNiveaux(emprise, [mpc], () => Array.from({ length: b.floors }, (_, n) => contourDuNiveau(contour, b.retraitsDeNiveau, n, mpc)))[Math.max(niveau, 0)] ?? contour;
}
type Point = Emprise['contour'][number];

/** Disque à l'arrêt, capsule sur le trajet. Chaque sommet est le début d'un côté du contour fermé. */
export function toucheLeBati(contour: readonly Point[], r2: number, depart: Point, arrivee?: Point): boolean {
  const { x0, y0, x1, y1 } = boiteDe(contour, Math.sqrt(r2)), vers = arrivee ?? depart;
  if (Math.max(depart.x, vers.x) < x0 || Math.min(depart.x, vers.x) > x1 || Math.max(depart.y, vers.y) < y0 || Math.min(depart.y, vers.y) > y1) return false;
  if (dansLeContour(depart, contour)) return true;
  for (let i = 0, j = contour.length - 1; i < contour.length; j = i++) {
    const a = contour[j], b = contour[i];
    if (carreDeLaDistanceAuSegment(depart, a, b) < r2) return true;
    if (arrivee && (carreDeLaDistanceAuSegment(arrivee, a, b) < r2 || carreDeLaDistanceAuSegment(a, depart, arrivee) < r2 || seCoupent(depart, arrivee, a, b))) return true;
  }
  return false;
}

/** Ce qu'un corps s'approche du limon d'une vis (m) en deçà de son rayon. */
export const FROLEMENT_DE_LA_VIS_M = 0.06;
/** Le corps d'une vis, en mètres du relevé. */
export const toucheLaVis = ({ x, z, rayon }: Pick<EscalierDuBati, 'x' | 'z' | 'rayon'>, de: Point, vers: Point, rayonM = RAYON_DE_L_OEIL_M) =>
  carreDeLaDistanceAuSegment({ x, y: z }, de, vers) < (rayon + rayonM - FROLEMENT_DE_LA_VIS_M) ** 2;

/** Le contour d'un départ de fumée ou d'un corps du décor `decor`, son sommet compté depuis le sol `solM` qui le porte. */
export type ContourDeDecor = Point[] & { decor: string; solM: number; sommetM: number };
/** Ceux que contournent portes et âtres, les départs de fumée que relient les cheminées, et la découpe d'office de chaque maison, par l'id de son emprise. */
export interface DecorsDuBati { auSol: readonly Point[][]; foyers: readonly ContourDeDecor[]; decoupes: Readonly<Record<string, DecoupeDOffice>> }

/** Trajet et contours en mètres du relevé, entre le sol du palier et la hauteur d'œil. */
export function passageEntreConduits(conduits: readonly Conduit[], sol: number, oeilM: number, de: Point, vers: Point, rayonM = RAYON_DE_L_OEIL_M) {
  return !conduits.some((c) => c.haut > sol && c.bas < sol + oeilM && toucheLeBati(c.contour, rayonM ** 2, de, vers));
}

const AUCUNE_EMPRISE: readonly EmpriseAuSol[] = [];

const partsRetenues = memoByRefDeps<readonly EmpriseAuSol[], PartsDesCases>();

/** Le raster de l'œil des emprises de `scene` (en-tête du module), retenu par liste d'emprises et échelle
 *  (`memoByRefDeps`). PUR. */
export function partsDesCases(scene: PlanDesEmprises): PartsDesCases {
  const emprises = scene.emprises ?? AUCUNE_EMPRISE;
  const mpc = sceneMetresPerTile(scene);
  return partsRetenues(emprises, [mpc], () => rasterDeLOeil(emprises, mpc));
}

function rasterDeLOeil(emprises: readonly EmpriseAuSol[], mpc: number): PartsDesCases {
  const parCote = Math.round(mpc / PAS_M), pas = mpc / parCote;
  if (!emprises.length) return { x0: 0, y0: 0, largeur: 0, hauteur: 0, parCote, pasM: pas, taille: new Int32Array(0), part: new Int32Array(0) };
  const anneaux = emprises.map((e) => contourAuNiveau(e, 0, mpc).map((p) => ({ x: p.x * mpc, y: p.y * mpc })));
  const sommets = anneaux.flat();
  const caseDe = (m: number) => Math.floor(m / mpc + 0.5);
  const x0 = caseDe(Math.min(...sommets.map((p) => p.x)) - RAYON_DE_L_OEIL_M);
  const y0 = caseDe(Math.min(...sommets.map((p) => p.y)) - RAYON_DE_L_OEIL_M);
  const largeur = caseDe(Math.max(...sommets.map((p) => p.x)) + RAYON_DE_L_OEIL_M) - x0 + 1;
  const hauteur = caseDe(Math.max(...sommets.map((p) => p.y)) + RAYON_DE_L_OEIL_M) - y0 + 1;
  const [ox, oy] = [(x0 - 0.5) * mpc, (y0 - 0.5) * mpc];
  const [sx, sy] = [largeur * parCote, hauteur * parCote];
  const libre = new Uint8Array(sx * sy).fill(1), r = RAYON_DE_L_OEIL_M;
  const rang = (v: number, o: number) => (v - o) / pas - 0.5, ligneDe = (v: number) => Math.min(sy, Math.max(0, Math.ceil(rang(v, oy))));
  for (const anneau of anneaux) {
    const { y0: haut, y1: bas } = boiteDe(anneau);
    for (let j = ligneDe(haut); j < ligneDe(bas); j++) {
      const y = oy + (j + 0.5) * pas, coupes: number[] = [];
      anneau.forEach((a, i) => { const b = anneau[(i + 1) % anneau.length]; if (a.y > y !== b.y > y) coupes.push(a.x + (b.x - a.x) * (y - a.y) / (b.y - a.y)); });
      coupes.sort((u, v) => u - v);
      for (let k = 0; k < coupes.length; k += 2) libre.fill(0, j * sx + Math.ceil(rang(coupes[k], ox)), j * sx + Math.ceil(rang(coupes[k + 1], ox)));
    }
    // Le long de chaque mur, ce que l'œil touche : sur une ligne, la portion du mur à sa portée, élargie de son rayon.
    anneau.forEach((a, i) => {
      const b = anneau[(i + 1) % anneau.length], p = { x: 0, y: 0 }, dy = b.y - a.y;
      for (let j = ligneDe(Math.min(a.y, b.y) - r); j < ligneDe(Math.max(a.y, b.y) + r); j++) {
        p.y = oy + (j + 0.5) * pas;
        const [t0, t1] = [p.y - r, p.y + r].map((y) => Math.min(1, Math.max(0, dy ? (y - a.y) / dy : +(y > a.y))));
        const [u0, u1] = [a.x + t0 * (b.x - a.x), a.x + t1 * (b.x - a.x)], fin = Math.min(sx, Math.ceil(rang(Math.max(u0, u1) + r, ox)) + 1);
        for (let i = Math.max(0, Math.floor(rang(Math.min(u0, u1) - r, ox))); i < fin; i++) {
          p.x = ox + (i + 0.5) * pas;
          if (libre[j * sx + i] && carreDeLaDistanceAuSegment(p, a, b) < r * r) libre[j * sx + i] = 0;
        }
      }
    });
  }
  const taille = new Int32Array(largeur * hauteur);
  const part = new Int32Array(sx * sy).fill(-1);
  const composante = new Int32Array(parCote * parCote);
  for (let cy = 0; cy < hauteur; cy++) for (let cx = 0; cx < largeur; cx++) {
    const coin = cy * parCote * sx + cx * parCote, point = (q: number) => coin + Math.floor(q / parCote) * sx + (q % parCote);
    let libres = 0;
    for (let v = 0; v < parCote; v++) for (let g = coin + v * sx, fin = g + parCote; g < fin; g++) libres += libre[g];
    if (!libres) continue;
    if (libres === parCote * parCote) {
      taille[cy * largeur + cx] = libres;
      for (let v = 0; v < parCote; v++) part.fill(cy * largeur + cx, coin + v * sx, coin + v * sx + parCote);
      continue;
    }
    composante.fill(-1);
    const tailles: number[] = [];
    for (let q0 = 0; q0 < parCote * parCote; q0++) {
      if (!libre[point(q0)] || composante[q0] >= 0) continue;
      const c = tailles.length, pile = [q0];
      composante[q0] = c;
      let n = 0;
      while (pile.length) {
        const q = pile.pop()!, u = q % parCote, v = Math.floor(q / parCote);
        n++;
        for (const [U, V] of [[u + 1, v], [u - 1, v], [u, v + 1], [u, v - 1]]) {
          if (U < 0 || V < 0 || U >= parCote || V >= parCote) continue;
          const t = V * parCote + U;
          if (composante[t] < 0 && libre[point(t)]) { composante[t] = c; pile.push(t); }
        }
      }
      tailles.push(n);
    }
    const principale = tailles.indexOf(Math.max(...tailles)), k = cy * largeur + cx;
    taille[k] = tailles[principale];
    for (let q = 0; q < parCote * parCote; q++) if (composante[q] === principale) part[point(q)] = k;
  }
  return { x0, y0, largeur, hauteur, parCote, pasM: pas, taille, part };
}
