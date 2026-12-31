/**
 * Les fumées des souches : les bouffées de chaque souche retenue, les plus proches de l'œil, revues quand l'œil s'éloigne
 * du point du dernier choix. Une bouffée naît dense et sombre à la bouche, s'enroule, s'élargit et se défait au vent.
 */
import { CanvasTexture, type Scene, Sprite, SpriteMaterial, SRGBColorSpace } from 'three';
import type { PointDeBati } from '../../src/noyau/index';

/** Le nombre de souches qui fument et de bouffées par souche, et l'éloignement (m) qui refait le choix. */
const SOURCES = 14;
const PAR_SOURCE = 9;
const RECHOIX_M = 5.2;

const COTE_PX = 128;

/** Une bouffée : une boule que le bruit creuse en volutes, plus claire au-dessus. */
function texture(): CanvasTexture {
  const toile = document.createElement('canvas');
  toile.width = toile.height = COTE_PX;
  const ctx = toile.getContext('2d')!, encre = ctx.createImageData(COTE_PX, COTE_PX);
  const hasard = (x: number, y: number) => { const v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return v - Math.floor(v); };
  const lisse = (t: number) => t * t * (3 - 2 * t);
  const bruit = (x: number, y: number) => {
    const i = Math.floor(x), j = Math.floor(y), u = lisse(x - i), v = lisse(y - j);
    return (hasard(i, j) * (1 - u) + hasard(i + 1, j) * u) * (1 - v) + (hasard(i, j + 1) * (1 - u) + hasard(i + 1, j + 1) * u) * v;
  };
  const volutes = (x: number, y: number) => bruit(x * 4, y * 4) * 0.5 + bruit(x * 9, y * 9) * 0.3 + bruit(x * 19, y * 19) * 0.2;
  for (let k = 0; k < COTE_PX * COTE_PX; k++) {
    const x = (k % COTE_PX) / COTE_PX, y = Math.floor(k / COTE_PX) / COTE_PX, creux = volutes(x, y);
    const dedans = Math.max(0, 1 - Math.hypot(x - 0.5, y - 0.5) * 2 - (creux - 0.45) * 0.9), jour = 0.62 + 0.3 * (0.5 - y) + 0.5 * (volutes(x, y - 0.03) - creux) + 0.25 * creux;
    encre.data.set([150 * jour, 146 * jour, 140 * jour, 255 * lisse(Math.min(1, dedans * 1.7))], k * 4);
  }
  ctx.putImageData(encre, 0, 0);
  const map = new CanvasTexture(toile);
  map.colorSpace = SRGBColorSpace;
  return map;
}

/** Pose dans `scene` les fumées des souches `chimney` (repère du relevé), la scène décalée de `origine` ; rend
 *  `animer(t, x, z, nuit)`, qui place les bouffées à l'instant `t` (s), l'œil au point `x`, `z` de la scène, plus sombres la `nuit` (de 0 à 1), ou `null` s'il
 *  n'y a aucune souche. */
export function fumees(scene: Scene, chimney: readonly PointDeBati[], origine: { x: number; z: number }): ((t: number, x: number, z: number, nuit: number) => void) | null {
  if (!chimney.length) return null;
  const map = texture();
  const smoke = Array.from({ length: Math.min(SOURCES, chimney.length) * PAR_SOURCE }, () => {
    const s = new Sprite(new SpriteMaterial({ map, transparent: true, opacity: 0.22, depthWrite: false }));
    scene.add(s);
    return s;
  });
  let sources: readonly PointDeBati[] = [];
  let sx = -999, sz = -999;
  return (t, x, z, nuit) => {
    const px = x + origine.x, pz = z + origine.z;
    if (Math.hypot(px - sx, pz - sz) > RECHOIX_M) {
      sx = px;
      sz = pz;
      sources = chimney.map((p) => [p, Math.hypot(p[0] - px, p[2] - pz)] as const).sort((a, b) => a[1] - b[1]).slice(0, SOURCES).map((k) => k[0]);
    }
    smoke.forEach((s, i) => {
      const [X, Y, Z] = sources[Math.floor(i / PAR_SOURCE)];
      const v = (t * (0.075 + 0.015 * Math.sin(X * 3.1)) + (i % PAR_SOURCE) / PAR_SOURCE + 0.46 + 0.45 * Math.sin(Z)) % 1, cote = 0.75 + 4.6 * v ** 0.8;
      s.position.set(X - origine.x + v ** 1.6 * 6.5, Y + 0.25 + v ** 0.85 * 7.5, Z - origine.z + Math.sin(t * 0.5 + i) * 0.45 * v);
      s.scale.set(cote, cote, 1);
      s.material.color.setScalar(1 - 0.86 * nuit);
      s.material.rotation = i * 1.9 + v * (i % 2 ? 1.1 : -1.1);
      s.material.opacity = (0.5 + 0.12 * Math.sin(Z)) * Math.min(1, v * 9) * (1 - v) ** 1.3;
    });
  };
}
