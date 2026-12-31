/** Pose le champ `cle` de `objet`, CONSTRUIT par `calcul` au premier accès, puis figé à sa valeur ; il se copie à plat
 *  (`{...objet}`) comme les autres, et une copie de ses descripteurs le construit et le fige chez elle. */
export function champParesseux<T extends object, K extends keyof T>(objet: T, cle: K, calcul: () => T[K]): void {
  Object.defineProperty(objet, cle, {
    enumerable: true,
    configurable: true,
    get(this: T) {
      const valeur = calcul();
      Object.defineProperty(this, cle, { value: valeur, enumerable: true, configurable: false, writable: false });
      return valeur;
    },
  });
}

/** Table dont chaque entrée est un `champParesseux`. MyEdO/game#3058 ; MyEdO/game#5982 */
export function paresseux<T extends Record<string, () => unknown>>(fabriques: T): { readonly [K in keyof T]: ReturnType<T[K]> } {
  const table = {} as { [K in keyof T]: ReturnType<T[K]> };
  for (const cle of Object.keys(fabriques) as (keyof T & string)[]) champParesseux(table, cle, fabriques[cle] as () => ReturnType<T[typeof cle]>);
  return table;
}
