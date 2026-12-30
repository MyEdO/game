// @vitest-environment jsdom
// MyEdO/game#7981
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { figurineDe } from '../../src/hote/galerieDesPions';
import { toileEnregistree } from '../kit/toileEnregistree.testkit';
import { AVANT_LE_CHOC_MS, avantLeTir, confier, corpsAJouer, courir, estJoue, frapper, immobiliser, recevoir, tenir, tirer } from './figurants';

const apparence = (id: string, creature: string) => figurineDe(id, { creature: { id: creature } } as Parameters<typeof figurineDe>[1]);
const ORC = apparence('orc-essai', 'orc'), SANS_TROIS_QUARTS = apparence('loup-essai', 'loup');

describe('les pions d’un combat joués par le studio (#7981)', () => {
  /** L'horloge que chaque animation de la page rend, et ses images à venir. */
  let horloges: { currentTime: number | null; playState: string; duree: number }[], images: (() => void)[], appels: string[];
  beforeEach(() => {
    horloges = []; images = [];
    const toile = toileEnregistree();
    appels = toile.appels;
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(toile.ctx as never);
    HTMLElement.prototype.animate = function animate(_: unknown, o: { duration: number }) {
      const h = { currentTime: 0 as number | null, playState: 'running', playbackRate: 1, duree: o.duration, cancel() {}, finish() { h.playState = 'finished'; }, effect: { getTiming: () => ({ duration: h.duree }), updateTiming(t: { duration: number }) { h.duree = t.duration; } } };
      horloges.push(h);
      return h as unknown as Animation;
    } as never;
    vi.stubGlobal('requestAnimationFrame', (f: () => void) => images.push(f));
    vi.stubGlobal('Path2D', class { constructor() { return new Proxy(this, { get: () => () => {} }); } });
  });
  afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); delete (HTMLElement.prototype as Partial<HTMLElement>).animate; document.body.replaceChildren(); });

  const poser = (a: Parameters<typeof corpsAJouer>[0], sens: -1 | 1) => {
    const el = document.createElement('div');
    el.className = 'pion';
    el.innerHTML = '<svg class="figurine"></svg>';
    document.body.append(el);
    confier(el, a, sens);
    tenir(el, false, 1);
    return el;
  };
  /** Met l'horloge du pion à `ms` et joue son image ; rend de combien il a quitté sa place. */
  const a = (el: HTMLElement, ms: number): [number, number] => {
    const h = horloges[horloges.length - 1];
    h.currentTime = ms;
    if (ms >= h.duree) h.playState = 'finished';
    images.splice(0).forEach((f) => f());
    return (el.style.translate.match(/-?[\d.]+(?:e-?\d+)?/g) ?? ['0', '0']).map(Number) as [number, number];
  };

  it('ne prend que les figurines qui se tournent de trois quarts', () => {
    expect(corpsAJouer(ORC)?.deCote).toBeTruthy();
    expect(corpsAJouer(SANS_TROIS_QUARTS)).toBeNull();
    const [joue, laisse] = [poser(ORC, -1), poser(SANS_TROIS_QUARTS, -1)];
    expect([estJoue(joue), joue.classList.contains('en-jeu'), !!joue.querySelector('canvas')]).toEqual([true, true, true]);
    expect([estJoue(laisse), laisse.classList.contains('en-jeu'), !!laisse.querySelector('canvas')]).toEqual([false, false, false]);
    confier(joue, null, -1);
    expect([estJoue(joue), joue.classList.contains('en-jeu'), !!joue.querySelector('canvas')]).toEqual([false, false, false]);
  });

  it('au repos, le peint une fois, sans horloge', () => {
    poser(ORC, -1);
    expect(appels.length).toBeGreaterThan(0);
    expect([horloges.length, images.length]).toEqual([0, 0]);
  });

  it('s’approche pour frapper, à portée au choc, puis revient à sa place', () => {
    const [el, vers] = [poser(ORC, -1), poser(ORC, 1)];
    frapper(el, vers, [-150, 20], 40, AVANT_LE_CHOC_MS, 0, 1);
    expect(horloges[0].duree).toBeGreaterThan(AVANT_LE_CHOC_MS);
    const [x, y] = a(el, AVANT_LE_CHOC_MS);
    expect(x).toBeLessThan(-60);
    expect(x).toBeGreaterThan(-150);
    expect(y).toBeGreaterThan(0);
    expect(Math.hypot(...a(el, horloges[0].duree)) < 1).toBe(true);
    expect(images).toEqual([]);
  });

  it('se prépare les pieds plantés, s’avance vers sa cible quand part son tir, et reprend sa garde', () => {
    const el = poser(ORC, 1), avance = avantLeTir(el);
    expect([avance > 0, avantLeTir(poser(SANS_TROIS_QUARTS, 1))]).toEqual([true, 0]);
    tirer(el, 'trait-magique', [-120, -40], avance, 1);
    expect(horloges).toHaveLength(1);
    expect(a(el, avance - 200)[0]).toBeCloseTo(0);
    expect(a(el, avance + 100)[0]).toBeLessThan(0);
    expect(Math.hypot(...a(el, horloges[0].duree)) < 1).toBe(true);
  });

  it('tombe au coup qui le couche, pas avant, et reste à terre', () => {
    const el = poser(ORC, -1);
    tenir(el, true, 1);
    recevoir(el, 'touche', -40, 1000, 1);
    const [avant] = a(el, 700), debout = appels.length;
    expect(Math.abs(avant)).toBeLessThan(1);
    expect(debout).toBeGreaterThan(0);
    expect(horloges).toHaveLength(1);
    expect(horloges[0].duree).toBeGreaterThan(1000);
    a(el, horloges[0].duree);
    expect(images).toEqual([]);
    recevoir(el, 'touche', -40, 0, 1);
    expect(horloges).toHaveLength(2);
  });

  it('court sur place le temps de son chemin : c’est son pion qui avance', () => {
    const el = poser(ORC, 1);
    courir(el, [[400, 2, 92], [400, 2, -92]], 0, 1);
    expect(horloges[0].duree).toBeGreaterThanOrEqual(800);
    for (const ms of [100, 400, 700]) expect(Math.hypot(...a(el, ms)) < 1).toBe(true);
    immobiliser(el);
    expect(horloges[0].playState).toBe('finished');
  });
});
