import { deflateSync, inflateSync, strFromU8, strToU8 } from 'fflate';
import { depuisBase64, enBase64 } from './base64';
import { estObjet } from './objet.mjs';

/** Un stockage clé → chaîne, synchrone : le sous-ensemble de `Storage` que lisent et écrivent ses sites (#3041). */
export type Stockage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

/** Un stockage que l'on lit. */
type Lisible = Pick<Stockage, 'getItem'>;

/** Le texte stocké sous `cle` ; `null` s'il est absent, ou si le stockage est indisponible (absent ou qui lève). */
export function lireLeTexte(stockage: Lisible | null, cle: string): string | null {
  try {
    return stockage?.getItem(cle) ?? null;
  } catch {
    return null;
  }
}

/** Écrit `texte` sous `cle` ; `false` si le stockage est indisponible (absent, plein ou qui lève). */
export function ecrireLeTexte(stockage: Pick<Stockage, 'getItem' | 'setItem'> | null, cle: string, texte: string): boolean {
  if (!stockage) return false;
  try {
    stockage.setItem(cle, texte);
    return stockage.getItem(cle) !== null;
  } catch {
    return false;
  }
}

/** Retire `cle` de `stockage` ; un stockage indisponible (absent ou qui lève) n'a rien à retirer. */
export function retirerLaCle(stockage: Stockage | null, cle: string): void {
  try {
    stockage?.removeItem(cle);
  } catch {
    // stockage indisponible : rien à retirer
  }
}

/** Le stockage `stockage` dont la mémoire garde, jusqu'au rechargement, ce qu'il refuse d'écrire ; `enMemoire` : elle en
 *  garde. */
export function avecLaMemoire(stockage: Stockage | null): Stockage & { enMemoire(): boolean } {
  const memoire = new Map<string, string>();
  return {
    getItem: (cle) => memoire.get(cle) ?? lireLeTexte(stockage, cle),
    setItem: (cle, texte) => { if (ecrireLeTexte(stockage, cle, texte)) memoire.delete(cle); else memoire.set(cle, texte); },
    removeItem: (cle) => { memoire.delete(cle); retirerLaCle(stockage, cle); },
    enMemoire: () => memoire.size > 0,
  };
}

/** Longueur dont un texte se comprime : une sauvegarde, jamais une préférence. */
const TEXTE_LONG = 10_000;
/** Ce qui ouvre un texte comprimé, qu'aucun JSON n'ouvre. */
const COMPRIME = 'deflate:';

/** Le stockage `stockage` qui garde comprimés ses textes longs et les rend tels qu'écrits : le quota d'un navigateur vaut
 *  pour toutes les pages du site, et une sauvegarde de campagne grossit à chaque tour. Le dernier texte long écrit se relit
 *  sans se décomprimer, tant que le stockage le garde. MyEdO/game#7716 ; MyEdO/game#5982 */
export function quiComprime(stockage: Stockage | null): Stockage | null {
  let dernier: { comprime: string; texte: string } | undefined;
  return stockage && {
    getItem: (cle) => {
      const texte = stockage.getItem(cle);
      if (texte !== null && texte === dernier?.comprime) return dernier.texte;
      return texte?.startsWith(COMPRIME) ? strFromU8(inflateSync(depuisBase64(texte.slice(COMPRIME.length)))) : texte;
    },
    setItem: (cle, texte) => {
      if (texte.length < TEXTE_LONG) return stockage.setItem(cle, texte);
      dernier = { comprime: COMPRIME + enBase64(deflateSync(strToU8(texte))), texte };
      stockage.setItem(cle, dernier.comprime);
    },
    removeItem: (cle) => stockage.removeItem(cle),
  };
}

/** La valeur JSON de `cle` dans `stockage` ; `undefined` si elle est absente, illisible, ou si le stockage est
 *  indisponible. */
function lireLeJson(stockage: Lisible | null, cle: string): unknown {
  const raw = lireLeTexte(stockage, cle);
  try {
    return raw ? (JSON.parse(raw) as unknown) : undefined;
  } catch {
    return undefined;
  }
}

/** La valeur JSON de `cle` dans `stockage` quand c'est un dictionnaire (objet, hors tableau) ; `null` sinon :
 *  absente, illisible, d'une autre forme, ou stockage indisponible. Ses VALEURS restent à valider par
 *  l'appelant, contre son registre (#2404). */
export function lireDictionnaire(stockage: Lisible | null, cle: string): Readonly<Record<string, unknown>> | null {
  const o = lireLeJson(stockage, cle);
  return estObjet(o) ? o : null;
}

/** La valeur JSON de `cle` dans `stockage` quand c'est un tableau ; `null` sinon : absente, illisible, d'une autre
 *  forme, ou stockage indisponible. Ses ÉLÉMENTS restent à valider par l'appelant (#2404). */
export function lireTableau(stockage: Stockage | null, cle: string): readonly unknown[] | null {
  const a = lireLeJson(stockage, cle);
  return Array.isArray(a) ? a : null;
}

/** Les chaînes de `v`, une valeur relue d'un stockage : ses éléments chaînes si c'est un tableau, `[]` sinon. */
export function lesChaines(v: unknown): string[] {
  return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];
}

/** Une base asynchrone de documents : valeurs `V`, clés `K` (#3041). Chaque hôte en rend
 *  l'implémentation, un magasin par base. */
export interface Base<V, K> {
  /** La valeur de `cle` ; `null` si absente. */
  lire(cle: K): Promise<V | null>;
  lireTout(): Promise<V[]>;
  /** Pose `valeur`, sous `cle` pour une base à clés externes. */
  ecrire(valeur: V, cle?: K): Promise<void>;
  supprimer(cle: K): Promise<void>;
}
