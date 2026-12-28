/** L'écart entre deux documents JSON, et le document qu'il rend sur sa référence. Module PUR. */
import { estObjet } from './objet.mjs';

/** Ce qui change une valeur en une autre : la nouvelle entière (`v`), ou l'écart de chaque clé changée d'un objet ou d'une
 *  liste de même longueur (`c`) et les clés de l'objet qui n'y sont plus (`sans`). */
export type EcartDeJson = { v: unknown } | { c: Record<string, EcartDeJson>; sans?: string[] };

type Noeud = Record<string, unknown>;
/** Les deux valeurs se comparent-elles clé à clé : deux objets, ou deux listes de même longueur. */
const seDescend = (a: unknown, b: unknown): boolean => (Array.isArray(a) ? Array.isArray(b) && a.length === b.length : estObjet(a) && estObjet(b) && !Array.isArray(b));

/** L'écart de `reference` à `document`, `null` quand ils disent la même chose. */
export function ecartDeJson(reference: unknown, document: unknown): EcartDeJson | null {
  if (Object.is(reference, document)) return null;
  if (!seDescend(reference, document)) return { v: document };
  const [avant, apres] = [reference as Noeud, document as Noeud];
  const c = Object.fromEntries(Object.keys(apres).flatMap((k) => {
    const ecart = k in avant ? ecartDeJson(avant[k], apres[k]) : { v: apres[k] };
    return ecart ? [[k, ecart]] : [];
  }));
  const sans = Object.keys(avant).filter((k) => !(k in apres));
  return Object.keys(c).length || sans.length ? { c, ...(sans.length ? { sans } : {}) } : null;
}

/** Le document dont `ecart` est l'écart à `reference`, qui reste intacte. */
export function rendreLEcart(reference: unknown, ecart: EcartDeJson | null): unknown {
  if (!ecart) return reference;
  if ('v' in ecart) return ecart.v;
  const rendu = (Array.isArray(reference) ? [...reference as unknown[]] : { ...(reference as Noeud) }) as Noeud;
  for (const [k, e] of Object.entries(ecart.c)) rendu[k] = rendreLEcart(rendu[k], e);
  for (const k of ecart.sans ?? []) delete rendu[k];
  return rendu;
}
