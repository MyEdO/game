import type { DiceSpec } from '../engine/dice';

/** `noeud`, les dés de ses formules à leur face haute : ce que rend une fouille à la compagnie dont un membre debout tient l'op passive `trouvaillesAuMaximum`.
 *  Le dé d'une table se jette encore. PUR. MyEdO/game#5215 */
export function trouvailleAuMaximum<T>(noeud: T): T {
  if (Array.isArray(noeud)) return noeud.map(trouvailleAuMaximum) as T;
  if (typeof noeud !== 'object' || noeud === null) return noeud;
  if ('dice' in noeud) {
    const { n, sides, plus = 0 } = noeud.dice as DiceSpec & { plus?: number };
    return (n * sides + plus) as T;
  }
  return Object.fromEntries(Object.entries(noeud).map(([cle, valeur]) => [cle, trouvailleAuMaximum(valeur)])) as T;
}
