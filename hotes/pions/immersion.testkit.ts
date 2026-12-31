/** La page d'une immersion sous jsdom : WebGL, la toile, les images et les fichiers servis sont doublés, tout le reste est le
 *  code du jeu. */
import { afterEach, beforeEach, vi } from 'vitest';
import * as immersion from '../immersion/immersion';

/** Un contexte WebGL 2 qui accepte tout et ne dessine rien : chaque constante y vaut son nom. */
const gl: object = new Proxy({
  getParameter: (nom: string) => nom === 'VERSION' ? 'WebGL 2.0' : /BOX|VIEWPORT/.test(nom) ? [0, 0, 1, 1] : 4096,
  getContextAttributes: () => ({}),
  getShaderPrecisionFormat: () => ({ precision: 23, rangeMin: 127, rangeMax: 127 }),
  getProgramParameter: (_: object, nom: string) => nom === 'LINK_STATUS' || 0,
  getProgramInfoLog: () => '',
  getShaderInfoLog: () => '',
  checkFramebufferStatus: () => 'FRAMEBUFFER_COMPLETE',
} as Record<string | symbol, unknown>, {
  get: (connus, nom) => connus[nom] ?? (/^[A-Z0-9_]+$/.test(String(nom)) ? nom : /^create|^getUniformLocation/.test(String(nom)) ? () => ({}) : () => null),
});
const toile: object = new Proxy({}, {
  get: (_, geste) => (...a: number[]) => /^(get|create)ImageData$/.test(String(geste)) ? { data: new Uint8ClampedArray(a[a.length - 2] * a[a.length - 1] * 4) } : toile,
  set: () => true,
});

/** La liste des villes servies où le relevé d'Ubersreik porte la rue du nᵒ 48. */
export const RUE_SERVIE = { 'vues/villes.json': JSON.stringify({ 'rue-du-48': { base: 'villes/ubersreik', label: 'Ubersreik', releve: true, document: 'ubersreik' } }) };

/** Pose cette page autour de chaque test de la suite qui l'appelle ; `servir` donne ses fichiers, tout autre absent, `image`
 *  joue l'image suivante. */
export function poserLaPageDeLImmersion() {
  const suivantes = new Map<number, FrameRequestCallback>();
  let rang = 0;
  beforeEach(() => {
    vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
    vi.stubGlobal('Request', class { constructor(readonly url: string) {} });
    vi.stubGlobal('requestAnimationFrame', (suite: FrameRequestCallback) => { suivantes.set(++rang, suite); return rang; });
    vi.stubGlobal('cancelAnimationFrame', (ecartee: number) => suivantes.delete(ecartee));
    Object.assign(document, { fonts: { load: async () => [] } });
    vi.spyOn(HTMLImageElement.prototype, 'src', 'set').mockImplementation(function (this: HTMLImageElement) {
      queueMicrotask(() => this.dispatchEvent(new Event('load')));
    });
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(((genre: string) => genre === '2d' ? toile : gl) as never);
    vi.spyOn(console, 'warn').mockImplementation(() => {});
  });
  afterEach(() => {
    suivantes.clear();
    vi.unstubAllGlobals();
    document.body.replaceChildren();
  });
  return {
    servir(fichiers: Record<string, string | Uint8Array<ArrayBuffer>>) {
      const servis: Record<string, string | Uint8Array<ArrayBuffer>> = { 'textures/provenance.json': '{}', 'modeles/listage.json': '{"manifestes":{}}', ...fichiers };
      vi.stubGlobal('fetch', async (demande: string | { url: string }) => {
        const chemin = typeof demande === 'string' ? demande : demande.url;
        return new Response(servis[chemin], { status: chemin in servis ? 200 : 404 });
      });
    },
    image(instant: number) {
      const dues = [...suivantes.values()];
      suivantes.clear();
      for (const due of dues) due(instant);
    },
  };
}

/** Les immersions montées depuis le début de chaque test de la suite qui l'appelle, dans l'ordre. */
export function suivreLesMontees() {
  const montees: immersion.ImmersionMontee[] = [];
  beforeEach(() => {
    montees.length = 0;
    const { monterLImmersion } = immersion;
    vi.spyOn(immersion, 'monterLImmersion').mockImplementation(async (...a) => {
      const montee = await monterLImmersion(...a);
      montees.push(montee);
      return montee;
    });
  });
  return montees;
}
