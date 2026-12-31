/**
 * LA POSE d'un décor dans sa case : la case et le calage qui portent son ancre en un point (`poseDeLAncre`), et son
 * APPUI quand il est posé sur un autre (`SceneEntity.sur`), ce qu'un décor qui bouge emporte (`emporterLesObjets`).
 *
 * L'APPUI d'un décor POSÉ SUR un autre (`SceneEntity.sur`) : une lettre sur un bureau, un chandelier sur une table, une
 * caisse sur une autre. Le plan du décor posé reste le sien (`pos`, `calage`) ; seul son PIED vient du support, le
 * DESSUS de celui-ci à l'aplomb de son ancre (`dessusSous`, `data/schemas/props.types.ts`). La grille n'en sait rien : l'appui ne
 * change ni empreinte, ni blocage, ni ligne de vue.
 *
 * Un appui TIENT quand le support est un décor de la scène, sur la même couche, qu'il porte un dessus sous l'ancre du
 * décor posé et que la chaîne des supports ne revient pas sur lui (`fauteDAppui`). Le validateur de scène dit la faute ;
 * l'éditeur et le jeu retirent l'appui qui ne tient plus dans la mutation même (`normaliserLesAppuis`) : l'objet
 * retombe sur le sol de sa case. PUR.
 */
import { dansLeContour } from '../../geometry/contour';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { entreeDe, type Catalogue } from '../../data/schemas/catalogue/catalogue';
import { calageDuDecalage, dessusSous, empreinteDuProp, encombrementDuProp, estAccroche, offsetAncre, type Calage } from '../../data/schemas/props.types';
import { ancreDuDecor } from './footprint';
import { PLANCHER_M } from './batiment/plan';
import { contourAuNiveau } from './volume/partsDesCases';
import { heightAt, type Emprise, type Scene, type SceneDuVolume, type SceneEntity } from './scene';
import { sceneMetresPerTile } from '../../geometry/grid';
import { reperesDuReleve } from './reperesDuReleve';
import { memoByRef, memoByRefDeps } from './sceneMemo';
import { boiteDe, indexDeBoites } from '../../geometry/indexDeBoites';

/** Le dessus du décor `support` à l'aplomb du point `p` (cases), en mètres depuis son pied ; `undefined` sans dessus,
 *  ou s'il est accroché (`estAccroche`). */
function dessusA(support: SceneEntity, p: { x: number; y: number }, mpt: number, cat: Catalogue): number | undefined {
  const a = ancreDuDecor(support, mpt, cat), { echelle = 1 } = support, m = mpt / echelle;
  const prop = entreeDe('props', support.decor?.id, cat);
  if (estAccroche(prop)) return undefined;
  // LE site de conversion cases → mètres de l'appui (#1507, déclaré par `noyau/monde/echelle-de-scene.test.ts`).
  const dessus = dessusSous(prop, support, (p.x - a.x) * m, (p.y - a.y) * m);
  return dessus === undefined ? undefined : dessus * echelle;
}

const entite = (scene: SceneDuVolume, id: string): SceneEntity | undefined => scene.entities.find((e) => e.id === id);

/** Ce qui fait tomber un appui : le support n'est pas un décor de la scène, il est sur une autre couche, l'ancre du décor
 *  posé, lui-même au sol et non accroché, n'est au-dessus d'aucun de ses dessus, ou la chaîne des supports revient sur le décor posé. */
export interface FauteDAppui {
  faute: 'support' | 'couche' | 'dessus' | 'cycle';
  support: string;
}

/** La faute de l'appui de `ent` ; `undefined` s'il n'est posé sur rien ou si son appui tient. */
export function fauteDAppui(scene: SceneDuVolume, ent: SceneEntity, cat: Catalogue = catalogueDuProcessus()): FauteDAppui | undefined {
  if (!ent.sur) return undefined;
  const support = entite(scene, ent.sur);
  const faute = (f: FauteDAppui['faute']): FauteDAppui => ({ faute: f, support: ent.sur! });
  if (support?.kind !== 'prop') return faute('support');
  if ((support.z ?? 0) !== (ent.z ?? 0)) return faute('couche');
  const mpt = sceneMetresPerTile(scene);
  if (estAccroche(entreeDe('props', ent.decor?.id, cat)) || dessusA(support, ancreDuDecor(ent, mpt, cat), mpt, cat) === undefined) return faute('dessus');
  if (portePar(scene, support, ent.id)) return faute('cycle');
  return undefined;
}

/** `e` est-il le décor `id`, ou porté par lui de proche en proche ? */
export function portePar(scene: SceneDuVolume, e: SceneEntity, id: string): boolean {
  const vus = new Set<string>();
  for (let porte: SceneEntity | undefined = e; porte && !vus.has(porte.id); porte = porte.sur ? entite(scene, porte.sur) : undefined) {
    if (porte.id === id) return true;
    vus.add(porte.id);
  }
  return false;
}

type Maison = Extract<Emprise['batisseur'], { type: 'maisonMarchande' }>;
const maisonsRangees = memoByRefDeps<NonNullable<SceneDuVolume['emprises']>, ReturnType<typeof indexDeBoites<Emprise>>>();
/** Le côté (cases) d'une cellule de maisons. */
const CELLULE_DE_MAISONS = 8;
/** Ce que `test` tire de la première des maisons à étages de `emprises` dont la boîte tient `ancre`. */
function dansUneMaison<T>(emprises: NonNullable<SceneDuVolume['emprises']>, ancre: { x: number; y: number }, mpt: number, test: (emprise: Emprise, maison: Maison) => T | undefined): T | undefined {
  const maisons = maisonsRangees(emprises, [mpt], () => indexDeBoites(emprises.flatMap((e) => {
    const { batisseur } = e;
    if (batisseur?.type !== 'maisonMarchande') return [];
    return [[boiteDe(Array.from({ length: batisseur.floors }, (_, n) => contourAuNiveau(e, n, mpt)).flat()), e] as const];
  }), CELLULE_DE_MAISONS));
  let trouve: T | undefined;
  maisons(ancre, ancre, (e) => (trouve = test(e, e.batisseur as Maison)) !== undefined);
  return trouve;
}

/** Le sol (m) de l'étage `ent.z` de la maison où tombe l'ancre de `ent`, comble ou terrasse compris, ou de la cave de son bâtiment au rang −1, quand
 *  la scène n'a pas de couche à ce rang ; `undefined` s'il a une couche, ou si aucune maison n'a cet étage là. */
export function solDEtage(scene: SceneDuVolume, ent: SceneEntity, cat: Catalogue = catalogueDuProcessus()): number | undefined {
  const z = ent.z ?? 0;
  if (z === 0 || !scene.emprises?.length || scene.layers.some((l) => l.z === z)) return undefined;
  const mpt = sceneMetresPerTile(scene), ancre = ancreDuDecor(ent, mpt, cat);
  if (z === -1) {
    // Une pièce de cave sort parfois de sous sa maison.
    const ici = reperesDuReleve(scene).enReleve(ancre);
    const creusee = scene.batiments?.find((b) => b.caveM && b.pieces?.some((p) => p.niveau === z && dansLeContour(ici, p.contour.map(({ x, z: y }) => ({ x, y })))));
    if (creusee) return -creusee.caveM!;
  }
  return dansUneMaison(scene.emprises, ancre, mpt, (emprise, { floors, h, story }) => {
    if (z > floors || !dansLeContour(ancre, contourAuNiveau(emprise, Math.min(z, floors - 1), mpt))) return undefined;
    if (z > 0) return z === floors ? h : z * story;
    const cave = scene.batiments?.find((b) => b.emprises.includes(emprise.id))?.caveM;
    return z === -1 && cave ? -cave : undefined;
  });
}

/** Les pièces relevées des bâtiments : leur contour du relevé, sa boîte et leur hausse (m). */
const releveesDe = memoByRef((batiments: NonNullable<SceneDuVolume['batiments']>) =>
  batiments.flatMap((b) => (b.pieces ?? []).flatMap(({ niveau, contour, releveM }) => {
    if (!releveM) return [];
    const points = contour.map(({ x, z: y }) => ({ x, y }));
    return [{ niveau, points, boite: boiteDe(points), releveM }];
  })));

/** De combien (m) la pièce de bâtiment où tombe l'ancre de `ent` relève le plancher de son étage. */
function relevementSous(scene: SceneDuVolume, ent: SceneEntity, cat: Catalogue): number {
  const relevees = scene.batiments ? releveesDe(scene.batiments) : [], etage = ent.z ?? 0;
  if (!relevees.length) return 0;
  const { x, y } = reperesDuReleve(scene).enReleve(ancreDuDecor(ent, sceneMetresPerTile(scene), cat));
  return relevees.find(({ niveau, points, boite: b }) => niveau === etage && x >= b.x0 && x <= b.x1 && y >= b.y0 && y <= b.y1 && dansLeContour({ x, y }, points))?.releveM ?? 0;
}

/** Le dessous (m) du plafond au-dessus de l'ancre de `ent` : celui de son étage, ou d'un étage plus haut à travers les vides des
 *  planchers ; `undefined` hors d'une maison, et au comble. */
function plafondSur(scene: SceneDuVolume, ent: SceneEntity, cat: Catalogue): number | undefined {
  const z = ent.z ?? 0, mpt = sceneMetresPerTile(scene), ancre = ancreDuDecor(ent, mpt, cat), ici = reperesDuReleve(scene).enReleve(ancre);
  const auContour = (contour: readonly { x: number; z: number }[]) => dansLeContour(ici, contour.map(({ x, z: y }) => ({ x, y })));
  let dessus = z + 1;
  while (scene.batiments?.some((b) => b.pieces?.some((p) => p.niveau === dessus && p.vides?.some(auContour)))) dessus++;
  if (!dessus) return solDEtage(scene, ent, cat) === undefined ? undefined : -PLANCHER_M;
  return dansUneMaison(scene.emprises ?? [], ancre, mpt, (emprise, { floors, h, story }) =>
    z >= floors || !dansLeContour(ancre, contourAuNiveau(emprise, dessus - 1, mpt)) ? undefined : (dessus >= floors ? h : dessus * story) - PLANCHER_M);
}

/** Le sol (m) sous un décor : celui de l'étage de maison où il est posé (`solDEtage`), sinon celui de sa case, ou de la rue
 *  sur une scène sans cases. */
export const solDuDecor = (scene: SceneDuVolume, ent: SceneEntity, cat: Catalogue = catalogueDuProcessus()): number =>
  (solDEtage(scene, ent, cat) ?? (scene.deplacement === 'libre' ? 0 : heightAt(scene, ent.pos.x, ent.pos.y, ent.z ?? 0))) + relevementSous(scene, ent, cat);

/** Le pied du décor au-dessus de son appui ou du sol, surélévation comprise ; celui qui pend tient au plafond de sa pièce. */
export function piedDuDecor(scene: SceneDuVolume, ent: SceneEntity, cat: Catalogue = catalogueDuProcessus()): number {
  const support = ent.sur && !fauteDAppui(scene, ent, cat) ? entite(scene, ent.sur) : undefined;
  const hausse = ent.sureleveM ?? 0;
  const prop = entreeDe('props', ent.decor?.id, cat), plafond = prop?.pend && plafondSur(scene, ent, cat);
  if (typeof plafond === 'number') return plafond - encombrementDuProp(prop!).haut * (ent.echelle ?? 1);
  if (!support) return solDuDecor(scene, ent, cat) + hausse;
  const mpt = sceneMetresPerTile(scene);
  return piedDuDecor(scene, support, cat) + dessusA(support, ancreDuDecor(ent, mpt, cat), mpt, cat)! + hausse;
}

/** L'aire (m²) que couvre un décor ; nulle pour un type que le catalogue n'a pas. */
function aireCouverte(decor: SceneEntity['decor'], cat: Catalogue): number {
  const prop = entreeDe('props', decor?.id, cat);
  if (!prop) return 0;
  const { x0, x1, y0, y1 } = encombrementDuProp(prop);
  return (x1 - x0) * (y1 - y0);
}

/** Le décor de la couche `z` dont le dessus est le plus haut à l'aplomb du point `p` (cases), hors du décor `pose`, de
 *  ce qu'il porte et des supports plus petits que lui, comme une table pour un tapis : celui sur lequel `pose` se
 *  poserait en `p`, s'il n'est pas accroché. */
export function appuiSous(scene: Scene, p: { x: number; y: number }, z: number, pose: Pick<SceneEntity, 'id' | 'decor'>, cat: Catalogue = catalogueDuProcessus()): SceneEntity | undefined {
  if (estAccroche(entreeDe('props', pose.decor?.id, cat))) return undefined;
  const mpt = sceneMetresPerTile(scene), aire = aireCouverte(pose.decor, cat);
  let meilleur: { e: SceneEntity; haut: number } | undefined;
  for (const e of scene.entities) {
    if (e.kind !== 'prop' || (e.z ?? 0) !== z || portePar(scene, e, pose.id)) continue;
    const dessus = dessusA(e, p, mpt, cat);
    if (dessus === undefined || aireCouverte(e.decor, cat) < aire) continue;
    const haut = piedDuDecor(scene, e, cat) + dessus;
    if (!meilleur || haut > meilleur.haut) meilleur = { e, haut };
  }
  return meilleur?.e;
}

/** La scène où chaque appui qui ne tient plus est retiré (l'objet retombe au sol) ; la même référence si tous tiennent. */
export function normaliserLesAppuis(scene: Scene, cat: Catalogue = catalogueDuProcessus()): Scene {
  const fautifs = new Set(scene.entities.filter((e) => fauteDAppui(scene, e, cat)).map((e) => e.id));
  if (!fautifs.size) return scene;
  return { ...scene, entities: scene.entities.map((e) => (fautifs.has(e.id) ? sansAppui(e) : e)) };
}

function sansAppui(e: SceneEntity): SceneEntity {
  const { sur: _sur, ...reste } = e;
  return reste;
}

/** La case et le calage qui posent l'ancre du décor `ent` au point `a` (cases continues) : la case de l'empreinte dont le
 *  centre est le plus proche du point, bornée à la carte, et le calage borné à son jeu libre (`calageDuDecalage`). */
export function poseDeLAncre(scene: Scene, ent: SceneEntity, a: { x: number; y: number }, cat: Catalogue = catalogueDuProcessus()): { pos: { x: number; y: number }; calage: Calage } {
  const mpt = sceneMetresPerTile(scene);
  const prop = entreeDe('props', ent.decor?.id, cat);
  const milieu = offsetAncre(empreinteDuProp(prop, ent, mpt));
  const borne = (v: number, n: number) => Math.max(0, Math.min(n - 1, Math.round(v)));
  const pos = { x: borne(a.x - milieu.x, scene.dimensions.w), y: borne(a.y - milieu.y, scene.dimensions.h) };
  return { pos, calage: calageDuDecalage(prop, ent, mpt, { x: a.x - pos.x - milieu.x, y: a.y - pos.y - milieu.y }) };
}

/** `apres` où chaque décor que `id` porte dans `avant`, de proche en proche, a suivi son ancre du même déplacement
 *  (`poseDeLAncre`), son appui gardé : une table qu'on pousse emporte sa lettre. */
export function emporterLesObjets(avant: Scene, apres: Scene, id: string, cat: Catalogue = catalogueDuProcessus()): Scene {
  const mpt = sceneMetresPerTile(avant);
  const porteur = entite(avant, id);
  const deplace = entite(apres, id);
  if (porteur?.kind !== 'prop' || !deplace) return apres;
  const de = ancreDuDecor(porteur, mpt, cat);
  const vers = ancreDuDecor(deplace, mpt, cat);
  const dx = vers.x - de.x, dy = vers.y - de.y;
  const portes = new Set(avant.entities.filter((e) => e.id !== id && portePar(avant, e, id)).map((e) => e.id));
  if ((!dx && !dy) || !portes.size) return apres;
  return {
    ...apres,
    entities: apres.entities.map((e) => {
      if (!portes.has(e.id)) return e;
      const a = ancreDuDecor(e, mpt, cat);
      const { pos, calage } = poseDeLAncre(apres, e, { x: a.x + dx, y: a.y + dy }, cat);
      const { calage: _ancien, ...reste } = e;
      return { ...reste, pos, ...(calage.x || calage.y ? { calage } : {}) };
    }),
  };
}
