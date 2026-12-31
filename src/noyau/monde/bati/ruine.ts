/**
 * Une maison en ruine : son toit et ses murs arrêtés à une crête brisée, haute du côté qui tient et basse du côté
 * tombé ; dessous, son dedans à ciel ouvert, la tranche de ses murs, ses bois rompus et ses décombres. La crête est
 * un relief à facettes sur le plan de la maison : tout ce qui la dépasse tombe. MyEdO/game#5217
 */
import { aireOrientee, carreDeLaDistanceAuSegment, cordesDuContour, coupeSelonLEcart, dansLeContour, type Sommet } from '../../../geometry/contour';
import { hash32, seedStream } from '../../../lib/hash';
import { RETOUR_DE_POSE_M } from '../../../data/schemas/piecesDArete';
import type { Emprise, Scene } from '../scene';
import { atelierDeBati, patine, teinteDe, type FaceDeBati, type PieceDeBati, type PointDeBati, type UvDeBati } from './atelier';
import { couleur, lotDe, type Plan } from './lot';
import { enTriangles, sansDoublon, type Morceau } from './silhouette';

type Releve = Pick<Scene, 'metresPerTile' | 'origineDuReleve'>;

/** Le côté (m) d'une maille de la crête, et ce qu'elle déborde de la maison (m). */
const MAILLE_M = 0.85, DEBORD_M = 2.2;
/** Ce que la crête s'écarte de sa pente (m), en plus ou en moins ; ce que garde un angle de mur (m), et sa portée (m). */
const DENTS_M = 0.85, ANGLE_M = 1.3, PORTEE_D_ANGLE_M = 1.5;
/** L'écart (m) de deux solives et de deux chevrons rompus, le pas (m) qui en cherche le bout, et leur côté (m). */
const ENTRE_BOIS_M = 0.8, PAS_M = 0.2, BOIS_M = 0.17;
/** La plus grande hauteur (m) des décombres, et ce qu'ils s'étalent hors des murs (m). */
const TAS_M = 0.95, ETALE_M = 1.1;
/** Les pierres, les tuiles et les bois tombés sur un m² de décombres. */
const ECLATS_AU_M2 = 1.6;
/** De combien la crête passe le plancher du comble (m) là où le toit le couvre. */
const ATTIQUE_M = 1.6;
const BOIS = 0x4a3524;
/** Ce qu'un plancher à ciel ouvert garde de sa teinte, au sol et sous le toit ; et ce qu'il en garde encore sous un étage. */
const DELAVE = { bas: 0.3, haut: 0.5, couvert: 0.45 };
/** L'épaisseur (m) d'une cloison, sa porte (m), et ce qu'une cloison laisse de large à une pièce (m). */
const CLOISON_M = 0.14, PORTE_M = { large: 1, haut: 2 }, PIECE_M = 3.2;

/** Une maille : ses trois coins, et la crête et les décombres au-dessus d'eux, en plan `a·x + b·y + c`. */
type Relief = readonly [number, number, number];
interface Maille { coins: readonly [Sommet, Sommet, Sommet]; sens: number; crete: Relief; tas: Relief; bas: number; haut: number; x0: number; y0: number; x1: number; y1: number }

const au = ([a, b, c]: Relief, x: number, y: number) => a * x + b * y + c;
function reliefDe([p, q, r]: Maille['coins'], [hp, hq, hr]: readonly number[]): Relief {
  const d = (q.x - p.x) * (r.y - p.y) - (r.x - p.x) * (q.y - p.y);
  const a = ((hq - hp) * (r.y - p.y) - (hr - hp) * (q.y - p.y)) / d, b = ((hr - hp) * (q.x - p.x) - (hq - hp) * (r.x - p.x)) / d;
  return [a, b, hp - a * p.x - b * p.y];
}

/** La part du morceau `m` où `ecart` est positif. */
function garder(m: Morceau, ecart: (p: readonly number[]) => number): Morceau[] {
  const ecarts = m.map(ecart);
  if (ecarts.every((d) => d >= 0)) return [m];
  if (ecarts.every((d) => d <= 0)) return [];
  if (ecarts.filter((d, i) => d > 0 !== ecarts[(i + 1) % m.length] > 0).length > 2) return enTriangles(m).flatMap((t) => garder(t, ecart));
  const part = sansDoublon(coupeSelonLEcart(m, ecarts)[0]);
  return part.length > 2 ? [part] : [];
}

/** De combien le point est du dedans du bord `k` de la maille, négatif au dehors. */
function dedansDuBord({ coins, sens }: Maille, k: number, x: number, y: number) {
  const a = coins[k], b = coins[(k + 1) % 3];
  return sens * ((b.x - a.x) * (y - a.y) - (b.y - a.y) * (x - a.x));
}
/** La part, dans la maille, d'un morceau dont `plan` rend le point au sol. */
const dansLaMaille = (t: Maille, morceaux: Morceau[], plan: (p: readonly number[]) => Plan): Morceau[] =>
  t.coins.reduce((reste, _, k) => reste.flatMap((m) => garder(m, (p) => dedansDuBord(t, k, ...plan(p)))), morceaux);

/** Les mailles d'une ruine, au repère de la maison. */
function maillesDe(e: Emprise, scene: Releve, ruine: { lacet: number; part: number; resteM: number }): Maille[] {
  const { ring, repere, maison } = lotDe(e, scene), de = seedStream(hash32('ruine', e.graine, ruine.lacet)), anneau = ring.map(([x, y]) => ({ x, y }));
  const a = ruine.lacet * Math.PI / 180 - repere.a, [dx, dy] = [Math.sin(a), -Math.cos(a)], faite = maison.h + maison.rise;
  const avance = (p: Sommet) => p.x * dx + p.y * dy, avances = anneau.map(avance), bout = Math.max(...avances), large = (bout - Math.min(...avances)) * ruine.part;
  const penche = (de() - 0.5) * 0.4, distance = (p: Sommet) => Math.sqrt(Math.min(...anneau.map((q, i) => carreDeLaDistanceAuSegment(p, q, anneau[(i + 1) % anneau.length]))));
  const noeud = (x: number, y: number) => {
    const p = { x: x + (de() - 0.5) * MAILLE_M * 0.6, y: y + (de() - 0.5) * MAILLE_M * 0.6 }, dent = (de() * 2 - 1) * DENTS_M, bosse = de();
    const q = (avance(p) - bout + large) / large, travers = (p.y * dx - p.x * dy) * penche;
    if (q <= 0) return { p, crete: faite + 6, tas: -1 };
    const angle = Math.min(...anneau.map((s) => Math.hypot(s.x - p.x, s.y - p.y))), chute = Math.max(0, 1 - q);
    const crete = Math.max(ruine.resteM * 0.6, ruine.resteM + (faite + 1 - ruine.resteM) * chute ** 1.5 + dent + travers + ANGLE_M * Math.max(0, 1 - angle / PORTEE_D_ANGLE_M) * 2);
    const tombe = Math.min(1, Math.max(0, (faite - crete) / maison.h)), haut = TAS_M * tombe * (0.35 + 0.65 * bosse);
    return { p, crete, tas: dansLeContour(p, anneau) ? haut : haut - (distance(p) / ETALE_M) * TAS_M * 0.75 };
  };
  const xs = ring.map(([x]) => x), ys = ring.map(([, y]) => y), x0 = Math.min(...xs) - DEBORD_M, y0 = Math.min(...ys) - DEBORD_M;
  const n = Math.ceil((Math.max(...xs) + DEBORD_M - x0) / MAILLE_M), m = Math.ceil((Math.max(...ys) + DEBORD_M - y0) / MAILLE_M);
  const noeuds = Array.from({ length: (n + 1) * (m + 1) }, (_, i) => noeud(x0 + (i % (n + 1)) * MAILLE_M, y0 + Math.floor(i / (n + 1)) * MAILLE_M));
  return Array.from({ length: n * m }, (_, i) => {
    const k = i + Math.floor(i / n), [A, B, C, D] = [noeuds[k], noeuds[k + 1], noeuds[k + n + 2], noeuds[k + n + 1]];
    return (i + Math.floor(i / n)) % 2 ? [[A, B, C], [A, C, D]] : [[A, B, D], [B, C, D]];
  }).flat().map((trois): Maille => {
    const coins = trois.map(({ p }) => p) as [Sommet, Sommet, Sommet], cretes = trois.map((s) => s.crete), [p, q, r] = coins;
    return {
      coins, sens: Math.sign((q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x)), crete: reliefDe(coins, cretes), tas: reliefDe(coins, trois.map((s) => s.tas)), bas: Math.min(...cretes), haut: Math.max(...cretes),
      x0: Math.min(p.x, q.x, r.x), y0: Math.min(p.y, q.y, r.y), x1: Math.max(p.x, q.x, r.x), y1: Math.max(p.y, q.y, r.y),
    };
  });
}

/** Chaque sommet de `anneau` reculé d'une épaisseur de mur le long de sa bissectrice, sans jamais retourner un pan coupé
 *  plus court que deux épaisseurs. */
function anglesDuDedans(anneau: readonly Plan[]): Plan[] {
  const s = Math.sign(aireOrientee(anneau.map(([x, y]) => ({ x, y })))), n = anneau.length;
  const cotes = anneau.map(([ax, ay], i) => { const [bx, by] = anneau[(i + 1) % n], long = Math.hypot(bx - ax, by - ay); return { long, x: -s * (by - ay) / long, y: s * (bx - ax) / long }; });
  return anneau.map(([x, y], i) => {
    const [u, v] = [cotes[(i + n - 1) % n], cotes[i]], k = Math.min(RETOUR_DE_POSE_M / (1 + u.x * v.x + u.y * v.y), Math.min(u.long, v.long) / 3);
    return [x + (u.x + v.x) * k, y + (u.y + v.y) * k];
  });
}

/** La ruine de l'emprise `e`, ou rien. */
function ruineDe(e: Emprise, scene: Releve) {
  const maison = e.batisseur;
  if (maison?.type !== 'maisonMarchande' || !maison.ruine) return undefined;
  const { ring, niveaux, repere, comble } = lotDe(e, scene), mailles = maillesDe(e, scene, maison.ruine), { h, story, floors } = maison;
  const [ca, sa] = [Math.cos(repere.a), Math.sin(repere.a)];
  const auLot = (x: number, z: number): Plan => [ca * (x - repere.x) + sa * (z - repere.z), ca * (z - repere.z) - sa * (x - repere.x)];
  const sous = (x0: number, y0: number, x1: number, y1: number) => mailles.filter((t) => t.x0 < x1 && t.x1 > x0 && t.y0 < y1 && t.y1 > y0);
  const mailleEn = (x: number, y: number) => mailles.find((t) => t.coins.every((_, k) => dedansDuBord(t, k, x, y) >= -1e-9));
  const crete = (x: number, y: number) => { const t = mailleEn(x, y); return t ? au(t.crete, x, y) : Infinity; };

  /** Ce qui reste de la face `f` sous la crête. */
  function raser(f: FaceDeBati): FaceDeBati[] {
    const plans = f.pts.map(([x, , z]) => auLot(x, z)), hauts = f.pts.map((p) => p[1]), [bas, haut] = [Math.min(...hauts), Math.max(...hauts)];
    const [xs, ys] = [plans.map((p) => p[0]), plans.map((p) => p[1])];
    const dessus = sous(Math.min(...xs) - 1e-6, Math.min(...ys) - 1e-6, Math.max(...xs) + 1e-6, Math.max(...ys) + 1e-6);
    const sol = f.mat === 'worn' && haut - bas < 1e-6, teinte = DELAVE.bas + (DELAVE.haut - DELAVE.bas) * Math.min(1, haut / h), plafond = haut + (haut < h - 1e-3 ? story : ATTIQUE_M);
    const teint = (k: number) => teinteDe(patine(f.hex, teinte * k));
    if (dessus.every((t) => t.bas >= (sol ? plafond : haut))) return [sol ? { ...f, ...teint(DELAVE.couvert) } : f];
    if (dessus.every((t) => t.haut <= bas)) return [];
    const m: Morceau = f.pts.map((p, i) => [...p, ...f.uv[i], ...plans[i]]), plan = (p: readonly number[]): Plan => [p[5], p[6]];
    const rendre = (q: Morceau, lavis?: ReturnType<typeof teint>): FaceDeBati => ({ ...f, ...lavis, pts: q.map(([x, y, z]): PointDeBati => [x, y, z]), uv: q.map((p): UvDeBati => [p[3], p[4]]) });
    return dessus.filter((t) => t.haut > bas).flatMap((t) => {
      const cime = (p: readonly number[]) => au(t.crete, p[5], p[6]), reste = dansLaMaille(t, [m], plan).flatMap((q) => (t.bas >= haut ? [q] : garder(q, (p) => cime(p) - p[1])));
      if (!sol) return reste.map((q) => rendre(q));
      return reste.flatMap((q) => [...garder(q, (p) => cime(p) - plafond).map((c) => rendre(c, teint(DELAVE.couvert))), ...garder(q, (p) => plafond - cime(p)).map((c) => rendre(c, teint(1)))]);
    });
  }

  /** Les cloisons de chaque étage, percées d'une porte, sous la crête. */
  function cloisons(): PieceDeBati[] {
    if (maison?.type !== 'maisonMarchande') return [];
    const a = atelierDeBati(), de = seedStream(hash32('cloisons', e.graine)), anneau = ring.map(([x, y]) => ({ x, y })), [xs, ys] = [ring.map((p) => p[0]), ring.map((p) => p[1])];
    const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)], enLong = y1 - y0 > x1 - x0, [debut, fin] = enLong ? [y0, y1] : [x0, x1];
    a.rattacher(e.id, null, 'habillage');
    a.base(repere.x, repere.z, repere.a);
    for (let k = 0; k < floors; k++) for (let c = debut + PIECE_M * (0.8 + de() * 0.5); c < fin - PIECE_M * 0.7; c += PIECE_M * (1 + de() * 0.5)) {
      const [A, B] = enLong ? [{ x: x0 - 1, y: c }, { x: x1 + 1, y: c }] : [{ x: c, y: y0 - 1 }, { x: c, y: y1 + 1 }], long = enLong ? x1 - x0 + 2 : y1 - y0 + 2;
      const pan = (d: number, f: number, bas: number, hautDuPan: number) => { const m = (d + f) / 2 - long / 2, y = k * story + (bas + hautDuPan) / 2; if (f - d > 0.05) a.box(enLong ? (x0 + x1) / 2 + m : c, y, enLong ? c : (y0 + y1) / 2 + m, enLong ? f - d : CLOISON_M, hautDuPan - bas, enLong ? CLOISON_M : f - d, 'platre', patine(couleur(maison.enduit), 0.8)); };
      for (const [t0, t1] of cordesDuContour(anneau, A, B)) {
        const [d, f] = [t0 * long + RETOUR_DE_POSE_M, t1 * long - RETOUR_DE_POSE_M], porte = d + (f - d - PORTE_M.large) * (0.2 + de() * 0.6), plafond = (k === floors - 1 ? h - k * story : story) - BOIS_M;
        if (f - d < PORTE_M.large * 1.5) continue;
        pan(d, porte, 0, plafond);
        pan(porte, porte + PORTE_M.large, PORTE_M.haut, plafond);
        pan(porte + PORTE_M.large, f, 0, plafond);
      }
    }
    return a.pieces.flatMap((p) => { const faces = p.faces.flatMap(raser); return faces.length ? [{ ...p, faces }] : []; });
  }

  /** La tranche des murs rompus, les bois rompus et les décombres. */
  function decombres(): PieceDeBati[] {
    if (maison?.type !== 'maisonMarchande') return [];
    const a = atelierDeBati(), de = seedStream(hash32('ruine', e.graine)), enduit = couleur(maison.enduit), pierre = couleur(maison.pierre);
    a.rattacher(e.id, null, 'habillage');
    a.base(repere.x, repere.z, repere.a);
    /** Le polygone `p` du plan, posé maille à maille à la hauteur `y` là où `ici` est positif. */
    const poser = (p: readonly Plan[], mat: string, teinte: () => number, y: (t: Maille, u: number, v: number) => number, ...ici: ((t: Maille, u: number, v: number) => number)[]) => {
      const xs = p.map((q) => q[0]), ys = p.map((q) => q[1]);
      for (const t of sous(Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys))) {
        let reste = dansLaMaille(t, [p.map(([u, v]) => [u, v, 0])], ([u, v]) => [u, v]);
        for (const f of ici) reste = reste.flatMap((m) => garder(m, ([u, v]) => f(t, u, v)));
        for (const m of reste) a.face(mat, teinte(), m.map(([u, v]): PointDeBati => [u, y(t, u, v), v]), 1, 1, 0, 0, m.map(([u, v]): UvDeBati => [u / 3, v / 3]));
      }
    };

    a.sculpture(() => {
      for (let k = 0; k < floors; k++) {
        const dehors = niveaux?.[k].anneau ?? ring, bas = k * story, dernier = k === floors - 1;
        const dedans = anglesDuDedans(dehors);
        dehors.forEach((p, i) => {
          const j = (i + 1) % dehors.length, q = dehors[j], long = Math.hypot(q[0] - p[0], q[1] - p[1]);
          const tetes = dernier && maison.rise ? comble.profil(p, q).map((s) => ({ t: Math.hypot(s.p[0] - p[0], s.p[1] - p[1]) / long, y: s.y })) : [0, 1].map((t) => ({ t, y: dernier ? h : bas + story }));
          const vers = ([x0, y0]: Plan, [x1, y1]: Plan, t: number): Plan => [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t];
          tetes.slice(1).forEach((s, n) => {
            const r = tetes[n], [P, Q] = [vers(p, q, r.t), vers(p, q, s.t)], [R, S] = [vers(dedans[i], dedans[j], r.t), vers(dedans[i], dedans[j], s.t)];
            const l2 = (Q[0] - P[0]) ** 2 + (Q[1] - P[1]) ** 2 || 1, tete = (u: number, v: number) => r.y + (s.y - r.y) * ((u - P[0]) * (Q[0] - P[0]) + (v - P[1]) * (Q[1] - P[1])) / l2;
            const cime = (t: Maille, u: number, v: number) => au(t.crete, u, v);
            poser([P, Q, S, R], 'brick', () => patine(pierre, 0.85 + de() * 0.3), cime, (t, u, v) => cime(t, u, v) - bas, (t, u, v) => tete(u, v) - cime(t, u, v));
          });
        });
      }
    });
    const contour = ring.map(([x, y]) => ({ x, y })), xs = ring.map((p) => p[0]), ys = ring.map((p) => p[1]);
    /** Un bois de `p` à `q`, là où il passe la crête sans la dépasser de plus que `reste`, s'il tient encore d'un bout. */
    const rompre = (p: PointDeBati, q: PointDeBati, creux: number, reste: number) => {
      const long = Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]), n = Math.max(2, Math.round(long / PAS_M));
      const point = (i: number): PointDeBati => [p[0] + (q[0] - p[0]) * i / n, p[1] + (q[1] - p[1]) * i / n, p[2] + (q[2] - p[2]) * i / n];
      const nus = Array.from({ length: n + 1 }, (_, i) => { const [u, y, v] = point(i), c = crete(u, v); return { nu: y > c - creux && y < c + reste, tenu: y <= c - creux }; });
      for (let i = 0; i < n; i++) {
        if (!nus[i].nu) continue;
        let j = i;
        while (j < n && nus[j + 1].nu) j++;
        if (j - i > 1 && (nus[i - 1]?.tenu || nus[j + 1]?.tenu)) a.rod(point(i), point(j), BOIS_M, BOIS_M, patine(BOIS, 0.8 + de() * 0.5), 'oak');
        i = j;
      }
    };
    a.sculpture(() => {
      for (let k = 1; k <= floors; k++) for (let v = Math.min(...ys) + 0.5; v < Math.max(...ys); v += ENTRE_BOIS_M) {
        const [A, B] = [{ x: Math.min(...xs) - 1, y: v }, { x: Math.max(...xs) + 1, y: v }], sol = k === floors ? h : k * story, reste = de() * 1.4;
        for (const [t0, t1] of cordesDuContour(contour, A, B)) rompre([A.x + (B.x - A.x) * t0, sol - BOIS_M, v], [A.x + (B.x - A.x) * t1, sol - BOIS_M, v], 0.1, reste);
      }
      for (const { sommets, y } of comble.pans) {
        const [u0, v0] = sommets[0], y0 = y(u0, v0), pente: Plan = [y(u0 + 1, v0) - y0, y(u0, v0 + 1) - y0], p = Math.hypot(...pente);
        if (p < 1e-6) continue;
        const [mu, mv] = [pente[0] / p, pente[1] / p], long = sommets.map(([u, v]) => u * mu + v * mv), large = sommets.map(([u, v]) => v * mu - u * mv), pan = sommets.map(([x, z]) => ({ x, y: z }));
        for (let w = Math.min(...large) + 0.2; w < Math.max(...large); w += ENTRE_BOIS_M) {
          const [A, B] = [Math.min(...long) - 0.1, Math.max(...long) + 0.1].map((l) => ({ x: l * mu - w * mv, y: l * mv + w * mu })), reste = 0.5 + de() * 2.4;
          for (const [t0, t1] of cordesDuContour(pan, A, B)) {
            const [P, Q] = [t0, t1].map((t): PointDeBati => { const u = A.x + (B.x - A.x) * t, v = A.y + (B.y - A.y) * t; return [u, y(u, v) - BOIS_M / 2 - 0.03, v]; });
            rompre(P, Q, 0.3, reste);
          }
        }
      }
    });
    a.sculpture(() => {
      const [x0, y0, x1, y1] = [Math.min(...xs) - ETALE_M, Math.min(...ys) - ETALE_M, Math.max(...xs) + ETALE_M, Math.max(...ys) + ETALE_M];
      poser([[x0, y0], [x1, y0], [x1, y1], [x0, y1]], 'moellon', () => patine(pierre, 0.32), (t, u, v) => au(t.tas, u, v), (t, u, v) => au(t.tas, u, v));
      const eclats = [patine(enduit, 0.75), patine(pierre, 0.95), patine(pierre, 0.7), patine(pierre, 0.5), couleur(maison.couleurDuToit)];
      for (let i = 0; i < (x1 - x0) * (y1 - y0) * ECLATS_AU_M2; i++) {
        const u = x0 + de() * (x1 - x0), v = y0 + de() * (y1 - y0), tour = de() * Math.PI, bois = de() < 0.12, taille = 0.2 + de() * 0.42, teinte = eclats[Math.floor(de() * eclats.length)], maille = mailleEn(u, v), sol = maille ? au(maille.tas, u, v) : 0;
        if (sol < 0.04) continue;
        const long = bois ? 1.2 + de() : taille * 1.3, bout: PointDeBati = [u + Math.cos(tour) * long, sol + (bois ? 0.35 : (de() - 0.5) * taille), v + Math.sin(tour) * long];
        a.rod([u, sol + taille / 4, v], bout, bois ? BOIS_M : taille, bois ? BOIS_M : taille * 0.65, bois ? BOIS : teinte, bois ? 'oak' : 'stone');
      }
    });
    return [...cloisons(), ...a.pieces];
  }
  return { raser, decombres, tient: ([x, y, z]: PointDeBati) => y <= crete(...auLot(x, z)) };
}

/** Les ruines de `scene` : ce qui reste d'une pièce, ce que leurs maisons ont perdu, s'il n'y en a pas (`aucune`), si une emprise en est une (`a`) et si un point y tient encore. */
export function ruinesDe(scene: Pick<Scene, 'emprises'> & Releve) {
  const ruines = new Map((scene.emprises ?? []).flatMap((e) => { const r = ruineDe(e, scene); return r ? [[e.id, r] as const] : []; }));
  return {
    piece(p: PieceDeBati): PieceDeBati[] {
      const r = ruines.get(p.emprise);
      if (!r) return [p];
      if (p.piedDeCheminee) return r.tient(p.piedDeCheminee) ? [p] : [];
      const faces = p.faces.flatMap(r.raser);
      return faces.length ? [{ ...p, faces }] : [];
    },
    decombres: (): PieceDeBati[] => [...ruines.values()].flatMap((r) => r.decombres()),
    aucune: ruines.size === 0,
    a: (emprise: string) => ruines.has(emprise),
    tient: (emprise: string, p: PointDeBati) => ruines.get(emprise)?.tient(p) ?? true,
  };
}
