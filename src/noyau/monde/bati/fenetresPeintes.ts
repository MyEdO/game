/**
 * Les fenêtres peintes du bâti porté (conception V2a-1 § 3.4, § 11 M2) : aux étages sans croisée d'habillage, les
 * baies visibles de l'atlas reçoivent une croisée (`shutter` de `city.js`). Une croisée posée cède à toute pièce
 * qu'elle pénètre de plus d'1 mm (découpe de `angles.ts`), la
 * face peinte et les pièces du mur qui la porte exceptées ; elle n'est retirée que si sa baie est cachée, pièces
 * pénétrantes comprises. Se lit après la règle d'angle : l'habillage qu'elle lit n'est plus découpé ensuite.
 */
import type { Scene } from '../scene';
import type { AtelierDeBati, FaceDeBati, PieceDeBati, PointDeBati, UvDeBati } from './atelier';
import {
  appliquer, appui, boite, disjointe, emprisesDuBati, EPS, formesDePiece, massesDe, normale, normaleDehors, norme, penetration,
  PENETRATION, planAuNiveau, scal, sous, unitaire, versantsParEmprise, type Boite, type Convexe, type Emprise3, type Masse, type OpDAngle, type PlanDeCoupe,
} from './angles';
import { LARGEUR_MIN_BAIE, type Menuiserie } from './menuiserie';
import { BAS_APPUI, DEBORD_APPUI, DEBORD_LINTEAU } from './modelesDeFenetre';
import type { PorteDuBati } from './portesDuBati';

type V3 = PointDeBati;

/** `patina` de `optics.js`, matière `facades` : six croisées et une vitrine de l'atlas, `[cx, cy, w, h]` en coordonnées du quart `fract(uv·2)`. */
const BAIES: readonly (readonly [number, number, number, number])[] = [
  [0.252, 0.883, 0.115, 0.126], [0.526, 0.883, 0.115, 0.126], [0.8, 0.883, 0.115, 0.126],
  [0.252, 0.619, 0.115, 0.126], [0.526, 0.619, 0.115, 0.126], [0.8, 0.619, 0.115, 0.126],
  [0.681, 0.268, 0.292, 0.169],
];
/** Le pas de la trame de couverture (m). */
const TRAME = 0.05;
/** L'écart sous lequel un point est sur une face, et la distance d'un côté de l'anneau sous laquelle il porte la face (m). */
const SUR_LA_FACE = 1e-6;
const PORTEE_DU_COTE = 1;
/** `shutter` : la peinture de la croisée posée. */
const PEINTURE = 0x76513b;
/** Le côté (m) des cases du plan où se cherchent les pièces qu'une croisée peut pénétrer. */
const CASE = 4;

/** L'application affine uv → monde de la face, portée par trois sommets et vérifiée sur tous ; `null` si ses UV ne sont pas
 *  affines. */
function applicationDesUv(f: FaceDeBati): ((u: UvDeBati) => V3) | null {
  const n = f.pts.length;
  for (const [i1, i2] of [[1, n - 1], [1, 2]]) {
    const [p0, p1, p2] = [f.pts[0], f.pts[i1], f.pts[i2]], [t0, t1, t2] = [f.uv[0], f.uv[i1], f.uv[i2]];
    const d1 = [t1[0] - t0[0], t1[1] - t0[1]], d2 = [t2[0] - t0[0], t2[1] - t0[1]], det = d1[0] * d2[1] - d1[1] * d2[0];
    if (Math.abs(det) < 1e-15) continue;
    const e1 = sous(p1, p0), e2 = sous(p2, p0);
    const A = (u: UvDeBati): V3 => {
      const r = [u[0] - t0[0], u[1] - t0[1]], al = (r[0] * d2[1] - r[1] * d2[0]) / det, be = (d1[0] * r[1] - d1[1] * r[0]) / det;
      return [p0[0] + al * e1[0] + be * e2[0], p0[1] + al * e1[1] + be * e2[1], p0[2] + al * e1[2] + be * e2[2]];
    };
    if (f.pts.every((q, i) => norme(sous(A(f.uv[i]), q)) <= SUR_LA_FACE)) return A;
  }
  return null;
}

/** La normale du dehors, horizontale, d'une face de `e` : celle de son côté s'il est connu, sinon celle du côté de
 *  l'anneau parallèle à la face et le plus proche (à moins de `PORTEE_DU_COTE`), sinon le sens qui s'éloigne du centre de
 *  l'anneau. */
function dehorsDe(f: FaceDeBati, cote: number | null, e: Emprise3 | undefined): V3 | null {
  const nf = normale(f.pts), h = unitaire([nf[0], 0, nf[2]]);
  if (!h) return null;
  const oriente = (n: V3): V3 => (scal(n, h) < 0 ? [-h[0], 0, -h[2]] : h);
  if (!e) return h;
  if (cote !== null) return oriente(normaleDehors(e, cote));
  const c = f.pts.reduce((s, q): V3 => [s[0] + q[0] / f.pts.length, 0, s[2] + q[2] / f.pts.length], [0, 0, 0]);
  let proche: V3 | null = null, dmin = PORTEE_DU_COTE;
  e.anneau.forEach(([x0, z0], j) => {
    const [x1, z1] = e.anneau[(j + 1) % e.anneau.length], L = Math.hypot(x1 - x0, z1 - z0);
    if (L < 1e-9) return;
    const n = normaleDehors(e, j);
    if (Math.abs(scal(n, h)) < 0.999) return;
    const t = Math.max(0, Math.min(1, ((c[0] - x0) * (x1 - x0) + (c[2] - z0) * (z1 - z0)) / (L * L)));
    const d = Math.hypot(c[0] - x0 - t * (x1 - x0), c[2] - z0 - t * (z1 - z0));
    if (d < dmin) [dmin, proche] = [d, n];
  });
  if (proche) return oriente(proche);
  const m = e.anneau.reduce((s, [x, z]) => [s[0] + x / e.anneau.length, s[1] + z / e.anneau.length], [0, 0]);
  return oriente([c[0] - m[0], 0, c[2] - m[1]]);
}

/** Les baies de `BAIES` que la face montre sur plus du quart de leur aire, chacune coupée à la face (§ 3.4 règle 1). */
function baiesDeLaFace(f: FaceDeBati): { quart: [number, number]; k: number; coins: [V3, V3, V3, V3] }[] {
  const A = applicationDesUv(f);
  if (!A) return [];
  const us = f.uv.map((t) => t[0]), vs = f.uv.map((t) => t[1]);
  const [u0, u1, v0, v1] = [Math.min(...us), Math.max(...us), Math.min(...vs), Math.max(...vs)];
  const sortie: ReturnType<typeof baiesDeLaFace> = [];
  for (let qx = Math.floor(u0 * 2); qx < u1 * 2; qx++) for (let qy = Math.floor(v0 * 2); qy < v1 * 2; qy++) BAIES.forEach(([cx, cy, w, h], k) => {
    const R = [(qx + cx - w / 2) / 2, (qx + cx + w / 2) / 2, (qy + cy - h / 2) / 2, (qy + cy + h / 2) / 2];
    let poly: UvDeBati[] = f.uv.map((t) => [t[0], t[1]]);
    for (const [ax, s, lim] of [[0, 1, R[0]], [0, -1, R[1]], [1, 1, R[2]], [1, -1, R[3]]] as const) {
      const coupe: UvDeBati[] = [];
      poly.forEach((b, i) => {
        const a = poly[(i + poly.length - 1) % poly.length], da = s * (a[ax] - lim), db = s * (b[ax] - lim);
        if (da >= 0 !== db >= 0) {
          const t = da / (da - db);
          coupe.push([a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])]);
        }
        if (db >= 0) coupe.push(b);
      });
      poly = coupe;
      if (!poly.length) break;
    }
    if (poly.length < 3) return;
    const aireUv = Math.abs(poly.reduce((s2, a, i) => s2 + a[0] * poly[(i + 1) % poly.length][1] - poly[(i + 1) % poly.length][0] * a[1], 0)) / 2;
    if (aireUv <= 0.25 * (w / 2) * (h / 2)) return;
    const xs = poly.map((t) => t[0]), ys = poly.map((t) => t[1]);
    const [U0, U1, V0, V1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    sortie.push({ quart: [qx, qy], k, coins: [A([U0, V0]), A([U1, V0]), A([U1, V1]), A([U0, V1])] });
  });
  return sortie;
}

/** La baie conserve le plus large intervalle libre entre les huisseries de son mur. */
function reserverLesPortes(portes: readonly PorteDuBati[], pieces: readonly PieceDeBati[]) {
  type Reserve = { porte: PorteDuBati; gauche: number; droite: number; haut: number };
  const parMur = new Map<string, Reserve[]>();
  const parSeuil = new Map<NonNullable<PieceDeBati['seuil']>, Reserve>();
  for (const porte of portes) {
    const r = { porte, gauche: -porte.largeur / 2, droite: porte.largeur / 2, haut: porte.hauteur };
    if (porte.seuil) parSeuil.set(porte.seuil, r);
    for (const mur of [porte, porte.voisine]) {
      if (!mur) continue;
      const cle = `${mur.emprise}|${mur.cote}`;
      (parMur.get(cle) ?? parMur.set(cle, []).get(cle)!).push(r);
    }
  }
  for (const p of pieces) {
    if (!p.seuil || p.vantail || p.ornement) continue;
    const r = parSeuil.get(p.seuil);
    if (!r) continue;
    const { x, z, nx, nz } = r.porte;
    for (const f of p.faces) for (const [u, y, v] of f.pts) {
      const t = (u - x) * nz - (v - z) * nx;
      r.gauche = Math.min(r.gauche, t);
      r.droite = Math.max(r.droite, t);
      r.haut = Math.max(r.haut, y);
    }
  }
  return (p: PieceDeBati, coins: [V3, V3, V3, V3]) => {
    const reserves = parMur.get(`${p.emprise}|${p.cote}`);
    if (!reserves) return true;
    const bas = Math.min(coins[0][1], coins[3][1]) - BAS_APPUI;
    const haut = Math.max(coins[0][1], coins[3][1]) + DEBORD_LINTEAU;
    if (haut <= 0) return true;
    const cote = sous(coins[1], coins[0]), largeur = norme(cote);
    const axe = unitaire(cote);
    if (!axe) return false;
    const interdits: [number, number][] = [];
    for (const r of reserves) {
      if (bas >= r.haut) continue;
      const { x, z, nx, nz } = r.porte;
      const milieu = scal(sous([x, 0, z], coins[0]), axe);
      const sens = axe[0] * nz - axe[2] * nx;
      const a = milieu + sens * r.gauche, b = milieu + sens * r.droite;
      const g = Math.max(0, Math.min(a, b) - DEBORD_APPUI), d = Math.min(largeur, Math.max(a, b) + DEBORD_APPUI);
      if (g < d) interdits.push([g, d]);
    }
    if (!interdits.length) return true;
    interdits.sort(([a], [b]) => a - b);
    let debut = 0, gauche = 0, droite = 0;
    for (const [g, d] of [...interdits, [largeur, largeur]]) {
      if (g - debut > droite - gauche) [gauche, droite] = [debut, g];
      debut = Math.max(debut, d);
    }
    if (droite - gauche < LARGEUR_MIN_BAIE) return false;
    for (const [i, j] of [[0, 1], [3, 2]]) {
      const a = coins[i], b = coins[j];
      for (let k = 0; k < 3; k++) {
        const ecart = b[k] - a[k];
        b[k] = a[k] + ecart * droite / largeur;
        a[k] += ecart * gauche / largeur;
      }
    }
    return true;
  };
}

/** La distance le long de `d` de `o` au triangle `abc`, ou −1 (Möller–Trumbore). */
function rayonTriangle(o: V3, d: V3, a: V3, b: V3, c: V3): number {
  const e1 = sous(b, a), e2 = sous(c, a);
  const p: V3 = [d[1] * e2[2] - d[2] * e2[1], d[2] * e2[0] - d[0] * e2[2], d[0] * e2[1] - d[1] * e2[0]], det = scal(e1, p);
  if (Math.abs(det) < 1e-14) return -1;
  const t0 = sous(o, a), u = scal(t0, p) / det;
  if (u < -1e-12 || u > 1 + 1e-12) return -1;
  const q: V3 = [t0[1] * e1[2] - t0[2] * e1[1], t0[2] * e1[0] - t0[0] * e1[2], t0[0] * e1[1] - t0[1] * e1[0]], v = scal(d, q) / det;
  if (v < -1e-12 || u + v > 1 + 1e-12) return -1;
  return scal(e2, q) / det;
}

/** Le rayon `o + t·d` entre-t-il, à `t` > 0, dans le convexe `plans`. */
function rayonConvexe(o: V3, d: V3, plans: readonly PlanDeCoupe[]): boolean {
  let t0 = SUR_LA_FACE, t1 = Infinity;
  for (const pl of plans) {
    const nd = scal(pl, d), e = pl[3] - scal(pl, o);
    if (Math.abs(nd) < 1e-14) {
      if (e < 0) return false;
    } else if (nd > 0) t1 = Math.min(t1, e / nd);
    else t0 = Math.max(t0, e / nd);
    if (t0 >= t1) return false;
  }
  return true;
}

/** Les plans d'appui d'un convexe : de part et d'autre, chaque normale de face et chaque axe du repère. Une face absente
 *  (dessous d'une `box`, bouts d'un segment de `hoop`) est ainsi bornée par son appui. */
function plansDuConvexe(c: Convexe): PlanDeCoupe[] {
  const plans: PlanDeCoupe[] = [];
  for (const a of [...c.axes, [1, 0, 0] as V3, [0, 1, 0] as V3, [0, 0, 1] as V3]) {
    const b: V3 = [-a[0], -a[1], -a[2]];
    plans.push([a[0], a[1], a[2], appui(c.v, a)], [b[0], b[1], b[2], appui(c.v, b)]);
  }
  return plans;
}

/** L'op d'une croisée de centre `c` contre la forme `b` : un convexe s'ôte ; une forme sans volume (lame, ou convexe de
 *  faces confondues), la croisée garde le côté de son plan où est `c`, au-delà de son sommet le plus avancé de ce côté
 *  (une lame non plane est bornée par son appui) ; `null` si `c` est sur son plan. */
function opContre(b: Convexe, lame: boolean, c: V3): OpDAngle | null {
  const nl = lame ? b.axes[0] : b.axes.find((a) => appui(b.v, a) + appui(b.v, [-a[0], -a[1], -a[2]]) <= EPS);
  if (!nl) return { oter: plansDuConvexe(b) };
  const cote = scal(nl, c) - scal(nl, b.v[0]);
  if (Math.abs(cote) <= SUR_LA_FACE) return null;
  const s = cote < 0 ? 1 : -1, n: V3 = [s * nl[0], s * nl[1], s * nl[2]];
  return { garder: [n[0], n[1], n[2], -appui(b.v, [-n[0], -n[1], -n[2]])] };
}

/** Une pièce qui compte contre une croisée posée : sa pièce reçue ou posée (rang dans la sortie), ou une masse d'autrui. */
type Obstacle = { rang: number; piece: PieceDeBati; formes: Convexe[] } | { masse: Masse };

/** Les croisées posées sur les baies des murs `facades` et panneaux `fenetrePeinte` réglés par `reglerLesAngles`, par la
 *  `menuiserie` de l'`atelier` : les pièces reçues suivies des croisées. */
export function poserLesCroisees(
  pieces: readonly PieceDeBati[],
  scene: Pick<Scene, 'emprises' | 'metresPerTile' | 'origineDuReleve'>,
  atelier: AtelierDeBati,
  menuiserie: Menuiserie,
  portes: readonly PorteDuBati[],
): { pieces: PieceDeBati[] } {
  const emprises = emprisesDuBati(scene);
  const ajusterBaie = reserverLesPortes(portes, pieces);
  const maisons = new Map((scene.emprises ?? []).flatMap((e) => e.batisseur?.type === 'maisonMarchande' ? [[e.id, e.batisseur] as const] : []));
  const etageDe = (p: PieceDeBati, f: FaceDeBati) => {
    const b = maisons.get(p.emprise);
    if (!b || p.cote === null) return;
    const y = f.pts.reduce((s, q) => s + q[1], 0) / f.pts.length;
    const etage = y >= b.h ? b.floors : Math.min(b.floors - 1, Math.floor(y / b.story));
    return { etage, cle: `${p.emprise}|${p.cote}|${etage}`, plafond: etage === b.floors ? Infinity : etage === b.floors - 1 ? b.h : (etage + 1) * b.story };
  };
  const habilles = new Set<string>();
  for (const e of scene.emprises ?? []) for (const a of e.ajouts ?? []) {
    if (a.type === 'boite' && a.acces) habilles.add(`${e.id}|${a.cote}|${a.acces.niveau}`);
  }
  const parEmprise = new Map<string, number[]>();
  pieces.forEach((p, i) => {
    (parEmprise.get(p.emprise) ?? parEmprise.set(p.emprise, []).get(p.emprise)!).push(i);
    if (p.role !== 'habillage' || p.seuil) return;
    for (const f of p.faces) if (f.mat === 'lattice') {
      const etage = etageDe(p, f);
      if (etage) habilles.add(etage.cle);
    }
  });
  const versants = versantsParEmprise(pieces);
  const masses = [...emprises.values()].flatMap((e) => massesDe(e, versants.get(e.id) ?? []));
  const formes = new Map<number, Convexe[]>();
  const formesDe = (i: number) => formes.get(i) ?? formes.set(i, formesDePiece(sortie[i])).get(i)!;
  // les obstacles par case de `CASE` m du plan, d'après leur boîte : pièces reçues (rang), masses (`pieces.length` + rang),
  // croisées posées (à la suite), dans cet ordre
  const sortie = [...pieces];
  const boites = new Map<number, Boite>();
  const boiteDe = (i: number) => boites.get(i) ?? boites.set(i, boite(sortie[i].faces.map((f) => f.pts))).get(i)!;
  const grille = new Map<string, number[]>();
  const cases = ({ lo, hi }: Boite) => {
    const k: string[] = [];
    for (let x = Math.floor(lo[0] / CASE); x <= Math.floor(hi[0] / CASE); x++)
      for (let z = Math.floor(lo[2] / CASE); z <= Math.floor(hi[2] / CASE); z++) k.push(`${x},${z}`);
    return k;
  };
  const ranger = (b: Boite, i: number) => {
    for (const c of cases(b)) (grille.get(c) ?? grille.set(c, []).get(c)!).push(i);
  };
  pieces.forEach((_, i) => ranger(boiteDe(i), i));
  masses.forEach((m, k) => ranger(m.convexe, pieces.length + k));
  const posees: number[] = [];

  /** La baie est-elle couverte : chaque point de sa trame, lancé selon `n`, rencontre une face opaque de `couvrantes` ou une
   *  masse. */
  const couverture = (coins: readonly V3[], n: V3, couvrantes: readonly number[], massesEnPlus: readonly Masse[]) => {
    const [c0, c1, , c3] = coins, du = sous(c1, c0), dv = sous(c3, c0), lu = norme(du), lv = norme(dv);
    const nu = Math.max(1, Math.round(lu / TRAME)), nv = Math.max(1, Math.round(lv / TRAME));
    const eu: V3 = [du[0] / lu, du[1] / lu, du[2] / lu], ev: V3 = [dv[0] / lv, dv[1] / lv, dv[2] / lv];
    const tris: { a: V3; b: V3; c: V3 }[] = [];
    // la boîte `[lo, hi]` projetée sur `e`, depuis `c0` : son centre et son demi-empan
    const centre = ({ lo, hi }: Boite, e: V3) => (lo[0] + hi[0]) / 2 * e[0] + (lo[1] + hi[1]) / 2 * e[1] + (lo[2] + hi[2]) / 2 * e[2] - scal(c0, e);
    const empan = ({ lo, hi }: Boite, e: V3) => (Math.abs(e[0]) * (hi[0] - lo[0]) + Math.abs(e[1]) * (hi[1] - lo[1]) + Math.abs(e[2]) * (hi[2] - lo[2])) / 2;
    for (const i of couvrantes) {
      // la boîte de la pièce, dont chaque face est dedans : hors de la baie selon `eu` ou `ev`, aucune de ses faces n'y est
      const b = boiteDe(i), cu = centre(b, eu), ru = empan(b, eu), cv = centre(b, ev), rv = empan(b, ev);
      if (cu + ru < -SUR_LA_FACE || cu - ru > lu + SUR_LA_FACE || cv + rv < -SUR_LA_FACE || cv - rv > lv + SUR_LA_FACE) continue;
      for (const f of sortie[i].faces) {
      if (f.mat === 'ivy' || f.pts.length < 3 || !f.pts.some((q) => scal(sous(q, c0), n) > SUR_LA_FACE)) continue;
      const u = f.pts.map((q) => scal(sous(q, c0), eu)), v = f.pts.map((q) => scal(sous(q, c0), ev));
      if (Math.max(...u) < 0 || Math.min(...u) > lu || Math.max(...v) < 0 || Math.min(...v) > lv) continue;
      for (let j = 1; j + 1 < f.pts.length; j++) tris.push({ a: f.pts[0], b: f.pts[j], c: f.pts[j + 1] });
      }
    }
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
      const o: V3 = [0, 1, 2].map((k) => c0[k] + du[k] * ((i + 0.5) / nu) + dv[k] * ((j + 0.5) / nv)) as V3;
      if (!tris.some((x) => rayonTriangle(o, n, x.a, x.b, x.c) > SUR_LA_FACE) && !massesEnPlus.some((x) => rayonConvexe(o, n, x.plans))) return false;
    }
    return true;
  };

  pieces.forEach((p, ip) => p.faces.forEach((f) => {
    if ((f.mat !== 'facades' && f.mat !== 'fenetrePeinte') || f.pts.length < 3) return;
    if (maisons.get(p.emprise)?.fenetresManuelles) return;
    const etage = etageDe(p, f);
    const e = emprises.get(p.emprise), n = dehorsDe(f, p.cote, e && etage ? planAuNiveau(e, etage.etage) : e);
    if (!n) return;
    if (etage && habilles.has(etage.cle)) return;
    const candidates = baiesDeLaFace(f);
    if (!candidates.length) return;
    const rangee = candidates.reduce((a, b) => b.coins[3][1] - b.coins[0][1] > a.coins[3][1] - a.coins[0][1] ? b : a);
    for (const { quart, k, coins } of candidates) {
      if (etage) {
        if (quart[1] !== rangee.quart[1] || BAIES[k][1] !== BAIES[rangee.k][1]) continue;
        const descente = Math.max(0, coins[3][1] + 0.34 - etage.plafond);
        for (const q of coins) q[1] -= descente;
      }
      if (!ajusterBaie(p, coins)) continue;
      const memeEmprise = (parEmprise.get(p.emprise) ?? []).filter((i) => i !== ip);
      if (couverture(coins, n, memeEmprise, [])) continue;
      // § 3.4 règle 2 : `shutter`, au repère de la baie, +z local selon la normale du dehors
      const c = coins.reduce((s, q): V3 => [s[0] + q[0] / 4, s[1] + q[1] / 4, s[2] + q[2] / 4], [0, 0, 0]);
      const w = norme(sous(coins[1], coins[0])), h = norme(sous(coins[3], coins[0]));
      const base: [number, number, number] = [c[0], c[2], Math.atan2(-n[0], n[2])];
      const avant = atelier.pieces.length;
      atelier.rattacher(p.emprise, p.cote, 'remplacement');
      atelier.base(...base);
      menuiserie.windowAt(0, c[1], 0, w, h, PEINTURE, Math.floor(base[0] + base[1] + c[1]), false, maisons.get(p.emprise)?.fenetres);
      const croisee = atelier.pieces.slice(avant);

      // § 3.4 règle 5 : ce qui compte, hors la face peinte et le mur qui la porte (de l'emprise, ce qui passe devant son
      // plan et l'habillage de ses autres murs)
      const devant = (q: PieceDeBati) => q.faces.some((g) => g.pts.some((x) => scal(sous(x, coins[0]), n) > PENETRATION));
      const bc = boite(croisee.flatMap((q) => q.faces.map((f) => f.pts)));
      const obstacles = [...new Set(cases(bc).flatMap((c) => grille.get(c) ?? []))].sort((a, b) => a - b)
        .flatMap((i): Obstacle[] => {
          if (i >= pieces.length + masses.length) {
            const r = posees[i - pieces.length - masses.length];
            return disjointe(bc, boiteDe(r)) ? [] : [{ rang: r, piece: sortie[r], formes: formesDe(r) }];
          }
          if (i >= pieces.length) {
            const m = masses[i - pieces.length];
            return m.emprise !== p.emprise && !disjointe(bc, m.convexe) ? [{ masse: m }] : [];
          }
          const q = pieces[i], habillage = q.role === 'habillage';
          return i !== ip && !disjointe(bc, boiteDe(i)) && (q.emprise === p.emprise ? devant(q) || (habillage && q.cote !== p.cote) : habillage) ? [{ rang: i, piece: q, formes: formesDe(i) }] : [];
        });
      const penetrantes = new Set<Obstacle>();
      // la règle 5 rejouée sur les morceaux jusqu'au point fixe : un morceau peut pénétrer ce que la pièce entière ne
      // pénétrait pas (axes séparateurs du morceau, couvercles compris)
      const morceaux = croisee.flatMap((q) => {
        const ops: OpDAngle[] = [], vus = new Set<Obstacle>();
        let m = [q];
        for (;;) {
          const fm = m.flatMap(formesDePiece), avant = ops.length;
          for (const o of obstacles) {
            if (vus.has(o)) continue;
            const autres = 'masse' in o ? [o.masse.convexe] : o.formes;
            const touchees = autres.filter((b) => fm.some((a) => penetration(a, b) > PENETRATION));
            if (!touchees.length) continue;
            vus.add(o);
            penetrantes.add(o);
            for (const b of touchees) {
              const op = 'masse' in o ? { oter: o.masse.plans } : opContre(b, o.piece.forme === 'lame', c);
              if (op) ops.push(op);
            }
          }
          if (ops.length === avant) break;
          m = appliquer(q, ops).fragments;
        }
        return m;
      });

      // § 11 M2 : retirée seulement si la baie est cachée, pièces pénétrantes d'autrui comprises
      const dAutrui = [...penetrantes].filter((o) => ('masse' in o ? true : o.piece.emprise !== p.emprise));
      if (dAutrui.length) {
        const rangs = dAutrui.flatMap((o) => ('rang' in o ? [o.rang] : []));
        if (couverture(coins, n, [...memeEmprise, ...rangs], dAutrui.flatMap((o) => ('masse' in o ? [o.masse] : [])))) continue;
      }
      for (const m of morceaux) {
        sortie.push(m);
        ranger(boiteDe(sortie.length - 1), pieces.length + masses.length + posees.length);
        posees.push(sortie.length - 1);
      }
    }
  }));
  return { pieces: sortie };
}
