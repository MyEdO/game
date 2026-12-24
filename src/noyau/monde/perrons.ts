/** Les perrons des portes que la pente laisse au-dessus de leur rue : un palier devant le seuil, et une volée le long du mur.
 *  MyEdO/game#7264 */
import { dansLeContour } from '../../geometry/contour';
import type { SolBati } from './terrasses';

type Point = { x: number; y: number };
/** Un seuil au plan relevé : son milieu, sa normale vers la rue, sa largeur et son niveau (m). */
export interface Seuil { x: number; z: number; nx: number; nz: number; largeur: number; niveau: number }

/** La hauteur (m) d'où un seuil demande un perron ; dessous, la rue le rejoint. */
const PERRON_M = 0.35;
/** La largeur (m) d'une porte où passe une charrette : la rue la rejoint toujours. */
const CHARRETIERE_M = 2;
/** La profondeur (m) d'un perron, ce qu'il déborde de chaque côté de sa porte, et le passage qu'il laisse à la rue. */
const PROFONDEUR_M = 1.15, DEBORD_M = 0.25, PASSAGE_M = 1;
/** Le giron et la hauteur (m) d'une marche, et la longueur (m) au plus d'une volée. */
const GIRON_M = 0.29, CONTREMARCHE_M = 0.17, VOLEE_M = 6;
/** L'écart (m) des points où se cherche la place d'un perron. */
const PAS_M = 0.4;

/** Les perrons de `seuils` sur le sol `rue`, hors de ce que `occupe` tient déjà ; `servis` dit les seuils qui en ont un. */
export function perronsDe(seuils: readonly Seuil[], rue: (p: Point) => number, occupe: (p: Point) => boolean) {
  const sols: SolBati[] = [], servis = new Set<Seuil>();
  const devant = seuils.map((s) => ({ s, p: { x: s.x + s.nx * PROFONDEUR_M / 2, y: s.z + s.nz * PROFONDEUR_M / 2 } }));
  for (const { s, p } of devant) {
    if (s.largeur >= CHARRETIERE_M || s.niveau - rue(p) < PERRON_M) continue;
    const bord = s.largeur / 2 + DEBORD_M;
    const volees = [-1, 1].flatMap((sens) => {
      const au = (u: number, v: number): Point => ({ x: s.x - s.nz * u * sens + s.nx * v, y: s.z + s.nx * u * sens + s.nz * v });
      let l = 0, bas = 0;
      for (let tour = 0; tour < 4; tour++) {
        bas = rue(au(bord + l, PROFONDEUR_M / 2));
        l = Math.max(1, Math.round((s.niveau - bas) / CONTREMARCHE_M)) * GIRON_M;
      }
      if (s.niveau - bas < CONTREMARCHE_M || l > VOLEE_M) return [];
      const fin = bord + l, emprise = [au(-bord, 0), au(fin + PASSAGE_M, 0), au(fin + PASSAGE_M, PROFONDEUR_M), au(-bord, PROFONDEUR_M)];
      for (let u = -bord; u <= fin + PASSAGE_M; u += PAS_M) for (let v = PAS_M / 2; v <= PROFONDEUR_M + PASSAGE_M; v += PAS_M) if (occupe(au(u, v))) return [];
      if (sols.some((d) => emprise.some((q) => dansLeContour(q, d.contour)) || d.contour.some((q) => dansLeContour(q, emprise)))) return [];
      if (devant.some((d) => d.s !== s && dansLeContour(d.p, emprise))) return [];
      return [{ l, contours: [[au(-bord, 0), au(-bord, PROFONDEUR_M), au(bord, PROFONDEUR_M), au(bord, 0)], [au(fin, 0), au(fin, PROFONDEUR_M), au(bord, PROFONDEUR_M), au(bord, 0)]], pied: au(fin, 0), bas }];
    });
    const volee = volees.sort((a, b) => a.l - b.l)[0];
    if (!volee) continue;
    const { l, contours: [palier, marches], pied, bas } = volee, tete = marches[3];
    servis.add(s);
    sols.push({ contour: palier, altitude: () => s.niveau, marches: true }, {
      contour: marches, marches: true,
      altitude: (x, z) => bas + (s.niveau - bas) * Math.min(1, Math.max(0, ((x - pied.x) * (tete.x - pied.x) + (z - pied.y) * (tete.y - pied.y)) / (l * l))),
    });
  }
  return { sols, servis };
}
