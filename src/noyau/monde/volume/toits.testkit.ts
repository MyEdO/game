/** Les toits des essais : emprises, cotes, planéité. */
import type { Face, GP } from './types';
import { type Scene } from '../scene';
import { catalogueDeTest } from '../../../data/schemas/catalogue/catalogueDeTest.testkit';
import { decorBoiteDeTest, LIVRE_DE_SCENE, terrainDeTest } from '../sceneCatalogue.testkit';

export const CAT = catalogueDeTest({
  ...LIVRE_DE_SCENE,
  'terrains.json': [...LIVRE_DE_SCENE['terrains.json'], terrainDeTest('pave', { built: true, kitDEscalier: 'pierre' })],
  'buildings.json': [
    ...LIVRE_DE_SCENE['buildings.json'],
    { id: 'forge', type: 'buildings', label: 'Forge du test', maison: 'Corps qui porte un ornement au faîte.', features: [{ id: 'cheminee', anchor: 'ridge' }] },
  ],
  'props.json': [decorBoiteDeTest('cheminee')],
  'materials.json': [
    ...LIVRE_DE_SCENE['materials.json'].filter((m) => m.id !== 'tuile'),
    { id: 'tuile', type: 'materials', label: 'Tuile du test', domain: 'roof', couverture: true, kit: 'tuile', eaveOverhangM: 0.6, fasciaDropM: 0.18, ridgeCap: '#773322' },
    { id: 'chaume', type: 'materials', label: 'Chaume du test', domain: 'roof', couverture: true, kit: 'chaume', eaveOverhangM: 0.7, ridgeCap: '#886633' },
  ],
  'structureAppearance.json': [
    { id: 'plain', type: 'structureAppearance', label: 'Mur d’arête du test', kit: 'colombage', face: '#887766', post: '#665544', window: { glass: '#789abc' } },
    { id: 'mur-a-ossature-en-bois', type: 'structureAppearance', label: 'Ossature du test', kit: 'colombage', face: '#886544', post: '#443322' },
    { id: 'mur-en-bois', type: 'structureAppearance', label: 'Paroi du test', kit: 'colombage', face: '#99885c', post: '#665522' },
    { id: 'mur-en-pierres-seches', type: 'structureAppearance', label: 'Pierres sèches du test', kit: 'pierres-seches', face: '#837f74', post: '#665e50' },
  ],
});

// Builder de TOITS du pivot : on teste la FUSION EN PANS CONTINUS — un polygone par pan, cellules-selles scindées en triangles PLANS le long de
// l'arêtier, faîte et arêtiers en arêtes COMMUNES de deux pans —, les hauteurs en MÈTRES, les vérités
// de scène (visible, roofOccupied), et la dérivation par MASSE (#823) : `hip` par distance de Tchebychev au bord
// (noues/croupes automatiques sur un corps en L, jamais une boîte englobante) et `roomZoneIds` DÉRIVÉS des zones
// intérieures que l'emprise recouvre (jamais un champ authoré).

/** Pente (m par case de profondeur) des fixtures de pavage brut. */
export const S = 0.5;

export function rect(x0: number, y0: number, w: number, h: number): Set<string> {
  const out = new Set<string>();
  for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) out.add(`${x},${y}`);
  return out;
}

/** Pose une COTE métrique de relief sur une couche (toute la couche, ou les seules `cells`) — la
 *  vérité que `heightAt` porte et d'où se dressent les murs (`piedDeLArete`). */
export function coter(scene: Scene, z: number, metres: number, cells?: readonly { x: number; y: number }[]): void {
  const layer = scene.layers.find((l) => l.z === z)!;
  const { w, h } = scene.dimensions;
  const height = layer.height ?? new Array<number>(w * h).fill(0);
  for (const c of cells ?? [...Array(w * h)].map((_, i) => ({ x: i % w, y: Math.floor(i / w) }))) height[c.y * w + c.x] = metres;
  layer.height = height;
}
/** Arêtes COMMUNES à deux pans (faîte, arêtiers, noues) : un côté de polygone que deux faces portent. */
export function sharedEdges(faces: Face[]): [GP, GP][] {
  const k = (p: GP) => `${p.x},${p.y},${p.h}`;
  const seen = new Map<string, { edge: [GP, GP]; n: number }>();
  for (const f of faces)
    f.poly.forEach((a, i) => {
      const b = f.poly[(i + 1) % f.poly.length];
      const key = [k(a), k(b)].sort().join('|');
      const e = seen.get(key) ?? seen.set(key, { edge: [a, b], n: 0 }).get(key)!;
      e.n++;
    });
  return [...seen.values()].filter((e) => e.n === 2).map((e) => e.edge);
}

/** Le polygone est-il PLAN ? (fit du plan sur 3 sommets non colinéaires, résidu nul partout). */
export function isPlanar(f: Face): boolean {
  const [p0, ...rest] = f.poly;
  let basis: [GP, GP] | null = null;
  for (let i = 0; i < rest.length - 1 && !basis; i++) {
    const a = rest[i], b = rest[i + 1];
    if ((a.x - p0.x) * (b.y - p0.y) - (a.y - p0.y) * (b.x - p0.x) !== 0) basis = [a, b];
  }
  if (!basis) return true; // dégénéré (colinéaire) : rien à vérifier
  const [a, b] = basis;
  const det = (a.x - p0.x) * (b.y - p0.y) - (a.y - p0.y) * (b.x - p0.x);
  const gx = ((a.h - p0.h) * (b.y - p0.y) - (a.y - p0.y) * (b.h - p0.h)) / det;
  const gy = ((a.x - p0.x) * (b.h - p0.h) - (a.h - p0.h) * (b.x - p0.x)) / det;
  return f.poly.every((p) => Math.abs(p0.h + gx * (p.x - p0.x) + gy * (p.y - p0.y) - p.h) < 1e-9);
}
