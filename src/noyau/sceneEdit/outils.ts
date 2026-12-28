import type { RectDeCases } from '../../data/schemas/grammaire/valeurs/plan';
import type { Scene, CellSide } from '../monde/scene';
import type { IdsDesAutresScenes } from '../monde/idsDEntites';
import type { Sel, Tool } from '../sceneEditLecture';
import { EFFECT_ZONE_SEEDS, dansLaCarte, entityAt } from '../sceneEditLecture';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import type { Pt } from './toitures';
import { paintTiles, fillTerrainRect } from './terrain';
import { paintHeight, toggleDiagonalWall, toggleEdgeWall } from './murs';
import { paintEffectZone, addRestZone, addEffectZone } from './zonesDEffet';
import { eraseAt, placeEntity } from './selection';
import { placeEmplacement } from './postes';
import { placeEntry, addTrigger } from './entrees';
import { addEnemyMember } from './rencontres';
import { setZoneJouable } from './toitures';

/** Ce qu'un geste d'outil porte en plus de sa case : la couche active, la taille du pinceau, la
 *  rencontre que l'outil de rencontre complète et la fiche qu'il pose, les ids d'entité des autres scènes du projet, l'arête visée par l'outil murs, et le point
 *  visé en cases continues (défaut le centre de la case), où la palette pose un décor et que la gomme désigne. */
export type GesteDOutil = { z: number; brush: number; encId: string; encRef: string; autres: IdsDesAutresScenes; side?: CellSide; point?: Pt };
/** Ce qu'un geste rend : la scène, la sélection qu'il désigne, et la rencontre qu'il a complétée. */
export type EffetDOutil = { scene: Scene; sel?: Sel; encId?: string };

/** Applique l'outil `tool` à la case `p`, la fiche d'un personnage jugée sous `cat` (`placeEntity`) — routine unique de
 *  l'appui et du glissé. null hors de la carte,
 *  pour un outil qui n'écrit pas à la case (sélection, zone au rectangle, tracé de volée), ou quand la pose
 *  est refusée. Un décor se pose toujours, au point visé, parmi ce que la case porte déjà ; sur une entité déjà posée,
 *  les autres outils de pose la désignent sans rien écrire. */
export function appliquerOutil(scene: Scene, tool: Tool, p: Pt, geste: GesteDOutil, cat: Catalogue): EffetDOutil | null {
  if (!dansLaCarte(scene, p)) return null;
  const { z, brush } = geste;
  switch (tool.mode) {
    case 'terrain': return { scene: paintTiles(scene, p, tool.terrain, brush, z) };
    case 'hauteur': return { scene: paintHeight(scene, p, tool.metres, brush, z) };
    case 'casesDeZone': return { scene: paintEffectZone(scene, tool.zoneId, p, tool.paint) };
    case 'gomme': return { scene: eraseAt(scene, p, z, geste.point, cat) };
    case 'entite':
    case 'emplacement': {
      if (tool.mode === 'entite' && tool.kind === 'prop') {
        const out = placeEntity(scene, geste.autres, tool, p, z, geste.point, cat);
        return { scene: out.scene, sel: { type: 'entity', id: out.id } };
      }
      const existing = entityAt(scene, p, z, geste.point, cat);
      if (existing) return { scene, sel: { type: 'entity', id: existing.id } };
      const out = tool.mode === 'entite' ? placeEntity(scene, geste.autres, tool, p, z, p, cat) : placeEmplacement(scene, geste.autres, tool.trappingId, p, z, undefined, cat);
      return out && { scene: out.scene, sel: { type: 'entity', id: out.id } };
    }
    case 'entree': {
      const out = placeEntry(scene, p, z);
      return { scene: out.scene, sel: { type: 'entry', id: out.id } };
    }
    case 'rencontre': {
      const out = addEnemyMember(scene, geste.autres, geste.encId, geste.encRef, p, z, cat);
      return { scene: out.scene, sel: { type: 'entity', id: out.entityId }, encId: out.encId };
    }
    case 'arete': {
      if (!geste.side) return null;
      if (tool.paint === 'diagBack') return { scene: toggleDiagonalWall(scene, p.x, p.y, '\\', z) };
      if (tool.paint === 'diagFwd') return { scene: toggleDiagonalWall(scene, p.x, p.y, '/', z) };
      return { scene: toggleEdgeWall(scene, p.x, p.y, geste.side, z, tool.paint === 'door' ? 'door' : 'wall', tool.structure) };
    }
    case 'selection':
    case 'zone':
    case 'escalier':
      return null;
  }
}

/** Valide le rectangle `rect` tracé à l'outil `tool` sur la couche `z` : une zone (déclencheur, repos,
 *  pièce, zone d'effet) qu'il désigne, ou le terrain qu'il remplit. null pour un outil sans rectangle. */
export function validerRectangle(scene: Scene, tool: Tool, rect: RectDeCases, z: number): EffetDOutil | null {
  if (tool.mode === 'terrain') return { scene: fillTerrainRect(scene, rect, tool.terrain, z) };
  if (tool.mode !== 'zone') return null;
  if (tool.zone === 'jouable') {
    const posee = setZoneJouable(scene, rect);
    return posee === scene ? null : { scene: posee };
  }
  if (tool.zone === 'trigger') {
    const out = addTrigger(scene, rect, z);
    return { scene: out.scene, sel: { type: 'trigger', id: out.id } };
  }
  if (tool.zone === 'rest') {
    const out = addRestZone(scene, rect, z);
    return { scene: out.scene, sel: { type: 'restZone', idx: out.idx } };
  }
  const out = addEffectZone(scene, rect, z, EFFECT_ZONE_SEEDS[tool.zone]);
  return { scene: out.scene, sel: { type: 'effectZone', id: out.id } };
}
