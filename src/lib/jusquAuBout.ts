/** Mène `travail` d'une traite jusqu'à sa fin, et en rend le résultat : l'appel synchrone d'un travail que d'autres mènent
 *  par à-coups. */
export function jusquAuBout<T>(travail: Iterator<unknown, T>): T {
  for (;;) {
    const pas = travail.next();
    if (pas.done) return pas.value;
  }
}
