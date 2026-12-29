/** `streetFront` et `oriel` du POC : l'étage d'une façade sur la rue, selon le genre de la maison. */
import type { AtelierDeBati, PointDeBati } from '../atelier';
import { F, G, N, type Plan, W } from '../lot';
import { canvasRoof } from './toiles';

export function oriel(atelier: AtelierDeBati, x: number, y: number, span: number, paint: number) {
  const { face, box } = atelier;
  const w = span * 0.5, t = w * 0.63;
  const plan: Plan[] = [[-w, 0.14], [-t, 0.78], [t, 0.78], [w, 0.14]];
  function band(lo: number, hi: number, mat: string, colour: number, out = 0) {
    for (let i = 0; i < 3; i++) {
      const p = (j: number, h: number): PointDeBati => [x + plan[j][0] * (1 + out), y + h, plan[j][1] + out];
      face(mat, colour, [p(i, lo), p(i + 1, lo), p(i + 1, hi), p(i, hi)], 0.62, 0.76);
    }
  }
  band(-0.1, 0.12, 'oak', 0x60432f, 0.048);
  band(0.12, 0.42, 'lime', paint);
  band(0.42, 1.58, 'lattice', 0x8e795a);
  band(1.58, 1.76, 'oak', W, 0.042);
  band(0.39, 0.49, 'oak', 0x876142, 0.045);
  for (const [u, v] of plan) box(x + u, y + 0.87, v, 0.093, 1.69, 0.097, 'oak', W);
  for (const s of [-1, 1]) {
    box(x + s * t * 0.34, y + 1.04, 0.8, 0.047, 1.17, 0.064, 'oak', W);
    box(x + s * t, y - 0.14, 0.355, 0.175, 0.21, 0.804, 'oak', 0x835837);
    box(x + s * t, y - 0.34, 0.28, 0.147, 0.31, 0.52, 'oak', W);
    box(x + s * t, y - 0.53, 0.19, 0.121, 0.22, 0.38, 'oak', W);
  }
  box(x, y + 1.27, 0.8, t * 2, 0.056, 0.073, 'oak', W);
  face('roof', 0x4a514f, [[x - w - 0.16, y + 1.71, 0.94], [x + w + 0.16, y + 1.71, 0.94], [x + w + 0.16, y + 2.21, 0], [x - w - 0.16, y + 2.21, 0]], 1, 0.5);
  box(x, y + 1.7, 0.91, span + 0.27, 0.12, 0.17, 'oak', 0x795335);
}

export function streetFront(atelier: AtelierDeBati, type: string, len: number, story: number, h: number, seed: number, etageEnRetrait = false) {
  const { face, box, cyl } = atelier;
  if (len < 5 || h < 5.1) return;
  if (type === 'marchand' || type === 'place') {
    if (seed % 3 === 0) oriel(atelier, -0.15 * len, story + 0.16, Math.min(3.21, len * 0.39), seed % 2 ? 0xa57442 : 0x833e28);
  } else if (type === 'villas' && len > 6) {
    const w = Math.min(len * 0.73, 5.6);
    box(0, story + 0.19, 0.48, w, 0.196, 1.12, 'stone', 0xd1c1a8);
    for (const y of [0.31, 1.12, 1.19]) box(0, story + y, 0.98, w, 0.054, 0.064, 'flat', N);
    const n = Math.round(w / 0.24);
    for (let k = 0; k <= n; k++) {
      const x = w * (k / n - 0.5);
      box(x, story + 0.74, 0.98, 0.038, 1, 0.038, 'flat', N);
      if (k % 2 === 0) cyl(x, story + 1.17, 0.98, 0.061, 0.14, 'flat', G, 0.008, 6);
    }
    for (const s of [-1, 1]) {
      box((s * w) / 2, story + 1.16, 0.54, 0.07, 0.07, 1, 'flat', N);
      box(s * w * 0.36, story - 0.04, 0.32, 0.38, 0.35, 0.72, 'brick', F);
    }
  } else if (type === 'dawi') {
    const y = etageEnRetrait ? story - 0.22 : story + 0.17;
    const ancrage = etageEnRetrait ? 0.06 : 0;
    for (const s of [-1, 1]) {
      const x = s * (len / 2 - 0.28);
      box(x, y * 0.49, 0.26 - ancrage, 0.38, y, 0.43 + 2 * ancrage, 'stone', 0x8c8275);
      for (let i = 0; i < 3; i++) box(x - s * i * 0.11, y - (etageEnRetrait ? 0.44 : 0.46) + i * 0.18, 0.24, 0.46 + i * 0.23, 0.176, 0.52, 'brick', 0x948878);
      for (const j of [0.48, y - 0.62]) box(x, j, 0.279, 0.48, 0.083, 0.46, 'flat', 0xab793b);
    }
    box(0, y + 0.11, 0.23 - ancrage, len, 0.21, 0.45 + 2 * ancrage, 'oak', 0x5d4834);
    const z = etageEnRetrait ? 0.456 : 0.468;
    for (let x = -len / 2 + 0.34; x < len / 2 - 0.32; x += 0.64)
      face('flat', 0xac7b42, [[x - 0.117, y + 0.11, z], [x, y + 0.199, z], [x + 0.117, y + 0.11, z], [x, y + 0.022, z]]);
  } else if (type === 'quais') {
    for (const x of [-0.38, 0.38]) {
      box(x * len, h * 0.5, 0.135, 0.21, h, 0.39, 'oak', 0x634831);
      for (let i = 0; i < 3; i++) box(x * len, 0.46 + i * 0.21, 0.156, 0.23, 0.093, 0.438, 'flat', 0x493d32);
    }
    for (const k of [-1, 1]) box(k * 0.65, story + 1.21, 0.19, 1.27, 2.2, 0.19, 'oak', k < 0 ? 0x62412d : 0x725440);
    for (const y of [0.45, 2]) box(0, story + y, 0.32, 2.74, 0.117, 0.13, 'flat', N);
    box(0, story + 0.13, 0.34, 3.01, 0.22, 0.89, 'oak', W);
  } else if (type === 'artisan' && seed % 3 === 1) {
    canvasRoof(atelier, -len * 0.18, story - 0.15, 0.19, Math.min(3.42, len * 0.54), 0.49, 1.35, 5, seed % 2 ? 0x54604c : 0x895543);
    for (const s of [-1, 1]) box(-len * 0.18 + s * Math.min(1.57, len * 0.245), story - 0.68, 0.83, 0.079, 0.119, 1.54, 'oak', W);
  } else if (type === 'taudis') {
    for (let j = 0; j < 4; j++) {
      const x = -len * 0.32 + j * 0.67, y = story + 1.04 + 0.09 * Math.sin(j * 8 + seed);
      face('lime', [0xbba68c, 0x714939, 0x5b6258, 0x867b64][j], [[x, y - 0.86, 1.04], [x + 0.54, y - 0.81, 1.07], [x + 0.57, y, 0.97], [x, y, 0.97]], 0.46, 0.39);
    }
  }
}
