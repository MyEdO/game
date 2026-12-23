/**
 * L'écran que jsdom ne connaît pas, pour une suite qui pose des effets du kit : la préférence de mouvement réduit
 * (`matchMedia`), une toile dont le contexte ne peint rien, des animations du DOM vides et le défilement
 * d'un élément (`scrollTo`).
 */
import { afterAll, beforeAll, beforeEach, vi } from 'vitest';

/** Pose cet écran autour de la suite qui l'appelle, et le retire après elle avec ce qu'elle laisse au document : un écran
 *  de combat resté posé tiendrait la main (`combatOuvert`) dans la suite que le même worker joue ensuite. */
export function poserLEcranDeJsdom(): void {
  const proto = Element.prototype as unknown as Record<string, unknown>;
  beforeAll(() => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    proto.getAnimations = () => [];
    proto.animate = () => ({});
    proto.scrollTo = function (this: Element, vers?: ScrollToOptions | number) {
      if (typeof vers === 'object') Object.assign(this, { scrollLeft: vers.left, scrollTop: vers.top });
      this.dispatchEvent(new Event('scroll'));
    };
  });
  afterAll(() => {
    document.body.replaceChildren();
    vi.unstubAllGlobals();
    delete proto.getAnimations;
    delete proto.animate;
    delete proto.scrollTo;
  });
  beforeEach(() => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(new Proxy({}, { get: () => () => {} }) as never);
  });
}
