/**
 * Cœur d'IDENTITÉ de la mémoïsation par référence (#5069) : une valeur retenue par clé, comparée par `===`, sans version
 * ni gel. `src/noyau/monde/sceneMemo.ts` le compose avec la version des datasets et le gel en développement.
 */

/** Le mémo que tient `cache` : une valeur par clé, bâtie à sa première lecture. */
const memoSur = <K, V>(cache: { get(key: K): V | undefined; has(key: K): boolean; set(key: K, value: V): unknown }, build: (key: K) => V) => (key: K): V => {
  const retenue = cache.get(key);
  if (retenue !== undefined || cache.has(key)) return retenue!;
  const value = build(key);
  cache.set(key, value);
  return value;
};

/** Mémoïsation par IDENTITÉ de la clé : une valeur par référence, bâtie à sa première lecture. */
export const memoParIdentite = <K extends object, V>(build: (key: K) => V): (key: K) => V => memoSur(new WeakMap<K, V>(), build);

const premiersParId = memoParIdentite((liste: readonly { readonly id: string }[]): ReadonlyMap<string, unknown> =>
  new Map(liste.map((e) => [e.id, e] as const).reverse()));

/** Le premier élément d'`id` dans `liste`, dont l'index se bâtit une fois ; `undefined` : aucun. */
export const parId = <T extends { readonly id: string }>(liste: readonly T[], id: string): T | undefined => premiersParId(liste).get(id) as T | undefined;

/** Mémoïsation par VALEUR d'une clé primitive, le temps d'une lecture : le mémo retient chaque clé tant qu'il vit. */
export const memoParValeur = <K extends string | number, V>(build: (key: K) => V): (key: K) => V => memoSur(new Map<K, V>(), build);

/**
 * Mémoïsation d'UNE variante par identité d'un jeu de DÉPENDANCES, comparées par identité (`===`),
 * position par position, longueur comprise — AUCUNE invalidation manuelle. Un jeu différent rebâtit la valeur ; le
 * constructeur reçoit la variante précédente (`null` la première fois), d'où il peut reprendre. Les dépendances ne sont
 * pas gelées : elles peuvent porter des instances (objets three, `GameStage3D.tsx`).
 */
export function memoByDeps<V>(): (
  deps: readonly unknown[],
  build: (previous: { deps: readonly unknown[]; value: V } | null) => V,
) => V {
  let retenue: { deps: readonly unknown[]; value: V } | null = null;
  return (deps, build) => {
    if (retenue !== null && retenue.deps.length === deps.length && retenue.deps.every((d, i) => d === deps[i])) {
      return retenue.value;
    }
    retenue = { deps, value: build(retenue) };
    return retenue.value;
  };
}

/** Un mémo par clé, tel que `memoParIdentite` le rend. */
export type MemoParCle = <K extends object, V>(build: (key: K) => V) => (key: K) => V;

/** Un `memoByDeps` par clé, tenu par le mémo par clé `parCle` (`memoParIdentite` à défaut) : UNE variante retenue par clé. */
export function memoParIdentiteEtDeps<K extends object, V>(parCle: MemoParCle = memoParIdentite): (key: K, deps: readonly unknown[], build: () => V) => V {
  const memoDe = parCle((_key: K) => memoByDeps<V>());
  return (key, deps, build) => memoDe(key)(deps, build);
}
