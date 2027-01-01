import { catalogueDuProcessus } from '../../../data/catalogueDuProcessus';
import type { Catalogue } from '../../../data/schemas/catalogue/catalogue';
import type { Scene } from '../scene';
import { floorFaces, isOverhang, montantsDeLaCouche } from './floors';
import type { Face } from './types';

export interface SolDeTest { key: string; cell: { x: number; y: number; z: number }; faces: Face[] }

/** Les faces de sol (`floorFaces`) de chaque case de chaque couche de `scene`, comme les pose le volume du monde (`volumeDepuis`). */
export function solsDeLaScene(scene: Scene, cat: Catalogue = catalogueDuProcessus()): SolDeTest[] {
  const { w, h } = scene.dimensions;
  return scene.layers.flatMap(({ z }) => {
    const montants = montantsDeLaCouche(scene, z, cat);
    return Array.from({ length: w * h }, (_, i) => ({ x: i % w, y: Math.floor(i / w), z })).flatMap((cell) => {
      const { x, y } = cell;
      const faces = floorFaces(scene, x, y, z, isOverhang(scene, x, y, z, cat), montants.get(`${x},${y}`) ?? [], cat);
      return faces ? [{ key: `floor:${x},${y},${z}`, cell, faces }] : [];
    });
  });
}
