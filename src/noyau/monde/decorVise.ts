/** Un décor de la scène que vise un Sort : son corps parmi les cibles, et la place où il se pose. LDB 47 l.392 ; VDM 08 l.403 */
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { entreeDe, type Catalogue } from '../../data/schemas/catalogue/catalogue';
import { emprisePlanTournee, empriseLocaleM } from '../../data/schemas/props.types';
import { inanimateCombatant } from '../../engine/inanimate';
import type { Combatant } from '../../engine/types';
import { entiteFootTiles } from './footprint';
import type { Pt } from './path';
import { emporterLesObjets, normaliserLesAppuis } from './poseDuDecor';
import { isWalkable, type Scene, type SceneEntity } from './scene';
import { sceneMetresPerTile } from '../../geometry/grid';

/** L'entité de décor `id` de `scene`. */
export const decorDeLaScene = (scene: Pick<Scene, 'entities'> | null | undefined, id: string): SceneEntity | undefined => scene?.entities.find((e) => e.id === id && e.kind === 'prop');

/** Le corps du décor `id` de `scene` : un objet inanimé à sa case, dérivé à chaque lecture. */
export function decorVise(scene: Scene | null | undefined, id: string, cat: Catalogue = catalogueDuProcessus()): Combatant | undefined {
  const ent = decorDeLaScene(scene, id);
  if (!ent) return undefined;
  const label = ent.label ?? entreeDe('props', ent.decor?.id, cat)?.label ?? ent.id;
  return { ...inanimateCombatant({ id, label, refId: ent.decor?.id ?? id, bodyShape: 'objet', inert: true }, cat), pos: { ...ent.pos, z: ent.z ?? 0 } };
}

/** Les cases que couvre `ent` dans `scene`, à son étage. */
export const casesDuDecor = (scene: Scene, ent: SceneEntity, cat: Catalogue): Pt[] => entiteFootTiles(ent, sceneMetresPerTile(scene), cat).map((p) => ({ ...p, z: ent.z ?? 0 }));

/** `scene` où l'entité `id` se tient en `to`, ce qu'elle porte avec elle, ce qui ne tient plus sur rien retombé au sol. PUR. */
export function deplacerLEntite(scene: Scene, id: string, to: Pt, cat: Catalogue = catalogueDuProcessus()): Scene {
  const pose = { ...scene, entities: scene.entities.map((e) => (e.id === id ? { ...e, pos: { x: to.x, y: to.y }, z: to.z ?? e.z } : e)) };
  return normaliserLesAppuis(emporterLesObjets(scene, pose, id, cat), cat);
}

/** `scene` hors du décor `id` et de ce qu'il porte. */
export const sansLeDecor = (scene: Scene, id: string): Scene => ({ ...scene, entities: scene.entities.filter((e) => e.id !== id && e.sur !== id) });

/** Le décor `id` tient-il en `to` : chaque case de son empreinte y est praticable, hors de lui-même et de ce qu'il porte ? VDM 08 l.403 */
export function decorTientEn(scene: Scene, id: string, to: Pt, cat: Catalogue): boolean {
  const ent = decorDeLaScene(scene, id);
  if (!ent) return false;
  const sansLui = sansLeDecor(scene, id);
  return casesDuDecor(scene, { ...ent, pos: { x: to.x, y: to.y }, z: to.z ?? ent.z }, cat).every((p) => isWalkable(sansLui, p.x, p.y, p.z ?? 0, undefined, cat));
}

/** La plus grande dimension du décor `id`, en mètres ; 0 sans corps. CRB 070 l.537 */
export function plusGrandeDimensionM(scene: Pick<Scene, 'entities'>, id: string, cat: Catalogue): number {
  const ent = decorDeLaScene(scene, id), prop = ent && entreeDe('props', ent.decor?.id, cat);
  const plan = prop && emprisePlanTournee(prop, ent, () => true);
  if (!plan) return 0;
  const hauteurs = prop.volume.primitives.map(empriseLocaleM);
  return Math.max(plan.x1 - plan.x0, plan.y1 - plan.y0, Math.max(...hauteurs.map((h) => h.haut)) - Math.min(...hauteurs.map((h) => h.bas)));
}
