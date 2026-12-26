/** LE MUR D'UNE GUÉRITE, pan à pan : son parement, son dedans, et la meurtrière qui les perce en s'évasant vers le tireur. MyEdO/game#7264 */
import { FENTE, JOUR, type AtelierDeBati, type PointDeBati } from './atelier';

type AuSol = readonly [x: number, z: number];
export interface PanDeGuerite {
  /** Le pied du parement puis celui du dedans, de gauche à droite vu du dehors. */
  dehors: readonly [AuSol, AuSol];
  dedans: readonly [AuSol, AuSol];
  bas: number;
  haut: number;
  /** Une fente entre deux cotes, sa demi-largeur (m) au parement et au dedans. */
  fente?: { seuil: number; linteau: number; dehorsM: number; dedansM: number };
}

export function poserUnPan({ face, horsDuMur }: AtelierDeBati, { dehors, dedans, bas, haut, fente }: PanDeGuerite, mat: string, pierre: number, tableau: number) {
  const parement = ([p, q]: readonly [AuSol, AuSol], demi: number): PointDeBati[] => {
    const long = Math.hypot(q[0] - p[0], q[1] - p[1]), bord = long / 2;
    const au = (t: number, y: number): PointDeBati => [p[0] + (0.5 + t / long) * (q[0] - p[0]), y, p[1] + (0.5 + t / long) * (q[1] - p[1])];
    const plein = (g: number, d: number, y: number, Y: number) =>
      face(mat, pierre, [au(g, y), au(d, y), au(d, Y), au(g, Y)], 1, 1, 0, 0, [[g / 3, y / 3], [d / 3, y / 3], [d / 3, Y / 3], [g / 3, Y / 3]]);
    if (!fente) {
      plein(-bord, bord, bas, haut);
      return [];
    }
    const { seuil, linteau } = fente;
    plein(-bord, -demi, bas, haut);
    plein(demi, bord, bas, haut);
    plein(-demi, demi, bas, seuil);
    plein(-demi, demi, linteau, haut);
    return [au(-demi, seuil), au(demi, seuil), au(demi, linteau), au(-demi, linteau)];
  };
  const devant = parement(dehors, fente?.dehorsM ?? 0), fond = parement(dedans, fente?.dedansM ?? 0);
  if (!fente) return;
  devant.forEach((p, k) => {
    const q = devant[(k + 1) % 4], Q = fond[(k + 1) % 4], P = fond[k];
    face(mat, tableau, [p, q, Q, P], Math.hypot(Q[0] - P[0], Q[1] - P[1], Q[2] - P[2]) / 3, Math.hypot(P[0] - p[0], P[2] - p[2]) / 3);
  });
  horsDuMur(() => face(FENTE, JOUR, fond));
}
