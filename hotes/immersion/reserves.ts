/** Les réserves de sommets de la carte graphique : des dessins de mêmes champs s'y versent l'un après l'autre, et s'en retirent.
 *  MyEdO/game#7374 */
import {
  type BufferAttribute,
  BufferGeometry,
  GLBufferAttribute,
  type Material,
  MeshBasicMaterial,
  type Side,
  Sphere,
  Vector3,
  type WebGLRenderer,
} from 'three';

/** Les sommets d'une réserve : la moitié de ce qui est déjà versé avant elle, entre ces deux bornes. */
const SOMMETS = { auMoins: 1 << 16, auPlus: 1 << 20 };
/** Les indices d'une réserve par sommet : ceux d'un pan de quatre sommets, et un tiers de marge. */
const INDICES_PAR_SOMMET = 2;

/** Une place dans un tampon. */
interface Plage { debut: number; taille: number }
/** Partage `taille` éléments en plages, rendues puis reprises. */
export function partage(taille: number) {
  let libres: Plage[] = [{ debut: 0, taille }];
  return {
    prendre(voulue: number): number | undefined {
      const libre = libres.find((p) => p.taille >= voulue);
      if (!libre) return undefined;
      const { debut } = libre;
      libre.debut += voulue;
      libre.taille -= voulue;
      libres = libres.filter((p) => p.taille);
      return debut;
    },
    rendre(debut: number, prise: number) {
      libres = [...libres, { debut, taille: prise }].sort((a, b) => a.debut - b.debut).reduce<Plage[]>((suite, p) => {
        const avant = suite[suite.length - 1];
        if (suite.length && avant.debut + avant.taille === p.debut) avant.taille += p.taille;
        else suite.push(p);
        return suite;
      }, []);
    },
  };
}

/** Un champ des sommets : ses canaux, et leur type chez WebGL. */
export interface Champ { nom: string; par: number; genre: GLenum; octets: 1 | 2 | 4; normalise: boolean }
/** Des sommets à verser : les valeurs de chaque champ, dans l'ordre des champs de la réserve, et leurs triangles. */
export interface Versement { sommets: number; valeurs: readonly ArrayBufferView[]; indices: Uint32Array }
/** Ce qu'un versement occupe. */
export interface Occupe { sommet: number; sommets: number; indice: number; indices: number }

function uneReserve(rendu: WebGLRenderer, champs: readonly Champ[], sommetsAuPlus: number, indicesAuPlus: number) {
  const gl = rendu.getContext() as WebGL2RenderingContext, geometrie = new BufferGeometry(), sommets = partage(sommetsAuPlus), indices = partage(indicesAuPlus);
  const long = sommetsAuPlus > 1 << 16, octetsDIndice: 2 | 4 = long ? 4 : 2;
  const tampon = (octets: number, cible: GLenum) => {
    const t = gl.createBuffer()!, ouvert = gl.getParameter(gl.VERTEX_ARRAY_BINDING) as WebGLVertexArrayObject | null;
    gl.bindVertexArray(null);
    gl.bindBuffer(cible, t);
    gl.bufferData(cible, octets, gl.STATIC_DRAW);
    gl.bindBuffer(cible, null);
    gl.bindVertexArray(ouvert);
    return t;
  };
  const verser = (t: WebGLBuffer, octet: number, valeurs: ArrayBufferView) => { gl.bindBuffer(gl.COPY_WRITE_BUFFER, t); gl.bufferSubData(gl.COPY_WRITE_BUFFER, octet, valeurs); };
  const siens = champs.map((c) => ({ ...c, tampon: tampon(sommetsAuPlus * c.par * c.octets, gl.ARRAY_BUFFER) })), desIndices = tampon(indicesAuPlus * octetsDIndice, gl.ELEMENT_ARRAY_BUFFER);
  const attribut = (t: WebGLBuffer, genre: GLenum, par: number, octets: 1 | 2 | 4, combien: number, normalise = false) => new GLBufferAttribute(t, genre, par, octets, combien, normalise) as unknown as BufferAttribute;
  for (const c of siens) geometrie.setAttribute(c.nom, attribut(c.tampon, c.genre, c.par, c.octets, sommetsAuPlus, c.normalise));
  geometrie.setIndex(attribut(desIndices, long ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT, 1, octetsDIndice, indicesAuPlus));
  geometrie.boundingSphere = new Sphere(new Vector3(), Infinity);
  return {
    geometrie, octetsDIndice,
    verser({ sommets: combien, valeurs, indices: triangles }: Versement): Occupe | undefined {
      const sommet = sommets.prendre(combien);
      if (sommet === undefined) return undefined;
      const indice = indices.prendre(triangles.length);
      if (indice === undefined) { sommets.rendre(sommet, combien); return undefined; }
      siens.forEach((c, i) => verser(c.tampon, sommet * c.par * c.octets, valeurs[i]));
      verser(desIndices, indice * octetsDIndice, long ? triangles.map((i) => i + sommet) : Uint16Array.from(triangles, (i) => i + sommet));
      return { sommet, sommets: combien, indice, indices: triangles.length };
    },
    rendre({ sommet, sommets: combien, indice, indices: triangles }: Occupe) { sommets.rendre(sommet, combien); indices.rendre(indice, triangles); },
  };
}
export type Reserve = ReturnType<typeof uneReserve>;

/** Ce que rend un versement dans `reserve`. Rien n'y retient ses tableaux, que la carte graphique a pris. */
const verse = <T>({ reserve, dessin }: { reserve: Reserve; dessin: T }, occupe: Occupe) => ({ occupe, dessin, rendre: () => reserve.rendre(occupe) });
/** Des réserves de mêmes `champs`, chacune au dessin que lui fait `dessiner`. */
export function creuserDesReserves<T>(rendu: WebGLRenderer, champs: readonly Champ[], dessiner: (reserve: Reserve) => T) {
  const reserves: { reserve: Reserve; dessin: T }[] = [];
  let creuses = 0;
  return {
    verser(versement: Versement): { occupe: Occupe; dessin: T; rendre(): void } {
      for (const r of reserves) { const occupe = r.reserve.verser(versement); if (occupe) return verse(r, occupe); }
      const taille = Math.max(versement.sommets, Math.min(SOMMETS.auPlus, Math.max(SOMMETS.auMoins, creuses / 2)));
      creuses += taille;
      const reserve = uneReserve(rendu, champs, taille, Math.max(versement.indices.length, INDICES_PAR_SOMMET * taille)), neuve = { reserve, dessin: dessiner(reserve) };
      reserves.push(neuve);
      return verse(neuve, reserve.verser(versement)!);
    },
  };
}
/** Ce qu'un dessin donne à voir : sa matière, son ombre, ou les deux. */
export interface Visee { peint: boolean; ombre: boolean }
const pleines = new Map<Side, Material>();
const pleine = (side: Side) => pleines.get(side) ?? pleines.set(side, new MeshBasicMaterial({ name: 'ombre', side })).get(side)!;
/** Les dessins d'une réserve, un par matière ; toutes les matières pleines portent leur ombre d'un seul. */
export function dessinsDUneReserve<T>(dessiner: (matiere: Material, visee: Visee) => T) {
  const tous = new Map<string, T>();
  const un = (m: Material, visee: Visee) => {
    const cle = `${m.uuid}|${visee.peint}|${visee.ombre}`;
    if (!tous.has(cle)) tous.set(cle, dessiner(m, visee));
    return tous.get(cle)!;
  };
  return (m: Material, visee: Visee): readonly T[] => (m.alphaTest > 0 ? [un(m, visee)]
    : [...(visee.peint ? [un(m, { peint: true, ombre: false })] : []), ...(visee.ombre ? [un(pleine(m.side), { peint: false, ombre: true })] : [])]);
}
/** Une table de WebGL à la taille double, ses valeurs gardées. */
export function doubler<T extends Int32Array | Uint32Array | Float32Array>(table: T): T {
  const deux = new (table.constructor as new (n: number) => T)(2 * table.length);
  deux.set(table);
  return deux;
}
/** Ce qu'une réserve dessine d'un coup : `ajouter` chaque suite d'indices, `oublier` les reprend toutes. */
export function suitesDIndices(octetsDIndice: number) {
  const suites = {
    debuts: new Int32Array(16), nombres: new Int32Array(16), n: 0,
    oublier() { suites.n = 0; },
    ajouter(indice: number, indices: number) {
      if (suites.n === suites.debuts.length) { suites.debuts = doubler(suites.debuts); suites.nombres = doubler(suites.nombres); }
      suites.debuts[suites.n] = indice * octetsDIndice;
      suites.nombres[suites.n++] = indices;
    },
  };
  return suites;
}
