/** Le lierre des façades, dessiné sur un canevas qui se répète. */
import { CanvasTexture, DoubleSide, MeshLambertMaterial, RepeatWrapping, SRGBColorSpace } from 'three';

/** Un tirage de Lehmer, de graine `graine`. */
export function tirage(graine: number): () => number {
  return () => (graine = (graine * 16807) % 2147483647) / 2147483647;
}

/** Le côté (px) du canevas du lierre, à quatre rameaux touffus, et les feuilles de chacun, des plus sombres au fond aux plus claires devant. */
const COTE = 1024, FEUILLES = 430;
/** Une feuille de lierre, sa queue en bas : ses cinq lobes, à droite de sa nervure. */
const LOBES = [[0, 0.2], [0.3, 0.42], [0.62, 0.3], [0.5, 0], [0.86, -0.34], [0.4, -0.42], [0, -1.05]] as const;

/** La matière du lierre : quatre rameaux de feuilles à cinq lobes qui se recouvrent, découpés à l'alpha feuille par feuille. */
export function lierre(): MeshLambertMaterial {
  const surface = document.createElement('canvas');
  surface.width = surface.height = COTE;
  const c = surface.getContext('2d')!, rand = tirage(151), rameau = COTE / 2;
  c.lineJoin = 'round';
  for (let k = 0; k < 4; k++) {
    const [ox, oy] = [(0.5 + (k % 2)) * rameau, (0.5 + Math.floor(k / 2)) * rameau], ondes = [rand() * 6.3, rand() * 6.3];
    for (let i = 0; i < FEUILLES; i++) {
      const fond = i / FEUILLES, cap = 2 * Math.PI * rand(), r = 17 + 13 * rand(), porte = 0.8 + 0.12 * Math.sin(3 * cap + ondes[0]) + 0.08 * Math.sin(7 * cap + ondes[1]);
      const loin = Math.sqrt(rand()) * porte * (rameau / 2 - 1.3 * r);
      const [teinte, vif, clair] = [80 + 30 * rand(), 26 + 16 * rand(), 9 + 19 * fond + 8 * rand()];
      c.save();
      c.translate(ox + loin * Math.cos(cap), oy + loin * Math.sin(cap));
      c.rotate(Math.PI + (rand() - 0.5) * 1.9);
      for (const s of [1, -1]) {
        c.beginPath();
        for (const [u, v] of LOBES) c.lineTo(s * u * r, v * r);
        c.closePath();
        c.fillStyle = `hsl(${teinte} ${vif}% ${clair * (s > 0 ? 1.12 : 0.84)}%)`;
        c.fill();
        c.strokeStyle = `hsl(${teinte} ${vif}% ${clair * 0.5}%)`;
        c.lineWidth = 1.2;
        c.stroke();
      }
      c.beginPath();
      c.moveTo(0, 0.2 * r);
      c.lineTo(0, -0.85 * r);
      for (const s of [-1, 1]) for (const [u, v] of [[0.62, -0.24], [0.5, 0.2]]) { c.moveTo(0, 0.05 * r); c.lineTo(s * u * r, v * r); }
      c.strokeStyle = `hsl(${teinte - 14} ${vif}% ${clair + 15}%)`;
      c.lineWidth = 1.1;
      c.stroke();
      c.restore();
    }
  }
  const map = new CanvasTexture(surface);
  map.colorSpace = SRGBColorSpace;
  map.wrapS = map.wrapT = RepeatWrapping;
  map.anisotropy = 4;
  return new MeshLambertMaterial({ map, side: DoubleSide, vertexColors: true, alphaTest: 0.43 });
}
