/**
 * LES SOLS DU PLATEAU, D'UN SEUL TENANT (MyEdO/game#5217) : les cases d'un même sol ne font qu'une nappe, sans joint de
 * case ; au bord de deux sols de même hauteur, celui de plus forte priorité (`TerrainDef.priority`) mord sur l'autre, en
 * pavés et en lames rompues s'il est bâti, en langues s'il est naturel ; et l'usure court sans suivre les cases.
 */
import type { CaseEnVue, TerrainEnVue } from '../../src/hote/formesDeLaProjection';
import { TH, TW } from '../../src/geometry/iso';
import { hash32 } from '../../src/lib/hash';
import { hasard, melange } from '../kit/peinture';
import { definition, pt } from './pansDresses';

export type SolDessine = Pick<CaseEnVue, 'terrain' | 'teintes' | 'bati' | 'priorite'>;
type Point = [number, number];
/** Un côté de case : le pas vers sa voisine, et ses deux coins, du centre de la case. */
export type CoteDeCase = readonly [dx: number, dy: number, a: Point, b: Point];
/** Les quatre côtés d'une case, dans l'ordre de son tour. */
export const COTES_DE_CASE: readonly CoteDeCase[] = [
  [0, -1, [-0.5, -0.5], [0.5, -0.5]], [1, 0, [0.5, -0.5], [0.5, 0.5]], [0, 1, [0.5, 0.5], [-0.5, 0.5]], [-1, 0, [-0.5, 0.5], [-0.5, -0.5]],
];

/** Le retrait, en part de case, du bord d'une étendue de cases. */
const RETRAIT_DU_BORD = 0.05;

/** Le bord en retrait de la case (x, y) d'une étendue `du`, sur ses côtés qui en sortent. */
export function bordDeLaCase(du: ReadonlySet<string>, x: number, y: number, point: (x: number, y: number) => Point): string {
  const borde = COTES_DE_CASE.map(([vx, vy]) => !du.has(`${x + vx},${y + vy}`));
  return COTES_DE_CASE.map(([dx, dy, a, b], k) => {
    if (!borde[k]) return '';
    const [avant, apres] = [COTES_DE_CASE[(k + 3) % 4], COTES_DE_CASE[(k + 1) % 4]];
    const [ra, rb] = [borde[(k + 3) % 4] ? RETRAIT_DU_BORD : 0, borde[(k + 1) % 4] ? RETRAIT_DU_BORD : 0];
    const au = ([cx, cy]: Point, [vx, vy]: CoteDeCase, recul: number) => pt(point(x + cx - dx * RETRAIT_DU_BORD - vx * recul, y + cy - dy * RETRAIT_DU_BORD - vy * recul));
    return `M${au(a, avant, ra)}L${au(b, apres, rb)}`;
  }).join('');
}

/** La part du ton sombre dans la teinte d'une nappe. */
const PART_DU_SOMBRE = 0.42;
/** Les crans d'un bord de sol par côté de case, et de combien (en cases) il mord sur son voisin, au moins et au plus. */
const CRANS = 6;
const MORSURE = { bati: [0, 0.34], naturel: [0, 0.48] } as const;
/** La chance d'un éclat détaché devant un cran de sol bâti, et sa demi-largeur en cases. */
const ECLATS = 0.22, ECLAT = 0.045;

/** La terrasse d'un terrain : la hauteur (m) où se tient plus de la moitié de ses sols, ou de son pourtour, s'ils sont levés, et l'index de ses
 *  cases qu'aucune plus basse ne touche : rien ne s'y voit que le dessus ; `aNiveau`, de toutes celles qui n'en descendent pas. */
export function terrasseDuPlateau({ w, h, cases }: Pick<TerrainEnVue, 'w' | 'h' | 'cases'>): Record<'cases' | 'aNiveau', ReadonlySet<number>> & { hauteurM: number } {
  const auSol = (c: CaseEnVue | null): CaseEnVue | null => (c?.sous ? auSol(c.sous) : c), sols = cases.map(auSol);
  const partagee = (parmi: (CaseEnVue | null)[]) => {
    const compte = new Map<number, number>();
    for (const c of parmi) if (c) compte.set(c.hauteurM, (compte.get(c.hauteurM) ?? 0) + 1);
    return [...compte].find(([hM, n]) => hM > 0 && 2 * n > parmi.length)?.[0];
  };
  const hauteurM = partagee(sols) ?? partagee(sols.filter((_, i) => i % w === 0 || i % w === w - 1 || i < w || i >= w * (h - 1))) ?? 0;
  const tient = (i: number) => (sols[i]?.hauteurM ?? hauteurM) >= hauteurM;
  /** Le sol tient-il à la terrasse de la case (x, y) du bord jusqu'au coin sud-est, qu'aucun flanc ne s'y montre au-delà de la carte ? */
  const seProlonge = (x: number, y: number) => (x < w - 1 || Array.from({ length: h - y }, (_, k) => (y + k) * w + x).every(tient)) && (y < h - 1 || Array.from({ length: w - x }, (_, k) => y * w + x + k).every(tient));
  const pleine = (c: CaseEnVue | null, i: number) => {
    const [x, y] = [i % w, Math.floor(i / w)];
    if (!hauteurM || c?.hauteurM !== hauteurM || c.pente || c.navire || !seProlonge(x, y)) return false;
    for (let vy = Math.max(0, y - 1); vy <= Math.min(h - 1, y + 1); vy++) for (let vx = Math.max(0, x - 1); vx <= Math.min(w - 1, x + 1); vx++) if (!tient(vy * w + vx)) return false;
    return true;
  };
  const ou = (dit: (c: CaseEnVue | null, i: number) => boolean) => new Set(sols.flatMap((c, i) => (dit(c, i) ? [i] : [])));
  return { hauteurM, cases: ou(pleine), aNiveau: ou((c) => hauteurM > 0 && c !== null && (c.pente ? Object.values(c.pente.bords).flat().every(([, hM]) => hM > hauteurM - 0.001) : c.hauteurM >= hauteurM)) };
}

export const teinteDuSol = ({ teintes: [clair, sombre] }: SolDessine) => melange(clair, sombre, PART_DU_SOMBRE);
const memeSol = (a: SolDessine, b: SolDessine) => a.terrain === b.terrain && a.teintes[0] === b.teintes[0] && a.teintes[1] === b.teintes[1];
/** Le sol `a` passe-t-il sur `b` ? */
const passeSur = (a: SolDessine, b: SolDessine) => !memeSol(a, b) && (a.priorite !== b.priorite ? a.priorite > b.priorite : a.terrain > b.terrain);

/** De combien le sol mord au cran `n` de la ligne de grille que longe le côté, le même des deux cases qu'elle sépare. */
const morsure = (axe: 0 | 1, ligne: number, n: number, bati: boolean): number => {
  const [moins, plus] = bati ? MORSURE.bati : MORSURE.naturel;
  return moins + (hash32('bord', axe, ligne, n) / 0x100000000) * (plus - moins);
};

/** Ce dont le sol au-delà du côté `cote` de la case (x, y) mord sur elle, en contours de cases continues. */
function languesDuCote(x: number, y: number, [dx, dy, a, b]: CoteDeCase, bati: boolean): Point[][] {
  const axe = dx ? 0 : 1, ligne = dx ? 2 * x + dx : 2 * y + dy;
  const rang = (t: number) => Math.round(((dx ? y + a[1] + (b[1] - a[1]) * t : x + a[0] + (b[0] - a[0]) * t) + 0.5) * CRANS);
  const au = (t: number, recul: number): Point => [x + a[0] + (b[0] - a[0]) * t - dx * recul, y + a[1] + (b[1] - a[1]) * t - dy * recul];
  const bord: Point[] = [], eclats: Point[][] = [];
  for (let i = 0; i < CRANS; i++) {
    const [t, u] = [i / CRANS, (i + 1) / CRANS];
    if (!bati) { bord.push(au(t, morsure(axe, ligne, rang(t), false))); continue; }
    const n = Math.min(rang(t), rang(u)), recul = morsure(axe, ligne, n, true);
    bord.push(au(t, recul), au(u, recul));
    const r = hasard(hash32('eclat', axe, ligne, n));
    if (r() > ECLATS) continue;
    const [m, loin, l] = [(t + u) / 2, recul + 0.1 + r() * 0.16, ECLAT * (0.7 + r() * 0.6)];
    eclats.push([au(m - l, loin), au(m + l * 0.8, loin - l * 0.4), au(m + l, loin + l), au(m - l * 0.6, loin + l * 1.3)]);
  }
  if (!bati) bord.push(au(1, morsure(axe, ligne, rang(1), false)));
  return [[au(0, 0), ...bord, au(1, 0)], ...eclats];
}

/** Le voisinage d'une case de sol : le sol de même hauteur au-delà d'un pas, `null` s'il n'y en a pas ou si un mur l'en sépare. */
export type Voisinage = (dx: number, dy: number) => SolDessine | null;
/** Les sols qui mordent sur la case (x, y) au sol `sol`, du dessous au dessus, et leurs langues. */
export function morsuresDeLaCase(x: number, y: number, sol: SolDessine, voisin: Voisinage): { sol: SolDessine; langues: Point[][] }[] {
  const mordent: { sol: SolDessine; langues: Point[][] }[] = [];
  for (const cote of COTES_DE_CASE) {
    const v = voisin(cote[0], cote[1]);
    if (!v || !passeSur(v, sol)) continue;
    const deja = mordent.find((m) => memeSol(m.sol, v)), langues = languesDuCote(x, y, cote, v.bati);
    if (deja) deja.langues.push(...langues);
    else mordent.push({ sol: v, langues });
  }
  return mordent.sort((a, b) => (passeSur(a.sol, b.sol) ? 1 : -1));
}

/** Les cases d'un côté de l'usure, au bout desquelles elle se répète, et ses taches. */
const USURE = { cases: 9, taches: 46, traces: 60 } as const;
/** L'usure d'un sol vu en isométrie, son origine au centre `centre` de la case (0, 0) : l'id de sa peinture et sa définition. */
export function usureDuSol([ox, oy]: Point): [id: string, element: string] {
  const cote = USURE.cases * 100, r = hasard(hash32('usure', USURE.cases));
  const tours = (dessin: (dx: number, dy: number) => string) => [-1, 0, 1].flatMap((i) => [-1, 0, 1].map((j) => dessin(i * cote, j * cote))).join('');
  const tache = () => {
    const [cx, cy, rayon, n, sombre, angle, etire] = [r() * cote, r() * cote, 26 + r() ** 2 * 120, 11, r() < 0.66, r() * Math.PI, 0.35 + r() * 0.4];
    const rayons = Array.from({ length: n }, () => rayon * (0.45 + r() * 0.75));
    const au = (k: number, q: number): Point => { const a = (k / n) * 2 * Math.PI, [u, v] = [Math.cos(a) * q, Math.sin(a) * q * etire]; return [u * Math.cos(angle) - v * Math.sin(angle), u * Math.sin(angle) + v * Math.cos(angle)]; };
    const milieu = (k: number): Point => { const [a, b] = [au(k, rayons[k % n]), au(k + 1, rayons[(k + 1) % n])]; return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; };
    const d = `M${milieu(0).map(Math.round)}` + rayons.map((_, k) => `Q${au(k + 1, rayons[(k + 1) % n]).map(Math.round)} ${milieu(k + 1).map(Math.round)}`).join('') + 'Z';
    const [encre, force] = sombre ? ['#140e0a', 0.09 + r() * 0.13] : ['#ffeccc', 0.035 + r() * 0.05];
    return tours((dx, dy) => { const [px, py] = [cx + dx, cy + dy]; return px < -rayon * 1.2 || py < -rayon * 1.2 || px > cote + rayon * 1.2 || py > cote + rayon * 1.2 ? '' : `<path transform="translate(${px.toFixed(0)},${py.toFixed(0)})" d="${d}" fill="${encre}" opacity="${force.toFixed(3)}"/>`; });
  };
  const trace = () => {
    const [x, y, a, l] = [20 + r() * (cote - 60), 20 + r() * (cote - 60), r() * Math.PI, 8 + r() * 26];
    return `M${x.toFixed(0)} ${y.toFixed(0)}l${(Math.cos(a) * l).toFixed(0)} ${(Math.sin(a) * l).toFixed(0)}l${(Math.cos(a + 0.7) * l * 0.6).toFixed(0)} ${(Math.sin(a + 0.7) * l * 0.6).toFixed(0)}`;
  };
  const taches = Array.from({ length: USURE.taches }, tache).join(''), traces = Array.from({ length: USURE.traces }, trace).join('');
  const matrice = [TW / 200, TH / 200, -TW / 200, TH / 200, ox, oy - TH / 2].map((n) => +n.toFixed(4)).join(' ');
  return definition('usure', 'pattern', ` patternUnits="userSpaceOnUse" width="${cote}" height="${cote}" patternTransform="matrix(${matrice})">${taches}<path d="${traces}" fill="none" stroke="#140e0a" stroke-width="2.4" stroke-linecap="round" opacity=".28"/>`);
}

/** Le tapis des sols au niveau du plateau. Un navigateur garde une copie de la tuile de motif pour chaque élément qu'elle
 *  peint : les cases d'un même sol ne font qu'un tracé. */
export interface Tapis {
  /** Pose la case (x, y), de contour `d`, au sol `sol`, montrée à la part `opacite`. */
  poser(x: number, y: number, d: string, sol: SolDessine, opacite: number): void;
  /** Borde le tapis, en (x, y), d'un sol de sa hauteur dessiné à part. */
  border(x: number, y: number, sol: SolDessine): void;
  /** Le contour de toutes ses cases. */
  contour(): string;
  /** Le tapis dessiné sous son usure, puis le voile de ses cases à demi montrées. */
  dessin(): string;
}

/** Le tapis d'un plateau : la `penombre` étendue sous lui, le `point` d'une case à l'écran, la `peinture` d'un sol, les bords
 *  de case `mure`s, et la peinture de son `usure`. */
export function tapisDuSol({ penombre, point, peinture, mure, usure }: {
  penombre: string; point: (x: number, y: number) => Point; peinture: (sol: SolDessine) => string; mure: (x: number, y: number, dx: number, dy: number) => boolean; usure: string;
}): Tapis {
  const cases = new Map<string, { x: number; y: number; d: string; sol: SolDessine }>(), voilees = new Map<number, string>(), bordure = new Map<string, SolDessine>();
  const contour = () => [...cases.values()].map(({ d }) => d).join('');
  return {
    poser: (x, y, d, sol, opacite) => {
      cases.set(`${x},${y}`, { x, y, d, sol });
      if (opacite < 1) voilees.set(opacite, (voilees.get(opacite) ?? '') + d);
    },
    border: (x, y, sol) => { bordure.set(`${x},${y}`, sol); },
    contour,
    dessin: () => {
      const nappes: { sol: SolDessine; d: string; bords: string }[] = [];
      const nappeDe = (sol: SolDessine) => {
        let nappe = nappes.find((n) => memeSol(n.sol, sol));
        if (!nappe) nappes.push((nappe = { sol, d: '', bords: '' }));
        return nappe;
      };
      for (const { x, y, d, sol } of cases.values()) {
        nappeDe(sol).d += d;
        for (const { sol: sur, langues } of morsuresDeLaCase(x, y, sol, (dx, dy) => (mure(x, y, dx, dy) ? null : cases.get(`${x + dx},${y + dy}`)?.sol ?? bordure.get(`${x + dx},${y + dy}`) ?? null)))
          nappeDe(sur).bords += tracesDesLangues(langues, point);
      }
      nappes.sort((a, b) => (passeSur(a.sol, b.sol) ? 1 : -1));
      return nappes.map(({ sol, d, bords }) => (bords && lisereDesLangues(bords, sol, peinture(sol))) + `<path class="tapis" d="${d}${bords}" fill="${peinture(sol)}"/>`).join('')
        + `<path class="usure" d="${contour()}" fill="${usure}"/>`
        + [...voilees].map(([opacite, d]) => `<path class="voilees" d="${d}" fill="${penombre}" opacity="${+(1 - opacite).toFixed(2)}"/>`).join('');
    },
  };
}

export const tracesDesLangues = (langues: readonly Point[][], point: (x: number, y: number) => Point) =>
  langues.map((l) => `M${l.map(([x, y]) => pt(point(x, y).map((v) => +v.toFixed(1)) as Point)).join('L')}Z`).join('');
/** Les traits, larges puis fins, où un sol naturel se perd dans celui qu'il couvre : [épaisseur, opacité]. */
const FONDU_NATUREL = [[26, 0.16], [16, 0.24], [7, 0.4]] as const;
/** Ce que le bord de langues `d` d'un sol, de peinture `peinture`, pose sur celui qu'elles couvrent : l'ombre d'un sol bâti, le fondu d'un sol naturel. */
export const lisereDesLangues = (d: string, { bati }: SolDessine, peinture: string) =>
  (bati ? [[2, 0.6]] : FONDU_NATUREL).map(([epaisseur, opacite]) => `<path class="bord-de-sol" d="${d}" fill="none" stroke="${bati ? '#120d0a' : peinture}" stroke-width="${epaisseur}" stroke-opacity="${opacite}" stroke-linejoin="round"/>`).join('');

/** Les couches de pénombre, l'une sur l'autre, où un sol se perd. */
const COUCHES_DE_PENOMBRE = 14;
/** La pénombre `penombre` qui prend le sol hors de `zone`, de rien à son bord à tout à `fonduCases` cases de lui, sa part à
 *  la distance `d` donnée par `perdu`, sur le contour `boite` de l'écran. */
export function penombreDuPourtour({ x, y, w, h }: { x: number; y: number; w: number; h: number }, fonduCases: number, perdu: (d: number) => number, penombre: string, boite: string, point: (x: number, y: number) => Point): string {
  const [x0, y0, x1, y1] = [x - 0.5, y - 0.5, x + w - 0.5, y + h - 0.5];
  let part = 0;
  return Array.from({ length: COUCHES_DE_PENOMBRE }, (_, k) => {
    const d = (fonduCases * (k + 0.5)) / COUCHES_DE_PENOMBRE, voulue = perdu((fonduCases * (k + 1)) / COUCHES_DE_PENOMBRE);
    const force = part >= 1 ? 0 : (voulue - part) / (1 - part);
    part = voulue;
    const coin = (cx: number, cy: number, depart: number) => Array.from({ length: 5 }, (_unused, i): Point => { const a = ((depart + i / 4) * Math.PI) / 2; return point(cx + Math.cos(a) * d, cy + Math.sin(a) * d); });
    const bord = [...coin(x1, y1, 0), ...coin(x0, y1, 1), ...coin(x0, y0, 2), ...coin(x1, y0, 3)];
    return `<path class="pourtour" fill-rule="evenodd" d="${boite}M${bord.map((p) => pt(p.map((v) => +v.toFixed(1)) as Point)).join('L')}Z" fill="${penombre}" opacity="${+force.toFixed(3)}"/>`;
  }).join('');
}
