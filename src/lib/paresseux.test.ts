import { expect, it, vi } from 'vitest';
import { champParesseux, paresseux } from './paresseux';

it('chaque entrée se construit une fois, à son premier accès', () => {
  const a = vi.fn(() => 1), b = vi.fn(() => 2);
  const table = paresseux({ a, b });
  expect([a.mock.calls.length, Object.keys(table)]).toEqual([0, ['a', 'b']]);
  expect([table.a, table.a, a.mock.calls.length, b.mock.calls.length]).toEqual([1, 1, 1, 0]);
});

it('un champ paresseux se copie à plat avec les autres', () => {
  const vue = { id: 'x' } as { id: string; total: number };
  champParesseux(vue, 'total', () => 3);
  expect({ ...vue }).toEqual({ id: 'x', total: 3 });
});

it('une copie des descripteurs construit et fige son champ chez elle', () => {
  const vue = {} as { objets: number[] };
  champParesseux(vue, 'objets', () => [1]);
  const copie = Object.defineProperties({} as typeof vue, Object.getOwnPropertyDescriptors(vue));
  expect([copie.objets, copie.objets === copie.objets, vue.objets]).toEqual([[1], true, [1]]);
});
