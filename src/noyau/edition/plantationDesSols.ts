/** La plantation d'un sol tracé dans l'Atelier des villes : un même décor répété le long de son bord, hors de lui ou dedans, ou en rangs sur toute
 *  sa surface. PUR. MyEdO/game#7949 */
import { emptyScene } from '../monde/sceneNeuve';
import { entreeDe, type Catalogue } from '../../data/schemas/catalogue/catalogue';
import type { DecorPose } from '../../data/schemas/grammaire/entiteDeScene';
import { empriseLocaleM, encombrementDuProp } from '../../data/schemas/props.types';
import { aireOrientee, carreDeLaDistanceAuSegment, dansLeContour } from '../../geometry/contour';
import { boiteDe, indexDeBoites } from '../../geometry/indexDeBoites';
import { releverLeBati } from '../monde/bati/atelierDuMonde';
import type { RepereTrace } from '../monde/bati/tracerEmprise';
import { contourDuGabarit, milieuDe, type PoseDeMeuble, seGenent } from '../monde/batiment/mobilier';
import { cotesDe, type Point } from '../monde/batiment/plan';
import { reperesDuReleve } from '../monde/reperesDuReleve';
import { type Emprise, type Scene } from '../monde/scene';
import { decorsDuBati } from '../monde/volume/passagesDuCorps';
import { contourDuMeuble, poserLeMeuble } from './meublesDuTrace';

type IdDeDecor = NonNullable<DecorPose['decor']>['id'];
type Sol = NonNullable<Scene['sols']>[number];
/** Où se plante le décor : au bord du sol, hors de lui ou dedans, ou en rangs. */
export const DISPOSITIONS = { dehors: 'Le long du bord, dehors', dedans: 'Le long du bord, dedans', rangs: 'En rangs sur tout le sol' } as const;
export interface Plantation {
  prop: IdDeDecor;
  disposition: keyof typeof DISPOSITIONS;
  /** D'un pied au suivant (m). */
  pasM: number;
  /** Du bord au pied (m) ; entre deux rangs, en rangs. */
  ecartM: number;
}
/** Ce qu'il faut de vide (m) autour d'un pied : à une maison, à un autre décor, à une porte. */
const A_UNE_MAISON_M = 0.3, A_UN_DECOR_M = 0.2, A_UNE_PORTE_M = 1.2;
/** Ce qui est plus haut (m) passe au-dessus des têtes : une ramure. */
const SOUS_LA_RAMURE_M = 2;
/** L'angle (degrés) où le bord tourne : la plantation repart de là. */
const COIN_DEG = 30;
/** Le côté (cases) d'une cellule où se rangent les maisons et les décors. */
const CELLULE = 8;

/** Les points espacés de `pas` le long du bord `contour`, chacun avec la normale qui entre, chaque trait droit rempli de bout en bout. */
function auBord(contour: readonly Point[], pas: number) {
  const sens = Math.sign(aireOrientee(contour)), cotes = cotesDe(contour).filter(({ a, b }) => Math.hypot(b.x - a.x, b.y - a.y) > 1e-6)
    .map(({ a, b }) => { const long = Math.hypot(b.x - a.x, b.y - a.y); return { a, long, ux: (b.x - a.x) / long, uy: (b.y - a.y) / long }; });
  const tourne = (i: number) => { const p = cotes[(i + cotes.length - 1) % cotes.length], q = cotes[i]; return p.ux * q.ux + p.uy * q.uy < Math.cos(COIN_DEG * Math.PI / 180); };
  const depart = Math.max(0, cotes.findIndex((_, i) => tourne(i))), traits: (typeof cotes)[] = [];
  cotes.forEach((_, k) => { const i = (depart + k) % cotes.length; if (!k || tourne(i)) traits.push([]); traits[traits.length - 1].push(cotes[i]); });
  return traits.flatMap((trait) => {
    const total = trait.reduce((s, c) => s + c.long, 0), combien = Math.floor(total / pas + 1e-6);
    return Array.from({ length: combien }, (_, k) => {
      let reste = (k + 0.5) * total / combien, i = 0;
      while (i < trait.length - 1 && reste > trait[i].long) reste -= trait[i++].long;
      const c = trait[i];
      return { x: c.a.x + c.ux * reste, y: c.a.y + c.uy * reste, n: { x: -sens * c.uy, y: sens * c.ux } };
    });
  });
}
/** Les points d'un quadrillage de `pas` sur `rang` mètres, d'équerre sur le plus long côté de `contour`, qui tombent dedans. */
function enRangs(contour: readonly Point[], pas: number, rang: number) {
  const { a, b } = cotesDe(contour).reduce((m, c) => (Math.hypot(c.b.x - c.a.x, c.b.y - c.a.y) > Math.hypot(m.b.x - m.a.x, m.b.y - m.a.y) ? c : m));
  const long = Math.hypot(b.x - a.x, b.y - a.y), u = { x: (b.x - a.x) / long, y: (b.y - a.y) / long }, n = { x: -u.y, y: u.x }, c = milieuDe(contour);
  const [us, vs] = [u, n].map((w) => contour.map((p) => (p.x - c.x) * w.x + (p.y - c.y) * w.y));
  const pasDe = (vals: number[], e: number) => { const de = Math.min(...vals), vers = Math.max(...vals), k = Math.floor((vers - de) / e + 1e-6); return Array.from({ length: k }, (_, i) => (de + vers) / 2 + (i - (k - 1) / 2) * e); };
  return pasDe(vs, rang).flatMap((v) => pasDe(us, pas).map((w) => ({ x: c.x + u.x * w + n.x * v, y: c.y + u.y * w + n.y * v, n }))).filter((p) => dansLeContour(p, contour));
}

/**
 * Les décors neufs dont `plantation` garnit `sol`, chacun nommé par `idLibre`. Un pied tient tout entier sur un même sol : le sien, ou dehors celui qui
 * longe le plus son bord ; il laisse les maisons, les décors et les portes de `ville`, dont `sols` sont dans l'ordre où ils se couvrent.
 */
export function planterLeSol(
  sol: Sol, { prop, disposition, pasM, ecartM }: Plantation, ville: { emprises: readonly Emprise[]; decors: readonly DecorPose[]; sols: readonly Sol[] },
  rep: RepereTrace, cat: Catalogue, idLibre: () => string,
): DecorPose[] {
  if (!(pasM > 0) || !(ecartM >= 0) || (disposition === 'rangs' && !ecartM)) throw new Error('Le pas, et l’écart entre deux rangs, doivent être positifs.');
  const { enReleve, enScene } = reperesDuReleve(rep), donnee = entreeDe('props', prop, cat)!, corps = encombrementDuProp(donnee);
  const pied = encombrementDuProp({ ...donnee, volume: { ...donnee.volume, primitives: donnee.volume.primitives.filter((p) => empriseLocaleM(p).bas < SOUS_LA_RAMURE_M) } });
  const contour = sol.contour.map(enReleve), dehors = disposition === 'dehors';
  const poses = (disposition === 'rangs' ? enRangs(contour, pasM, ecartM) : auBord(contour, pasM)).map(({ x, y, n }): PoseDeMeuble => {
    const recul = disposition === 'rangs' ? 0 : dehors ? -(ecartM + pied.y1) : ecartM - pied.y0;
    return { x: x + n.x * recul, z: y + n.y * recul, lacet: Math.atan2(n.x, -n.y) * 180 / Math.PI, niveau: 0 };
  });
  const dessusDabord = [...ville.sols].reverse(), solSous = (p: Point) => { const q = enScene(p); return dessusDabord.find((s) => dansLeContour(q, s.contour)); };
  /** Le sol où tient tout le pied `q` ; aucun s'il en chevauche deux. */
  const solDuPied = (q: readonly Point[]) => { const [de, ...suite] = q.map(solSous); return suite.every((s) => s === de) ? de : undefined; };
  const pieds = poses.map((pose) => { const q = contourDuGabarit(pied, pose); return { pose, q, ici: solDuPied(q) }; });
  const compte = new Map<string, number>();
  for (const { ici } of pieds) if (ici && ici.terrain.id !== sol.terrain.id) compte.set(ici.terrain.id, (compte.get(ici.terrain.id) ?? 0) + 1);
  const autour = [...compte].sort(([, a], [, b]) => b - a)[0]?.[0];
  const recus = pieds.filter(({ ici }) => ici && (dehors ? ici.terrain.id === autour : ici === sol));
  if (!recus.length) return [];

  const zone = boiteDe(recus.map(({ pose }) => enScene({ x: pose.x, y: pose.z })), CELLULE), touche = (points: readonly Point[]) => { const b = boiteDe(points); return b.x0 <= zone.x1 && b.x1 >= zone.x0 && b.y0 <= zone.y1 && b.y1 >= zone.y0; };
  const proches = ville.emprises.filter((e) => touche(e.contour)), scene = { ...emptyScene('trace', 1, 1, cat), ...rep, emprises: proches };
  const { portes } = releverLeBati(scene, decorsDuBati(scene, cat), new Set());
  const maisons = indexDeBoites(proches.map((e) => [boiteDe(e.contour), e.contour.map(enReleve)] as const), CELLULE);
  const seuils = indexDeBoites(portes.map((p) => [boiteDe([enScene({ x: p.x, y: p.z })]), p] as const), CELLULE);
  const voisins = indexDeBoites(ville.decors.filter((d) => !d.z && touche([d.pos])).map((d) => [boiteDe([d.pos], 1), contourDuMeuble(d, rep, cat)] as const), CELLULE);
  const neufs: DecorPose[] = [], pris: Point[][] = [];
  for (const { pose, q } of recus) {
    const boite = boiteDe(q.map(enScene), 2), de = { x: boite.x0, y: boite.y0 }, vers = { x: boite.x1, y: boite.y1 }, ramure = contourDuGabarit(corps, pose);
    if (maisons(de, vers, (m) => seGenent(m, q, A_UNE_MAISON_M) || seGenent(m, ramure, 0)) || voisins(de, vers, (d) => d.length > 2 && seGenent(d, q, A_UN_DECOR_M))) continue;
    if (seuils(de, vers, (p) => cotesDe(q).some((s) => carreDeLaDistanceAuSegment({ x: p.x, y: p.z }, s.a, s.b) < (p.largeur / 2 + A_UNE_PORTE_M) ** 2))) continue;
    if (pris.some((p) => dansLeContour({ x: pose.x, y: pose.z }, p))) continue;
    pris.push(q);
    neufs.push(...poserLeMeuble([], idLibre(), prop, pose, rep, cat));
  }
  return neufs;
}
