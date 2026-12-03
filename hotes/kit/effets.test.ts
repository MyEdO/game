import { describe, expect, it } from 'vitest';
import { entaille, PROJECTILES, VISUELS, type Dessin } from './effets';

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
  ['entaille', (graine) => entaille(200, 300, { ...encre, graine }, false)],
  ['entaille critique', (graine) => entaille(200, 300, { ...encre, graine }, true)],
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

  it('deux graines tirent deux gerbes', () => {
    const autres = effets.filter(([, faire]) => JSON.stringify(peinture(faire(5), 200)) !== JSON.stringify(peinture(faire(6), 200)));
    expect(autres.map(([nom]) => nom)).toEqual(expect.arrayContaining(['etincelles', 'explosion', 'gerbe-de-flammes', 'nuage', 'trait-magique']));
  });

  it('l’entaille d’un Critique est croisée d’une seconde coupe', () => {
    const coupes = (critique: boolean) => peinture(entaille(0, 0, encre, critique), 200).filter((a) => a.startsWith('fill(')).length;
    expect(coupes(true)).toBeGreaterThan(coupes(false));
  });
});
