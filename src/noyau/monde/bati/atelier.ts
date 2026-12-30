/**
 * Atelier injecté du bâti porté du POC d'Ubersreik (conception V2a-1 § 3.1) : `base`, `pt`, `face`, `box`, `cyl` et
 * `panel` de `city.js`, `rod` et `hoop` de `joinery.js`. Une émission y devient une pièce (`PieceDeBati`) rattachée à
 * son emprise, son côté et son rôle ; `flush` (`city.js`, `flush` et `masonry`) range les faces des pièces en lots par
 * tranche de 56 m et par matière, normales de `normals` (`maconnerie.js`).
 */
import type { ModeleDePortail } from '../../../data/schemas/grammaire/bati';
import type { Verrou } from '../scene';
import { trianglesDuPolygone, type Vec3 } from '../volume/worldTris';

/** Le verre au plomb gras derrière lequel une chandelle brûle, la flamme au milieu de sa première largeur d'UV. */
export const LUEUR = 'lueur';
/** Les matières des vitres : le verre au plomb d'une croisée, éteinte ou éclairée, et le verre peint d'un vitrail. */
export const estUneVitre = (mat: string | undefined) => mat === 'lattice' || mat === LUEUR || mat === 'vitrail';
/** La matière d'une meurtrière, que `ouvrirLeBati` perce en l'évasant vers le tireur : elle ne se dessine jamais. */
export const FENTE = 'fente';
/** La matière du jour d'un trou, que `ouvrirLeBati` perce de part en part. */
export const PERCEE = 'percee';
/** La matière d'un trou dans une vitre, que `ouvrirLeBati` découpe : elle ne se dessine jamais. */
export const BRIS = 'bris';
/** La matière d'une plaie, un contour convexe que `ouvrirLeBati` creuse dans la peau du mur sans toucher à son dedans : elle ne se dessine jamais. */
export const PLAIE = 'plaie';

export type PointDeBati = [number, number, number];
export type UvDeBati = [number, number];

/** `masse`, `habillage` ou `remplacement` (conception V2a-1 § 3.1). */
export type RoleDePiece = 'masse' | 'habillage' | 'remplacement';
export type PrimitiveDeBati = 'sculpture' | 'face' | 'box' | 'cyl' | 'panel' | 'rod' | 'hoop';

/** Une face émise : matière, couleur (`hex` de three et canaux linéaires), sommets au repère du relevé, UV. */
export interface FaceDeBati {
  mat: string;
  hex: number;
  lin: [number, number, number];
  pts: PointDeBati[];
  uv: UvDeBati[];
}

/** L'usure d'une façade ou d'un toit, de 0 à 1, de son pied (zéro à défaut) à l'égout, `h` mètres plus haut. */
export interface UsureDuBati { suie: number; mousse: number; delabrement: number; h: number; pied?: number }

/** Une pièce : son origine (emprise, côté ou aucun, rôle), la primitive qui l'a émise, sa forme, la tranche de 56 m de
 *  sa `base` et ses faces ; `versant`, une pièce du toit sous laquelle la masse de l'emprise s'étend (`massesDe`). */
export interface PieceDeBati {
  emprise: string;
  cote: number | null;
  role: RoleDePiece;
  prim: PrimitiveDeBati;
  forme: 'convexe' | 'lame';
  tranche: number;
  faces: FaceDeBati[];
  versant?: true;
  usure?: UsureDuBati;
  seuil?: { centre: PointDeBati; largeur: number; hauteur: number; naissance?: number; maconnerie?: true; deuxVantaux?: true; teinte?: number; modele?: ModeleDePortail; ouverteAuDepart?: true; verrous?: readonly Verrou[] };
  vantail?: true;
  ornement?: true;
  /** Le pied de la cheminée dont cette pièce est, au repère du relevé : une ruine la laisse entière tant qu'il tient. */
  piedDeCheminee?: PointDeBati;
  /** Une pièce du dedans d'une maison. */
  dedans?: true;
}

/** D'où se voit un lot : de partout, de près, ou de la maison même et de ses abords. */
export type PorteeDeLot = 'loin' | 'pres' | 'dedans';

/** La géométrie d'une tranche, d'une portée et d'une matière, positions relatives à l'origine du relevé (`Scene.origineDuReleve`). */
export interface LotDeBati {
  tranche: number;
  portee: PorteeDeLot;
  mat: string;
  positions: Float32Array;
  /** Par sommet, trois canaux de −127 à 127, puis zéro. */
  normales: Int8Array;
  /** Par sommet, trois canaux linéaires sur 65 535. */
  couleurs: Uint16Array;
  uv: Float32Array;
  /** Par sommet, la suie, la mousse et le délabrement sur 255, puis zéro ; absente d'un lot sans usure. */
  usures?: Uint8Array;
  indices: Uint16Array | Uint32Array;
}

/** Un feu qui brûle au bâti, lanterne ou vasque : l'emprise qui le porte, son foyer au repère du relevé et son ton (`lightTones.json`). */
export interface FeuDuBati { emprise: string; foyer: PointDeBati; ton: 'lanterne' | 'flamme' | 'chandelle' }

export interface AtelierDeBati {
  /** Les émissions qui suivent appartiennent à `emprise`, à son côté `cote` (ou à aucun), au rôle `role`, et sont des
   *  versants si `versant`. */
  rattacher(emprise: string, cote: number | null, role: RoleDePiece, versant?: true): void;
  /** Ce qu'émet `poser` est une seule pièce, taillée de facettes qui se voient d'aussi loin l'une que l'autre. */
  sculpture(poser: () => void): void;
  /** Ce qu'émet `poser` tient à l'emprise sans être de son mur : aucune baie ne le perce. */
  horsDuMur(poser: () => void): void;
  base(x: number, z: number, a?: number): void;
  pt(x: number, y: number, z: number): PointDeBati;
  marquerSeuil(x: number, z: number, largeur: number, hauteur: number, debut?: number, profil?: { naissance: number; verrous?: readonly Verrou[] } | { maconnerie: true } | { deuxVantaux: true; teinte: number; modele?: ModeleDePortail; ouverteAuDepart?: true }): void;
  face(mat: string, c: number, points: readonly PointDeBati[], u?: number, v?: number, s?: number, t?: number, uv?: readonly UvDeBati[] | null, modeUv?: 'exacts'): void;
  box(x: number, y: number, z: number, w: number, h: number, d: number, m?: string, c?: number, scale?: number): void;
  cyl(x: number, y: number, z: number, r: number, h: number, m: string, c: number, top?: number, n?: number): void;
  panel(m: string, c: number, x: number, y: number, z: number, w: number, h: number, u?: number, v?: number, s?: number, t?: number): void;
  rod(a: PointDeBati, b: PointDeBati, w: number, d: number, color: number, mat?: string): void;
  hoop(x: number, y: number, z: number, r: number, col: number, q?: number): void;
  /** Un feu brûle en `x`, `y`, `z`. */
  feu(x: number, y: number, z: number, ton: FeuDuBati['ton']): void;
  /** Éteint les feux allumés depuis qu'il en brûlait `n`. */
  eteindre(n: number): void;
  /** L'emprise à laquelle les émissions appartiennent. */
  readonly emprise: string;
  readonly pieces: readonly PieceDeBati[];
  readonly feux: readonly FeuDuBati[];
}

/** L'atelier `a` dont chaque surface passe par `retoucher`, qui rend sa matière et sa couleur. */
export function retoucherLesSurfaces(a: AtelierDeBati, retoucher: (mat: string | undefined, c: number) => [string | undefined, number]): AtelierDeBati {
  const sur = (mat: string, c: number) => retoucher(mat, c) as [string, number];
  return {
    ...a,
    face: (mat, c, ...reste) => a.face(...sur(mat, c), ...reste),
    panel: (mat, c, ...reste) => a.panel(...sur(mat, c), ...reste),
    cyl: (x, y, z, r, h, mat, c, ...reste) => a.cyl(x, y, z, r, h, ...sur(mat, c), ...reste),
    box: (x, y, z, w, h, d, mat, c, ...reste) => c === undefined ? a.box(x, y, z, w, h, d, mat) : a.box(x, y, z, w, h, d, ...retoucher(mat, c), ...reste),
  };
}

const PIERRES_A_LISSER = new Set(['stone', 'brick', 'fieldstone', 'ashlar']);
/** La matière `mat` au parement `parement`. */
export const matiereParee = (mat: string, parement: 'lisse' | undefined) => (parement && PIERRES_A_LISSER.has(mat) ? 'platre' : mat);
/** L'atelier d'une maçonnerie au parement `parement`. */
export const parer = (a: AtelierDeBati, parement: 'lisse' | undefined) =>
  parement ? retoucherLesSurfaces(a, (mat, c) => [mat && matiereParee(mat, parement), c]) : a;

// three r180, `SRGBToLinear`, `LinearToSRGB` et `Color.getHex` (three.core.min.js)
export const versLineaire = (c: number) => (c < 0.04045 ? 0.0773993808 * c : Math.pow(0.9478672986 * c + 0.0521327014, 2.4));
const versSrgb = (c: number) => (c < 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 0.41666) - 0.055);
export const octet = (c: number) => Math.round(Math.min(255, Math.max(0, 255 * versSrgb(c))));

/** `new T.Color(c).multiplyScalar(k).getHex()` de three r180. */
export function patine(c: number, k: number) {
  const canal = (decalage: number) => octet(versLineaire(((c >> decalage) & 255) / 255) * k);
  return canal(16) * 65536 + canal(8) * 256 + canal(0);
}

type Teinte = Pick<FaceDeBati, 'hex' | 'lin'>;
const teintes = new Map<number, Teinte>();
/** Les canaux linéaires de `c` et leur retour en `hex` : une ville reprend quelques centaines de couleurs. */
export function teinteDe(c: number): Teinte {
  let teinte = teintes.get(c);
  if (!teinte) {
    const lin: Teinte['lin'] = [versLineaire(((c >> 16) & 255) / 255), versLineaire(((c >> 8) & 255) / 255), versLineaire((c & 255) / 255)];
    teintes.set(c, (teinte = { hex: octet(lin[0]) * 65536 + octet(lin[1]) * 256 + octet(lin[2]), lin }));
  }
  return teinte;
}

const formeDe = (prim: PrimitiveDeBati): PieceDeBati['forme'] => (prim === 'face' || prim === 'panel' || prim === 'sculpture' ? 'lame' : 'convexe');

export function atelierDeBati(): AtelierDeBati {
  const pieces: PieceDeBati[] = [], feux: FeuDuBati[] = [];
  let emprise = '', cote: number | null = null, role: RoleDePiece = 'masse', versant: true | undefined;
  let ox = 0, oz = 0, ca = 1, sa = 0, tranche = 0;
  let ouverte: PieceDeBati | null = null;
  const ouvrir = (prim: PrimitiveDeBati): PieceDeBati => {
    const p: PieceDeBati = { emprise, cote, role, prim, forme: formeDe(prim), tranche, faces: [], ...(versant && { versant }) };
    pieces.push(p);
    return p;
  };
  const primitive = (prim: PrimitiveDeBati, emettre: () => void) => {
    if (ouverte) return emettre();
    ouverte = ouvrir(prim);
    try { emettre(); } finally { ouverte = null; }
  };

  function base(x: number, z: number, a = 0) {
    ox = x;
    oz = z;
    ca = Math.cos(a);
    sa = Math.sin(a);
    tranche = Math.floor(x / 56) * 100 + Math.floor(z / 56);
  }
  const pt = (x: number, y: number, z: number): PointDeBati => [ox + ca * x - sa * z, y, oz + sa * x + ca * z];

  function face(mat: string, c: number, points: readonly PointDeBati[], u = 1, v = 1, s = 0, t = 0, uv: readonly UvDeBati[] | null = null, modeUv?: 'exacts') {
    const { hex, lin } = teinteDe(c);
    const wood = !(uv && modeUv === 'exacts') && (mat === 'ash' || mat === 'worn' || mat === 'oak');
    let off = 0, turn = false;
    if (wood) {
      const [x, y, z] = points[0];
      off = (x * 4.77 + y * 2.99 + z * 0.44 + ox * 0.817 + oz * 0.34) % 1;
      turn = mat === 'worn' ? u < v : u > v;
    }
    // `map` taille ses tableaux au plus juste, `push` leur réserve dix-sept places
    const f: FaceDeBati = {
      mat, hex, lin, pts: points.map(([x, y, z]) => pt(x, y, z)),
      uv: points.map((_, i): UvDeBati => {
        if (uv && !wood) return [uv[i][0], uv[i][1]];
        const [a, b] = uv ? uv[i] : [i === 1 || i === 2 ? u : 0, i > 1 ? v : 0];
        return wood ? [off + (turn ? b : a), 0.37 * off + (turn ? -a : b)] : [s + a, t + b];
      }),
    };
    (ouverte ?? ouvrir('face')).faces.push(f);
  }

  function box(x: number, y: number, z: number, w: number, h: number, d: number, m = 'flat', c = 0xffffff, scale = 3) {
    const a = x - w / 2, b = x + w / 2, l = z - d / 2, r = z + d / 2, k = y - h / 2, j = y + h / 2;
    primitive('box', () => {
      face(m, c, [[a, k, r], [b, k, r], [b, j, r], [a, j, r]], w / scale, h / scale);
      face(m, c, [[b, k, l], [a, k, l], [a, j, l], [b, j, l]], w / scale, h / scale);
      face(m, c, [[b, k, r], [b, k, l], [b, j, l], [b, j, r]], d / scale, h / scale);
      face(m, c, [[a, k, l], [a, k, r], [a, j, r], [a, j, l]], d / scale, h / scale);
      face(m, c, [[a, j, r], [b, j, r], [b, j, l], [a, j, l]], w / scale, d / scale);
    });
  }

  function cyl(x: number, y: number, z: number, r: number, h: number, m: string, c: number, top = r, n = 10) {
    const p = (a: number, R: number, Y: number): PointDeBati => [x + Math.sin(a) * R, Y, z + Math.cos(a) * R];
    primitive('cyl', () => {
      for (let i = 0; i < n; i++) {
        const a = (i * Math.PI * 2) / n, b = ((i + 1) * Math.PI * 2) / n;
        face(m, c, [p(a, r, y), p(b, r, y), p(b, top, y + h), p(a, top, y + h)], (6.28 * r) / n / 3, h / 3);
        if (top) face(m, c, [p(a, top, y + h), p(b, top, y + h), [x, y + h, z]]);
      }
    });
  }

  function panel(m: string, c: number, x: number, y: number, z: number, w: number, h: number, u?: number, v?: number, s?: number, t?: number) {
    primitive('panel', () => face(m, c, [[x - w / 2, y, z], [x + w / 2, y, z], [x + w / 2, y + h, z], [x - w / 2, y + h, z]], u, v, s, t));
  }

  function rod(a: PointDeBati, b: PointDeBati, w: number, d: number, color: number, mat = 'ash') {
    const [x, y, z] = a, [X, Y, Z] = b;
    const l = Math.hypot(X - x, Y - y, Z - z);
    if (l < 0.001) return;
    const u = [(X - x) / l, (Y - y) / l, (Z - z) / l];
    const len = Math.hypot(u[0], u[1]);
    const v = len < 0.01 ? [1, 0, 0] : [-u[1] / len, u[0] / len, 0];
    const n = [-u[2] * v[1], u[2] * v[0], u[0] * v[1] - u[1] * v[0]];
    const p = (q: PointDeBati, i: number): PointDeBati => q.map((f, k) => f + v[k] * w * ([1, 2].includes(i % 4) ? 0.5 : -0.5) + n[k] * d * (i % 4 > 1 ? 0.5 : -0.5)) as PointDeBati;
    primitive('rod', () => {
      for (let i = 0; i < 4; i++) face(mat, color, [p(a, i), p(b, i), p(b, i + 1), p(a, i + 1)], l * 0.71, (i % 2 ? d : w) * 0.71);
      for (const c of [a, b]) face(mat, color, [p(c, 0), p(c, 1), p(c, 2), p(c, 3)], w, d);
    });
  }

  function hoop(x: number, y: number, z: number, r: number, col: number, q = 0.012) {
    const p = (a: number, k: number): PointDeBati => [
      x + Math.cos((a * Math.PI) / 10) * (r + q * Math.cos((k * Math.PI) / 3)),
      y + Math.sin((a * Math.PI) / 10) * (r + q * Math.cos((k * Math.PI) / 3)),
      z + q * Math.sin((k * Math.PI) / 3),
    ];
    primitive('hoop', () => {
      for (let i = 0; i < 20; i++) for (let j = 0; j < 6; j++) face('iron', col, [p(i, j), p(i + 1, j), p(i + 1, j + 1), p(i, j + 1)]);
    });
  }

  return {
    rattacher(e, k, r, v) { emprise = e; cote = k; role = r; versant = v; },
    sculpture: (poser) => primitive('sculpture', poser),
    horsDuMur(poser) { const c = cote; cote = null; poser(); cote = c; },
    base, pt, face, box, cyl, panel, rod, hoop,
    marquerSeuil(x, z, largeur, hauteur, debut = pieces.length - 1, profil) {
      const seuil = { centre: pt(x, 0, z), largeur, hauteur, ...profil };
      for (let i = debut; i < pieces.length; i++) pieces[i].seuil = seuil;
    },
    feu(x, y, z, ton) { feux.push({ emprise, foyer: pt(x, y, z), ton }); },
    eteindre(n) { feux.length = n; },
    get emprise() { return emprise; },
    get pieces() { return pieces; },
    get feux() { return feux; },
  };
}

/** Les triangles d'une face, en rangs de ses sommets : `face` de `city.js` jusqu'à 4 sommets, `trianglesDuPolygone` au-delà. */
export function trianglesDeLaFace(pts: readonly PointDeBati[]): [number, number, number][] {
  if (pts.length === 3) return [[0, 1, 2]];
  if (pts.length === 4) return [[0, 1, 2], [0, 2, 3]];
  const poly: Vec3[] = pts.map(([x, y, z]) => ({ x, y, z }));
  return trianglesDuPolygone(poly).map((tri) => tri.map((q) => poly.indexOf(q)) as [number, number, number]);
}

/** Le rang des sommets d'un lot, sur deux octets tant qu'ils y tiennent. */
const rangs = (sommets: number, combien: number) => sommets > 65536 ? new Uint32Array(combien) : new Uint16Array(combien);

/** Le tour (m) d'une pièce sous lequel elle ne se voit que de près : une baguette, un petit-bois, une ferrure. */
const TOUR_DU_FIN_M = 0.42;
/** La plus grande dimension (m) sous laquelle une pièce ne se voit que de près. */
const LONGUEUR_DU_FIN_M = 0.45;
/** La surface (m²) sous laquelle une pièce pleine ne se voit que de près : un appui, un linteau de fenêtre. */
const SURFACE_DU_FIN_M2 = 0.7;

/** D'où se voit une pièce posée dans la ville, à son tour, à sa longueur et à sa surface. */
export function porteeDe({ dedans, faces, forme }: PieceDeBati): PorteeDeLot {
  if (dedans) return 'dedans';
  let aire = 0;
  const [bas, haut] = [[Infinity, Infinity, Infinity], [-Infinity, -Infinity, -Infinity]];
  for (const { pts } of faces) {
    for (const q of pts) for (let i = 0; i < 3; i++) { bas[i] = Math.min(bas[i], q[i]); haut[i] = Math.max(haut[i], q[i]); }
    for (let i = 2; i < pts.length; i++) aire += aireDuTriangle(pts[0], pts[i - 1], pts[i]);
  }
  const longueur = Math.hypot(haut[0] - bas[0], haut[1] - bas[1], haut[2] - bas[2]);
  const fine = longueur < LONGUEUR_DU_FIN_M || (faces.length > 1 && aire < TOUR_DU_FIN_M * longueur) || (forme === 'convexe' && aire < SURFACE_DU_FIN_M2);
  return fine ? 'pres' : 'loin';
}
const aireDuTriangle = ([ax, ay, az]: PointDeBati, [bx, by, bz]: PointDeBati, [cx, cy, cz]: PointDeBati) => {
  const ux = bx - ax, uy = by - ay, uz = bz - az, vx = cx - ax, vy = cy - ay, vz = cz - az;
  return Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) / 2;
};

/** Le fer d'une maison délabrée (`linear-srgb`) : rouille et crasse. */
const ROUILLE = [0.03, 0.019, 0.013];

/** Un tableau de `type` qui s'allonge, hors du tas. */
function suite<T extends Float32Array | Uint8Array | Uint16Array | Uint32Array>(type: new (n: number) => T) {
  let valeurs = new type(256), n = 0;
  return {
    ajouter(...ajoutees: number[]) {
      if (n + ajoutees.length > valeurs.length) {
        const avant = valeurs;
        valeurs = new type(2 * avant.length + ajoutees.length);
        valeurs.set(avant);
      }
      for (const v of ajoutees) valeurs[n++] = v;
    },
    finir: () => valeurs.slice(0, n) as T,
  };
}

/** Les lots des pièces, par tranche, portée et matière dans l'ordre d'émission ; une pièce lue ne se garde pas. */
export function flush(pieces: Iterable<PieceDeBati>, origine: { x: number; z: number }, porteeDUne: (p: PieceDeBati) => PorteeDeLot = () => 'loin'): LotDeBati[] {
  const nouveau = (tranche: number, portee: PorteeDeLot, mat: string) => ({
    tranche, portee, mat, sommets: 0, usee: false,
    positions: suite(Float32Array), couleurs: suite(Uint16Array), uv: suite(Float32Array), usures: suite(Uint8Array), indices: suite(Uint32Array),
  });
  const lots: ReturnType<typeof nouveau>[] = [], parCle = new Map<string, Map<string, (typeof lots)[number]>>();
  for (const p of pieces) {
    const { usure, tranche } = p, portee = porteeDUne(p), cle = `${tranche}|${portee}`;
    let parMatiere = parCle.get(cle);
    if (!parMatiere) parCle.set(cle, (parMatiere = new Map()));
    for (const { mat, lin, pts, uv } of p.faces) {
      let lot = parMatiere.get(mat);
      if (!lot) {
        parMatiere.set(mat, (lot = nouveau(tranche, portee, mat)));
        lots.push(lot);
      }
      if (usure) lot.usee = true;
      const rouille = mat === 'iron' ? 0.85 * (usure?.delabrement ?? 0) : 0, [r, v, b] = rouille ? lin.map((c, i) => c + rouille * (ROUILLE[i] - c)) : lin;
      for (let i = 0; i < pts.length; i++) {
        const [x, y, z] = pts[i];
        lot.positions.ajouter(x - origine.x, y, z - origine.z);
        lot.couleurs.ajouter(Math.round(65535 * r), Math.round(65535 * v), Math.round(65535 * b));
        // la suie s'épaissit du pied à l'égout
        if (usure) lot.usures.ajouter(Math.round(255 * usure.suie * (0.3 + 0.7 * Math.min(1, Math.max(0, (y - (usure.pied ?? 0)) / usure.h)))), Math.round(255 * usure.mousse), Math.round(255 * usure.delabrement), 0);
        else lot.usures.ajouter(0, 0, 0, 0);
        if (mat === 'street') lot.uv.ajouter(x - origine.x, z - origine.z);
        else lot.uv.ajouter(uv[i][0], uv[i][1]);
      }
      for (const [i, j, k] of trianglesDeLaFace(pts)) lot.indices.ajouter(lot.sommets + i, lot.sommets + j, lot.sommets + k);
      lot.sommets += pts.length;
    }
  }
  return lots.map(({ tranche, portee, mat, sommets, usee, ...suites }) => {
    const positions = suites.positions.finir(), larges = suites.indices.finir(), indices = rangs(sommets, larges.length);
    indices.set(larges);
    return { tranche, portee, mat, positions, normales: normales(positions, indices, mat === 'linge'), couleurs: suites.couleurs.finir(), uv: suites.uv.finir(), ...(usee && { usures: suites.usures.finir() }), indices };
  });
}

/** Les `lots`, ceux d'une même tranche, d'une même portée et d'une même matière réunis. */
export function fondreLesLots(lots: readonly LotDeBati[]): LotDeBati[] {
  const memes = new Map<string, LotDeBati[]>();
  for (const l of lots) {
    const cle = `${l.tranche}|${l.portee}|${l.mat}`, groupe = memes.get(cle);
    if (groupe) groupe.push(l);
    else memes.set(cle, [l]);
  }
  return Array.from(memes.values(), (groupe) => {
    if (groupe.length === 1) return groupe[0];
    const sommets = groupe.reduce((n, l) => n + l.positions.length / 3, 0);
    const suite = <T extends Float32Array | Int8Array | Uint16Array>(reunis: T, champ: (l: LotDeBati) => T) => {
      let n = 0;
      for (const l of groupe) { reunis.set(champ(l), n); n += champ(l).length; }
      return reunis;
    };
    const usures = groupe.some((l) => l.usures) ? new Uint8Array(sommets * 4) : undefined;
    const indices = rangs(sommets, groupe.reduce((n, l) => n + l.indices.length, 0));
    let n = 0, k = 0;
    for (const l of groupe) {
      if (l.usures) usures!.set(l.usures, n * 4);
      for (const i of l.indices) indices[k++] = n + i;
      n += l.positions.length / 3;
    }
    const { tranche, portee, mat } = groupe[0];
    return {
      tranche, portee, mat, positions: suite(new Float32Array(sommets * 3), (l) => l.positions), normales: suite(new Int8Array(sommets * 4), (l) => l.normales),
      couleurs: suite(new Uint16Array(sommets * 3), (l) => l.couleurs), uv: suite(new Float32Array(sommets * 2), (l) => l.uv), ...(usures && { usures }), indices,
    };
  });
}

/** Le premier sommet posé à la place de chaque sommet de `p`, au millimètre. */
function rangsSoudes(p: Float32Array): Uint32Array {
  const premiers = new Map<string, number>();
  return Uint32Array.from({ length: p.length / 3 }, (_, i) => {
    const cle = [0, 1, 2].map((k) => Math.round(1000 * p[3 * i + k])).join();
    if (!premiers.has(cle)) premiers.set(cle, i);
    return premiers.get(cle)!;
  });
}

/** `normals` de `maconnerie.js` : produit vectoriel et accumulation en float32, normalisés sur un octet ; une surface `souple` les partage d'une face à l'autre. */
function normales(p: Float32Array, idx: Uint16Array | Uint32Array, souple: boolean): Int8Array {
  const n = new Float32Array(p.length), soudes = souple ? rangsSoudes(p) : undefined;
  for (let j = 0; j < idx.length; j += 3) {
    const a = 3 * idx[j], b = 3 * idx[j + 1], c = 3 * idx[j + 2];
    const ux = p[c] - p[b], uy = p[c + 1] - p[b + 1], uz = p[c + 2] - p[b + 2];
    const vx = p[a] - p[b], vy = p[a + 1] - p[b + 1], vz = p[a + 2] - p[b + 2];
    const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
    n[a] += x;
    n[a + 1] += y;
    n[a + 2] += z;
    n[b] += x;
    n[b + 1] += y;
    n[b + 2] += z;
    n[c] += x;
    n[c + 1] += y;
    n[c + 2] += z;
  }
  if (soudes) {
    const seules = n.slice();
    soudes.forEach((k, i) => { if (k !== i) for (let c = 0; c < 3; c++) n[3 * k + c] += seules[3 * i + c]; });
    soudes.forEach((k, i) => { for (let c = 0; c < 3; c++) n[3 * i + c] = n[3 * k + c]; });
  }
  const octets = new Int8Array((n.length / 3) * 4);
  for (let j = 0, k = 0; j < n.length; j += 3, k += 4) {
    const scale = 127 / (Math.sqrt(n[j] * n[j] + n[j + 1] * n[j + 1] + n[j + 2] * n[j + 2]) || 1);
    octets[k] = Math.round(n[j] * scale);
    octets[k + 1] = Math.round(n[j + 1] * scale);
    octets[k + 2] = Math.round(n[j + 2] * scale);
  }
  return octets;
}
