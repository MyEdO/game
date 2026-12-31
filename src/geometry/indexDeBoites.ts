/** L'INDEX DE BOÎTES du plan : ce qui est posé près d'un point ou d'un trajet, rangé par cellules carrées. PUR. */
export interface BoiteDuPlan { x0: number; y0: number; x1: number; y1: number }

/** La boîte des `points`, élargie de `marge`. */
export function boiteDe(points: readonly { x: number; y: number }[], marge = 0): BoiteDuPlan {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (let i = 0; i < points.length; i++) {
    const { x, y } = points[i];
    if (x < x0) x0 = x;
    if (x > x1) x1 = x;
    if (y < y0) y0 = y;
    if (y > y1) y1 = y;
  }
  return { x0: x0 - marge, y0: y0 - marge, x1: x1 + marge, y1: y1 + marge };
}

/** Les éléments de `[boîte, élément]` rangés par cellules de côté `pas` ; la fonction rendue dit si l'un de ceux dont la
 *  boîte touche celle du trajet de `de` à `vers` passe `test`, chacun présenté une fois. */
export function indexDeBoites<T>(elements: Iterable<readonly [BoiteDuPlan, T]>, pas: number) {
  const cellule = (v: number) => Math.floor(v / pas);
  const ranges: { x0: number; y0: number; x1: number; y1: number; i0: number; j0: number; i1: number; j1: number; element: T }[] = [];
  let gauche = Infinity, haut = Infinity, droite = -Infinity, bas = -Infinity;
  for (const [{ x0, y0, x1, y1 }, element] of elements) {
    const i0 = cellule(x0), i1 = cellule(x1), j0 = cellule(y0), j1 = cellule(y1);
    ranges.push({ x0, y0, x1, y1, i0, j0, i1, j1, element });
    gauche = Math.min(gauche, i0); droite = Math.max(droite, i1);
    haut = Math.min(haut, j0); bas = Math.max(bas, j1);
  }
  /** Une ligne par rang de cellules depuis `haut`, une case par cellule depuis `gauche`. */
  const grille: (typeof ranges | undefined)[][] = [];
  for (const range of ranges) for (let j = range.j0 - haut; j <= range.j1 - haut; j++) {
    const ligne = grille[j] ??= [];
    for (let i = range.i0 - gauche; i <= range.i1 - gauche; i++) (ligne[i] ??= []).push(range);
  }
  return (de: { x: number; y: number }, vers: { x: number; y: number }, test: (element: T) => boolean): boolean => {
    const x0 = de.x < vers.x ? de.x : vers.x, x1 = de.x < vers.x ? vers.x : de.x, y0 = de.y < vers.y ? de.y : vers.y, y1 = de.y < vers.y ? vers.y : de.y;
    const i0 = Math.max(gauche, cellule(x0)), i1 = Math.min(droite, cellule(x1));
    const j0 = Math.max(haut, cellule(y0)), j1 = Math.min(bas, cellule(y1));
    for (let j = j0; j <= j1; j++) {
      const ligne = grille[j - haut];
      if (!ligne) continue;
      for (let i = i0; i <= i1; i++) {
        const bloc = ligne[i - gauche];
        if (bloc) for (const b of bloc) {
          // Une seule visite, dans la première cellule commune aux deux boîtes.
          if (i !== (b.i0 > i0 ? b.i0 : i0) || j !== (b.j0 > j0 ? b.j0 : j0)) continue;
          if (b.x0 <= x1 && b.x1 >= x0 && b.y0 <= y1 && b.y1 >= y0 && test(b.element)) return true;
        }
      }
    }
    return false;
  };
}
