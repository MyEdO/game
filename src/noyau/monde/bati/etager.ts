/** Le bâti levé sur les courbes de niveau de la scène : une maison d'un bloc, à son niveau, sur son soubassement ; ce qui
 *  n'est d'aucune maison (clôture, courtine) suit la pente. MyEdO/game#7264 */
import { coupeSelonLEcart } from '../../../geometry/contour';
import type { AltitudeDeLaScene } from '../altitude';
import { atelierDeBati, type FaceDeBati, type PieceDeBati, type PointDeBati, type UvDeBati } from './atelier';
import type { Scene } from '../scene';
import { emprisesDuBati } from './angles';
import { parement } from './ouvragesFluviaux';

/** La longueur au sol (m) au plus d'une face qui suit la pente. */
const TRONCON_M = 2;
/** La marche (m) sous laquelle une maison pose à même la rue. */
const MARCHE_M = 0.01;
/** Ce que s'enfonce (m) sous la rue le pied d'un ouvrage. */
const ENFOUI_M = 0.6;

/** La face `f` coupée en tronçons, chaque sommet levé de l'altitude `a` de son point, son pied enfoui. */
function epouser(f: FaceDeBati, a: AltitudeDeLaScene['a']): FaceDeBati[] {
  let morceaux: (readonly number[])[][] = [f.pts.map((p, i) => [...p, ...f.uv[i]])];
  for (const axe of [0, 2]) morceaux = morceaux.flatMap((m) => {
    const v = m.map((p) => p[axe]), fin = Math.max(...v), tranches: (readonly number[])[][] = [];
    let reste = m;
    for (let borne = TRONCON_M * (Math.floor(Math.min(...v) / TRONCON_M) + 1); borne < fin; borne += TRONCON_M) {
      const [suite, tranche] = coupeSelonLEcart(reste, reste.map((p) => p[axe] - borne));
      if (tranche.length > 2) tranches.push(tranche);
      reste = suite;
    }
    if (reste.length > 2) tranches.push(reste);
    return tranches;
  });
  return morceaux.map((m) => ({
    ...f,
    pts: m.map(([x, y, z]): PointDeBati => [x, (y > MARCHE_M ? y : y - ENFOUI_M) + a(x, z, y), z]),
    uv: m.map((p): UvDeBati => [p[3], p[4]]),
  }));
}

/** Les `pieces` de `scene` levées, et le soubassement des maisons que la rue déchausse. */
export function leverLesPieces(pieces: readonly PieceDeBati[], altitude: AltitudeDeLaScene, scene: Scene): PieceDeBati[] {
  const plans = emprisesDuBati(scene), clotures = new Set(scene.emprises?.filter((e) => e.batisseur?.type === 'cloture').map((e) => e.id));
  const { x0, y0, x1, y1 } = altitude.etendue, dedans = ([x, , z]: PointDeBati) => x > x0 && x < x1 && z > y0 && z < y1;
  const soubassements = atelierDeBati();
  for (const { id, altitude: h } of altitude.maisons) {
    const plan = plans.get(id);
    if (!plan) continue;
    const { anneau, sens } = plan, contour = anneau.map(([x, y]) => ({ x, y }));
    if (sens < 0) contour.reverse();
    const pied = Math.min(...contour.flatMap((p, i) => {
      const q = contour[(i + 1) % contour.length];
      return [altitude.rue(p.x, p.y), altitude.rue((p.x + q.x) / 2, (p.y + q.y) / 2)];
    }));
    if (h - pied < MARCHE_M) continue;
    soubassements.rattacher(id, null, 'masse');
    contour.forEach((p, i) => parement(soubassements, p, contour[(i + 1) % contour.length], 0, pied - h - ENFOUI_M));
  }
  return [...pieces, ...soubassements.pieces].map((p) => {
    const niveau = altitude.deLEmprise(p.emprise);
    // Une clôture suit la rue sur toute sa hauteur ; la courtine rejoint de plain-pied la ronde de ses tours.
    const a = clotures.has(p.emprise) ? altitude.rue : altitude.a;
    if (niveau === undefined) return p.faces.some((f) => f.pts.some(dedans)) ? { ...p, faces: p.faces.flatMap((f) => epouser(f, a)) } : p;
    return niveau ? { ...p, ...(p.usure && { usure: { ...p.usure, pied: niveau } }), faces: p.faces.map((f) => ({ ...f, pts: f.pts.map(([x, y, z]): PointDeBati => [x, y + niveau, z]) })) } : p;
  });
}
