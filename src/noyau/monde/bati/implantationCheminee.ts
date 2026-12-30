import { RETOUR_DE_POSE_M } from '../../../data/schemas/piecesDArete';
import { carreDeLaDistanceAuSegment, dansLeContour, seCoupent } from '../../../geometry/contour';
import { EYE_H, RAYON_DE_L_OEIL_M } from '../relief';
import { passageEntreConduits } from '../volume/partsDesCases';
import { normaleDehors, type Emprise3 } from './angles';
import { distanceAuDebattement, vantauxDePorte } from './charniere';
import type { Conduit } from './cheminees';
import { type Comble, MARGE_SOUS_TOIT_M } from './combleHabitable';
import { coteDuPalier, DEMI_PALIER_RAD, HAUTEUR_RAMPE, ligneDeFoulee, SORTIE_DU_PALIER_M, type EscalierDuBati } from './escaliersDuBati';
import { boutsDeVolee, entrePoints, HAUTEUR_DE_TETE_M, type PlanDuBatiment } from '../batiment/plan';
import type { PorteDuBati } from './portesDuBati';
import type { Souche } from './toiture';
import { boucheLaVitre, type Vitre } from './vitres';

type Point = { x: number; y: number };
type Segment = { a: Point; b: Point };
type Dimensions = { largeur: number; profondeur: number };

/** Repère de base(x, z, a), en mètres du relevé. La bouche donne sur +Z local. */
export interface FoyerDuBati extends Dimensions {
  emprise: string;
  contour: Point[];
  x: number;
  z: number;
  a: number;
  /** Cote (m) où sa fumée sort d'un décor déjà posé, `contour` étant cette sortie ; absente d'un âtre que bâtit l'atelier. */
  departM?: number;
}

/** La gaine d'un foyer : une part de l'âtre bâti, ou la sortie de fumée d'un décor posé, serrées dans la même section. */
export function dimensionsDeGaine({ largeur, profondeur, departM }: Dimensions & Pick<FoyerDuBati, 'departM'>) {
  if (departM === undefined) return { largeur: Math.min(0.74, largeur * 0.68), profondeur: Math.min(0.53, profondeur * 0.72) };
  const [l, p] = largeur < profondeur ? [0.53, 0.74] : [0.74, 0.53];
  return { largeur: Math.min(l, largeur), profondeur: Math.min(p, profondeur) };
}

export function contourDuFoyer(x: number, z: number, a: number, largeur: number, profondeur: number) {
  const c = Math.cos(a), s = Math.sin(a), l = largeur / 2, d = profondeur / 2;
  const point = (u: number, v: number) => ({ x: x + c * u - s * v, y: z + s * u + c * v });
  return [point(-l, -d), point(l, -d), point(l, d), point(-l, d)];
}

const marge = RETOUR_DE_POSE_M + RAYON_DE_L_OEIL_M;
const passage = marge + RAYON_DE_L_OEIL_M;
const sortie = (c: EscalierDuBati): Point => ({
  x: c.x + Math.cos(c.angle) * (c.rayon + SORTIE_DU_PALIER_M),
  y: c.z + Math.sin(c.angle) * (c.rayon + SORTIE_DU_PALIER_M),
});

function ecart2(contour: readonly Point[], a: Point, b: Point) {
  if (dansLeContour(a, contour)) return 0;
  let d = Infinity;
  for (let i = 0; i < contour.length; i++) {
    const p = contour[i], q = contour[(i + 1) % contour.length];
    if (seCoupent(a, b, p, q)) return 0;
    d = Math.min(d, carreDeLaDistanceAuSegment(a, p, q), carreDeLaDistanceAuSegment(b, p, q), carreDeLaDistanceAuSegment(p, a, b));
  }
  return d;
}

/** Un contour et le cercle qui le tient. */
interface Rond { contour: readonly Point[]; centre: Point; rayon: number }
function rondDe(contour: readonly Point[]): Rond {
  const centre = { x: contour.reduce((t, p) => t + p.x, 0) / contour.length, y: contour.reduce((t, p) => t + p.y, 0) / contour.length };
  return { contour, centre, rayon: Math.max(...contour.map((p) => Math.hypot(p.x - centre.x, p.y - centre.y))) };
}
/** Le contour est-il à moins de `m` du segment `ab` ? Son cercle en écarte d'abord la plupart. */
const aMoinsDe = ({ contour, centre, rayon }: Rond, a: Point, b: Point, m: number) =>
  carreDeLaDistanceAuSegment(centre, a, b) < (rayon + m) ** 2 && ecart2(contour, a, b) < m ** 2;

export function passageDuConduit(plan: Emprise3, dedans: DedansDeMaison, vitres: readonly Vitre[] = []) {
  const niveaux = plan.niveaux?.map(({ anneau, bas, haut }) => ({ bas, haut, mur: anneau.map(([x, y]) => ({ x, y })) }));
  return (conduits: readonly Conduit[]) => {
    if (niveaux) for (const { bas, haut, mur } of niveaux) {
      for (const c of conduits) {
        if (c.bas >= haut || c.haut <= bas) continue;
        if (!dansLeContour(c.contour[0], mur)) return false;
        const rond = rondDe(c.contour);
        if (mur.some((a, i) => aMoinsDe(rond, a, mur[(i + 1) % mur.length], RETOUR_DE_POSE_M))) return false;
      }
    }
    return !vitres.some((v) => conduits.some((c) => boucheLaVitre(v, c))) && dedansDegage(dedans, conduits);
  };
}

/** Ce qu'un conduit laisse libre dans une maison : la vis d'une tour, ou le plan de son dedans et les vis de ses tourelles. */
export interface DedansDeMaison { vis?: EscalierDuBati; plan?: PlanDuBatiment; tourelles?: readonly EscalierDuBati[] }

function cagesEtLiaisons({ vis, plan, tourelles = [] }: DedansDeMaison) {
  const liaisons = tourelles.flatMap((c) => {
    const sol = coteDuPalier(c, 0), b = sortie(c);
    const arrivees = (plan?.volees ?? []).filter((v) => v.haut === sol).map((v) => boutsDeVolee(v).tete);
    const a = arrivees.sort((p, q) => Math.hypot(p.x - b.x, p.y - b.y) - Math.hypot(q.x - b.x, q.y - b.y))[0];
    return a ? [{ a, b, sol }] : [];
  });
  return { cages: [...vis ? [vis] : [], ...tourelles], liaisons };
}

/** Les conduits laissent-ils passer un corps sur les volées, à leurs bouts, par les portes, et le long des cloisons ? */
function planDegage({ volees, planchers }: PlanDuBatiment, conduits: readonly Conduit[]): boolean {
  const ronds = conduits.map((c) => ({ ...rondDe(c.contour), bas: c.bas, haut: c.haut }));
  const libre = (a: Point, b: Point, bas: number, haut: number, rayon: number) =>
    !ronds.some((c) => c.bas < haut && c.haut > bas && aMoinsDe(c, a, b, rayon));
  const corps = RAYON_DE_L_OEIL_M + 0.04;
  return volees.every((v) => {
    const { pied, tete } = boutsDeVolee(v);
    return v.troncons.every((t) => libre(t.a, t.b, t.bas - 0.3, t.haut + HAUTEUR_DE_TETE_M, v.largeur / 2 + 0.05))
      && libre(v.troncons[0].a, pied, v.bas, v.bas + HAUTEUR_DE_TETE_M, corps)
      && libre(v.troncons[v.troncons.length - 1].b, tete, v.haut, v.haut + HAUTEUR_DE_TETE_M, corps);
  }) && planchers.every(({ sol, parois }) => parois.every(({ nature, a, b, epaisseur, bas, haut, baies }) => {
    if (nature === 'cloison' && !libre(a, b, bas, haut, epaisseur / 2 + 0.05)) return false;
    const l = Math.hypot(b.x - a.x, b.y - a.y), n = { x: -(b.y - a.y) / l, y: (b.x - a.x) / l };
    return baies.every((o) => {
      const m = entrePoints(a, b, (o.debut + o.fin) / 2 / l);
      return libre({ x: m.x + 0.9 * n.x, y: m.y + 0.9 * n.y }, { x: m.x - 0.9 * n.x, y: m.y - 0.9 * n.y }, sol, sol + HAUTEUR_DE_TETE_M, corps);
    });
  }));
}

export function dedansDegage(dedans: DedansDeMaison, conduits: readonly Conduit[]): boolean {
  if (dedans.plan && !planDegage(dedans.plan, conduits)) return false;
  const tete = EYE_H + MARGE_SOUS_TOIT_M;
  const { cages, liaisons } = cagesEtLiaisons(dedans);
  for (const { a, b, sol } of liaisons) if (!passageEntreConduits(conduits, sol, tete, a, b)) return false;
  for (const c of cages) {
    const axe = { x: c.x, y: c.z };
    const sommet = coteDuPalier(c, c.niveaux - 1), base = coteDuPalier(c, 0);
    const voisins = conduits.filter((p) => p.haut > base && p.bas < sommet + tete
      && ecart2(p.contour, axe, axe) < (c.rayon + SORTIE_DU_PALIER_M + RAYON_DE_L_OEIL_M) ** 2);
    if (!voisins.length) continue;
    if (voisins.some((p) => p.bas < sommet + HAUTEUR_RAMPE + 0.06
      && ecart2(p.contour, axe, axe) < (c.rayon + 0.05) ** 2)) return false;
    const r = ligneDeFoulee(c);
    const point = (angle: number) => ({ x: c.x + r * Math.cos(angle), y: c.z + r * Math.sin(angle) });
    const entree = point(c.angle);
    for (let i = 0; i < c.niveaux; i++) {
      if (!passageEntreConduits(voisins, coteDuPalier(c, i), tete, entree, sortie(c))) return false;
    }
    const denivele = sommet - coteDuPalier(c, c.niveaux - 2);
    const arc = 2 * (Math.PI - DEMI_PALIER_RAD), pas = c.marches * 2;
    const sections = Math.ceil(DEMI_PALIER_RAD * r / 0.1);
    let de = entree;
    for (let i = 1 - sections; i <= pas; i++) {
      const vers = point(c.angle - DEMI_PALIER_RAD - i * (i <= 0 ? DEMI_PALIER_RAD / sections : arc / pas));
      const sol = sommet - denivele * Math.max(0, i) / pas;
      if (!passageEntreConduits(voisins, sol, tete + (i > 0 ? denivele / pas : 0), de, vers)) return false;
      de = vers;
    }
  }
  return true;
}

/** Projections sur les murs et aplombs voisins, sans rasteriser l'emprise. */
export function implantationCheminee(s: Souche, plan: Emprise3, portes: readonly PorteDuBati[], dedans: DedansDeMaison = {},
  obstacles: readonly (readonly Point[])[] = [], comble?: Comble,
  accepte?: (foyer: FoyerDuBati) => boolean): FoyerDuBati | undefined {
  const cible = { x: s.centre[0], y: s.centre[1] };
  const piece = plan.anneau.map(([x, y]) => ({ x, y }));
  const murs = piece.map((a, i) => {
    const b = piece[(i + 1) % piece.length];
    const [nx, , nz] = normaleDehors(plan, i);
    return { a, b, nx, nz, longueur: Math.hypot(b.x - a.x, b.y - a.y), distance: carreDeLaDistanceAuSegment(cible, a, b) };
  });
  const seuils = portes.filter((p) => p.emprise === plan.id || p.voisine?.emprise === plan.id);
  const battants = seuils.filter((p) => p.emprise === plan.id).flatMap(vantauxDePorte).map(distanceAuDebattement);
  const axes: Segment[] = [];
  const entrees = seuils.map((p) => {
    const sens = p.emprise === plan.id ? 1 : -1;
    const a = { x: p.x, y: p.z }, b = { x: p.x - sens * p.nx * 1.15, y: p.z - sens * p.nz * 1.15 };
    axes.push({ a, b }, {
      a: { x: p.x - p.nz * p.largeur / 2, y: p.z + p.nx * p.largeur / 2 },
      b: { x: p.x + p.nz * p.largeur / 2, y: p.z - p.nx * p.largeur / 2 },
    });
    return b;
  });
  const { vis } = dedans, volees = dedans.plan?.volees.filter((v) => v.bas === 0) ?? [];
  const reservations = volees.flatMap((v) => v.troncons.filter((t) => t.bas < HAUTEUR_DE_TETE_M).map(({ a, b }) => ({ a, b, rayon: v.largeur / 2 })));
  const departs = volees.map((v) => boutsDeVolee(v).pied);
  if (vis) {
    const a = { x: vis.x, y: vis.z }, b = sortie(vis);
    axes.push({ a, b });
    reservations.push({ a, b: a, rayon: vis.rayon });
    departs.push(b);
  }
  const trajets: Segment[] = (departs.length ? departs : entrees.slice(0, 1)).flatMap((a) => entrees.filter((b) => b !== a).map((b) => ({ a, b })));
  const xs = piece.map((p) => p.x), ys = piece.map((p) => p.y);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const proches = obstacles.filter((o) => o.some((p) => p.x >= x0) && o.some((p) => p.x <= x1)
    && o.some((p) => p.y >= y0) && o.some((p) => p.y <= y1)).map(rondDe);
  let meilleur: FoyerDuBati | undefined, cout = Infinity;

  function essayer(mur: typeof murs[number], centre: Point, largeur: number, profondeur: number, adosse: boolean) {
    const { nx, nz } = mur;
    const ecart = Math.hypot(centre.x - cible.x, centre.y - cible.y);
    let note = ecart + (adosse ? 0 : 1.1) + (1.55 - largeur) * 1.45;
    if (note >= cout || !dansLeContour(centre, piece)) return;
    const angle = Math.atan2(nx, -nz), avancee = profondeur / 2 + RAYON_DE_L_OEIL_M + 0.06;
    const contour = contourDuFoyer(centre.x, centre.y, angle, largeur, profondeur);
    const devant = [0, -0.45, 0.45].map((t) => ({
      x: centre.x - nx * avancee + nz * largeur * t,
      y: centre.y - nz * avancee - nx * largeur * t,
    })).find((p) => dansLeContour(p, piece) && murs.every((bord) => carreDeLaDistanceAuSegment(p, bord.a, bord.b) >= marge ** 2));
    if (!devant) return;
    const rond = { contour, centre, rayon: Math.hypot(largeur, profondeur) / 2 }, voisins: typeof murs = [];
    for (const bord of murs) {
      if (!aMoinsDe(rond, bord.a, bord.b, passage)) continue;
      const d2 = ecart2(contour, bord.a, bord.b);
      if (d2 < RETOUR_DE_POSE_M ** 2 || voisins.some((q) => q.nx * bord.nx + q.nz * bord.nz < -0.5)) return;
      voisins.push(bord);
    }
    if (axes.some(({ a, b }) => aMoinsDe(rond, a, b, RAYON_DE_L_OEIL_M + 0.04))) return;
    if (battants.some((distance) => distance(centre) < Math.hypot(largeur, profondeur) / 2 + 0.085)) return;
    if (trajets.some(({ a, b }) => aMoinsDe(rond, a, b, RAYON_DE_L_OEIL_M + 0.04))) note += 4;
    for (const { a, b, rayon } of reservations) {
      if (aMoinsDe(rond, a, b, rayon + RAYON_DE_L_OEIL_M) || carreDeLaDistanceAuSegment(devant, a, b) < (rayon + 0.31) ** 2) return;
    }
    if (murs.some(({ a, b }) => seCoupent(centre, cible, a, b))) return;
    if (proches.some(({ contour: o, centre: c, rayon }) => Math.hypot(centre.x - c.x, centre.y - c.y) < rayon + rond.rayon + avancee + 0.04
      && (dansLeContour(centre, o) || dansLeContour(devant, o) || o.some((p, i) => aMoinsDe(rond, p, o[(i + 1) % o.length], 0.04))))) return;
    if (comble && comble.hauteurLibre(centre.x, centre.y) >= EYE_H + MARGE_SOUS_TOIT_M) note += 0.8;
    if (note >= cout) return;
    const candidat = { emprise: plan.id, x: centre.x, z: centre.y, a: angle, largeur, profondeur, contour };
    if (accepte && !accepte(candidat)) return;
    meilleur = candidat;
    cout = note;
  }

  function adosser(mur: typeof murs[number], largeur: number, profondeur: number, resserre: boolean) {
    const { a, b, longueur, nx, nz } = mur;
    if (!longueur) return;
    const ux = (b.x - a.x) / longueur, uy = (b.y - a.y) / longueur;
    const projection = (cible.x - a.x) * ux + (cible.y - a.y) * uy;
    const retrait = largeur / 2 + RETOUR_DE_POSE_M + 0.015;
    if (!resserre) essayer(mur, cible, largeur, profondeur, false);
    if (longueur < 2 * retrait) return;
    const recul = profondeur / 2 + RETOUR_DE_POSE_M + 0.015;
    const u = Math.max(retrait, Math.min(longueur - retrait, projection));
    const placer = (t: number) => essayer(mur, { x: a.x + t * ux - nx * recul, y: a.y + t * uy - nz * recul }, largeur, profondeur, true);
    if (resserre) {
      const libre = longueur - 2 * retrait;
      const n = Math.max(1, Math.ceil(libre / 0.06));
      for (let i = 0; i <= n; i++) placer(retrait + libre * i / n);
      return;
    }
    for (const t of [u, u - 0.4, u + 0.4, u - 0.9, u + 0.9, u - 1.6, u + 1.6, u - 2.5, u + 2.5, retrait, longueur - retrait, longueur / 2]) {
      if (t >= retrait && t <= longueur - retrait) placer(t);
    }
  }
  for (const mur of murs.sort((a, b) => a.distance - b.distance)) {
    for (const [largeur, profondeur] of [[1.55, 0.81], [1.12, 0.62], [0.86, 0.51], [0.66, 0.42]]) {
      adosser(mur, largeur, profondeur, false);
    }
  }
  if (!meilleur) for (const mur of murs) adosser(mur, 0.52, 0.34, true);
  return meilleur;
}
