// @vitest-environment jsdom
// MyEdO/game#7981
import { afterEach, describe, expect, it, vi } from 'vitest';
import { toileEnregistree } from '../toileEnregistree.testkit';
import { auCadre, cadrer, jouerLaScene, ralentir, type Scene } from './scene';
import { suivre, trajet } from './temps';

afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

/** Une scène de 400 ms montée dans un hôte, son horloge à la main, l'écran réduisant ou non le mouvement. */
const montee = (reduit: boolean, attend = false) => {
  vi.stubGlobal('matchMedia', () => ({ matches: reduit }));
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(toileEnregistree().ctx as never);
  let maintenant = 0, images: FrameRequestCallback[] = [];
  vi.spyOn(performance, 'now').mockImplementation(() => maintenant);
  vi.stubGlobal('requestAnimationFrame', (f: FrameRequestCallback) => images.push(f));
  vi.stubGlobal('ResizeObserver', class { constructor(private readonly f: () => void) {} observe() { this.f(); } disconnect() {} });
  let finies = 0;
  const instants: number[] = [], hote = document.createElement('div');
  document.body.append(hote);
  const scene: Scene = {
    dureeMs: 400, fixe: 250, mots: [{ de: 100, a: 200, texte: 'Un mot.' }, { de: 260, a: 380, texte: 'Son nom.', sur: () => [-50, 90] }],
    peindre: (_ctx, ms) => void instants.push(ms),
  };
  const jouee = jouerLaScene(hote, scene, { attend, auBout: () => finies++ });
  const passer = (ms: number) => { for (let t = 0; t < ms; t += 20) { maintenant += 20; const dues = images; images = []; dues.forEach((f) => f(maintenant)); } };
  return { jouee, hote, instants, finies: () => finies, passer, mots: () => hote.querySelector('.mots.dits')?.textContent };
};

describe('une scène jouée', () => {
  it('joue ses mots à leur instant, puis s’arrête sur sa dernière image', () => {
    const { jouee, finies, passer, mots } = montee(false);
    passer(140);
    expect(mots()).toBe('Un mot.');
    passer(400);
    expect(mots()).toBeUndefined();
    expect([jouee.ms, jouee.enPause, finies()]).toEqual([400, true, 1]);
    jouee.jouer();
    passer(40);
    expect(jouee.ms).toBeLessThan(60);
  });

  it('pose la plaque de qui elle nomme au-dessus de lui, sans sortir de l’image, puis rend sa place au titre', () => {
    const { jouee, hote, mots, passer } = montee(false, true), plaque = hote.querySelector<HTMLElement>('.mots')!;
    jouee.aller(300); passer(20);
    expect([mots(), plaque.classList.contains('sur')]).toEqual(['Son nom.', true]);
    expect(parseFloat(plaque.style.left)).toBeGreaterThanOrEqual(0);
    jouee.aller(150); passer(20);
    expect([mots(), plaque.classList.contains('sur'), plaque.getAttribute('style')]).toEqual(['Un mot.', false, null]);
  });

  it('attend qu’on la lance, reste où on la suspend et reprend où on la mène', () => {
    const { jouee, passer } = montee(false, true);
    passer(100);
    expect(jouee.ms).toBe(0);
    jouee.jouer(); passer(100); jouee.pause();
    const arret = jouee.ms;
    passer(100);
    expect(arret).toBeGreaterThan(0);
    expect(jouee.ms).toBe(arret);
    jouee.aller(300); jouee.jouer(); passer(20);
    expect(jouee.ms).toBe(320);
  });

  it('montre son image fixe à qui demande moins de mouvement', () => {
    const { jouee, instants, passer } = montee(true);
    passer(100);
    expect([jouee.ms, new Set(instants)]).toEqual([250, new Set([250])]);
  });

  it('ralentie, dure plus, et garde chaque image et chaque mot à son instant', () => {
    const vues: number[] = [], lente = ralentir([[0, 1], [99, 1], [100, 0.5]], 300)({ dureeMs: 300, fixe: 200, mots: [{ de: 50, a: 200, texte: 'Un mot.' }], peindre: (_ctx, ms) => void vues.push(ms) });
    expect([lente.dureeMs, lente.fixe, lente.mots[0].de, lente.mots[0].a].map((ms) => Math.round(ms / 20) * 20)).toEqual([500, 300, 60, 300]);
    for (const ms of [50, 300, lente.dureeMs]) lente.peindre(toileEnregistree().ctx, ms, { largeur: 1, hauteur: 1 });
    expect(vues.map((ms) => Math.round(ms / 10) * 10)).toEqual([50, 200, 300]);
  });

  it('montre au moins la part étroite de la scène, son point au milieu', () => {
    for (const [largeur, hauteur] of [[1280, 720], [390, 700], [800, 300]]) {
      const vue = cadrer(toileEnregistree().ctx, { largeur, hauteur }, [500, 300, 640]);
      expect(vue.x + vue.largeur / 2).toBeCloseTo(500);
      expect(vue.y + vue.hauteur / 2).toBeCloseTo(300);
      expect(vue.largeur).toBeGreaterThanOrEqual(640 * 0.62 - 1e-6);
      expect(auCadre({ largeur, hauteur }, [500, 300, 640], [500, 300]).map(Math.round)).toEqual([largeur / 2, hauteur / 2]);
    }
  });
});

describe('le temps d’une scène', () => {
  it('suit ses repères, chacun atteint à son instant', () => {
    const reperes = [[100, 0, 5], [200, 10, 5]] as const;
    expect([0, 100, 150, 200, 900].map((ms) => suivre(ms, reperes)[0])).toEqual([0, 0, 5, 10, 10]);
  });

  it('mène un acteur d’étape en étape, tourné vers où il va, arrêté entre deux', () => {
    const etapes = [[0, 0], [100, 50], [200, 50], [300, 0]] as const, a = (ms: number) => trajet(ms, etapes, 2);
    expect([a(0).x, a(100).x, a(150).x, a(300).x]).toEqual([0, 50, 50, 0]);
    expect([a(50).marche.ampleur > 0, a(150).marche.ampleur, a(50).versLaGauche, a(250).versLaGauche]).toEqual([true, 0, false, true]);
    expect(a(300).marche.chemin).toBeCloseTo(50);
  });
});
