/** Le pré autour de l'œil : des touffes d'herbe et de fleurs, semées à la même place à chaque passage. MyEdO/game#7264 */
import {
  BufferGeometry,
  CanvasTexture,
  Color,
  DoubleSide,
  DynamicDrawUsage,
  Float32BufferAttribute,
  IcosahedronGeometry,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  MeshLambertMaterial,
  Quaternion,
  SRGBColorSpace,
  Vector3,
} from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Atmosphere } from './atmosphere';
import type { ChampDuSol } from './champDuSol';
import { VENT } from './feuillages';
import { tirage } from './jardin';

/** Ce qu'un terrain (`terrains.json`) fait pousser et peindre : un pré, un chemin que les roues creusent, une nappe entre ses rives, une terre
 *  battue. */
export type NatureDuSol = 'pre' | 'chemin' | 'nappe' | 'terre' | 'boue';
export const NATURES: Readonly<Record<string, NatureDuSol | undefined>> = { herbe: 'pre', route: 'chemin', eau: 'nappe', terre: 'terre', boue: 'boue' };

/** Les deux couronnes de touffes autour de l'œil : leur maille (m), leur portée (m), leur largeur et leur hauteur (m). */
const COURONNES = [{ mailleM: 0.34, deM: 0, aM: 26, largeurM: 0.66, hauteurM: 0.62 }, { mailleM: 1.35, deM: 24, aM: 120, largeurM: 2.1, hauteurM: 0.72 }] as const;
/** L'œil avance d'autant (m) avant que les touffes se resèment. */
const PAS_M = 4;
/** Hors de cette distance (m) d'un mur, l'herbe n'est ni foulée ni broutée. */
const LIBRE_M = 9;
/** Les plantes de la planche, de gauche à droite. */
const PLANTES = ['gazon', 'graminees', 'marguerites', 'boutons-d-or', 'bleuets', 'trefle', 'orties', 'roncier', 'roseaux'] as const;
type Plante = (typeof PLANTES)[number];
/** La part de la hauteur de la couronne que prend une plante. */
const HAUTEURS: Readonly<Record<Plante, number>> = { gazon: 0.62, graminees: 1.15, marguerites: 0.8, 'boutons-d-or': 0.7, bleuets: 0.75, trefle: 0.35, orties: 1.05, roncier: 0.95, roseaux: 2.1 };

/** Un tirage sans mémoire, de 0 à 1, à la maille `i`, `j`. */
const hasard = (i: number, j: number, k: number) => {
  let h = Math.imul(i, 374761393) ^ Math.imul(j, 668265263) ^ Math.imul(k, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1103515245);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
/** Un relief doux de 0 à 1, de `pas` mètres d'un creux à l'autre. */
const nuance = (x: number, z: number, pas: number, k: number) => {
  const u = x / pas, v = z / pas, i = Math.floor(u), j = Math.floor(v), s = (t: number) => t * t * (3 - 2 * t), a = s(u - i), b = s(v - j);
  const [p, q, r, t] = [hasard(i, j, k), hasard(i + 1, j, k), hasard(i, j + 1, k), hasard(i + 1, j + 1, k)];
  return (p * (1 - a) + q * a) * (1 - b) + (r * (1 - a) + t * a) * b;
};

/** L'usure d'où une herbe est une pelouse : rase, sans fleur haute ni ronce. */
const TONDUE = 0.5;
/** La plante d'une touffe au point `x`, `z` du relevé, à `bordM` de la fin du pré, sous une usure `usure`, et `murM` du mur le plus proche ; aucune où l'herbe est nue. */
export function planteAu(x: number, z: number, bordM: number, murM: number, sort: number, usure: number): { plante: Plante; taille: number } | null {
  const haute = nuance(x, z, 27, 1) * 0.65 + nuance(x, z, 9, 2) * 0.35, fleurs = nuance(x, z, 17, 3), friche = nuance(x, z, 41, 4);
  if (usure >= TONDUE) return { plante: sort < 0.1 ? 'trefle' : 'gazon', taille: 0.3 + 0.12 * haute + 0.08 * sort };
  if (murM < LIBRE_M) return { plante: 'gazon', taille: sort < 0.55 ? 0.42 + 0.34 * haute : 0.2 + 0.24 * sort };
  const lisiere = bordM < 1.6;
  if (friche > 0.76 && sort > 0.55) return { plante: sort > 0.8 ? 'roncier' : 'orties', taille: 0.7 + 0.6 * haute };
  if (fleurs > 0.6 && sort > 0.72) return { plante: fleurs > 0.78 ? 'bleuets' : haute > 0.5 ? 'marguerites' : 'boutons-d-or', taille: 0.75 + 0.5 * haute };
  if (haute > 0.52 || lisiere) return { plante: sort < 0.6 ? 'graminees' : 'gazon', taille: 0.55 + 0.75 * haute };
  return { plante: sort < 0.14 ? 'trefle' : 'gazon', taille: 0.45 + 0.8 * haute };
}

/** Où l'herbe pousse sur un chemin (m depuis sa limite) : ses bords, et la bande entre les deux ornières. */
export const CHEMIN = { bordM: 0.4, bandeM: [1.15, 1.95] } as const;
/** La largeur (m) de vase et de galets d'une rive, dans le tracé de l'eau. */
export const RIVE_M = 0.8;

/** La plante d'une touffe d'un chemin, à `bordM` de sa limite. */
function planteDuChemin(x: number, z: number, bordM: number, sort: number): ReturnType<typeof planteAu> {
  const bord = bordM < CHEMIN.bordM, bande = bordM > CHEMIN.bandeM[0] && bordM < CHEMIN.bandeM[1] && nuance(x, z, 11, 12) > 0.42;
  return bord || (bande && sort < 0.85) ? { plante: sort < 0.12 ? 'trefle' : 'gazon', taille: (bord ? 0.45 : 0.3) + 0.24 * sort } : null;
}

/** La plante d'une touffe d'une terre battue, à `bordM` de sa limite et `murM` du mur le plus proche : à ses bords, et par plaques. */
function planteDeLaTerre(x: number, z: number, bordM: number, murM: number, sort: number): ReturnType<typeof planteAu> {
  return murM > 3 && (bordM < 0.6 ? sort < 0.7 : murM > LIBRE_M && nuance(x, z, 13, 14) > 0.66 && sort < 0.45) ? { plante: sort < 0.06 ? 'trefle' : 'gazon', taille: 0.36 + 0.5 * sort } : null;
}

/** La plante d'une touffe d'une rive, à `bordM` de sa limite : des roseaux par bouquets, de l'herbe en haut. */
function planteDeLaRive(x: number, z: number, bordM: number, sort: number): ReturnType<typeof planteAu> {
  if (bordM > RIVE_M * 1.5) return null;
  if (nuance(x, z, 14, 13) > 0.52) return sort < 0.8 ? { plante: 'roseaux', taille: 0.7 + 0.5 * sort } : null;
  return bordM < RIVE_M / 2 && sort < 0.7 ? { plante: 'gazon', taille: 0.6 + 0.5 * sort } : null;
}

/** À moins (m) d'un mur, dehors, une touffe le traverserait ; dedans, `murM` vaut zéro. */
const MUR_M = 0.3;
/** La touffe que le sol `sol` porte au point `x`, `z` du relevé, à `bordM` de sa limite et `murM` du mur le plus proche ; aucune dans une maison. */
export function touffeAu(sol: NatureDuSol | undefined, { x, z, bordM, murM, sort, usure }: { x: number; z: number; bordM: number; murM: number; sort: number; usure: number }): ReturnType<typeof planteAu> {
  if (murM < MUR_M) return null;
  if (sol === 'pre') return planteAu(x, z, bordM, murM, sort, usure);
  if (sol === 'chemin') return planteDuChemin(x, z, bordM, sort);
  if (sol === 'nappe') return planteDeLaRive(x, z, bordM, sort);
  return sol === 'terre' ? planteDeLaTerre(x, z, bordM, murM, sort) : null;
}

/** Les cailloux : leur maille et leur portée (m), et la chance qu'une maille en porte un, au pré, sur un chemin, sur une rive, sur la terre battue. */
const CAILLOUX = { mailleM: 0.62, aM: 45, pre: 0.012, chemin: 0.3, nappe: 0.75, terre: 0.05, boue: 0 };

/** La planche des plantes, une par colonne, découpées à l'alpha. */
function planche(): CanvasTexture {
  const L = 256, H = 256, NET = 2, toile = document.createElement('canvas');
  toile.width = L * PLANTES.length * NET;
  toile.height = H * NET;
  const c = toile.getContext('2d')!, rand = tirage(72);
  c.scale(NET, NET);
  const brin = (x: number, haut: number, penche: number, demi: number, teinte: string) => {
    c.beginPath();
    c.moveTo(x - demi, H);
    c.quadraticCurveTo(x, H - haut * 0.65, x + penche, H - haut);
    c.quadraticCurveTo(x + 2 * demi, H - haut * 0.55, x + demi, H);
    c.fillStyle = teinte;
    c.fill();
  };
  const rond = (x: number, y: number, r: number, teinte: string) => { c.beginPath(); c.arc(x, y, r, 0, 2 * Math.PI); c.fillStyle = teinte; c.fill(); };
  const vert = () => `hsl(${66 + rand() * 30} ${30 + rand() * 20}% ${15 + rand() * 18}%)`, paille = () => `hsl(${46 + rand() * 14} ${24 + rand() * 14}% ${22 + rand() * 12}%)`;
  PLANTES.forEach((plante, k) => {
    c.save();
    c.beginPath();
    c.rect(k * L, 0, L, H);
    c.clip();
    c.translate(k * L, 0);
    const herbe = (n: number, h: number, sec = 0.12) => { for (let i = 0; i < n; i++) { const e = (rand() - 0.5) * 236; brin(128 + e, h * H * (0.35 + 0.6 * rand()) * (1 - Math.abs(e) / 330), (rand() - 0.5) * 64 - e * 0.12, 0.8 + 1.3 * rand(), rand() < sec ? paille() : vert()); } };
    const tige = (haut: number) => { const x = 40 + 176 * rand(), p = (rand() - 0.5) * 46, h = haut * H * (0.7 + 0.28 * rand()); brin(x, h, p, 1.6, vert()); return [x + p, H - h] as const; };
    if (plante === 'gazon') herbe(240, 0.98);
    if (plante === 'graminees') { herbe(58, 0.68, 0.16); for (let i = 0; i < 13; i++) { const [x, y] = tige(0.97), t = `hsl(${50 + rand() * 18} ${26 + rand() * 14}% ${28 + rand() * 14}%)`; for (let j = 0; j < 10; j++) rond(x + (rand() - 0.5) * 6, y + 3 + j * 3.6, 2.1, t); } }
    if (plante === 'marguerites') { herbe(58, 0.62); for (let i = 0; i < 8; i++) { const [x, y] = tige(0.88); for (let j = 0; j < 9; j++) rond(x + 6 * Math.cos(j * 0.7), Math.max(10, y) + 4 * Math.sin(j * 0.7), 2.9, '#dcd8cc'); rond(x, Math.max(10, y), 3.4, '#c9981e'); } }
    if (plante === 'boutons-d-or') { herbe(52, 0.5); for (let i = 0; i < 14; i++) { const [x, y] = tige(0.85); rond(x, Math.max(9, y), 4.4, '#cda81a'); rond(x - 1, Math.max(9, y) - 1, 2, '#e8cf52'); } }
    if (plante === 'bleuets') { herbe(48, 0.55, 0.2); for (let i = 0; i < 11; i++) { const [x, y] = tige(0.92), t = rand() < 0.55 ? '#5464b4' : '#8d4d94'; for (let j = 0; j < 6; j++) rond(x + (rand() - 0.5) * 13, Math.max(12, y) + (rand() - 0.5) * 11, 3.2, t); } }
    if (plante === 'trefle') for (let i = 0; i < 90; i++) { const x = 16 + 224 * rand(), y = H - 6 - 190 * rand() ** 1.4; for (const a of [0, 2.1, 4.2]) rond(x + 7 * Math.cos(a), y + 7 * Math.sin(a), 7.5, vert()); if (rand() < 0.13) rond(x, y - 9, 7, '#d7c3cb'); }
    if (plante === 'orties') for (let i = 0; i < 9; i++) { const [x, y] = tige(0.97); for (let yy = Math.max(10, y); yy < H - 8; yy += 17) for (const s of [-1, 1]) { c.beginPath(); c.moveTo(x, yy); c.quadraticCurveTo(x + s * 14, yy - 8, x + s * 27, yy + 9); c.quadraticCurveTo(x + s * 11, yy + 13, x, yy); c.fillStyle = vert(); c.fill(); } }
    if (plante === 'roncier') { for (let i = 0; i < 9; i++) { const x = 30 + 196 * rand(), s = rand() < 0.5 ? -1 : 1, h = 120 + 110 * rand(); c.beginPath(); c.moveTo(x, H); c.quadraticCurveTo(x + s * 20, H - h * 1.5, x + s * 95, H - h * 0.45); c.strokeStyle = '#5c4632'; c.lineWidth = 3; c.stroke(); } for (let i = 0; i < 170; i++) { const e = (rand() + rand() - 1) * 112; rond(128 + e, H - 8 - (1 - Math.abs(e) / 150) * 205 * rand(), 5 + 5 * rand(), vert()); if (i % 17 === 0) rond(128 + e * 0.8, H - 30 - 130 * rand(), 4.5, i % 34 ? '#3a2030' : '#8c2a34'); } }
    if (plante === 'roseaux') { herbe(60, 0.94, 0.14); for (let i = 0; i < 4; i++) { const [x, y] = tige(0.99); c.beginPath(); c.ellipse(x, Math.max(20, y + 14), 3.6, 17, 0, 0, 2 * Math.PI); c.fillStyle = '#4a3018'; c.fill(); } }
    c.restore();
  });
  const map = new CanvasTexture(toile);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

/** De combien le haut d'un plan penche hors du milieu de sa touffe, en largeurs : vu de haut, il montre ses brins. */
const PENCHE = 0.3;

/** Une touffe d'un mètre de côté : des plans qui penchent, chacun à son cap et à l'écart du milieu, pour que le pied ne dessine aucune
 *  étoile. */
function gerbe(): BufferGeometry {
  const positions: number[] = [], images: number[] = [], normales: number[] = [];
  for (const [cap, dx, dz, demi] of [[0.2, 0.05, 0.14, 0.5], [1.35, -0.14, -0.06, 0.46], [-2.3, 0.1, -0.12, 0.48]]) {
    const x = Math.cos(cap) * demi, z = Math.sin(cap) * demi, [px, pz] = [-Math.sin(cap) * PENCHE, Math.cos(cap) * PENCHE];
    positions.push(dx - x, 0, dz - z, dx + x, 0, dz + z, dx + x + px, 1, dz + z + pz, dx - x, 0, dz - z, dx + x + px, 1, dz + z + pz, dx - x + px, 1, dz - z + pz);
    images.push(0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1);
    for (let i = 0; i < 6; i++) normales.push(0, 1, 0);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(positions, 3));
  g.setAttribute('uv', new Float32BufferAttribute(images, 2));
  g.setAttribute('normal', new Float32BufferAttribute(normales, 3));
  return g;
}

/** Un caillou d'un mètre, aplati, ses sommets écartés au hasard. */
function caillou(): BufferGeometry {
  const eclats = new IcosahedronGeometry(0.5, 2).deleteAttribute('normal').deleteAttribute('uv'), g = mergeVertices(eclats), p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)], r = 0.82 + 0.26 * hasard(Math.round(x * 90), Math.round(y * 90), Math.round(z * 90));
    p.setXYZ(i, x * r, y * r * 0.6, z * r);
  }
  g.computeVertexNormals();
  return g;
}

/** Ce qui pousse du champ `champ` autour de l'œil, levé à l'`altitude` du relevé, dans la scène d'origine `origine` : ses maillages, et `semer`, qui resème quand l'œil a avancé. */
export function prairie(champ: ChampDuSol, altitude: (x: number, z: number) => number, origine: { x: number; z: number }, atmosphere: Atmosphere) {
  const natures = champ.terrains.map((t) => NATURES[t]), texel = champ.largeurM / champ.cote, map = planche();
  /** Le texel du point `x`, `z` du relevé ; moins un hors du champ. */
  const texelDe = (x: number, z: number) => {
    const u = Math.floor((x - champ.x) / texel), v = Math.floor((z - champ.z) / texel);
    return u < 0 || v < 0 || u >= champ.cote || v >= champ.cote ? -1 : v * champ.cote + u;
  };
  const maillages = COURONNES.map(({ mailleM, deM, aM }) => {
    const places = Math.ceil(Math.PI * ((aM + PAS_M) ** 2 - Math.max(0, deM - PAS_M) ** 2) / mailleM ** 2 * 1.04);
    const g = gerbe(), colonnes = new InstancedBufferAttribute(new Float32Array(places), 1).setUsage(DynamicDrawUsage);
    g.setAttribute('colonne', colonnes);
    const matiere = new MeshLambertMaterial({ name: 'prairie', map, side: DoubleSide, alphaTest: 0.36 });
    matiere.customProgramCacheKey = () => `prairie:${deM}`;
    matiere.onBeforeCompile = (s) => {
      s.uniforms.clock = atmosphere.clock;
      s.vertexShader = `attribute float colonne;\n${VENT}` + s.vertexShader
        .replace('#include <uv_vertex>', `#include <uv_vertex>\n vMapUv = vec2((uv.x * .96 + .02 + colonne) / ${PLANTES.length.toFixed(1)}, uv.y);`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          vec3 pied = instanceMatrix[3].xyz;
          float loin = distance((modelMatrix * vec4(pied, 1.)).xz, cameraPosition.xz);
          transformed *= smoothstep(${aM.toFixed(1)}, ${(aM * 0.82).toFixed(1)}, loin)${deM ? ` * smoothstep(${deM.toFixed(1)} - 2., ${deM.toFixed(1)} + 2., loin)` : ''};
          vBrin = uv.y;`)
        .replace('#include <project_vertex>', `#include <project_vertex>
          mvPosition.xyz += (viewMatrix * vec4(souffle(pied, .11) * uv.y * uv.y * length(instanceMatrix[1].xyz), 0.)).xyz;
          gl_Position = projectionMatrix * mvPosition;`)
        .replace('void main() {', 'varying float vBrin;\nvoid main() {');
      s.fragmentShader = s.fragmentShader.replace('void main() {', 'varying float vBrin;\nvoid main() {')
        .replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb *= mix(.5, 1.12, smoothstep(0., .8, vBrin));')
        .replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal);\nvec3 nonPerturbedNormal = normal;');
    };
    const maillage = new InstancedMesh(g, matiere, places);
    maillage.name = 'prairie';
    maillage.count = 0;
    maillage.receiveShadow = true;
    maillage.frustumCulled = false;
    maillage.instanceMatrix.setUsage(DynamicDrawUsage);
    maillage.setColorAt(0, new Color());
    return maillage;
  });
  const cailloux = new InstancedMesh(caillou(), new MeshLambertMaterial({ name: 'caillou' }), Math.ceil(Math.PI * (CAILLOUX.aM / CAILLOUX.mailleM) ** 2));
  cailloux.name = 'cailloux';
  cailloux.count = 0;
  cailloux.receiveShadow = true;
  cailloux.frustumCulled = false;
  cailloux.setColorAt(0, new Color());
  const teinte = new Color(), pose = new Matrix4(), debout = new Vector3(0, 1, 0), tourne = new Quaternion();
  function repandre(x0: number, z0: number) {
    const { mailleM, aM } = CAILLOUX;
    let n = 0;
    for (let j = Math.ceil((z0 - aM) / mailleM); j * mailleM < z0 + aM; j++) for (let i = Math.ceil((x0 - aM) / mailleM); i * mailleM < x0 + aM; i++) {
      const x = (i + hasard(i, j, 21) - 0.5) * mailleM, z = (j + hasard(i, j, 22) - 0.5) * mailleM, d = Math.hypot(x - x0, z - z0);
      if (d > aM) continue;
      const t = texelDe(x, z), sur = natures[champ.rangs[t]];
      if (!sur || !champ.distances[t] || hasard(i, j, 23) > CAILLOUX[sur] || (sur === 'nappe' && champ.bords[t] > RIVE_M * 1.6)) continue;
      const taille = (sur === 'pre' ? 0.06 : sur === 'nappe' ? 0.08 : 0.05) + (sur === 'chemin' || sur === 'terre' ? 0.09 : sur === 'pre' ? 0.14 : 0.24) * hasard(i, j, 24) ** 3;
      pose.compose(new Vector3(x - origine.x, altitude(x, z) + taille * 0.08, z - origine.z), tourne.setFromAxisAngle(debout, 7 * hasard(i, j, 25)), new Vector3(taille, taille * (0.7 + 0.5 * hasard(i, j, 26)), taille * (0.7 + 0.5 * hasard(i, j, 27))));
      cailloux.setMatrixAt(n, pose);
      cailloux.setColorAt(n++, teinte.setRGB(0.118, 0.112, 0.098).multiplyScalar(0.55 + 0.8 * hasard(i, j, 28)));
    }
    cailloux.count = n;
    cailloux.instanceMatrix.needsUpdate = cailloux.instanceColor!.needsUpdate = true;
  }
  let vu: { x: number; z: number } | undefined;
  const semer = (oeil: Vector3) => {
    const x0 = oeil.x + origine.x, z0 = oeil.z + origine.z;
    if (vu && Math.hypot(vu.x - x0, vu.z - z0) < PAS_M) return;
    vu = { x: x0, z: z0 };
    COURONNES.forEach(({ mailleM, deM, aM, largeurM, hauteurM }, k) => {
      const maillage = maillages[k], m = maillage.instanceMatrix.array, colonnes = maillage.geometry.getAttribute('colonne'), portee = aM + PAS_M, pres = Math.max(0, deM - PAS_M);
      let n = 0;
      for (let j = Math.ceil((z0 - portee) / mailleM); j * mailleM < z0 + portee; j++) for (let i = Math.ceil((x0 - portee) / mailleM); i * mailleM < x0 + portee; i++) {
        const x = (i + hasard(i, j, 5) - 0.5) * mailleM, z = (j + hasard(i, j, 6) - 0.5) * mailleM, d = Math.hypot(x - x0, z - z0);
        if (d > portee || d < pres || n >= maillage.instanceMatrix.count) continue;
        const t = texelDe(x, z), touffe = touffeAu(natures[champ.rangs[t]], { x, z, bordM: champ.bords[t], murM: champ.distances[t], sort: hasard(i, j, 7), usure: champ.usures[t] });
        if (!touffe) continue;
        const { plante, taille } = touffe, cap = 2 * Math.PI * hasard(i, j, 8), l = largeurM * (0.75 + 0.5 * hasard(i, j, 9)) * Math.min(1, 0.2 + 0.95 * taille), h = hauteurM * taille * HAUTEURS[plante], [cs, sn] = [l * Math.cos(cap), l * Math.sin(cap)];
        m.set([cs, 0, -sn, 0, 0, h, 0, 0, sn, 0, cs, 0, x - origine.x, altitude(x, z) - 0.03, z - origine.z, 1], 16 * n);
        colonnes.setX(n, PLANTES.indexOf(plante));
        const sec = nuance(x, z, 33, 11);
        maillage.setColorAt(n, teinte.setRGB(0.76 + 0.34 * sec, 0.9 + 0.14 * sec, 0.72 + 0.1 * sec));
        n++;
      }
      maillage.count = n;
      maillage.instanceMatrix.needsUpdate = colonnes.needsUpdate = maillage.instanceColor!.needsUpdate = true;
    });
    repandre(x0, z0);
  };
  return { maillages: [...maillages, cailloux], semer };
}
