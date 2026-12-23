// @vitest-environment jsdom
/** L'arrivée d'un visiteur en ville et ses premiers pas, joués par la visite que montent la carte et la planche
 *  (`ouvrirLaScene`) : seuls WebGL, la toile, les images et les fichiers servis sont doublés. #7142 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ouvrirLaScene } from '../../../hotes/pions/immersion';
import { carreDeLaDistanceAuSegment, dansLeContour } from '../../../src/noyau';
import adresses from '../adresses.json';
import { visites } from '../visites';

const DEPOT = resolve(import.meta.dirname, '../../..');
const lire = (chemin: string) => readFileSync(resolve(DEPOT, chemin), 'utf8');
let vie: AbortController;
let instant = 0;
let image: FrameRequestCallback;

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
  get: (_, geste) => (...a: number[]) => geste === 'getImageData' ? { data: new Uint8ClampedArray(a[2] * a[3] * 4) } : toile,
  set: () => true,
});
const HABITANT = JSON.stringify({
  asset: { version: '2.0' }, scene: 0, scenes: [{ name: 'habitant' }],
  animations: ['marche', 'repos'].map((name) => ({ name, channels: [], samplers: [] })),
});

beforeEach(() => {
  vie = new AbortController();
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
  vi.stubGlobal('Request', class { constructor(readonly url: string) {} });
  vi.stubGlobal('requestAnimationFrame', (suite: FrameRequestCallback) => { image = suite; return 1; });
  vi.stubGlobal('cancelAnimationFrame', () => {});
  Object.assign(document, { fonts: { load: async () => [] } });
  vi.spyOn(HTMLImageElement.prototype, 'src', 'set').mockImplementation(function (this: HTMLImageElement) {
    queueMicrotask(() => this.dispatchEvent(new Event('load')));
  });
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(((genre: string) => genre === '2d' ? toile : gl) as never);
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => {
  vie.abort();
  vi.unstubAllGlobals();
  document.body.replaceChildren();
});

/** Ouvre la visite de la ville dont `fichiers` sont servis, tout autre fichier absent. */
async function visiter(fichiers: Record<string, string>, scenario: string, vue: string, adresse?: string) {
  const servis: Record<string, string> = { 'textures/provenance.json': '{}', 'modeles/listage.json': '{"manifestes":{}}', ...fichiers };
  vi.stubGlobal('fetch', async (demande: string | { url: string }) => {
    const chemin = typeof demande === 'string' ? demande : demande.url;
    return new Response(servis[chemin], { status: chemin in servis ? 200 : 404 });
  });
  const racine = document.createElement('main');
  document.body.append(racine);
  for (const cote of ['clientWidth', 'clientHeight']) vi.spyOn(Element.prototype, cote as 'clientWidth', 'get').mockReturnValue(600);
  const { immersion } = await ouvrirLaScene(racine, { scenario, ville: 'ville', vue, adresse }, 'aucune', false, vie.signal, false);
  const choix = racine.querySelector('select')!;
  const passer = (images: number) => { for (let i = 0; i < images; i++) image(instant += 100); };
  const { position } = immersion.camera;
  return {
    immersion, position, passer,
    rejoindre(id: string) {
      choix.value = 'adresse/' + id;
      choix.dispatchEvent(new Event('change'));
    },
    /** Vrai si l'une des quatre directions fait avancer de plus de 0,3 m. */
    marcher() {
      return ['KeyW', 'KeyS', 'KeyA', 'KeyD'].some((code) => {
        const { x, z } = position;
        document.body.dispatchEvent(new KeyboardEvent('keydown', { code, bubbles: true }));
        passer(4);
        document.body.dispatchEvent(new KeyboardEvent('keyup', { code, bubbles: true }));
        return Math.hypot(position.x - x, position.z - z) > 0.3;
      });
    },
  };
}

describe('Val des Aulnes, une ville à relevé et sans rivière', () => {
  // L'origine du relevé est (-40, 120) ; l'auberge couvre x de -19 à -5 et z de 126 à 140.
  const PLACE = { x: -12, z: 154, lacet: 0, tangage: 0 };
  const lieux = [
    { id: 'place', nom: 'Place', arrivee: PLACE },
    { id: 'auberge', nom: 'Auberge', vue: 'salle', arrivee: { ...PLACE, z: 136 } },
  ];
  const fichiers = {
    'ville/ville.json': lire('src/scenes/villes/val-des-aulnes.json'),
    'ville/adresses.json': JSON.stringify(lieux),
    'ville/panoramas.json': '[{"id":"haut","nom":"Haut"}]',
    'ville/releve/climat.json': '{"minute":720,"cycleSecondes":360,"temps":"sec"}',
    'ville/releve/vehicules.json': '[]',
    'ville/releve/habitants.json': '[]',
    'vues/val-des-aulnes.json': JSON.stringify([
      { nom: 'place', regard: 'immersion', case: { x: 14, y: 17 }, lacet: 0, tangage: 0 },
      { nom: 'salle', regard: 'immersion', case: { x: 14, y: 8 }, lacet: 0, tangage: 0, champDeg: 50 },
    ]),
  };
  const val = (autres: Record<string, string> = {}, adresse?: string) => visiter({ ...fichiers, ...autres }, 'val-des-aulnes', 'place', adresse);
  const habitant = (etape: unknown) => ({
    'ville/releve/habitants.json': JSON.stringify([{ id: 'odo', nom: 'Odo', metier: 'Charron', modele: 'homme', repliques: ['…'], horaires: [{ debut: 0, fin: 1440, tournee: [etape] }] }]),
    'ville/releve/habitants/index.json': '{"modeles":[{"id":"homme","fichier":"homme.glb","hauteur":1.8,"distanceParCycle":1}]}',
    'ville/releve/habitants/homme.glb': HABITANT,
  });

  it.each([
    ['sans eau au relevé', undefined],
    ['à la rivière vide', { river: [], plan: { centre: [0, -2.5, 0], dimensions: [100, 100] } }],
  ])('%s, elle s’ouvre, sans miroir d’eau, et le visiteur y marche', async (_, eau) => {
    const v = await val(eau && { 'ville/releve/eau.json': JSON.stringify(eau) });
    expect(v.immersion.scene.getObjectByName('Eau')).toBeUndefined();
    expect(v.marcher()).toBe(true);
  });

  it('une adresse à vue précise posée dans le bâti arrive dehors, sous le champ de sa vue', async () => {
    const v = await val();
    v.rejoindre('auberge');
    expect(v.position.z + 120, 'au sud du mur de l’auberge').toBeGreaterThan(140);
    expect(v.immersion.camera.fov).toBe(50);
    expect(v.marcher()).toBe(true);
  });

  const ecart = (v: Awaited<ReturnType<typeof val>>) => {
    const { x, z } = v.immersion.scene.getObjectByName('habitant')!.position;
    return Math.hypot(v.position.x - x, v.position.z - z);
  };
  const installer = async (v: Awaited<ReturnType<typeof val>>) => {
    await vi.waitFor(() => { v.passer(1); expect(v.immersion.scene.getObjectByName('habitant')).toBeDefined(); });
    v.passer(1);
  };

  it('l’arrivée s’écarte de l’habitant déjà en place', async () => {
    const v = await val(habitant({ x: PLACE.x, z: PLACE.z, lacet: 0, poste: true }), 'auberge');
    await installer(v);
    v.rejoindre('place');
    expect(ecart(v)).toBeGreaterThan(1.4);
    expect(v.marcher()).toBe(true);
  });

  it('l’habitant qui s’installe après l’arrivée laisse sa place au visiteur', async () => {
    // Sans visiteur, le premier arrêt libre autour de cette étape est à 1,9 m, au cap 0,43 rad.
    const etape = { x: PLACE.x - 1.9 * Math.sin(0.43), z: PLACE.z + 1.9 * Math.cos(0.43) };
    const v = await val(habitant(etape), 'place');
    expect([v.position.x - 40, v.position.z + 120]).toEqual([PLACE.x, PLACE.z]);
    await installer(v);
    expect(ecart(v)).toBeGreaterThanOrEqual(0.72);
  });
});

type Emprise = { id: string; contour: { x: number; y: number }[] };

/** La ville d'Ubersreik réduite au bâti à moins de 14 m d'une arrivée, un bâtiment toujours entier : tout ce qu'une arrivée,
 *  cherchée à 12 m au plus, puis trois pas peuvent rencontrer. */
function bordsDesArrivees() {
  const ville = JSON.parse(lire('src/scenes/villes/ubersreik.json'));
  const { x: x0, z: z0 } = ville.scene.origineDuReleve;
  const points = adresses.map(({ arrivee: { x, z } }) => ({ x: (x - x0) / 2, y: (z - z0) / 2 }));
  for (const secteur of ville.secteurs) {
    const pres = ({ contour }: Emprise) => points.some((p) =>
      dansLeContour(p, contour) || contour.some((a, i) => carreDeLaDistanceAuSegment(p, a, contour[(i + 1) % contour.length]) < 7 ** 2));
    const gardees = new Set((secteur.emprises as Emprise[]).filter(pres).map(({ id }) => id));
    secteur.batiments = secteur.batiments?.filter(({ emprises }: { emprises: string[] }) => emprises.some((id) => gardees.has(id)));
    for (const { emprises } of secteur.batiments ?? []) for (const id of emprises) gardees.add(id);
    secteur.emprises = (secteur.emprises as Emprise[]).filter(({ id }) => gardees.has(id));
  }
  return JSON.stringify(ville);
}

describe('Ubersreik', () => {
  it('chaque adresse pose le visiteur en un point libre d’où il avance', async () => {
    const releve = (f: string) => [`ville/releve/${f}`, lire(`projets/ubersreik/releve/${f}`)] as const;
    const v = await visiter({
      'ville/ville.json': bordsDesArrivees(),
      'ville/adresses.json': JSON.stringify(adresses),
      'ville/panoramas.json': lire('projets/ubersreik/panoramas.json'),
      'vues/rue-du-48.json': lire('hotes/pions/immersion/vues/rue-du-48.json'),
      ...Object.fromEntries([releve('eau.json'), releve('climat.json')]),
      'ville/releve/vehicules.json': '[]',
      'ville/releve/habitants.json': '[]',
    }, 'rue-du-48', 'face-48');
    expect(v.marcher(), 'l’accueil aux Marchands').toBe(true);
    vi.mocked(console.warn).mockClear();
    const figees = adresses.filter(({ id }) => {
      v.rejoindre(id);
      return !v.marcher();
    });
    expect(figees.map(({ id }) => id)).toEqual([]);
    expect(vi.mocked(console.warn).mock.calls.flat().filter((avis) => String(avis).startsWith('Arrivée sans point libre'))).toEqual([]);
  }, 300_000);

  it('l’arrivée déclarée d’un quartier prime sur ses adresses ; les autres quartiers gardent la leur', () => {
    const arrivee = (lieu: string) => visites.get(lieu)?.adresse;
    expect(visites.get('marchands')).toEqual({ scenario: 'rue-du-48', ville: 'ville', vue: 'face-48' });
    expect(['artisans', 'wandiene', 'dunkelfeucht', 'teubrucke', 'schwarzehalle'].map(arrivee))
      .toEqual(['maison-du-pont', 'wandiene', 'cabanes-de-dunkelfeucht', adresses.find((a) => a.lieu === 'teubrucke')!.id, 'fosse-aux-cochons']);
  });
});
