/** Où l'œil et les passants se tiennent et passent. */
import type { Immersion } from './vivante';
import { ENJAMBEE_M, RAYON_DE_L_OEIL_M } from '../../../src/noyau/index';
import { type VueDeLOeil, hauteurDeLOeil } from '../oeil';

/** Où l'œil se tient, au repère de la scène. */
export const pied = (im: Immersion) => im.espace.pointA({ x: im.camera.position.x / im.mpc, y: im.camera.position.z / im.mpc }, im.camera.position.y - im.oeilDuVisiteurM);
export const enCases = (im: Immersion, x: number, z: number) => im.enScene({ x, y: z });
/** La marche d'un œil à `oeilM` du sol, les portes dans leur état. */
export const marche = (im: Immersion, oeilM = im.plateau.oeilM) => im.espace.pour(RAYON_DE_L_OEIL_M, oeilM);
export const hauteurSous = (im: Immersion, oeilM: number) => (x: number, y: number, z: number, depuis?: number) => {
  const locale = hauteurDeLOeil(im.volume.hauteurs, { oeilM, oeilsSousPlafond: im.plateau.oeilsSousPlafond }, x, y, z);
  if (im.reglages.apercu && !z) return oeilM > im.plateau.oeilM ? oeilM : locale ?? oeilM;
  if (!im.ville || z !== 0 || (locale !== null && depuis === undefined)) return locale;
  const pas = marche(im, oeilM), niveau = depuis !== undefined ? pas.sol({ x, y }, depuis) : pas.auRez.sol({ x, y });
  return niveau === null ? locale : niveau + oeilM;
};
/** Aucun battant en mouvement ne balaie-t-il ce point ? */
export const battantsLibres = (im: Immersion, p: VueDeLOeil['case']) => im.battants?.passageLibre(p.x * im.mpc, p.y * im.mpc) ?? true;
export type Passage = ReturnType<typeof marche>['auRez']['passe'];
export const avecBattants = (im: Immersion, passage: Passage): Passage => (de, vers, hors) => passage(de, vers, hors) && battantsLibres(im, vers);
export const auSol = (im: Immersion, x: number, y: number, z: number, depuis?: number) => hauteurSous(im, im.plateau.oeilM)(x, y, z, depuis);
const placeLibre = (im: Immersion, p: VueDeLOeil['case']) => auSol(im, p.x, p.y, 0) !== null && marche(im).tient({ ...p, z: 0 }) && marche(im).auRez.passe(p, p) && battantsLibres(im, p);
/** La marche libre où un bâtiment porte un plan : la place de l'œil au bout du pas (repère de la scène), `null` arrêté, `undefined` hors des plans. */
export function marcheDansLesBatiments(im: Immersion, oeilM: number) {
  return (u: number, v: number) => {
    if (im.etages && !im.etages.auRez()) return undefined;
    const { x, y: hauteur, z } = im.camera.position, de = { x: x / im.mpc, y: z / im.mpc }, a = { x: u / im.mpc, y: v / im.mpc }, ici = marche(im, oeilM);
    if (!ici.dansUnPlan(de) && !ici.dansUnPlan(a)) return undefined;
    const y = hauteur - oeilM, pas = ici.avancer(de, a, y);
    if (!pas) return null;
    const place = { x: pas.p.x * im.mpc, y: pas.y + oeilM, z: pas.p.y * im.mpc };
    if (!battantsLibres(im, pas.p) || !(im.mobilier?.passageLibre(im.enReleve(de), im.enReleve(pas.p), pas.y, RAYON_DE_L_OEIL_M) ?? true)) return null;
    const auRez = Math.abs(y) < ENJAMBEE_M && Math.abs(pas.y) < ENJAMBEE_M;
    return auRez && !(im.habitants?.passageLibre(im.enReleve(de), im.enReleve(pas.p), y) ?? true) ? null : place;
  };
}
export const libreEnMetres = (im: Immersion, x: number, z: number) => placeLibre(im, enCases(im, x, z));
export function libreDansLaRue(im: Immersion, x: number, z: number) {
  const p = enCases(im, x, z);
  return placeLibre(im, p) && !im.sousUnToit(p);
}
/** Le point libre selon `libre` le plus proche de `x`, `z` (mètres du relevé), à 12 m au plus, cherché d'abord vers `lacet`. */
export function arriveeLibre(im: Immersion, x: number, z: number, lacet?: number, libre = (x: number, z: number) => libreDansLaRue(im, x, z)) {
  if (libre(x, z)) return { x, z };
  const direction = lacet === undefined ? 0 : (lacet - 90) * Math.PI / 180;
  const pas = 0.25;
  for (let r = pas; r <= 12; r += pas) {
    const n = Math.ceil(2 * Math.PI * r / pas);
    for (let i = 0; i < n; i++) {
      const ecart = lacet === undefined ? i : (i % 2 ? -1 : 1) * Math.ceil(i / 2);
      const a = direction + ecart * 2 * Math.PI / n;
      const u = x + r * Math.cos(a), v = z + r * Math.sin(a);
      if (libre(u, v)) return { x: u, z: v };
    }
  }
  console.warn(`Arrivée sans point libre à 12 m : ${x}, ${z}.`);
  return { x, z };
}
