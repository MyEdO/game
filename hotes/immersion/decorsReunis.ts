/** Les décors réunis par matière dans les mêmes réserves de la carte graphique : d'une matière, une image ne demande qu'un dessin,
 *  de chaque pose le modèle qui convient à sa distance, réduit aux cellules que l'œil, ou l'ombre, a devant lui. MyEdO/game#7374 */
import {
  Box3,
  type BufferAttribute,
  type BufferGeometry,
  DataTexture,
  FloatType,
  type Frustum,
  type Group,
  type InterleavedBufferAttribute,
  type Material,
  Matrix4,
  Mesh,
  RedIntegerFormat,
  RGBAFormat,
  Sphere,
  type Texture,
  UnsignedIntType,
  type Vector3,
  type WebGLRenderer,
} from 'three';
import { type Cellule, type Cellules, regardDe } from './cellules';
import type { Compiler } from './prechauffe';
import { type Champ, creuserDesReserves, dessinsDUneReserve, doubler, type Reserve, suitesDIndices, type Visee } from './reserves';

export const DECORS = {
  /** Sous un toit, un décor se dessine à cette distance (m) au plus. */
  dedansM: 30,
  /** L'œil avance de tant (m) avant que le tri se refasse. */
  pasM: 3,
  /** Le rayon, en part de la distance, sous lequel un décor se perd dans les rides de l'eau. */
  dansLeReflet: 0.03,
};

/** Les indices d'un modèle et de ses ébauches, par sommet, mesurés sur les décors d'Ubersreik. */
const INDICES_PAR_SOMMET = 3.1;

/** Un dessin d'un décor, de `deM` à `aM` mètres de l'œil. */
export interface DessinDuDecor extends Visee { geometrie: BufferGeometry; matiere: Material; deM: number; aM: number }
/** Un décor posé. */
export interface DecorPose {
  preparer(compiler: Compiler): Promise<void>;
  /** Le pose aux `poses`, seize nombres chacune, au lieu de là où il était. */
  placer(poses: ArrayLike<number>): void;
  oublier(): void;
}

/** Le côté, multiple de quatre, du carré qui tient `points` points d'une texture. */
const cote = (points: number) => 4 * Math.ceil(Math.sqrt(points) / 4);

/** Les poses d'un groupe de décors, lues des programmes par leur rang. */
function tableDesPoses() {
  let matrices = new Float32Array(16 * 16), texture: DataTexture | undefined, dessus = 0;
  const libres: number[] = [];
  return {
    get texture() {
      if (texture) return texture;
      const c = cote(matrices.length / 4), carre = new Float32Array(4 * c * c);
      carre.set(matrices);
      matrices = carre;
      texture = new DataTexture(matrices, c, c, RGBAFormat, FloatType);
      texture.needsUpdate = true;
      return texture;
    },
    prendre(): number {
      const rang = libres.pop() ?? dessus++;
      if (16 * dessus <= matrices.length) return rang;
      matrices = doubler(matrices);
      texture?.dispose();
      texture = undefined;
      return rang;
    },
    rendre(rang: number) { libres.push(rang); },
    ecrire(rang: number, poses: ArrayLike<number>, pose: number) {
      for (let k = 0; k < 16; k++) matrices[16 * rang + k] = poses[16 * pose + k];
      if (texture) texture.needsUpdate = true;
    },
  };
}
type TableDesPoses = ReturnType<typeof tableDesPoses>;

/** Ce qu'un dessin occupe des indices de sa réserve. */
interface Suite { indice: number; indices: number }

/** Une pose : son rang dans la table, son point, à `ecart` mètres de l'œil, la sphère de ce qui s'y dessine et sa cellule. */
interface Posee { rang: number; x: number; y: number; z: number; ecart: number; sphere: Sphere; cellule: Cellule }

/** Les décors d'une réserve et d'une matière, ou leur ombre, au dessin multiple de three (`BatchedMesh`), dont les tables sont tenues ici. */
class Tirage extends Mesh {
  readonly isBatchedMesh = true;
  readonly _colorsTexture = null;
  private readonly suites;
  private preparation?: Promise<void>;
  private fait = 0;
  private rangs = new Uint32Array(16);
  private indirection = new DataTexture(this.rangs, 4, 4, RedIntegerFormat, UnsignedIntType);
  /** Ce que le tri des distances retient de chaque cellule : les poses, et le modèle de chacune. */
  private readonly retenus = new Map<Cellule, { posees: Posee[]; modeles: Suite[] }>();

  constructor({ geometrie, octetsDIndice }: Reserve, matiere: Material, private readonly visee: Visee, private readonly table: TableDesPoses, private readonly parmi: Cellules) {
    super(geometrie, matiere);
    this.suites = suitesDIndices(octetsDIndice);
    this.castShadow = visee.ombre;
    this.receiveShadow = true;
    this.matrixAutoUpdate = false;
    // Une ombre ne se peint pas.
    this.onBeforeRender = (_, __, vue) => { if (visee.peint) this.intersectsFrustum(regardDe(vue)); else this.fait = this.suites.n = 0; };
    this.onBeforeShadow = (_, __, ___, vue) => { this.intersectsFrustum(regardDe(vue)); };
  }
  get _matricesTexture() { return this.table.texture; }
  get _indirectTexture() { return this.indirection; }
  get _multiDrawStarts() { return this.suites.debuts; }
  get _multiDrawCounts() { return this.suites.nombres; }
  get _multiDrawCount() { return this.suites.n; }

  async preparer(compiler: Compiler) {
    if (!this.visee.peint) return;
    return this.preparation ??= compiler(this).catch((erreur: unknown) => {
      this.preparation = undefined;
      throw erreur;
    });
  }
  oublier() { this.retenus.clear(); }
  retenir(posee: Posee, modele: Suite) {
    const siens = this.retenus.get(posee.cellule);
    if (siens) { siens.posees.push(posee); siens.modeles.push(modele); }
    else this.retenus.set(posee.cellule, { posees: [posee], modeles: [modele] });
  }

  /** Garde ce que `regard` a devant lui. */
  override intersectsFrustum(regard: Frustum): boolean {
    const tri = this.parmi.trier(regard), { suites, retenus } = this, { reflet } = this.parmi;
    if (tri === this.fait) return suites.n > 0;
    this.fait = tri;
    suites.oublier();
    let change = false;
    for (const [cellule, { posees, modeles }] of retenus) {
      if (!cellule.devant) continue;
      for (let i = 0; i < posees.length; i++) {
        const { rang, sphere, ecart } = posees[i], { n } = suites;
        if (reflet && sphere.radius < DECORS.dansLeReflet * ecart) continue;
        // Une lampe n'éclaire qu'un coin de cellule : ce qui ne porte qu'une ombre se trie un par un.
        if (!this.visee.peint && !regard.intersectsSphere(sphere)) continue;
        suites.ajouter(modeles[i].indice, modeles[i].indices);
        if (n >= this.rangs.length) {
          const c = cote(2 * this.rangs.length), plus = new Uint32Array(c * c);
          plus.set(this.rangs);
          this.rangs = plus;
          this.indirection.dispose();
          this.indirection = new DataTexture(plus, c, c, RedIntegerFormat, UnsignedIntType);
          change = true;
        }
        if (this.rangs[n] !== rang) { this.rangs[n] = rang; change = true; }
      }
    }
    if (change) this.indirection.needsUpdate = true;
    return suites.n > 0;
  }
}

const valeurDeMatiere = (v: unknown): unknown => {
  if (typeof v !== 'object' || v === null) return v;
  if ('isTexture' in v) { const t = v as Texture; return [t.source.uuid, t.channel, t.repeat.toArray(), t.offset.toArray(), t.wrapS, t.wrapT, t.colorSpace, t.anisotropy]; }
  return 'toArray' in v ? (v as { toArray(): number[] }).toArray() : v;
};
/** Ce qui distingue une matière d'une autre : ses réglages, ses images et son programme. */
const signatureDe = (m: Material) => JSON.stringify([m.customProgramCacheKey(), ...Object.entries(m).filter(([nom, v]) => nom !== 'uuid' && nom !== 'version' && nom !== '_listeners' && typeof v !== 'function').map(([nom, v]) => [nom, valeurDeMatiere(v)])]);

/** Les valeurs de l'attribut `a` d'un modèle, serrées. */
function valeursDe(a: BufferAttribute | InterleavedBufferAttribute): BufferAttribute['array'] {
  if (!('isInterleavedBufferAttribute' in a)) return (a as BufferAttribute).array;
  const { data, offset, itemSize, count } = a as InterleavedBufferAttribute, serrees = new (data.array.constructor as new (n: number) => BufferAttribute['array'])(count * itemSize);
  for (let i = 0; i < count; i++) for (let k = 0; k < itemSize; k++) serrees[i * itemSize + k] = data.array[i * data.stride + offset + k];
  return serrees;
}

const boite = new Box3();
/** Des sommets versés une fois, à toutes les matières qui les peignent ; chaque géométrie y a sa suite d'indices. */
interface Modele { tirages: (matiere: Material, visee: Visee) => readonly Tirage[]; suites: WeakMap<BufferGeometry, Suite>; rendre(): void; tenu: number }

/** Réunit des décors dans `groupe`, qui ne bouge pas. */
export function reunirLesDecors(rendu: WebGLRenderer, cellules: Cellules, groupe: Group) {
  const gl = rendu.getContext() as WebGL2RenderingContext, table = tableDesPoses(), poses = new Set<{ dessins: readonly { modele: Modele; suite: Suite; tirages: readonly Tirage[]; sphere: Sphere; deM: number; aM: number }[]; abrite: boolean; posees: Posee[] }>();
  const GENRES = new Map<unknown, GLenum>([[Float32Array, gl.FLOAT], [Int8Array, gl.BYTE], [Uint8Array, gl.UNSIGNED_BYTE], [Int16Array, gl.SHORT], [Uint16Array, gl.UNSIGNED_SHORT]]);
  const familles = new Map<string, ReturnType<typeof creuserDesReserves<ReturnType<typeof dessinsDUneReserve<Tirage>>>>>(), matieres = new Map<string, Material>(), modeles = new Map<string, Modele>(), rangs = new WeakMap<object, number>(), tirages: Tirage[] = [];
  const matrice = new Matrix4(), sphere = new Sphere();
  let oeil: Vector3 | undefined, coupe = 0, somme = 0, dernierRang = 0;

  const communeDe = (m: Material) => { const signature = signatureDe(m); return matieres.get(signature) ?? matieres.set(signature, m).get(signature)!; };
  /** Verse les `geometries` de mêmes sommets. */
  function verser(cle: string, geometries: readonly BufferGeometry[]): Modele {
    const [{ attributes }] = geometries, sommets = attributes.position.count;
    const attributs = Object.entries(attributes).sort(([a], [b]) => a.localeCompare(b)).map(([nom, a]) => ({ nom, a, valeurs: valeursDe(a) }));
    const champs = attributs.map(({ nom, a, valeurs }): Champ => ({ nom, par: a.itemSize, genre: GENRES.get(valeurs.constructor)!, octets: valeurs.BYTES_PER_ELEMENT as Champ['octets'], normalise: a.normalized }));
    const famille = JSON.stringify(champs);
    const reserves = familles.get(famille) ?? familles.set(famille, creuserDesReserves(rendu, champs, INDICES_PAR_SOMMET, (reserve) => dessinsDUneReserve((m, visee) => {
      const tirage = new Tirage(reserve, m, visee, table, cellules);
      tirages.push(tirage);
      groupe.add(tirage);
      return tirage;
    }))).get(famille)!;
    const triangles = geometries.map(({ index }) => index?.array ?? Uint32Array.from({ length: sommets }, (_, i) => i)), indices = new Uint32Array(triangles.reduce((n, t) => n + t.length, 0)), suites = new WeakMap<BufferGeometry, Suite>();
    let n = 0;
    for (const [i, t] of triangles.entries()) { suites.set(geometries[i], { indice: n, indices: t.length }); indices.set(t, n); n += t.length; }
    const { occupe, dessin, rendre } = reserves.verser({ sommets, valeurs: attributs.map(({ valeurs }) => valeurs), indices });
    for (const g of geometries) suites.get(g)!.indice += occupe.indice;
    return { tirages: dessin, tenu: 0, suites, rendre() { rendre(); modeles.delete(cle); } };
  }
  /** Le modèle de chaque dessin ; ceux qui ne diffèrent que de leurs triangles ou de leur matière partagent leurs sommets. */
  function modelesDe(dessins: readonly DessinDuDecor[]) {
    const groupes = new Map<string, DessinDuDecor[]>(), rang = (o: object) => { const r = rangs.get(o) ?? ++dernierRang; rangs.set(o, r); return r; };
    for (const d of dessins) {
      const cle = Object.values(d.geometrie.attributes).map(rang).join();
      const siens = groupes.get(cle);
      if (siens) siens.push(d);
      else groupes.set(cle, [d]);
    }
    return [...groupes].flatMap(([sommets, siens]) => {
      const geometries = [...new Set(siens.map(({ geometrie }) => geometrie))], cle = [sommets, ...geometries.map(rang)].join();
      const modele = modeles.get(cle) ?? modeles.set(cle, verser(cle, geometries)).get(cle)!;
      modele.tenu++;
      return siens.map(({ geometrie, matiere, peint, ombre, deM, aM }) => {
        if (!geometrie.boundingSphere) geometrie.computeBoundingSphere();
        return { modele, suite: modele.suites.get(geometrie)!, tirages: modele.tirages(communeDe(matiere), { peint, ombre }), sphere: geometrie.boundingSphere!, deM, aM };
      });
    });
  }
  return {
    /** Un décor à poser, de ses `dessins`, `abrite` ou sous le ciel. */
    decor(dessins: readonly DessinDuDecor[], abrite: boolean): DecorPose {
      const siens = { abrite, posees: [] as Posee[], dessins: modelesDe(dessins.filter(({ matiere }) => matiere.visible)) };
      poses.add(siens);
      const placer = (neuves: ArrayLike<number>) => {
        oeil = undefined;
        const n = neuves.length / 16;
        for (const { rang, cellule } of siens.posees.splice(n)) { table.rendre(rang); cellules.quitter(cellule); }
        for (let i = 0; i < n; i++) {
          const avant = siens.posees[i] as Posee | undefined, rang = avant?.rang ?? table.prendre();
          table.ecrire(rang, neuves, i);
          matrice.fromArray(neuves, 16 * i);
          const tenue = new Sphere();
          for (const d of siens.dessins) tenue.union(sphere.copy(d.sphere).applyMatrix4(matrice));
          const [x, y, z] = [neuves[16 * i + 12], neuves[16 * i + 13], neuves[16 * i + 14]], cellule = cellules.de(x, z, 2 * tenue.radius);
          cellule.boite.union(tenue.getBoundingBox(boite));
          cellules.occuper(cellule);
          if (avant) cellules.quitter(avant.cellule);
          siens.posees[i] = { rang, x, y, z, ecart: 0, sphere: tenue, cellule };
        }
      };
      return {
        async preparer(compiler) {
          await Promise.all(siens.dessins.flatMap((d) => d.tirages.map((t) => t.preparer(compiler))));
        },
        placer,
        oublier() {
          placer([]);
          poses.delete(siens);
          for (const modele of new Set(siens.dessins.map((d) => d.modele))) if (!--modele.tenu) modele.rendre();
        },
      };
    },
    /** Garde de chaque décor le dessin qui convient à sa distance de l'œil `depuis`, ce qui est sous un toit jusqu'à `dedansM` quand la ville est
     *  coupée au-dessus de lui, et dit si l'un d'eux a paru, changé de dessin ou disparu. */
    suivre(depuis: Vector3, dedansM = 0): boolean {
      if (oeil && dedansM === coupe && oeil.distanceTo(depuis) < DECORS.pasM) return false;
      [oeil, coupe] = [depuis.clone(), dedansM];
      for (const tirage of tirages) tirage.oublier();
      let suite = 0;
      for (const { dessins, abrite, posees } of poses) {
        const portee = abrite ? Math.max(DECORS.dedansM, dedansM) : Infinity;
        for (const posee of posees) {
          const { rang, x, y, z } = posee, ecart = posee.ecart = Math.hypot(x - depuis.x, y - depuis.y, z - depuis.z);
          if (ecart >= portee) continue;
          for (let k = 0; k < dessins.length; k++) {
            const { tirages: siens, suite: sienne, deM, aM } = dessins[k];
            if (ecart < deM || ecart >= aM) continue;
            for (const tirage of siens) tirage.retenir(posee, sienne);
            suite = (31 * suite + 8 * rang + k) | 0;
          }
        }
      }
      const change = suite !== somme;
      somme = suite;
      cellules.perimer();
      return change;
    },
  };
}
export type DecorsReunis = ReturnType<typeof reunirLesDecors>;
