/** Les lots du bâti réunis dans les mêmes réserves de la carte graphique : d'une matière, ou de toutes les ombres pleines, une image ne
 *  demande qu'un dessin par réserve, réduit aux cellules que l'œil, ou l'ombre, a devant lui. MyEdO/game#7374 */
import { Box3, BufferAttribute, type Frustum, type Group, type Material, Mesh, Sphere, Vector3, type WebGLRenderer } from 'three';
import { estUneVitre, type LotDeBati } from '../../src/noyau/index';
import { type Cellule, type Cellules, regardDe } from './cellules';
import { enDixBits } from './lotDuBati';
import { type Champ, creuserDesReserves, dessinsDUneReserve, envoisDuBati, suitesDIndices } from './reserves';

/** Les indices par sommet d'un bâti fait de pans : six pour quatre, et un peu de marge. */
const INDICES_PAR_SOMMET = 1.55;

/** Ce qu'un lot dessine dans une cellule. */
interface Tranche { cellule: Cellule; indice: number; indices: number }
/** Un lot versé : sa sphère, et s'il se montre. */
export interface LotVerse { readonly sphere: Sphere; montre: boolean }
/** Ce qu'un maillage montre, cellule par cellule. */
type Rangees = Map<Cellule, Set<Tranche>>;
function montrer(rangees: Rangees, tranches: readonly Tranche[], oui: boolean) {
  for (const t of tranches) {
    const siennes = rangees.get(t.cellule) ?? rangees.set(t.cellule, new Set()).get(t.cellule)!;
    if (oui) siennes.add(t);
    else if (siennes.delete(t) && !siennes.size) rangees.delete(t.cellule);
  }
}

const boite = new Box3(), point = new Vector3();
const TRIANGLES_PAR_PASSE = 2048;
/** Des triangles rangés par cellule : leurs indices, et ce que chaque cellule en tient. */
function* triParCellule({ positions, indices }: { positions: ArrayLike<number>; indices?: ArrayLike<number> }, cellules: Cellules) {
  const nombre = indices?.length ?? positions.length / 3;
  const parCellule = new Map<Cellule, number[]>();
  for (let t = 0; t < nombre; t += 3) {
    if (t && t % (3 * TRIANGLES_PAR_PASSE) === 0) yield;
    boite.makeEmpty();
    for (let k = 0; k < 3; k++) boite.expandByPoint(point.fromArray(positions, 3 * (indices ? indices[t + k] : t + k)));
    const { min, max } = boite, cellule = cellules.de((min.x + max.x) / 2, (min.z + max.z) / 2, Math.max(max.x - min.x, max.z - min.z));
    cellule.boite.union(boite);
    const siens = parCellule.get(cellule);
    if (siens) siens.push(t);
    else parCellule.set(cellule, [t]);
  }
  const ranges = new Uint32Array(nombre), tranches: Tranche[] = [];
  let n = 0;
  for (const [cellule, triangles] of parCellule) {
    tranches.push({ cellule, indice: n, indices: 3 * triangles.length });
    for (const t of triangles) {
      if (n && n % (3 * TRIANGLES_PAR_PASSE) === 0) yield;
      for (let k = 0; k < 3; k++) ranges[n++] = indices ? indices[t + k] : t + k;
    }
  }
  return { ranges, tranches };
}

/** Le bâti rend la main entre deux lots. */
function trierUnLot(lot: LotDeBati, cellules: Cellules) {
  const tri = triParCellule(lot, cellules);
  let passe = tri.next();
  while (!passe.done) passe = tri.next();
  return passe.value;
}

/** La sphère du milieu de la boîte de `positions`. */
function sphereDe(positions: Float32Array): Sphere {
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < positions.length; i++) { const k = i % 3; if (positions[i] < lo[k]) lo[k] = positions[i]; if (positions[i] > hi[k]) hi[k] = positions[i]; }
  const [x, y, z] = lo.map((v, k) => (v + hi[k]) / 2);
  let r2 = 0;
  for (let i = 0; i < positions.length; i += 3) r2 = Math.max(r2, (positions[i] - x) ** 2 + (positions[i + 1] - y) ** 2 + (positions[i + 2] - z) ** 2);
  return new Sphere(new Vector3(x, y, z), Math.sqrt(r2));
}

/** Fait que `maillage`, qui ne bouge pas, ne dessine de ses `rangees` que celles des cellules que l'œil, ou l'ombre, a devant lui, et ne se peint que s'il est `peint`. */
function dessinerParCellules(rendu: WebGLRenderer, cellules: Cellules, maillage: Mesh, rangees: Rangees, long: boolean, peint = true) {
  const gl = rendu.getContext() as WebGL2RenderingContext, multiple = rendu.extensions.get('WEBGL_multi_draw') as WEBGL_multi_draw | null, suites = suitesDIndices(long ? 4 : 2), genre = long ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT;
  // Le dessin que three demande est vide ; il laisse prêts le programme et les tampons, et `dessiner` prend la suite.
  maillage.geometry.setDrawRange(0, 0);
  let fait = 0;
  const trier = (regard: Frustum) => {
    const tri = cellules.trier(regard);
    if (tri === fait) return suites.n > 0;
    fait = tri;
    suites.oublier();
    for (const [cellule, tranches] of rangees) if (cellule.devant) for (const { indice, indices } of tranches) suites.ajouter(indice, indices);
    return suites.n > 0;
  };
  const dessiner = () => {
    const { debuts, nombres, n } = suites;
    let total = 0;
    for (let i = 0; i < n; i++) total += nombres[i];
    if (multiple) multiple.multiDrawElementsWEBGL(gl.TRIANGLES, nombres, 0, genre, debuts, 0, n);
    else for (let i = 0; i < n; i++) gl.drawElements(gl.TRIANGLES, nombres[i], genre, debuts[i]);
    rendu.info.update(total, gl.TRIANGLES, 1);
  };
  Object.assign(maillage, { matrixAutoUpdate: false, intersectsFrustum: trier });
  if (peint) {
    maillage.onBeforeRender = (_, __, vue) => { trier(regardDe(vue)); };
    maillage.onAfterRender = dessiner;
  }
  maillage.onBeforeShadow = (_, __, ___, vue) => { trier(regardDe(vue)); };
  maillage.onAfterShadow = dessiner;
}

/** Range `maillage`, posé à l'origine, dans les `cellules` : il ne se dessine plus d'un bloc. */
export async function ranger(rendu: WebGLRenderer, cellules: Cellules, maillage: Mesh, respirer: () => Promise<void>) {
  const { geometry: g } = maillage, positions = g.getAttribute('position');
  const tri = triParCellule({ positions: positions.array, indices: g.index?.array }, cellules);
  let passe = tri.next();
  while (!passe.done) {
    await respirer();
    passe = tri.next();
  }
  const { ranges, tranches } = passe.value;
  for (const { cellule } of tranches) cellules.occuper(cellule);
  g.setIndex(new BufferAttribute(ranges, 1));
  const rangees: Rangees = new Map();
  montrer(rangees, tranches, true);
  dessinerParCellules(rendu, cellules, maillage, rangees, true);
}

/** Les bassins d'une ville, dessinés dans `ensemble`, qui ne bouge pas. */
export function creuserLesBassins(rendu: WebGLRenderer, cellules: Cellules, ensemble: Group, matiere: (nom: string, dedans?: boolean) => Promise<Material>) {
  const gl = rendu.getContext() as WebGL2RenderingContext;
  const CHAMPS: readonly (Champ & { de: (lot: LotDeBati) => ArrayBufferView | undefined })[] = [
    { nom: 'position', par: 3, octets: 4, genre: gl.FLOAT, normalise: false, de: (lot) => lot.positions },
    { nom: 'normal', par: 4, octets: 1, genre: gl.BYTE, normalise: true, de: (lot) => lot.normales },
    { nom: 'uv', par: 2, octets: 4, genre: gl.FLOAT, normalise: false, de: (lot) => lot.uv },
    { nom: 'color', par: 4, octets: 1, genre: gl.UNSIGNED_INT_2_10_10_10_REV, normalise: true, de: (lot) => enDixBits(lot.couleurs) },
    { nom: 'usure', par: 4, octets: 1, genre: gl.UNSIGNED_BYTE, normalise: true, de: (lot) => lot.usures },
  ];
  const envois = envoisDuBati(gl);
  const creuser = (champs: readonly Champ[]) => creuserDesReserves(rendu, champs, INDICES_PAR_SOMMET, ({ geometrie, octetsDIndice }) => dessinsDUneReserve((m, { peint, ombre }) => {
    const maillage = new Mesh(geometrie, m), rangees: Rangees = new Map();
    maillage.castShadow = ombre;
    maillage.receiveShadow = true;
    dessinerParCellules(rendu, cellules, maillage, rangees, octetsDIndice === 4, peint);
    ensemble.add(maillage);
    return rangees;
  }), envois);
  const usees = creuser(CHAMPS), neuves = creuser(CHAMPS.filter(({ nom }) => nom !== 'usure'));
  /** Les tranches d'un lot, publiées après l'envoi de ses tableaux. */
  const suivre = (tranches: readonly Tranche[], sphere: Sphere, dessins: readonly Rangees[], rendre: () => void) => {
    let montre = false;
    const lot: LotVerse = {
      sphere,
      get montre() { return montre; },
      set montre(oui) {
        if (oui === montre) return;
        if (oui) envois.vider();
        montre = oui;
        for (const rangees of dessins) montrer(rangees, tranches, oui);
        cellules.perimer();
      },
    };
    for (const { cellule } of tranches) cellules.occuper(cellule);
    return { lot, oublier() { lot.montre = false; rendre(); for (const { cellule } of tranches) cellules.quitter(cellule); } };
  };
  return {
    vider: envois.vider,
    /** Verse `lot`, caché ; `oublier` rend sa place. */
    async verser(lot: LotDeBati): Promise<{ lot: LotVerse; oublier(): void }> {
      const m = await matiere(lot.mat, lot.portee === 'dedans'), { ranges, tranches } = trierUnLot(lot, cellules);
      const { occupe, dessin, rendre } = (lot.usures ? usees : neuves).verser({ sommets: lot.positions.length / 3, valeurs: CHAMPS.flatMap(({ de }) => de(lot) ?? []), indices: ranges });
      for (const t of tranches) t.indice += occupe.indice;
      return suivre(tranches, sphereDe(lot.positions), dessin(m, { peint: true, ombre: !estUneVitre(lot.mat) && lot.mat !== 'street' }), rendre);
    },
  };
}
export type Bassins = ReturnType<typeof creuserLesBassins>;
