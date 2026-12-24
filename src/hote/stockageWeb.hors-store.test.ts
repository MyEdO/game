import { describe, it, expect, afterEach } from 'vitest';
import { choixGarde, stockageWeb, type GenreDeStockage } from './stockageWeb';

const GENRES: GenreDeStockage[] = ['localStorage', 'sessionStorage'];

const poser = (genre: GenreDeStockage, descripteur: PropertyDescriptor): void => {
  Object.defineProperty(globalThis, genre, { configurable: true, ...descripteur });
};

describe.each(GENRES)('stockageWeb(%s) — l’accès protégé au stockage web', (genre) => {
  afterEach(() => {
    for (const g of GENRES) delete (globalThis as Partial<Record<GenreDeStockage, Storage>>)[g];
  });

  it('rend le stockage présent', () => {
    const s = { getItem: () => null } as unknown as Storage;
    poser(genre, { value: s, writable: true });
    expect(stockageWeb(genre)).toBe(s);
  });

  it('rend le stockage du genre demandé, jamais l’autre', () => {
    const demande = { getItem: () => 'demandé' } as unknown as Storage;
    const autre = { getItem: () => 'autre' } as unknown as Storage;
    poser(genre, { value: demande, writable: true });
    poser(GENRES.find((g) => g !== genre)!, { value: autre, writable: true });
    expect(stockageWeb(genre)).toBe(demande);
  });

  it('rend `null` quand il manque', () => {
    expect(stockageWeb(genre)).toBeNull();
  });

  it('rend `null` quand son accès lève (mode privé strict, iframe sandbox)', () => {
    poser(genre, { get: () => { throw new DOMException('accès refusé', 'SecurityError'); } });
    expect(stockageWeb(genre)).toBeNull();
  });
});

describe('choixGarde — une préférence gardée par le navigateur', () => {
  const VALEURS = ['a', 'b'] as const;
  afterEach(() => { delete (globalThis as Partial<Record<GenreDeStockage, Storage>>).localStorage; });
  const garnir = (garde: Record<string, string>) => poser('localStorage', { writable: true, value: {
    getItem: (cle: string) => garde[cle] ?? null, setItem: (cle: string, valeur: string) => { garde[cle] = valeur; },
  } });

  it('rend le défaut sans choix, puis le choix au passage suivant', () => {
    garnir({});
    const choix = choixGarde('cle', VALEURS, 'b');
    expect(choix.lire()).toBe('b');
    choix.choisir('a');
    expect([choix.lire(), choixGarde('cle', VALEURS, 'b').lire()]).toEqual(['a', 'a']);
  });

  it('une valeur gardée hors de la liste rend le défaut', () => {
    garnir({ cle: 'inconnue' });
    expect(choixGarde('cle', VALEURS, 'b').lire()).toBe('b');
  });

  it('un stockage qui refuse la lecture et l’écriture garde le choix pour la session', () => {
    const refuser = () => { throw new DOMException('refusé', 'QuotaExceededError'); };
    poser('localStorage', { writable: true, value: { getItem: refuser, setItem: refuser } });
    const choix = choixGarde('cle', VALEURS, 'b');
    choix.choisir('a');
    expect(choix.lire()).toBe('a');
  });
});
