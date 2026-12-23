/**
 * LE RASTER DE L'ŒIL d'une scène à emprises (MyEdO/game#7142, conception « ville » § 4.3) : les points de l'œil au pas
 * de `PAS_M`, calés sur le coin de chaque case (64 par case de 2 m), libres hors de toute emprise dilatée de
 * `RAYON_DE_L_OEIL_M`, et, pour chaque case, sa PART PRINCIPALE : la plus grande composante 4-connexe de ses points
 * libres. Le pas local de la sonde `regles-de-grille.mjs` / `cases-couvertes.mjs`. Lu par les cases couvertes. PUR.
 */
import { RAYON_DE_L_OEIL_M } from '../relief';
import type { Catalogue } from '../../../data/schemas/catalogue/catalogue';
import { RETOUR_DE_POSE_M } from '../../../data/schemas/piecesDArete';
import {
  carreDeLaDistanceAuSegment,
  contourDuNiveau,
  contourRecule,
  dansLeContour,
  enveloppeConvexe,
  seCoupent,
} from '../../../geometry/contour';
import { sceneMetresPerTile } from '../../../geometry/grid';
import { boiteDe, indexDeBoites, type BoiteDuPlan } from '../../../geometry/indexDeBoites';
import { battantDePorte, vantauxDePorte } from '../bati/charniere';
import type { Conduit } from '../bati/cheminees';
import type { EscalierDuBati } from '../bati/escaliersDuBati';
import type { PorteDuBati } from '../bati/portesDuBati';
import { reperesDuReleve } from '../reperesDuReleve';
import { memoByRefDeps } from '../sceneMemo';
import type { Emprise, Scene } from '../scene';
import { type SceneEntity } from '../scene';
import type { PropData } from '../../../data/schemas/props.types';
import { aUnCorpsSolide } from '../sceneRules';
import { ancreDuDecor } from '../footprint';
import { piedDuDecor, solDEtage, solDuDecor } from '../poseDuDecor';
import { buildPropVolumes, decorEnVolume } from './propVolumes';

/** Le pas du raster, en mètres. */
const PAS_M = 0.25;

/** Le raster de l'œil sur la boîte des emprises d'une scène. Les cases de la boîte se rangent rangée par rangée depuis
 *  (`x0`, `y0`) ; les points de même, `largeur · parCote` par rangée, le point (0, 0) au coin nord-ouest de la case
 *  (`x0`, `y0`). Une case hors de la boîte n'a aucun point bâti : sa part principale compte `parCote²` points. */
export interface PartsDesCases {
  /** La case du coin nord-ouest de la boîte. */
  readonly x0: number;
  readonly y0: number;
  /** La taille de la boîte, en cases. */
  readonly largeur: number;
  readonly hauteur: number;
  /** Les points d'un côté de case, et leur pas en mètres. */
  readonly parCote: number;
  readonly pasM: number;
  /** Par case de la boîte, le nombre de points de sa part principale ; 0 quand aucun de ses points n'est libre. */
  readonly taille: Int32Array;
  /** Par point de la boîte, l'indice de la case dont il est la part principale ; -1 hors de toute part principale. */
  readonly part: Int32Array;
}

type EmpriseAuSol = Pick<Emprise, 'contour' | 'batisseur'>;
type PlanDesEmprises = Pick<Scene, 'metresPerTile'> & { emprises?: readonly EmpriseAuSol[] };

export function contourAuRez({ contour, batisseur: b }: EmpriseAuSol, mpc: number) {
  return b?.type === 'maisonMarchande' && b.retraitsDeNiveau?.length
    ? contourDuNiveau(contour, b.retraitsDeNiveau, 0, mpc) : contour;
}
type Point = Emprise['contour'][number];

/** Disque à l'arrêt, capsule sur le trajet. Chaque sommet est le début d'un côté du contour fermé. */
export function toucheLeBati(contour: readonly Point[], r2: number, depart: Point, arrivee?: Point): boolean {
  const { x0, y0, x1, y1 } = boiteDe(contour, Math.sqrt(r2)), vers = arrivee ?? depart;
  if (Math.max(depart.x, vers.x) < x0 || Math.min(depart.x, vers.x) > x1 || Math.max(depart.y, vers.y) < y0 || Math.min(depart.y, vers.y) > y1) return false;
  if (dansLeContour(depart, contour)) return true;
  return contour.some((a, i) => {
    const b = contour[(i + 1) % contour.length];
    return carreDeLaDistanceAuSegment(depart, a, b) < r2 || (arrivee !== undefined && (
      seCoupent(depart, arrivee, a, b) || carreDeLaDistanceAuSegment(arrivee, a, b) < r2 || carreDeLaDistanceAuSegment(a, depart, arrivee) < r2
    ));
  });
}

/** Ce qu'un corps s'approche du limon d'une vis (m) en deçà de son rayon. */
export const FROLEMENT_DE_LA_VIS_M = 0.06;
/** Le corps d'une vis, en mètres du relevé. */
export const toucheLaVis = ({ x, z, rayon }: Pick<EscalierDuBati, 'x' | 'z' | 'rayon'>, de: Point, vers: Point, rayonM = RAYON_DE_L_OEIL_M) =>
  carreDeLaDistanceAuSegment({ x, y: z }, de, vers) < (rayon + rayonM - FROLEMENT_DE_LA_VIS_M) ** 2;

/** Le contour d'un départ de fumée ou d'un décor, son sommet compté depuis le sol `solM` qui le porte. */
type ContourDeDecor = Point[] & { solM: number; sommetM: number };
/** Une primitive du décor `pose`, entre deux cotes. */
interface PrismeDeDecor { pose: string; prop: PropData; contour: Point[]; bas: number; haut: number }
/** Ceux que contournent portes et âtres, et les départs de fumée que relient les cheminées. */
export interface DecorsDuBati { auSol: readonly Point[][]; foyers: readonly ContourDeDecor[] }

/** Les faces de chaque primitive des décors que `retenu` garde au niveau `z`, sur une couche de la scène ou un étage de
 *  maison ; les solides par défaut. */
function* primitivesDesDecors(scene: Scene, cat: Catalogue, z: number, retenu = (e: SceneEntity, _prop: PropData) => aUnCorpsSolide(scene, e, cat)) {
  const mpc = sceneMetresPerTile(scene), enCouche = scene.layers.some((l) => l.z === z);
  for (const e of scene.entities) {
    if (e.kind !== 'prop' || (e.z ?? 0) !== z || (!enCouche && solDEtage(scene, e, cat) === undefined)) continue;
    const decor = decorEnVolume(e.decor?.id, e.facing, cat);
    if (!decor || !retenu(e, decor.prop)) continue;
    const { prop, cap } = decor;
    const ancrage = { ancre: ancreDuDecor(e, mpc, cat), facing: cap, biaisDeg: e.biaisDeg, baseHeightM: piedDuDecor(scene, e, cat) };
    yield {
      pose: e.id, prop, sol: solDuDecor(scene, e, cat),
      primitives: prop.volume.primitives.map((primitive) => buildPropVolumes({ ...prop, volume: { ...prop.volume, primitives: [primitive] } }, ancrage, mpc)),
    };
  }
}

/** Le départ de fumée de chaque foyer à conduit (`PropData.conduit`), au sol et aux étages des maisons : le contour et la cote de sa primitive la plus haute. */
export function departsDeFumee(scene: Scene, cat: Catalogue): ContourDeDecor[] {
  return etagesDesDecors(scene, cat).flatMap((z) => [...primitivesDesDecors(scene, cat, z)]).filter(({ prop }) => prop.conduit).map(({ sol, primitives }) => {
    const sommets = primitives.map((faces) => Math.max(...faces.flatMap(({ poly }) => poly.map((p) => p.h))));
    const haut = Math.max(...sommets);
    return Object.assign(enveloppeConvexe(primitives[sommets.indexOf(haut)].flatMap(({ poly }) => poly.map(({ x, y }) => ({ x, y })))), { solM: sol, sommetM: haut - sol });
  });
}

const contoursRetenus = memoByRefDeps<Scene, ContourDeDecor[]>();
/** Contours de la vue au sol, retenus par scène. Chaque primitive solide est projetée séparément jusqu'à hauteur d'œil. */
export const contoursDesDecors = (scene: Scene, cat: Catalogue, z: number, oeilM: number) =>
  contoursRetenus(scene, [cat, z, oeilM], () => projeterLesDecors(scene, cat, z, oeilM));

/** Le rez et les étages de maison où un décor est posé (`solDEtage`). */
const etagesDesDecors = (scene: Scene, cat: Catalogue): number[] => [...new Set([0, ...scene.entities.flatMap((e) => solDEtage(scene, e, cat) === undefined ? [] : [e.z!])])];

/** Les décors du rez et des étages de maison qui couvrent ou cachent (`PropData.cover`, `PropData.opaque`), primitive par
 *  primitive, sur toute leur hauteur. */
export const prismesDesDecors = (scene: Scene, cat: Catalogue): PrismeDeDecor[] => etagesDesDecors(scene, cat)
  .flatMap((z) => [...primitivesDesDecors(scene, cat, z, (_, prop) => !!prop.opaque || !!prop.cover)])
  .flatMap(({ pose, prop, primitives }) => primitives.map((faces) => {
    const points = faces.flatMap(({ poly }) => poly), cotes = points.map((p) => p.h);
    return { pose, prop, contour: enveloppeConvexe(points), bas: Math.min(...cotes), haut: Math.max(...cotes) };
  }));

function projeterLesDecors(scene: Scene, cat: Catalogue, z: number, oeilM: number): ContourDeDecor[] {
  const contours: ContourDeDecor[] = [];
  for (const { sol, primitives } of primitivesDesDecors(scene, cat, z)) {
    const haut = sol + oeilM;
    for (const faces of primitives) {
      const points: Point[] = [];
      let sommet = -Infinity;
      for (const { poly } of faces) {
        for (const [i, a] of poly.entries()) {
          sommet = Math.max(sommet, a.h);
          if (a.h <= haut) points.push(a);
          const b = poly[(i + 1) % poly.length];
          if ((a.h <= haut) === (b.h <= haut)) continue;
          const t = (haut - a.h) / (b.h - a.h);
          points.push({ x: a.x + t * (b.x - a.x), y: a.y + t * (b.y - a.y) });
        }
      }
      if (points.length) contours.push(Object.assign(enveloppeConvexe(points), { solM: sol, sommetM: sommet - sol }));
    }
  }
  return contours;
}

/** Les corps des décors solides, au sol et aux étages des maisons (`solDEtage`), en mètres du relevé : ce qu'un pas contourne
 *  (`espaceLibre`). */
export function obstaclesDesDecors(scene: Scene, cat: Catalogue, oeilM: number): { bas: number; haut: number; contour: Point[] }[] {
  const { enReleve } = reperesDuReleve(scene);
  return etagesDesDecors(scene, cat).flatMap((z) => contoursDesDecors(scene, cat, z, oeilM)).map((c) => (
    { bas: c.solM, haut: c.solM + c.sommetM, contour: c.map(enReleve) }));
}

/** Découpe chaque parement sur les deux montants du seuil, y compris côté mitoyen. */
function mursDeLaMaison(e: Emprise, seuils: readonly PorteDuBati[], enCases: (p: { x: number; z: number }) => Point, mpc: number) {
  const murs: Point[][] = [];
  function pan(a: Point, b: Point, cote: number) {
    const longueur = Math.hypot(b.x - a.x, b.y - a.y);
    const ux = (b.x - a.x) / longueur, uy = (b.y - a.y) / longueur;
    const point = (t: number) => ({ x: a.x + t * ux, y: a.y + t * uy });
    const baies = seuils.filter((p) => (p.emprise === e.id ? p.cote : p.voisine!.cote) === cote).map((p) => {
      const centre = enCases(p), t = (centre.x - a.x) * ux + (centre.y - a.y) * uy;
      const r = p.largeur / (2 * mpc);
      return { debut: t - r, fin: t + r };
    }).sort((u, v) => u.debut - v.debut);
    let t = 0;
    for (const { debut, fin } of baies) {
      if (debut >= longueur) break;
      if (debut > t) murs.push([point(t), point(debut)]);
      t = Math.max(t, fin);
    }
    if (t < longueur) murs.push([point(t), b]);
  }
  e.contour.forEach((a, i) => pan(a, e.contour[(i + 1) % e.contour.length], i));
  for (const boucle of contourRecule(e.contour, RETOUR_DE_POSE_M / mpc)) for (const bord of boucle) {
    if ('cote' in bord) pan(bord.debut, bord.fin, bord.cote);
    else murs.push([bord.debut, bord.fin]);
  }
  return murs;
}

/** Trajet et contours en mètres du relevé, entre le sol du palier et la hauteur d'œil. */
export function passageEntreConduits(conduits: readonly Conduit[], sol: number, oeilM: number, de: Point, vers: Point, rayonM = RAYON_DE_L_OEIL_M) {
  return !conduits.some((c) => c.haut > sol && c.bas < sol + oeilM && toucheLeBati(c.contour, rayonM ** 2, de, vers));
}

type Battant = { p: PorteDuBati; ferme: Point[]; ouvert: Point[] };
/** Une maison de la couche au pied : son contour quand il est plein, et ses murs, vantaux et conduits quand on y entre. */
type MaisonAuPied = { emprise: string; plein?: Point[]; ouverte?: { points: Point[]; murs: Point[][]; battants: Battant[]; conduits: Conduit[] } };
const maisonsRetenues = memoByRefDeps<Scene, MaisonAuPied[]>();

/** Les maisons de `scene` sur la couche `z`, quelle que soit la hauteur de l'œil. */
const maisonsAuPied = (scene: Scene, z: number, portes: readonly PorteDuBati[], conduits: readonly Conduit[], enCases: (p: { x: number; z: number }) => Point, mpc: number) =>
  maisonsRetenues(scene, [z, portes, conduits], () => (scene.emprises ?? []).map((reference): MaisonAuPied => {
    const emprise = reference.id;
    const contour = z === 0 ? contourAuRez(reference, mpc) : reference.contour;
    const e = contour === reference.contour ? reference : { ...reference, contour };
    const seuils = z === 0 ? portes.filter((p) => p.emprise === e.id || p.voisine?.emprise === e.id) : [];
    if (!seuils.length) return { emprise, plein: contour };
    const entrees = seuils.filter((p) => !p.leveeM);
    const plein = e.batisseur?.type === 'cloture' || !entrees.length;
    const murs = plein ? [] : mursDeLaMaison(e, entrees, enCases, mpc);
    const battants = seuils.filter((p) => p.emprise === e.id).flatMap((p) => vantauxDePorte(p).map((v) => ({
      p, ferme: battantDePorte(v, 0).map(enCases), ouvert: battantDePorte(v, 1).map(enCases),
    })));
    const points = contour.concat(battants.flatMap(({ ouvert, ferme }) => [...ouvert, ...ferme]));
    return { emprise, plein: plein ? contour : undefined, ouverte: { points, murs, battants, conduits: conduits.filter((c) => c.emprise === e.id) } };
  }));

/** Ce qu'un trajet ne compte pas : la cage de la maison qu'il monte, les murs de celles dont un plan les porte (`espaceLibre`), et les décors. */
export interface HorsDuTrajet { cage?: string; murs?: ReadonlySet<string>; decors?: true }

type EstOuverte = (porte: PorteDuBati) => boolean;
type Passage = (depart: Point, arrivee: Point, hors?: HorsDuTrajet) => boolean;
/** Ce que le bâti met sur la route d'un corps de rayon `rayonM`, haut de `oeilM`. */
interface SurLaRoute { portes: readonly PorteDuBati[]; courtines: readonly (readonly Point[])[]; conduits: readonly Conduit[]; escaliers: readonly EscalierDuBati[]; rayonM: number }

/** Le passage de l'œil sur la couche `z`, ses battants dans l'état de `estOuverte`. */
export const passageDeLOeil = (scene: Scene, cat: Catalogue, z: number, oeilM: number, portes: readonly PorteDuBati[], estOuverte: EstOuverte): Passage =>
  passagesDuCorps(scene, cat, z, oeilM, { portes, courtines: [], conduits: [], escaliers: [], rayonM: RAYON_DE_L_OEIL_M })(estOuverte);

/** Décors pleins, murs ajourés au rez-de-chaussée et vantaux dans leur position courante, au passage d'un corps : son
 *  passage selon l'état des battants. */
export function passagesDuCorps(scene: Scene, cat: Catalogue, z: number, oeilM: number,
  { portes, courtines, conduits, escaliers, rayonM }: SurLaRoute): (estOuverte: EstOuverte) => Passage {
  const mpc = sceneMetresPerTile(scene), rayon = rayonM / mpc, r2 = rayon ** 2;
  const { enScene, enReleve } = reperesDuReleve(scene);
  const enCases = (p: { x: number; z: number }) => enScene({ x: p.x, y: p.z });
  type Maison = Omit<NonNullable<MaisonAuPied['ouverte']>, 'points'> & { emprise: string; cage?: EscalierDuBati };
  /** Un contour plein, celui de la maison `emprise` ou d'un décor, ou une maison où l'on entre. */
  type Obstacle = { plein: readonly Point[]; emprise?: string; decor?: true } | { plein?: undefined; maison: Maison };
  const cages = new Map<string, EscalierDuBati>();
  if (z === 0) for (const c of escaliers) if (!c.baseM) cages.set(c.emprise, c);
  function* obstacles(): Generator<readonly [BoiteDuPlan, Obstacle]> {
    for (const contour of contoursDesDecors(scene, cat, z, oeilM)) yield [boiteDe(contour, rayon), { plein: contour, decor: true }];
    for (const courtine of courtines) yield [boiteDe(courtine, rayon), { plein: courtine }];
    for (const { emprise, plein, ouverte } of maisonsAuPied(scene, z, portes, conduits, enCases, mpc)) {
      if (plein) yield [boiteDe(plein, rayon), { plein, emprise }];
      if (ouverte) yield [boiteDe(ouverte.points, rayon), { maison: { ...ouverte, emprise, cage: cages.get(emprise) } }];
    }
  }
  const unObstacle = indexDeBoites(obstacles(), 16 / mpc);
  return (estOuverte) => (depart, arrivee, hors) => !unObstacle(depart, arrivee, (o) => {
    if (o.plein) return !(o.decor && hors?.decors) && !(o.emprise && hors?.murs?.has(o.emprise)) && toucheLeBati(o.plein, r2, depart, arrivee);
    const m = o.maison;
    if (!hors?.murs?.has(m.emprise) && m.murs.some((mur) => toucheLeBati(mur, r2, depart, arrivee))) return true;
    if (m.battants.some(({ p, ouvert, ferme }) => {
      const leve = estOuverte(p);
      return !(leve && p.leveeM) && toucheLeBati(leve ? ouvert : ferme, r2, depart, arrivee);
    })) return true;
    if (!m.conduits.length && !m.cage) return false;
    const de = enReleve(depart), vers = enReleve(arrivee);
    return !!m.cage && m.cage.emprise !== hors?.cage && toucheLaVis(m.cage, de, vers, rayonM)
      || !passageEntreConduits(m.conduits, 0, oeilM, de, vers, rayonM);
  });
}

const AUCUNE_EMPRISE: readonly EmpriseAuSol[] = [];

const partsRetenues = memoByRefDeps<readonly EmpriseAuSol[], PartsDesCases>();

/** Le raster de l'œil des emprises de `scene` (en-tête du module), retenu par liste d'emprises et échelle
 *  (`memoByRefDeps`). PUR. */
export function partsDesCases(scene: PlanDesEmprises): PartsDesCases {
  const emprises = scene.emprises ?? AUCUNE_EMPRISE;
  const mpc = sceneMetresPerTile(scene);
  return partsRetenues(emprises, [mpc], () => rasterDeLOeil(emprises, mpc));
}

function rasterDeLOeil(emprises: readonly EmpriseAuSol[], mpc: number): PartsDesCases {
  const parCote = Math.round(mpc / PAS_M), pas = mpc / parCote;
  if (!emprises.length) return { x0: 0, y0: 0, largeur: 0, hauteur: 0, parCote, pasM: pas, taille: new Int32Array(0), part: new Int32Array(0) };
  const anneaux = emprises.map((e) => contourAuRez(e, mpc).map((p) => ({ x: p.x * mpc, y: p.y * mpc })));
  const sommets = anneaux.flat();
  const caseDe = (m: number) => Math.floor(m / mpc + 0.5);
  const x0 = caseDe(Math.min(...sommets.map((p) => p.x)) - RAYON_DE_L_OEIL_M);
  const y0 = caseDe(Math.min(...sommets.map((p) => p.y)) - RAYON_DE_L_OEIL_M);
  const largeur = caseDe(Math.max(...sommets.map((p) => p.x)) + RAYON_DE_L_OEIL_M) - x0 + 1;
  const hauteur = caseDe(Math.max(...sommets.map((p) => p.y)) + RAYON_DE_L_OEIL_M) - y0 + 1;
  const [ox, oy] = [(x0 - 0.5) * mpc, (y0 - 0.5) * mpc];
  const [sx, sy] = [largeur * parCote, hauteur * parCote];
  const libre = new Uint8Array(sx * sy).fill(1);
  const r2 = RAYON_DE_L_OEIL_M ** 2;
  for (const anneau of anneaux) {
    const xs = anneau.map((p) => p.x), ys = anneau.map((p) => p.y);
    const [i0, i1] = [Math.max(0, Math.floor((Math.min(...xs) - RAYON_DE_L_OEIL_M - ox) / pas)), Math.min(sx - 1, Math.ceil((Math.max(...xs) + RAYON_DE_L_OEIL_M - ox) / pas))];
    const [j0, j1] = [Math.max(0, Math.floor((Math.min(...ys) - RAYON_DE_L_OEIL_M - oy) / pas)), Math.min(sy - 1, Math.ceil((Math.max(...ys) + RAYON_DE_L_OEIL_M - oy) / pas))];
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const g = j * sx + i;
      if (!libre[g]) continue;
      const p = { x: ox + (i + 0.5) * pas, y: oy + (j + 0.5) * pas };
      if (toucheLeBati(anneau, r2, p)) libre[g] = 0;
    }
  }
  const taille = new Int32Array(largeur * hauteur);
  const part = new Int32Array(sx * sy).fill(-1);
  const composante = new Int32Array(parCote * parCote);
  for (let cy = 0; cy < hauteur; cy++) for (let cx = 0; cx < largeur; cx++) {
    const point = (q: number) => (cy * parCote + Math.floor(q / parCote)) * sx + cx * parCote + (q % parCote);
    composante.fill(-1);
    const tailles: number[] = [];
    for (let q0 = 0; q0 < parCote * parCote; q0++) {
      if (!libre[point(q0)] || composante[q0] >= 0) continue;
      const c = tailles.length, pile = [q0];
      composante[q0] = c;
      let n = 0;
      while (pile.length) {
        const q = pile.pop()!, u = q % parCote, v = Math.floor(q / parCote);
        n++;
        for (const [U, V] of [[u + 1, v], [u - 1, v], [u, v + 1], [u, v - 1]]) {
          if (U < 0 || V < 0 || U >= parCote || V >= parCote) continue;
          const t = V * parCote + U;
          if (composante[t] < 0 && libre[point(t)]) { composante[t] = c; pile.push(t); }
        }
      }
      tailles.push(n);
    }
    if (!tailles.length) continue;
    const principale = tailles.indexOf(Math.max(...tailles)), k = cy * largeur + cx;
    taille[k] = tailles[principale];
    for (let q = 0; q < parCote * parCote; q++) if (composante[q] === principale) part[point(q)] = k;
  }
  return { x0, y0, largeur, hauteur, parCote, pasM: pas, taille, part };
}
