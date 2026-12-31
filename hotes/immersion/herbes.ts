/** Les touffes d'herbe qui poussent au pied des murs d'une ville, hors des seuils et des murs mitoyens. MyEdO/game#7264 */
import {
  BufferGeometry,
  CanvasTexture,
  DoubleSide,
  Float32BufferAttribute,
  InstancedMesh,
  Matrix4,
  MeshLambertMaterial,
  Quaternion,
  SRGBColorSpace,
  Vector3,
} from 'three';
import { boiteDe, indexDeBoites } from '../../src/geometry/indexDeBoites';
import type { ChampDuSol } from './champDuSol';
import { tirage } from './jardin';

type Plan = { x: number; z: number };
interface Touffe extends Plan { lacet: number; taille: number }

/** L'écart moyen (m) de deux places d'un même mur, la longueur (m) d'un pan plus ou moins garni, la part des places qui
 *  poussent sur un sol sans usure, et le recul (m) d'une touffe au mur. */
const PAS_M = 0.5, PAN_M = 3, PART = 0.34, RECUL_M = 0.2;
/** Ce que le sol doit laisser libre (m) devant un mur, et autour d'un seuil. */
const LIBRE_M = 0.45, SEUIL_M = 0.5;
/** La largeur et la hauteur (m) de la plus grande touffe. */
const LARGEUR_M = 0.62, HAUTEUR_M = 0.4;

/** Les touffes au pied des murs `contours` (m du relevé), d'autant plus rares que `champ` y dit le sol usé, aucune devant
 *  un seuil de `portes`. */
export function touffesAuPiedDesMurs(contours: readonly (readonly Plan[])[], champ: ChampDuSol, portes: readonly (Plan & { largeur: number })[]): Touffe[] {
  const rand = tirage(7264), { cote, distances, usures } = champ, texel = champ.largeurM / cote;
  const rang = (p: Plan) => Math.floor((p.z - champ.z) / texel) * cote + Math.floor((p.x - champ.x) / texel);
  const seuils = indexDeBoites(portes.map((p) => [boiteDe([{ x: p.x, y: p.z }], p.largeur / 2 + SEUIL_M), p] as const), 8);
  const touffes: Touffe[] = [];
  for (const contour of contours) contour.forEach((a, n) => {
    const b = contour[(n + 1) % contour.length], longueur = Math.hypot(b.x - a.x, b.z - a.z);
    if (longueur < PAS_M) return;
    const u = { x: (b.x - a.x) / longueur, z: (b.z - a.z) / longueur };
    let pan = 0, finDuPan = 0;
    for (let t = PAS_M * rand(); t < longueur; t += PAS_M * (0.5 + rand())) {
      if (t >= finDuPan) [pan, finDuPan] = [rand(), t + PAN_M];
      const place = (m: number) => ({ x: a.x + u.x * t - u.z * m, z: a.z + u.z * t + u.x * m });
      const sens = [1, -1].find((s) => distances[rang(place(s * LIBRE_M))] > LIBRE_M / 2);
      const chance = rand(), lacet = Math.PI * rand(), taille = 0.35 + 0.65 * rand() ** 2;
      if (!sens) continue;
      const p = place(sens * RECUL_M);
      if (chance > 2 * PART * pan * (1 - 0.8 * usures[rang(place(sens * LIBRE_M))]) || seuils({ x: p.x, y: p.z }, { x: p.x, y: p.z }, () => true)) continue;
      touffes.push({ ...p, lacet, taille });
    }
  });
  return touffes;
}

/** La matière d'une touffe : des brins tirés à la graine 72 sur un canevas, découpés à l'alpha. */
function matiereDesTouffes(): MeshLambertMaterial {
  const toile = document.createElement('canvas');
  toile.width = 512;
  toile.height = 320;
  const c = toile.getContext('2d')!, rand = tirage(72);
  c.scale(2, 2);
  for (let i = 0; i < 74; i++) {
    const ecart = (rand() + rand() - 1) * 62, haut = (0.3 + 0.7 * rand()) * 156 * (1 - Math.abs(ecart) / 110), penche = ecart * 0.9 + (rand() - 0.5) * 60, demi = 0.8 + 1.1 * rand();
    c.beginPath();
    c.moveTo(128 + ecart - demi, 160);
    c.quadraticCurveTo(128 + ecart, 160 - haut * 0.7, 128 + ecart + penche, 160 - haut);
    c.quadraticCurveTo(128 + ecart + 2 * demi, 160 - haut * 0.6, 128 + ecart + demi, 160);
    c.fillStyle = `hsl(${54 + rand() * 38} ${22 + rand() * 20}% ${24 + rand() * 26}%)`;
    c.fill();
  }
  const map = new CanvasTexture(toile);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 4;
  return new MeshLambertMaterial({ name: 'herbes', map, side: DoubleSide, alphaTest: 0.4 });
}

/** Le maillage des `touffes`, à l'altitude `altitude` de la rue, dans la scène d'origine `origine`. */
export function maillageDesTouffes(touffes: readonly Touffe[], altitude: (x: number, z: number) => number, origine: Plan): InstancedMesh {
  const positions: number[] = [], images: number[] = [];
  for (const [x, z] of [[1, 0], [0.5, 0.87], [-0.5, 0.87]].map((v) => v.map((k) => k * LARGEUR_M / 2))) {
    positions.push(-x, 0, -z, x, 0, z, x, HAUTEUR_M, z, -x, 0, -z, x, HAUTEUR_M, z, -x, HAUTEUR_M, -z);
    images.push(0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1);
  }
  const geometrie = new BufferGeometry();
  geometrie.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometrie.setAttribute('uv', new Float32BufferAttribute(images, 2));
  // Éclairée comme le sol où elle pousse.
  geometrie.setAttribute('normal', new Float32BufferAttribute(positions.map((_, i) => Number(i % 3 === 1)), 3));
  const maillage = new InstancedMesh(geometrie, matiereDesTouffes(), touffes.length), debout = new Vector3(0, 1, 0);
  touffes.forEach(({ x, z, lacet, taille }, i) => maillage.setMatrixAt(i, new Matrix4().compose(
    new Vector3(x - origine.x, altitude(x, z) - 0.03, z - origine.z), new Quaternion().setFromAxisAngle(debout, lacet), new Vector3(taille, taille, taille))));
  maillage.receiveShadow = true;
  return maillage;
}
