/** Le lierre du prototype d'Ubersreik (`garden.js`), dessiné sur un canevas : `foliage(false)`. */
import { CanvasTexture, DoubleSide, MeshLambertMaterial, SRGBColorSpace } from 'three';

/** Le tirage de `randomSource` du prototype : Lehmer, graine `graine`. */
export function tirage(graine: number): () => number {
  return () => (graine = (graine * 16807) % 2147483647) / 2147483647;
}

/** La matière du lierre, `foliage(false)` du prototype : quatre branches feuillues tirées à la graine 151 sur un canevas
 *  de 512 px, découpées à l'alpha 0,43. */
export function lierre(): MeshLambertMaterial {
  const surface = document.createElement('canvas');
  surface.width = surface.height = 512;
  const c = surface.getContext('2d')!;
  const rand = tirage(151);
  const feuille = (x: number, y: number, r: number, clarte: number) => {
    const angle = rand() * 6.28;
    c.save();
    c.translate(x, y);
    c.rotate(angle);
    c.beginPath();
    c.moveTo(-r * 0.76, 0);
    c.quadraticCurveTo(-0.25 * r, r, 1.12 * r, 0.1 * r);
    c.quadraticCurveTo(-0.25 * r, -r, -r * 0.76, 0);
    c.fillStyle = 'hsl(' + Math.floor(58 + rand() * 39) + ' ' + (21 + rand() * 26) + '% ' + clarte + '%)';
    c.fill();
    c.restore();
  };
  const branche = (x: number, y: number, a: number, l: number, rang: number) => {
    const X = x + l * Math.cos(a);
    const Y = y + l * Math.sin(a);
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(X, Y);
    c.strokeStyle = '#4a3b24';
    c.lineWidth = rang * 1.03;
    c.stroke();
    if (rang > 0) for (const j of [-1, 1]) branche(X, Y, a + j * (0.24 + rand() * 0.71), l * (0.58 + rand() * 0.34), rang - 1);
    if (rang <= 2) {
      const n = 13;
      for (let i = 0; i < n; i++) {
        const angle = rand() * 6.283;
        const r = rand() * 49;
        feuille(X + Math.cos(angle) * r, Y + Math.sin(angle) * r, 7 + rand() * 10, 14 + rand() * 26 + (i / n) * 9);
      }
    }
  };
  for (let k = 0; k < 4; k++) branche(190 + rand() * 132, 510, -1.57 + (rand() - 0.5) * 1.04, 53 + rand() * 71, 4);
  const map = new CanvasTexture(surface);
  map.colorSpace = SRGBColorSpace;
  return new MeshLambertMaterial({ map, side: DoubleSide, vertexColors: true, alphaTest: 0.43 });
}
