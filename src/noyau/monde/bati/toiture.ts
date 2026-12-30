/**
 * `roofscape` du POC d'Ubersreik (`roofscape.js`, `conduits.js`), porté sur l'atelier injecté (conception V2a-1 § 3.1) :
 * faîtage (`crest`), souches (`flue`), solins et frettes (`fittings`), ferronnerie et lucarnes (`finishRoof`). Les
 * émissions sont de rôle `masse`. La souche, ses solins et sa fumée sont émis ensemble après le choix du foyer.
 */
import { dansLeContour, pointDEcartNul, seCoupent } from '../../../geometry/contour';
import { hash32 } from '../../../lib/hash';
import type { OpDAngle, PlanDeCoupe } from './angles';
import { atelierDeBati, patine, type AtelierDeBati, type PieceDeBati, type PointDeBati } from './atelier';
import type { Comble } from './comble';
import type { lotDe, Plan } from './lot';
import type { Delabrement } from './fenetresEnRuine';
import { lucarneEnRuine, solinEnRuine, soucheEcroulee, tuyauEnRuine } from './toitEnRuine';
import { coifferDeBardeaux } from './tuilesBranlantes';

type Lignes = ReturnType<Comble['lignes']>;
type MaisonLue = ReturnType<typeof lotDe>['maison'];
type Couverture = NonNullable<MaisonLue['couverture']>;

/** L'écart sous lequel une pente, une course ou une demi-portée lue au comble égale le seuil du POC qui la juge (m) :
 *  elles se lisent par différences de hauteurs, la demi-portée de `flue` à 2e-10 près sur `rue-du-48`, et un lot du
 *  relevé peut tomber pile sur le seuil (w = 4,2). */
const PRES = 1e-9;

/** Le lot d'une maison tel que `finishRoof` le lit (`lots` de `city.js`), rattaché à son emprise : ses faîtages
 *  horizontaux (`crest`) et la hauteur de son comble. */
export interface LotDeToiture {
  emprise: string;
  x: number;
  z: number;
  a: number;
  h: number;
  ring: readonly Plan[];
  color: number;
  faitages: Lignes;
  coiffes?: readonly { centre: Plan; rayon: number }[];
  sansFenetres?: boolean;
  /** Le modèle des lucarnes, une sur chaque pan qui s'y prête, sans tirage. */
  lucarnes?: MaisonLue['lucarnes'];
  comble: Pick<Comble, 'hauteur'>;
  type: string;
  seed: number;
  delabrement?: MaisonLue['delabrement'];
}

export interface Toiture {
  crest(x: number, z: number, a: number, lignes: Lignes, color: number, couverture?: Couverture, ruine?: { degre: Delabrement; hauteur: Comble['hauteur'] }): Lignes;
  flue(emprise: string, x: number, z: number, a: number, X: number, Z: number, h: number, rise: number, toit: Pick<Comble, 'hauteur' | 'lignes'>, seed: number, type: string, rive?: boolean, delabrement?: MaisonLue['delabrement']): Souche;
  finishRoof(lot: LotDeToiture): OpDAngle[];
  souches: Souche[];
}

type Frette = [number, number, number, number, number, number];
export interface Souche {
  emprise: string;
  centre: Plan;
  h: number;
  low: number;
  finish: string;
  tint: number;
  x: number;
  z: number;
  a: number;
  X: number;
  Z: number;
  skin: Comble['hauteur'];
  lignes: Lignes;
  high: number;
  w: number;
  d: number;
  pots: boolean;
  positionner(X: number, Z: number): Souche;
  dessiner(): { pieces: readonly PieceDeBati[]; fumee: PointDeBati };
  lucarnes: ((s: Souche) => boolean)[];
  horsDesTours?: (pieces: readonly PieceDeBati[]) => boolean;
  smith: boolean;
  kind: number;
}

/** `conduit` de `conduits.js` : couronnement creux, sans couvercle. */
function conduit(face: AtelierDeBati['face'], x: number, y: number, z: number, width: number, depth: number, height: number, mat: string, color: number, sides = 4) {
  const shape: Plan[] = sides === 4
    ? [[-1, 1], [1, 1], [1, -1], [-1, -1]]
    : Array.from({ length: sides }, (_, i) => { const a = (i * 2 * Math.PI) / sides; return [Math.sin(a), Math.cos(a)]; });
  const rim = mat === 'iron' ? 0.86 : sides === 4 ? 0.66 : 0.73;
  const p = (i: number, h: number, k: number): PointDeBati => [x + shape[i][0] * width * 0.5 * k, y + h, z + shape[i][1] * depth * 0.5 * k];
  const foot = mat === 'clay' && sides > 4 ? 0.87 : 1;
  const edge = (i: number) => p(i, height, 1);
  const throat = (i: number) => p(i, height, rim);
  const bottom = (i: number) => p(i, 0.012, rim * 0.95);
  for (let i = 0; i < sides; i++) {
    const j = (i + 1) % sides;
    const u = Math.hypot(edge(i)[0] - edge(j)[0], edge(i)[2] - edge(j)[2]) / 1.65;
    face(mat, color, [p(i, -0.008, foot), p(j, -0.008, foot), edge(j), edge(i)], u, height / 1.65);
    face(mat, color, [edge(i), edge(j), throat(j), throat(i)], u, 0.098);
    face(sides === 4 ? mat : 'stone', sides === 4 ? 0x463b32 : 0x302620, [throat(i), throat(j), bottom(j), bottom(i)], u, height / 1.65);
    if (sides !== 4) face('stone', 0x060504, [bottom(i), bottom(j), [x, y + 0.012, z]]);
  }
  if (sides === 4) face('stone', 0x060504, [bottom(0), bottom(1), bottom(2), bottom(3)]);
}

/** `intersects(ring, x, z, 0)` de `city.js` : parité des croisements, arêtes prises de `ring[k]` vers `ring[k + 1]`. */
const dansLAnneau = (ring: readonly Plan[], x: number, z: number) => dansLeContour({ x, y: z }, ring.map(([u, v]) => ({ x: u, y: v })).reverse());

/** Les points où le segment `p` → `q` croise les lignes du toit, au plan. */
export function croisements(p: Plan, q: Plan, lignes: Lignes): Plan[] {
  const P = { x: p[0], y: p[1] }, Q = { x: q[0], y: q[1] };
  const out: Plan[] = [];
  for (const { a, b } of lignes) {
    const A = { x: a[0], y: a[2] }, B = { x: b[0], y: b[2] };
    // l'écart signé à la ligne, nul sur elle : une ligne parallèle au segment ne le croise en aucun point
    const ecart = (m: { x: number; y: number }) => (B.x - A.x) * (m.y - A.y) - (B.y - A.y) * (m.x - A.x);
    const dp = ecart(P), dq = ecart(Q);
    if (Math.abs(dp - dq) < 1e-12 || !seCoupent(P, Q, A, B)) continue;
    const c = pointDEcartNul(P, dp, Q, dq);
    out.push([c.x, c.y]);
  }
  return out;
}

export function roofscape(atelier: AtelierDeBati): Toiture {
  const { base, box, cyl, pt, face, panel, rod } = atelier;
  const { abs, max } = Math;
  const timber = 0x5d402c, lead = 0x67696b, sides = [-1, 1];
  const stacks: Souche[] = [];

  function flue(emprise: string, x: number, z: number, a: number, X: number, Z: number, h: number, rise: number, toit: Pick<Comble, 'hauteur' | 'lignes'>, seed: number, type: string, riverside = false, delabrement?: MaisonLue['delabrement']) {
    const skin = toit.hauteur, lignes = toit.lignes();
    // la demi-portée du pan sous la souche, à sa pente : `rise / pente`
    const e = 1e-4, y0 = skin(X, Z);
    const rw = (rise * e) / Math.hypot(skin(X + e, Z) - y0, skin(X, Z + e) - y0);
    const kind = seed % 6, kiln = type === 'artisan',
      cut = kind === 2 || type === 'dawi' || type === 'villas' || (type === 'quais' && seed % 7 < 3);
    const finish = cut ? 'fieldstone' : kind === 4 ? 'mortar' : 'clay';
    const tint = cut ? [0xb6ab99, 0x99978c, 0x878783][seed % 3] : [0xa26b58, 0xd1a48a, 0xb27151, 0x824e42, 0xb9ac94, 0x975e49][kind];
    const quay = type === 'quais' || type === 'taudis',
      strong = rw > 2.25 + PRES && h > 5.3,
      smith = strong && (type === 'dawi' ? seed % 7 === 1 : (quay || kiln) && seed % (riverside ? 9 : 19) === 2),
      pots = !smith && strong && (kiln
        ? seed % (riverside ? 4 : 3) === 1 || (riverside && kind === 3)
        : quay ? seed % 5 === 0 || seed % 13 === 9 || seed % 11 === 1 : kind === 1),
      cluster = pots && riverside && (seed % 3 === 0 || seed % 11 === 1),
      wide = strong && !smith && (quay || type === 'dawi' || type === 'marchand');
    const w = cluster ? 1.28 : pots ? 1.1 : smith ? 0.83 : wide ? 1.02 + 0.098 * (seed % 4) : kind === 3 ? 0.63 : 0.87,
      d = cluster ? 1.11 : smith ? 0.81 : wide ? 0.85 : kind === 2 ? 0.93 : 0.71;
    const lucarnes: Souche['lucarnes'] = [];
    function positionner(X: number, Z: number): Souche {
      // le toit sur l'emprise de la souche : ses coins, les croisements de ses bords avec les lignes, les bouts de ligne dedans
      const coins: Plan[] = [[X - w / 2, Z - d / 2], [X + w / 2, Z - d / 2], [X + w / 2, Z + d / 2], [X - w / 2, Z + d / 2]];
      const ys = [
        ...coins, ...coins.flatMap((c, k) => croisements(c, coins[(k + 1) % 4], lignes)),
        ...lignes.flatMap(({ a, b }) => [a, b]).filter((p) => abs(p[0] - X) <= w / 2 && abs(p[2] - Z) <= d / 2).map((p): Plan => [p[0], p[2]]),
      ].map(([u, v]) => skin(u, v));
      const low = Math.min(...ys) - 0.16;
      const high = max(...ys)
        + (smith ? 0.74 : !strong ? 0.85 : kiln ? 1.84 : quay ? 1.52 : 1.26)
        + 0.144 * (seed % 6);
      const cx = x + Math.cos(a) * X - Math.sin(a) * Z, cz = z + Math.sin(a) * X + Math.cos(a) * Z;
      return { emprise, x, z, a, X, Z, centre: [cx, cz], h, low, finish, tint, skin, lignes, high, w, d, pots, smith, kind,
        positionner, dessiner, lucarnes };
    }
    function dessiner(this: Souche) {
      const { X, Z, low, high } = this;
      const local = atelierDeBati(), { box, cyl, face, pt } = local;
      local.rattacher(emprise, null, 'masse');
      local.base(x, z, a);
      let fumee: PointDeBati;
      const lip = pots || smith ? 0.16 : 0.39 + 0.042 * (seed % 4);
      const collars: Frette[] = [];
      if (delabrement) {
        const tuyau = tuyauEnRuine(local, this, finish, tint, delabrement, seed);
        if (tuyau) return { pieces: local.pieces, fumee: pt(...tuyau) };
        const bas = max(low + 0.4, high - (delabrement === 'forte' ? 0.8 : 0.45));
        box(X, (low + bas) / 2, Z, w, bas - low, d, finish, tint, 1.63);
        soucheEcroulee(local, { x: X, z: Z, w, d, bas, haut: high }, finish, tint, seed);
        solinEnRuine(local, this, seed);
        return { pieces: local.pieces, fumee: pt(X, high + 0.022, Z) };
      }
      box(X, (low + high - lip) * 0.5, Z, w, high - low - lip, d, finish, tint, 1.63);
      if (strong && (riverside || kind === 1 || kind === 4)) box(X, high - lip - 0.082, Z, w + 0.108, 0.15, d + 0.108, finish, tint, 1.53);
      if (!pots && !smith) {
        conduit(face, X, high - lip, Z, w + 0.204, d + 0.204, lip, finish, tint);
        fumee = pt(X, high + 0.022, Z);
      } else {
        box(X, high - lip * 0.5, Z, w + 0.2, lip, d + 0.2, 'stone', 0x998575, 1.74);
        if (smith) {
          const side = seed % 2 ? 1 : -1, r = 0.249, n = riverside ? 12 : 6;
          const U = X + 0.404 * side;
          const bend: [number, number, number][] = [[X, high - 0.014, 0.273], [X, high + 0.6, r], [U, high + 1.06, r], [U, high + 1.57, r]];
          for (let l = 1; l < bend.length; l++) {
            const corner = (k: number, i: number): PointDeBati => {
              const [u, H, R] = bend[k], angle = (2 * Math.PI * i) / n;
              return [u + R * Math.sin(angle), H, Z + R * Math.cos(angle)];
            };
            for (let j = 0; j < n; j++) face('iron', 0x66636e, [corner(l - 1, j), corner(l - 1, j + 1), corner(l, j + 1), corner(l, j)], 0.15, 0.42);
          }
          for (const y of riverside ? [0.09, 0.57, 1.07, 1.54] : [1.54]) cyl(y < 1 ? X : U, high + y - 0.051, Z, 0.29, 0.052, 'iron', 0x766c61, 0.29, n);
          const H = high + 1.57;
          conduit(face, U, H, Z, 0.526, 0.526, 0.247, 'iron', 0x766c64, n);
          for (const s of sides) box(U + s * 0.24, H + 0.37, Z, 0.049, 0.35, 0.049, 'iron', 0x423e38);
          cyl(U, H + 0.498, Z, 0.463, 0.422, 'iron', 0x535055, 0.033, n);
          if (riverside) {
            cyl(U, H + 0.472, Z, 0.472, 0.042, 'iron', 0x38383c, 0.485, n);
            cyl(U, H + 0.514, Z, 0.485, 0.028, 'iron', 0x847564, 0.433, n);
            cyl(U, H + 0.872, Z, 0.092, 0.084, 'iron', 0x766857, 0.032, n);
          }
          fumee = pt(U, H + 0.343, Z + 0.194 * side);
        } else {
          const pattern: Plan[] = cluster ? [[-0.325, 0.221], [0.306, 0.218], [0.014, -0.263]] : [[-0.244, 0], [0.244, 0]];
          let tallest: PointDeBati = [0, -1, 0];
          for (const [j, [du, dv]] of pattern.entries()) {
            const u = X + du, v = Z + dv, rad = 0.207 + 0.014 * ((j + seed) % 3);
            const lift = 0.55 + ((seed + 3 * j) % 7) * 0.084;
            const c = [0xbd7958, 0x985e43, 0xc58968, 0x99624c][(seed + j) % 4];
            const facets = riverside ? 9 : 5;
            collars.push([u, v, rad, lift, c, facets]);
            conduit(face, u, high, v, rad * 2, rad * 2, lift, 'clay', c, facets);
            if (lift > tallest[1]) tallest = [u, lift, v];
          }
          fumee = pt(tallest[0], high + tallest[1] + 0.016, tallest[2]);
        }
      }
      fittings(local, this, collars);
      return { pieces: local.pieces, fumee };
    }
    const souche = positionner(X, Z);
    stacks.push(souche);
    return souche;
  }

  function fittings(local: AtelierDeBati, f: Souche, collars: Frette[]) {
    const { face, box } = local;
    const { X, Z, skin, high: H, w, d, pots, kind } = f;
    // le solin plie là où une ligne du toit le traverse
    const L0 = X - w / 2 - 0.138, R0 = X + w / 2 + 0.138;
    const xs = [L0, ...croisements([L0, Z], [R0, Z], f.lignes).map(([u]) => u).filter((u) => u > L0 && u < R0).sort((p, q) => p - q), R0];
    for (let i = 1; i < xs.length; i++) for (const s of sides) {
      const at = (u: number, v: number, t: number): PointDeBati => [u, skin(u, Z + s * v) + t, Z + s * v];
      const L = xs[i - 1], R = xs[i];
      face('iron', lead, [at(L, 0, 0.039), at(L, d / 2 + 0.166, 0.039), at(R, d / 2 + 0.166, 0.039), at(R, 0, 0.039)], 0.54, 0.37);
      face('iron', lead, [at(L, d / 2 + 0.026, 0.03), at(L, d / 2 + 0.026, 0.205), at(R, d / 2 + 0.026, 0.205), at(R, d / 2 + 0.026, 0.03)], 0.54, 0.19);
    }
    for (const s of sides) {
      const u = X + s * (w / 2 + 0.021);
      box(u, skin(u, Z) + 0.083, Z, 0.055, 0.274, d + 0.049, 'iron', lead);
    }
    for (const [u, v, r, dy, c, facets] of collars) for (const t of [0.18, 0.87]) {
      const y = H + t * dy, R = r * (0.87 + 0.13 * t);
      for (let k = 0; k < facets; k++) {
        const p = (j: number, dr: number, dh: number): PointDeBati => {
          const a = (2 * Math.PI * j) / facets;
          return [u + (R + dr) * Math.sin(a), y + dh, v + (R + dr) * Math.cos(a)];
        };
        face('clay', c, [p(k, 0.022, -0.042), p(k + 1, 0.022, -0.042), p(k + 1, 0.022, 0.03), p(k, 0.022, 0.03)], 0.083, 0.058);
        face('clay', 0xdcaa8b, [p(k, 0.022, 0.03), p(k + 1, 0.022, 0.03), p(k + 1, -0.005, 0.047), p(k, -0.005, 0.047)], 0.083, 0.04);
      }
    }
    if (!pots && !f.smith && kind % 2 === 0) box(X, H - 0.632, Z, w + 0.218, 0.089, d + 0.22, 'stone', 0xb7a58d, 1.86);
  }

  /** Le repère d'un faîtage horizontal `l` du lot (`x`, `z`, `a`) : origine au pied de la perpendiculaire tirée de celle
   *  du lot, +z local le long du faîtage (vers +v, à défaut +u), +x local en travers ; `n` et `d` ces axes au repère du
   *  lot, `l0` et `r0` les bouts du faîtage en z local. Sur le faîtage u = 0 du pignon, c'est le repère du lot. */
  function repereDuFaitage(x: number, z: number, a: number, { a: A, b: B }: Lignes[number]) {
    const L = Math.hypot(B[0] - A[0], B[2] - A[2]);
    let d: Plan = [(B[0] - A[0]) / L, (B[2] - A[2]) / L];
    if (d[1] < 0 || (d[1] === 0 && d[0] < 0)) d = [-d[0], -d[1]];
    const n: Plan = [d[1], -d[0]], ka = A[0] * d[0] + A[2] * d[1], kb = B[0] * d[0] + B[2] * d[1];
    const o: Plan = [A[0] - ka * d[0], A[2] - ka * d[1]];
    base(x, z, a);
    const [ox, , oz] = pt(o[0], 0, o[1]);
    return { ox, oz, angle: a + Math.atan2(-d[0], d[1]), o, n, d, l0: Math.min(ka, kb), r0: Math.max(ka, kb) };
  }

  function faitieres(de: number, fin: number, y: number, color: number, couverture: Couverture) {
    const rayon = couverture === 'tuiles' ? 0.136 : 0.122;
    const nombre = max(1, Math.round((fin - de) / 0.92)), pas = (fin - de) / nombre;
    const creux = patine(color, 0.17), tranche = patine(color, 0.71);
    const profil = (z: number, dr: number): PointDeBati[] => {
      const r = rayon + dr, pied = rayon * 0.72 + Math.min(dr, 0);
      return [
        [-pied, y - 0.15, z], [-r, y - 0.026, z], [-r * 0.63, y + 0.058 + dr, z],
        [0, y + 0.088 + dr, z],
        [r * 0.63, y + 0.058 + dr, z], [r, y - 0.026, z], [pied, y - 0.15, z],
      ];
    };
    // Intrados continu sous les recouvrements, ouvert aux deux pignons.
    const gauche = profil(de, -0.019), droite = profil(fin, -0.019);
    for (let j = 0; j < gauche.length - 1; j++) {
      face('roof', creux, [gauche[j], gauche[j + 1], droite[j + 1], droite[j]], 0.05, (fin - de) / 3);
    }
    const debut = profil(de, 0), bout = profil(fin, 0), k = debut.length - 1;
    face('roof', creux, [debut[0], gauche[0], droite[0], bout[0]], 0.01, (fin - de) / 3);
    face('roof', creux, [gauche[k], debut[k], bout[k], droite[k]], 0.01, (fin - de) / 3);
    for (let i = 0; i < nombre; i++) {
      const z = de + i * pas, dernier = i === nombre - 1;
      const large = profil(z, 0.017), etroit = profil(dernier ? fin : z + pas + 0.065, 0);
      const dessous = i ? profil(z, -0.003) : gauche;
      const ton = patine(color, 0.96 + 0.1 * Math.sin(z * 13.7 + y));
      for (let j = 0; j < large.length - 1; j++) {
        face('roof', ton, [large[j], etroit[j], etroit[j + 1], large[j + 1]], pas / 3, 0.04, z / 3, j * 0.04);
        face('roof', tranche, [large[j], large[j + 1], dessous[j + 1], dessous[j]], 0.04, 0.01);
        if (dernier) face('roof', tranche, [etroit[j], droite[j], droite[j + 1], etroit[j + 1]], 0.01, 0.04);
      }
    }
  }

  function crest(x: number, z: number, a: number, lignes: Lignes, color: number, couverture?: Couverture, ruine?: { degre: Delabrement; hauteur: Comble['hauteur'] }): Lignes {
    const faitages: Lignes = [];
    for (const l of lignes) {
      if (l.sorte === 'noue' || l.sorte === 'pliFaible') continue;
      if (l.sorte === 'aretier' || abs(l.a[1] - l.b[1]) > 1e-6) {
        base(x, z, a);
        rod(l.a, l.b, 0.222, 0.174, color, 'roof');
        continue;
      }
      faitages.push(l);
      const { ox, oz, angle, n, l0, r0 } = repereDuFaitage(x, z, a, l);
      if (r0 - l0 <= 0.65) continue;
      base(ox, oz, angle);
      if (ruine) {
        const m: Plan = [(l.a[0] + l.b[0]) / 2, (l.a[2] + l.b[2]) / 2], pentes = sides.map((s) => (l.a[1] - ruine.hauteur(m[0] + s * 0.01 * n[0], m[1] + s * 0.01 * n[1])) / 0.01);
        coifferDeBardeaux(atelier, l0 - 0.09, r0 + 0.09, l.a[1], pentes, color, ruine.degre, hash32('faitage', Math.round(20 * ox), Math.round(20 * oz)));
        continue;
      }
      if (couverture) faitieres(l0 - 0.094, r0 + 0.094, l.a[1], color, couverture);
      else box(0, l.a[1], (l0 + r0) / 2, 0.222, 0.174, r0 - l0 + 0.188, 'roof', color);
    }
    base(x, z, a);
    return faitages;
  }

  function finishRoof({ emprise, x, z, a, h, ring, color, faitages, coiffes, comble, type, seed, sansFenetres, lucarnes, delabrement }: LotDeToiture) {
    const percements: OpDAngle[] = [];
    const rich = ['villas', 'marchand', 'place'].includes(type);
    for (const faitage of faitages) {
      const { ox, oz, angle, o, n: nx, d, l0: l, r0: r } = repereDuFaitage(x, z, a, faitage);
      const faite = faitage.a[1], m: Plan = [(faitage.a[0] + faitage.b[0]) / 2, (faitage.a[2] + faitage.b[2]) / 2];
      // pente et course du pan voisin de chaque côté (s = −1, +1) ; un point d'un côté est au repère du lot `vers(X, Z)`
      const pentes = sides.map((s) => (faite - comble.hauteur(m[0] + s * 0.01 * nx[0], m[1] + s * 0.01 * nx[1])) / 0.01);
      const courses = pentes.map((p) => (faite - h) / p);
      const vers = (X: number, Z: number): Plan => [o[0] + X * nx[0] + Z * d[0], o[1] + X * nx[1] + Z * d[1]];
      if (courses[0] + courses[1] < 4.2 - PRES || faite - h < 2.35 - PRES) continue;
      atelier.rattacher(emprise, null, 'masse');
      base(ox, oz, angle);
      const length = r - l;
      if (length < 3.36) continue;
      if (rich && seed % 3 !== 0) {
        const top = faite + 0.082, n = Math.ceil(length / 1.26);
        for (let k = 0; k <= n; k++) {
          const Z = l + (length * k) / n, H = k === 0 || k === n ? 0.895 : 0.452 + (k % 2) * 0.089;
          cyl(0, top, Z, 0.042, H, 'iron', 0x493d32, 0.017, 5);
          if (H > 0.8) cyl(0, top + 0.514, Z, 0.081, 0.138, 'iron', 0x956632, 0.026, 6);
          if (k < n) {
            const mid: PointDeBati = [0, top + 0.216, Z + (length / n) * 0.5];
            rod([0, top + 0.331, Z], mid, 0.033, 0.036, 0x473b32, 'iron');
            rod(mid, [0, top + 0.331, Z + length / n], 0.033, 0.036, 0x473b32, 'iron');
          }
        }
      }
      if (!lucarnes && (sansFenetres || seed % 4 === 0 || type === 'roc')) continue;
      const reserves = coiffes?.map(({ centre: [cx, cz], rayon }) => {
        const dx = cx - ox, dz = cz - oz;
        return { X: dx * Math.cos(angle) + dz * Math.sin(angle), Z: dz * Math.cos(angle) - dx * Math.sin(angle), rayon };
      });
      const count = length > 10.9 && (lucarnes || seed % 2 === 0) ? 2 : 1;
      for (const [i, s] of sides.entries()) for (let k = 0; k < count; k++) {
        const slope = pentes[i];
        if (slope < 0.61 - PRES) continue;
        base(ox, oz, angle);
        const mid = l + (length * (k + 0.5)) / count, X = courses[i] * 0.736;
        const pointue = lucarnes === 'hautesPointues', rampe = lucarnes === 'rampantes' ? 0.3 * slope : 0;
        const R = pointue ? 0.66 : rich ? 0.902 : 0.773, height = pointue ? 1.42 : rampe ? 1.12 : rich ? 1.497 : 1.25, pignon = pointue ? 1.5 : rampe ? 0 : 0.86, peak = height + pignon;
        const back = peak / (slope - rampe), joue = height / (slope - rampe);
        const rive = R + 0.209, avance = 0.39, bois = 0.149;
        if (reserves?.some((t) => {
          const u = s * t.X;
          const dx = max(0, X - back - bois / 2 - u, u - X - avance - bois / 2);
          const dz = max(0, abs(t.Z - mid) - rive - bois / 2);
          return Math.hypot(dx, dz) <= t.rayon + 0.1;
        })) continue;
        // chaque point de test dans l'anneau et sur le pan voisin du faîtage
        const surLePan = (u: number, Z: number) => {
          const [pu, pv] = vers(s * u, Z);
          return dansLAnneau(ring, pu, pv) && abs(comble.hauteur(pu, pv) - (faite - slope * u)) < 1e-6;
        };
        if (back > X - 0.05 || ![X, X - back].every((u) => sides.every((t) => surLePan(u, mid + t * (R + 0.147))))) continue;
        const touche = (f: Souche) => ((f.X - o[0]) * nx[0] + (f.Z - o[1]) * nx[1]) * s > X - back - 0.6
          && abs(f.X * d[0] + f.Z * d[1] - mid) < R + 0.56;
        const souches = stacks.filter((f) => f.emprise === emprise);
        if (souches.some(touche)) continue;
        for (const f of souches) f.lucarnes.push(touche);
        // Intersection du versant avec la façade, les deux joues et les deux pans de la lucarne.
        const empreinte = [
          vers(s * X, mid - R), vers(s * X, mid + R),
          vers(s * (X - joue), mid + R), ...(rampe ? [] : [vers(s * (X - back), mid)]),
          vers(s * (X - joue), mid - R),
        ];
        percements.push({ oter: empreinte.map(([u, v], j): PlanDeCoupe => {
          const [u1, v1] = empreinte[(j + 1) % empreinte.length];
          const du = s * (v1 - v), dv = s * (u - u1);
          return [du, 0, dv, du * u + dv * v];
        }) });
        const [U, , V] = pt(s * X, 0, mid), Y = faite - slope * X;
        base(U, V, angle - s * Math.PI * 0.5);
        const y = Y + height, top = Y + peak;
        const wall = rich ? 0xe8c18c : 0xc2a47e;
        const largeur = 2 * R - 0.407, bas = Y + 0.112, haut = y - 0.054;
        const chene = 0x865b39, tablette = 0xa5794f;
        const rampant = Math.hypot(R, top - y);
        box(0, (Y + bas) / 2 - 0.05, 0, 2 * R, bas - Y + 0.1, 0.193, 'torchis', wall, 2.38);
        box(0, (haut + y) / 2, 0, 2 * R, y - haut, 0.193, 'torchis', wall, 2.38);
        face('ash', timber, [[-R, haut, -0.0965], [R, haut, -0.0965], [R, haut, 0.0965], [-R, haut, 0.0965]], R, 0.1);
        if (rampe) {
          const nappe = (n: number, e: number, de: number): PointDeBati[] => [[n, de], [n, -back], [-n, -back], [-n, de]].map(([u, Zp]) => [u, y + e - rampe * Zp, Zp]);
          face('roof', color, nappe(rive, 0.06, avance), rive / 1.65, (back + avance) / 3.3);
          face('worn', 0x997253, nappe(R, 0.015, 0), R / 1.4, back / 2.8);
          box(0, y + 0.03 - rampe * avance, avance, 2 * rive, 0.09, 0.05, 'ash', timber);
        } else {
          face('torchis', wall, [[-R, y, 0], [R, y, 0], [0, top, 0]], 0.68, 0.37);
          box(0, y + (pignon - 0.034) / 2, 0.152, 0.108, pignon - 0.03, 0.135, 'ash', timber);
          box(0, top, 0.183 - back / 2, 0.153, 0.113, back + 0.506, 'roof', color);
        }
        for (const t of sides) {
          box(t * (R + largeur / 2) / 2, (bas + haut) / 2, 0, R - largeur / 2, haut - bas, 0.193, 'torchis', wall, 2.38);
          face('worn', 0x8c6b4c, [[t * R, Y, 0], [t * R, y, 0], [t * R, y + rampe * joue, -joue]], 0.713, 0.73);
          if (!rampe) {
            const p = (n: number, Zp: number): PointDeBati => [t * n, top - (pignon * n) / R, Zp];
            const retour = (p(rive, 0)[1] - Y) / slope;
            face('roof', color, [p(rive, avance), p(rive, -retour), p(0, -back), p(0, avance)], 1, 1, 0, 0,
              [[0, 0], [(retour + avance) / 3.3, 0], [(back + avance) / 3.3, 1.37 / 3.3], [0, 1.37 / 3.3]]);
            face('worn', 0x997253, [[0, top - 0.045, 0], [0, top - 0.045, -back], [t * R, y - 0.045, -joue], [t * R, y - 0.045, 0]],
              1, 1, 0, 0, [[0, 0], [back / 2.8, 0], [joue / 2.8, rampant / 2.8], [0, rampant / 2.8]]);
            rod([0, top - 0.12, -0.084], [t * (R - 0.094), y - 0.12 + pignon * 0.094 / R, -0.084], 0.091, 0.12, chene);
            rod(p(0, 0.389), p(rive, 0.389), 0.144, bois, timber);
          }
          box(t * (largeur / 2 + 0.051), (bas + haut) / 2, -0.117, 0.102, haut - bas, 0.107, 'ash', chene);
          const bord = t * (largeur / 2 - 0.002);
          face('ash', tablette, [[bord, bas, -0.117], [bord, bas, 0.095], [bord, haut, 0.095], [bord, haut, -0.117]], 0.106, (haut - bas) / 2);
          box(t * (R - 0.064), Y + height * 0.5, 0.135, 0.132, height, 0.151, 'ash', timber);
          box(t * (R - 0.208), Y + height * 0.5, 0.158, 0.092, height, 0.146, 'ash', timber);
        }
        box(0, y, 0.145, 2 * R + 0.162, 0.153, 0.213, 'ash', timber);
        box(0, haut + 0.039, -0.108, 2 * R - 0.17, 0.082, 0.129, 'ash', chene);
        box(0, bas - 0.039, -0.076, 2 * R - 0.12, 0.082, 0.341, 'oak', tablette);
        box(0, bas - 0.093, -0.153, largeur + 0.213, 0.048, 0.109, 'ash', chene);
        box(0, Y + 0.066, 0.173, R * 2 + 0.238, 0.169, 0.368, 'ash', timber);
        const vitree = !delabrement || lucarneEnRuine(atelier, { demi: R, rive, avance, egout: y, faite: top, fond: back, fondDeRive: rampe ? back : (top - (pignon * rive) / R - Y) / slope, rampe, largeur, bas, haut }, delabrement, hash32(emprise, Math.round(100 * mid), i));
        if (vitree) panel('lattice', seed % 3 ? 0xffc475 : 0x483a31, 0, bas, 0.0965, largeur, haut - bas);
        box(0, Y + height * 0.5, 0.164, 0.081, height, 0.133, 'ash', timber);
        box(0, Y + height * 0.69, 0.164, 2 * R - 0.31, 0.065, 0.136, 'ash', timber);
      }
    }
    return percements;
  }

  return { crest, flue, finishRoof, souches: stacks };
}
