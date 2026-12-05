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
import type { NavalTraitRef } from '../engine/types';
import { aLEchelleDesPonts, rectangleDesPonts, rectangleDesPontsPoses } from '../data/schemas/catalogue/poseDesPonts';
import { entreeDe, entreeDeLaCollection, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { catalogueDu } from '../engine/catalogueDu';
import { idDEntiteNeuf, type IdsDesAutresScenes } from './monde/idsDEntites';
import type { Terrain } from '../data/schemas/defs-scenes/scene';
import { CAP_IDENTITE_PROP } from '../data/schemas/props.types';
import { DIR4_ORDER, rotateDir8, type Dir4, type Dir8 } from '../geometry/dir8';
import { garanti } from '../lib/garanti';
import type { Scene, SceneEffectZone, SceneEntity, WallSeg } from './monde/scene';
import { edgeOf, heightAt, plancherPresent, porteAuteur, tileAt } from './monde/scene';
import { sceneMetresPerTile } from '../geometry/grid';
import { edgeKey } from './monde/facades';
import type { Pt } from './monde/path';
import { coteDeLEmpreinte, estCoqueTerrestrePosee, propFootTiles } from './monde/footprint';
import { estAbsent, terrainDeCoque } from './monde/terrain';
import { vehiculeDuCombattant, type VehiculeDuCombattant } from './apparence/combattant';
import { ficheDEntite } from './monde/sceneNpc';
import { memoByRefDeps } from './monde/sceneMemo';
import { addEntity, addLayer, paintHeight, paintTiles, patchWall, setEdgeWall } from './sceneEdit';
import { buildScene, type MapSpec } from './mapSpec';
import { planDeLaCaraque } from './planDeLaCaraque';
import { planDeLaBarge } from './planDeLaBarge';

/** Ce qu'une Amélioration ajoute aux ponts d'un type de navire. */
export type ApportAuxPonts = Pick<MapSpec, 'terrainRects' | 'relief' | 'elevate' | 'walls' | 'entities'>;

/** Les ponts d'un type de navire (leur `id` est celui du véhicule), et ce que chacune de ses Améliorations (id de
 *  `naval-traits`) y ajoute. */
interface PlanDeNavire {
  ponts: MapSpec;
  ameliorations: Readonly<Record<string, ApportAuxPonts>>;
}

const PLANS_DE_NAVIRE: readonly { id: string; compiler: (cat: Catalogue) => PlanDeNavire }[] = [
  { id: 'caraque', compiler: planDeLaCaraque },
  { id: 'barge-fluviale', compiler: (cat) => ({ ponts: planDeLaBarge(cat), ameliorations: {} }) },
];

const planDe = (ref: string, cat: Catalogue) => entreeDeLaCollection(PLANS_DE_NAVIRE, ref, cat);

/** Les types de navire qui se posent par leurs ponts, chacun l'id de son véhicule et son nom. */
export function typesDeNavire(cat: Catalogue): readonly { id: string; label: string }[] {
  return PLANS_DE_NAVIRE.flatMap(({ id }) => {
    const fiche = entreeDe('vehicles', id, cat);
    return fiche?.ponts ? [{ id, label: fiche.label }] : [];
  });
}

/** Les caps où un navire se pose par ses ponts : les cardinaux (`poseDe`). */
export const CAPS_DES_PONTS: readonly Dir4[] = DIR4_ORDER;

/** Les ponts du type `ref` avec ce qu'y ajoutent les Améliorations `upgrades` ; une Amélioration qui ne change
 *  rien à bord (Bélier, Lissage…) n'y ajoute rien. */
export function pontsDuNavire(ref: string, upgrades: readonly NavalTraitRef[], cat: Catalogue = catalogueDuProcessus()): MapSpec {
  const plan = garanti(planDe(ref, cat), ref, 'plan de navire').compiler(cat);
  return upgrades.reduce<MapSpec>((ponts, { id }) => {
    garanti(entreeDe('navalTraits', id, cat), id, 'Amélioration de navire');
    const apport = plan.ameliorations[id];
    if (!apport) return ponts;
    return {
      ...ponts,
      terrainRects: [...(ponts.terrainRects ?? []), ...(apport.terrainRects ?? [])],
      relief: [...(ponts.relief ?? []), ...(apport.relief ?? [])],
      elevate: { ...ponts.elevate, ...apport.elevate },
      walls: [...(ponts.walls ?? []), ...(apport.walls ?? [])],
      entities: [...(ponts.entities ?? []), ...(apport.entities ?? [])],
    };
  }, plan.ponts);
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

/** Le vecteur (x, y) du plan tourné comme `versLHote` en tourne les cases : un quart horaire par quart du cap. */
function tournerLeVecteur(cap: Dir4, v: { x: number; y: number }): { x: number; y: number } {
  let { x, y } = v;
  for (let q = 0; q < QUARTS[cap]; q++) [x, y] = [0 - y, x]; // `0 - y` : jamais de zéro négatif dans la donnée
  return { x, y };
}

/** Une pose associe l'entité et ses Améliorations à son rectangle de flottaison et à son pont le plus bas. */
interface PoseDeNavire extends NonNullable<ReturnType<typeof rectangleDesPonts>> {
  id: string;
  ref: string;
  upgrades: readonly NavalTraitRef[];
  z: number;
}

/** La pose effective d'un navire à ponts, contenue dans la carte. */
function poseDe(scene: Pick<Scene, 'metresPerTile' | 'dimensions'>, ent: SceneEntity, cat: Catalogue): PoseDeNavire | null {
  const ref = ent.kind === 'personnage' ? ent.vehicule?.id : undefined;
  if (ref === undefined || !planDe(ref, cat)) return null;
  const rectangle = rectangleDesPontsPoses(scene, ent, cat);
  return rectangle && { ...rectangle, id: ent.id, ref, upgrades: ent.upgrades ?? [], z: ent.z ?? 0 };
}

type SceneDesNavires = Pick<Scene, 'entities' | 'metresPerTile' | 'dimensions'>;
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

/** La case hôte, en cases continues, de chaque point (x, y) des ponts `navire` posés selon `pose`. */
function versLaScene(navire: Pick<Scene, 'dimensions'>, pose: PoseDeNavire): (x: number, y: number) => Pt {
  const tourne = versLHote(pose.cap, navire.dimensions.w, navire.dimensions.h);
  return (x, y) => {
    const p = tourne(x, y);
    return { x: pose.x + p.x, y: pose.y + p.y };
  };
}

/** Les deux cases qu'une arête canonique sépare. */
const casesDeLArete = (w: WallSeg): [Pt, Pt] =>
  w.side === 'N' ? [{ x: w.x, y: w.y }, { x: w.x, y: w.y - 1 }] : [{ x: w.x, y: w.y }, { x: w.x + 1, y: w.y }];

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
    const [a, b] = casesDeLArete(arete).map((c) => vers(c.x, c.y));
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
 *  posées par eux (ADE II 02 l.606-608) et plus basses que le pont le plus haut de leur colonne. */
function casesSousLesPonts(scene: Scene, cases: readonly (Pt & { z: number; hauteur: number })[], cat: Catalogue): (Pt & { z: number })[] {
  const hautDeColonne = new Map<string, number>();
  for (const c of cases) hautDeColonne.set(`${c.x},${c.y}`, Math.max(hautDeColonne.get(`${c.x},${c.y}`) ?? -Infinity, c.hauteur));
  const posees = new Set(cases.map((c) => `${c.x},${c.y},${c.z}`));
  return scene.layers.flatMap(({ z }) => [...hautDeColonne].flatMap(([colonne, haut]) => {
    const [x, y] = colonne.split(',').map(Number);
    return !posees.has(`${x},${y},${z}`) && plancherPresent(scene, x, y, z, cat) && heightAt(scene, x, y, z) < haut ? [{ x, y, z }] : [];
  }));
}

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
      id: `${pose.id}-${zone.id}`,
      area: { kind: 'rect', x, y, w: Math.max(...xs) - x + 1, h: Math.max(...ys) - y + 1 },
      tiles,
      z: z0 + (zone.z ?? 0),
    };
  });
  // Un décor garde son emprise : son ancre est le coin nord-ouest de ses cases tournées ; son calage tourne avec le
  // pont (le coffre reste contre la même cloison) et son appui prend le préfixe de la pose.
  const decors: SceneEntity[] = (navire.entities ?? []).map((e) => {
    const cases = propFootTiles(e.decor?.id, e.pos, e.facing, sceneMetresPerTile(navire)).map((c) => vers(c.x, c.y));
    return {
      ...e,
      id: `${pose.id}-${e.id}`,
      pos: { x: Math.min(...cases.map((c) => c.x)), y: Math.min(...cases.map((c) => c.y)) },
      z: z0 + (e.z ?? 0),
      facing: rotateDir8(e.facing ?? CAP_IDENTITE_PROP, 2 * QUARTS[pose.cap]),
      ...(e.calage ? { calage: tournerLeVecteur(pose.cap, e.calage) } : {}),
      ...(e.sur ? { sur: `${pose.id}-${e.sur}` } : {}),
    };
  });
  const remplaces = (ids: { id: string }[]) => new Set(ids.map((e) => e.id));
  const [idsDesPieces, idsDesDecors] = [remplaces(pieces), remplaces(decors)];
  return {
    ...s,
    effectZones: [...(s.effectZones ?? []).filter((z) => !idsDesPieces.has(z.id)), ...pieces],
    entities: [...s.entities.filter((e) => !idsDesDecors.has(e.id)), ...decors],
  };
}

/** `scene` avec les ponts de chacun de ses navires posés (`poserLeNavire`) : la dérivation qu'une scène subit à son
 *  chargement en jeu, et la vue que l'éditeur en montre ; la dériver de nouveau rend la même scène. Retenue par
 *  `scene` et la version des datasets (`memoByRef`). */
const memoriserLaScenePosee = memoByRefDeps<Scene, Scene>();
export function poserLesNavires(scene: Scene, cat: Catalogue = catalogueDuProcessus()): Scene {
  return memoriserLaScenePosee(scene, [cat], () =>
    naviresPoses(scene, cat).reduce((s, { pose, navire }) => poserLeNavire(s, navire, pose, cat), scene));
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
 *  (`edgeKey`), qu'un hôte garde pour la marche et le pointage, le navire se montrant par son modèle 3D
 *  (`coquesDeLaScene`) ; et sa flottaison : les cases (clés `x,y,z`) du rectangle de ses ponts à l'étage de son pont le
 *  plus bas, la mer qui borde sa coque, sa flottaison étant à la hauteur 0 de la scène. */
export function provenanceDesNavires(scene: SceneDesNavires, cat: Catalogue = catalogueDuProcessus()): { cases: ReadonlyMap<string, string>; aretes: ReadonlyMap<string, string>; flottaison: ReadonlyMap<string, string> } {
  const cases = new Map<string, string>();
  const aretes = new Map<string, string>();
  const flottaison = new Map<string, string>();
  for (const { pose, navire } of naviresPoses(scene, cat)) {
    const e = emprise(navire, pose, cat);
    for (const c of e.cases) cases.set(`${c.x},${c.y},${c.z}`, pose.id);
    for (const { place } of e.aretes) aretes.set(edgeKey(place), pose.id);
    for (const c of casesDeFlottaison(pose, pose.z)) flottaison.set(`${c.x},${c.y},${c.z}`, pose.id);
  }
  return { cases, aretes, flottaison };
}

/** Les arêtes de `scene` hors de celles des ponts de ses navires (`provenanceDesNavires`) : celles qu'un hôte dessine. */
export function aretesHorsDesNavires(scene: SceneDesNavires & Pick<Scene, 'walls'>, cat: Catalogue = catalogueDuProcessus()): WallSeg[] {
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
  const fiche = ficheDEntite({ ...coque, inventaire: undefined }, () => undefined, undefined, cat);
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
