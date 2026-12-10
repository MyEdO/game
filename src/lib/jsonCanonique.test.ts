import { describe, it, expect } from 'vitest';
import { jsonCanonique, memeJsonCanonique } from './jsonCanonique.mjs';

describe('jsonCanonique', () => {
  it("deux valeurs égales en profondeur ont le même texte, quel que soit l'ordre de leurs clés", () => {
    expect(jsonCanonique({ b: 1, a: { d: [1, { f: 2, e: 3 }], c: 'x' } })).toBe(jsonCanonique({ a: { c: 'x', d: [1, { e: 3, f: 2 }] }, b: 1 }));
    expect(jsonCanonique({ b: 1, a: 2 })).toBe('{"a":2,"b":1}');
  });
  it('omet une clé de valeur undefined, comme JSON.stringify', () => {
    expect(jsonCanonique({ a: undefined, b: null })).toBe('{"b":null}');
  });
  it('rend null un élément undefined de liste, comme JSON.stringify', () => {
    expect(jsonCanonique([undefined, 1])).toBe(JSON.stringify([undefined, 1]));
    expect(jsonCanonique([undefined])).not.toBe(jsonCanonique([]));
  });
  it("trie aux unités de code, comme .sort() sans comparateur", () => {
    expect(jsonCanonique({ é: 1, z: 2, Z: 3 })).toBe('{"Z":3,"z":2,"é":1}');
  });
  it('rend le JSON des scalaires et des listes', () => {
    expect(jsonCanonique([1, 'a', true, null])).toBe('[1,"a",true,null]');
  });
});

describe('memeJsonCanonique', () => {
  const fonction = () => 1;
  const partage = { a: [1, { b: 2 }] };
  const herite = Object.create({ x: 1 }) as Record<string, unknown>;
  const cache = Object.defineProperty({}, 'x', { value: 1, enumerable: false });
  const valeurs: unknown[] = [
    undefined, null, 0, -0, 1, 1.5, NaN, Infinity, -Infinity, '', '0', 'null', 'a', true, false, fonction, Symbol('s'),
    [], [undefined], [null], [NaN], [fonction], [Symbol('t')], [fonction, 1], [undefined, fonction], new Array(1), new Array(2), [null, null], [undefined, 1], [null, 1], [1, 2], [2, 1], [[]], [{}],
    {}, { a: undefined }, { a: null }, { a: NaN }, { a: fonction }, { a: 1 }, { a: 1, b: undefined }, { b: 1 }, { a: '1' },
    { a: 1, b: 2 }, { b: 2, a: 1 }, { toString: fonction }, { x: fonction }, { x: 1 }, herite, cache, new Date(0), new Map(),
    partage, { a: [1, { b: 2 }] }, { a: [1, { b: 3 }] }, { '0': 1 }, ['1'],
  ];
  it('rend jsonCanonique(a) === jsonCanonique(b) sur chaque paire, cas limites compris', () => {
    for (const a of valeurs) for (const b of valeurs) expect([a, b, memeJsonCanonique(a, b)]).toEqual([a, b, jsonCanonique(a) === jsonCanonique(b)]);
  });
  it('ne parcourt pas un sous-arbre identique', () => {
    const piege = new Proxy({}, { ownKeys: () => { throw new Error('parcouru'); } });
    expect(memeJsonCanonique({ a: piege, b: 1 }, { b: 1, a: piege })).toBe(true);
  });
});
