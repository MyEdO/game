// @vitest-environment jsdom
/** L'écran de combat sur une scène au déplacement libre : la rue du nᵒ 48 montée par la vraie immersion, chaque pion jugé à la
 *  caméra qui la dessine ; seule la page d'une immersion est doublée (`poserLaPageDeLImmersion`). MyEdO/game#7456 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { jouerLeCombat, type Pas } from '../../src/hote/combat';
import { terrainEnVue } from '../../src/hote/projection';
import { dansLeContour, espaceDeLaScene } from '../../src/noyau/index';
import type { ImmersionMontee } from '../immersion/immersion';
import { PROJECTILES, TRAINEES, VISUELS } from '../kit/effets';
import { fermerLeCombat, ouvrirLeCombat } from './ecranDeCombat';
import { mettreALEchelle } from './cadreDuCombat';
import { coeurDe, echelleDe, piedDe, pionsDu } from './mesuresDesPions';
import { piedAuChamp } from './ecranDeCombat.testkit';
import { poserLEcranDeJsdom } from './ecranDeJsdom.testkit';
import { RUE_SERVIE, poserLaPageDeLImmersion, suivreLesMontees } from './immersion.testkit';
import { partieDuScenario } from './partie.testkit';
import { VIE_DE_LA_PAGE } from './page';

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
  const montees = suivreLesMontees();
  beforeEach(() => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    for (const cote of ['clientWidth', 'clientHeight'] as const) vi.spyOn(Element.prototype, cote, 'get').mockReturnValue(CHAMP);
    page.servir(RUE_SERVIE);
    ecran = document.createElement('section');
    document.body.append(ecran);
  });
  afterEach(() => {
    fermerLeCombat();
    fermerLeCombat();
  });

  const pion = (id: string) => ecran.querySelector<HTMLElement>(`.pion[data-id="${CSS.escape(id)}"]`)!;
  const ouvrir = (pas: Pas[]) => ouvrirLeCombat(ecran, { vie: VIE_DE_LA_PAGE, issue: { ...issue, pas }, suite: '', fin: () => {}, gloser: () => {} });
  const dresser = async (pas: Pas[]) => {
    ouvrir(pas);
    await vi.waitFor(() => expect(ecran.querySelector('.avis-du-sol')).toBeNull(), { timeout: 60_000, interval: 5 });
    return montees[0];
  };
  const auChamp = (id: string) => piedAuChamp(ecran, id);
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
    champ.dispatchEvent(new WheelEvent('wheel', { deltaY: -100, cancelable: true }));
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

  /** Ce que la coupe tranche, en triangles au plan du relevé. */
  function tranches({ camera, scene: ville }: ImmersionMontee): { x: number; y: number }[][] {
    const pleins: { x: number; y: number }[][] = [];
    ville.traverse((o) => {
      if (!('geometry' in o) || Math.abs(o.position.y - camera.position.y) > 0.05) return;
      const { attributes: { position: { array } }, index } = (o as unknown as { geometry: { attributes: { position: { array: ArrayLike<number> } }; index: { array: ArrayLike<number> } } }).geometry;
      for (let i = 0; i < index.array.length; i += 3) pleins.push([0, 1, 2].map((k) => 3 * index.array[i + k]).map((k) => ({ x: array[k], y: array[k + 2] })));
    });
    return pleins;
  }

  it('entre la rue et la salle, la coupe montre la tranche du mur', async () => {
    const pleins = tranches(await dresser([pasDe(dehors.id), pasDe(dehors.id)]));
    const [[, depuis], [, jusque]] = [PLACES[dehors.id], PLACES[auRez.id]];
    const coupes = Array.from({ length: 100 }, (_, i) => depuis + (jusque - depuis) * i / 99)
      .filter((y) => pleins.some((plein) => dansLeContour({ x: DEVANT_UN_MUR * scene.metresPerTile!, y: y * scene.metresPerTile! }, plein)));
    expect(coupes.length).toBeGreaterThan(0);
    expect(coupes.length).toBeLessThan(15);
  }, 120_000);

  it('à l’étage, la coupe montre le conduit de chaque cheminée qu’elle tranche', async () => {
    const montee = await dresser([pasDe(auPremier.id), pasDe(auPremier.id)]), pleins = tranches(montee);
    const origine = scene.origineDuReleve ?? { x: 0, z: 0 };
    const coupes = espaceDeLaScene(scene, etat.catalogue).bati.conduits.filter((c) => c.bas < montee.camera.position.y - 0.02 && c.haut > montee.camera.position.y);
    expect(coupes.length).toBeGreaterThan(0);
    for (const { contour } of coupes) {
      const milieu = { x: 0, y: 0 };
      for (const p of contour) Object.assign(milieu, { x: milieu.x + (p.x - origine.x) / contour.length, y: milieu.y + (p.y - origine.z) / contour.length });
      expect(pleins.some((plein) => dansLeContour({ x: milieu.x + 0.01, y: milieu.y + 0.013 }, plein))).toBe(true);
    }
  }, 120_000);

  it('le trait quitte la canalisation dans la rue et atteint la cible sur le plan de la ville', async () => {
    vi.stubGlobal('matchMedia', () => ({ matches: false }));
    const vol = vi.spyOn(PROJECTILES, 'trait-magique'), lueur = vi.spyOn(VISUELS, 'canalisation');
    try {
      await dresser([pasDe(dehors.id, { effets: [{
        quoi: 'coup', de: dehors.id, vers: auRez.id, issue: 'touche', couleur: '#69a892', flottants: [],
        depart: { visuel: 'canalisation', son: null }, trajet: { projectile: 'trait-magique', dureeS: 0.6, hauteurM: 0 },
        arrivee: { visuel: 'mains-spectrales', son: null },
      }] })]);
      await vi.waitFor(() => expect(vol).toHaveBeenCalledTimes(1));
      const [origine, arrivee] = vol.mock.calls[0], cible = pion(auRez.id), [x, y] = piedDe(cible);
      expect(lueur.mock.calls[0][2].vers).toEqual(origine);
      expect(arrivee).toEqual([x, y - coeurDe(cible) * echelleDe(cible)]);
    } finally {
      vol.mockRestore();
      lueur.mockRestore();
    }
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

  it('le pion marche point par point sur son chemin, et la coupe monte à l’étage qu’il gagne', async () => {
    vi.stubGlobal('matchMedia', () => ({ matches: false }));
    const cases = [[33.9, 20.2, AU_SOL], [35.14, 21.9, AU_SOL], [34.84, 24.41, AU_SOL], [34.54, 26.22, 0.99], [34.6, 25.6, AU_PREMIER]].map(([x, y, z], i) => ({ x, y, z, metres: i }));
    const [cote, haut] = [AU_SOL, AU_PREMIER].map((z) => espaceDeLaScene(scene, etat.catalogue).coteDe({ x: 34.6, y: 25.6, z })!);
    const arrive = pasDe(dehors.id, { effets: [{ quoi: 'deplacement', qui: dehors.id, cases, allure: 'course', trainee: null, emportePar: null }] });
    arrive.plateau = arrive.plateau.map((c) => (c.id === dehors.id ? { ...c, pos: [34.6, 25.6, AU_PREMIER] } : c));
    const passages: { x: number; y: number; z: number; coupe: number }[] = [];
    ouvrir([pasDe(dehors.id), arrive]);
    const el = pion(dehors.id), unite = Number(el.dataset.px) / PLACES[dehors.id][0];
    const observateur = new MutationObserver(() => {
      const { px, py, z } = el.dataset, passage = { x: Number(px) / unite, y: Number(py) / unite, z: Number(z), coupe: montees[0].camera.position.y };
      if (passages[passages.length - 1]?.x !== passage.x) passages.push(passage);
    });
    observateur.observe(el, { attributeFilter: ['data-px'] });
    await vi.waitFor(() => expect(passages).toHaveLength(cases.length), { timeout: 60_000, interval: 5 });
    observateur.disconnect();
    cases.forEach(({ x, y, z }, i) => {
      for (const [axe, v] of Object.entries({ x, y, z })) expect(passages[i][axe as 'x'], `point ${i}, ${axe}`).toBeCloseTo(v, 6);
      if (i < 3) expect(passages[i].coupe, `point ${i}`).toBeLessThan(haut);
    });
    expect(passages[0].coupe).toBeGreaterThan(cote + 1.8);
    expect(passages[4].coupe).toBeGreaterThan(haut + 1.8);
  }, 120_000);

  it('le champ montre l’actif au bout de sa marche, loin de ses bords, même recadré en chemin', async () => {
    vi.stubGlobal('matchMedia', () => ({ matches: false }));
    const cases = [[33.9, 20.2, AU_SOL], [35.14, 21.9, AU_SOL], [34.84, 24.41, AU_SOL]].map(([x, y, z], i) => ({ x, y, z, metres: i }));
    const arrive = pasDe(dehors.id, { effets: [{ quoi: 'deplacement', qui: dehors.id, cases, allure: 'course', trainee: null, emportePar: null }] });
    arrive.plateau = arrive.plateau.map((c) => (c.id === dehors.id ? { ...c, pos: [34.84, 24.41, AU_SOL] } : c));
    ouvrir([pasDe(dehors.id), arrive]);
    const unite = Number(pion(dehors.id).dataset.px) / PLACES[dehors.id][0];
    const ou = () => expect(Number(pion(dehors.id).dataset.px) / unite), attendre = (vu: () => void) => vi.waitFor(vu, { timeout: 60_000, interval: 5 });
    await attendre(() => ou().not.toBeCloseTo(cases[0].x, 6));
    mettreALEchelle();
    await attendre(() => ou().toBeCloseTo(cases[2].x, 6));
    await vi.waitFor(() => auChamp(dehors.id).forEach((v) => { expect(v / CHAMP).toBeGreaterThan(0.25); expect(v / CHAMP).toBeLessThan(0.75); }), { timeout: 60_000 });
  }, 120_000);

  it('le socle d’un pion couvre le corps à l’écran, au rayon de sa Taille', async () => {
    const RAYON_DESSINE = 24;
    const corps = pasDe(dehors.id);
    corps.plateau = corps.plateau.map((c) => ({ ...c, rayonM: c.id === dehors.id ? 1.5 : 0.36 }));
    const { camera } = await dresser([corps, corps]);
    const k = Number(ecran.querySelector<HTMLElement>('.plateau-cadre')!.style.getPropertyValue('--k'));
    const parMetre = Math.abs(camera.position.clone().set(1, 0, 0).project(camera).x - camera.position.clone().set(0, 0, 0).project(camera).x) / 2 * CHAMP;
    for (const [id, m] of [[dehors.id, 1.5], [auRez.id, 0.36]] as const) {
      expect(Number(pion(id).style.getPropertyValue('--s')) * RAYON_DESSINE * k / parMetre).toBeCloseTo(m, 3);
    }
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
