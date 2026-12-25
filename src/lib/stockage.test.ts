import { describe, it, expect, vi } from 'vitest';
import { ecrireLeTexte, lesChaines, lireDictionnaire, lireLeTexte, lireTableau, quiComprime, retirerLaCle, type Stockage } from './stockage';
import { stockageEnMemoire, stockageQuiLeve } from './stockage.testkit';

const avec = (raw: string | null): Stockage => ({ getItem: () => raw, setItem: () => {}, removeItem: () => {} });

describe('quiComprime — les textes longs gardés comprimés (MyEdO/game#7716)', () => {
  const long = JSON.stringify(Array.from({ length: 2000 }, (_, i) => ({ id: `héros-${i}`, note: 'Bögenhafen, l’œil — ☠' })));

  it('rend le texte tel qu’écrit, qui tient dans un dixième de sa place', () => {
    const s = stockageEnMemoire({ refuserEcriture: (_cle, valeur) => valeur.length > long.length / 10 });
    expect(ecrireLeTexte(s, 'k', long)).toBe(false);
    expect(ecrireLeTexte(quiComprime(s), 'k', long)).toBe(true);
    expect(lireLeTexte(quiComprime(s), 'k')).toBe(long);
  });

  it('relit sans le décomprimer le dernier texte écrit, tant que le stockage le garde (MyEdO/game#5982)', () => {
    const s = stockageEnMemoire(), c = quiComprime(s)!;
    const lireBase64 = vi.spyOn(globalThis, 'atob');
    expect(ecrireLeTexte(c, 'k', long)).toBe(true);
    expect(c.getItem('k')).toBe(long);
    expect(lireBase64).not.toHaveBeenCalled();
    quiComprime(s)!.setItem('k', long + long);
    expect(c.getItem('k')).toBe(long + long);
    expect(lireBase64).toHaveBeenCalledOnce();
    lireBase64.mockRestore();
    s.removeItem('k');
    expect(c.getItem('k')).toBeNull();
  });

  it('garde un texte court tel quel, rend `null` sans texte, et retire', () => {
    const s = stockageEnMemoire(), c = quiComprime(s)!;
    c.setItem('k', '{"a":1}');
    expect([s.getItem('k'), c.getItem('k'), c.getItem('absente')]).toEqual(['{"a":1}', '{"a":1}', null]);
    c.removeItem('k');
    expect(s.length).toBe(0);
    expect(quiComprime(null)).toBeNull();
  });
});

describe('lireDictionnaire — la valeur JSON d’une clé, quand c’est un dictionnaire (#2404)', () => {
  it('rend le dictionnaire stocké', () => {
    expect(lireDictionnaire(avec('{"a":1,"b":"x"}'), 'k')).toEqual({ a: 1, b: 'x' });
  });

  it.each([['absente', null], ['illisible', '{'], ['tableau', '[1]'], ['nombre', '3'], ['null', 'null']])('rend `null` : valeur %s', (_cas, raw) => {
    expect(lireDictionnaire(avec(raw), 'k')).toBeNull();
  });

  it('rend `null` sans stockage', () => {
    expect(lireDictionnaire(null, 'k')).toBeNull();
  });

  it('rend `null` quand la lecture lève', () => {
    const levant: Stockage = { ...avec(null), getItem: () => { throw new DOMException('accès refusé', 'SecurityError'); } };
    expect(lireDictionnaire(levant, 'k')).toBeNull();
  });
});

describe('lireTableau — la valeur JSON d’une clé, quand c’est un tableau (#2404)', () => {
  it('rend le tableau stocké', () => {
    expect(lireTableau(avec('[1,"a",{"id":"x"}]'), 'k')).toEqual([1, 'a', { id: 'x' }]);
  });

  it.each([['absente', null], ['illisible', '['], ['dictionnaire', '{"a":1}'], ['chaîne', '"a"'], ['null', 'null']])('rend `null` : valeur %s', (_cas, raw) => {
    expect(lireTableau(avec(raw), 'k')).toBeNull();
  });

  it('rend `null` sans stockage, ou quand la lecture lève', () => {
    expect(lireTableau(null, 'k')).toBeNull();
    expect(lireTableau(stockageQuiLeve, 'k')).toBeNull();
  });
});

describe('lesChaines — les chaînes d’une valeur relue', () => {
  it('garde les seuls éléments chaînes d’un tableau', () => {
    expect(lesChaines(['a', 1, null, 'b', { id: 'c' }])).toEqual(['a', 'b']);
  });

  it.each([['absente', undefined], ['null', null], ['dictionnaire', { a: 'x' }], ['chaîne', 'a']])('rend `[]` : valeur %s', (_cas, v) => {
    expect(lesChaines(v)).toEqual([]);
  });
});

describe('lireLeTexte, retirerLaCle — les accès protégés d’un stockage', () => {
  it('lit le texte d’une clé, et la retire', () => {
    const s = stockageEnMemoire();
    s.setItem('k', 'v');
    expect(lireLeTexte(s, 'k')).toBe('v');
    retirerLaCle(s, 'k');
    expect(lireLeTexte(s, 'k')).toBeNull();
  });

  it('stockage absent ou qui lève : `null` à la lecture, le retrait ne lève pas', () => {
    for (const s of [null, stockageQuiLeve]) {
      expect(lireLeTexte(s, 'k')).toBeNull();
      expect(() => retirerLaCle(s, 'k')).not.toThrow();
    }
  });
});
