/** Ce qu'une façade montre de loin : la seule face du dehors de ses bois. MyEdO/game#7374 */
import { boite, normale, normaleDehors, scal, unitaire, type Emprise3 } from './angles';
import type { FaceDeBati, PieceDeBati, PointDeBati } from './atelier';

/** L'épaisseur (m) au-delà de laquelle un bois est une saillie, qui se voit de côté. */
const SAILLIE_M = 0.4;
/** Le cosinus au-delà duquel une face regarde le dehors de son mur. */
const DE_FACE = 0.9;

const milieuDe = ({ lo, hi }: ReturnType<typeof boite>): PointDeBati => [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2];

/** Le côté de l'anneau de `e` le plus proche du point `c`, au plan. */
function coteLePlusProche({ anneau }: Emprise3, c: PointDeBati): number {
  let proche = 0, dmin = Infinity;
  anneau.forEach(([x0, z0], j) => {
    const [x1, z1] = anneau[(j + 1) % anneau.length], dx = x1 - x0, dz = z1 - z0, l2 = dx * dx + dz * dz;
    const t = l2 ? Math.max(0, Math.min(1, ((c[0] - x0) * dx + (c[2] - z0) * dz) / l2)) : 0;
    const d = Math.hypot(c[0] - x0 - t * dx, c[2] - z0 - t * dz);
    if (d < dmin) [proche, dmin] = [j, d];
  });
  return proche;
}

/** Les faces de `p` qui se voient de loin : d'un bois plaqué au mur de `e`, celle du dehors ; de toute autre pièce, toutes. */
export function facesAuLoin(p: PieceDeBati, e: Emprise3 | undefined): FaceDeBati[] {
  if (!e || (p.prim !== 'box' && p.prim !== 'rod')) return p.faces;
  const c = milieuDe(boite(p.faces.map((f) => f.pts))), n = normaleDehors(e, p.cote ?? coteLePlusProche(e, c));
  const avance = p.faces.map((f) => scal(milieuDe(boite([f.pts])), n)), saillie = Math.max(...avance) - Math.min(...avance);
  if (saillie > SAILLIE_M) return p.faces;
  const dehors = p.faces.filter((f, i) => {
    const m = unitaire(normale(f.pts));
    return m && Math.abs(scal(m, n)) > DE_FACE && avance[i] > scal(c, n);
  });
  return dehors.length ? dehors : p.faces;
}
