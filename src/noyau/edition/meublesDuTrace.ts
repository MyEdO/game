/** Les meubles d'une maison tracée dans l'Atelier des villes, posés par leur ancre et leur cap au relevé. PUR. MyEdO/game#7260 */
import { entreeDe, type Catalogue } from '../../data/schemas/catalogue/catalogue';
import type { DecorPose } from '../../data/schemas/grammaire/entiteDeScene';
import { angleDuDecor, encombrementDuProp } from '../../data/schemas/props.types';
import { aireOrientee, dansLeContour, enveloppeConvexe } from '../../geometry/contour';
import { DIR4_ORDER } from '../../geometry/dir8';
import type { RepereTrace } from '../monde/bati/tracerEmprise';
import { type Paroi, type PlancherDuPlan, plancherSous } from '../monde/batiment/plan';
import { ancreDuDecor } from '../monde/footprint';
import { appuiSous, portePar } from '../monde/poseDuDecor';
import { reperesDuReleve } from '../monde/reperesDuReleve';
import { type Emprise } from '../monde/scene';
import { contourAuNiveau } from '../monde/volume/partsDesCases';
import { buildPropVolumes, decorEnVolume } from '../monde/volume/propVolumes';
import { emptyScene } from '../monde/sceneNeuve';

type Decors = readonly DecorPose[];
type IdDeDecor = NonNullable<DecorPose['decor']>['id'];
/** L'ancre d'un meuble au relevé (m), son cap (degrés, 0 au nord, 90 à l'est) et son niveau, −1 à la cave. */
export interface PoseDeMeuble { x: number; z: number; lacet: number; niveau: number }

/** Le jeu (m) entre un mur et le dos du meuble qui s'y adosse. */
const JEU_AU_MUR_M = 0.02;
const auMillieme = (v: number) => Math.round(v * 1e3) / 1e3;
const tourPlein = (degres: number) => ((degres % 360) + 360) % 360;

/** Où est posé le meuble `d`. */
export function poseDuMeuble(d: DecorPose, { origineDuReleve: o, metresPerTile: m }: RepereTrace, cat: Catalogue): PoseDeMeuble {
  const { x, y } = ancreDuDecor(d, m, cat);
  return { x: auMillieme(x * m + o.x), z: auMillieme(y * m + o.z), lacet: Math.round(tourPlein(angleDuDecor(d) * 180 / Math.PI + 180) * 100) / 100, niveau: d.z ?? 0 };
}

function deplacer(d: DecorPose, vers: PoseDeMeuble, { origineDuReleve: o, metresPerTile: m }: RepereTrace, cat: Catalogue): DecorPose {
  const { z: _z, biaisDeg: _biais, calage: _calage, ...reste } = d;
  const centiemes = Math.round(tourPlein(vers.lacet) * 100), cran = Math.round(centiemes / 9000), biaisDeg = (centiemes - cran * 9000) / 100;
  const tourne: DecorPose = { ...reste, pos: { x: 0, y: 0 }, facing: DIR4_ORDER[cran % 4], ...(vers.niveau && { z: vers.niveau }), ...(biaisDeg && { biaisDeg }) };
  const ancre = ancreDuDecor(tourne, m, cat);
  return { ...tourne, pos: { x: auMillieme((vers.x - o.x) / m - ancre.x), y: auMillieme((vers.z - o.z) / m - ancre.y) } };
}

/** Les `decors` où le meuble `id`, neuf du type `prop` s'il n'y est pas, est posé en `vers`, sur le dessus qu'il y trouve
 *  (`appuiSous`), avec ce qu'il porte. */
export function poserLeMeuble(decors: Decors, id: string, prop: IdDeDecor, vers: PoseDeMeuble, rep: RepereTrace, cat: Catalogue): DecorPose[] {
  const scene = { ...emptyScene('trace', 1, 1, cat), ...rep, entities: [...decors] };
  const ancien = decors.find((d) => d.id === id), de = ancien && poseDuMeuble(ancien, rep, cat);
  const { sur: _sur, ...neuf } = deplacer(ancien ?? { id, pos: { x: 0, y: 0 }, kind: 'prop', decor: { id: prop } }, vers, rep, cat);
  const { origineDuReleve: o, metresPerTile: m } = rep;
  const appui = appuiSous(scene, { x: (vers.x - o.x) / m, y: (vers.z - o.z) / m }, vers.niveau, { id, decor: { id: prop } }, cat);
  const pose = appui ? { ...neuf, sur: appui.id } : neuf;
  if (!de) return [...decors, pose];
  const tourDeg = vers.lacet - de.lacet, c = Math.cos(tourDeg * Math.PI / 180), s = Math.sin(tourDeg * Math.PI / 180);
  return decors.map((d) => {
    if (d.id === id) return pose;
    if (!portePar(scene, d, id)) return d;
    const p = poseDuMeuble(d, rep, cat), x = p.x - de.x, z = p.z - de.z;
    return deplacer(d, { x: vers.x + c * x - s * z, z: vers.z + s * x + c * z, lacet: p.lacet + tourDeg, niveau: vers.niveau }, rep, cat);
  });
}

/** Les `decors` sans le meuble `id` ; ce qu'il portait retombe au sol. */
export const retirerLeMeuble = (decors: Decors, id: string): DecorPose[] => decors.filter((d) => d.id !== id).map((d) => {
  if (d.sur !== id) return d;
  const { sur: _sur, ...reste } = d;
  return reste;
});

/** Les `decors` dont chaque meuble du type `de` prend le type `par`, à son ancre et à son cap ; le seul meuble `id` s'il est dit. */
export function remplacerLesMeubles(decors: Decors, de: string, par: IdDeDecor, rep: RepereTrace, cat: Catalogue, id?: string): DecorPose[] {
  return decors.map((d) => {
    if (d.decor?.id !== de || (id !== undefined && d.id !== id)) return d;
    const { light: _light, ...reste } = d;
    return deplacer({ ...reste, decor: { id: par } }, poseDuMeuble(d, rep, cat), rep, cat);
  });
}

/** La pose du type `prop` au point `p` du relevé, dos tourné au mur `mur`, et contre lui si son dos en est à moins de `porteeM` ; du côté de `p`, ou de
 *  celui que `contour` enferme quand `p` est dans l'épaisseur du mur. */
export function poseAdossee(prop: string, p: { x: number; z: number }, niveau: number, { a, b, epaisseur, contour }: Pick<Paroi, 'a' | 'b' | 'epaisseur'> & { contour?: readonly { x: number; y: number }[] }, porteeM: number, cat: Catalogue): PoseDeMeuble {
  const long = Math.hypot(b.x - a.x, b.y - a.y), n = { x: -(b.y - a.y) / long, z: (b.x - a.x) / long };
  const ecart = (p.x - a.x) * n.x + (p.z - a.y) * n.z, cote = ecart < 0 ? -1 : 1, nu = cote * (epaisseur / 2 + JEU_AU_MUR_M) - ecart;
  const sens = contour && Math.abs(ecart) < epaisseur / 2 && !dansLeContour({ x: p.x + n.x * nu, y: p.z + n.z * nu }, contour) ? -cote : cote;
  const dos = -encombrement(prop, cat).y0;
  const recul = sens * ecart - epaisseur / 2 - dos < porteeM ? sens * (epaisseur / 2 + dos + JEU_AU_MUR_M) - ecart : 0;
  return { x: auMillieme(p.x + n.x * recul), z: auMillieme(p.z + n.z * recul), lacet: Math.round(tourPlein(Math.atan2(sens * n.x, -sens * n.z) * 180 / Math.PI) * 100) / 100, niveau };
}

const encombrement = (prop: string, cat: Catalogue) => encombrementDuProp(entreeDe('props', prop, cat)!);
/** La hauteur (m) du décor `prop` sur ses pieds. */
export const hauteurDuDecor = (prop: string, cat: Catalogue): number => encombrement(prop, cat).haut;

/** Le milieu et la normale extérieure de chaque côté de rue, au relevé. */
export function facadesDuTrace(e: Emprise, rep: RepereTrace, niveau: number) {
  const points = contourAuNiveau(e, niveau, rep.metresPerTile).map(reperesDuReleve(rep).enReleve), sens = Math.sign(aireOrientee(points));
  return points.map((a, i) => {
    const b = points[(i + 1) % points.length], longueur = Math.hypot(b.x - a.x, b.y - a.y);
    return { a, b, epaisseur: 0, longueur, x: (a.x + b.x) / 2, z: (a.y + b.y) / 2, nx: sens * (b.y - a.y) / longueur, nz: sens * (a.x - b.x) / longueur };
  });
}

/** Une fixation extérieure, décalée de `x` mètres depuis le milieu du côté dans le sens des ajouts de façade. */
export function fixerEnFacade(e: Emprise, id: string, prop: IdDeDecor, { cote, x, sureleveM, niveau }: { cote: number; x: number; sureleveM: number; niveau: number }, rep: RepereTrace, cat: Catalogue): DecorPose {
  if (niveau !== 0) throw new Error('Choisissez le rez-de-chaussée pour fixer un décor en façade.');
  const mur = facadesDuTrace(e, rep, 0)[cote];
  if (!mur || !mur.longueur) throw new Error('Choisissez un côté de la maison.');
  if (!Number.isFinite(sureleveM) || sureleveM < 0) throw new Error('La surélévation doit être positive ou nulle.');
  const { x0, x1 } = encombrement(prop, cat);
  if (!Number.isFinite(x) || x + x0 < -mur.longueur / 2 || x + x1 > mur.longueur / 2) throw new Error('Le décor dépasserait du côté choisi.');
  const p = { x: mur.x + mur.nz * x + mur.nx * JEU_AU_MUR_M, z: mur.z - mur.nx * x + mur.nz * JEU_AU_MUR_M };
  const vers = poseAdossee(prop, p, 0, mur, Infinity, cat);
  const d = deplacer({ id, pos: { x: 0, y: 0 }, kind: 'prop', decor: { id: prop }, ...(sureleveM && { sureleveM }) }, vers, rep, cat);
  const limite = surelevationMaximale(d, e, rep, cat);
  if (limite === undefined || sureleveM > limite) throw new Error('Le décor dépasserait la hauteur du mur.');
  return d;
}

/** La hausse maximale du décor contre son mur de rue, jusqu'au premier retrait ou à l'égout.
 *  Sans appui en façade à l'arrondi de la pose près (millième de case et de mètre, centième de degré), aucune. */
export function surelevationMaximale(d: DecorPose, e: Emprise, rep: RepereTrace, cat: Catalogue): number | undefined {
  const maison = e.batisseur;
  if (d.z || !d.decor || d.sur || maison?.type !== 'maisonMarchande') return;
  const { x, z, lacet } = poseDuMeuble(d, rep, cat), angle = lacet * Math.PI / 180;
  const { x0, x1, y0, haut } = encombrement(d.decor.id, cat), jeu = (rep.metresPerTile + 1) / 1000;
  const appui = (m: ReturnType<typeof facadesDuTrace>[number]) => {
    const u = (x - m.x) * m.nz - (z - m.z) * m.nx;
    return Math.hypot(Math.sin(angle) - m.nx, -Math.cos(angle) - m.nz) < 0.0001
      && u + x0 >= -m.longueur / 2 - jeu && u + x1 <= m.longueur / 2 + jeu
      && Math.abs((x - m.x) * m.nx + (z - m.z) * m.nz + y0 - JEU_AU_MUR_M) <= jeu;
  };
  const cote = facadesDuTrace(e, rep, 0).findIndex(appui);
  if (cote < 0) return;
  if (maison.retraitsDeNiveau?.length) for (let i = 1; i < maison.floors; i++) {
    if (!appui(facadesDuTrace(e, rep, i)[cote])) return i * maison.story - haut;
  }
  return maison.h - haut;
}

/** La hausse maximale du décor contre le mur du dedans où il s'adosse, jusqu'au plafond de sa pièce ou de celle qu'ouvre un vide au-dessus de lui ;
 *  aucune loin d'un mur, ni sur un meuble. */
export function surelevationAuMur(d: DecorPose, planchers: readonly PlancherDuPlan[], rep: RepereTrace, cat: Catalogue): number | undefined {
  if (!d.decor || d.sur) return;
  const { x, z, lacet, niveau } = poseDuMeuble(d, rep, cat), angle = lacet * Math.PI / 180, avant = { x: Math.sin(angle), y: -Math.cos(angle) };
  const { y0, haut } = encombrement(d.decor.id, cat), dos = { x: x + avant.x * y0, y: z + avant.y * y0 };
  const etage = planchers.filter((c) => c.niveau === niveau && dansLeContour({ x, y: z }, c.contour)), plancher = plancherSous(etage, { x, y: z }, niveau);
  if (!plancher || !etage.flatMap((c) => c.parois).some(({ nature, a, b, epaisseur, haut: tete }) => {
    const long = Math.hypot(b.x - a.x, b.y - a.y), de = { x: dos.x - a.x, y: dos.y - a.y }, le = { x: (b.x - a.x) / long, y: (b.y - a.y) / long };
    const u = de.x * le.x + de.y * le.y, ecart = Math.abs(de.x * le.y - de.y * le.x);
    return nature !== 'gardeCorps' && tete > plancher.sol + haut && u >= 0 && u <= long && ecart <= epaisseur / 2 + 2 * JEU_AU_MUR_M && Math.abs(avant.x * le.x + avant.y * le.y) < 0.02;
  })) return;
  let { plafond } = plancher;
  for (let n = niveau + 1; ; n++) {
    const dessus = plancherSous(planchers, { x, y: z }, n);
    if (!dessus?.trous.some((contour) => dansLeContour({ x, y: z }, contour))) return (dessus?.releve ? dessus.sol : plafond) - plancher.sol - haut;
    plafond = dessus.plafond;
  }
}

/** Le contour au sol (m du relevé) du meuble `d`. */
export function contourDuMeuble(d: DecorPose, { origineDuReleve: o, metresPerTile: m }: RepereTrace, cat: Catalogue): { x: number; y: number }[] {
  const volume = decorEnVolume(d.decor?.id, d.facing, cat);
  if (!volume) return [];
  const faces = buildPropVolumes(volume.prop, { ancre: ancreDuDecor(d, m, cat), facing: volume.cap, biaisDeg: d.biaisDeg, baseHeightM: 0 }, m);
  return enveloppeConvexe(faces.flatMap(({ poly }) => poly.map(({ x, y }) => ({ x: x * m + o.x, y: y * m + o.z }))));
}
