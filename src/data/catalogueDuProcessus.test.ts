import { collectionDuCatalogue } from './schemas/catalogue/catalogue';
import { describe, it, expect } from 'vitest';
import { catalogueDuProcessus } from './catalogueDuProcessus';
import { entreeDe } from './schemas/catalogue/catalogue';
import { setDataset } from './overrides';
import { idDeFixture } from './idDeFixture.testkit';
import { bumperDataset } from './versionDataset';
import { BIBLIOTHEQUE } from './_racines-vivantes.generated';
import { estObjet } from '../lib/objet.mjs';
import { memoByRef, memoByRefDeps } from '../noyau/monde/sceneMemo';

const GROUPE = 'groupe-ecrit-au-seam';
const SECOND = 'groupe-de-la-seconde-ecriture';
const groupe = (id: string) => ({ id, type: 'weaponGroups' as const, label: id, kind: 'inventory' as const, source: { book: idDeFixture('book', 'livre-de-test'), page: 1 } });

/** Ce que l'écriture de la base réécrit en place sous `racine` : elle-même, ses sous-objets et leurs listes, sans les
 *  entrées des listes. */
function* conteneurs(racine: unknown): Generator<object> {
  if (Array.isArray(racine)) yield racine;
  else if (estObjet(racine)) { yield racine; for (const v of Object.values(racine)) yield* conteneurs(v); }
}

it('le catalogue ne partage aucune collection avec la base, que son écriture réécrit en place (MyEdO/game#7212)', () => {
  const cat = catalogueDuProcessus() as unknown as Readonly<Record<string, unknown>>;
  const deLaBase = new Set(Object.values(BIBLIOTHEQUE).flatMap((r) => [...conteneurs(r)]));
  const partages = Object.keys(BIBLIOTHEQUE).filter((f) => [...conteneurs(cat[f])].some((c) => deLaBase.has(c)));
  expect(Object.keys(BIBLIOTHEQUE).length).toBeGreaterThan(100);
  expect(partages).toEqual([]);
});

describe('catalogueDuProcessus — le fossile 1 voit le seam d’écriture', () => {
  it('une entrée posée par `setDataset` se lit dans le catalogue recomposé, puis disparaît au rétablissement', () => {
    const avant = [...collectionDuCatalogue('weaponGroups', catalogueDuProcessus())];
    const cat = catalogueDuProcessus();
    expect(entreeDe('weaponGroups', GROUPE, cat)).toBeUndefined();
    try {
      setDataset('weaponGroups', [groupe(GROUPE)]);
      const ecrit = catalogueDuProcessus();
      expect(ecrit).not.toBe(cat);
      expect(entreeDe('weaponGroups', GROUPE, ecrit)?.label).toBe(GROUPE);
    } finally {
      setDataset('weaponGroups', avant);
    }
    expect(entreeDe('weaponGroups', GROUPE, catalogueDuProcessus())).toBeUndefined();
  });

  it('deux écritures successives sous des catalogues neufs : la seconde se lit, l’index ne survit pas au catalogue', () => {
    const avant = [...collectionDuCatalogue('weaponGroups', catalogueDuProcessus())];
    try {
      setDataset('weaponGroups', [groupe(GROUPE)]);
      expect(entreeDe('weaponGroups', GROUPE, catalogueDuProcessus())?.label).toBe(GROUPE);
      setDataset('weaponGroups', [groupe(GROUPE), groupe(SECOND)]);
      expect(entreeDe('weaponGroups', SECOND, catalogueDuProcessus())?.label).toBe(SECOND);
    } finally {
      setDataset('weaponGroups', avant);
    }
  });
});

describe('memoByRef et memoByRefDeps — datés par la version des datasets (#4044)', () => {
  it('memoByRef rend la même valeur sans rappeler le constructeur tant que rien n’est écrit, et rebâtit CHAQUE clé après une écriture au catalogue', () => {
    let appels = 0;
    const lire = memoByRef((_k: object) => (appels++, {}));
    const a = {};
    const b = {};
    const [va, vb] = [lire(a), lire(b)];
    expect(lire(a)).toBe(va);
    expect(lire(b)).toBe(vb);
    expect(appels).toBe(2);
    bumperDataset('materials');
    const apres = lire(a);
    expect(apres, 'la clé lue la première, rebâtie').not.toBe(va);
    expect(lire(b), 'l’autre clé, rebâtie elle aussi').not.toBe(vb);
    expect(lire(a)).toBe(apres);
    expect(appels).toBe(4);
  });

  it('memoByRefDeps de même, à clés et dépendances égales', () => {
    let appels = 0;
    const lire = memoByRefDeps<object, object>();
    const a = {};
    const b = {};
    const dep = {};
    const bati = () => (appels++, {});
    const [va, vb] = [lire(a, [dep], bati), lire(b, [dep], bati)];
    expect(lire(a, [dep], bati)).toBe(va);
    expect(lire(b, [dep], bati)).toBe(vb);
    expect(appels).toBe(2);
    bumperDataset('materials');
    const apres = lire(a, [dep], bati);
    expect(apres, 'la clé lue la première, rebâtie').not.toBe(va);
    expect(lire(b, [dep], bati), 'l’autre clé, rebâtie elle aussi').not.toBe(vb);
    expect(lire(a, [dep], bati)).toBe(apres);
    expect(appels).toBe(4);
  });
});
