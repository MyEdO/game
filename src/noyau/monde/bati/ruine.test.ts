import { describe, expect, it } from 'vitest';
import { aireDes, batir, maison, rectangle, type Maison } from '../../../bati.testkit';

/** MyEdO/game#5217 : une maison déclarée en `ruine` (`champsDuContour`). */
describe('la ruine d’une maison', () => {
  const [x0, z0, x1, z1] = [10, 10, 20, 18];
  const batie = (champs: Partial<Maison>) => {
    const e = maison('logis', rectangle(x0, z0, x1, z1));
    if (e.batisseur?.type === 'maisonMarchande') Object.assign(e.batisseur, { rise: 4 }, champs);
    return batir(30, [e]);
  };
  const sommets = ({ lots }: ReturnType<typeof batir>, mat?: string) => lots.filter((l) => !mat || l.mat === mat)
    .flatMap((l) => Array.from({ length: l.positions.length / 3 }, (_, i) => [...l.positions.subarray(3 * i, 3 * i + 3)]));

  it('tombe d’un seul côté : l’autre reste entier, des gravats couvrent son pied, et plus rien n’y fume ni n’y ferme', () => {
    const ruine = { lacet: 90, part: 0.6, resteM: 1.2 }, entiere = batie({}), tombee = batie({ ruine });
    const cime = (b: ReturnType<typeof batir>, x: [number, number]) => Math.max(...sommets(b).filter((p) => p[0] >= x[0] && p[0] <= x[1]).map((p) => p[1]));
    expect(cime(tombee, [x0 - 1, x0 + 2])).toBeCloseTo(cime(entiere, [x0 - 1, x0 + 2]), 3);
    expect(cime(tombee, [x1 - 2, x1 + 1])).toBeLessThan(cime(entiere, [x1 - 2, x1 + 1]) - 2);
    expect(aireDes(tombee, 'roof')).toBeLessThan(aireDes(entiere, 'roof') * 0.8);
    const gravats = sommets(tombee, 'moellon');
    expect(gravats.some(([x]) => x > x1)).toBe(true);
    expect(gravats.every(([x, y]) => x > x0 + 2 && y >= -1e-6 && y < 1)).toBe(true);
    expect([{}, { ruine }].map((o) => batie({ cheminee: true, ...o }).cheminees.length)).toEqual([1, 0]);
    expect(batie({ ruine }).lots).toEqual(tombee.lots);
  });
});
