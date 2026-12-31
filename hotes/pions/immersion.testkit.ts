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
 *  joue l'image suivante de la boucle. */
export function poserLaPageDeLImmersion() {
  let suivante: FrameRequestCallback = () => {};
  beforeEach(() => {
    vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
    vi.stubGlobal('Request', class { constructor(readonly url: string) {} });
    vi.stubGlobal('requestAnimationFrame', (suite: FrameRequestCallback) => { suivante = suite; return 1; });
    vi.stubGlobal('cancelAnimationFrame', () => {});
    Object.assign(document, { fonts: { load: async () => [] } });
    vi.spyOn(HTMLImageElement.prototype, 'src', 'set').mockImplementation(function (this: HTMLImageElement) {
      queueMicrotask(() => this.dispatchEvent(new Event('load')));
    });
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(((genre: string) => genre === '2d' ? toile : gl) as never);
    vi.spyOn(console, 'warn').mockImplementation(() => {});
  });
  afterEach(() => {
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
    image: (instant: number) => suivante(instant),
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

/** Un modèle GLB de contenu `donnees`, ses points à la suite. */
export function glb(donnees: object, points: Uint8Array<ArrayBuffer>) {
  const contenu = JSON.stringify(donnees);
  const json = new TextEncoder().encode(contenu.padEnd(4 * Math.ceil(contenu.length / 4))), glb = new Uint8Array(28 + json.length + points.length);
  new Uint32Array(glb.buffer, 0, 5).set([0x46546c67, 2, glb.length, json.length, 0x4e4f534a]);
  glb.set(json, 20);
  new Uint32Array(glb.buffer, 20 + json.length, 2).set([points.length, 0x004e4942]);
  glb.set(points, 28 + json.length);
  return glb;
}

/** Un habitant articulé sans maillage, sa marche et son repos de quatre secondes. */
export function habitantArticule() {
  const temps = Array.from({ length: 17 }, (_, i) => i / 4);
  const rotations = (angle: number) => temps.flatMap(() => [Math.sin(angle / 2), 0, 0, Math.cos(angle / 2)]);
  const points = new Uint8Array(new Float32Array([...temps, ...rotations(1.14), ...rotations(0)]).buffer);
  const nodes = [{ name: 'thigh_L', translation: [-0.126, 0.84, 0] }, { name: 'head', translation: [0, 1.5, 0] },
    { name: 'elbow_L' }, { name: 'elbow_R' }, { name: 'ankle_L' }];
  const count = temps.length, taille = count * 4;
  return glb({
    asset: { version: '2.0' }, scene: 0, scenes: [{ name: 'habitant', nodes: nodes.map((_, i) => i) }], nodes,
    animations: ['marche', 'repos'].map((name) => ({
      name, samplers: [{ input: 0, output: 1 }, { input: 0, output: 2 }],
      channels: nodes.map(({ name }, node) => ({ sampler: name.startsWith('elbow') ? 0 : 1, target: { node, path: 'rotation' } })),
    })),
    buffers: [{ byteLength: points.length }], bufferViews: [{ buffer: 0, byteLength: points.length }],
    accessors: [
      { bufferView: 0, componentType: 5126, count, type: 'SCALAR', min: [0], max: [4] },
      ...[taille, taille * 5].map((byteOffset) => ({ bufferView: 0, componentType: 5126, count, type: 'VEC4', byteOffset })),
    ],
  }, points);
}
