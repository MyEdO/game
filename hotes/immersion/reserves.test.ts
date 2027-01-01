import { describe, expect, it } from 'vitest';
import { renduDePapier } from './carte.testkit';
import { creuserDesReserves, partage } from './reserves';

describe('partage', () => {
  it('rend une plage à qui la reprend, et recolle celles qui se touchent', () => {
    const p = partage(10);
    expect([p.prendre(4), p.prendre(4), p.prendre(4)]).toEqual([0, 4, undefined]);
    p.rendre(0, 4);
    expect(p.prendre(6)).toBeUndefined();
    p.rendre(4, 4);
    expect(p.prendre(10)).toBe(0);
  });
});

describe('creuserDesReserves', () => {
  const versement = (sommets: number) => ({ sommets, valeurs: [new Float32Array(3 * sommets)], indices: Uint32Array.of(0, 1, 2) });
  const reserves = () => creuserDesReserves(renduDePapier().rendu, [{ nom: 'position', par: 3, genre: 0, octets: 4, normalise: false }], 2, (reserve) => reserve);

  it('verse à la suite, et n’ouvre une réserve que si aucune n’a la place', () => {
    const r = reserves(), [a, b, c] = [50_000, 15_000, 50_000].map((n) => r.verser(versement(n)));
    expect([a.occupe.sommet, b.occupe.sommet, c.occupe.sommet]).toEqual([0, 50_000, 0]);
    expect([b.dessin === a.dessin, c.dessin === a.dessin]).toEqual([true, false]);
    a.rendre();
    expect(r.verser(versement(40_000)).dessin).toBe(a.dessin);
  });

  it('fait une réserve à la mesure de ce qui passe les autres', () => {
    expect(reserves().verser(versement(3_000_000)).dessin.geometrie.getAttribute('position').count).toBe(3_000_000);
  });
});
