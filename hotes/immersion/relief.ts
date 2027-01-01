/** Le sol plat d'une scène levé sur ses courbes de niveau (`altitudeDeLaScene`). MyEdO/game#7264 */
import { BufferAttribute, BufferGeometry, DataTexture, DataUtils, HalfFloatType, LinearFilter, RedFormat, ShapeUtils, Vector2, Vector4 } from 'three';
import { aireOrientee, coupeSelonLEcart, resteSansConvexes, type SommetAAttributs } from '../../src/geometry/contour';
import { boiteDe, indexDeBoites } from '../../src/geometry/indexDeBoites';
import type { AltitudeDeLaScene, SolBati } from '../../src/noyau/index';
import { rendreALEnvoi } from './texturesCompressees';
import { sommetAPlat } from './monde';

/** Le côté (m) d'une cellule d'index. */
const CELLULE_M = 8;
/** La longueur (m) au plus d'une tranche de sol plat. */
const TRANCHE_M = 64;
/** Nombre de triangles ou de mailles entre deux consultations du budget de la visite. */
const PAS_DU_RELIEF = 32;

type Polygone = readonly SommetAAttributs[];
/** L'altitude (m) et la normale du sol en un point. */
type Pose = readonly [altitude: number, nx: number, ny: number, nz: number];
const PLAT: Pose = [0, 0, 1, 0];
/** L'altitude (m) du sol au nœud `i`, `j` de la scène, en mètres. */
type Hauteur = (i: number, j: number) => number;

const part = (p: Polygone, ecart: (s: SommetAAttributs) => number): readonly [Polygone, Polygone] => {
  const [garde, reste] = coupeSelonLEcart(p, p.map(ecart));
  return [garde, reste];
};
const etendue = (p: Polygone, axe: 0 | 1) => {
  let debut = Infinity, fin = -Infinity;
  for (const s of p) { debut = Math.min(debut, s[axe]); fin = Math.max(fin, s[axe]); }
  return [debut, fin] as const;
};
/** Le polygone CONVEXE `p` en tranches d'un mètre le long de `axe`, chacune avec son rang ; celles que `unies` dit se suivent en une
 *  seule, de `TRANCHE_M` au plus. */
function* tranches(p: Polygone, axe: 0 | 1, unies: (rang: number) => boolean = () => false): Generator<readonly [rang: number, tranche: Polygone, unie: boolean]> {
  const [debut, fin] = etendue(p, axe);
  let reste = p;
  for (let i = Math.floor(debut); i < fin && reste.length > 2; i++) {
    const rang = i, unie = unies(i);
    if (unie) while (i + 1 < fin && i + 1 - rang < TRANCHE_M && unies(i + 1)) i++;
    const borne = i + 1, [suite, tranche] = part(reste, (s) => s[axe] - borne);
    if (tranche.length > 2) yield [rang, tranche, unie];
    reste = suite;
  }
}

/** Le relief d'une scène d'origine `origine` : son altitude relevée au mètre, qui lève les sols (`epouser`) et que lisent
 *  les matières (`carte`, au `cadre` ouest, nord, largeur, profondeur du relevé). */
export async function reliefDuSol(altitude: AltitudeDeLaScene, origine: { x: number; z: number }, respirer: () => Promise<void>) {
  const { etendue } = altitude;
  const i0 = Math.floor(etendue.x0 - origine.x) - 1, j0 = Math.floor(etendue.y0 - origine.z) - 1;
  const colonnes = Math.ceil(etendue.x1 - origine.x) + 2 - i0, rangs = Math.ceil(etendue.y1 - origine.z) + 2 - j0;
  const relever = async (lire: (x: number, z: number) => number) => {
    const valeurs = new Float32Array(colonnes * rangs);
    for (let j = 0; j < rangs; j++) {
      for (let i = 0; i < colonnes; i++) valeurs[j * colonnes + i] = lire(i0 + i + origine.x, j0 + j + origine.z);
      await respirer();
    }
    return valeurs;
  };
  const hauteurs = await relever(altitude.nue);
  const hauteur: Hauteur = (i, j) => (i < i0 || j < j0 || i >= i0 + colonnes || j >= j0 + rangs ? 0 : hauteurs[(j - j0) * colonnes + i - i0]);
  const carte = new DataTexture(Uint16Array.from(await relever(altitude.rue), DataUtils.toHalfFloat), colonnes, rangs, RedFormat, HalfFloatType);
  carte.minFilter = carte.magFilter = LinearFilter;
  carte.needsUpdate = true;
  const dessusDe = indexerLesSols(altitude, origine);
  return {
    epouser: (geometrie: BufferGeometry, respirer?: () => Promise<void>) => epouserLeRelief(geometrie, altitude, origine, hauteur, dessusDe, respirer),
    // Un texel se lit en son milieu : le nœud `i0` est au milieu du premier.
    carte: rendreALEnvoi(carte), cadre: new Vector4(i0 + origine.x - 0.5, j0 + origine.z - 0.5, colonnes, rangs),
  };
}

/** Le plan de trois points du sol, non alignés, `h` leur altitude. */
function planDe([a, b, c]: readonly { x: number; y: number; h: number }[]): (s: SommetAAttributs) => Pose {
  const d = (b.x - a.x) * (c.y - a.y) - (c.x - a.x) * (b.y - a.y);
  const u = ((b.h - a.h) * (c.y - a.y) - (c.h - a.h) * (b.y - a.y)) / d, v = ((c.h - a.h) * (b.x - a.x) - (b.h - a.h) * (c.x - a.x)) / d, l = Math.hypot(u, 1, v);
  return (s) => [a.h + u * (s[0] - a.x) + v * (s[1] - a.y), -u / l, 1 / l, -v / l];
}

function indexerLesSols(altitude: AltitudeDeLaScene, origine: { x: number; z: number }) {
  /** Les sols bâtis en triangles, chacun sur son plan, une couche couvrant celles qui la suivent. */
  const triangles = (sols: readonly Pick<SolBati, 'contour' | 'altitude' | 'marches'>[]) => sols.flatMap((s) => {
    const contour = s.contour.map((p) => ({ x: p.x - origine.x, y: p.y - origine.z }));
    return ShapeUtils.triangulateShape(contour.map((p) => new Vector2(p.x, p.y)), []).map((t) => {
      const convexe = t.map((k) => contour[k]), direct = aireOrientee(convexe) < 0 ? convexe.reverse() : convexe;
      return { convexe: direct, plan: s.marches ? undefined : planDe(direct.map(({ x, y }) => ({ x, y, h: s.altitude(x + origine.x, y + origine.z) }))) };
    });
  });
  return indexDeBoites([altitude.maisons.map((m) => ({ contour: m.contour, altitude: () => m.altitude })), ...altitude.solsBatis.map((s) => [s])]
    .flatMap((sols, couche) => triangles(sols).map((t) => [boiteDe(t.convexe), { ...t, couche }] as const)), CELLULE_M);
}

type DessusDe = ReturnType<typeof indexerLesSols>;
type Triangle = { convexe: { x: number; y: number }[]; plan: ReturnType<typeof planDe> | undefined };

/** Les triangles à plat de `geometrie` refendus en mailles d'un mètre et levés à l'altitude du sol, au niveau d'une maison
 *  sous elle, sur le plan d'une terrasse ou d'une montée ailleurs ; un triangle debout se lève par ses sommets. */
async function epouserLeRelief(geometrie: BufferGeometry, altitude: AltitudeDeLaScene, origine: { x: number; z: number }, hauteur: Hauteur, dessusDe: DessusDe, respirer?: () => Promise<void>): Promise<BufferGeometry> {
  const source = geometrie.index ? geometrie.toNonIndexed() : geometrie;
  const position = source.getAttribute('position'), normale = source.getAttribute('normal');
  const noms = Object.keys(source.attributes).filter((n) => n !== 'position' && n !== 'normal');
  const { x0, y0, x1, y1 } = altitude.etendue, levee = { x0: x0 - origine.x, y0: y0 - origine.z, x1: x1 - origine.x, y1: y1 - origine.z };
  const noeuds = new Map<number, Pose>();
  const noeud = (i: number, j: number) => {
    const cle = i * 65536 + j;
    let n = noeuds.get(cle);
    if (!n) {
      const x = hauteur(i - 1, j) - hauteur(i + 1, j), z = hauteur(i, j - 1) - hauteur(i, j + 1), l = Math.hypot(x, 2, z);
      noeuds.set(cle, n = [hauteur(i, j), x / l, 2 / l, z / l]);
    }
    return n;
  };
  const positions: number[] = [], normales: number[] = [], attributs = noms.map((): number[] => []);
  const lus = noms.map((nom) => source.getAttribute(nom)), tailles = lus.map((a) => a.itemSize);
  const emettre = (p: Polygone, y: number, pose: (s: SommetAAttributs) => Pose) => {
    if (p.length < 3) return;
    const poses = p.map(pose);
    for (let k = 2; k < p.length; k++) for (const n of [0, k - 1, k]) {
      const s = p[n], [h, nx, ny, nz] = poses[n];
      positions.push(s[0], y + h, s[1]);
      normales.push(nx, ny, nz);
      let rang = 2;
      for (let i = 0; i < noms.length; i++) for (let c = 0; c < tailles[i]; c++) attributs[i].push(s[rang++]);
    }
  };
  /** La moitié `p` d'une maille, sur le plan de ses trois nœuds : `coin`, puis le nœud au bout de l'axe `axe`, puis l'opposé. */
  const poser = (p: Polygone, y: number, i: number, j: number, axe: 0 | 1) => {
    const a = noeud(i, j), b = axe ? noeud(i, j + 1) : noeud(i + 1, j), c = noeud(i + 1, j + 1);
    const pose = (s: SommetAAttributs): Pose => {
      const u = axe ? s[1] - j : s[0] - i, v = axe ? s[0] - i : s[1] - j;
      return [a[0] + u * (b[0] - a[0]) + v * (c[0] - b[0]), a[1] + u * (b[1] - a[1]) + v * (c[1] - b[1]), a[2] + u * (b[2] - a[2]) + v * (c[2] - b[2]), a[3] + u * (b[3] - a[3]) + v * (c[3] - b[3])];
    };
    const [x0, x1] = etendue(p, 0), [z0, z1] = etendue(p, 1);
    const couches: Triangle[][] = [];
    dessusDe({ x: x0, y: z0 }, { x: x1, y: z1 }, (t) => { (couches[t.couche] ??= []).push(t); return false; });
    let restes = [p];
    for (const dessus of Object.values(couches)) {
      for (const reste of restes) for (const { convexe, plan } of dessus) {
        let dedans = reste;
        for (let k = 0; k < 3 && dedans.length > 2; k++) {
          const u = convexe[k], v = convexe[(k + 1) % 3];
          [dedans] = part(dedans, (s) => (v.x - u.x) * (s[1] - u.y) - (v.y - u.y) * (s[0] - u.x));
        }
        // Un escalier a ses marches pour sol.
        if (plan) emettre(dedans, y, plan);
      }
      restes = restes.flatMap((reste) => resteSansConvexes(reste, dessus.map((t) => t.convexe)));
    }
    for (const reste of restes) emettre(reste, y, pose);
  };

  /** La maille `i`, `j` est-elle au plan zéro, rien ne s'y posant qui s'en écarte ? */
  const auPlanZero = (i: number, j: number) => [[i, j], [i + 1, j], [i, j + 1], [i + 1, j + 1]].every(([u, v]) => { const [h, nx, , nz] = noeud(u, v); return !h && !nx && !nz; })
    && !dessusDe({ x: i, y: j }, { x: i + 1, y: j + 1 }, ({ convexe, plan }) => !plan || convexe.some((p) => plan([p.x, p.y])[0] !== 0));

  let travail = 0;
  const groupes: { start: number; count: number; materialIndex?: number }[] = [];
  const sommet = (i: number) => sommetAPlat(position, lus, i);
  for (const { start, count, materialIndex } of source.groups.length ? source.groups : [{ start: 0, count: position.count, materialIndex: 0 }]) {
    const debut = positions.length / 3;
    for (let i = start; i < start + count; i += 3) {
      if (respirer && travail++ % PAS_DU_RELIEF === 0) await respirer();
      const triangle = [0, 1, 2].map((k) => sommet(i + k)), ys = [0, 1, 2].map((k) => position.getY(i + k));
      const [x0, x1] = etendue(triangle, 0), [z0, z1] = etendue(triangle, 1);
      if (x1 <= levee.x0 || x0 >= levee.x1 || z1 <= levee.y0 || z0 >= levee.y1 || ys.some((y) => y !== ys[0])) {
        let k = 0;
        emettre(triangle, 0, (s) => {
          const sien = k++;
          return [ys[sien] + altitude.a(s[0] + origine.x, s[1] + origine.z), normale.getX(i + sien), normale.getY(i + sien), normale.getZ(i + sien)];
        });
        continue;
      }
      let dedans: Polygone = triangle;
      for (const ecart of [(s: SommetAAttributs) => s[0] - levee.x0, (s: SommetAAttributs) => levee.x1 - s[0], (s: SommetAAttributs) => s[1] - levee.y0, (s: SommetAAttributs) => levee.y1 - s[1]]) {
        const [garde, dehors] = part(dedans, ecart);
        emettre(dehors, ys[0], () => PLAT);
        dedans = garde;
      }
      if (dedans.length < 3) continue;
      for (const [u, colonne] of tranches(dedans, 0)) for (const [v, maille, unie] of tranches(colonne, 1, (rang) => auPlanZero(u, rang))) {
        if (respirer && travail++ % PAS_DU_RELIEF === 0) await respirer();
        if (unie) { emettre(maille, ys[0], () => PLAT); continue; }
        const [sous, sur] = part(maille, (s) => s[0] - u - (s[1] - v));
        if (sous.length > 2) poser(sous, ys[0], u, v, 0);
        if (sur.length > 2) poser(sur, ys[0], u, v, 1);
      }
    }
    groupes.push({ start: debut, count: positions.length / 3 - debut, materialIndex });
  }
  const leve = new BufferGeometry();
  leve.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3));
  leve.setAttribute('normal', new BufferAttribute(new Float32Array(normales), 3));
  noms.forEach((nom, i) => leve.setAttribute(nom, new BufferAttribute(new Float32Array(attributs[i]), tailles[i])));
  for (const g of source.groups.length ? groupes : []) leve.addGroup(g.start, g.count, g.materialIndex);
  return leve;
}
