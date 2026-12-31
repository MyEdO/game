/**
 * LE CORPS POSÉ (#5855) : le côté qu'il occupe où il se tient, et le corps d'un combattant posé ailleurs qu'il n'est.
 */
import { eauxOuvertesA } from '../../engine/nage';
import { requiredTerrains } from '../../engine/ops/passifs';
import type { Combatant } from '../../engine/types';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { sceneMetresPerTile } from '../../geometry/grid';
import { coteEntier, coteSerre } from './footprint';
import { espaceDeLaScene } from './espaceDeLaScene';
import { coteEn, type Pt } from './path';
import { hauteurDe, type Scene } from './scene';

/** La position d'un corps posé en `p` : `h` = sol de sa case d'ancrage (`hauteurDe`), au déplacement libre celui de
 *  l'espace (`Espace.coteDe`), plus son `altitude` (m). `z` omis quand nul, `h` à 0 m et sans scène. PUR. */
export function positionPosee(scene: Scene | null | undefined, p: { x: number; y: number; z?: number }, cat: Catalogue = catalogueDuProcessus(), altitude = 0): NonNullable<Combatant['pos']> {
  const z = p.z ?? 0;
  const h = altitude + (!scene ? 0 : scene.deplacement === 'libre' ? espaceDeLaScene(scene, cat).coteDe(p) ?? 0 : hauteurDe(scene, p));
  return { x: p.x, y: p.y, ...(z ? { z } : {}), ...(h ? { h } : {}) };
}

/** Le côté où `c`, posé en `p`, se serre (`coteEn`) ; vide où il occupe son empreinte entière, sans scène et au
 *  déplacement libre. ADE II 11 l.29 */
export function serreEn(scene: Scene | null | undefined, p: Pt, c: Combatant, cat: Catalogue): { cote?: number } {
  const foot = coteEntier(c, cat);
  if (!scene || scene.deplacement === 'libre' || foot === 1) return {};
  const sols = requiredTerrains(c, cat, () => 0);
  const cote = coteEn(scene, p, { foot, footSerre: coteSerre(c, sceneMetresPerTile(scene), cat), swim: new Set([...sols, ...eauxOuvertesA(c, sols, cat)?.terrains ?? []]) }, cat);
  return cote < foot ? { cote } : {};
}

/** `c` tel qu'il serait posé en `p`, à `altitude` mètres du sol. */
export const poseEn = (scene: Scene | null | undefined, c: Combatant, p: Pt, cat: Catalogue, altitude = 0): Combatant & { pos: NonNullable<Combatant['pos']> } =>
  ({ ...c, pos: { ...positionPosee(scene, p, cat, altitude), ...serreEn(scene, p, c, cat) } });
