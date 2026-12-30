import type { CaseEnVue } from '../../src/hote/formesDeLaProjection';
import { describe, expect, it } from 'vitest';
import { morsuresDeLaCase, terrasseDuPlateau, type SolDessine } from './solDuPlateau';

const pave: SolDessine = { terrain: 'pave', teintes: ['#8f8d96', '#63616b'], bati: true, priorite: 5 };
const terre: SolDessine = { terrain: 'terre', teintes: ['#7a5f3c', '#57452b'], bati: false, priorite: 2 };
/** Le voisinage où `sol` borde la case à l'est, rien ailleurs. */
const aLEst = (sol: SolDessine) => (dx: number, dy: number) => (dx === 1 && dy === 0 ? sol : null);

describe('le bord de deux sols (`morsuresDeLaCase`) (MyEdO/game#5217)', () => {
  it('fait mordre le sol de plus forte priorité sur l’autre, jamais l’inverse ni un sol sur lui-même', () => {
    expect(morsuresDeLaCase(3, 4, terre, aLEst(pave)).map((m) => m.sol)).toEqual([pave]);
    expect(morsuresDeLaCase(3, 4, pave, aLEst(terre))).toEqual([]);
    expect(morsuresDeLaCase(3, 4, pave, aLEst(pave))).toEqual([]);
  });

  it('garde ses langues dans la case, contre le côté d’où elles viennent', () => {
    for (const [dessous, dessus] of [[terre, pave], [{ ...terre, priorite: 0 }, { ...terre, terrain: 'herbe', priorite: 1 }]] as const) {
      const [{ langues }] = morsuresDeLaCase(3, 4, dessous, aLEst(dessus));
      for (const [x, y] of langues.flat()) {
        expect(x).toBeGreaterThan(2.7);
        expect(x).toBeLessThanOrEqual(3.5);
        expect(Math.abs(y - 4)).toBeLessThanOrEqual(0.56);
      }
    }
  });
});

describe('la terrasse d’un terrain levé (`terrasseDuPlateau`) (MyEdO/game#5217)', () => {
  const a = (hauteurM: number, sous: CaseEnVue | null = null) => ({ z: sous ? 1 : 0, terrain: 'pave', teintes: pave.teintes, bati: true, priorite: 5, hauteurM, piedM: 0, vue: 2, appareil: null, pente: null, sous }) as CaseEnVue;
  /** Un quai de 5 × 5 cases à 2 m, sa première colonne dans l'eau. */
  const quai = Array.from({ length: 25 }, (_, i) => a(i % 5 ? 2 : 0));

  it('tient à la hauteur de la plupart des sols, sans les cases qu’un plus bas touche', () => {
    const { hauteurM, cases, aNiveau } = terrasseDuPlateau({ w: 5, h: 5, cases: quai });
    expect(hauteurM).toBe(2);
    expect([...cases]).toEqual([2, 3, 4, 7, 8, 9, 12, 13, 14, 17, 18, 19, 22, 23, 24]);
    expect(aNiveau.size).toBe(20);
  });

  it('lit le sol sous un plancher haut, et n’est rien quand la plupart des sols sont au pied', () => {
    expect(terrasseDuPlateau({ w: 5, h: 5, cases: quai.map((c, i) => (i === 12 ? a(5, c) : c)) }).cases.has(12)).toBe(true);
    expect(terrasseDuPlateau({ w: 5, h: 5, cases: quai.map((c) => a(2 - c.hauteurM)) })).toEqual({ hauteurM: 0, cases: new Set(), aNiveau: new Set() });
  });

  it('tient aussi à la hauteur de son pourtour, et se prolonge au-delà de la carte si aucun flanc ne s’y montre', () => {
    const cuvette = Array.from({ length: 25 }, (_, i) => a(i % 5 > 0 && i % 5 < 4 && i > 5 && i < 19 ? 0 : 2));
    expect(terrasseDuPlateau({ w: 5, h: 5, cases: cuvette }).hauteurM).toBe(2);
    const plate = Array.from({ length: 25 }, () => a(2));
    expect(terrasseDuPlateau({ w: 5, h: 5, cases: plate }).cases.size).toBe(25);
    const bord = terrasseDuPlateau({ w: 5, h: 5, cases: plate.map((c, i) => (i === 22 ? a(0) : c)) }).cases;
    expect([20, 21, 23, 24].map((i) => bord.has(i))).toEqual([false, false, false, true]);
  });

  it('compte au nu de la terrasse la pente qui n’en descend pas', () => {
    const pente = (bas: number) => ({ ...a(2), pente: { faces: [], marches: false, bords: { N: [[0, 3], [1, bas]], E: [[0, bas], [1, bas]], S: [[0, bas], [1, 3]], O: [[0, 3], [1, 3]] } } }) as CaseEnVue;
    const aNiveau = (bas: number) => terrasseDuPlateau({ w: 5, h: 5, cases: Array.from({ length: 25 }, (_, i) => (i === 12 ? pente(bas) : a(2))) }).aNiveau.has(12);
    expect([aNiveau(2), aNiveau(1)]).toEqual([true, false]);
  });
});
