/**
 * Le pointeur sur le plateau de l'éditeur des pions (`editeurDuPlateau.ts`) sous jsdom, qui ne met rien en page : la
 * matrice d'écran du sol du plateau, posée en une translation connue, le point du navigateur (`DOMPoint`) qui s'y
 * transforme, et la capture d'un pointeur que jsdom refuse à un événement fabriqué ; un geste du pointeur au point du plateau visé, et le centre d'une case. MyEdO/game#6548, MyEdO/game#6549
 */
import { afterAll, beforeAll, vi } from 'vitest';
import { tileCenter, type Dims } from '../../src/geometry/iso';

/** Le décalage de l'écran au plateau : la matrice d'écran du sol du plateau, inversée, le translate de tant. */
const [DX, DY] = [-300, 120];
class PointDeTest {
  constructor(readonly x: number, readonly y: number) {}
  matrixTransform(m: { a: number; b: number; c: number; d: number; e: number; f: number }) {
    return new PointDeTest(m.a * this.x + m.c * this.y + m.e, m.b * this.x + m.d * this.y + m.f);
  }
}

/** Pose la matrice d'écran et le point du navigateur autour de la suite qui l'appelle, et les retire après elle. */
export function poserLePointeurDeJsdom(): void {
  const { setPointerCapture } = Element.prototype;
  beforeAll(() => {
    vi.stubGlobal('DOMPoint', PointDeTest);
    (SVGElement.prototype as unknown as { getScreenCTM: () => unknown }).getScreenCTM = () => ({ inverse: () => ({ a: 1, b: 0, c: 0, d: 1, e: DX, f: DY }) });
    Element.prototype.setPointerCapture = () => {};
  });
  afterAll(() => {
    vi.unstubAllGlobals();
    delete (SVGElement.prototype as unknown as { getScreenCTM?: unknown }).getScreenCTM;
    Element.prototype.setPointerCapture = setPointerCapture;
  });
}

/** Le pointeur `type` sur `cible` au point (px, py) du plateau, `buttons` tenus. */
export const pointer = (type: string, cible: Element, [px, py]: readonly [number, number], buttons = 1): boolean =>
  cible.dispatchEvent(new MouseEvent(type, { bubbles: true, button: 0, buttons, clientX: px - DX, clientY: py - DY }));

/** Le centre de la case (x, y) d'un plateau de dimensions `dims`. */
export const centre = (x: number, y: number, dims: Dims): [number, number] => {
  const c = tileCenter(x, y, dims);
  return [c.cx, c.cy];
};
