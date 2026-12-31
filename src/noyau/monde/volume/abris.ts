/** Ce qu'un toit couvre : la colonne abritée, l'espace dégagé. */
import { type BuildingMass, type Scene, type SceneDesToits } from '../scene';
import { memoByRefDeps } from '../sceneMemo';
import { effectiveArchitecture } from '../../sceneEdit/toitures';
import { massFootprintCells } from '../buildings';
import { roomTilesById, occupiedRoomIds } from '../rooms';
import { spaceCellKey, type ClearedSpace } from './architectureVisibility';
import { catalogueDuProcessus } from '../../../data/catalogueDuProcessus';
import type { Catalogue } from '../../../data/schemas/catalogue/catalogue';
import { massSpaceCells, resolveNappes, vk } from './toits';

/** SOUS COUVERT — la définition de référence : cette masse coiffe-t-elle la case `x,y` au niveau `z` ?
 *  Son emprise contient la case, et sa nappe est au niveau de la case ou au-dessus. Un niveau
 *  STRICTEMENT plus haut que la nappe est dehors (on est monté sur le toit) ; tout ce qui est dessous
 *  est abrité, qu'il soit enfermé dans le volume (`niveaux`) ou seulement coiffé (porche, passage
 *  couvert). Consommée par le DÉGAGEMENT (`clearedSpace` ci-dessous) et par la MÉTÉO volumique
 *  (`shelterField`) : deux lecteurs, une vérité — sans quoi il pleuvrait dans la taverne. La
 *  GÉOMÉTRIE de toit, elle, tient SA propre carte de cases coiffées PAR NIVEAU (`roofedAtZ`, dans
 *  `buildRoofs`) pour savoir quel bord de pignon fermer (`gableEnds`) : un index de DESSIN, pas un
 *  second verdict d'abri. */
export function massCovers(mass: Pick<BuildingMass, 'z'>, cells: ReadonlySet<string>, x: number, y: number, z: number): boolean {
  return z <= mass.z && cells.has(vk(x, y));
}

/** Le couvert bâti de `scene` (`shelterField`), calculé. */
function couvertDe(scene: Scene, cat: Catalogue): ReadonlyMap<string, number> {
  const out = new Map<string, number>();
  for (const nappe of resolveNappes(scene, cat).values())
    for (const key of nappe.cells) out.set(key, Math.max(out.get(key) ?? -Infinity, nappe.shape.eaveHeightM));
  return out;
}

/** COUVERT BÂTI de la scène : par colonne `x,y`, la cote (m) d'égout la plus haute, sous laquelle rien ne tombe du ciel — l'agrégat de `massCovers` sur toutes les nappes
 *  (`resolveNappes`, la source unique des hauteurs de toit). Il ne dépend NI de la
 *  vue NI du dégagement : une nappe levée par le cutaway reste un toit, et il n'y pleut pas dessous.
 *  Mémoïsé par scène et catalogue : tout plan modifié — l'éditeur qui retire une masse
 *  (`noyau/sceneEdit/`) — recalcule son couvert. Aucun mécanisme de PARTIE n'abat de masse :
 *  `structureDown` (`noyau/monde/scene.ts`) porte sur les arêtes de mur. */
const couvertRetenu = memoByRefDeps<Scene, ReadonlyMap<string, number>>();

export function shelterField(scene: Scene, cat: Catalogue = catalogueDuProcessus()): ReadonlyMap<string, number> {
  return couvertRetenu(scene, [cat], () => couvertDe(scene, cat));
}

/** La case `x,y` est-elle SOUS COUVERT à la cote `hM` ? Sous l'égout de la nappe qui la coiffe. */
export function isSheltered(field: ReadonlyMap<string, number>, x: number, y: number, hM: number): boolean {
  return hM < (field.get(vk(Math.round(x), Math.round(y))) ?? -Infinity);
}

const espaceRetenu = memoByRefDeps<SceneDesToits, ClearedSpace>();

/** ESPACE DÉGAGÉ par les alliés (#818), résolution UNIQUE de la scène — consommée par la loi
 *  `cutawayForSection` (`./architectureVisibility.ts`) pour les toits ICI et pour les arêtes de mur
 *  (`../aretes.ts`) : une seule vérité, jamais deux qui pourraient diverger.
 *
 *  Un allié dégage l'ESPACE HABITÉ où il se tient, à l'échelle entière de cet espace : la PIÈCE quand
 *  il en occupe une (toutes ses cases, quel que soit le nombre de travées de charpente qui la
 *  traversent — le découpage de charpente est une vérité de SILHOUETTE, il ne découpe pas ce que le
 *  joueur a le droit de voir). Le bâti n'est pas zoné partout — un auteur trace ses murs avant de
 *  poser ses pièces (mesuré sur La Diligence : 119 des 959 cases couvertes par une masse
 *  n'appartiennent à aucune zone intérieure) : sans pièce déclarée, l'espace de l'allié est
 *  l'EMPRISE de la masse qui l'abrite, à l'un des niveaux qu'elle couvre.
 *
 *  Il dégage AUSSI le COUVERCLE (`overheadCells`) : les cases de toute masse dont l'emprise le
 *  surplombe, aux niveaux strictement au-dessus du sien, et l'emprise de sa pièce sur chaque couche
 *  au-dessus de la sienne — l'étage posé sur une salle que nulle masse ne porte. Une masse peut le coiffer sans qu'il en
 *  occupe aucun niveau — mesuré sur La Diligence : sous le passage couvert (17,12,z0), la seule
 *  masse qui porte l'étage est `diligence-auto-z1-l1-0` (z=1, levels=1), et l'allié y était DEHORS
 *  pour la loi de dégagement : 0 nappe levée sur 76.
 *
 *  Un allié à ciel ouvert ne dégage rien — aucune pièce, aucune emprise ne le contient ni ne le coiffe.
 *
 *  Le couvercle de chaque allié, sous la clé `x,y,z` de sa case (`spaceCellKey`), se lit dans `overheadCellsByAlly`
 *  (MyEdO/game#6953).
 *
 *  Résolu une fois par scène, par catalogue et par cases des alliés (`memoByRefDeps`) : ses lecteurs d'un même pas (nappes,
 *  arêtes, couvercle) reçoivent le même espace. */
export function clearedSpace(scene: SceneDesToits, allies: readonly { x: number; y: number; z?: number }[], cat: Catalogue = catalogueDuProcessus()): ClearedSpace {
  return espaceRetenu(scene, [cat, ...allies.flatMap((a) => [a.x, a.y, a.z])], () => espaceDegage(scene, allies, cat));
}

function espaceDegage(scene: SceneDesToits, allies: readonly { x: number; y: number; z?: number }[], cat: Catalogue): ClearedSpace {
  const zoneIds = new Set<string>();
  const zoneCells = new Map<string, ReadonlySet<string>>();
  const roomlessCells = new Set<string>();
  const overheadCells = new Set<string>();
  const overheadCellsByAlly = new Map<string, ReadonlySet<string>>();
  if (!allies.length) return { zoneIds, zoneCells, roomlessCells, overheadCells, overheadCellsByAlly };
  const masses = effectiveArchitecture(scene, cat).flatMap((body) =>
    body.masses.map((mass) => ({ mass, cells: massFootprintCells(mass.footprint) })));
  const tilesById = roomTilesById(scene); // les cases d'une pièce : UNE dérivation (`noyau/monde/rooms`)
  const couches = scene.layers.map((layer) => layer.z);
  for (const ally of allies) {
    const x = Math.round(ally.x);
    const y = Math.round(ally.y);
    const z = ally.z ?? 0;
    const dessus = new Set<string>();
    const rooms = occupiedRoomIds(scene, [{ x, y, z }]);
    for (const id of rooms) zoneIds.add(id);
    for (const id of rooms)
      for (const key of tilesById.get(id) ?? []) {
        const [rx, ry] = key.split(',');
        for (const lz of couches) if (lz > z) dessus.add(`${rx},${ry},${lz}`);
      }
    for (const { mass, cells } of masses) {
      if (!massCovers(mass, cells, x, y, z)) continue;
      const bottom = mass.z - mass.niveaux + 1;
      if (!rooms.size && z >= bottom) for (const key of massSpaceCells(mass, cells)) roomlessCells.add(key);
      for (let mz = Math.max(z + 1, bottom); mz <= mass.z; mz++)
        for (const key of cells) dessus.add(`${key},${mz}`);
    }
    for (const key of dessus) overheadCells.add(key);
    overheadCellsByAlly.set(spaceCellKey(x, y, z), dessus);
  }
  for (const id of zoneIds) zoneCells.set(id, tilesById.get(id) ?? new Set<string>());
  return { zoneIds, zoneCells, roomlessCells, overheadCells, overheadCellsByAlly };
}
