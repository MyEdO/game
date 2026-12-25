/** Un sommet d'une ligne brisée, en fractions d'un cadre. */
interface Sommet { readonly x: number; readonly y: number }

/** La ligne brisée `trace`, coupée à la part `part` (0 à 1) de sa longueur dans un cadre large de `L` et haut de `H` : les
 *  sommets faits et ceux qui restent, le point de la coupe au bout des uns et en tête des autres. PUR. MyEdO/game#7308 */
export function couperLaTrace(trace: readonly Sommet[], part: number, L: number, H: number): { fait: Sommet[]; reste: Sommet[] } {
  const longueurs = trace.slice(1).map((q, i) => Math.hypot((q.x - trace[i].x) * L, (q.y - trace[i].y) * H));
  let faite = part * longueurs.reduce((n, l) => n + l, 0);
  let i = 0;
  while (i < longueurs.length - 1 && faite > longueurs[i]) faite -= longueurs[i++];
  const [a, b] = [trace[i], trace[i + 1]];
  const t = longueurs[i] ? Math.min(1, faite / longueurs[i]) : 0;
  const coupe = { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
  return { fait: [...trace.slice(0, i + 1), coupe], reste: [coupe, ...trace.slice(i + 1)] };
}
