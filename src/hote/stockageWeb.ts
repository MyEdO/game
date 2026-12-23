/** Les deux stockages web du navigateur, par leur nom de propriété globale. */
export type GenreDeStockage = 'localStorage' | 'sessionStorage';

/** Le stockage web du genre demandé ; `null` s'il manque ou si son accès lève (mode privé strict,
 *  iframe sandbox, module chargé hors navigateur). */
export function stockageWeb(genre: GenreDeStockage): Storage | null {
  try {
    return globalThis[genre] ?? null;
  } catch {
    return null;
  }
}

/** Un choix parmi `valeurs`, gardé par le navigateur sous `cle` ; `defaut` tant que rien de connu n'y est gardé. Stockage
 *  absent ou refusé, il vaut pour la session. */
export function choixGarde<V extends string>(cle: string, valeurs: readonly V[], defaut: V) {
  let choisi = defaut;
  try {
    const garde = stockageWeb('localStorage')?.getItem(cle);
    choisi = valeurs.find((v) => v === garde) ?? defaut;
  } catch { /* stockage refusé */ }
  return {
    lire: (): V => choisi,
    choisir(valeur: V): void {
      choisi = valeur;
      try { stockageWeb('localStorage')?.setItem(cle, valeur); } catch { /* stockage refusé */ }
    },
  };
}
