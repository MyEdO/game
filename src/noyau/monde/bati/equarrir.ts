/** Le bois d'une maison délabrée, équarri à la hache : ses pièces droites perdent leur fil à plomb et leurs arêtes. MyEdO/game#7949 */
import type { FaceDeBati, PieceDeBati, PointDeBati, UvDeBati } from './atelier';

const { hypot, max, min, round, sin } = Math;
const BOIS = new Set(['oak', 'ash', 'worn']);
/** Sous cette longueur, une pièce reste droite ; d'un nœud au suivant ; et ce dont une arête s'écarte au plus (m). */
const LONG_M = 0.9, NOEUD_M = 0.55, ECART_M = 0.022;
/** L'épaisseur (m) sous laquelle une planche ne s'équarrit pas. */
const MINCE_M = 0.07;

const vers = (a: readonly number[], b: readonly number[], t: number) => a.map((c, i) => c + (b[i] - c) * t);
/** Ce dont le point `p` s'écarte, d'un seul tenant dans tout l'espace : deux faces qui se touchent s'y touchent encore. */
const deplace = ([x, y, z]: PointDeBati, ecart: number): PointDeBati => [
  x + ecart * (0.6 * sin(4.1 * y + 2.3 * z + 3.7 * x) + 0.4 * sin(17 * y + 13 * x + 5 * z)),
  y + 0.5 * ecart * (0.6 * sin(3.9 * x + 4.3 * z + 1.1 * y) + 0.4 * sin(19 * x + 15 * z + 7 * y)),
  z + ecart * (0.6 * sin(4.7 * y + 2.9 * x + 3.1 * z + 2) + 0.4 * sin(16 * y + 11 * z + 6 * x + 1)),
];

/** La pièce `p`, ses faces recoupées d'un nœud au suivant et déplacées ; elle-même si elle n'est pas un bois droit de quelque longueur. */
export function equarrir(p: PieceDeBati): PieceDeBati {
  if ((p.prim !== 'rod' && p.prim !== 'box') || !p.faces.every((f) => BOIS.has(f.mat) && f.pts.length === 4)) return p;
  const cotes = p.faces.map(({ pts: [a, b, c] }) => [hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), hypot(c[0] - b[0], c[1] - b[1], c[2] - b[2])]);
  const long = max(...cotes.flat()), mince = min(...cotes.flat());
  if (long < LONG_M || mince < MINCE_M) return p;
  const n = max(2, round(long / NOEUD_M)), ecart = min(ECART_M, 0.14 * mince);
  const faces = p.faces.flatMap((f, k): FaceDeBati[] => {
    const deLong = cotes[k][0] > 0.99 * long, detravers = !deLong && cotes[k][1] > 0.99 * long;
    if (!deLong && !detravers) return [{ ...f, pts: f.pts.map((q) => deplace(q, ecart)) }];
    // Le fil court de `a` à `b`, puis de `d` à `c`.
    const rangs = deLong ? [0, 1, 2, 3] : [1, 2, 3, 0], [a, b, c, d] = rangs.map((i) => f.pts[i]), [ua, ub, uc, ud] = rangs.map((i) => f.uv[i]);
    return Array.from({ length: n }, (_, i) => {
      const [t, T] = [i / n, (i + 1) / n];
      const pts = [vers(a, b, t), vers(a, b, T), vers(d, c, T), vers(d, c, t)] as PointDeBati[], uv = [vers(ua, ub, t), vers(ua, ub, T), vers(ud, uc, T), vers(ud, uc, t)] as UvDeBati[];
      return { ...f, pts: pts.map((q) => deplace(q, ecart)), uv };
    });
  });
  return { ...p, faces };
}
