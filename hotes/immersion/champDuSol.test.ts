import { describe, expect, it, vi } from 'vitest';
import { champDuSol, type SolTrace } from './champDuSol';
import { releverLeSol } from './immersion/terrain';

const rectangle = (x0: number, z0: number, x1: number, z1: number) => [{ x: x0, z: z0 }, { x: x1, z: z0 }, { x: x1, z: z1 }, { x: x0, z: z1 }];
const NUS = { ville: 'pave', cour: 'terre', campagne: 'herbe' };
/** Le champ lu au point (`x`, `z`) : distance au mur, usure, terrain. */
function champ(contours: ReturnType<typeof rectangle>[], sols: SolTrace[] = [], eau?: ReturnType<typeof rectangle>) {
  const c = champDuSol(contours, sols, NUS, eau);
  return (x: number, z: number) => {
    const [i, j] = [x - c.x, z - c.z].map((v) => Math.floor(v / c.largeurM * c.cote)), k = j * c.cote + i;
    return { mur: c.distances[k], bord: c.bords[k], usure: c.usures[k], terrain: c.terrains[c.rangs[k]] };
  };
}

describe('champDuSol', () => {
  it('conserve le rang de la campagne même si elle partage le terrain de la cour', () => {
    const c = champDuSol([], [], { ...NUS, campagne: NUS.cour });
    expect(c.terrains[c.auLoin]).toBe(NUS.cour);
  });

  it('mesure la distance au mur le plus proche, nulle dans une maison, d’un pas de texel près', () => {
    const lire = champ([rectangle(0, 0, 10, 10), rectangle(16, 0, 26, 10)]);
    expect([[5, 5], [13, 5], [12, 5], [5, 13], [33, 5], [5, 25]].map(([x, z]) => lire(x, z).mur)).toEqual([0, 3, 2, 3, 7, 15].map((d) => expect.closeTo(d, 0)));
  });

  it('étend le terrain de la ville aux abords des murs, la campagne au-delà', () => {
    const lire = champ([rectangle(0, 0, 10, 10)]);
    expect([[-5, 5], [22, 5], [-20, 5]].map(([x, z]) => lire(x, z).terrain)).toEqual(['pave', 'pave', 'herbe']);
  });

  it('garde le terrain de la ville au milieu d’une place, à plus de treize mètres de ses murs', () => {
    const lire = champ([rectangle(0, 0, 60, 5), rectangle(0, 5, 5, 55), rectangle(55, 5, 60, 55), rectangle(0, 55, 25, 60), rectangle(35, 55, 60, 60)]);
    expect([[30, 30], [30, 57], [30, 80]].map(([x, z]) => lire(x, z).terrain)).toEqual(['pave', 'pave', 'herbe']);
  });

  it('garde le terrain de la ville au quai que l’eau ferme, la campagne sur l’autre rive', () => {
    const lire = champ([rectangle(0, 0, 60, 5), rectangle(0, 5, 5, 40), rectangle(55, 5, 60, 40)], [], rectangle(-40, 40, 100, 50));
    expect([[30, 30], [30, 70], [-25, 20]].map(([x, z]) => lire(x, z).terrain)).toEqual(['pave', 'herbe', 'herbe']);
  });

  it('laisse à la terre du lieu une cour close et le passage étroit qui y mène, pas une rue ni une cour ouverte', () => {
    const cour = (porte: number) => champ([rectangle(0, 0, 30, 5), rectangle(0, 5, 5, 25), rectangle(25, 5, 30, 25), rectangle(0, 25, 15 - porte / 2, 30), rectangle(15 + porte / 2, 25, 30, 30)]);
    const terrains = (porte: number) => [[15, 15], [15, 27], [15, 34], [-2, 15]].map(([x, z]) => cour(porte)(x, z).terrain);
    expect(terrains(1.5)).toEqual(['terre', 'terre', 'pave', 'pave']);
    expect(terrains(5)).toEqual(['pave', 'pave', 'pave', 'pave']);
  });

  it('pose les sols tracés l’un sur l’autre, chacun à son usure', () => {
    const lire = champ([rectangle(0, 0, 10, 10)], [
      { terrain: 'boue', usure: 1, contour: rectangle(12, -20, 32, 20) }, { terrain: 'dalle', usure: 0.1, contour: rectangle(20, -5, 26, 5) },
    ]);
    expect([[14, 0], [23, 0], [30, 15], [-3, 0]].map(([x, z]) => lire(x, z)).map(({ terrain, usure }) => [terrain, expect.closeTo(usure, 5)])).toEqual([['boue', 1], ['dalle', 0.1], ['boue', 1], ['pave', 0.5]]);
  });

  it('mesure de part et d’autre la distance à la limite d’un sol, qu’un autre recouvre avec elle', () => {
    const lire = champ([rectangle(0, 0, 10, 10)], [
      { terrain: 'boue', usure: 1, contour: rectangle(12, -20, 32, 20) }, { terrain: 'dalle', usure: 0.1, contour: rectangle(10, 0, 20, 5) },
    ]);
    for (const [x, z, attendu] of [[20.5, 2, 0.5], [19.5, 2, 0.5], [26, 10, 3], [12, 2.5, 2], [-20, 0, 3]]) expect(Math.abs(lire(x, z).bord - attendu), `en ${x}, ${z}`).toBeLessThan(0.2);
  });

  it('ne met aucune limite entre deux sols tracés du même terrain', () => {
    const lire = champ([rectangle(0, 0, 4, 4)], [{ terrain: 'route', usure: 0.5, contour: rectangle(-28, 20, 32, 25) }, { terrain: 'route', usure: 0.5, contour: rectangle(10, 18, 15, 32) }]);
    expect([[-10, 22.5], [-10, 20.4], [10.1, 22.5]].map(([x, z]) => lire(x, z).bord)).toEqual([expect.closeTo(2.5, 0), expect.closeTo(0.4, 0), expect.closeTo(2.5, 0)]);
  });

  it('une ville entière tient dans son relevé, texels comptés', () => {
    const c = champDuSol([rectangle(-900, -300, 1100, 200)], [], NUS);
    expect([c.cote, c.x < -900, c.x + c.largeurM > 1100, c.z < -300, c.z + c.largeurM > 200]).toEqual([2048, true, true, true, true]);
  });
});

it('ferme le fil du sol dès la réponse, la panne ou la fin de la visite', async () => {
  const fermer = vi.fn(), visite = new AbortController();
  const fil = { terminate: fermer, postMessage: vi.fn(), onmessage: (_e: unknown) => {}, onerror: (_e: unknown) => {} };
  vi.stubGlobal('Worker', class { constructor() { return fil; } });
  try {
    const relever = () => releverLeSol(visite.signal, [], [], NUS);
    const premier = relever(), rendu = champDuSol([], [], NUS);
    expect(fil.postMessage).toHaveBeenCalledWith({ rang: 0, demande: [[], [], NUS] }, []);
    fil.onmessage({ data: { rang: 0, rendu } });
    expect(await premier).toBe(rendu);
    expect(fermer).toHaveBeenCalledTimes(1);
    const second = relever();
    fil.onerror({ preventDefault() {}, message: 'panne' });
    await expect(second).rejects.toThrow('panne');
    expect(fermer).toHaveBeenCalledTimes(2);
    const dernier = relever();
    visite.abort(new Error('départ'));
    await expect(dernier).rejects.toThrow('départ');
    expect(fermer).toHaveBeenCalledTimes(3);
  } finally {
    vi.unstubAllGlobals();
  }
});
