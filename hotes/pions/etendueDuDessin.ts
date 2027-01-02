/** Où s'étend un dessin : chaque point de ses chemins et de ses cercles, sous les transformations qui le portent. */
type Matrice = readonly [number, number, number, number, number, number];
const NEUTRE: Matrice = [1, 0, 0, 1, 0, 0];
const composee = (m: Matrice, n: Matrice): Matrice =>
  [m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1], m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3], m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5]];
const nombres = (texte: string): number[] => (texte.match(/-?(?:\d*\.\d+|\d+)/g) ?? []).map(Number);

/** La matrice de l'attribut `transform` de la balise `balise`. */
function transformation(balise: string): Matrice {
  let m = NEUTRE;
  for (const [, geste, valeurs] of (/ transform="([^"]*)"/.exec(balise)?.[1] ?? '').matchAll(/(translate|rotate|scale)\(([^)]*)\)/g)) {
    const [x, y] = nombres(valeurs), a = (x * Math.PI) / 180;
    m = composee(m, geste === 'translate' ? [1, 0, 0, 1, x, y ?? 0] : geste === 'scale' ? [x, 0, 0, y ?? x, 0, 0] : [Math.cos(a), Math.sin(a), -Math.sin(a), Math.cos(a), 0, 0]);
  }
  return m;
}

/** Les points que nomme le chemin `d`, ceux de ses courbes compris. */
function pointsDuChemin(d: string): [number, number][] {
  const points: [number, number][] = [];
  let x = 0, y = 0;
  for (const [, commande, suite] of d.matchAll(/([A-Za-z])([^A-Za-z]*)/g)) {
    const n = nombres(suite), relatif = commande === commande.toLowerCase(), C = commande.toUpperCase();
    const pas = C === 'H' || C === 'V' ? 1 : C === 'A' ? 7 : 2;
    const [x0, y0] = [x, y];
    for (let k = 0; k + pas <= n.length; k += pas) {
      const [dx, dy] = relatif ? (C === 'C' || C === 'Q' || C === 'S' ? [x0, y0] : [x, y]) : [0, 0];
      if (C !== 'V') x = n[k + (C === 'A' ? 5 : 0)] + dx;
      if (C !== 'H') y = n[k + (C === 'A' ? 6 : C === 'V' ? 0 : 1)] + dy;
      points.push([x, y]);
    }
  }
  return points;
}

/** Les points du dessin SVG `svg`, dans son repère. */
export function pointsDuDessin(svg: string): [number, number][] {
  const points: [number, number][] = [], pile: Matrice[] = [NEUTRE];
  for (const [balise, ferme, nom] of svg.matchAll(/<(\/?)([a-z]+)[^>]*>/gi)) {
    if (ferme) { if (nom === 'g') pile.pop(); continue; }
    const m = composee(pile[pile.length - 1], transformation(balise)), de = (attribut: string) => Number(new RegExp(` ${attribut}="([^"]*)"`).exec(balise)?.[1] ?? 0);
    if (nom === 'g') pile.push(m);
    const siens: [number, number][] = nom === 'path' ? pointsDuChemin(/ d="([^"]*)"/.exec(balise)?.[1] ?? '')
      : nom === 'circle' ? [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => [de('cx') + a * de('r') * Math.SQRT1_2, de('cy') + b * de('r') * Math.SQRT1_2]) : [];
    for (const [x, y] of siens) points.push([m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]]);
  }
  return points;
}
