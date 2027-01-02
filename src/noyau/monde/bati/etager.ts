/** Le bâti levé sur les courbes de niveau de la scène : une maison d'un bloc, à son niveau, sur son soubassement ; ce qui
 *  n'est d'aucune maison (clôture, courtine) suit la pente. MyEdO/game#7264 */
import { carreDeLaDistanceAuSegment, coupeSelonLEcart, dansLeContour } from '../../../geometry/contour';
import { EN_L_AIR_M, type AltitudeDeLaScene } from '../altitude';
import { atelierDeBati, matiereParee, type FaceDeBati, type PieceDeBati, type PointDeBati, type UvDeBati } from './atelier';
import type { Scene } from '../scene';
import { emprisesDuBati } from './angles';
import { appareilDe, couleur } from './lot';
import { parement } from './ouvragesFluviaux';

type Point = { x: number; y: number };

/** La longueur au sol (m) au plus d'une face qui suit la pente. */
const TRONCON_M = 2;
/** La marche (m) sous laquelle une maison pose à même la rue. */
const MARCHE_M = 0.01;
/** Ce que s'enfonce (m) sous la rue le pied d'un ouvrage qui s'y dresse. */
const ENFOUI_M = 0.6;
/** La saillie (m) dont un pied posé devant le mur de sa maison descend à la rue avec lui : un talus, un contrefort, un pilier. */
const DEVANT_LE_MUR_M = 0.25;

/** Les points `m` sont-ils de part et d'autre d'un mur de terrasse : deux d'entre eux plus écartés en altitude qu'en plan ? */
const aCheval = (m: readonly (readonly number[])[], hauteurs: readonly number[]) =>
  m.some((p, i) => m.some((q, j) => Math.abs(hauteurs[i] - hauteurs[j]) > MARCHE_M + Math.hypot(p[0] - q[0], p[2] - q[2])));

/** La face `f` coupée en tronçons, chaque sommet levé de l'altitude `a` de son point, son pied `enfoui` (m) ; d'une
 *  `cloture`, le tronçon à cheval sur un mur de terrasse se lève d'un bloc. */
function epouser(f: FaceDeBati, a: AltitudeDeLaScene['a'], cloture: boolean, enfoui: number): FaceDeBati[] {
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
  return morceaux.map((m) => {
    const milieu = (axe: number) => (Math.min(...m.map((p) => p[axe])) + Math.max(...m.map((p) => p[axe]))) / 2;
    let hauteurs = m.map(([x, y, z]) => a(x, z, y));
    if (cloture && aCheval(m, hauteurs)) hauteurs = m.map(() => a(milieu(0), milieu(2)));
    return {
      ...f,
      pts: m.map(([x, y, z], i): PointDeBati => [x, (y > MARCHE_M ? y : y - enfoui) + hauteurs[i], z]),
      uv: m.map((p): UvDeBati => [p[3], p[4]]),
    };
  });
}

/** La face `f` d'une maison de contour `contour`, que la rue déchausse : ce qui se dresse devant son mur descend de `chute` (m, négative)
 *  sous son pied, jusque dans la rue. */
function descendreALaRue(f: FaceDeBati, contour: readonly Point[], chute: (x: number, z: number) => number): FaceDeBati {
  if (f.pts.every(([, y]) => y <= MARCHE_M)) return f;
  const dehors = ([x, y, z]: PointDeBati) => y <= MARCHE_M && !dansLeContour({ x, y: z }, contour)
    && contour.every((p, i) => carreDeLaDistanceAuSegment({ x, y: z }, p, contour[(i + 1) % contour.length]) > DEVANT_LE_MUR_M ** 2);
  const pieds = f.pts.map(dehors);
  if (!pieds.includes(true)) return f;
  const pts = f.pts.map(([x, y, z], i): PointDeBati => (pieds[i] ? [x, y + chute(x, z), z] : [x, y, z]));
  // Le dessin du parement se prolonge, à l'échelle de la face.
  const uv = f.uv.map(([u, v], i): UvDeBati => {
    if (!pieds[i]) return [u, v];
    const voisins = [i - 1, i + 1].map((k) => (k + f.pts.length) % f.pts.length), k = voisins.find((j) => f.pts[j][1] > MARCHE_M);
    if (k === undefined) return [u, v];
    const part = (f.pts[i][1] - pts[i][1]) / (f.pts[k][1] - f.pts[i][1]);
    return [u + (u - f.uv[k][0]) * part, v + (v - f.uv[k][1]) * part];
  });
  return { ...f, pts, uv };
}

/** L'altitude où tient chaque point d'une courtine de sommets `pts` : son pied sur la rue, le reste droit d'un bout à l'autre,
 *  de plain-pied avec ses tours. */
function deTourATour(pts: readonly PointDeBati[], { a, rue }: AltitudeDeLaScene): AltitudeDeLaScene['a'] {
  const loinDe = ([x, , z]: PointDeBati) => pts.reduce((p, q) => (Math.hypot(q[0] - x, q[2] - z) > Math.hypot(p[0] - x, p[2] - z) ? q : p));
  const de = loinDe(pts[0]), vers = loinDe(de), [dx, dz] = [vers[0] - de[0], vers[2] - de[2]], l2 = dx * dx + dz * dz || 1;
  const bas = a(de[0], de[2], EN_L_AIR_M), haut = a(vers[0], vers[2], EN_L_AIR_M);
  return (x, z, y = 0) => {
    const part = Math.min(1, Math.max(0, y / EN_L_AIR_M));
    return (1 - part) * rue(x, z) + part * (bas + (haut - bas) * ((x - de[0]) * dx + (z - de[2]) * dz) / l2);
  };
}

/** Les `pieces` de `scene` levées, chacune au sortir de `finir`, et le soubassement des maisons que la rue déchausse. */
export function* leverLesPieces(pieces: readonly PieceDeBati[], finir: (p: PieceDeBati) => PieceDeBati, altitude: AltitudeDeLaScene, scene: Scene): Generator<PieceDeBati> {
  const plans = emprisesDuBati(scene), clotures = new Set(scene.emprises?.filter((e) => e.batisseur?.type === 'cloture').map((e) => e.id));
  const { x0, y0, x1, y1 } = altitude.etendue, dedans = ([x, , z]: PointDeBati) => x > x0 && x < x1 && z > y0 && z < y1;
  const soubassements = atelierDeBati(), batisseurs = new Map(scene.emprises?.map((e) => [e.id, e.batisseur]));
  const dechaussees = new Map<string, { contour: readonly Point[]; altitude: number }>();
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
    dechaussees.set(id, { contour, altitude: h });
    soubassements.rattacher(id, null, 'masse');
    const b = batisseurs.get(id), mat = b?.type === 'maisonMarchande' && appareilDe(b.genre), pierre = mat ? { mat: matiereParee(mat, b.parement), teinte: couleur(b.pierre) } : undefined;
    contour.forEach((p, i) => parement(soubassements, p, contour[(i + 1) % contour.length], 0, pied - h - ENFOUI_M, pierre));
  }
  const courtines = new Map<string, AltitudeDeLaScene['a']>(), courtineDe = (emprise: string) => {
    const deja = courtines.get(emprise) ?? deTourATour(pieces.filter((p) => p.emprise === emprise).flatMap((p) => finir(p).faces.flatMap((f) => f.pts)), altitude);
    courtines.set(emprise, deja);
    return deja;
  };
  const lever = (p: PieceDeBati): PieceDeBati => {
    const niveau = altitude.deLEmprise(p.emprise);
    // Une clôture suit la rue sur toute sa hauteur.
    const cloture = clotures.has(p.emprise), sommets = p.faces.flatMap((f) => f.pts), enfoui = sommets.some(([, y]) => y > MARCHE_M) ? ENFOUI_M : 0;
    if (niveau === undefined) return sommets.some(dedans) ? { ...p, faces: p.faces.flatMap((f) => epouser(f, cloture ? altitude.rue : courtineDe(p.emprise), cloture, enfoui)) } : p;
    return niveau ? { ...p, ...(p.usure && { usure: { ...p.usure, pied: niveau } }), faces: p.faces.map((f) => ({ ...f, pts: f.pts.map(([x, y, z]): PointDeBati => [x, y + niveau, z]) })) } : p;
  };
  /** Le pied de ce qui se dresse devant le mur d'une maison que la rue déchausse. */
  const chausser = (p: PieceDeBati): PieceDeBati => {
    const maison = dechaussees.get(p.emprise);
    return maison && !p.dedans ? { ...p, faces: p.faces.map((f) => descendreALaRue(f, maison.contour, (x, z) => Math.min(0, altitude.rue(x, z) - maison.altitude) - ENFOUI_M)) } : p;
  };
  for (const p of pieces) yield lever(chausser(finir(p)));
  for (const p of soubassements.pieces) yield lever(p);
}
