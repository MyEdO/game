/** Ce qu'une façade montre de loin : la seule face du dehors de ses bois, puis ses seules faces larges. MyEdO/game#7374 */
import { aire, boite, normale, normaleDehors, norme, scal, unitaire, type Emprise3 } from './angles';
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

/** La largeur (m) sous laquelle une face vue de l'horizon tient en un pixel ou deux. */
const FACE_D_HORIZON_M = 0.2;
/** La part de sa surface qu'une pièce montre en faces larges quand elle est un plan en relief ; en deçà, elle est faite de facettes. */
const PART_D_UN_PLAN = 0.6;
const largeur = ({ pts }: FaceDeBati) => aire(pts) / Math.max(...pts.flatMap((a, i) => pts.slice(i + 1).map((b) => norme([a[0] - b[0], a[1] - b[1], a[2] - b[2]]))));
/** Celles des `faces` d'une pièce qui se voient encore de l'horizon : une colonne ou une statue, d'un bloc ; ni un fil, ni le relief
 *  posé sur un mur. */
export function facesALHorizon({ prim, faces }: Pick<PieceDeBati, 'prim' | 'faces'>): FaceDeBati[] {
  const larges = faces.filter((f) => largeur(f) >= FACE_D_HORIZON_M), surface = (celles: readonly FaceDeBati[]) => celles.reduce((n, f) => n + aire(f.pts), 0);
  if ((prim !== 'cyl' && prim !== 'sculpture') || surface(larges) >= PART_D_UN_PLAN * surface(faces)) return larges;
  const n = unitaire(normale(faces.reduce((a, b) => (aire(b.pts) > aire(a.pts) ? b : a)).pts)), profondeurs = n ? faces.flatMap((f) => f.pts.map((p) => scal(p, n))) : [0];
  return profondeurs.reduce((a, b) => Math.max(a, b)) - profondeurs.reduce((a, b) => Math.min(a, b)) < FACE_D_HORIZON_M ? larges : faces;
}
