/** Le lierre des façades, dessiné sur un canevas qui se répète. */
import { CanvasTexture, DoubleSide, MeshLambertMaterial, RepeatWrapping, SRGBColorSpace } from 'three';

/** Un tirage de Lehmer, de graine `graine`. */
export function tirage(graine: number): () => number {
  return () => (graine = (graine * 16807) % 2147483647) / 2147483647;
}

/** Le côté (px) du canevas du lierre, et ses feuilles, des plus sombres au fond aux plus claires devant. */
const COTE = 512, FEUILLES = 1500;
/** Une feuille de lierre, sa queue en bas : ses cinq lobes, à droite de sa nervure. */
const LOBES = [[0, 0.2], [0.3, 0.42], [0.62, 0.3], [0.5, 0], [0.86, -0.34], [0.4, -0.42], [0, -1.05]] as const;

/** La matière du lierre : des feuilles à cinq lobes qui se recouvrent, découpées à l'alpha. */
export function lierre(): MeshLambertMaterial {
  const surface = document.createElement('canvas');
  surface.width = surface.height = COTE;
  const c = surface.getContext('2d')!, rand = tirage(151);
  c.lineJoin = 'round';
  for (let i = 0; i < FEUILLES; i++) {
    const [x, y] = [rand() * COTE, rand() * COTE], r = 9 + 7 * rand(), angle = Math.PI + (rand() - 0.5) * 1.9, fond = i / FEUILLES;
    const [teinte, vif, clair] = [92 + 26 * rand(), 24 + 14 * rand(), 8 + 15 * fond + 6 * rand()];
    for (const dx of [-COTE, 0, COTE]) for (const dy of [-COTE, 0, COTE]) {
      if (x + dx < -r * 2 || x + dx > COTE + r * 2 || y + dy < -r * 2 || y + dy > COTE + r * 2) continue;
      c.save();
      c.translate(x + dx, y + dy);
      c.rotate(angle);
      c.beginPath();
      for (const s of [1, -1]) for (const [u, v] of s > 0 ? LOBES : [...LOBES].reverse()) c.lineTo(s * u * r, v * r);
      c.closePath();
      c.fillStyle = `hsl(${teinte} ${vif}% ${clair}%)`;
      c.fill();
      c.strokeStyle = `hsl(${teinte} ${vif}% ${clair * 0.55}%)`;
      c.lineWidth = 1;
      c.stroke();
      c.beginPath();
      c.moveTo(0, 0.2 * r);
      c.lineTo(0, -0.8 * r);
      for (const s of [-1, 1]) { c.moveTo(0, 0.05 * r); c.lineTo(s * 0.6 * r, -0.24 * r); }
      c.strokeStyle = `hsl(${teinte - 14} ${vif}% ${clair + 13}%)`;
      c.lineWidth = 0.8;
      c.stroke();
      c.restore();
    }
  }
  const map = new CanvasTexture(surface);
  map.colorSpace = SRGBColorSpace;
  map.wrapS = map.wrapT = RepeatWrapping;
  return new MeshLambertMaterial({ map, side: DoubleSide, vertexColors: true, alphaTest: 0.43 });
}
