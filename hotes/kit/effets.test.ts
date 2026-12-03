// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { calqueDEffets, PROJECTILES, VISUELS, type Dessin } from './effets';

/** Un contexte de toile qui relève chaque appel de peinture, sans rien peindre. */
function toileEnregistree() {
  const appels: string[] = [];
  const ctx = new Proxy({} as Record<string | symbol, unknown>, {
    get: (cible, nom) => (nom in cible ? cible[nom] : (...args: unknown[]) => void appels.push(`${String(nom)}(${args.map((a) => (typeof a === 'number' ? a.toFixed(2) : String(a))).join(',')})`)),
    set: (cible, nom, valeur) => {
      cible[nom] = valeur;
      appels.push(`${String(nom)}=${String(valeur)}`);
      return true;
    },
  }) as unknown as CanvasRenderingContext2D;
  return { ctx, appels };
}

/** Les appels de peinture du dessin `d` à `ms`. */
const peinture = (d: Dessin, ms: number) => {
  const { ctx, appels } = toileEnregistree();
  d.peindre(ctx, ms);
  return appels;
};
const encre = { couleur: '#ff6a2a', echelle: 1.5, graine: 11 };

/** Chaque effet du kit, peint à son point ou volant d'un point à un autre. */
const effets: [string, (graine: number) => Dessin][] = [
  ...Object.entries(VISUELS).map(([nom, f]): [string, (g: number) => Dessin] => [nom, (graine) => f(200, 300, { ...encre, graine })]),
  ...Object.entries(PROJECTILES).map(([nom, f]): [string, (g: number) => Dessin] => [nom, (graine) => f([100, 300], [400, 260], { ...encre, graine, dureeMs: 500, cloche: 40 })]),
];

describe('les effets du kit, peints à l’encre', () => {
  it.each(effets)('%s dure, peint à son début, à son milieu et à sa fin, et se rejoue à l’identique de sa graine', (_nom, faire) => {
    const d = faire(5);
    expect(d.dureeMs).toBeGreaterThan(0);
    expect(d.dureeMs).toBeLessThan(3000);
    for (const t of [0, d.dureeMs / 2, d.dureeMs]) expect(() => peinture(d, t)).not.toThrow();
    const milieu = peinture(d, d.dureeMs * 0.4);
    expect(milieu.some((a) => a.startsWith('fill(') || a.startsWith('stroke(')), 'il peint quelque chose en cours de route').toBe(true);
    expect(peinture(faire(5), d.dureeMs * 0.4)).toEqual(milieu);
  });

  it.each(Object.entries(VISUELS))('%s tire sa gerbe de sa graine : deux graines, deux peintures', (_nom, f) => {
    const a = f(200, 300, { ...encre, graine: 5 });
    const b = f(200, 300, { ...encre, graine: 6 });
    expect(peinture(a, a.dureeMs * 0.4)).not.toEqual(peinture(b, b.dureeMs * 0.4));
  });
});

describe('le calque d’effets', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('un arrêt sur image demandé quand rien ne se peint ne fige pas l’effet posé plus tard', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: false }));
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(toileEnregistree().ctx as never);
    let maintenant = 0;
    const images: FrameRequestCallback[] = [];
    vi.spyOn(performance, 'now').mockImplementation(() => maintenant);
    vi.stubGlobal('requestAnimationFrame', (f: FrameRequestCallback) => images.push(f));
    const hote = document.createElement('div');
    document.body.append(hote);
    const calque = calqueDEffets(hote, { x: 0, y: 0, largeur: 10, hauteur: 10 }, 1);
    calque.figer(60);
    maintenant = 5000;
    const ages: number[] = [];
    calque.poser({ dureeMs: 500, peindre: (_ctx, ms) => void ages.push(ms) });
    for (let i = 0; i < 4; i++) images.shift()!((maintenant += 16));
    hote.remove();
    expect(ages).toEqual([16, 32, 48, 64]);
  });
});
