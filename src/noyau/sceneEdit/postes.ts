import type { Scene } from '../monde/scene';
import type { ActeurDeScene } from '../../data/schemas/defs-scenes/communs';
import type { FireArc, AuthoredShipPoste } from '../../engine/types';
import type { Dir8 } from '../../geometry/dir8';
import { idDEntiteNeuf } from '../monde/idsDEntites';
import type { IdsDesAutresScenes } from '../monde/idsDEntites';
import { siegeEmplacementEntity } from '../monde/siegeEmplacement';
import { champ } from '../edition/formulaire';
import { entreeDe } from '../../data/schemas/catalogue/catalogue';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import type { Pt } from './toitures';
import { addEntity, editEntity } from './entites';

/** Pose à p un emplacement via `siegeEmplacementEntity` : sa référence et son poste désignent le
 *  catalogue des engins de siège. */
export function placeEmplacement(scene: Scene, autres: IdsDesAutresScenes, trappingId: string, p: Pt, z = 0, facing: Dir8 | undefined = undefined, cat: Catalogue = catalogueDuProcessus()): { scene: Scene; id: string } | null {
  const id = idDEntiteNeuf('personnage', scene, autres);
  const ent = siegeEmplacementEntity(id, trappingId, p, facing ? { facing } : {}, cat);
  if (!ent) return null;
  return { scene: addEntity(scene, ent, z, cat), id };
}

/** Patche le poste UNIQUE (postes[0]) de l'emplacement `entityId` (no-op si l'entité n'en porte pas). */
function patchPoste0(scene: Scene, entityId: string, fn: (p: AuthoredShipPoste) => AuthoredShipPoste, cat: Catalogue): Scene {
  const ent = scene.entities.find((e) => e.id === entityId && e.postes?.length);
  return ent ? editEntity(scene, entityId, { postes: ent.postes!.map((p, i) => (i === 0 ? fn(p) : p)) }, cat) : scene;
}

/** Affecte l'équipage du poste (ORDRE = chef de pièce en tête). */
export function setPosteCrew(scene: Scene, entityId: string, servants: ActeurDeScene[], cat: Catalogue = catalogueDuProcessus()): Scene {
  return patchPoste0(scene, entityId, (p) => ({ ...p, servants }), cat);
}

/** Pose / retire l'arc de tir du créneau : `side` absent = tir OMNI (pivot libre) ; présent = arc relatif
 *  à l'orientation-monde du chef de pièce. */
export function setPosteSide(scene: Scene, entityId: string, side: FireArc | undefined, cat: Catalogue = catalogueDuProcessus()): Scene {
  return patchPoste0(scene, entityId, (p) => champ(p, 'side', side || undefined), cat);
}

/** Change l'engin du poste, équipage conservé, et celui de l'entité, son libellé compris, quand elle EST cet engin (une coque
 *  garde les siens). L’engin est résolu dans son catalogue. */
export function setPosteEngine(scene: Scene, entityId: string, trappingId: string, cat: Catalogue = catalogueDuProcessus()): Scene {
  const t = entreeDe('siegeEngines', trappingId, cat);
  if (!t) return scene;
  const ent = scene.entities.find((e) => e.id === entityId && e.postes?.length);
  if (!ent) return scene;
  return editEntity(scene, entityId, {
    ...(ent.engin && { label: t.label, engin: { id: trappingId } }),
    postes: ent.postes!.map((p, i) => (i === 0 ? { ...p, engin: { id: trappingId } } : p)),
  }, cat);
}
