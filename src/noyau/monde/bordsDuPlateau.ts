/** LES BORDS D'UN PLATEAU DE BATAILLE, où se déploie chaque camp d'une rencontre à compagnies. MyEdO/game#5215 ; MyEdO/game#5210 */
import type { RectDeCases } from '../../data/schemas/grammaire/valeurs/plan';
import { CAMPS_ADVERSES, type CampDeLaRencontre } from '../../engine/relations';
import { garanti } from '../../lib/garanti';
import { premiereCaseEnAnneaux, tientDebout } from './combatGeometry';
import type { Pt } from './path';
import { rectJouable, startOf, type EncounterDef, type Scene } from './scene';

/** Profondeur en cases du bord d'un camp. Valeur d'adaptation MyEdO/game#5215 */
const PROFONDEUR_DU_BORD = 2;

/** Les bords des camps de la rencontre `enc` sur le plateau `scene`, dans l'ordre de `RencontreDuTour.camps` : au
 *  rectangle jouable (`rectJouable`), le côté où chacun se déploie, le groupe à `heroStart` (`startOf`), le premier adverse à son
 *  point d'entrée, sur le plus long axe qui les sépare, puis les deux côtés de cet axe, entre leurs bords. MyEdO/game#5210 */
export function bordsDuDeploiement(scene: Scene, enc: EncounterDef, profondeur = PROFONDEUR_DU_BORD): [RectDeCases, RectDeCases, RectDeCases, RectDeCases] {
  const groupe = garanti(startOf(scene), scene.id, 'départ du groupe');
  const adverse = garanti(enc.adversaire && scene.entryPoints?.[enc.adversaire.id], enc.id, 'ancre de l’adversaire');
  const zone = rectJouable(scene);
  const enLargeur = Math.abs(adverse.x - groupe.x) >= Math.abs(adverse.y - groupe.y);
  const bas = { ...zone, ...(enLargeur ? { w: profondeur } : { h: profondeur }) };
  const haut = { ...bas, ...(enLargeur ? { x: zone.x + zone.w - profondeur } : { y: zone.y + zone.h - profondeur }) };
  const flanc = enLargeur ? { x: zone.x + profondeur, y: zone.y, w: zone.w - 2 * profondeur, h: profondeur } : { x: zone.x, y: zone.y + profondeur, w: profondeur, h: zone.h - 2 * profondeur };
  const oppose = { ...flanc, ...(enLargeur ? { y: zone.y + zone.h - profondeur } : { x: zone.x + zone.w - profondeur }) };
  return [...((enLargeur ? groupe.x <= adverse.x : groupe.y <= adverse.y) ? [bas, haut] as const : [haut, bas] as const), flanc, oppose];
}

/** Le milieu du plateau `scene` : le quart de son rectangle jouable en largeur, sa moitié en hauteur. Valeur d'adaptation MyEdO/game#5215 */
export function milieuDuPlateau(scene: Scene): RectDeCases {
  const { x, y, w, h } = rectJouable(scene);
  return { x: x + Math.floor(w * 3 / 8), y: y + Math.floor(h / 4), w: Math.ceil(w / 4), h: Math.ceil(h / 2) };
}

/** Où se place le camp `camp` d'une rencontre à `nombre` camps `enc`, le camp `encercle` au milieu du plateau : chacun à son bord, l'attaquant
 *  seul à celui que le camp du milieu a laissé aussi. Valeur d'adaptation MyEdO/game#5215 */
export function placesDuCamp(scene: Scene, enc: EncounterDef, camp: CampDeLaRencontre, nombre: number, encercle: CampDeLaRencontre | undefined, profondeur?: number): RectDeCases[] {
  if (camp === encercle) return [milieuDuPlateau(scene)];
  const bords = bordsDuDeploiement(scene, enc, profondeur), bordDe = (c: CampDeLaRencontre) => bords[CAMPS_ADVERSES.indexOf(c)];
  return encercle && nombre === 2 ? [bordDe(camp), bordDe(encercle)] : [bordDe(camp)];
}

/** D'où part un camp, ce à quoi il fait face, s'il se serre autour de son départ, faute de colonne le long de son bord, et d'où part sa seconde moitié. */
export interface DepartDeCamp { depart: Pt; cibles: readonly Pt[]; serre?: true; revers?: DepartDeCamp }

/** Le départ de chaque camp d'une rencontre à `nombre` camps `enc` sur le plateau `scene`, dans leur ordre : le groupe de `depart` et le
 *  premier adverse de son point d'entrée, face à face, les suivants serrés au plus près du milieu de leur bord (`bordsDuDeploiement`)
 *  où l'on tient debout (`tientDebout`), face au bord d'en face ; le camp `encercle`, serré au milieu du plateau, l'attaquant seul pour moitié à
 *  chaque bord (`placesDuCamp`). MyEdO/game#5210 ; MyEdO/game#5215 */
export function departsDesCamps(scene: Scene, enc: EncounterDef, depart: Pt, nombre: number, encercle?: CampDeLaRencontre): DepartDeCamp[] {
  const adverse = garanti(enc.adversaire && scene.entryPoints?.[enc.adversaire.id], enc.id, 'ancre de l’adversaire');
  const debout = tientDebout(scene, depart, new Set());
  const auMilieu = (rect: RectDeCases): Pt => {
    const milieu = { x: rect.x + Math.floor(rect.w / 2), y: rect.y + Math.floor(rect.h / 2) };
    return premiereCaseEnAnneaux(milieu, 0, Math.max(scene.dimensions.w, scene.dimensions.h), debout) ?? milieu;
  };
  const milieux = bordsDuDeploiement(scene, enc).slice(2).map(auMilieu);
  const departs: DepartDeCamp[] = [
    { depart, cibles: [adverse] }, { depart: adverse, cibles: [depart] },
    ...milieux.map((milieu, i) => ({ depart: milieu, cibles: [milieux[1 - i]], serre: true as const })),
  ].slice(0, nombre);
  if (!encercle) return departs;
  const centre = auMilieu(milieuDuPlateau(scene));
  const laisse = departs[CAMPS_ADVERSES.indexOf(encercle)];
  return departs.map((d): DepartDeCamp => {
    if (d === laisse) return { depart: centre, cibles: departs.filter((a) => a !== laisse).map((a) => a.depart), serre: true };
    const face = { ...d, cibles: [centre] };
    return nombre === 2 ? { ...face, revers: { depart: laisse.depart, cibles: [centre] } } : face;
  });
}
