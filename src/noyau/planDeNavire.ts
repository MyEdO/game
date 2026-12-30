/**
 * Les ponts d'un navire posés dans une scène (#3686) : le navire est l'entité `personnage` dont le `vehicule` est un
 * véhicule à plan des ponts (`typesDeNavire`), le combattant qu'il est en mer. Dans une scène à l'échelle de son
 * plan (`sceneMetresPerTile`), les ponts de son TYPE et ce qu'y ajoutent ses Améliorations (`pontsDuNavire`),
 * compilés par `buildScene`, se recopient centrés sur son empreinte de combattant (`footprintN`, coin nord-ouest à sa
 * `pos`), à son cap (`facing`, cardinal) et à son étage (`z`). Un pont devient l'étage `z + rang`, à ses hauteurs ;
 * ses cloisons, portes, échelles et décors tournent avec lui ; ses pièces et ses décors prennent l'id du navire en
 * préfixe. Le plan d'un type a sa proue à `x = 0`, tribord à `y = 0` : au cap `O`, il se pose tel quel. Les ponts
 * se dérivent au chargement d'une scène en jeu (`poserLesNavires`, `registerScene`) et dans la vue de l'éditeur
 * (`vueDeLaScene`), qui les pose (`poserUnNavire`) ; ce qu'ils posent garde le
 * navire d'où il vient (`provenanceDesNavires`), que l'hôte montre par le modèle 3D de son type posé au centre de
 * ses ponts (`coquesDeLaScene`), le repère du plan étant celui du modèle (`pontsDeLaFiche.ts`) ; l'occupant d'une
 * case que ce modèle rogne s'y tient au centre de son emprise libre (`stationsDuNavire`, #3767).
 */
import type { Combatant, NavalTraitRef } from '../engine/types';
import type { DerivationDeTir } from '../engine/modeDeCombat';
import type { RaisonDuRefusDePose } from '../engine/raisonsDuRefus';
import { aLEchelleDesPonts, estUnNavireAPonts, rectangleDesPonts, rectangleDesPontsPoses } from '../data/schemas/catalogue/poseDesPonts';
import { collectionDuCatalogue, entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { catalogueDu } from '../engine/catalogueDu';
import { idDEntiteNeuf, type IdsDesAutresScenes } from './monde/idsDEntites';
import type { Terrain } from '../data/schemas/defs-scenes/scene';
import { CAP_IDENTITE_PROP } from '../data/schemas/props.types';
import { DIR4_ORDER, DIR8_DELTA, rotateDir8, type Dir4, type Dir8 } from '../geometry/dir8';
import { garanti } from '../lib/garanti';
import type { Scene, SceneEffectZone, SceneEntity, WallSeg } from './monde/scene';
import {
  casesDeLArete,
  collapsedTileKey,
  dansLaZoneJouable,
  edgeOf,
  FABRIQUES_DE_CLE_D_ARETE,
  heightAt,
  isWalkable,
  plafondDe,
  plancherPresent,
  porteAuteur,
  tileAt,
} from './monde/scene';
import { escaladeDuPas } from './monde/escalade';
import { sceneMetresPerTile } from '../geometry/grid';
import { edgeKey } from './monde/facades';
import { targetArc } from './monde/fireArc';
import type { Pt } from './monde/path';
import {
  corpsDe,
  coteDeLEmpreinte,
  directionDesCorps,
  entiteFootTiles,
  estCoqueTerrestrePosee,
  footprintN,
  footprintTiles,
  porteParLaScene,
} from './monde/footprint';
import { casesTenues, isFlankOrRear } from './monde/combatGeometry';
import { corpsQuiPorte } from './mount';
import { vehiculeDeBord } from './monde/shipPostes';
import { tireLaCoque } from '../engine/shipCritical';
import type { BattleState } from './etatDeBataille';
import { tileKey } from './monde/path';
import { estNavire } from '../engine/coque';
import { sceneEntitySchema } from '../data/schemas/defs-scenes/scene';
import { porterLesCases, type CarteDeCases } from './translationDeLaScene';
import { estAbsent, terrainDeCoque } from './monde/terrain';
import { gradeBetween } from './monde/relief';
import { vehiculeDuCombattant, type VehiculeDuCombattant } from './apparence/combattant';
import { ficheDEntite } from './monde/sceneNpc';
import { memoByRefDeps } from './monde/sceneMemo';
import { addEntity } from './sceneEdit/entites';
import { addLayer, paintTiles } from './sceneEdit/terrain';
import { paintHeight, patchWall, setEdgeWall } from './sceneEdit/murs';
import { buildScene, type MapSpec } from './mapSpec';
import { pontsDeLaFiche } from './pontsDeLaFiche';
import { sourceDeLaGraine } from './rollSeam';

/** Les types de navire qui se posent par leurs ponts (`estUnNavireAPonts`), chacun l'id de son véhicule et son nom, dans
 *  l'ordre du dataset. */
export function typesDeNavire(cat: Catalogue): readonly { id: string; label: string }[] {
  return collectionDuCatalogue('vehicles', cat).flatMap(({ id, label }) => (estUnNavireAPonts(id, cat) ? [{ id, label }] : []));
}

/** Les caps où un navire se pose par ses ponts : les cardinaux (`poseDe`). */
export const CAPS_DES_PONTS: readonly Dir4[] = DIR4_ORDER;

/** Les ponts du type `ref` avec ce qu'y ajoutent les Améliorations `upgrades` (`pontsDeLaFiche`) ; une Amélioration qui
 *  ne change rien à bord (Bélier, Lissage…) n'y ajoute rien. */
export function pontsDuNavire(ref: string, upgrades: readonly NavalTraitRef[], cat: Catalogue = catalogueDuProcessus()): MapSpec {
  const { plan, apportDe } = pontsDeLaFiche(ref, cat);
  return upgrades.reduce<MapSpec>((ponts, { id }) => {
    const apport = apportDe(id);
    if (!apport) return ponts;
    return {
      ...ponts,
      relief: [...(ponts.relief ?? []), ...(apport.relief ?? [])],
      elevate: { ...ponts.elevate, ...apport.elevate },
      walls: [...(ponts.walls ?? []), ...(apport.walls ?? [])],
      entities: [...(ponts.entities ?? []), ...(apport.entities ?? [])],
    };
  }, plan);
}

/** Quarts de tour horaires du plan vers l'hôte, par cap. */
const QUARTS: Record<Dir4, number> = { O: 0, N: 1, E: 2, S: 3 };

/** Case hôte de la case (x, y) d'un plan de `w` × `h` au cap `cap` : tribord reste à la droite de la proue. */
function versLHote(cap: Dir4, w: number, h: number): (x: number, y: number) => Pt {
  switch (cap) {
    case 'O': return (x, y) => ({ x, y });
    case 'E': return (x, y) => ({ x: w - 1 - x, y: h - 1 - y });
    case 'N': return (x, y) => ({ x: h - 1 - y, y: x });
    case 'S': return (x, y) => ({ x: y, y: w - 1 - x });
  }
}

/** Le vecteur (x, y) tourné de `quarts` quarts de tour horaires, comme `versLHote` tourne les cases d'un plan. */
function tourner(quarts: number, v: { x: number; y: number }): { x: number; y: number } {
  let { x, y } = v;
  for (let q = 0; q < quarts; q++) [x, y] = [0 - y, x]; // `0 - y` : jamais de zéro négatif dans la donnée
  return { x, y };
}

/** L'entité `e` portée par `carte`, un déplacement rigide de `quarts` quarts de tour horaires : ses cases posées
 *  (`porterLesCases`), son ancre au coin nord-ouest de ses cases portées, son cap et son calage tournés avec elle. */
export function porterLEntite(e: SceneEntity, carte: CarteDeCases, quarts: number, mpt: number, cat: Catalogue): SceneEntity {
  const cases = entiteFootTiles(e, mpt, cat).map(carte);
  return {
    ...porterLesCases(sceneEntitySchema, e, carte),
    pos: { x: Math.min(...cases.map((c) => c.x)), y: Math.min(...cases.map((c) => c.y)) },
    facing: rotateDir8(e.facing ?? CAP_IDENTITE_PROP, 2 * quarts),
    ...(e.calage ? { calage: tourner(quarts, e.calage) } : {}),
  };
}

/** Une pose associe l'entité et ses Améliorations à son rectangle de flottaison et à son pont le plus bas. */
interface PoseDeNavire extends NonNullable<ReturnType<typeof rectangleDesPonts>> {
  id: string;
  ref: string;
  upgrades: readonly NavalTraitRef[];
  z: number;
}

/** L'entité `ent` est-elle un navire à ponts (`estUnNavireAPonts`), dont la pose dérive les ponts d'une scène ? */
export const estEntiteDeNavire = (ent: SceneEntity, cat: Catalogue): boolean =>
  ent.kind === 'personnage' && estUnNavireAPonts(ent.vehicule?.id, cat);

/** La pose effective d'un navire à ponts, contenue dans la carte. */
function poseDe(scene: Pick<Scene, 'metresPerTile' | 'dimensions'>, ent: SceneEntity, cat: Catalogue): PoseDeNavire | null {
  if (!estEntiteDeNavire(ent, cat) || !ent.vehicule) return null;
  const rectangle = rectangleDesPontsPoses(scene, ent, cat);
  return rectangle && { ...rectangle, id: ent.id, ref: ent.vehicule.id, upgrades: ent.upgrades ?? [], z: ent.z ?? 0 };
}

type SceneDesNavires = Pick<Scene, 'entities' | 'metresPerTile' | 'dimensions' | 'deplacement'>;
const posesDe = (scene: SceneDesNavires, cat: Catalogue): PoseDeNavire[] => scene.entities.flatMap((e) => poseDe(scene, e, cat) ?? []);

const memoriserLesPoses = memoByRefDeps<SceneDesNavires, ReadonlyMap<string, PoseDeNavire>>();
const posesParId = (scene: SceneDesNavires, cat: Catalogue) =>
  memoriserLesPoses(scene, [cat], () => new Map(posesDe(scene, cat).map((pose) => [pose.id, pose])));

/** Le cap du navire dont les ponts constituent le plateau de la scène. */
const capDuNavirePose = (scene: SceneDesNavires | null | undefined, id: string, cat: Catalogue): Dir4 | undefined =>
  scene ? posesParId(scene, cat).get(id)?.cap : undefined;

/** Le combattant `id` est-il un navire dont `scene` pose les ponts ? Ses ponts portent alors son corps. */
export const estPoseParSesPonts = (scene: SceneDesNavires | null | undefined, id: string, cat: Catalogue = catalogueDuProcessus()): boolean =>
  capDuNavirePose(scene, id, cat) !== undefined;

/** Les coques terrestres que `scene` porte (`estCoqueTerrestrePosee`), par id. */
const memoriserLesCoquesTerrestres = memoByRefDeps<SceneDesNavires, ReadonlyMap<string, SceneEntity>>();
const coquesTerrestresParId = (scene: SceneDesNavires, cat: Catalogue) =>
  memoriserLesCoquesTerrestres(scene, [cat], () => new Map(scene.entities.filter((e) => estCoqueTerrestrePosee(scene, e, cat)).map((e) => [e.id, e])));

/** Le cap que `scene` donne au corps `id` qu'elle montre par le monde (`coquesDeLaScene`) : celui de la pose de ses
 *  ponts, ou celui de son entité, le nord sans cap ; `undefined` pour un corps mobile. */
const capDeLaScene = (scene: SceneDesNavires | null | undefined, id: string, cat: Catalogue): Dir8 | undefined => {
  if (!scene) return undefined;
  const coque = coquesTerrestresParId(scene, cat).get(id);
  return capDuNavirePose(scene, id, cat) ?? (coque && (coque.facing ?? 'N'));
};

/** Le corps `id` se montre-t-il par le monde, sous le modèle de sa coque (`coquesDeLaScene`), au cap de la scène ? */
export const seMontreParLeMonde = (scene: SceneDesNavires | null | undefined, id: string, cat: Catalogue = catalogueDuProcessus()): boolean =>
  capDeLaScene(scene, id, cat) !== undefined;

/** Le cap que la scène donne à un corps qu'elle montre par le monde (`capDeLaScene`), l'orientation en jeu pour les
 *  corps mobiles. */
export const capEnCombat = (etat: { scene?: SceneDesNavires | null; facing?: Readonly<Record<string, Dir8>>; catalogue?: Catalogue }, id: string): Dir8 | undefined =>
  capDeLaScene(etat.scene, id, catalogueDu(etat)) ?? etat.facing?.[id];

/** Ce qui sépare deux rangs d'un attelage, et ses deux files, en cases. */
const RANG_D_ATTELAGE = 0.9;
const FILES_D_ATTELAGE = 0.6;

/** Ce dont la figure de `c` se montre en avant de sa case, en cases, dans l'axe du cap (`capEnCombat`) : une bête qui tire
 *  (`tireLaCoque`) le véhicule dont elle partage la case (`vehiculeDeBord`) marche devant lui, par rangs de deux, le
 *  dernier rang seul au milieu ; `null` pour tout autre corps. */
export function avanceDuTrait(etat: Parameters<typeof capEnCombat>[0] & { battle?: Pick<BattleState, 'combatants'> | null }, c: Combatant): [dx: number, dy: number] | null {
  const cat = catalogueDu(etat);
  const combattants = etat.battle?.combatants ?? [];
  const vehicule = tireLaCoque(c, cat) ? vehiculeDeBord(combattants, c, cat) : undefined;
  if (!vehicule) return null;
  const trait = combattants.filter((b) => tireLaCoque(b, cat) && vehiculeDeBord(combattants, b, cat) === vehicule);
  const i = trait.findIndex((b) => b.id === c.id);
  const { gx, gy } = DIR8_DELTA[capEnCombat(etat, vehicule.id) ?? 'N'];
  const pas = Math.hypot(gx, gy);
  const [cotes, coque] = [footprintN(c, cat), footprintN(vehicule, cat)];
  const devant = ((cotes + coque) / 2 + Math.floor(i / 2) * RANG_D_ATTELAGE) / pas;
  const deCote = i === trait.length - 1 && i % 2 === 0 ? 0 : ((i % 2 ? 1 : -1) * FILES_D_ATTELAGE) / 2 / pas;
  const centre = (coque - cotes) / 2;
  return [centre + gx * devant - gy * deCote, centre + gy * devant + gx * deCote];
}

/** D'où l'attaquant frappe sa cible, d'après le cap de celle-ci et les corps qui les portent (`corpsQuiPorte`) : de face ou
 *  non, et de quel côté d'une coque ; sans l'un d'eux, ni de face ni d'un côté connu. LDB 14 l.62 ; EER 014 l.49 */
export function provenanceDuCoup(etat: Parameters<typeof capEnCombat>[0] & { battle?: Pick<BattleState, 'combatants'> | null }, attaquant: Combatant, cible: Combatant): Pick<DerivationDeTir, 'deFace' | 'cote'> {
  const cap = capEnCombat(etat, cible.id);
  const combattants = etat.battle?.combatants ?? [];
  const deLa = corpsDe(corpsQuiPorte(combattants, attaquant)), ici = corpsDe(corpsQuiPorte(combattants, cible));
  if (!cap || !deLa || !ici) return { deFace: false };
  const vers = directionDesCorps(etat.scene, ici, deLa, catalogueDu(etat));
  const cotes = { proue: 'avant', babord: 'cote', tribord: 'cote', poupe: 'arriere' } as const;
  return { deFace: !isFlankOrRear(cap, vers), cote: cotes[targetArc(cap, vers)] };
}

/** La case hôte, en cases continues, de chaque point (x, y) des ponts `navire` posés selon `pose`. */
function versLaScene(navire: Pick<Scene, 'dimensions'>, pose: PoseDeNavire): (x: number, y: number) => Pt {
  const tourne = versLHote(pose.cap, navire.dimensions.w, navire.dimensions.h);
  return (x, y) => {
    const p = tourne(x, y);
    return { x: pose.x + p.x, y: pose.y + p.y };
  };
}

/** Les champs d'une arête au-delà de sa place. */
function champsDeLArete(w: WallSeg): Partial<WallSeg> {
  const { x: _x, y: _y, side: _side, z: _z, ...champs } = w;
  return champs;
}

/** Ce que les ponts `navire` posés selon `pose` occupent dans la scène hôte : chaque case d'un sol, à son étage, avec son
 *  terrain et sa hauteur ; chaque sol hors des cases (une hauteur du plan sans terrain, qui porte un décor), à son étage,
 *  avec sa hauteur ; et chaque arête canonique, à son étage, avec l'arête des ponts qu'elle recopie. */
function emprise(navire: Scene, pose: PoseDeNavire, cat: Catalogue): { cases: (Pt & { z: number; terrain: Terrain; hauteur: number })[]; sols: (Pt & { z: number; hauteur: number })[]; aretes: { arete: WallSeg; place: { x: number; y: number; side: 'N' | 'E'; z: number } }[] } {
  const z0 = pose.z;
  const vers = versLaScene(navire, pose);
  const { w, h } = navire.dimensions;
  const places = navire.layers.flatMap((couche) => Array.from({ length: w * h }, (_, i) => ({ x: i % w, y: Math.floor(i / w), z: couche.z })));
  const cases = places.flatMap(({ x, y, z }) => {
    const terrain = tileAt(navire, x, y, z);
    return estAbsent(terrain) ? [] : [{ ...vers(x, y), z: z0 + z, terrain, hauteur: heightAt(navire, x, y, z) }];
  });
  const sols = places.flatMap(({ x, y, z }) =>
    estAbsent(tileAt(navire, x, y, z), cat) && heightAt(navire, x, y, z) !== 0 ? [{ ...vers(x, y), z: z0 + z, hauteur: heightAt(navire, x, y, z) }] : []);
  const aretes = (navire.walls ?? []).flatMap((arete) => {
    if (arete.side !== 'N' && arete.side !== 'E') return [];
    const [a, b] = casesDeLArete(arete.x, arete.y, arete.side).map((c) => vers(c.x, c.y));
    return [{ arete, place: { ...edgeOf(a.x, a.y, b.x, b.y)!, z: z0 + (arete.z ?? 0) } }];
  });
  return { cases, sols, aretes };
}

/** Les poses des navires de `scene` (`posesDe`), chacune avec ses ponts compilés (`buildScene`) du type et des
 *  Améliorations de sa pose. Retenues par `scene` et la version des datasets qu'elles lisent (`memoByRef`) :
 *  tout lecteur des ponts d'une scène les lit ici. */
const memoriserLesNaviresPoses = memoByRefDeps<SceneDesNavires, readonly { pose: PoseDeNavire; navire: Scene }[]>();
const naviresPoses = (scene: SceneDesNavires, cat: Catalogue) =>
  memoriserLesNaviresPoses(scene, [cat], () => [...posesParId(scene, cat).values()].map((pose) => ({
    pose,
    navire: buildScene(pontsDuNavire(pose.ref, pose.upgrades, cat), cat),
  })));

/** Les cases de `scene` sous les ponts `cases` : dans la colonne d'une case des ponts, présentes (`plancherPresent`), non
 *  posées par eux (ADE II 11 l.27-29) et plus basses que le pont le plus haut de leur colonne. */
function casesSousLesPonts(scene: Scene, cases: readonly (Pt & { z: number; hauteur: number })[], cat: Catalogue): (Pt & { z: number })[] {
  const hautDeColonne = new Map<string, number>();
  for (const c of cases) hautDeColonne.set(`${c.x},${c.y}`, Math.max(hautDeColonne.get(`${c.x},${c.y}`) ?? -Infinity, c.hauteur));
  const posees = new Set(cases.map((c) => `${c.x},${c.y},${c.z}`));
  return scene.layers.flatMap(({ z }) => [...hautDeColonne].flatMap(([colonne, haut]) => {
    const [x, y] = colonne.split(',').map(Number);
    return !posees.has(`${x},${y},${z}`) && plancherPresent(scene, x, y, z, cat) && heightAt(scene, x, y, z) < haut ? [{ x, y, z }] : [];
  }));
}

/** L'id, dans la scène, de la pièce ou du décor `id` des ponts du navire posé `navire`. */
const idSurLaScene = (navire: string, id: string): string => `${navire}-${id}`;

/** `hote` avec les ponts de `navire` (la scène compilée de `pontsDuNavire`) posés selon `pose`, et sa coque
 *  (`terrainDeCoque`) sous ses ponts (`casesSousLesPonts`) ; une pièce ou un décor
 *  déjà posé sous le même id est remplacé : poser deux fois la même pose rend la même scène. */
function poserLeNavire(hote: Scene, navire: Scene, pose: PoseDeNavire, cat: Catalogue): Scene {
  const z0 = pose.z;
  const vers = versLaScene(navire, pose);
  const { cases, sols, aretes } = emprise(navire, pose, cat);
  let s = navire.layers.reduce((acc, couche) => addLayer(acc, z0 + couche.z, cat), hote);
  for (const c of cases) s = paintHeight(paintTiles(s, c, c.terrain, 1, c.z), c, c.hauteur, 1, c.z);
  for (const c of sols) s = paintHeight(s, c, c.hauteur, 1, c.z);
  for (const c of casesSousLesPonts(s, cases, cat)) s = paintTiles(s, c, terrainDeCoque(cat), 1, c.z);
  for (const { arete, place } of aretes)
    s = patchWall(setEdgeWall(s, place.x, place.y, place.side, place.z, porteAuteur(arete) ? 'door' : 'wall'), place.x, place.y, place.side, place.z, champsDeLArete(arete));
  const pieces: SceneEffectZone[] = (navire.effectZones ?? []).map((zone) => {
    const tiles = (zone.tiles ?? []).map((t) => ({ ...vers(t.x, t.y), z: z0 + (t.z ?? zone.z ?? 0) }));
    const xs = tiles.map((t) => t.x);
    const ys = tiles.map((t) => t.y);
    const [x, y] = [Math.min(...xs), Math.min(...ys)];
    return {
      ...zone,
      id: idSurLaScene(pose.id, zone.id),
      area: { kind: 'rect', x, y, w: Math.max(...xs) - x + 1, h: Math.max(...ys) - y + 1 },
      tiles,
      z: z0 + (zone.z ?? 0),
    };
  });
  // Un décor est porté par la pose (`porterLEntite`) ; son appui prend le préfixe de la pose.
  const decors: SceneEntity[] = (navire.entities ?? []).map((e) => ({
    ...porterLEntite(e, (c) => vers(c.x, c.y), QUARTS[pose.cap], sceneMetresPerTile(navire), cat),
    id: idSurLaScene(pose.id, e.id),
    z: z0 + (e.z ?? 0),
    ...(e.sur ? { sur: idSurLaScene(pose.id, e.sur) } : {}),
  }));
  const remplaces = (ids: { id: string }[]) => new Set(ids.map((e) => e.id));
  const [idsDesPieces, idsDesDecors] = [remplaces(pieces), remplaces(decors)];
  return {
    ...s,
    effectZones: [...(s.effectZones ?? []).filter((z) => !idsDesPieces.has(z.id)), ...pieces],
    entities: [...s.entities.filter((e) => !idsDesDecors.has(e.id)), ...decors],
  };
}

/** Un flanc : l'arête `place` entre les ponts de deux navires au contact, de l'un à l'autre une escalade facile, à la
 *  couche de son pied ; `navire`, celui dont le pont est le plus haut ; `segmentPose`, si les ponts posés y portent déjà
 *  le segment qui reçoit l'escalade (un plat-bord, ou la coque du pied d'un flanc entre deux couches). LDB 15 l.53, l.55 ;
 *  CRB 032 l.13 */
interface Flanc {
  place: { x: number; y: number; side: 'N' | 'E'; z: number };
  navire: string;
  segmentPose: boolean;
}

/** Une scène dont les ponts des navires sont posés (`poserLeNavire`), ce que la marche y lit (`isWalkable`). */
type SceneDesPontsPoses = SceneDesNavires & Parameters<typeof isWalkable>[0];

/** Les flancs des navires de `scene`, ses ponts posés (`Flanc`) : chaque arête entre deux cases voisines orthogonales des
 *  ponts de deux navires, à toute couche, où l'on se tient (`isWalkable`), entre lesquelles le relief est une falaise
 *  (`gradeBetween`), posée à la couche du pied, la plus basse des deux. À la même couche, les ponts posés laissent l'arête
 *  sans segment ou la couvrent d'un segment franchissable. Entre deux couches, ils ne portent aucun segment non
 *  franchissable au-dessus du pied ; au pied, la coque nue d'une cale à ciel ouvert (`plafondDe`) ou celle du navire haut
 *  sous son pont reçoit l'escalade, et l'escalade de l'arête (`escaladeDuPas`) mène de l'une à l'autre. Retenus par
 *  `scene` et la version des datasets (`memoByRef`). #6633 */
const memoriserLesFlancs = memoByRefDeps<SceneDesPontsPoses, readonly Flanc[]>();
const flancsDesNavires = (scene: SceneDesPontsPoses, cat: Catalogue): readonly Flanc[] =>
  memoriserLesFlancs(scene, [cat], () => {
    const cases = new Map<string, { navire: string; case: Pt & { z: number }; hauteur: number }>();
    const segments = new Map<string, { arete: WallSeg; navire: string }>();
    for (const { pose, navire } of naviresPoses(scene, cat)) {
      const e = emprise(navire, pose, cat);
      for (const c of e.cases) if (isWalkable(scene, c.x, c.y, c.z, undefined, cat)) cases.set(`${c.x},${c.y},${c.z}`, { navire: pose.id, case: { x: c.x, y: c.y, z: c.z }, hauteur: c.hauteur });
      for (const { arete, place } of e.aretes) segments.set(edgeKey(place), { arete, navire: pose.id });
    }
    const candidats = [...cases.values()].flatMap((a) => [[1, 0], [0, 1]].flatMap(([dx, dy]) =>
      scene.layers.flatMap(({ z }) => cases.get(`${a.case.x + dx},${a.case.y + dy},${z}`) ?? []).flatMap((b) => {
        if (b.navire === a.navire || gradeBetween(a.hauteur, b.hauteur) !== 'cliff') return [];
        const [pied, haut] = a.hauteur < b.hauteur ? [a, b] : [b, a];
        const arete = garanti(edgeOf(a.case.x, a.case.y, b.case.x, b.case.y), `${a.case.x},${a.case.y},${a.case.z}`, 'arête du flanc');
        const place = { ...arete, z: pied.case.z };
        const auPied = segments.get(edgeKey(place));
        const ferme = (s: { arete: WallSeg } | undefined) => !!s && !s.arete.crossable;
        const coqueGrimpable = (auPied?.navire === haut.navire && !porteAuteur(auPied.arete) && !auPied.arete.window) || plafondDe(scene, pied.case, cat) === Infinity;
        const refuse = pied.case.z === haut.case.z
          ? ferme(auPied)
          : (ferme(auPied) && !coqueGrimpable) || scene.layers.some(({ z }) => z !== place.z && (z - place.z) * (haut.case.z - z) >= 0 && ferme(segments.get(edgeKey({ ...arete, z }))));
        if (refuse) return [];
        return [{ place, navire: haut.navire, segmentPose: !!auPied, pied: pied.case, haut: haut.case }];
      })));
    const essai = { ...scene, walls: [...(scene.walls ?? []), ...candidats.map(({ place }) => ({ ...place, climb: { kind: 'ladder' as const } }))] };
    const places = new Set<string>();
    return candidats.flatMap(({ place, navire, segmentPose, pied, haut }) => {
      if (pied.z !== haut.z && (escaladeDuPas(essai, pied, haut, cat)?.arrivee.z ?? 0) !== haut.z) return [];
      if (places.has(edgeKey(place))) return [];
      places.add(edgeKey(place));
      return [{ place, navire, segmentPose }];
    });
  });

/** `scene` avec les ponts de chacun de ses navires posés (`poserLeNavire`), et l'escalade facile de leurs flancs
 *  (`flancsDesNavires`) : la dérivation qu'une scène subit à son chargement en jeu, et la vue que l'éditeur en montre ;
 *  la dériver de nouveau rend la même scène. Retenue par `scene` et la version des datasets (`memoByRef`). */
const memoriserLaScenePosee = memoByRefDeps<Scene, Scene>();
export function poserLesNavires(scene: Scene, cat: Catalogue = catalogueDuProcessus()): Scene {
  return memoriserLaScenePosee(scene, [cat], () => {
    const posee = naviresPoses(scene, cat).reduce((s, { pose, navire }) => poserLeNavire(s, navire, pose, cat), scene);
    return flancsDesNavires(posee, cat).reduce((s, { place: { x, y, side, z }, segmentPose }) =>
      patchWall(segmentPose ? s : setEdgeWall(s, x, y, side, z, 'wall'), x, y, side, z, { climb: { kind: 'ladder' } }), posee);
  });
}

/** Pose à la case demandée le navire et son cap, si toute sa flottaison tient dans la carte. */
export function poserUnNavire(scene: Scene, autres: IdsDesAutresScenes, ref: string, p: Pt, z: number, cap: Dir4, cat: Catalogue = catalogueDuProcessus()): { scene: Scene; id: string } | null {
  if (!aLEchelleDesPonts(scene)) return null;
  const fiche = entreeDe('vehicles', ref, cat);
  if (!fiche?.ponts) return null;
  const id = idDEntiteNeuf('navire', scene, autres);
  const { label } = fiche;
  const entite: SceneEntity = { id, kind: 'personnage', vehicule: { id: ref }, pos: { x: p.x, y: p.y }, facing: cap, label };
  return poseDe(scene, entite, cat) ? { scene: addEntity(scene, entite, z), id } : null;
}

function casesDeFlottaison({ x, y, w, h, cap }: NonNullable<ReturnType<typeof rectangleDesPonts>>, z: number): Pt[] {
  const vertical = cap === 'N' || cap === 'S';
  const [largeurDuPlan, hauteurDuPlan] = vertical ? [h, w] : [w, h];
  const tourne = versLHote(cap, largeurDuPlan, hauteurDuPlan);
  return Array.from({ length: w * h }, (_, i) => {
    const caseTournee = tourne(i % largeurDuPlan, Math.floor(i / largeurDuPlan));
    return { x: x + caseTournee.x, y: y + caseTournee.y, z };
  });
}

/** L'empreinte de flottaison du type et du cap de l'entité, y compris pour chercher où la reposer dans l'éditeur. */
export function flottaisonDuNavire(scene: Pick<Scene, 'metresPerTile'>, entite: SceneEntity, cat: Catalogue): Pt[] | undefined {
  const rectangle = rectangleDesPonts(scene, entite, cat);
  return rectangle ? casesDeFlottaison(rectangle, entite.z ?? 0) : undefined;
}

/** Ce que les ponts des navires de `scene` y posent, par l'id de leur entité : leurs cases (clés `x,y,z`) et leurs arêtes
 *  (`edgeKey`), avec, pour le navire le plus haut, chaque flanc (`flancsDesNavires`) qu'aucune arête de ses ponts ne
 *  porte déjà, qu'un hôte garde pour la marche et le pointage, le navire se montrant par son modèle 3D
 *  (`coquesDeLaScene`) ; sa flottaison : les cases (clés `x,y,z`) du rectangle de ses ponts à l'étage de son pont le
 *  plus bas, la mer qui borde sa coque, sa flottaison étant à la hauteur 0 de la scène ; et les entités qu'il emporte
 *  quand il se déplace (`deplacerLeNavire`), par leur id : celles de ses ponts (`poserLeNavire`) et toute autre posée
 *  sur l'une de ses cases. */
export function provenanceDesNavires(scene: SceneDesPontsPoses, cat: Catalogue = catalogueDuProcessus()): { cases: ReadonlyMap<string, string>; aretes: ReadonlyMap<string, string>; flottaison: ReadonlyMap<string, string>; entites: ReadonlyMap<string, string> } {
  const cases = new Map<string, string>();
  const aretes = new Map<string, string>();
  const flottaison = new Map<string, string>();
  const entites = new Map<string, string>();
  for (const { pose, navire } of naviresPoses(scene, cat)) {
    const e = emprise(navire, pose, cat);
    for (const c of e.cases) cases.set(`${c.x},${c.y},${c.z}`, pose.id);
    for (const { place } of e.aretes) aretes.set(edgeKey(place), pose.id);
    for (const c of casesDeFlottaison(pose, pose.z)) flottaison.set(`${c.x},${c.y},${c.z}`, pose.id);
    for (const d of navire.entities ?? []) entites.set(idSurLaScene(pose.id, d.id), pose.id);
  }
  for (const { place, navire } of flancsDesNavires(scene, cat)) if (!aretes.has(edgeKey(place))) aretes.set(edgeKey(place), navire);
  for (const e of scene.entities) {
    const navire = cases.get(`${e.pos.x},${e.pos.y},${e.z ?? 0}`);
    if (navire && navire !== e.id && !entites.has(e.id)) entites.set(e.id, navire);
  }
  return { cases, aretes, flottaison, entites };
}

/** Les navires posés `a` et `b` de `scene` se touchent-ils : une case de la flottaison de l'un orthogonalement voisine
 *  d'une case de la flottaison de l'autre, au même étage (`provenanceDesNavires`) ? PUR. MSRC 43 l.70, l.74 */
export function pontsAuContact(scene: SceneDesPontsPoses, a: string, b: string, cat: Catalogue = catalogueDuProcessus()): boolean {
  const { flottaison } = provenanceDesNavires(scene, cat);
  return [...flottaison].some(([cle, id]) => {
    if (id !== a) return false;
    const [x, y, z] = cle.split(',').map(Number);
    return [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => flottaison.get(`${x + dx},${y + dy},${z}`) === b);
  });
}

/** Les arêtes de `scene` hors de celles des ponts de ses navires (`provenanceDesNavires`) : celles qu'un hôte dessine. */
export function aretesHorsDesNavires(scene: SceneDesPontsPoses & Pick<Scene, 'walls'>, cat: Catalogue = catalogueDuProcessus()): WallSeg[] {
  const { aretes } = provenanceDesNavires(scene, cat);
  return (scene.walls ?? []).filter((seg) => !aretes.has(edgeKey(seg)));
}

/** Une coque que la scène porte, telle qu'un hôte la montre par le monde : l'id de son entité, son véhicule
 *  (`vehiculeDuCombattant` de sa fiche, à son cap, à sa taille réelle), le point de la scène (en cases continues, la
 *  case centrée sur l'entier) sous l'origine de son modèle 3D, sa base à la hauteur 0 de la scène. Un navire posé par
 *  ses ponts se centre sur ses ponts ; une coque terrestre (`estCoqueTerrestrePosee`, #4471) sur son empreinte
 *  (`coteDeLEmpreinte`). */
export interface CoqueDeLaScene {
  id: string;
  vehicule: VehiculeDuCombattant;
  centre: Pt;
}

/** Le véhicule de la coque `coque`, au cap `cap`, à sa taille réelle. */
const vehiculeDeLaCoque = (coque: SceneEntity, cap: Dir8 | undefined, cat: Catalogue): VehiculeDuCombattant => {
  const fiche = ficheDEntite({ ...coque, inventaire: undefined }, () => undefined, sourceDeLaGraine, undefined, cat);
  return { ...garanti(vehiculeDuCombattant(fiche, cap, cat), coque.id, 'fiche de véhicule'), taille: 'reelle' };
};

/** Les coques de `scene` qu'un hôte montre par le monde : ses navires posés par leurs ponts, puis ses coques
 *  terrestres. PUR. */
export function coquesDeLaScene(scene: Scene, cat: Catalogue = catalogueDuProcessus()): CoqueDeLaScene[] {
  const navires = naviresPoses(scene, cat).map(({ pose, navire }) => ({
    id: pose.id,
    vehicule: vehiculeDeLaCoque(garanti(scene.entities.find((e) => e.id === pose.id), pose.id, 'entité de navire'), pose.cap, cat),
    centre: versLaScene(navire, pose)((navire.dimensions.w - 1) / 2, (navire.dimensions.h - 1) / 2),
  }));
  const terrestres = [...coquesTerrestresParId(scene, cat).values()].map((e) => {
    const demi = (coteDeLEmpreinte(e) - 1) / 2;
    return { id: e.id, vehicule: vehiculeDeLaCoque(e, e.facing, cat), centre: { x: e.pos.x + demi, y: e.pos.y + demi } };
  });
  return [...navires, ...terrestres];
}

/** L'emprise libre des cases des ponts d'un navire que son modèle rogne (`cases` du manifeste de son élément `vehicule`,
 *  #3767) : par case `x,y,z` de son plan, [x0, y0, x1, y1] en cases du plan, la case (x, y) couvrant [x, x+1] × [y, y+1]. */
export type EmprisesDesCases = Readonly<Record<string, readonly [number, number, number, number]>>;

/** Où se tient l'occupant d'une case de la scène que le modèle d'un navire rogne : la case, à son étage, et le point de la
 *  scène, en cases continues (la case centrée sur l'entier). */
export interface StationDeNavire {
  x: number;
  y: number;
  z: number;
  point: Pt;
}

/** Les stations des cases des ponts du navire `id` de `scene` que son modèle rogne (`emprises`) : le centre de l'emprise
 *  de chacune, posé avec ses ponts. PUR. */
export function stationsDuNavire(scene: Scene, id: string, emprises: EmprisesDesCases, cat: Catalogue = catalogueDuProcessus()): StationDeNavire[] {
  const { pose, navire } = garanti(naviresPoses(scene, cat).find((n) => n.pose.id === id), id, 'pose de navire');
  const vers = versLaScene(navire, pose);
  return Object.entries(emprises).map(([cle, [x0, y0, x1, y1]]) => {
    const [x, y, z] = cle.split(',').map(Number);
    return { ...vers(x, y), z: pose.z + z, point: vers((x0 + x1 - 1) / 2, (y0 + y1 - 1) / 2) };
  });
}

/** Une pose demandée d'un navire à ponts : la case d'ancrage de son entité et son cap. */
export interface PoseDemandee {
  pos: Pt;
  facing: SceneEntity['facing'];
}

/** Le déplacement d'un navire posé : `carte` porte chaque case de la scène comme le navire porte ses ponts, de
 *  `quarts` quarts de tour horaires ; `bord`, les cases de ses ponts au départ (clés `x,y,z`) ; `cles`, chaque clé
 *  de flag d'une case ou d'une arête de ses ponts au départ (`collapsedTileKey`, `FABRIQUES_DE_CLE_D_ARETE`) vers
 *  celle de sa place à l'arrivée. Une arête que deux navires au contact partagent porte le segment du dernier posé
 *  (`provenanceDesNavires`) : sa clé suit ce navire seul ; un flanc (`flancsDesNavires`) n'est l'arête d'aucun plan, il
 *  ne suit aucun navire et se dérive de nouveau à l'arrivée (`poserLesNavires`). */
export interface DeplacementDuNavire {
  carte: CarteDeCases;
  quarts: number;
  bord: ReadonlySet<string>;
  cles: ReadonlyMap<string, string>;
}

/** Le déplacement du navire `id` de `scene` vers la pose `vers`, `null` s'il n'y est pas posé ou si ses ponts n'y
 *  tiennent pas dans la carte. PUR. */
export function deplacementDuNavire(scene: SceneDesPontsPoses, id: string, vers: PoseDemandee, cat: Catalogue = catalogueDuProcessus()): DeplacementDuNavire | null {
  const depart = naviresPoses(scene, cat).find((n) => n.pose.id === id);
  const ent = scene.entities.find((e) => e.id === id);
  const arrivee = ent && poseDe(scene, { ...ent, ...vers }, cat);
  if (!depart || !arrivee) return null;
  const { navire, pose } = depart;
  const [a, b] = [versLaScene(navire, pose)(0, 0), versLaScene(navire, arrivee)(0, 0)];
  const quarts = (QUARTS[arrivee.cap] - QUARTS[pose.cap] + 4) % 4;
  const carte: CarteDeCases = (p) => {
    const v = tourner(quarts, { x: p.x - a.x, y: p.y - a.y });
    return { x: b.x + v.x, y: b.y + v.y };
  };
  const { cases, aretes } = emprise(navire, pose, cat);
  const posees = provenanceDesNavires(scene, cat).aretes;
  const cles = new Map<string, string>();
  for (const c of cases) {
    const p = carte(c);
    cles.set(collapsedTileKey(c.x, c.y, c.z), collapsedTileKey(p.x, p.y, c.z));
  }
  for (const { place } of aretes) {
    if (posees.get(edgeKey(place)) !== id) continue;
    const [p, q] = casesDeLArete(place.x, place.y, place.side).map(carte);
    const arete = garanti(edgeOf(p.x, p.y, q.x, q.y), id, 'arête portée');
    for (const cle of FABRIQUES_DE_CLE_D_ARETE) cles.set(cle(place.x, place.y, place.side, place.z), cle(arete.x, arete.y, arete.side, place.z));
  }
  return { carte, quarts, bord: new Set(cases.map((c) => `${c.x},${c.y},${c.z}`)), cles };
}

/** Pourquoi le navire posé `id` ne prend pas la pose demandée : ses ponts ou sa flottaison sortent de la zone jouable
 *  (`horsDeLaZone`) ; sa flottaison touche un autre navire posé ou une coque en jeton (`collision`, la `victime` à la
 *  case `contact`), une case de la scène auteur `auteur` d'un autre terrain que celui sous sa flottaison courante
 *  (`echouage`), ou la case d'un combattant ou d'un décor qui ne sont pas à son bord (`occupee`). */
export type RefusDePose =
  | { kind: Exclude<RaisonDuRefusDePose, 'collision'> }
  | { kind: 'collision'; victime: string; contact: Pt };

/** Le refus de la pose `vers` du navire posé `id` de `courante` parmi `combatants` (`RefusDePose`), `null` si elle
 *  est libre. PUR. */
export function refusDeLaPose(courante: Scene, auteur: Scene, id: string, vers: PoseDemandee, combatants: readonly Combatant[], cat: Catalogue = catalogueDuProcessus()): RefusDePose | null {
  const ent = garanti(courante.entities.find((e) => e.id === id), id, 'entité du navire');
  const pose = poseDe(courante, { ...ent, ...vers }, cat);
  const cases = pose ? casesDeFlottaison(pose, pose.z) : [];
  if (!pose || cases.some((c) => !dansLaZoneJouable(courante, c.x, c.y))) return { kind: 'horsDeLaZone' };
  const { cases: ponts, flottaison } = provenanceDesNavires(courante, cat);
  const altitude = combatants.find((c) => c.id === id)?.altitude ?? 0;
  const coques = combatants.filter((c) => c.id !== id && (c.altitude ?? 0) === altitude && c.pos && estNavire(c, cat) && !porteParLaScene(c, cat)); // LDB 85 l.437
  for (const c of cases) {
    const autre = flottaison.get(`${c.x},${c.y},${pose.z}`);
    const coque = coques.find((h) => (h.pos!.z ?? 0) === pose.z && footprintTiles(h.pos!, footprintN(h, cat)).some((t) => t.x === c.x && t.y === c.y));
    const victime = autre !== undefined && autre !== id ? autre : coque?.id;
    if (victime !== undefined) return { kind: 'collision', victime, contact: { x: c.x, y: c.y } };
  }
  const terrainAuteur = (x: number, y: number, z: number) => tileAt(auteur, x, y, z, cat);
  const element = new Set([...flottaison].filter(([, n]) => n === id).map(([cle]) => terrainAuteur(...(cle.split(',').map(Number) as [number, number, number]))));
  if (cases.some((c) => !element.has(terrainAuteur(c.x, c.y, pose.z)))) return { kind: 'echouage' };
  const aBord = (p: Pt, z = 0) => ponts.get(`${p.x},${p.y},${z}`) === id;
  const tenues = casesTenues(combatants, altitude, (c) => !aBord(c.pos!, c.pos!.z) && !estNavire(c, cat));
  const mpt = sceneMetresPerTile(courante);
  const decors = new Set(courante.entities.filter((e) => e.kind === 'prop' && (e.z ?? 0) === pose.z && !aBord(e.pos, e.z))
    .flatMap((e) => entiteFootTiles(e, mpt, cat)).map((t) => tileKey(t.x, t.y, pose.z)));
  return cases.some((c) => tenues.has(tileKey(c.x, c.y, pose.z)) || decors.has(tileKey(c.x, c.y, pose.z))) ? { kind: 'occupee' } : null;
}

/** La zone frappée par une collision reçue en la case `contact` de la flottaison du navire posé `id` de `scene`.
 *  MDG 66 l.35-36 ; maison #6523. PUR. */
export function zoneFrappee(scene: SceneDesNavires, id: string, contact: Pt, cat: Catalogue = catalogueDuProcessus()): 'milieu' | 'poupe' | undefined {
  const pose = posesParId(scene, cat).get(id);
  if (!pose) return undefined;
  const longueur = pose.cap === 'N' || pose.cap === 'S' ? pose.h : pose.w;
  const i = casesDeFlottaison(pose, pose.z).findIndex((c) => c.x === contact.x && c.y === contact.y);
  if (i < 0) return undefined;
  return (['milieu', 'poupe'] as const)[Math.floor((3 * (i % longueur)) / longueur) - 1];
}
