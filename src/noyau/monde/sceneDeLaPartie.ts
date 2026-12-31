/** La Scène telle que la partie la déplace : sols posés, bâtiments déplacés, repos. */
import { sansLesAbsents } from './acteurDeScene';
import type { QualiteDeRepos } from '../../data/schemas/grammaire/valeurs/enums';
import type { couchagesDAubergeSchema } from '../../data/schemas/grammaire/hebergement';
import type { z } from 'zod';
import type { restPlacesSchema, Terrain } from '../../data/schemas/defs-scenes/scene';
import type { BattleZone } from './zones';
import type { Layer, Scene } from './scene';

/** Un sol changé en jeu : le terrain ou l'élévation (m, ajoutée à la hauteur nue) de `cases`. `zone` : il dure ce que dure la
 *  zone de cet id ; absente, il reste. `sur` : les seuls terrains que `terrain` remplace. VDM 27 l.11, l.78 ; VDM 45 l.167 ; Lustria 53 l.148 */
export interface SolPose {
  cases: { x: number; y: number; z?: number }[];
  terrain?: Terrain;
  sur?: readonly Terrain[];
  hauteurM?: number;
  zone?: string;
}

/** Un bâtiment changé de place en jeu : son corps d'architecture et son décalage en cases. VDM 51 l.165 */
export interface BatimentDeplace { corps: string; dx: number; dy: number }

/** La scène que joue la partie : le document et ce que le jeu y change, gardé par ses mutations (`SceneMutation`). */
export interface SceneDeLaPartie extends Scene {
  /** Les sols changés en jeu (`poserLesSols`) et les couches nues qu'ils couvrent ; absent, `layers` est nu. */
  solsPoses?: { couches: Layer[]; poses: SolPose[] };
  /** Les bâtiments changés de place en jeu, dans l'ordre (`deplacerLeBatiment`) ; absent, aucun. */
  batimentsDeplaces?: BatimentDeplace[];
  /** Les zones que le jeu y a posées hors combat ou qu'un combat y a laissées (`zonesEnJeu`). #6255 */
  zonesPosees?: BattleZone[];
}

/** Offre de repos EFFECTIVE de la scène entière : absente, le groupe peut camper. Source UNIQUE de l'offre
 *  implicite — la lisent le repos (`noyau/restFlow.restPlacesHere`), l'éditeur et la zone de repos neuve
 *  (`noyau/sceneEdit.addRestZone`). PUR. */
export function reposDeScene(scene: { rest?: Scene['rest'] }): NonNullable<Scene['rest']> {
  return scene.rest ?? { camp: true };
}

/** Le repos d'une scène résolu à la zone de repos `zone` (aucune : la scène entière) : ses lieux de repos, sa qualité
 *  (celle de la zone, sinon celle de la scène) et ses couchages d'auberge (`rest.couchages`, pour toute auberge de la scène ;
 *  absents : ceux du catalogue). Source UNIQUE du repos de scène : le repos à la position du groupe
 *  (`noyau/restFlow.restPlacesHere`) et l'auberge de lieu dérivée de la scène (`noyau/worldMap.sceneAubergeOffer`). PUR.
 *  LDB 66 l.5 #5149 */
export function reposDeLaScene(scene: Pick<Scene, 'rest'>, zone?: NonNullable<Scene['restZones']>[number]): ReposDeLaScene {
  const source = zone?.places ?? reposDeScene(scene);
  const places: ReposDeLaScene['places'] = {};
  for (const lieu of LIEUX_DE_REPOS) if (source[lieu] !== undefined) places[lieu] = source[lieu];
  const couchages = scene.rest?.couchages;
  return { places, quality: zone?.qualiteDuRepos ?? scene.rest?.qualiteDuRepos ?? 'normale', ...(couchages ? { couchages } : {}) };
}

/** Les lieux de repos d'une offre de scène. */
const LIEUX_DE_REPOS = ['auberge', 'maison', 'camp'] as const satisfies readonly (keyof z.output<typeof restPlacesSchema>)[];

/** Le repos d'une scène résolu (`reposDeLaScene`). */
interface ReposDeLaScene {
  places: z.output<typeof restPlacesSchema>;
  quality: QualiteDeRepos;
  couchages?: z.output<typeof couchagesDAubergeSchema>;
}

/** La scène sans les entités `ids` ni les références de ses rencontres à leurs membres : chacune perd son membre, le
 *  membre qui la chevauchait sa monture (`ridesEntityId`), et la rencontre dont elle était la cible de l'objectif
 *  (`victoryCondition.targetId`) cet objectif ; une coque et un poste, les leurs (`sansLesAbsents`). PURE. MyEdO/game#5632 */
export function sansLesEntites<S extends Scene>(scene: S, ids: ReadonlySet<string>): S {
  const encounters = scene.encounters.map((e) => {
    const members = (e.members ?? []).filter((m) => !ids.has(m.entityId.id));
    if (members.length === (e.members ?? []).length) return e;
    const { victoryCondition, ...rencontre } = e;
    const cible = victoryCondition?.type === 'woundsThreshold' ? victoryCondition.targetId : undefined;
    return {
      ...rencontre,
      ...(victoryCondition && !(cible && ids.has(cible.id)) ? { victoryCondition } : {}),
      members: members.map((m) => (m.ridesEntityId && ids.has(m.ridesEntityId.id) ? { ...m, ridesEntityId: undefined } : m)),
    };
  });
  return { ...scene, entities: scene.entities.filter((e) => !ids.has(e.id)).map((e) => sansLesAbsents(e, (id) => ids.has(id))), encounters };
}

/** `scene` aux sols `poses`, la dernière pose d'une case l'emportant pour son terrain, les élévations s'ajoutant ; sans pose, ses
 *  couches nues, à l'identique. Seule écriture de `SceneDeLaPartie.solsPoses`. PUR. */
export function poserLesSols<S extends Pick<SceneDeLaPartie, 'dimensions' | 'layers' | 'solsPoses'>>(scene: S, poses: readonly SolPose[]): S {
  const { solsPoses, ...nue } = scene;
  const couches = solsPoses?.couches ?? scene.layers;
  if (!poses.length) return solsPoses ? { ...nue, layers: couches } as S : scene;
  const { w, h } = scene.dimensions;
  const layers = couches.map((couche): Layer => {
    const siennes = poses.flatMap((p) => p.cases.flatMap((c) => ((c.z ?? 0) === couche.z && c.x >= 0 && c.y >= 0 && c.x < w && c.y < h ? [{ i: c.y * w + c.x, p }] : [])));
    if (!siennes.length) return couche;
    const tiles = [...couche.tiles], height = [...(couche.height ?? new Array<number>(w * h).fill(0))];
    for (const { i, p } of siennes) {
      if (p.terrain !== undefined && (p.sur === undefined || p.sur.includes(tiles[i]))) tiles[i] = p.terrain;
      height[i] += p.hauteurM ?? 0;
    }
    return { ...couche, tiles, ...(couche.height || siennes.some(({ p }) => p.hauteurM) ? { height } : {}) };
  });
  return { ...scene, layers, solsPoses: { couches, poses: [...poses] } };
}
