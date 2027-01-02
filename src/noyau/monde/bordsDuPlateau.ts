/** LES BORDS D'UN PLATEAU DE BATAILLE, où se déploie chaque camp d'une rencontre à compagnies. MyEdO/game#5215 ; MyEdO/game#5210 */
import type { RectDeCases } from '../../data/schemas/grammaire/valeurs/plan';
import { CAMPS_ADVERSES, type CampDeLaRencontre } from '../../engine/relations';
import { chebyshev } from '../../engine/grid';
import { garanti } from '../../lib/garanti';
import { premiereCaseEnAnneaux, tientDebout } from './combatGeometry';
import type { Pt } from './path';
import { rectJouable, startOf, type EncounterDef, type Scene } from './scene';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';

/** Profondeur en cases du bord d'un camp. Valeur d'adaptation MyEdO/game#5215 */
const PROFONDEUR_DU_BORD = 2;

/** Les côtés du plateau `scene` pour la rencontre `enc`, sur `profondeur` cases du rectangle jouable (`rectJouable`) : celui du groupe à
 *  son départ (`EncounterDef.depart`, sinon `startOf`) et celui du premier adverse à son point d'entrée, sur le plus long axe qui les sépare, puis les deux flancs, entre eux. */
function cotesDuPlateau(scene: Scene, enc: EncounterDef, profondeur: number): [RectDeCases, RectDeCases, RectDeCases, RectDeCases] {
  const groupe = garanti(enc.depart ? scene.entryPoints?.[enc.depart.id] : startOf(scene), enc.id, 'départ du groupe');
  const adverse = garanti(enc.adversaire && scene.entryPoints?.[enc.adversaire.id], enc.id, 'ancre de l’adversaire');
  const zone = rectJouable(scene);
  const enLargeur = Math.abs(adverse.x - groupe.x) >= Math.abs(adverse.y - groupe.y);
  const bas = { ...zone, ...(enLargeur ? { w: profondeur } : { h: profondeur }) };
  const haut = { ...bas, ...(enLargeur ? { x: zone.x + zone.w - profondeur } : { y: zone.y + zone.h - profondeur }) };
  const flanc = enLargeur ? { x: zone.x + profondeur, y: zone.y, w: zone.w - 2 * profondeur, h: profondeur } : { x: zone.x, y: zone.y + profondeur, w: profondeur, h: zone.h - 2 * profondeur };
  const oppose = { ...flanc, ...(enLargeur ? { y: zone.y + zone.h - profondeur } : { x: zone.x + zone.w - profondeur }) };
  return [...((enLargeur ? groupe.x <= adverse.x : groupe.y <= adverse.y) ? [bas, haut] as const : [haut, bas] as const), flanc, oppose];
}

/** Le côté de chaque camp (`cotesDuPlateau`), le côté opposé, et la moitié qu'il en tient quand un autre l'y rejoint. MyEdO/game#5210 */
const PLACES = {
  groupe: { cote: 0, oppose: 1, moitie: 0 },
  ennemis: { cote: 1, oppose: 0, moitie: 0 },
  'camp-3': { cote: 2, oppose: 3, moitie: 0 },
  'camp-4': { cote: 3, oppose: 2, moitie: 1 },
  'camp-5': { cote: 2, oppose: 3, moitie: 1 },
  'camp-6': { cote: 3, oppose: 2, moitie: 0 },
} as const satisfies Record<CampDeLaRencontre, { cote: number; oppose: number; moitie: 0 | 1 }>;

/** La moitié `moitie` du rectangle `r`, sur sa longueur. */
function moitieDe(r: RectDeCases, moitie: 0 | 1): RectDeCases {
  const [w, h] = [Math.floor(r.w / 2), Math.floor(r.h / 2)];
  if (r.w >= r.h) return moitie ? { ...r, x: r.x + w, w: r.w - w } : { ...r, w };
  return moitie ? { ...r, y: r.y + h, h: r.h - h } : { ...r, h };
}

/** Le bord de chacun des `nombre` camps de la rencontre `enc` sur le plateau `scene`, dans leur ordre : son côté, ou la moitié qu'il en tient
 *  (`PLACES`) ; `enFace`, le côté opposé entier. MyEdO/game#5210 */
export function bordsDuDeploiement(scene: Scene, enc: EncounterDef, nombre: number, profondeur = PROFONDEUR_DU_BORD): { bord: RectDeCases; enFace: RectDeCases }[] {
  const cotes = cotesDuPlateau(scene, enc, profondeur);
  const places = CAMPS_ADVERSES.slice(0, nombre).map((camp) => PLACES[camp]);
  return places.map(({ cote, oppose, moitie }) => ({
    bord: places.filter((p) => p.cote === cote).length > 1 ? moitieDe(cotes[cote], moitie) : cotes[cote], enFace: cotes[oppose],
  }));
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
  const bords = bordsDuDeploiement(scene, enc, nombre, profondeur), bordDe = (c: CampDeLaRencontre) => bords[CAMPS_ADVERSES.indexOf(c)].bord;
  return encercle && nombre === 2 ? [bordDe(camp), bordDe(encercle)] : [bordDe(camp)];
}

/** D'où part un camp, ce à quoi il fait face, s'il se serre autour de son départ, faute de colonne le long de son bord, si une coque
 *  l'embarque à l'ouverture (`embarquerLeGroupe`), et d'où part sa seconde moitié. */
export interface DepartDeCamp { depart: Pt; cibles: readonly Pt[]; serre?: true; embarque?: boolean; revers?: DepartDeCamp }

const milieuDe = (r: RectDeCases): Pt => ({ x: r.x + Math.floor(r.w / 2), y: r.y + Math.floor(r.h / 2) });

/** La case du rectangle `r` la plus proche de `p`. */
const auPlusPres = (r: RectDeCases, p: Pt): Pt => ({ x: Math.max(r.x, Math.min(r.x + r.w - 1, p.x)), y: Math.max(r.y, Math.min(r.y + r.h - 1, p.y)) });

/** Les cases qu'un camp des flancs laisse entre son départ et ceux des autres. Valeur d'adaptation MyEdO/game#5210 */
const ECART_DES_DEPARTS = 6;

/** Le départ de chaque camp d'une rencontre à `nombre` camps `enc` sur le plateau `scene`, dans leur ordre : le groupe de `depart` et le
 *  premier adverse de son point d'entrée, face à face, les suivants serrés au plus près du milieu de leur bord (`bordsDuDeploiement`)
 *  où l'on tient debout (`tientDebout`), à l'écart des autres s'il se peut (`ECART_DES_DEPARTS`), face au bord d'en face, et à un siège (`EncounterDef.siege`) du côté de l'assaillant ; le camp `encercle`, serré au milieu du
 *  plateau, l'attaquant seul pour moitié à chaque bord (`placesDuCamp`). MyEdO/game#5210 ; MyEdO/game#5215 */
export function departsDesCamps(scene: Scene, enc: EncounterDef, depart: Pt, nombre: number, encercle?: CampDeLaRencontre, cat: Catalogue = catalogueDuProcessus()): DepartDeCamp[] {
  const adverse = garanti(enc.adversaire && scene.entryPoints?.[enc.adversaire.id], enc.id, 'ancre de l’adversaire');
  const debout = tientDebout(scene, enc.siege === 'ennemis' ? adverse : depart, new Set(), cat);
  const portee = Math.max(scene.dimensions.w, scene.dimensions.h);
  const bords = bordsDuDeploiement(scene, enc, nombre);
  const departs: DepartDeCamp[] = [{ depart, cibles: [adverse] }, { depart: adverse, cibles: [depart] }];
  for (const { bord, enFace } of bords.slice(2)) {
    const milieu = milieuDe(bord);
    const pris = departs.slice(2).map((d) => d.depart);
    const aLEcart = (x: number, y: number) => debout(x, y) && [...bords.slice(0, 2).map((face) => auPlusPres(face.bord, { x, y })), ...pris].every((autre) => chebyshev(autre, { x, y }) >= ECART_DES_DEPARTS);
    departs.push({ depart: premiereCaseEnAnneaux(milieu, 0, portee, aLEcart) ?? premiereCaseEnAnneaux(milieu, 0, portee, debout) ?? milieu, cibles: [milieuDe(enFace)], serre: true });
  }
  if (!encercle) return departs;
  const milieu = milieuDe(milieuDuPlateau(scene));
  const centre = premiereCaseEnAnneaux(milieu, 0, portee, debout) ?? milieu;
  const laisse = departs[CAMPS_ADVERSES.indexOf(encercle)];
  return departs.map((d): DepartDeCamp => {
    if (d === laisse) return { depart: centre, cibles: departs.filter((a) => a !== laisse).map((a) => a.depart), serre: true };
    const face = { ...d, cibles: [centre] };
    return nombre === 2 ? { ...face, revers: { depart: laisse.depart, cibles: [centre] } } : face;
  });
}
