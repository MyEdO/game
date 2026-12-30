/** Les murs qui s'en vont : l'enduit tombé de son clayonnage ou de ses briques, les planches qui manquent, pendent ou se fendent, au repère d'un côté, la rue en +z. MyEdO/game#7949 */
import { encombrementDHabillage, estHabillageDeMur } from '../../../data/schemas/grammaire/encombrementDesAjouts';
import { enveloppeConvexe } from '../../../geometry/contour';
import { hash32, seedStream } from '../../../lib/hash';
import type { Emprise } from '../scene';
import { patine, PLAIE, type AtelierDeBati, type PointDeBati } from './atelier';
import type { MaisonMarchande } from './comble';

type Coin = [number, number];
type De = () => number;
const { cos, hypot, max, min, PI, round, sin } = Math;
const OSIER = 0x9a7d58, PIEU = 0x6a533c, CHAUX = 0xcbbb98, PLANCHE = 0x7d6c5a, BRIQUE = 0xa8654a, CREUX = 0x2a2018;
/** Le pas (m) d'un brin de clayonnage au suivant, et d'un pieu au suivant. */
const BRIN_M = 0.05, PIEU_M = 0.27;
/** Le fond (m) d'une plaie, contre le dedans de la maison. */
const FOND_M = -0.2;
/** Une plaie pour tant de m² de mur. */
const AIRE_PAR_PLAIE = { legere: 11, forte: 4.2 };

/** Un lobe convexe et irrégulier, de demi-axes `a` et `b`, autour de `centre`. */
const lobe = ([u, v]: Coin, a: number, b: number, de: De): Coin[] => enveloppeConvexe(Array.from({ length: 9 }, (_, i) => {
  const t = (2 * PI * i) / 9, r = 0.72 + 0.28 * de();
  return { x: u + a * r * cos(t), y: v + b * r * sin(t) };
})).map(({ x, y }): Coin => [x, y]);
const estDedans = (contour: readonly Coin[], [u, v]: Coin) => {
  let signe = 0;
  return contour.every(([a, b], i) => {
    const [A, B] = contour[(i + 1) % contour.length], s = Math.sign((A - a) * (v - b) - (B - b) * (u - a));
    if (!signe) signe = s;
    return !s || s === signe;
  });
};
/** Les étendues des `lobes` convexes sur la droite où la coordonnée `axe` vaut `cote`, réunies. */
function etendues(lobes: readonly (readonly Coin[])[], axe: 0 | 1, cote: number): Coin[] {
  const bouts = lobes.flatMap((bord): Coin[] => {
    const coupes = bord.flatMap((p, i) => { const q = bord[(i + 1) % bord.length]; return p[axe] > cote === q[axe] > cote ? [] : [p[1 - axe] + ((q[1 - axe] - p[1 - axe]) * (cote - p[axe])) / (q[axe] - p[axe])]; });
    return coupes.length > 1 ? [[min(...coupes), max(...coupes)]] : [];
  }).sort(([a], [b]) => a - b);
  return bouts.reduce<Coin[]>((l, [a, b]) => {
    const dernier = l[l.length - 1];
    if (dernier && a <= dernier[1]) dernier[1] = max(dernier[1], b);
    else l.push([a, b]);
    return l;
  }, []);
}
/** Ce que `[g, d]` garde hors de `[a, b]`. */
const horsDe = ([g, d]: Coin, [a, b]: Coin): Coin[] => ([[g, min(d, a)], [max(g, b), d]] as Coin[]).filter(([u, v]) => v - u > 0.03);

/** Une plaie de centre (`x`, `y`) au nu `z`, large de `w` et haute de `h` ; `teinte`, celle de son mur. */
interface PlaieAPoser { x: number; y: number; z: number; w: number; h: number; graine: number; teinte: number }

export function poseDesPlaies(atelier: AtelierDeBati) {
  const { face, panel, rod } = atelier;
  /** Pose une face au nu d'un mur, ou à son revers si `dos`, symétrique par le milieu de la cloison. */
  const surLaFace = (dos: boolean): typeof face => (mat, ton, pts, ...reste) => face(mat, ton, dos ? pts.map(([a, b, c]): PointDeBati => [a, b, -c]).reverse() : pts, ...reste);
  /** Creuse `contours` dans la peau du mur, sombre jusqu'au fond. */
  function creuser({ x, y, z, w, h }: PlaieAPoser, contours: readonly (readonly Coin[])[]) {
    for (const contour of contours) face(PLAIE, CREUX, contour.map(([u, v]): PointDeBati => [x + u, y + v, z + 0.01]));
    panel('worn', CREUX, x, y - h / 2 - 0.12, z + FOND_M, w + 0.24, h + 0.24, h / 1.4, w / 1.4);
  }
  /** Le bord rompu de l'enduit autour des `lobes` : sa tranche, et les écailles qui y tiennent encore. */
  function trancheDEnduit({ x, y, z, teinte }: PlaieAPoser, lobes: readonly (readonly Coin[])[], de: De, epaisseur = 0.05, dos = false) {
    const poser = surLaFace(dos);
    atelier.sculpture(() => lobes.forEach((bord, k) => bord.forEach(([a, b], i) => {
      const [A, B] = bord[(i + 1) % bord.length], l = hypot(A - a, B - b), n = max(1, round(l / 0.09)), [nx, ny] = [(b - B) / l, (A - a) / l];
      const milieu: Coin = [(a + A) / 2 + 0.01 * nx, (b + B) / 2 + 0.01 * ny], vers = estDedans(bord, milieu) ? 1 : -1;
      for (let m = 0; m < n; m++) {
        const [p, q] = [m / n, (m + 1) / n].map((t): Coin => [a + (A - a) * t, b + (B - b) * t]);
        if (lobes.some((autre, j) => j !== k && estDedans(autre, [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]))) continue;
        const f = de() < 0.72 ? 0.015 + 0.075 * de() * de() : 0.008, g = 0.2 + 0.6 * de(), pointe: Coin = [p[0] + (q[0] - p[0]) * g + vers * nx * f, p[1] + (q[1] - p[1]) * g + vers * ny * f];
        const ton = patine(CHAUX, 0.62 + 0.4 * de());
        poser('torchis', patine(teinte, 0.92), [[x + p[0], y + p[1], z + 0.002], [x + q[0], y + q[1], z + 0.002], [x + pointe[0], y + pointe[1], z - 0.004]], 0.04, 0.03);
        for (const [c, d] of [[p, pointe], [pointe, q]]) poser('mortar', ton, [[x + c[0], y + c[1], z], [x + d[0], y + d[1], z], [x + d[0], y + d[1], z - epaisseur], [x + c[0], y + c[1], z - epaisseur]], 0.04, 0.03);
      }
    })));
  }
  const lobesDe = ({ w, h }: PlaieAPoser, de: De): Coin[][] => {
    const sens = de() < 0.5 ? -1 : 1, pas: Coin = [0.24 * w * (0.6 + 0.4 * de()), 0.22 * h * sens * (0.5 + 0.5 * de())];
    return [lobe([-pas[0], -pas[1]], 0.27 * w, 0.29 * h, de), lobe([0, 0.04 * h], 0.22 * w, 0.25 * h, de), lobe(pas, 0.26 * w, 0.27 * h, de)];
  };
  /** L'enduit tombé de son clayonnage. */
  function clayonnage(p: PlaieAPoser) {
    const { w, h, graine } = p, de = seedStream(graine), lobes = lobesDe(p, de);
    creuser(p, lobes);
    tresser(p, lobes, de() < 0.6 ? lobe([w * 0.3 * (de() - 0.5), h * 0.3 * (de() - 0.5)], w * (0.1 + 0.13 * de()), h * (0.12 + 0.16 * de()), de) : undefined, 0.08, de);
    trancheDEnduit(p, lobes, de);
  }
  /** Une brèche de part en part d'une cloison de torchis épaisse de `ep`, dont le milieu est à zéro : l'enduit rompu sur ses deux faces, l'osier défoncé entre elles. Rend ce qu'elle ôte à la cloison, au repère de son centre. */
  function brecheDEnduit(p: PlaieAPoser, ep: number): Coin[][] {
    const { w, h, graine } = p, de = seedStream(graine), lobes = lobesDe(p, de);
    tresser({ ...p, z: 0.07 }, lobes, lobe([w * 0.16 * (de() - 0.5), h * 0.16 * (de() - 0.5)], w * (0.2 + 0.12 * de()), h * (0.22 + 0.12 * de()), de), 0.22, de);
    for (const dos of [false, true]) trancheDEnduit({ ...p, z: ep / 2 }, lobes, de, ep / 2, dos);
    return lobes;
  }
  /** Les pieux et l'osier tressé que laissent voir les `lobes`, sauf où il est `creve` ; `casses`, la part des brins rompus. */
  function tresser({ x, y, z, w, h }: PlaieAPoser, lobes: readonly (readonly Coin[])[], creve: readonly Coin[] | undefined, casses: number, de: De) {
    const jeu = PIEU_M * de();
    for (let u = -w / 2 + jeu; u < w / 2; u += PIEU_M) for (const [g, d] of etendues(lobes, 0, u))
      rod([x + u + 0.03 * (de() - 0.5), y + g - 0.05, z - 0.085], [x + u + 0.03 * (de() - 0.5), y + d + 0.05, z - 0.085], 0.05, 0.045, patine(PIEU, 0.75 + 0.45 * de()), 'oak');
    for (let k = 1, v = -h / 2 + BRIN_M; v < h / 2; v += BRIN_M, k++) {
      if (de() < casses) continue;
      const trou = creve && etendues([creve], 1, v)[0], ton = patine(OSIER, 0.6 + 0.6 * de()), biais = 0.02 * (de() - 0.5);
      for (const etendue of etendues(lobes, 1, v)) for (const [g, d] of trou ? horsDe(etendue, [trou[0] + 0.05 * (de() - 0.5), trou[1] + 0.05 * (de() - 0.5)]) : [etendue]) {
        const [G, D] = [g - 0.04, d + 0.04], m = max(1, round((D - G) / (PIEU_M / 3)));
        const au = (i: number) => { const u = G + ((D - G) * i) / m; return { u, e: -0.07 + 0.026 * sin((PI * (u + w / 2 - jeu)) / PIEU_M + PI * k + PI / 2) }; };
        atelier.sculpture(() => {
          for (let i = 0; i < m; i++) {
            const a = au(i), b = au(i + 1), c = y + v + biais * (i / m - 0.5), r = 0.46 * BRIN_M;
            face('worn', ton, [[x + a.u, c, z + a.e + 0.012], [x + b.u, c, z + b.e + 0.012], [x + b.u, c + r, z + b.e - 0.008], [x + a.u, c + r, z + a.e - 0.008]], (b.u - a.u) / 0.5, 0.03);
            face('worn', patine(ton, 0.7), [[x + a.u, c - r, z + a.e - 0.008], [x + b.u, c - r, z + b.e - 0.008], [x + b.u, c, z + b.e + 0.012], [x + a.u, c, z + a.e + 0.012]], (b.u - a.u) / 0.5, 0.03);
          }
        });
      }
    }
  }
  /** L'enduit tombé de ses briques. */
  function briques(p: PlaieAPoser) {
    const { x, y, z, w, h, graine } = p, de = seedStream(graine), lobes = lobesDe(p, de);
    creuser(p, lobes);
    panel('brick', patine(BRIQUE, 0.85 + 0.3 * de()), x, y - h / 2, z - 0.045, w, h, w / 1.5, h / 1.5, x / 1.5, y / 1.5);
    trancheDEnduit(p, lobes, de);
  }
  /** Des planches manquantes sur `w` × `h`, le fil dans le sens `debout` : on voit l'ossature et le noir de la maison ; ce qu'il en reste pend ou se casse. */
  function planches(p: PlaieAPoser, debout: boolean) { manquer(p, debout); }
  /** Une brèche de part en part d'une cloison de planches épaisse de `ep`, dont le milieu est à zéro. Rend ce qu'elle ôte à la cloison, au repère de son centre. */
  const brecheDePlanches = (p: PlaieAPoser, debout: boolean, ep: number) => manquer({ ...p, z: ep / 2 }, debout, ep);
  /** Les planches qui manquent au mur, ou à une cloison épaisse d'`aJour`. */
  function manquer(p: PlaieAPoser, debout: boolean, aJour?: number): Coin[][] {
    const { x, y, z, w, h, graine, teinte } = p, de = seedStream(graine), [long, large] = debout ? [h, w] : [w, h], n = max(1, round(large / 0.2)), pas = large / n;
    /** Le point à `l` le long du fil et `t` en travers. */
    const au = (l: number, t: number, e: number): PointDeBati => (debout ? [x + t, y + l, z + e] : [x + l, y + t, z + e]);
    const lames = Array.from({ length: n }, (_, i) => {
      const t = pas * i - large / 2, bout = () => (long / 2) * (0.5 + 0.5 * de()), biais = () => 0.16 * (de() - 0.5);
      return { t, T: t + pas + 0.002, g: -bout(), d: bout(), bg: biais(), bd: biais() };
    });
    const plan = (l: number, t: number): Coin => (debout ? [t, l] : [l, t]);
    const contours = lames.map(({ t, T, g, d, bg, bd }) => [plan(g - bg, t), plan(d - bd, t), plan(d + bd, T), plan(g + bg, T)]), chant = aJour === undefined ? 0.03 : aJour / 2;
    if (aJour === undefined) creuser(p, contours);
    const [G, D] = [min(...lames.map((l) => l.g)) - 0.1, max(...lames.map((l) => l.d)) + 0.1];
    // L'ossature, en travers du fil puis dans son sens.
    const os = aJour === undefined ? -0.075 : -z;
    for (let l = G + 0.25 + 0.3 * de(); l < D - 0.1; l += 0.62 + 0.2 * de()) rod(au(l, -large / 2 - 0.1, os), au(l + 0.05 * (de() - 0.5), large / 2 + 0.1, os), 0.1, 0.07, patine(PIEU, 0.55 + 0.3 * de()), 'oak');
    if (large > 0.35 && aJour === undefined) { const t = large * 0.5 * (de() - 0.5); rod(au(G, t, -0.15), au(D, t + 0.1 * (de() - 0.5), -0.15), 0.09, 0.07, patine(PIEU, 0.45), 'oak'); }
    lames.forEach(({ t, T, g, d, bg, bd }, i) => {
      const ton = patine(teinte, 0.75 + 0.4 * de());
      for (const dos of aJour === undefined ? [false] : [false, true]) atelier.sculpture(() => {
        const poser = surLaFace(dos);
        // Le bois casse en éclats, un par veine, aucun de la longueur de l'autre.
        for (const [bout, biais, vers] of [[g, bg, 1], [d, bd, -1]]) for (let k = 0; k < 5; k++) {
          const [a, b] = [k / 5, (k + 1) / 5], l = bout + biais * (2 * a - 1), L = bout + biais * (2 * b - 1), e = min(0.32, 0.3 * (d - g)) * de() * de() + 0.015;
          const [c, f] = [t + pas * a, t + pas * b], pointe = (l + L) / 2 + vers * e, axe = c + (f - c) * (0.2 + 0.6 * de());
          poser('worn', ton, [au(l, c, 0.001), au(L, f, 0.001), au(pointe, axe, 0.004 * de())], 0.2, 0.04);
          for (const [[m, o], [q, r]] of [[[l, c], [pointe, axe]], [[pointe, axe], [L, f]]]) poser('worn', patine(ton, 1.25), [au(m, o, 0.001), au(q, r, 0.001), au(q, r, -chant), au(m, o, -chant)], 0.1, chant);
        }
        // Les chants des planches qui tiennent encore.
        for (const [bord, voisine] of [[t, lames[i - 1]], [T, lames[i + 1]]] as const) for (const [a, b] of voisine ? horsDe([g, d], [voisine.g, voisine.d]) : [[g, d]])
          poser('worn', patine(ton, 0.6), [au(a, bord, 0), au(b, bord, 0), au(b, bord, -chant), au(a, bord, -chant)], (b - a) / 1.4, chant);
      });
      if (de() < 0.35) {
        // La planche tient par un clou et pend.
        const [px, py] = au(g, t + pas / 2, 0), l = min(d - g, 1.5) * (0.6 + 0.4 * de()), a = -PI / 2 + (0.2 + 0.5 * de()) * (de() < 0.5 ? -1 : 1);
        rod([px, py, z + 0.04], [px + l * cos(a), py + l * sin(a), z + 0.1], pas * 0.85, 0.03, ton, 'worn');
      }
    });
    return contours;
  }
  /** Des planches de récupération clouées de guingois sur une plaie, vers `vers`. */
  function rapiecer({ x, y, z, w, h, graine }: PlaieAPoser, vers = 1) {
    const de = seedStream(hash32('rapiecer', graine)), n = 1 + round(2 * de());
    for (let i = 0; i < n; i++) {
      const v = y + h * ((i + 0.3 + 0.4 * de()) / n - 0.5), l = (w / 2) * (0.75 + 0.45 * de()), biais = 0.3 * (de() - 0.5) * w, e = z + vers * (0.03 + 0.036 * i);
      clouer([x - l, v - biais, e], [x + l, v + biais, e], 0.14 + 0.09 * de(), patine(PLANCHE, 0.6 + 0.6 * de()), vers);
    }
  }
  /** Une planche de `a` à `b`, large de `large`, un clou à chaque bout. */
  function clouer(a: PointDeBati, b: PointDeBati, large: number, ton: number, vers = 1) {
    rod(a, b, large, 0.032, ton, 'worn');
    for (const t of [0.07, 0.93]) atelier.box(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t + 0.02 * vers, 0.022, 0.022, 0.02, 'iron', 0x3a3029);
  }
  /** Une fente qui court de haut en bas dans la peau du mur, large de deux doigts en son milieu, le noir du mur au fond. */
  function fissure({ x, y, z, w, h, graine }: Omit<PlaieAPoser, 'teinte'>) {
    const de = seedStream(graine), n = max(4, round(h / 0.28)), demi = (i: number) => 0.004 + 0.018 * sin((PI * (i + 0.25)) / (n + 0.5));
    const axe = Array.from({ length: n + 1 }, (_, i): Coin => [w * (i / n - 0.5) + 0.22 * w * (de() - 0.5), h * (0.5 - i / n)]);
    for (let i = 0; i < n; i++) {
      const [[u, v], [U, V]] = [axe[i], axe[i + 1]], [d, D] = [demi(i), demi(i + 1)];
      face(PLAIE, CREUX, [[u - d, v], [U - D, V], [U + D, V], [u + d, v]].map(([a, b]): PointDeBati => [x + a, y + b, z + 0.01]));
      face('flat', CREUX, [[u - 0.06, v], [U - 0.06, V], [U + 0.06, V], [u + 0.06, v]].map(([a, b]): PointDeBati => [x + a, y + b, z - 0.075]));
    }
  }
  return { clayonnage, briques, planches, brecheDEnduit, brecheDePlanches, rapiecer, clouer, fissure };
}

/** Une place prise au mur : son milieu, sa demi-largeur, son bas et son haut (m). */
interface Place { x: number; demi: number; bas: number; haut: number }

/** Sème les plaies d'un côté long de `longueur`, de `bas` à `haut`, hors de ses `ajouts` et de ses `baies`, sur un mur de couleur `teinte`, d'`enduit` ou de planches. */
export function delabrer(atelier: AtelierDeBati, maison: MaisonMarchande, { degre, longueur, bas, haut, enduit, teinte, ajouts, baies, graine, cote }: {
  degre: NonNullable<MaisonMarchande['delabrement']>; longueur: number; bas: number; haut: number; enduit: boolean; teinte: number; ajouts: NonNullable<Emprise['ajouts']>; baies: readonly Place[]; graine: number; cote: number;
}) {
  const de = seedStream(hash32('delabrement', graine, cote, round(bas * 10))), { clayonnage, briques, planches, rapiecer } = poseDesPlaies(atelier), debout = longueur < haut - bas;
  const prises: Place[] = [...baies, ...ajouts.filter(estHabillageDeMur).map((a) => {
    const { decalage = 0, ...e } = encombrementDHabillage(a, maison);
    return { x: a.x + decalage, ...e };
  })];
  const n = Math.floor(((haut - bas) * longueur) / AIRE_PAR_PLAIE[degre] + de());
  for (let i = 0, essais = 0; i < n && essais < 7 * n; essais++) {
    const w = enduit ? 0.6 + 1.1 * de() : debout ? 0.2 + 0.4 * de() : 0.6 + 1.1 * de(), h = enduit ? 0.5 + 0.9 * de() : debout ? 0.6 + 1.1 * de() : 0.2 + 0.4 * de();
    const x = (de() - 0.5) * longueur, y = bas + de() * (haut - bas), zone = { x, demi: w / 2 + 0.12, bas: y - h / 2 - 0.1, haut: y + h / 2 + 0.1 };
    if (Math.abs(x) + zone.demi > longueur / 2 - 0.15 || zone.bas < bas || zone.haut > haut - 0.1) continue;
    if (prises.some((p) => Math.abs(p.x - x) < p.demi + zone.demi && p.bas < zone.haut && p.haut > zone.bas)) continue;
    i++;
    prises.push(zone);
    const place = { x, y, z: 0, w, h, teinte, graine: hash32('plaie', graine, cote, i, round(bas * 10)) };
    if (!enduit) planches(place, debout);
    // La brique monte du soubassement.
    else if (y < 1.9 && de() < 0.55) briques(place);
    else clayonnage(place);
    if (de() < 0.22) rapiecer(place);
  }
}
