/**
 * L'écran que jsdom ne connaît pas, pour une suite qui pose des effets du kit : la préférence de mouvement réduit
 * (`matchMedia`), une toile dont le contexte ne peint rien et des animations du DOM vides.
 */
import { afterAll, beforeAll, beforeEach, vi } from 'vitest';

/** Pose cet écran autour de la suite qui l'appelle, et le retire après elle. */
export function poserLEcranDeJsdom(): void {
  const proto = Element.prototype as unknown as Record<string, unknown>;
  beforeAll(() => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    proto.getAnimations = () => [];
    proto.animate = () => ({});
  });
  afterAll(() => {
    vi.unstubAllGlobals();
    delete proto.getAnimations;
    delete proto.animate;
  });
  beforeEach(() => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(new Proxy({}, { get: () => () => {} }) as never);
  });
}
