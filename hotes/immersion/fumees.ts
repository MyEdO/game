/**
 * Les fumées des souches, port de `city.js` (`smoke`, l. 7798-7830 ; choix des sources, l. 7955-8003 ; animation,
 * l. 8125-8137) : cinq sprites par souche retenue, les quatorze souches les plus proches de l'œil, revues quand l'œil
 * s'est éloigné de plus de 5,2 m du point du dernier choix.
 */
import { CanvasTexture, type Scene, Sprite, SpriteMaterial } from 'three';
import type { PointDeBati } from '../../src/noyau/index';

/** Le nombre de souches qui fument et de sprites par souche, et l'éloignement (m) qui refait le choix (`city.js`). */
const SOURCES = 14;
const PAR_SOURCE = 5;
const RECHOIX_M = 5.2;

/** La texture du panache : un dégradé radial aux bords décomposés en filaments (`smokeCanvas`, `city.js`). */
function texture(): CanvasTexture {
  const toile = document.createElement('canvas');
  toile.width = toile.height = 64;
  const ctx = toile.getContext('2d', { willReadFrequently: true })!;
  const grad = ctx.createRadialGradient(32, 32, 1, 32, 32, 32);
  grad.addColorStop(0, '#aca79d60');
  grad.addColorStop(0.38, '#bab6ad49');
  grad.addColorStop(1, '#e1dbd100');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  const ink = ctx.getImageData(0, 0, 64, 64);
  for (let i = 0; i < 4096; i++) {
    const u = i % 64, v = Math.floor(i / 64);
    ink.data[i * 4 + 3] *= 0.84 + 0.26 * Math.sin(u * 0.46 + Math.cos(v * 0.63)) + 0.17 * Math.cos(0.31 * v + 0.42 * u) + 0.2 * Math.sin(1.3 * u - 0.26 * v);
  }
  ctx.putImageData(ink, 0, 0);
  return new CanvasTexture(toile);
}

/** Pose dans `scene` les fumées des souches `chimney` (repère du relevé), la scène décalée de `origine` ; rend
 *  `animer(t, x, z)`, qui place les sprites à l'instant `t` (s), l'œil au point `x`, `z` de la scène, ou `null` s'il
 *  n'y a aucune souche. */
export function fumees(scene: Scene, chimney: readonly PointDeBati[], origine: { x: number; z: number }): ((t: number, x: number, z: number) => void) | null {
  if (!chimney.length) return null;
  const map = texture();
  const smoke = Array.from({ length: Math.min(SOURCES, chimney.length) * PAR_SOURCE }, () => {
    const s = new Sprite(new SpriteMaterial({ map, transparent: true, opacity: 0.22, depthWrite: false }));
    scene.add(s);
    return s;
  });
  let sources: readonly PointDeBati[] = [];
  let sx = -999, sz = -999;
  return (t, x, z) => {
    const px = x + origine.x, pz = z + origine.z;
    if (Math.hypot(px - sx, pz - sz) > RECHOIX_M) {
      sx = px;
      sz = pz;
      sources = chimney.map((p) => [p, Math.hypot(p[0] - px, p[2] - pz)] as const).sort((a, b) => a[1] - b[1]).slice(0, SOURCES).map((k) => k[0]);
    }
    smoke.forEach((s, i) => {
      const [X, Y, Z] = sources[Math.floor(i / PAR_SOURCE)];
      const v = (t * (0.135 + 0.028 * Math.sin(X * 3.1)) + i * 0.2 + 0.46 + 0.45 * Math.sin(Z)) % 1;
      s.position.set(X - origine.x + v * v * 4, Y + v * 7, Z - origine.z + Math.sin(t * 0.7 + i) * 0.3 * v);
      s.scale.set(0.42 + v * 4.78, 1.81 + v * 5.31, 1);
      s.material.rotation = -0.31 * v + Math.sin(t * 0.44 + i) * 0.14;
      s.material.opacity = (0.177 + 0.061 * Math.sin(Z)) * (1 - v);
    });
  };
}
