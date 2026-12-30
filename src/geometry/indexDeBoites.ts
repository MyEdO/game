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
  const grille = new Map<number, Map<number, { boite: BoiteDuPlan; i0: number; j0: number; element: T }[]>>();
  let gauche = Infinity, haut = Infinity, droite = -Infinity, bas = -Infinity;
  for (const [boite, element] of elements) {
    const i0 = cellule(boite.x0), i1 = cellule(boite.x1), j0 = cellule(boite.y0), j1 = cellule(boite.y1);
    const range = { boite, i0, j0, element };
    gauche = Math.min(gauche, i0); droite = Math.max(droite, i1);
    haut = Math.min(haut, j0); bas = Math.max(bas, j1);
    for (let j = j0; j <= j1; j++) {
      let ligne = grille.get(j);
      if (!ligne) grille.set(j, ligne = new Map());
      for (let i = i0; i <= i1; i++) {
        const bloc = ligne.get(i);
        if (bloc) bloc.push(range);
        else ligne.set(i, [range]);
      }
    }
  }
  return (de: { x: number; y: number }, vers: { x: number; y: number }, test: (element: T) => boolean): boolean => {
    const x0 = Math.min(de.x, vers.x), x1 = Math.max(de.x, vers.x), y0 = Math.min(de.y, vers.y), y1 = Math.max(de.y, vers.y);
    const i0 = Math.max(gauche, cellule(x0)), i1 = Math.min(droite, cellule(x1));
    const j0 = Math.max(haut, cellule(y0)), j1 = Math.min(bas, cellule(y1));
    for (let j = j0; j <= j1; j++) {
      const ligne = grille.get(j);
      if (!ligne) continue;
      for (let i = i0; i <= i1; i++) {
        const bloc = ligne.get(i);
        if (bloc) for (const { boite: b, i0: gi, j0: gj, element } of bloc) {
          // Une seule visite, dans la première cellule commune aux deux boîtes.
          if (i !== (gi > i0 ? gi : i0) || j !== (gj > j0 ? gj : j0)) continue;
          if (b.x0 <= x1 && b.x1 >= x0 && b.y0 <= y1 && b.y1 >= y0 && test(element)) return true;
        }
      }
    }
    return false;
  };
}
