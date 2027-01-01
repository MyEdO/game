/**
 * LE REGARD d'une scène sans cases (MyEdO/game#7456, conception D8) : ce qui, dans le bâti et les décors, cache un point à
 * un œil. Un obstacle est fait de prismes, un contour entre deux cotes, au plan du relevé ; un rayon qui en traverse un ne
 * passe pas. Lu par `Espace.regard`.
 */
import { couvertLePlusProtecteur } from '../../engine/cover';
import type { CoverClass } from '../../engine/types';
import { regle, type Catalogue } from '../../data/schemas/catalogue/catalogue';
import { abscisseSurLeSegment, carreDeLaDistanceAuSegment, cordeDuDisque, cordesDuContour, croisement, dansLeContour } from '../../geometry/contour';
import { boiteDe, indexDeBoites } from '../../geometry/indexDeBoites';
import { emprisesDuBati } from './bati/angles';
import type { BatiDUnMorceau } from './bati/atelierDuMonde';
import { battantDePorte, vantauxDePorte } from './bati/charniere';
import type { Conduit } from './bati/cheminees';
import { bande, dansUn, entrePoints, type Paroi, type PlancherDuPlan, surLePlancher } from './batiment/plan';
import { EYE_H, RAYON_DE_L_OEIL_M } from './relief';
import { reperesDuReleve } from './reperesDuReleve';
import type { Emprise, Scene } from './scene';
import { empriseResolue } from './volume/emprises';
import { prismesDesDecors } from './volume/passagesDuCorps';

type Point = { x: number; y: number };
/** Les parts d'un segment du plan que quelque chose couvre, en fractions de son départ vers son arrivée. */
export type Cordes = (a: Point, b: Point) => [number, number][];
/** Une forme du plan, d'une cote (m) à l'autre. */
export interface Voile { cordes: Cordes; bas: number; haut: number }
type Morceau = Voile & {
  /** La porte dont c'est le battant fermé. */
  porte?: string;
};
interface Obstacle {
  morceaux: Morceau[];
  couvre: CoverClass;
  arrete: boolean;
  /** Du bâti, dont `sansStructure` ne compte pas le couvert. */
  structure?: true;
  /** Un décor, que ne compte pas celui qui s'y tient. */
  autourDe?: readonly Point[][];
}
/** Un point (m du relevé) et sa cote. */
type Vise = Point & { h: number };
/** Ce que l'œil vise : le centre d'un corps, son rayon (m), celui d'un homme par défaut, et les cotes de sa silhouette. */
export interface Silhouette extends Point { cotes: readonly number[]; rayonM?: number }
/** Un corps posé (m du relevé). */
interface CorpsVu extends Vise { rayonM: number }
interface SurLeRegard { corps?: readonly CorpsVu[]; voiles?: readonly Voile[]; sansStructure?: boolean }
export interface VueDUnPoint { blocked: boolean; cover: CoverClass }

/** L'écart (m) à l'axe d'un mur jusqu'auquel une vitre est la sienne. */
const PORTEE_DE_LA_VITRE_M = 0.35;
const CELLULE_M = 16, EPSILON = 1e-6;
/** L'épaisseur (m) d'un vantail, et d'un mur de comble sans épaisseur au plan. */
const VANTAIL_M = 0.1;

const prisme = (contour: readonly Point[], bas: number, haut: number): Morceau => ({ cordes: (a, b) => cordesDuContour(contour, a, b), bas, haut });

/** Le rayon de `de` à `vers` traverse-t-il `m` ? */
function traverse({ cordes, bas, haut }: Voile, de: Vise, vers: Vise): boolean {
  if (Math.max(de.h, vers.h) <= bas || Math.min(de.h, vers.h) >= haut) return false;
  const a = (t: number) => de.h + (vers.h - de.h) * t;
  return cordes(de, vers).some(([debut, fin]) => Math.max(a(debut), a(fin)) > bas + EPSILON && Math.min(a(debut), a(fin)) < haut - EPSILON);
}

interface Ouverture { debut: number; fin: number; bas: number; haut: number; porte?: string }

/** Les pleins d'une paroi autour de ses `ouvertures`, et les battants qui les ferment. */
function morceauxDuMur({ a, b, epaisseur, bas, haut }: Paroi, ouvertures: readonly Ouverture[]): Morceau[] {
  const l = Math.hypot(b.x - a.x, b.y - a.y), borner = (s: number) => Math.min(l, Math.max(0, s));
  const coupes = [0, l, ...ouvertures.flatMap((o) => [borner(o.debut), borner(o.fin)])].sort((s, t) => s - t);
  return coupes.slice(1).flatMap((fin, i): Morceau[] => {
    const debut = coupes[i], milieu = (debut + fin) / 2;
    if (fin - debut < EPSILON) return [];
    const contour = bande(entrePoints(a, b, debut / l), entrePoints(a, b, fin / l), epaisseur / 2), pans: Morceau[] = [];
    let y = bas;
    for (const o of ouvertures.filter((v) => v.debut < milieu && v.fin > milieu).sort((u, v) => u.bas - v.bas)) {
      if (o.bas > y) pans.push(prisme(contour, y, o.bas));
      if (o.porte) pans.push({ ...prisme(contour, o.bas, Math.min(haut, o.haut)), porte: o.porte });
      y = Math.max(y, o.haut);
    }
    if (y < haut) pans.push(prisme(contour, y, haut));
    return pans;
  });
}

/** Les murs d'un comble qui se prolonge dans ses tourelles : les bords de leur réunion. */
function mursDuComble({ sol, plafond, contour, tourelles }: PlancherDuPlan): Paroi[] {
  const lieux = [contour, ...tourelles!];
  return lieux.flatMap((lieu) => lieu.flatMap((a, i) => {
    const b = lieu[(i + 1) % lieu.length], autres = lieux.filter((l) => l !== lieu);
    const coupes = [0, 1, ...autres.flatMap((l) => l.flatMap((c, j) => croisement(a, b, c, l[(j + 1) % l.length]) ?? []))].sort((s, t) => s - t);
    return coupes.slice(1).flatMap((fin, j): Paroi[] => fin - coupes[j] < EPSILON || dansUn(entrePoints(a, b, (coupes[j] + fin) / 2), autres) ? []
      : [{ nature: 'facade', a: entrePoints(a, b, coupes[j]), b: entrePoints(a, b, fin), epaisseur: VANTAIL_M, bas: sol, haut: plafond, baies: [] }]);
  }));
}

/** Les points visés à chaque hauteur d'une silhouette (`hauteursVisees`) : au centre et à un rayon de part et d'autre. */
export const LARGEURS_VISEES = [0, -1, 1] as const;

/** Une silhouette dont `points` points sont cachés est-elle à couvert ? `couvert-silhouette-seuil` ; LDB 14 l.72-86 */
export const aCouvert = (points: number, cat: Catalogue): boolean => points >= regle('couvert-silhouette-seuil', cat);

/** Ce que cachent le bâti et les décors du sol de `scene`, les portes dans l'état de `ouverte`. */
export function* regardDans(scene: Scene, cat: Catalogue, { plans, vitres, portes, conduits, courtines }: Omit<BatiDUnMorceau, 'lots'>, vis: readonly Pick<Conduit, 'contour' | 'bas' | 'haut'>[]) {
  const { enReleve } = reperesDuReleve(scene), emprises = new Map(scene.emprises?.map((e) => [e.id, e]));
  const planchers = plans.flatMap((p) => p.planchers), auPlan = new Set(planchers.flatMap((c) => c.emprise ?? []));
  const obstacles: (readonly [ReturnType<typeof boiteDe>, Obstacle])[] = [];
  const poser = (points: readonly Point[], morceaux: Morceau[], couvre: CoverClass = 'totale', arrete = true) => { obstacles.push([boiteDe(points), { morceaux, couvre, arrete, structure: true }]); };
  const plein = (contour: readonly Point[], bas: number, haut: number, couvre?: CoverClass) => poser(contour, [prisme(contour, bas, haut)], couvre);

  for (const c of planchers) {
    for (const p of c.tourelles ? [...c.parois, ...mursDuComble(c)] : c.parois) {
      yield;
      const l = Math.hypot(p.b.x - p.a.x, p.b.y - p.a.y), le = (q: Point) => abscisseSurLeSegment(q, p.a, p.b) * l;
      const ouvertures = p.baies.map(({ debut, fin, bas, haut, battant, passage }): Ouverture => ({ debut, fin, bas: p.bas + bas, haut: p.bas + haut, ...(battant && { porte: passage }) }));
      if (p.nature === 'facade') for (const v of vitres.get(c.emprise!) ?? []) {
        if ([v.a, v.b].some((q) => carreDeLaDistanceAuSegment(q, p.a, p.b) > PORTEE_DE_LA_VITRE_M ** 2)) continue;
        const [debut, fin] = [le(v.a), le(v.b)].sort((s, t) => s - t);
        ouvertures.push({ debut, fin, bas: v.bas, haut: v.haut });
      }
      const garde = p.nature === 'gardeCorps';
      poser(bande(p.a, p.b, p.epaisseur / 2), morceauxDuMur(p, ouvertures), garde ? 'moyenne' : 'totale', !garde);
    }
  }
  const solsDe = new Map<string | undefined, number[]>();
  for (const { emprise, sol } of planchers) {
    const sols = solsDe.get(emprise);
    if (sols) sols.push(sol);
    else solsDe.set(emprise, [sol]);
  }
  /** Un plancher, ou le plafond du dernier étage d'une maison. */
  const dalles: (readonly [ReturnType<typeof boiteDe>, { h: number; perce: (p: Point) => boolean }])[] = [];
  for (const c of planchers) {
    yield;
    const lieu = [c.contour, ...(c.tourelles ?? [])].flat(), dalle = (h: number, trous: Point[][]) => [boiteDe(lieu), { h, perce: (p: Point) => !surLePlancher(p, c) || dansUn(p, trous) }] as const;
    const couvert = solsDe.get(c.emprise)!.some((sol) => Math.abs(sol - c.plafond) < EPSILON);
    dalles.push(dalle(c.sol, c.trous));
    if (c.emprise && !c.aCiel && !couvert) dalles.push(dalle(c.plafond, []));
  }

  const sommetDe = (e: Emprise) => {
    const { etages } = empriseResolue(scene, e, cat), { piedM, hauteurM } = etages[etages.length - 1];
    return piedM + hauteurM;
  };
  const maisons = emprisesDuBati(scene);
  for (const e of emprises.values()) {
    yield;
    if (auPlan.has(e.id)) continue;
    const b = e.batisseur, maison = maisons.get(e.id), contour = e.contour.map(enReleve);
    if (b?.type === 'cloture') plein(contour, 0, b.h, b.bois ? 'moyenne' : 'totale');
    else if (maison) poser(contour, (maison.niveaux ?? [{ anneau: maison.anneau, bas: 0, haut: maison.h }]).map(({ anneau, bas, haut }) => prisme(anneau.map(([x, y]) => ({ x, y })), bas, haut)));
    else plein(contour, 0, sommetDe(e));
  }
  for (const { contour, bas, haut } of [...conduits, ...vis]) plein(contour, bas, haut);

  /** Le tablier d'une ronde au-dessus de `p`, qui ferme ce qu'il couvre. */
  const tablierSur = (p: Point) => planchers.find((c) => !c.emprise && !c.pieces.length && !c.balcon && dansLeContour(p, c.contour));
  for (const contour of courtines) {
    yield;
    const milieu = { x: contour.reduce((s, p) => s + p.x, 0) / contour.length, y: contour.reduce((s, p) => s + p.y, 0) / contour.length };
    plein(contour, 0, tablierSur(milieu)?.sol ?? EYE_H);
  }
  for (const p of portes) {
    yield;
    const b = emprises.get(p.emprise)?.batisseur, portail = b?.type === 'cloture' ? b.portailVers : undefined;
    if (!p.leveeM && !portail) continue;
    const battants = vantauxDePorte(p).map((v) => { const [s, t] = battantDePorte(v, 0); return bande({ x: s.x, y: s.z }, { x: t.x, y: t.z }, VANTAIL_M / 2); });
    const grille = !!p.leveeM || !!portail?.grille, voute = p.leveeM && tablierSur({ x: p.x, y: p.z });
    poser(battants.flat(), battants.map((contour) => ({ ...prisme(contour, 0, p.hauteur), porte: p.id })), 'moyenne', !grille);
    if (voute) plein(voute.contour, p.hauteur, voute.sol);
  }

  const parDecor = new Map<string, Obstacle & { autourDe: Point[][] }>();
  for (const { pose, prop: { opaque, cover }, prismes } of prismesDesDecors(scene, cat)) {
    yield;
    if (!prismes.length) continue;
    let obstacle = parDecor.get(pose);
    if (!obstacle) {
      obstacle = { autourDe: [], couvre: opaque ? 'totale' : cover!, arrete: !!opaque, morceaux: [] };
      parDecor.set(pose, obstacle);
    }
    for (const { contour, bas, haut } of prismes) {
      const points = contour.map(enReleve);
      obstacle.autourDe.push(points);
      obstacle.morceaux.push(prisme(points, bas, haut));
    }
  }
  for (const obstacle of parDecor.values()) {
    yield;
    obstacles.push([boiteDe(obstacle.autourDe.flat()), obstacle]);
  }

  const unObstacle = indexDeBoites(obstacles, CELLULE_M), uneDalle = indexDeBoites(dalles, CELLULE_M);
  const plancherEntre = (de: Vise, vers: Vise) => de.h !== vers.h && uneDalle(de, vers, ({ h, perce }) => {
    const t = (h - de.h) / (vers.h - de.h);
    return t > EPSILON && t < 1 - EPSILON && !perce(entrePoints(de, vers, t));
  });
  /** Les obstacles à portée de tous les rayons de `a` à `b`, à `marge` mètres près. */
  function autour(a: Point, b: Point, marge: number): Set<Obstacle> {
    const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / CELLULE_M)), pres = new Set<Obstacle>();
    for (let i = 0; i < n; i++) {
      const p = entrePoints(a, b, i / n), q = entrePoints(a, b, (i + 1) / n);
      unObstacle({ x: Math.min(p.x, q.x) - marge, y: Math.min(p.y, q.y) - marge }, { x: Math.max(p.x, q.x) + marge, y: Math.max(p.y, q.y) + marge }, (o) => { pres.add(o); return false; });
    }
    return pres;
  }

  /** Ce qui cache à `oeil` la silhouette `cible`, neuf points sur trois largeurs ; `sansStructure`, le bâti arrête sans couvrir.
   *  LDB 13 l.114 ; LDB 14 l.72-86 ; AA 76 l.15 */
  return function regard(oeil: Vise, cible: Silhouette, ouverte: (porte: string) => boolean, { corps = [], voiles = [], sansStructure = false }: SurLeRegard = {}): VueDUnPoint {
    const rayon = cible.rayonM ?? RAYON_DE_L_OEIL_M, d = Math.hypot(cible.x - oeil.x, cible.y - oeil.y);
    const n = d ? { x: -(cible.y - oeil.y) * rayon / d, y: (cible.x - oeil.x) * rayon / d } : { x: 0, y: 0 };
    const points = cible.cotes.flatMap((h) => LARGEURS_VISEES.map((s): Vise => ({ x: cible.x + s * n.x, y: cible.y + s * n.y, h })));
    const arretes = points.map((p) => plancherEntre(oeil, p));
    const caches = points.map((_, i) => arretes[i] && !sansStructure);
    let pire = { points: caches.filter(Boolean).length, couvre: 'totale' as CoverClass };
    const sur: Obstacle[] = [
      ...corps.filter((c) => [oeil, cible].every((p) => Math.hypot(p.x - c.x, p.y - c.y) > c.rayonM)).map((c): Obstacle => ({ couvre: 'imparfaite', arrete: false, morceaux: [{ cordes: (a, b) => cordeDuDisque(c, c.rayonM, a, b), bas: c.h, haut: c.h + EYE_H }] })),
      ...voiles.map((voile): Obstacle => ({ couvre: 'totale', arrete: true, morceaux: [voile] })),
      ...autour(oeil, cible, rayon),
    ];
    for (const { morceaux, couvre, arrete, autourDe, structure } of sur) {
      if (autourDe && (dansUn(oeil, autourDe) || dansUn(cible, autourDe))) continue;
      const debout = morceaux.filter((m) => !m.porte || !ouverte(m.porte));
      let siens = 0;
      points.forEach((p, i) => {
        if (!debout.some((m) => traverse(m, oeil, p))) return;
        arretes[i] ||= arrete;
        if (structure && sansStructure) return;
        siens++;
        caches[i] = true;
      });
      if (siens > pire.points) pire = { points: siens, couvre };
      else if (siens && siens === pire.points) pire.couvre = couvertLePlusProtecteur(pire.couvre, couvre);
    }
    if (arretes.every(Boolean)) return { blocked: true, cover: 'totale' };
    return { blocked: false, cover: aCouvert(caches.filter(Boolean).length, cat) ? pire.couvre : 'none' };
  };
}
