/**
 * Le lierre et l'ombre au pied du bâti du prototype d'Ubersreik (`garden.js`), dessinés sur un canevas : `foliage(false)`
 * et `footings`.
 */
import { Box2, CanvasTexture, DoubleSide, MeshLambertMaterial, SRGBColorSpace, Vector2, Vector3, type MeshStandardMaterial } from 'three';

/** Le tirage de `randomSource` du prototype : Lehmer, graine `graine`. */
function tirage(graine: number): () => number {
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

/** L'ombre au pied du bâti sur le pavé `pave`, `footings` du prototype : chaque contour de `contours` (mètres du repère
 *  du relevé) assombri en six couches élargies sur un canevas `shade` de 2048 px, centré à 45 m près (pas de 90 m) sur
 *  leur étendue et large de 1 280 m, ou de quoi la border de 50 m, que le pavé lit sous son `footing` (branche `street`
 *  de `patina`) et dont il atténue sa lumière sortante. */
export function ombreDesFondations(contours: readonly (readonly { x: number; z: number }[])[], pave: MeshStandardMaterial): void {
  const c = document.createElement('canvas');
  c.width = c.height = 2048;
  const pinceau = c.getContext('2d')!;
  pinceau.fillStyle = '#fff';
  pinceau.fillRect(0, 0, 2048, 2048);
  const etendue = new Box2().setFromPoints(contours.flatMap((contour) => contour.map(({ x, z }) => new Vector2(x, z))));
  const { x: largeur, y: profondeur } = etendue.getSize(new Vector2());
  const cote = Math.max(1280, largeur + 100, profondeur + 100);
  const coin = etendue.getCenter(new Vector2()).subScalar(cote / 2).divideScalar(90).round().multiplyScalar(90);
  pinceau.scale(2048 / cote, 2048 / cote);
  pinceau.translate(-coin.x, -coin.y);
  for (const contour of contours) {
    for (let i = 5; i >= 0; i--) {
      const ecart = i * 0.43;
      pinceau.fillStyle = 'rgba(0,0,0,' + (0.34 - i * 0.062) + ')';
      pinceau.beginPath();
      for (const { x, z } of contour) pinceau.lineTo(x, z);
      pinceau.closePath();
      pinceau.fill();
      pinceau.lineWidth = Math.max(0.15, ecart * 1.1);
      pinceau.strokeStyle = pinceau.fillStyle;
      pinceau.stroke();
    }
  }
  const ombre = new CanvasTexture(c);
  ombre.flipY = false;
  const compiler = pave.onBeforeCompile;
  pave.onBeforeCompile = (s, rendu) => {
    compiler(s, rendu);
    s.uniforms.shade = { value: ombre };
    s.uniforms.cadre = { value: new Vector3(coin.x, coin.y, cote) };
    s.fragmentShader = 'uniform sampler2D shade;uniform vec3 cadre;\n' + s.fragmentShader.replace('#include <opaque_fragment>', `

    outgoingLight*=mix(.35,1.10,footing);
    #include <opaque_fragment>`);
  };
}
