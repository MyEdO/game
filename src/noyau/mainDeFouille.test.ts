import { describe, expect, it } from 'vitest';
import { desEgaux, desGardes, rangDeLaMain, recolteDeLaMain } from './mainDeFouille';

const main = (...faces: number[]) => faces.map((face) => ({ face }));
const faces = (des: readonly { face: number }[]) => des.map((d) => d.face);

describe('la main de dés d’une fouille (MyEdO/game#5215)', () => {
  it('garde les dés égaux d’abord, puis les plus hauts', () => {
    expect(faces(desGardes(main(6, 2, 5, 2, 1), 3))).toEqual([2, 2, 6]);
    expect(faces(desGardes(main(4, 4, 6, 6, 1), 2)), 'à paires égales, la plus haute').toEqual([6, 6]);
    expect(faces(desGardes(main(3), 6))).toEqual([3]);
  });

  it('lit son rang aux dés égaux et à leur face, 1 sans paire', () => {
    const rang = (...f: number[]) => rangDeLaMain(desGardes(main(...f), 6));
    expect([rang(3), rang(6, 5, 1), rang(3, 1, 3), rang(5, 5, 5), rang(1, 1, 1, 1, 1, 1)]).toEqual([1, 1, 23, 35, 61]);
    expect(desEgaux(desGardes(main(6, 5, 1), 6))).toBe(1);
  });

  it('ramasse autant que de seuils atteints par la somme, et la richesse du site en plus', () => {
    const table = { seuils: [1, 6, 12, 18] };
    expect([main(), main(5), main(6), main(6, 5), main(6, 6, 6)].map((m) => recolteDeLaMain(m, table))).toEqual([0, 1, 2, 2, 4]);
    expect([recolteDeLaMain(main(5), table, 3), recolteDeLaMain(main(), table, 3)], 'sans dé, rien').toEqual([4, 0]);
  });
});
