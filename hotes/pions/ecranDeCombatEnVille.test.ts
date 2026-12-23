// @vitest-environment jsdom
/** L'écran de combat sur une scène au déplacement libre : la rue du nᵒ 48 montée par la vraie immersion, chaque pion jugé à la
 *  caméra qui la dessine ; seule la page d'une immersion est doublée (`poserLaPageDeLImmersion`). MyEdO/game#7456 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { jouerLeCombat, type Pas } from '../../src/hote/combat';
import { terrainEnVue } from '../../src/hote/projection';
import { dansLeContour, espaceDeLaScene } from '../../src/noyau/index';
import type { ImmersionMontee } from '../immersion/immersion';
import { TRAINEES } from '../kit/effets';
import { fermerLeCombat, ouvrirLeCombat, pionsDu } from './ecranDeCombat';
import { poserLEcranDeJsdom } from './ecranDeJsdom.testkit';
import { poserLaPageDeLImmersion } from './immersion.testkit';
import { partieDuScenario } from './partie.testkit';

const montees = vi.hoisted((): ImmersionMontee[] => []);
vi.mock('../immersion/immersion', async (original) => {
  const porte = await original<typeof import('../immersion/immersion')>();
  return { ...porte, monterLImmersion: async (...a: Parameters<typeof porte.monterLImmersion>) => {
    const montee = await porte.monterLImmersion(...a);
    montees.push(montee);
    return montee;
  } };
});

/** Le champ de l'écran, en pixels. */
const CHAMP = 600;
const AU_SOL = 0, AU_PREMIER = 1;
/** L'abscisse d'un plein de la façade du nᵒ 48, entre deux étals, à l'écart de ses cloisons. */
const DEVANT_UN_MUR = 34.4;

describe('un combat en ville se pose sur la ville 3D vue de haut', () => {
  const o = partieDuScenario('salle-et-reduit', 7, 'auto');
  const issue = jouerLeCombat(o, [o.lancement]);
  o.partie.fermer();
  const rue = partieDuScenario('rue-du-48', 1, 'auto');
  const etat = rue.partie.etat();
  const scene = etat.scene!;
  rue.partie.fermer();
  const base = issue.pas[0];
  const [dehors, auRez, auPremier] = pionsDu(base);
  /** La rue devant le nᵒ 48, sa salle, et la chambre au-dessus d'elle : les deux dernières au même point du plan. */
  const PLACES: Record<string, [number, number, number]> = { [dehors.id]: [33.9, 20.2, AU_SOL], [auRez.id]: [34.6, 25.6, AU_SOL], [auPremier.id]: [34.6, 25.6, AU_PREMIER] };
  const pasDe = (actif: string, plus: Partial<Pas> = {}): Pas => ({
    ...base, terrain: terrainEnVue(etat), plateau: [dehors, auRez, auPremier].map((c) => ({ ...c, pos: PLACES[c.id] })), actif, coups: [], effets: [], 'journal.lignes': [], ...plus,
  });
  let ecran: HTMLElement;
  poserLEcranDeJsdom();
  const page = poserLaPageDeLImmersion();
  beforeEach(() => {
    montees.length = 0;
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    for (const cote of ['clientWidth', 'clientHeight'] as const) vi.spyOn(Element.prototype, cote, 'get').mockReturnValue(CHAMP);
    Element.prototype.scrollTo = function (this: Element, vers?: ScrollToOptions | number) {
      if (typeof vers === 'object') Object.assign(this, { scrollLeft: vers.left, scrollTop: vers.top });
      this.dispatchEvent(new Event('scroll'));
    } as Element['scrollTo'];
    page.servir({ 'vues/villes.json': '{}' });
    ecran = document.createElement('section');
    document.body.append(ecran);
  });
  afterEach(() => {
    fermerLeCombat();
    fermerLeCombat();
  });

  const pion = (id: string) => ecran.querySelector<HTMLElement>(`.pion[data-id="${CSS.escape(id)}"]`)!;
  const ouvrir = (pas: Pas[]) => ouvrirLeCombat(ecran, { issue: { ...issue, pas }, suite: '', fin: () => {}, gloser: () => {} });
  const dresser = async (pas: Pas[]) => {
    ouvrir(pas);
    await vi.waitFor(() => expect(ecran.querySelector('.avis-du-sol')).toBeNull(), { timeout: 60_000, interval: 5 });
    return montees[0];
  };
  /** Où le champ montre le pied du pion `id`. */
  const auChamp = (id: string) => {
    const [champ, cadre] = ['.champ-de-bataille', '.plateau-cadre'].map((s) => ecran.querySelector<HTMLElement>(s)!);
    const k = Number(cadre.style.getPropertyValue('--k'));
    const [, x, y] = /translate\((\S+)px, (\S+)px\)/.exec(cadre.querySelector<HTMLElement>('.plateau')!.style.transform)!.map(Number);
    return [(Number(pion(id).dataset.px) + x) * k - champ.scrollLeft, (Number(pion(id).dataset.py) + y) * k - champ.scrollTop];
  };
  /** Où la caméra `camera` dessine la place du pion `id`, à sa cote. */
  const aLaCamera = ({ camera }: ImmersionMontee, id: string) => {
    const [x, y, z] = PLACES[id];
    const espace = espaceDeLaScene(scene, etat.catalogue, { portesOuvertes: new Set() });
    const p = camera.position.clone().set(x * scene.metresPerTile!, espace.coteDe({ x, y, z })!, y * scene.metresPerTile!).project(camera);
    return [(p.x + 1) / 2 * CHAMP, (1 - p.y) / 2 * CHAMP];
  };

  it('chaque pion est au pixel où la caméra dessine sa place, au glisser et au zoom compris, sans carte à cases', async () => {
    const ville = await dresser([pasDe(dehors.id), pasDe(dehors.id)]);
    const juger = (quand: string) => {
      for (const id of Object.keys(PLACES)) auChamp(id).forEach((v, i) => expect(v, `${quand} ${id}`).toBeCloseTo(aLaCamera(ville, id)[i], 1));
    };
    juger('à l’ouverture');
    const champ = ecran.querySelector<HTMLElement>('.champ-de-bataille')!;
    champ.scrollLeft += 40;
    champ.dispatchEvent(new Event('scroll'));
    juger('glissée');
    ecran.querySelector('[data-zoom="1"]')!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    champ.dispatchEvent(new Event('scroll'));
    juger('rapprochée');
    expect(ecran.querySelectorAll('.plateau-sol, .case')).toHaveLength(0);
  }, 120_000);

  it('la ville se coupe au-dessus de l’étage de l’actif ; les pions des autres étages s’estompent et passent derrière', async () => {
    const [cote, haut] = [AU_SOL, AU_PREMIER].map((z) => espaceDeLaScene(scene, etat.catalogue, { portesOuvertes: new Set() }).coteDe({ x: 34.6, y: 25.6, z })!);
    const ville = await dresser([pasDe(dehors.id), pasDe(auPremier.id), pasDe(auPremier.id)]);
    const estompes = () => Object.keys(PLACES).filter((id) => pion(id).classList.contains('hors-plan'));
    const dessus = () => Number(pion(auPremier.id).style.zIndex) - Number(pion(auRez.id).style.zIndex);
    expect(estompes()).toEqual([auPremier.id]);
    expect(dessus()).toBeLessThan(0);
    expect(ville.camera.position.y).toBeGreaterThan(cote + 1.8);
    expect(ville.camera.position.y).toBeLessThan(haut);
    await vi.waitFor(() => expect(pion(auPremier.id).classList.contains('actif')).toBe(true), { timeout: 5_000 });
    expect(estompes()).toEqual([dehors.id, auRez.id]);
    expect(dessus()).toBeGreaterThan(0);
    expect(ville.camera.position.y).toBeGreaterThan(haut + 1.8);
  }, 120_000);

  it('entre la rue et la salle, la coupe montre la tranche du mur', async () => {
    const { camera, scene: ville } = await dresser([pasDe(dehors.id), pasDe(dehors.id)]);
    const [[, depuis], [, jusque]] = [PLACES[dehors.id], PLACES[auRez.id]];
    const pleins: { x: number; y: number }[][] = [];
    ville.traverse((o) => {
      if (!('geometry' in o) || Math.abs(o.position.y - camera.position.y) > 0.05) return;
      const { array } = (o as unknown as { geometry: { attributes: { position: { array: ArrayLike<number> } } } }).geometry.attributes.position;
      for (let i = 0; i < array.length; i += 12) pleins.push([0, 3, 6, 9].map((k) => ({ x: array[i + k], y: array[i + k + 2] })));
    });
    const tranches = Array.from({ length: 100 }, (_, i) => depuis + (jusque - depuis) * i / 99)
      .filter((y) => pleins.some((plein) => dansLeContour({ x: DEVANT_UN_MUR * scene.metresPerTile!, y: y * scene.metresPerTile! }, plein)));
    expect(tranches.length).toBeGreaterThan(0);
    expect(tranches.length).toBeLessThan(15);
  }, 120_000);

  it('la traînée d’un déplacement passe par chaque point de son chemin, de la rue à l’étage', async () => {
    const trainee = vi.spyOn(TRAINEES, 'glissade');
    const cases = [[33.9, 20.2, AU_SOL], [35.14, 21.9, AU_SOL], [34.84, 24.41, AU_SOL], [34.54, 26.22, 0.99], [34.6, 25.6, AU_PREMIER]].map(([x, y, z], i) => ({ x, y, z, metres: 4 * i }));
    await dresser([pasDe(dehors.id, { effets: [{ quoi: 'deplacement', qui: dehors.id, cases, allure: 'course', trainee: { visuel: 'glissade', son: null, couleur: '#5e4d3c' }, emportePar: null }] })]);
    await vi.waitFor(() => expect(trainee).toHaveBeenCalledTimes(1));
    const parCase = Number(pion(dehors.id).dataset.px) / PLACES[dehors.id][0];
    trainee.mock.calls[0][0].forEach(([x, y], i) => {
      expect(x / parCase, `point ${i}`).toBeCloseTo(cases[i].x, 6);
      expect(y / parCase, `point ${i}`).toBeCloseTo(cases[i].y, 6);
    });
    expect(trainee.mock.calls[0][0]).toHaveLength(cases.length);
  }, 120_000);

  it('la file attend la ville sous son avis, et la ville se démonte avec l’écran', async () => {
    const servis = fetch;
    let servir = () => {};
    const attente = new Promise<void>((suite) => { servir = suite; });
    vi.stubGlobal('fetch', async (...demande: Parameters<typeof fetch>) => { await attente; return servis(...demande); });
    ouvrir([pasDe(dehors.id), pasDe(auRez.id), pasDe(auRez.id)]);
    expect(ecran.querySelector('.avis-du-sol')!.textContent).toContain('Chargement de la ville');
    await new Promise((suite) => { setTimeout(suite, 700); });
    expect(pion(dehors.id).classList.contains('actif'), 'le premier pas tient').toBe(true);
    servir();
    await vi.waitFor(() => expect(pion(auRez.id).classList.contains('actif')).toBe(true), { timeout: 60_000 });
    expect(ecran.querySelector('.ville-du-combat canvas')).not.toBeNull();
    fermerLeCombat();
    fermerLeCombat();
    expect([ecran.hidden, ecran.querySelector('.ville-du-combat')]).toEqual([true, null]);
  }, 120_000);

  it('sans ville servie, le combat le dit et se joue', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    page.servir({});
    ouvrir([pasDe(dehors.id), pasDe(auRez.id), pasDe(auRez.id)]);
    await vi.waitFor(() => expect(pion(auRez.id).classList.contains('actif')).toBe(true), { timeout: 10_000 });
    expect(ecran.querySelector('.avis-du-sol[role="alert"]')!.textContent).toContain('Le combat se joue sans elle');
  });
});
