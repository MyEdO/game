/** UN PAREMENT CREUSÉ : les trous carrés d'un mur trop épais pour que le jour le traverse, taillés dans la pierre jusqu'à leur fond. MyEdO/game#7264 */
import { appliquer, type PlanDeCoupe } from './angles';
import { atelierDeBati, patine, type AtelierDeBati, type PointDeBati } from './atelier';

/** Un trou, son milieu et ses côtés (m) dans le plan du parement. */
export interface Creux { x: number; y: number; w: number; h: number }

/** Le parement plan de `u` à `v` et de `bas` à `haut`, au nu `z` et tourné vers `s`, au repère courant de `a`, creusé de `trous` jusqu'à `fondM` derrière lui. */
export function creuserUnParement(a: AtelierDeBati, mat: string, teinte: number, { u, v, bas, haut, z, s }: { u: number; v: number; bas: number; haut: number; z: number; s: number }, trous: readonly Creux[], fondM: number) {
  const vu = (pts: PointDeBati[]) => (s > 0 ? pts : pts.reverse()), local = atelierDeBati();
  local.face(mat, teinte, vu([[u, bas, z], [v, bas, z], [v, haut, z], [u, haut, z]]), (v - u) / 3, (haut - bas) / 3);
  const ops = trous.map(({ x, y, w, h }): { oter: PlanDeCoupe[] } => ({ oter: [[1, 0, 0, x + w / 2], [-1, 0, 0, w / 2 - x], [0, 1, 0, y + h / 2], [0, -1, 0, h / 2 - y]] }));
  for (const p of appliquer(local.pieces[0], ops).fragments) for (const f of p.faces) a.face(mat, teinte, f.pts, 1, 1, 0, 0, f.uv);
  const fond = z - s * fondM;
  for (const { x, y, w, h } of trous) {
    const bord: [number, number][] = [[x - w / 2, y - h / 2], [x + w / 2, y - h / 2], [x + w / 2, y + h / 2], [x - w / 2, y + h / 2]];
    a.face(mat, patine(teinte, 0.45), vu(bord.map(([p, q]) => [p, q, fond])), w / 3, h / 3);
    bord.forEach(([p, q], k) => {
      const [P, Q] = bord[(k + 1) % 4];
      a.face(mat, patine(teinte, 0.7), vu([[p, q, z], [P, Q, z], [P, Q, fond], [p, q, fond]]), 0.09, fondM / 3);
    });
  }
}
