/** Plusieurs lecteurs peuvent préparer le même calcul, ou le terminer en une lecture synchrone.
 *  Chaque parcours se ferme indépendamment. Seul le résultat final ou l'erreur se conserve. */
export function calculProgressif<T>(calcul: Generator<void, T>) {
  let fin: IteratorReturnResult<T> | undefined;
  let echec: { cause: unknown } | undefined;
  function avancer() {
    if (echec) throw echec.cause;
    if (fin) return fin;
    try {
      const etape = calcul.next();
      if (etape.done) fin = etape;
      return etape;
    } catch (cause) {
      echec = { cause };
      throw cause;
    }
  }
  function* preparer() {
    let traites = 0;
    while (!avancer().done) yield ++traites;
  }
  function lire(): T {
    let etape = avancer();
    while (!etape.done) etape = avancer();
    return etape.value;
  }
  return { preparer, lire };
}

export type CalculProgressif<T> = ReturnType<typeof calculProgressif<T>>;
