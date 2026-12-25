/** Les meubles d'une maison tracée dans l'Atelier des villes, posés par leur ancre et leur cap au relevé. PUR. MyEdO/game#7260 */
import { entreeDe, type Catalogue } from '../../data/schemas/catalogue/catalogue';
import type { DecorPose } from '../../data/schemas/grammaire/entiteDeScene';
import { angleDuDecor, polygonesDePrimitive } from '../../data/schemas/props.types';
import { enveloppeConvexe } from '../../geometry/contour';
import type { RepereTrace } from '../monde/bati/tracerEmprise';
import type { Paroi } from '../monde/batiment/plan';
import { ancreDuDecor } from '../monde/footprint';
import { appuiSous, portePar } from '../monde/poseDuDecor';
import { emptyScene } from '../monde/scene';
import { buildPropVolumes, decorEnVolume } from '../monde/volume/propVolumes';

type Decors = readonly DecorPose[];
type IdDeDecor = NonNullable<DecorPose['decor']>['id'];
/** L'ancre d'un meuble au relevé (m), son cap (degrés, 0 au nord, 90 à l'est) et son niveau, −1 à la cave. */
export interface PoseDeMeuble { x: number; z: number; lacet: number; niveau: number }

const FACES = ['N', 'E', 'S', 'O'] as const;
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
  const lacet = tourPlein(vers.lacet), cran = Math.round(lacet / 90), biaisDeg = Math.round((lacet - cran * 90) * 100) / 100;
  const tourne: DecorPose = { ...reste, pos: { x: 0, y: 0 }, facing: FACES[cran % 4], ...(vers.niveau && { z: vers.niveau }), ...(biaisDeg && { biaisDeg }) };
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
  const appui = appuiSous(scene, { x: (vers.x - o.x) / m, y: (vers.z - o.z) / m }, vers.niveau, id, cat);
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

/** La pose du type `prop` au point `p` du relevé, dos tourné au mur `mur`, et contre lui si son dos en est à moins de `porteeM`. */
export function poseAdossee(prop: string, p: { x: number; z: number }, niveau: number, { a, b, epaisseur }: Pick<Paroi, 'a' | 'b' | 'epaisseur'>, porteeM: number, cat: Catalogue): PoseDeMeuble {
  const long = Math.hypot(b.x - a.x, b.y - a.y), n = { x: -(b.y - a.y) / long, z: (b.x - a.x) / long };
  const ecart = (p.x - a.x) * n.x + (p.z - a.y) * n.z, sens = ecart < 0 ? -1 : 1;
  const dos = -Math.min(...(entreeDe('props', prop, cat)?.volume.primitives ?? []).flatMap((q) => polygonesDePrimitive(q).flatMap((poly) => poly.map((v) => v.yM))));
  const recul = Math.abs(ecart) - epaisseur / 2 - dos < porteeM ? sens * (epaisseur / 2 + dos + JEU_AU_MUR_M) - ecart : 0;
  return { x: auMillieme(p.x + n.x * recul), z: auMillieme(p.z + n.z * recul), lacet: Math.round(tourPlein(Math.atan2(sens * n.x, -sens * n.z) * 180 / Math.PI) * 100) / 100, niveau };
}

/** Le contour au sol (m du relevé) du meuble `d`. */
export function contourDuMeuble(d: DecorPose, { origineDuReleve: o, metresPerTile: m }: RepereTrace, cat: Catalogue): { x: number; y: number }[] {
  const volume = decorEnVolume(d.decor?.id, d.facing, cat);
  if (!volume) return [];
  const faces = buildPropVolumes(volume.prop, { ancre: ancreDuDecor(d, m, cat), facing: volume.cap, biaisDeg: d.biaisDeg, baseHeightM: 0 }, m);
  return enveloppeConvexe(faces.flatMap(({ poly }) => poly.map(({ x, y }) => ({ x: x * m + o.x, y: y * m + o.z }))));
}
