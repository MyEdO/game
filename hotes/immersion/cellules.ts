/** La ville en cellules : ce que l'œil, ou l'ombre, a devant lui se trie par carrés de ville, et non lot par lot. MyEdO/game#7374 */
import { Box3, type Camera, Frustum, Matrix4, Sphere, type Vector3 } from 'three';

/** Le côté (m) d'une cellule ; ce qui est plus large en a une quatre fois, seize fois plus large. */
export const COTE_M = 24;

/** Un carré de ville : la boîte de ce qui s'y dessine. */
export interface Cellule {
  boite: Box3;
  /** Combien de dessins s'y tiennent. */
  dessins: number;
  /** Les murs la cachent à l'œil, pas au soleil. */
  cachee: boolean;
  /** Le dernier regard trié l'a devant lui. */
  devant: boolean;
}

const cleDe = (cote: number, x: number, z: number) => `${cote},${Math.floor(x / cote)},${Math.floor(z / cote)}`;

/** Les cellules d'une ville, et le tri de celles qu'un regard a devant lui. */
export function tracerLesCellules() {
  const carres = new Map<string, Cellule>(), toutes = new Set<Cellule>(), sphere = new Sphere(), trie = new Frustum(), oeil = new Frustum();
  let aTrier = true, tris = 0, reflet = false;
  const memes = (a: Frustum, b: Frustum) => a.planes.every((p, i) => p.equals(b.planes[i]));
  /** `regard` est celui de l'œil, ou son reflet. */
  const deLOeil = (regard: Frustum) => reflet || memes(oeil, regard);
  return {
    /** Le regard de l'œil : lui seul, et son reflet, ne voit pas les cellules cachées. */
    oeil,
    /** Les rides de l'eau brouillent ce qui se dessine. */
    get reflet() { return reflet; },
    /** Joue `dessiner`, qui peint le reflet de ce que l'œil a devant lui. */
    refleter(dessiner: () => void) {
      reflet = aTrier = true;
      dessiner();
      reflet = false;
      aTrier = true;
    },
    toutes: toutes as ReadonlySet<Cellule>,
    /** La cellule de ce qui s'étend sur `etendueM` autour du point (`x`, `z`) : le plus petit carré qui le tienne. */
    de(x: number, z: number, etendueM: number): Cellule {
      let cote = COTE_M;
      while (cote < etendueM) cote *= 4;
      const cle = cleDe(cote, x, z), deja = carres.get(cle);
      if (deja) return deja;
      const cellule: Cellule = { boite: new Box3(), dessins: 0, cachee: false, devant: true };
      carres.set(cle, cellule);
      return cellule;
    },
    occuper(cellule: Cellule) { cellule.dessins++; toutes.add(cellule); aTrier = true; },
    quitter(cellule: Cellule) { if (!--cellule.dessins) toutes.delete(cellule); },
    /** Les murs cachent à `regard` ce qui se tient autour de `point`. */
    cachent(point: Vector3, regard: Frustum): boolean {
      const cellule = carres.get(cleDe(COTE_M, point.x, point.z));
      return !!cellule?.cachee && deLOeil(regard) && cellule.boite.containsPoint(point);
    },
    /** Une cellule a paru, ou s'est cachée. */
    perimer() { aTrier = true; },
    /** Marque les cellules que `regard` a devant lui, et rend le numéro de ce tri. */
    trier(regard: Frustum): number {
      if (!aTrier && memes(trie, regard)) return tris;
      trie.copy(regard);
      aTrier = false;
      const parLOeil = deLOeil(regard);
      for (const c of toutes) c.devant = !(parLOeil && c.cachee) && regard.intersectsSphere(c.boite.getBoundingSphere(sphere)) && regard.intersectsBox(c.boite);
      return ++tris;
    },
  };
}
export type Cellules = ReturnType<typeof tracerLesCellules>;

const projection = new Matrix4(), regard = new Frustum();
/** Ce que `vue` a devant elle, jusqu'à la prochaine demande. */
export const regardDe = (vue: Camera) => regard.setFromProjectionMatrix(projection.multiplyMatrices(vue.projectionMatrix, vue.matrixWorldInverse), vue.coordinateSystem, vue.reversedDepth);
