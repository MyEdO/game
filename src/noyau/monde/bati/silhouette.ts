/**
 * La silhouette d'une maison marchande : ses pans creusés à rives retroussées, son faîte affaissé, ses cheminées coudées,
 * ses flèches à la pointe recourbée et son dévers. Le comble se bâtit droit ; ses pièces se déforment ensuite, chaque point selon sa place
 * au plan : ce que le toit porte le suit, et deux faces voisines restent jointes. MyEdO/game#7652
 */
import { carreDeLaDistanceAuSegment, coupeSelonLEcart, dansLeContour } from '../../../geometry/contour';
import { sceneMetresPerTile } from '../../../geometry/grid';
import type { Emprise, Scene } from '../scene';
import { trianglesDeLaFace, type FaceDeBati, type PieceDeBati, type PointDeBati, type UvDeBati } from './atelier';
import type { Conduit } from './cheminees';
import { lotDe } from './lot';

type Releve = Pick<Scene, 'metresPerTile' | 'origineDuReleve'>;
type Point = { x: number; y: number };

/** La part de la pente gardée à l'égout d'un pan creusé, et la levée (m) d'une rive à une portée donnée du mur (m). */
const PENTE_A_L_EGOUT = 0.5, LEVEE_M = 0.26, PORTEE_M = 0.8;
/** L'affaissement d'un faîte par mètre de long, et le plus grand (m). */
const AFFAISSEMENT = { legere: { parM: 0.018, max: 0.24 }, forte: { parM: 0.04, max: 0.55 } };
/** Les parts de la montée où se coupe un pan creusé, et celles de la longueur où se coupe un faîte affaissé. */
const COUPES_DU_PAN = [0.15, 0.35, 0.6], COUPES_DU_FAITE = [0, 1 / 4, 1 / 2, 3 / 4, 1];
/** Les mêmes coupes sous des bardeaux posés un à un, assez serrées pour que le toit ne les perce pas ; la montée part de l'égout, sous le mur. */
const COUPES_SOUS_LES_BARDEAUX = { montee: Array.from({ length: 19 }, (_, i) => (i - 4) / 14), avance: Array.from({ length: 13 }, (_, i) => i / 12) };
/** L'étendue (m) sous laquelle une face se déplace sans se couper. */
const FACE_ENTIERE_M = 1.2;
/** De part et d'autre du toit (m), ce qu'une tourelle a de pris dans lui : elle le suit là, et s'en tient droite au-dessus. */
const SOLIN_M = 0.2;
/** Le rang, dans les valeurs d'un sommet, de sa montée du mur au faîte et de son avance le long du faîte. */
const MONTEE = 5, AVANCE = 6;
/** Sous l'égout, la hauteur (m) d'où une pièce commence à suivre la rive, et celle où elle la suit toute. */
const PIED_DE_RIVE_M = 0.55, TETE_DE_RIVE_M = 0.15;
/** Une cheminée coudée : ce qui en reste droit sur le toit (m), la hauteur du coude (m), et son écart par mètre dessous et dessus. */
const COUDE = { droitM: 0.3, hautM: 0.75, dessous: 0.34, dessus: -0.09, rayonM: 1.05 };
/** Une pointe recourbée : son écart, en rayons de la tourelle, et sa chute, en flèches. */
const POINTE = { ecart: 1.15, chute: 0.1 }, COUPES_DE_LA_FLECHE = [0.3, 0.45, 0.72, 0.84];
/** Un fût tortueux : ses écarts, en rayons de la tourelle, dans la direction de sa pointe et en travers, du faîte de la maison à sa coiffe. */
const devieDuFut = (s: number): readonly [number, number] => [0.62 * Math.sin(1.7 * Math.PI * s) * s ** 1.2, 0.4 * Math.sin(2.6 * Math.PI * s) * s];
const COUPES_DU_FUT = [0.1, 0.22, 0.34, 0.46, 0.58, 0.7, 0.8, 0.9];

const borne = (v: number) => Math.min(1, Math.max(0, v));

/** Ce qui déforme les pièces de l'emprise `e`, ou rien : le déplacement d'un point du relevé, et les écarts signés où ses
 *  faces se coupent avant de plier. */
function deformationDe(e: Emprise, scene: Releve, sorties: readonly Conduit[]) {
  const maison = e.batisseur;
  if (maison?.type !== 'maisonMarchande') return undefined;
  const pointues = (maison.tourelles ?? []).filter((t) => t.recourbee || t.tortueuse);
  const coudees = maison.cheminees === 'coudees' ? sorties : [];
  if (!maison.rives && !maison.affaissement && !maison.devers && !pointues.length && !coudees.length) return undefined;
  const { ring, repere, comble } = lotDe(e, scene), { h, rise } = maison, m = sceneMetresPerTile(scene), o = scene.origineDuReleve!;
  const ca = Math.cos(repere.a), sa = Math.sin(repere.a), anneau = ring.map(([x, y]) => ({ x, y }));
  const plancher = h - PIED_DE_RIVE_M;
  const auLot = (x: number, z: number): Point => ({ x: ca * (x - repere.x) + sa * (z - repere.z), y: ca * (z - repere.z) - sa * (x - repere.x) });
  const tours = (maison.tourelles ?? []).map((t) => ({ ...t, centre: { x: o.x + t.x * m, y: o.z + t.y * m } }));

  const faites = comble.lignes().filter((l) => l.sorte === 'faitage').map(({ a, b }) => ({ a, b, l: Math.hypot(b[0] - a[0], b[2] - a[2]) }));
  const long = faites.reduce<(typeof faites)[number] | undefined>((p, q) => (p && p.l >= q.l ? p : q), undefined);
  const degre = maison.affaissement && AFFAISSEMENT[maison.affaissement], creux = degre && long ? Math.min(degre.max, long.l * degre.parM) : 0;
  const leLong = (p: Point) => (long ? ((p.x - long.a[0]) * (long.b[0] - long.a[0]) + (p.y - long.a[2]) * (long.b[2] - long.a[2])) / (long.l * long.l) : 0);
  const pente = (p: Point) => (rise ? (comble.hauteur(p.x, p.y) - h) / rise : 0), montee = (p: Point) => borne(pente(p));

  function affaisse(x: number, y: number, z: number) {
    if (!maison || y < plancher) return 0;
    const p = auLot(x, z), t = montee(p), toit = t * rise;
    if (tours.some((tour) => {
      const d = Math.hypot(x - tour.centre.x, z - tour.centre.y);
      return (d <= tour.radiusM * 1.02 && !(Math.abs(y - h - toit) < SOLIN_M && dansLeContour(p, anneau))) || (y > h + tour.futM - 0.5 && d < tour.radiusM * 1.3);
    })) return 0;
    const rive = borne(1 - toit);
    const suit = borne((y - (h - PIED_DE_RIVE_M * rive)) / Math.max(1e-6, toit - TETE_DE_RIVE_M * rive + PIED_DE_RIVE_M * rive));
    const pli = maison.type === 'maisonMarchande' && maison.rives ? -(1 - PENTE_A_L_EGOUT) * t * (1 - t) * rise : 0;
    const q = leLong(p), fleche = -creux * t * Math.max(0, 4 * q * (1 - q));
    let levee = 0;
    if (maison.type === 'maisonMarchande' && maison.rives && !dansLeContour(p, anneau)) {
      const d2 = Math.min(...anneau.map((a, i) => carreDeLaDistanceAuSegment(p, a, anneau[(i + 1) % anneau.length])));
      levee = LEVEE_M * Math.min(1.5, d2 / PORTEE_M ** 2);
    }
    return suit * (pli + fleche + levee);
  }

  const cheminees = coudees.map((c) => {
    const x = c.contour.reduce((s, p) => s + p.x, 0) / c.contour.length, z = c.contour.reduce((s, p) => s + p.y, 0) / c.contour.length, p = auLot(x, z);
    const sens = e.graine % 2 ? 1 : -1;
    // Le coude penche le long du faîte : une souche ne rentre pas dans un pan.
    const [u, v] = long ? [(long.b[0] - long.a[0]) / long.l, (long.b[2] - long.a[2]) / long.l] : [0, 1];
    return { x, z, pied: comble.hauteur(p.x, p.y) + COUDE.droitM, dx: sens * (ca * u - sa * v), dz: sens * (sa * u + ca * v) };
  });
  const cheminee = (x: number, y: number, z: number) => cheminees.find((c) => y > c.pied - 0.02 && Math.hypot(x - c.x, z - c.z) < COUDE.rayonM);
  const fleches = tours.filter((t) => t.recourbee || t.tortueuse).map((t, i) => {
    const pied = h + t.futM, faite = Math.min(h + rise, pied);
    return { ...t.centre, depart: t.tortueuse ? faite : pied, pied, r: t.radiusM, haut: t.flecheM, angle: e.graine * 2.4 + i * 1.9, recourbee: t.recourbee, tortueuse: t.tortueuse };
  });

  /** Où une maison penchée quitte l'aplomb : à l'étage qui surmonte sa ronde, sinon au sol. */
  const charniere = maison.niveauDeRonde === undefined ? 0 : (maison.niveauDeRonde + 1) * maison.story, { devers } = maison;
  const pencher = (p: PointDeBati): PointDeBati => {
    if (!devers || p[1] <= charniere) return p;
    const d = devers.auFaiteM * (p[1] - charniere) / (h + rise - charniere), a = devers.lacet * Math.PI / 180;
    return [p[0] + d * Math.sin(a), p[1], p[2] - d * Math.cos(a)];
  };
  /** Où va le point `p`, la maison d'aplomb. */
  const plierLe = ([x, y, z]: PointDeBati): PointDeBati => {
    const c = cheminee(x, y, z);
    if (c) {
      const v = Math.max(0, y - c.pied), d = COUDE.dessous * Math.min(v, COUDE.hautM) + COUDE.dessus * Math.max(0, v - COUDE.hautM);
      return [x + c.dx * d, y + affaisse(c.x, y, c.z), z + c.dz * d];
    }
    const f = fleches.find((t) => y > t.depart && Math.hypot(x - t.x, z - t.y) < t.r * 1.3);
    if (f) {
      const s = f.recourbee ? Math.max(0, (y - f.pied) / f.haut) : 0, [long, travers] = f.tortueuse ? devieDuFut(borne((y - f.depart) / (f.pied - f.depart))) : [0, 0];
      const d = f.r * (POINTE.ecart * s ** 2.4 + long), t = f.r * travers, c = Math.cos(f.angle), q = Math.sin(f.angle);
      return [x + d * c - t * q, y - POINTE.chute * f.haut * Math.max(0, s - 0.5) ** 2 * 4, z + d * q + t * c];
    }
    return [x, y + affaisse(x, y, z), z];
  };
  /** Où se coupe une face : le rang d'une des valeurs d'un sommet (sa cote, sa montée ou son avance le long du faîte) et ses niveaux. */
  const coupesDuPli = (pts: readonly PointDeBati[], sousBardeaux: boolean): [number, readonly number[]][] => {
    const haut = Math.max(...pts.map((p) => p[1])), [x, , z] = pts[0];
    if (haut < plancher) return [];
    const c = cheminees.find((k) => haut > k.pied && Math.hypot(x - k.x, z - k.z) < COUDE.rayonM), f = fleches.find((k) => haut > k.depart && Math.hypot(x - k.x, z - k.y) < k.r * 1.3);
    if (c) return [[1, [c.pied, c.pied + COUDE.hautM]]];
    if (f) return [[1, [...(f.tortueuse ? [f.depart, ...COUPES_DU_FUT.map((s) => f.depart + s * (f.pied - f.depart))] : []), ...(f.recourbee ? COUPES_DE_LA_FLECHE.map((s) => f.pied + s * f.haut) : [])]]];
    if (!(maison.rives || creux) || haut <= h + 0.02 || pts.every((p) => Math.hypot(p[0] - pts[0][0], p[1] - pts[0][1], p[2] - pts[0][2]) < FACE_ENTIERE_M) || pts.every(([u, , v]) => !montee(auLot(u, v)))) return [];
    if (sousBardeaux) return [[1, [plancher]], [MONTEE, COUPES_SOUS_LES_BARDEAUX.montee], [AVANCE, COUPES_SOUS_LES_BARDEAUX.avance]];
    return [[1, [plancher]] as [number, readonly number[]], ...(maison.rives ? [[MONTEE, COUPES_DU_PAN] as [number, readonly number[]]] : []), ...(creux ? [[AVANCE, COUPES_DU_FAITE] as [number, readonly number[]]] : [])];
  };
  /** Le toit d'une maison délabrée porte ses bardeaux un à un (`tuilesBranlantes.ts`). */
  const porteDesBardeaux = (matiere: string) => matiere === 'roof' && !!maison.delabrement;
  const coupes = (pts: readonly PointDeBati[], matiere: string) => [...(devers ? [[1, [charniere]] as [number, readonly number[]]] : []), ...coupesDuPli(pts, porteDesBardeaux(matiere))];
  return { plancher: devers ? Math.min(plancher, charniere) : plancher, deplacer: (p: PointDeBati) => pencher(plierLe(p)), coupes, valeurs: ([x, , z]: PointDeBati) => { const p = auLot(x, z); return [(maison.delabrement ? pente : montee)(p), leLong(p)]; } };
}
type Deformation = NonNullable<ReturnType<typeof deformationDe>>;

export type Morceau = (readonly number[])[];
export const enTriangles = (m: Morceau): Morceau[] => trianglesDeLaFace(m.map(([x, y, z]): PointDeBati => [x, y, z])).map((tri) => tri.map((i) => m[i]));

/** `m` sans les sommets confondus avec le précédent. */
export const sansDoublon = (m: Morceau): Morceau => m.filter((p, i) => { const q = m[(i + m.length - 1) % m.length]; return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) > 1e-6; });

/** Le morceau `m` coupé au niveau `n` de sa valeur `rang` ; un morceau que ce niveau traverse plus d'une fois se coupe par triangles. */
function couper(m: Morceau, rang: number, n: number): Morceau[] {
  const ecarts = m.map((p) => p[rang] - n), passages = ecarts.filter((d, i) => d > 0 !== ecarts[(i + 1) % m.length] > 0).length;
  if (passages > 2) return enTriangles(m).flatMap((t) => couper(t, rang, n));
  return passages ? coupeSelonLEcart(m, ecarts).map(sansDoublon).filter((p) => p.length > 2) : [m];
}

/** Les morceaux de la face `f`, coupée là où elle plie, déplacés. */
function plier(f: FaceDeBati, { plancher, deplacer, coupes, valeurs }: Deformation): FaceDeBati[] {
  let morceaux: Morceau[] = [f.pts.map((p, i) => [...p, ...f.uv[i], ...valeurs(p)])];
  for (const [rang, niveaux] of coupes(f.pts, f.mat)) for (const n of niveaux) morceaux = morceaux.flatMap((m) => (m.some((p) => p[1] > plancher + 1e-6) ? couper(m, rang, n) : [m]));
  const poser = (m: Morceau): PointDeBati[] => m.map(([x, y, z]) => deplacer([x, y, z]));
  const bouge = (m: Morceau) => poser(m).some((q, i) => q.some((v, k) => v !== m[i][k]));
  // Au-delà de quatre sommets, un morceau se découpe tant qu'il est plan : plié, il n'aurait plus d'oreille.
  return morceaux.flatMap((m) => (m.length > 4 && bouge(m) ? enTriangles(m) : [m])).map((m) => ({ ...f, pts: poser(m), uv: m.map((p): UvDeBati => [p[3], p[4]]) }));
}

/** Ce qui déforme les maisons à silhouette de `scene`, dont les cheminées sortent par `conduits` : leurs pièces, et un point de l'une. */
export function silhouettesDe(scene: Scene, conduits: readonly Conduit[]) {
  const deformations = new Map((scene.emprises ?? []).flatMap((e) => {
    const d = deformationDe(e, scene, conduits.filter((c) => c.emprise === e.id && c.sortie));
    return d ? [[e.id, d] as const] : [];
  }));
  return {
    piece(p: PieceDeBati): PieceDeBati {
      const d = deformations.get(p.emprise);
      return d ? { ...p, faces: p.faces.flatMap((f) => plier(f, d)) } : p;
    },
    point: (emprise: string, p: PointDeBati): PointDeBati => deformations.get(emprise)?.deplacer(p) ?? p,
  };
}
