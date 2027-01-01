// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { tenirLesEcheances } from './echeances';

describe('Les échéances d’un écran', () => {
  let images: (() => void)[] = [];
  let maintenant = 0;
  beforeEach(() => {
    images = [];
    maintenant = 0;
    vi.stubGlobal('requestAnimationFrame', (f: () => void) => images.push(f));
    vi.spyOn(performance, 'now').mockImplementation(() => maintenant);
    vi.spyOn(window, 'setTimeout').mockImplementation((() => { let n = 0; return () => ++n; })() as never);
  });
  afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });
  const image = (a: number) => { maintenant = a; images.splice(0).forEach((f) => f()); };

  it('se jouent, dans leur ordre, à l’image qui suit leur heure quand les minuteurs tardent', () => {
    const jouees: string[] = [], echeances = tenirLesEcheances();
    echeances.poser(() => jouees.push('éclat'), 50);
    echeances.poser(() => jouees.push('chiffre'), 90);
    echeances.poser(() => jouees.push('choc'), 40);
    image(30);
    expect(jouees).toEqual([]);
    image(60);
    expect(jouees).toEqual(['choc', 'éclat']);
    expect(echeances.nombre).toBe(1);
    image(100);
    expect(jouees).toEqual(['choc', 'éclat', 'chiffre']);
    expect(images).toHaveLength(0);
  });

  it('levées, même par celle qui vient de se jouer, n’ont pas lieu', () => {
    const jouees: string[] = [], echeances = tenirLesEcheances();
    echeances.poser(() => { jouees.push('fermeture'); echeances.vider(); }, 10);
    echeances.poser(() => jouees.push('éclat'), 20);
    image(30);
    expect(jouees).toEqual(['fermeture']);
    expect(echeances.nombre).toBe(0);
  });
});
