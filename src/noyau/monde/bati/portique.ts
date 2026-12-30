/** Le portique d'une devanture : une rangée de piliers devant le mur, sa poutre peinte et son appentis de tuiles, l'étal à l'abri dessous. MyEdO/game#7949 */
import type { Portique } from '../../../data/schemas/grammaire/encombrementDesAjouts';
import { MONTEE_DU_PORTIQUE } from '../../../data/schemas/grammaire/encombrementDesAjouts';
import { patine, type AtelierDeBati, type PointDeBati } from './atelier';
import { losangeTaille } from './pierreNaine';

/** La travée visée, ce que l'égout avance devant les piliers, et l'épaisseur du toit (m). */
const TRAVEE_M = 2.8, EGOUT_M = 0.42, TOIT_M = 0.09;
/** La demi-largeur d'un pilier de pierre à son pied, à son col et à son chapiteau (m). */
const PILIER = { pied: 0.3, col: 0.19, chapiteau: 0.27 } as const;
const { hypot, max, round } = Math;

/** Un tronc à huit pans, ses arêtes abattues, de la demi-largeur `bas` à `haut`. */
function fut({ face }: AtelierDeBati, x: number, z: number, y: number, Y: number, bas: number, haut: number, teinte: number) {
  const tour = (r: number, h: number): PointDeBati[] => [[-1, -0.6], [-0.6, -1], [0.6, -1], [1, -0.6], [1, 0.6], [0.6, 1], [-0.6, 1], [-1, 0.6]].map(([u, v]) => [x + r * u, h, z + r * v]);
  const a = tour(bas, y), b = tour(haut, Y);
  for (let i = 0; i < 8; i++) { const k = (i + 1) % 8; face('pierreNaine', patine(teinte, i % 2 ? 1.06 : 0.96), [a[k], a[i], b[i], b[k]], i % 2 ? 0.12 : 0.05, (Y - y) / 3); }
}

export function poserPortique(atelier: AtelierDeBati, { x, w, d, hauteurM: h, piliers }: Portique, { bois, pierre, tuile }: { bois: number; pierre: number; tuile: number }) {
  const { box, face, rod } = atelier, n = max(1, round(w / TRAVEE_M)), pas = (w - 2 * PILIER.pied) / n, gauche = x - w / 2 + PILIER.pied;
  for (let i = 0; i <= n; i++) {
    const u = gauche + i * pas, teinte = patine(pierre, 0.98 + 0.05 * ((i * 3) % 4)), bout = i === 0 || i === n;
    if (piliers && piliers !== 'nain') {
      box(u, 0.14, d, 0.36, 0.28, 0.36, 'ashlar', teinte);
      box(u, (0.28 + h) / 2, d, 0.2, h - 0.28, 0.2, 'oak', patine(bois, 0.95));
    } else {
      const col = h - 0.52, r = PILIER;
      box(u, 0.12, d, 2 * r.pied + 0.12, 0.34, 2 * r.pied + 0.12, 'pierreNaine', patine(teinte, 0.9));
      fut(atelier, u, d, 0.28, 0.62, r.pied, r.pied, teinte);
      fut(atelier, u, d, 0.62, col, r.pied - 0.03, r.col, teinte);
      fut(atelier, u, d, col, col + 0.16, r.col, r.chapiteau, patine(teinte, 1.05));
      box(u, h - 0.18, d, 2 * r.chapiteau + 0.08, 0.36, 2 * r.chapiteau + 0.08, 'pierreNaine', teinte);
      for (const s of [-1, 1]) losangeTaille(face, u, h - 0.18, d + s * (r.chapiteau + 0.041), s, 0.26, 0.05, patine(teinte, 1.12));
      const milieu = (0.62 + col) / 2, nu = d + (r.pied - 0.03 + r.col) / 2 + 0.012;
      for (const k of [-1, 0, 1]) losangeTaille(face, u, milieu + 0.3 * k, nu - 0.05 * k * (r.pied - r.col), 1, 0.2, 0.03, patine(teinte, 1.1));
    }
    // L'entrait qui tient le pilier au mur, et les liens de la poutre.
    rod([u, h + 0.12, 0.02], [u, h + 0.12, d + 0.2], 0.17, 0.2, patine(bois, 0.9), 'oak');
    for (const s of [-1, 1]) if (!bout || (i === 0 ? s > 0 : s < 0)) {
      rod([u + s * 0.12, h - 0.42, d], [u + s * 0.62, h + 0.04, d], 0.12, 0.14, patine(bois, 1.05), 'oak');
      box(u + s * 0.66, h - 0.03, d + 0.02, 0.3, 0.13, 0.22, 'oak', patine(bois, 0.92));
    }
  }
  box(x, h + 0.13, d, w + 0.3, 0.26, 0.26, 'oak', bois);
  box(x, h + 0.31, d + 0.02, w + 0.4, 0.1, 0.34, 'oak', patine(bois, 1.15));
  // L'appentis : ses chevrons, ses planches, ses tuiles et leur rang d'égout.
  const devant = d + EGOUT_M, pente = MONTEE_DU_PORTIQUE, demi = w / 2 + 0.28, pied = h + 0.36 - pente * EGOUT_M, au = (z: number) => pied + pente * (devant - z), pan = hypot(devant, pente * devant);
  for (let i = 0, c = round((2 * demi) / 0.62); i <= c; i++) { const u = x - demi + 0.08 + (i * (2 * demi - 0.16)) / c; rod([u, au(0) - 0.05, 0.01], [u, au(devant) - 0.05, devant - 0.04], 0.08, 0.1, patine(bois, 0.8 + 0.08 * (i % 3)), 'oak'); }
  const toit = (y: number): PointDeBati[] => [[x - demi, au(devant) + y, devant], [x + demi, au(devant) + y, devant], [x + demi, au(0) + y, 0.01], [x - demi, au(0) + y, 0.01]];
  const uv: [number, number][] = [[0, 0], [(2 * demi) / 3.3, 0], [(2 * demi) / 3.3, pan / 3.3], [0, pan / 3.3]];
  face('roof', tuile, toit(TOIT_M), 1, 1, 0, 0, uv);
  face('worn', patine(bois, 0.75), toit(0.005).reverse(), (2 * demi) / 2.8, pan / 2.8);
  for (const s of [-1, 1]) rod([x + s * demi, au(devant) + 0.03, devant], [x + s * demi, au(0) + 0.03, 0.01], 0.07, 0.17, patine(bois, 0.95), 'oak');
  const rang = round((2 * demi) / 0.24);
  for (let i = 0; i < rang; i++) { const u = x - demi + ((i + 0.5) * 2 * demi) / rang; rod([u, au(devant - 0.3) + TOIT_M + 0.02, devant - 0.3], [u, au(devant) + TOIT_M - 0.01, devant + 0.05 + 0.02 * ((i * 5) % 3)], (2 * demi) / rang - 0.025, 0.045, patine(tuile, 0.85 + 0.09 * ((i * 7) % 4)), 'clay'); }
}
