/**
 * CE QUI SE VOIT de faces planes dressées devant un regard : chaque face à l'écran, ses sommets à leur place et à leur
 * `approche` (plus grande, plus près du regard, linéaire sur la face), rend ses parts visibles et celles de ses côtés.
 * Exact au trait, sans ordre de peinture : deux faces qui se traversent se coupent où elles se croisent. MyEdO/game#5217 PUR.
 */
import { aireOrientee, coupeSelonLEcart, resteSansConvexes, type Sommet } from './contour';

export type SommetVu = [x: number, y: number, approche: number];
/** Une face convexe à l'écran ; `corps` réunit celles qui n'en font qu'une : un côté commun ne se trace pas. */
export interface FaceDressee { sommets: SommetVu[]; corps: string }
export interface FaceVue { rang: number; parts: [number, number][][]; traits: [[number, number], [number, number]][] }

/** Les pixels d'un point du relevé grossier qui écarte les faces toutes cachées. */
const PAS_DU_RELEVE = 0.7;
/** L'écart d'approche sous lequel deux faces se touchent. */
const CONTACT = 0.012;
/** Ce dont un point s'écarte d'un côté pour savoir ce qui le borde, en pixels. */
const LISIERE = 0.25;
/** Le côté d'une cellule d'index, en pixels. */
const CELLULE = 24;
/** L'aire et la longueur sous lesquelles rien ne se dessine, en pixels. */
const AIRE_AU_MOINS = 0.08, TRAIT_AU_MOINS = 0.5;

interface Pan { rang: number; corps: string; s: SommetVu[]; o: Sommet[]; sens: 1 | -1; plan: [number, number, number]; x0: number; y0: number; x1: number; y1: number }

/** Le plan d'approche `a·x + b·y + c` de sommets convexes, tiré de leur plus grand triangle ; `null` sur la tranche. */
function planDe(s: readonly SommetVu[]): [number, number, number] | null {
  let mieux = 0, plan: [number, number, number] | null = null;
  const [x0, y0, t0] = s[0];
  for (let i = 2; i < s.length; i++) {
    const [ux, uy, ut] = [s[i - 1][0] - x0, s[i - 1][1] - y0, s[i - 1][2] - t0], [vx, vy, vt] = [s[i][0] - x0, s[i][1] - y0, s[i][2] - t0];
    const d = ux * vy - uy * vx;
    if (Math.abs(d) <= mieux) continue;
    mieux = Math.abs(d);
    const a = (ut * vy - uy * vt) / d, b = (ux * vt - ut * vx) / d;
    plan = [a, b, t0 - a * x0 - b * y0];
  }
  return mieux < 0.05 ? null : plan;
}

const approcheDe = ({ plan: [a, b, c] }: Pan, x: number, y: number) => a * x + b * y + c;

/** Les pans dont au moins un point du relevé se voit : un pan caché ne cache rien que ceux qui le cachent ne cachent. */
function pansVus(pans: readonly Pan[]): Pan[] {
  if (!pans.length) return [];
  const bord = (cle: 'x0' | 'y0') => Math.floor(pans.reduce((m, p) => Math.min(m, p[cle]), Infinity));
  const [gauche, haut] = [bord('x0'), bord('y0')];
  const large = Math.ceil((pans.reduce((m, p) => Math.max(m, p.x1), -Infinity) - gauche) / PAS_DU_RELEVE) + 1;
  const long = Math.ceil((pans.reduce((m, p) => Math.max(m, p.y1), -Infinity) - haut) / PAS_DU_RELEVE) + 1;
  const pres = new Float32Array(large * long).fill(-Infinity), qui = new Int32Array(large * long).fill(-1);
  pans.forEach((p, n) => {
    const { s, plan: [a] } = p;
    for (let j = Math.max(0, Math.ceil((p.y0 - haut) / PAS_DU_RELEVE - 0.5)); (j + 0.5) * PAS_DU_RELEVE + haut <= p.y1; j++) {
      const y = haut + (j + 0.5) * PAS_DU_RELEVE;
      let g = Infinity, d = -Infinity;
      for (let i = 0; i < s.length; i++) {
        const [ax, ay] = s[i], [bx, by] = s[(i + 1) % s.length];
        if (ay > y === by > y) continue;
        const x = ax + (bx - ax) * (y - ay) / (by - ay);
        if (x < g) g = x;
        if (x > d) d = x;
      }
      let t = approcheDe(p, gauche + (Math.ceil((g - gauche) / PAS_DU_RELEVE - 0.5) + 0.5) * PAS_DU_RELEVE, y);
      for (let k = Math.ceil((g - gauche) / PAS_DU_RELEVE - 0.5); gauche + (k + 0.5) * PAS_DU_RELEVE < d; k++, t += a * PAS_DU_RELEVE) {
        const q = j * large + k;
        if (t >= pres[q]) { pres[q] = t; qui[q] = n; }
      }
    }
  });
  return [...new Set(qui)].filter((n) => n >= 0).sort((a, b) => a - b).map((n) => pans[n]);
}

/** La part de [a, b] où un point décalé de (dx, dy) est dans le convexe `o` de sens `sens`. */
function corde(o: readonly Sommet[], sens: number, ax: number, ay: number, bx: number, by: number): [number, number] | null {
  let u = 0, v = 1;
  for (let k = 0; k < o.length; k++) {
    const p = o[k], q = o[(k + 1) % o.length];
    const e0 = sens * ((q.x - p.x) * (ay - p.y) - (q.y - p.y) * (ax - p.x)), e1 = sens * ((q.x - p.x) * (by - p.y) - (q.y - p.y) * (bx - p.x));
    if (e0 <= 0 && e1 <= 0) return null;
    if (e0 < 0) u = Math.max(u, e0 / (e0 - e1));
    else if (e1 < 0) v = Math.min(v, e0 / (e0 - e1));
    if (u >= v) return null;
  }
  return [u, v];
}

/** Les parts visibles de `faces`, dans leur ordre, celles qu'on ne voit pas omises. Entre deux faces au contact, la dernière se voit. */
export function facesVues(faces: readonly FaceDressee[]): FaceVue[] {
  const vus = pansVus(faces.flatMap(({ sommets, corps }, rang): Pan[] => {
    const plan = planDe(sommets);
    if (!plan) return [];
    const o = sommets.map(([x, y]) => ({ x, y })), [xs, ys] = [sommets.map((p) => p[0]), sommets.map((p) => p[1])];
    return [{ rang, corps, s: sommets, o, sens: aireOrientee(o) > 0 ? 1 : -1, plan, x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) }];
  }));
  const cellules = new Map<number, Pan[]>();
  const surLesCellules = (x0: number, y0: number, x1: number, y1: number, voir: (cle: number) => void) => {
    for (let i = Math.floor(x0 / CELLULE); i <= x1 / CELLULE; i++) for (let j = Math.floor(y0 / CELLULE); j <= y1 / CELLULE; j++) voir(i * 65536 + j);
  };
  for (const p of vus) surLesCellules(p.x0, p.y0, p.x1, p.y1, (cle) => { const c = cellules.get(cle); if (c) c.push(p); else cellules.set(cle, [p]); });
  const autour = ({ x0, y0, x1, y1 }: Pick<Pan, 'x0' | 'y0' | 'x1' | 'y1'>, sauf: Pan): Pan[] => {
    const trouves = new Set<Pan>();
    surLesCellules(x0, y0, x1, y1, (cle) => { for (const p of cellules.get(cle) ?? []) if (p !== sauf && p.x0 < x1 && p.x1 > x0 && p.y0 < y1 && p.y1 > y0) trouves.add(p); });
    return [...trouves];
  };
  /** Ce que `q` cache de `p` : un convexe, ou rien. */
  const cache = (q: Pan, p: Pan): readonly Sommet[] | null => {
    const ecarts = q.s.map(([x, y, t]) => t - approcheDe(p, x, y));
    const [plus, moins] = [Math.max(...ecarts), Math.min(...ecarts)];
    if (plus <= CONTACT) return moins >= -CONTACT && q.rang > p.rang ? q.o : null;
    if (moins >= CONTACT) return q.o;
    const [devant] = coupeSelonLEcart(q.o, ecarts.map((e) => e - CONTACT));
    return devant.length >= 3 && Math.abs(aireOrientee(devant)) > AIRE_AU_MOINS ? devant : null;
  };
  return vus.flatMap((p): FaceVue[] => {
    const voisins = autour({ x0: p.x0 - LISIERE, y0: p.y0 - LISIERE, x1: p.x1 + LISIERE, y1: p.y1 + LISIERE }, p);
    const trous = voisins.flatMap((q) => { const o = cache(q, p); return o ? [{ o, sens: Math.sign(aireOrientee(o)), aire: Math.abs(aireOrientee(o)) }] : []; }).sort((a, b) => b.aire - a.aire);
    let parts: [number, number][][] = [p.o.map(({ x, y }) => [x, y])];
    for (const { o } of trous) {
      parts = parts.flatMap((part) => resteSansConvexes(part, [o]) as [number, number][][]);
      if (!parts.length) return [];
    }
    parts = parts.filter((part) => Math.abs(aireOrientee(part.map(([x, y]) => ({ x, y })))) > AIRE_AU_MOINS);
    const memes = voisins.filter((q) => q.corps === p.corps);
    const traits = p.o.flatMap((a, i): FaceVue['traits'] => {
      const b = p.o[(i + 1) % p.o.length], long = Math.hypot(b.x - a.x, b.y - a.y);
      if (long < TRAIT_AU_MOINS) return [];
      const [nx, ny] = [p.sens * (b.y - a.y) / long * LISIERE, -p.sens * (b.x - a.x) / long * LISIERE];
      let restes: [number, number][] = [[0, 1]];
      const oter = (c: [number, number] | null) => {
        if (c) restes = restes.flatMap(([u, v]): [number, number][] => (c[1] <= u || c[0] >= v ? [[u, v]] : [...(c[0] > u ? [[u, c[0]] as [number, number]] : []), ...(c[1] < v ? [[c[1], v] as [number, number]] : [])]));
      };
      for (const q of memes) if (restes.length) {
        const [mx, my] = [(a.x + b.x) / 2, (a.y + b.y) / 2];
        if (Math.abs(approcheDe(q, mx, my) - approcheDe(p, mx, my)) < 4 * CONTACT) oter(corde(q.o, q.sens, a.x + nx, a.y + ny, b.x + nx, b.y + ny));
      }
      for (const { o, sens } of trous) if (restes.length) oter(corde(o, sens, a.x - nx, a.y - ny, b.x - nx, b.y - ny));
      const au = (t: number): [number, number] => [a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t];
      return restes.filter(([u, v]) => (v - u) * long > TRAIT_AU_MOINS).map(([u, v]) => [au(u), au(v)]);
    });
    return parts.length ? [{ rang: p.rang, parts, traits }] : [];
  });
}
