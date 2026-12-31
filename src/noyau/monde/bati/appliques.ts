/**
 * Ce que les façades du Reikland portent d'usé ou de cloué, au repère d'un côté, la rue en +z : ancres de fer, crânes,
 * barreaux, planches condamnant une ouverture, vitres brisées, toiles déchirées, cordages, lierre, enduit tombé, fissures, potences de levage,
 * volutes et piliers sculptés, guirlandes d'herbes, ailes de moulin et voiles de récupération, et la grande corne d'alarme d'une tour (`beffroi.js` du POC) ;
 * les étais qui épaulent un mur, et les cabanes qui s'y accrochent. MyEdO/game#7652
 */
import type { ModeleDApplique, ModeleDeTraverse } from '../../../data/schemas/grammaire/bati';
import { corpsDEchauguette } from '../../../data/schemas/grammaire/encombrementDesAjouts';
import { hash32, seedStream } from '../../../lib/hash';
import { enveloppeConvexe } from '../../../geometry/contour';
import { BRIS, patine, PERCEE, trianglesDeLaFace, type AtelierDeBati, type PointDeBati } from './atelier';
import { poseDesPlaies } from './delabrement';
import { poseDesBardeaux, poseDesChandelles } from './garnitures';
import { LINGES, poseDesLoques } from './loques';
import { tailleDePierre, type OuvrageDePierre, type PlaceAuMur } from './pierreDeTaille';

const { PI, sin, cos, hypot, max, min, round } = Math;
/** Les anneaux de la grande corne, de l'embouchure au pavillon, au seizième de sa longueur : avancée, montée et rayon. */
const ANNEAUX_DE_LA_CORNE = [[0, 0, 0.51], [2.3, -0.5, 0.76], [4.1, -0.57, 0.93], [5.62, 0.01, 1.07], [7.77, 1.46, 1.29], [10.81, 3.62, 1.54], [14, 5.92, 1.92], [15.97, 7.3, 2.42]] as const;
/** Du nu d'une fenêtre jusque devant son verre (m). */
const VERRE_M = 0.16;
/** Le débord des sablières et des cordons d'étage sur le nu du mur (m). */
const DEVANT_L_ETAGE = 0.2;
const FER = 0x2f2a27, OS = 0xcfc3a4, NUIT = 0x15110f, PLANCHE = 0x8a7357, LIN = 0x9c8f78;
type Coin = [number, number];
interface Place extends PlaceAuMur { graine: number }

/** Un contour rond et irrégulier de `n` points, de demi-axes `a` et `b`. */
const tache = (n: number, a: number, b: number, de: () => number): Coin[] => Array.from({ length: n }, (_, i) => {
  const t = (2 * PI * i) / n, r = 0.62 + 0.38 * de();
  return [a * r * cos(t), b * r * sin(t)];
});

export function poseDesAppliques(atelier: AtelierDeBati) {
  const { box, cyl, face, rod } = atelier;
  /** Un aplat de contour quelconque, par triangles : une baie peut en couper n'importe quelle part. Son image se répète sur
   *  le mur ; `milieu` : le point de l'image au centre de l'aplat, pour une image qui ne se répète pas. */
  const aplat = (mat: string, teinte: number, contour: readonly Coin[], x: number, y: number, z: number, maille: number, milieu: Coin = [x / maille, y / maille]) => {
    const pts = contour.map(([u, v]): PointDeBati => [x + u, y + v, z]);
    for (const tri of trianglesDeLaFace(pts)) face(mat, teinte, tri.map((i) => pts[i]), 1, 1, 0, 0, tri.map((i) => [milieu[0] + contour[i][0] / maille, milieu[1] + contour[i][1] / maille]));
  };

  const bardeaux = poseDesBardeaux(atelier), plaies = poseDesPlaies(atelier), loque = poseDesLoques(atelier), chandelle = poseDesChandelles(atelier);
  /** Le dessous d'un bois en surplomb, au niveau `y`. */
  const dessous = (x: number, y: number, z: number, w: number, d: number, teinte: number) =>
    face('oak', teinte, [[x - w / 2, y, z - d / 2], [x + w / 2, y, z - d / 2], [x + w / 2, y, z + d / 2], [x - w / 2, y, z + d / 2]], w / 3, d / 3);

  /** Un brin plaqué au mur le long de `axe`, large de `w` (fermé s'il finit où il commence) : sa face et ses deux chants. */
  function brin(axe: readonly PointDeBati[], w: (i: number) => number, e: number, mat: string, teinte: number) {
    const bord = axe.map((p, i) => {
      const [a, b] = [axe[max(0, i - 1)], axe[min(axe.length - 1, i + 1)]], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      return (s: number, z: number): PointDeBati => [p[0] - (s * w(i) * (b[1] - a[1])) / (2 * l), p[1] + (s * w(i) * (b[0] - a[0])) / (2 * l), p[2] + z];
    });
    for (let i = 1; i < axe.length; i++) {
      const [p, q] = [bord[i - 1], bord[i]];
      face(mat, teinte, [p(-1, e / 2), q(-1, e / 2), q(1, e / 2), p(1, e / 2)], 0.2, 0.05);
      for (const s of [-1, 1]) {
        const chant = [p(s, -e / 2), q(s, -e / 2), q(s, e / 2), p(s, e / 2)];
        face(mat, teinte, s < 0 ? chant : chant.reverse(), 0.2, 0.05);
      }
    }
  }

  /** Un fer rond, de rayon `r` en `a` et `R` en `b`. */
  const tige = (a: PointDeBati, b: PointDeBati, r: number, R = r) => {
    const l = hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), d = a.map((c, i) => (b[i] - c) / l), vif = Math.abs(d[1]) > 0.7 ? [1, 0, 0] : [0, 1, 0];
    const croix = (p: number[], q: number[]) => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]];
    const brut = croix(d, vif), n = hypot(brut[0], brut[1], brut[2]), u = brut.map((c) => c / n), v = croix(d, u);
    const au = (q: PointDeBati, rayon: number, i: number) => q.map((c, k) => c + rayon * (cos((i * PI) / 3) * u[k] + sin((i * PI) / 3) * v[k])) as PointDeBati;
    for (let i = 0; i < 6; i++) face('iron', FER, [au(a, r, i), au(a, r, i + 1), au(b, R, i + 1), au(b, R, i)], 0.05, l);
  };
  const MODELES: Readonly<Record<ModeleDApplique, (p: Place & OuvrageDePierre) => void>> = {
    ...tailleDePierre(atelier),
    cordage({ x, y, z, w, h }) {
      const chanvre = 0xa58c62;
      box(x, y + h / 2, z + 0.06, 0.07, 0.07, 0.16, 'iron', FER);
      for (let k = 0; k < 3; k++) {
        const a = w * (0.5 - 0.08 * k), b = h * (0.5 - 0.047 * k);
        brin(Array.from({ length: 11 }, (_, i): PointDeBati => [x + a * sin((i * PI) / 5), y + h / 2 - b + b * cos((i * PI) / 5) - 0.03 * k, z + 0.05 + 0.025 * k]), () => 0.045, 0.04, 'worn', patine(chanvre, 0.75 + 0.12 * k));
      }
      rod([x + w * 0.2, y - h * 0.42, z + 0.06], [x + w * 0.27, y - h / 2 - 0.12, z + 0.06], 0.035, 0.035, chanvre, 'worn');
    },
    vitreBrisee({ x, y, z, w, h, graine }) {
      const de = seedStream(graine), trou = Array.from({ length: 11 }, (_, i): Coin => {
        const t = (2 * PI * i) / 11, r = i % 2 ? 0.28 + 0.2 * de() : 0.75 + 0.25 * de();
        return [(w / 2) * r * cos(t), (h / 2) * r * sin(t)];
      });
      // Une étoile, par triangles : son contour rentre.
      trou.forEach((p, i) => aplat(BRIS, NUIT, [[0, 0], p, trou[(i + 1) % trou.length]], x, y, z + VERRE_M, 1));
    },
    ancre({ x, y, z: mur, w, h, graine }) {
      // Au bout de son tirant, qui traverse le mur et passe la sablière ou le cordon de l'étage.
      const z = mur + DEVANT_L_ETAGE;
      rod([x, y, mur], [x, y, z + 0.09], 0.05, 0.05, FER, 'iron');
      const branche = (pts: Coin[], de = 0.06) => brin(pts.map(([u, v]): PointDeBati => [x + u, y + v, z + 0.05]), (i) => de - 0.004 * i, 0.05, 'iron', FER);
      const fer = [
        // Deux crosses opposées en S.
        () => {
          const r = min(w / 2, h / 4), droit = h / 2 - r;
          for (const s of [-1, 1]) branche([[0, 0], ...Array.from({ length: 6 }, (_, i): Coin => { const a = (i * PI * 1.15) / 5; return [s * r * (1 - cos(a)), s * (droit + r * sin(a))]; })]);
        },
        // Une croix de Saint-André, ses bouts forgés en pointe.
        () => { for (const u of [-1, 1]) for (const v of [-1, 1]) branche([[0, 0], [u * w * 0.4, v * h * 0.33], [u * w * 0.5, v * h * 0.44]], 0.066); },
        // Une barre debout, fendue en deux à chaque bout.
        () => {
          branche([[0, -h * 0.34], [0, 0], [0, h * 0.34]], 0.07);
          for (const u of [-1, 1]) for (const v of [-1, 1]) branche([[0, v * h * 0.3], [u * w * 0.2, v * h * 0.4], [u * w * 0.42, v * h * 0.43], [u * w * 0.46, v * h * 0.36]], 0.05);
        },
        // Une fleur de lys, tête en haut, sur son pied en pointe.
        () => {
          branche([[0, -h / 2], [0, 0], [0, h * 0.3], [0, h / 2]], 0.075);
          for (const u of [-1, 1]) branche([[0, h * 0.06], [u * w * 0.3, h * 0.2], [u * w * 0.48, h * 0.36], [u * w * 0.34, h * 0.42]], 0.062);
          branche([[-w * 0.3, h * 0.04], [w * 0.3, h * 0.04]], 0.05);
        },
        // Un disque de fonte et ses quatre bras courts.
        () => {
          const r = w * 0.42;
          aplat('iron', FER, Array.from({ length: 10 }, (_, i): Coin => [r * cos((i * PI) / 5), r * sin((i * PI) / 5)]), x, y, z + 0.055, 0.4);
          branche(Array.from({ length: 11 }, (_, i): Coin => [r * cos((i * PI) / 5), r * sin((i * PI) / 5)]), 0.07);
        },
      ];
      fer[graine % fer.length]();
      box(x, y, z + 0.05, 0.15, 0.15, 0.09, 'iron', patine(FER, 1.4));
    },
    crane({ x, y, z, w, h, graine }) {
      const bete = graine % 3 > 0, large = w * (bete ? 0.37 : 0.5), haut = h * 0.62, bas = y - h / 2;
      // Le crâne, par anneaux du sommet à la mâchoire : sa hauteur, sa largeur et sa saillie ; celui d'une bête s'allonge en museau.
      const anneaux: [number, number, number][] = bete
        ? [[1, 0.3, 0.3], [0.94, 0.72, 0.6], [0.82, 0.86, 0.86], [0.66, 0.8, 0.96], [0.46, 0.5, 0.86], [0.24, 0.38, 0.74], [0.07, 0.42, 0.66], [0, 0.28, 0.46]]
        : [[1, 0.18, 0.3], [0.93, 0.62, 0.62], [0.78, 0.96, 0.9], [0.58, 1, 1], [0.42, 0.86, 0.94], [0.28, 0.6, 0.86], [0.1, 0.5, 0.78], [0, 0.4, 0.6]];
      const p = (k: number, i: number): PointDeBati => {
        const [v, l, s] = anneaux[k], a = (PI * i) / 6;
        return [x + large * l * cos(a), bas + h * v, z + haut * 0.55 * s * sin(a)];
      };
      for (let k = 1; k < anneaux.length; k++) for (let i = 0; i < 6; i++)
        face('stone', patine(OS, k > 5 ? 0.72 : 1), [p(k, i), p(k, i + 1), p(k - 1, i + 1), p(k - 1, i)], 0.1, 0.1);
      const creux = (u: number, v: number, a: number, b: number, d = 0.56) => aplat('platre', NUIT, Array.from({ length: 6 }, (_, i): Coin => [a * cos((i * PI) / 3), b * sin((i * PI) / 3)]), x + u * large, bas + v * h, z + haut * d, 1);
      if (bete) {
        for (const s of [-1, 1]) {
          creux(0.46 * s, 0.7, large * 0.2, h * 0.07, 0.52);
          creux(0.14 * s, 0.12, large * 0.09, h * 0.05, 0.42);
          // Les cornes d'un bœuf s'ouvrent et montent ; celles d'un bélier s'enroulent.
          const corne = graine % 3 === 1 ? [[0.7, 0.9], [1.5, 0.92], [2.05, 1.06], [2.2, 1.22]] : [[0.6, 0.94], [1.15, 1.08], [1.62, 0.9], [1.62, 0.6], [1.25, 0.46], [1.05, 0.62]];
          brin(corne.map(([u, v]): PointDeBati => [x + s * u * large, bas + v * h, z + haut * 0.24]), (i) => large * (0.42 - 0.075 * i), haut * 0.24, 'stone', patine(OS, 0.55));
        }
      } else {
        for (const s of [-1, 1]) creux(0.42 * s, 0.53, large * 0.27, h * 0.095);
        aplat('platre', NUIT, [[-0.13 * large, -0.05 * h], [0.13 * large, -0.05 * h], [0, 0.06 * h]], x, bas + 0.36 * h, z + haut * 0.55, 1);
        for (let i = -2; i <= 2; i++) box(x + i * large * 0.13, bas + 0.19 * h, z + haut * 0.46, large * 0.02, 0.12 * h, 0.02, 'platre', NUIT);
      }
      rod([x, bas + 0.86 * h, z], [x, bas + 0.95 * h, z + haut * 0.62], 0.035, 0.035, FER, 'iron');
    },
    barreaux({ x, y, z, w, h, graine }) {
      const de = seedStream(graine), r = 0.026, deborde = 0.13, [nu, nv] = [max(3, round(w / 0.2)), max(4, round(h / 0.2))];
      /** Un barreau battu à la main, de `a` à `b`, une boule forgée à chaque bout. */
      const barreau = (a: PointDeBati, b: PointDeBati) => {
        const n = 5, au = (t: number): PointDeBati => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
        const axes = Array.from({ length: n + 1 }, (_, i) => au(i / n).map((c) => c + (i % n ? 0.012 * (de() - 0.5) : 0)) as PointDeBati), l = hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
        for (let i = 0; i < n; i++) tige(axes[i], axes[i + 1], r * (0.88 + 0.24 * de()));
        for (const [d, D] of [[-0.024, 0.024], [l - 0.024, l + 0.024]]) { tige(au(d / l), au((d + D) / 2 / l), 0.6 * r, 1.75 * r); tige(au((d + D) / 2 / l), au(D / l), 1.75 * r, 0.6 * r); }
      };
      const [avant, arriere] = [z + 0.27, z + 0.235], us = Array.from({ length: nu }, (_, i) => x + w * (i / (nu - 1) - 0.5) + 0.025 * (de() - 0.5)), vs = Array.from({ length: nv }, (_, i) => y + h * (i / (nv - 1) - 0.5) + 0.02 * (de() - 0.5));
      atelier.sculpture(() => {
        for (const u of us) barreau([u, y - h / 2 - deborde * (0.8 + 0.4 * de()), arriere], [u + 0.02 * (de() - 0.5), y + h / 2 + deborde * (0.8 + 0.4 * de()), arriere]);
        for (const v of vs) barreau([x - w / 2 - deborde * (0.8 + 0.4 * de()), v, avant], [x + w / 2 + deborde * (0.8 + 0.4 * de()), v + 0.02 * (de() - 0.5), avant]);
        // Les colliers qui lient les barreaux, et les pattes scellées au mur.
        for (const u of us) for (const v of vs) tige([u, v - 0.026, (avant + arriere) / 2], [u, v + 0.026, (avant + arriere) / 2], 0.036);
        for (const u of [us[0], us[nu - 1]]) for (const v of [vs[0], vs[nv - 1]]) tige([u, v, z - 0.02], [u, v, avant], 0.024);
      });
    },
    planches({ x, y, z, w, h, graine }) {
      const de = seedStream(graine), n = max(3, round(h / 0.34)), l = w / 2 + 0.14;
      for (let i = 0; i < n; i++) {
        const v = y + h * ((i + 0.5) / n - 0.5), biais = 0.16 * (de() - 0.5) * w, ton = patine(PLANCHE, 0.72 + 0.4 * de()), e = z + 0.15 + 0.012 * (i % 2);
        rod([x - l * (0.86 + 0.14 * de()), v - biais, e], [x + l * (0.86 + 0.14 * de()), v + biais, e], 0.2 + 0.05 * de(), 0.035, ton, 'worn');
      }
      const s = graine % 2 ? 1 : -1;
      rod([x - s * l * 0.8, y - h * 0.46, z + 0.2], [x + s * l * 0.8, y + h * 0.46, z + 0.2], 0.17, 0.035, patine(PLANCHE, 0.85), 'worn');
    },
    toile({ x, y, z, w, h, graine }) {
      const haut = y + h / 2;
      rod([x - w / 2 - 0.12, haut + 0.02, z + 0.2], [x + w / 2 + 0.12, haut - 0.03, z + 0.2], 0.06, 0.06, 0x5d4632, 'worn');
      for (const s of [-1, 1]) rod([x + s * w * 0.44, haut - 0.02, z], [x + s * w * 0.44, haut - 0.02, z + 0.24], 0.05, 0.05, FER, 'iron');
      loque({ a: [x - w / 2, haut, z + 0.22], b: [x + w / 2, haut - 0.04, z + 0.22], chute: h, teinte: LINGES[graine % LINGES.length], graine });
    },
    lierre({ x, y, z, w, h, graine }) {
      const de = seedStream(graine), n = max(4, round((w * h) / 0.16));
      for (let i = 0; i < n; i++) {
        // Un rameau de l'image, tourné sur lui-même et décollé du mur d'un côté.
        const v = (i + 0.5) / n, r = 0.26 + 0.2 * de(), du = (de() - 0.5) * (1 - 0.55 * v) * w, cap = 2 * PI * de(), leve = 0.03 + 0.13 * de(), [k, l] = [Math.floor(2 * de()), Math.floor(2 * de())];
        const tenu = (d: number, demi: number) => { const jeu = max(0, demi + 0.34 - 1.42 * r); return max(-jeu, min(jeu, d)); };
        const [cx, cy] = [x + tenu(du, w / 2), y + tenu((v - 0.5) * h, h / 2)], coins = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
        const pts = coins.map(([p, q]): PointDeBati => [cx + r * (p * cos(cap) - q * sin(cap)), cy + r * (p * sin(cap) + q * cos(cap)), z + 0.05 + leve * (0.5 + 0.5 * p) + 0.012 * (i % 5)]);
        face('ivy', patine(0xd9dcc4, 0.72 + 0.4 * de()), pts, 1, 1, 0, 0, coins.map(([p, q]): [number, number] => [(k + 0.5 + 0.49 * p) / 2, (l + 0.5 + 0.49 * q) / 2]));
      }
    },
    /** Une tourelle de bois où l'on se tient : ses consoles, son plancher, ses pans vitrés à hauteur d'appui et sa flèche de planches. */
    tourelle: ({ x, y, z, w, h, graine, enduit }) => atelier.horsDuMur(() => {
      const de = seedStream(graine), N = 8, { bas, pied, tete, rayon: r, ...corps } = corpsDEchauguette({ y, w, h }), axe = z + corps.axe, appui = pied + 0.85, linteau = min(tete - 0.12, pied + 1.75);
      const penche = 0.05 * (de() - 0.5), noir = 0x5a4632, bois = () => patine(noir, 0.6 + 0.6 * de()), rangs = [-3, -2, -1, 0, 1], veillee = [-2, -1, 0][Math.floor(3 * de())];
      const coin = (i: number, rayon: number, v: number, recul = 0): PointDeBati => [x + penche * (v - bas) + rayon * sin(((2 * i + 1) * PI) / N), v, max(z + recul, axe + rayon * cos(((2 * i + 1) * PI) / N))];
      const pan = (mat: string, teinte: number, i: number, v: number, a: number, V: number, b: number) => face(mat, teinte, [coin(i, a, v), coin(i + 1, a, v), coin(i + 1, b, V), coin(i, b, V)], (0.77 * r) / 3, (V - v) / 3);
      const ceinture = (v: number, rayon: number, cote: number) => { for (const i of rangs) rod(coin(i, rayon, v, cote / 2), coin(i + 1, rayon, v, cote / 2), cote, cote, bois(), 'oak'); };
      const plancher = (v: number, teinte: number) => face('worn', teinte, [...rangs, 2].map((i) => coin(i, r, v)), r / 1.5, r / 1.5);
      for (const s of [-1, 0, 1]) rod([x + 0.25 * s * r, bas, z + 0.05], [x + 0.72 * s * r, pied - 0.1, axe + (s ? 0.5 : 0.8) * r], 0.14, 0.14, bois(), 'oak');
      plancher(pied - 0.09, patine(noir, 0.7));
      plancher(pied, patine(PLANCHE, 0.75));
      for (const i of rangs) {
        const garni = de() < 0.5;
        pan(garni ? 'torchis' : 'worn', garni ? patine(enduit, 0.9) : patine(PLANCHE, 0.7), i, pied - 0.09, r, appui, r);
        pan('worn', patine(PLANCHE, 0.6), i, linteau, r, tete, r);
        // Une vitre sur cinq a cédé la place à des planches.
        if (i !== veillee && de() < 0.2) { pan('worn', patine(PLANCHE, 0.8), i, appui, 0.98 * r, linteau, 0.98 * r); continue; }
        const [p, q] = [coin(i, r, appui, 0.03), coin(i + 1, r, appui, 0.03)], au = (t: number, v: number): PointDeBati => [p[0] + t * (q[0] - p[0]), v, p[2] + t * (q[2] - p[2])];
        face('lattice', 0xffcb88, [au(0, appui), au(1, appui), au(1, linteau), au(0, linteau)]);
        for (const t of [1 / 3, 2 / 3]) rod(au(t, appui), au(t, linteau), 0.03, 0.03, bois(), 'oak');
        rod(au(0, (appui + linteau) / 2), au(1, (appui + linteau) / 2), 0.03, 0.03, bois(), 'oak');
        if (i !== veillee) continue;
        const [u, , v] = au(0.5, appui), l = hypot(u - x, v - axe), [dx, dz] = [(0.11 * (x - u)) / l, (0.11 * (axe - v)) / l];
        const planche = (t: number): PointDeBati => { const [a, b, c] = au(t, appui); return [a + dx, b, c + dz]; };
        rod(planche(0.15), planche(0.85), 0.03, 0.2, bois(), 'worn');
        chandelle(u + dx, appui + 0.015, v + dz + 0.08);
      }
      for (const i of [...rangs, 2]) rod(coin(i, r, pied, 0.06), coin(i, r, tete, 0.06), 0.12, 0.12, bois(), 'oak');
      for (const [v, a, c] of [[pied - 0.05, 1.04, 0.16], [appui, 1.02, 0.09], [linteau, 1.02, 0.09], [tete, 1.05, 0.12]]) ceinture(v, a * r, c);
      const pointe = bas + 0.95 * h, etages = 6, rayonAu = (t: number) => r * (1.34 * (1 - t) ** 1.25 + 0.03), dessusAu = (t: number) => tete - 0.05 * h + (pointe - tete + 0.05 * h) * t;
      for (let k = 0; k < etages; k++) for (const i of rangs) {
        const [t, T] = [k / etages, (k + 1) / etages], releve = 0.05 * de();
        pan('worn', patine(PLANCHE, 0.45 + 0.5 * de()), i, dessusAu(t) - 0.04 + releve * 0.4, rayonAu(t) + 0.05 + releve, dessusAu(T), rayonAu(T));
      }
      rod([x + penche * (pointe - bas), pointe - 0.1, axe], [x + penche * h, bas + h, axe], 0.05, 0.05, FER, 'iron');
    }),
    clayonnage: ({ enduit, ...p }) => plaies.clayonnage({ ...p, teinte: enduit }),
    porteCondamnee({ x, y, z, w, h, graine }) {
      const de = seedStream(graine), bas = y - h / 2, n = max(4, round(w / 0.19)), noir = 0x4a3a2b;
      for (const s of [-1, 1]) rod([x + s * (w / 2 + 0.06), bas, z + 0.07], [x + s * (w / 2 + 0.06) + 0.05 * (de() - 0.5), bas + h + 0.06, z + 0.07], 0.15, 0.18, patine(noir, 0.8 + 0.3 * de()), 'oak');
      rod([x - w / 2 - 0.26, bas + h + 0.1, z + 0.09], [x + w / 2 + 0.24, bas + h + 0.04, z + 0.09], 0.17, 0.22, noir, 'oak');
      // Entre ses planches, on voit la maison.
      face(PERCEE, NUIT, [[x - w / 2, bas + 0.02, z + 0.02], [x + w / 2, bas + 0.02, z + 0.02], [x + w / 2, bas + h, z + 0.02], [x - w / 2, bas + h, z + 0.02]]);
      for (let i = 0; i < n; i++) {
        const u = x + w * ((i + 0.5) / n - 0.5), manque = de() < 0.16 ? 0.25 + 0.4 * de() : 0;
        rod([u, bas + (manque ? h * manque : 0.02 + 0.08 * de()), z + 0.055], [u + 0.015 * (de() - 0.5), bas + h - 0.03 * de(), z + 0.055], w / n - 0.012, 0.035, patine(PLANCHE, 0.5 + 0.45 * de()), 'worn');
      }
      for (let i = 0; i < 4; i++) {
        const v = bas + h * (0.17 + 0.21 * i) + 0.08 * (de() - 0.5), b = 0.34 * (de() - 0.5) * w, l = w / 2 + 0.08 + 0.14 * de();
        plaies.clouer([x - l, v - b, z + 0.185 + 0.036 * (i % 2)], [x + l, v + b, z + 0.185 + 0.036 * (i % 2)], 0.15 + 0.08 * de(), patine(PLANCHE, 0.65 + 0.6 * de()));
      }
    },
    trou({ x, y, z, w, h, graine }) {
      const de = seedStream(graine), bord = enveloppeConvexe(tache(10, w / 2, h / 2, de).map(([x, y]) => ({ x, y }))).map((p): Coin => [p.x, p.y]);
      face(PERCEE, NUIT, bord.map(([u, v]): PointDeBati => [x + u, y + v, z + 0.02]));
      // Les planches rompues qui l'entourent.
      for (const [u, v] of bord) if (de() < 0.8) {
        const l = 0.18 + 0.22 * de(), a = 0.5 * (de() - 0.5) + (u > 0 ? 0 : PI);
        rod([x + u * 0.86, y + v, z + 0.05], [x + u * 0.86 + l * cos(a), y + v + l * sin(a), z + 0.06], 0.13 + 0.06 * de(), 0.03, patine(PLANCHE, 0.55 + 0.4 * de()), 'worn');
      }
    },
    breche: ({ enduit, ...p }) => plaies.briques({ ...p, teinte: enduit }),
    fissure: plaies.fissure,
    levage({ x, y, z, w, h, graine }) {
      const bois = 0x5d4632, chanvre = 0xa58c62, haut = y + h / 2 - 0.12, portee = 1.05, poulie = z + portee - 0.14;
      box(x, y + h / 4, z + 0.06, 0.16, h / 2, 0.12, 'oak', bois);
      box(x, haut, z + portee / 2, 0.16, 0.18, portee, 'oak', bois);
      dessous(x, haut - 0.09, z + portee / 2, 0.16, portee, bois);
      rod([x, haut - min(0.75, h / 2 - 0.2), z + 0.1], [x, haut - 0.05, z + portee * 0.68], 0.11, 0.11, bois, 'oak');
      box(x, haut - 0.17, poulie, min(0.12, w), 0.2, 0.07, 'oak', 0x4a3728);
      const roue = (i: number): PointDeBati => [x + 0.05, haut - 0.2 + 0.1 * cos((i * PI) / 4), poulie + 0.1 * sin((i * PI) / 4)];
      for (let i = 0; i < 8; i++) rod(roue(i), roue(i + 1), 0.045, 0.045, FER, 'iron');
      // Ce qui pend au crochet : rien, un tonneau dans son élingue, une balle ficelée ; ou un auvent sur la poutre.
      const charge = graine % 5, pied = y - h / 2 + (charge === 1 || charge === 2 ? 0.84 : 0.24);
      rod([x, haut - 0.22, poulie + 0.09], [x, pied, poulie + 0.09], 0.03, 0.03, chanvre, 'worn');
      rod([x, haut - 0.22, poulie - 0.09], [x, y + h * 0.05, z + 0.14], 0.03, 0.03, chanvre, 'worn');
      rod([x, pied, poulie + 0.09], [x, pied - 0.12, poulie + 0.12], 0.035, 0.035, FER, 'iron');
      rod([x, pied - 0.12, poulie + 0.12], [x, pied - 0.18, poulie + 0.03], 0.035, 0.035, FER, 'iron');
      rod([x, pied - 0.18, poulie + 0.03], [x, pied - 0.08, poulie - 0.03], 0.03, 0.03, FER, 'iron');
      const axe = poulie + 0.05, dessus = pied - 0.34;
      if (charge === 1) {
        for (const [b, r, r1] of [[0, 0.17, 0.205], [0.17, 0.205, 0.205], [0.34, 0.205, 0.17]]) cyl(x, dessus - 0.42 + b, axe, r, 0.17, 'worn', b === 0.17 ? 0x8a6646 : 0x7a5839, r1, 8);
        box(x, dessus - 0.41, axe, 0.24, 0.02, 0.24, 'worn', 0x7a5839);
        for (const b of [0.06, 0.4]) cyl(x, dessus - 0.42 + b, axe, 0.2, 0.035, 'iron', FER, 0.2, 8);
      }
      if (charge === 2) {
        box(x, dessus - 0.19, axe, 0.46, 0.36, 0.34, 'lime', LIN);
        for (const u of [-0.12, 0.12]) box(x + u, dessus - 0.19, axe, 0.025, 0.375, 0.355, 'worn', 0x6a5238);
      }
      if (charge === 1 || charge === 2) for (const u of [-1, 1]) rod([x, pied - 0.1, axe], [x + u * 0.17, dessus + 0.02, axe], 0.025, 0.025, chanvre, 'worn');
      if (charge === 3) bardeaux(x, haut + 0.42, z, 0.62, 0.28, portee + 0.12, graine);
    },
    feuillage({ x, y, z, w, h, graine }) {
      // Une tige qui ondule d'un bout à l'autre, une volute dans chaque creux et ses feuilles.
      const de = seedStream(graine), n = max(1, round(w / (0.95 * h))), pas = w / n, r = min(pas * 0.42, h * 0.34), bois = 0x8f6a40;
      const tige = Array.from({ length: 8 * n + 1 }, (_, i): PointDeBati => [x + (w - 0.06) * (i / (8 * n) - 0.5), y + 0.36 * h * cos((i * PI) / 8), z + 0.05]);
      brin(tige, () => 0.07, 0.07, 'oak', patine(bois, 0.82));
      const feuille = (cx: number, cy: number, a: number, l: number, teinte: number) => {
        const bout = (k: number, s: number): Coin => [k * l * cos(a) - s * 0.24 * l * sin(a), k * l * sin(a) + s * 0.24 * l * cos(a)], cote = (c: Coin): PointDeBati => [cx + c[0], cy + c[1], z + 0.06];
        const nervure: PointDeBati[] = [[cx, cy, z + 0.1], [cx + 0.5 * l * cos(a), cy + 0.5 * l * sin(a), z + 0.13], cote(bout(1, 0))];
        face('oak', teinte, [nervure[0], cote(bout(0.45, -1)), nervure[2], nervure[1]], 0.2, 0.1);
        face('oak', patine(teinte, 0.86), [nervure[0], nervure[1], nervure[2], cote(bout(0.45, 1))], 0.2, 0.1);
      };
      for (let k = 0; k < n; k++) {
        const s = k % 2 ? 1 : -1, cx = x + pas * (k + 0.5 - n / 2), cy = y + s * 0.08 * h, a0 = (s * PI) / 2;
        brin(Array.from({ length: 15 }, (_, i): PointDeBati => { const a = a0 - (s * i * PI) / 5, q = r * (1 - i / 17); return [cx + q * cos(a), cy + q * sin(a), z + 0.06]; }), (i) => 0.075 - 0.0025 * i, 0.09, 'oak', bois);
        for (let i = 0; i < 5; i++) { const a = a0 + s * (0.6 + i * 1.15), l = r * (0.42 + 0.14 * de()); feuille(cx + 0.72 * r * cos(a), cy + 0.72 * r * sin(a), a - s * 0.7, l, patine(bois, 0.95 + 0.2 * de())); }
      }
    },
    lys({ x, y, z, w, h }) {
      // Une planche entre deux baguettes, une fleur de lys en relief à chaque pas.
      const bois = 0x805034, clair = 0xc9a878, n = max(1, round(w / (1.05 * h))), pas = w / n, k = 0.36 * h;
      box(x, y, z + 0.04, w, h, 0.08, 'worn', bois);
      for (const s of [-1, 1]) box(x, y + s * h * 0.46, z + 0.07, w, h * 0.13, 0.14, 'oak', patine(bois, 0.75));
      const relief = (contour: readonly Coin[], cx: number, avance: number) => {
        const pts = contour.map(([u, v]): PointDeBati => [cx + u * k, y + v * k, z + 0.08 + avance]);
        for (const tri of trianglesDeLaFace(pts)) face('oak', clair, tri.map((i) => pts[i]), 0.1, 0.1);
        pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length]; face('oak', patine(clair, 0.7), [[p[0], p[1], z + 0.08], [q[0], q[1], z + 0.08], q, p], 0.1, 0.03); });
      };
      for (let i = 0; i < n; i++) {
        const cx = x - w / 2 + (i + 0.5) * pas;
        relief([[0, 1], [-0.2, 0.55], [-0.1, -0.15], [0.1, -0.15], [0.2, 0.55]], cx, 0.035);
        for (const s of [-1, 1]) {
          const petale: Coin[] = [[0.1, -0.14], [0.36, -0.14], [0.48, 0.12], [0.62, -0.02], [0.82, 0.16], [0.7, 0.44], [0.46, 0.46], [0.24, 0.2]];
          relief(s > 0 ? petale : petale.map(([u, v]): Coin => [-u, v]).reverse(), cx, 0.025);
        }
        relief([[-0.42, -0.3], [0.42, -0.3], [0.42, -0.15], [-0.42, -0.15]], cx, 0.045);
        relief([[0, -0.95], [0.3, -0.52], [0.08, -0.3], [-0.08, -0.3], [-0.3, -0.52]], cx, 0.03);
      }
    },
    tronc({ x, y, z, w, h, graine }) {
      // Un demi-fût engagé dans le mur : la patte évasée, le fût cannelé d'un ruban, la couronne de feuilles.
      const de = seedStream(graine), bois = 0x7d5b38, bas = y - h / 2, r = w * 0.36, n = 10, anneaux = 13;
      const rayon = (v: number) => r * (1 + 0.36 * max(0, 1 - v / 0.12) ** 2 + 0.34 * max(0, (v - 0.86) / 0.14));
      const p = (k: number, i: number): PointDeBati => { const v = k / anneaux, a = (PI * i) / n, q = rayon(v) * (i % 2 ? 0.93 : 1.03); return [x + q * cos(a), bas + h * v, z + 0.92 * q * sin(a)]; };
      for (let k = 0; k < anneaux; k++) for (let i = 0; i < n; i++)
        face('oak', patine(bois, (i % 2 ? 0.86 : 1) * (0.94 + 0.1 * de())), [p(k, i + 1), p(k, i), p(k + 1, i), p(k + 1, i + 1)], w / n, h / anneaux);
      face('oak', bois, [...Array.from({ length: n + 1 }, (_, i) => p(anneaux, i))].reverse(), 0.4, 0.4);
      const ruban = (t: number): PointDeBati => { const a = PI * (0.5 - 0.42 * cos(t * PI * 5)), v = 0.14 + 0.7 * t, q = rayon(v) * 1.05; return [x + q * cos(a), bas + h * v, z + 0.92 * q * sin(a)]; };
      for (let i = 0; i < 40; i++) rod(ruban(i / 40), ruban((i + 1) / 40), 0.055, 0.05, patine(bois, 1.25), 'oak');
      for (let i = 0; i <= 6; i++) {
        const a = (PI * (i + 0.5)) / 7, q = rayon(0.9), l = 0.09 * h, au = (k: number, e: number, d = 0): PointDeBati => [x + (q + e) * cos(a + d), bas + h * 0.86 + k * l, z + 0.92 * (q + e) * sin(a + d)];
        face('oak', patine(bois, 1.3), [au(0, 0.02), au(0.55, 0.06, -0.2), au(1, 0.05), au(0.55, 0.06, 0.2)].reverse(), 0.2, 0.2);
      }
    },
    guirlande({ x, y, z, w, h, graine }) {
      // Une corde qui pend entre deux clous, et ses bouquets la tête en bas.
      const de = seedStream(graine), haut = y + h / 2 - 0.05, fleche = min(0.3 * h, 0.12 * w), n = max(3, round(w / 0.24));
      const au = (t: number): PointDeBati => [x + (w - 0.12) * (t - 0.5), haut - 4 * fleche * t * (1 - t), z + 0.07];
      brin(Array.from({ length: 9 }, (_, i) => au(i / 8)), () => 0.03, 0.03, 'worn', 0xa58c62);
      for (const t of [0, 1]) box(au(t)[0], au(t)[1], z + 0.05, 0.05, 0.05, 0.12, 'iron', FER);
      for (let k = 0; k < n; k++) {
        const [u, v] = au((k + 0.5) / n), l = min(0.42, h - fleche - 0.1) * (0.7 + 0.3 * de()), a = min(0.11, (0.42 * w) / n), herbe = [0x6f7f45, 0x5c6b3a, 0x82884f][Math.floor(3 * de())], fleur = [0x8d5f9c, 0xc9a23e, 0xb0483f, 0xd8cfb8][Math.floor(4 * de())];
        const q = (i: number, k2: number): PointDeBati => { const b = (PI * i) / 5, m = [0.025, 0.7 * a, a, 0.55 * a][k2]; return [u + m * cos(b), v - l * [0.02, 0.45, 0.8, 1][k2], z + 0.06 + m * sin(b)]; };
        for (let j = 0; j < 3; j++) for (let i = 0; i < 5; i++) face('lime', patine(j === 2 ? fleur : j && i % 2 ? fleur : herbe, 0.8 + 0.35 * de()), [q(i, j + 1), q(i, j), q(i + 1, j), q(i + 1, j + 1)].reverse(), 0.1, 0.1);
      }
    },
    ailes({ x, y, z, w, h, graine }) {
      // Quatre ailes de toile rapiécée, sur un arbre que deux jambes de force portent au mur.
      const de = seedStream(graine), bois = 0x5d4632, R = min(w, h) / 2, bout = z + min(1.6, 0.5 + R / 2), depart = PI * 0.5 * de();
      rod([x, y, z], [x, y, bout + 0.12], 0.05 + 0.05 * R, 0.05 + 0.05 * R, bois, 'oak');
      box(x, y, z + 0.05, 0.3 * R + 0.1, 0.9 * R, 0.1, 'oak', 0x4a3728);
      for (const s of [-1, 1]) rod([x + s * 0.4 * R, y - 0.75 * R, z + 0.06], [x, y - 0.04, z + (bout - z) * 0.7], 0.04 + 0.03 * R, 0.04 + 0.03 * R, bois, 'oak');
      for (let k = 0; k < 4; k++) {
        const a = depart + (k * PI) / 2, au = (r: number, o: number, e = 0): PointDeBati => [x + r * cos(a) - o * sin(a), y + r * sin(a) + o * cos(a), bout + e];
        const long = R * (0.86 + 0.12 * de()), large = 0.3 * R, epais = 0.02 + 0.02 * R, barreaux = 6;
        rod(au(0, 0), au(long, 0), epais * 1.8, epais * 1.8, bois, 'oak');
        rod(au(0.2 * R, large), au(long, large), epais, epais, bois, 'oak');
        for (let i = 0; i <= barreaux; i++) rod(au(0.2 * R + ((long - 0.2 * R) * i) / barreaux, 0), au(0.2 * R + ((long - 0.2 * R) * i) / barreaux, large), epais, epais, bois, 'oak');
        for (let i = 0; i < barreaux; i++) {
          if (de() < 0.22) continue;
          const [r0, r1] = [i, i + 1].map((j) => 0.2 * R + ((long - 0.2 * R) * j) / barreaux), bas = large * (de() < 0.3 ? 0.35 + 0.4 * de() : 0.97);
          const toile = [au(r0, 0.02 * R, epais), au(r1, 0.02 * R, epais), au(r1, bas, epais), au(r0, large * 0.97, epais)], ton = patine(LIN, 0.75 + 0.4 * de());
          face('lime', ton, toile, 0.5, 0.4);
          face('lime', patine(ton, 0.8), [...toile].reverse(), 0.5, 0.4);
        }
      }
    },
    voile({ x, y, z, w, h, graine }) {
      // Une vergue plantée au mur, haubanée, et sa voile déchirée qui pend dessous.
      const de = seedStream(graine), bois = 0x5d4632, haut = y + h / 2 - 0.12, n = max(4, round(w / 0.45));
      rod([x, haut, z], [x, haut + 0.1, z + w], 0.13, 0.13, bois, 'oak');
      box(x, haut, z + 0.05, 0.3, 0.42, 0.1, 'oak', 0x4a3728);
      rod([x, haut - min(0.8, 0.4 * h), z + 0.06], [x, haut, z + 0.45 * w], 0.09, 0.09, bois, 'oak');
      const lisiere = Array.from({ length: n + 1 }, () => 0.62 + 0.36 * de()), au = (i: number, v: number): PointDeBati => {
        const chute = (h - 0.2) * lisiere[i] * v;
        return [x + 0.09 * sin(i * 1.7 + graine) * v + 0.1 * sin(PI * v), haut - 0.05 - chute, z + 0.18 * w + (0.8 * w * i) / n];
      };
      for (let i = 0; i <= n; i += 2) rod([x, haut + 0.05, au(i, 0)[2]], au(i, 0.02), 0.035, 0.16, 0xa58c62, 'worn');
      for (let i = 0; i < n; i++) for (const [b, t] of [[1, 0.5], [0.5, 0]]) {
        const pan = [au(i, b), au(i + 1, b), au(i + 1, t), au(i, t)], ton = patine(LIN, 0.85 + 0.25 * de());
        face('lime', ton, pan, w / n / 1.4, h / 2.8);
        face('lime', patine(ton, 0.78), [...pan].reverse(), w / n / 1.4, h / 2.8);
      }
    },
    corne({ x, y, z, w, h }) {
      // Elle sort du mur, courbe et monte, couchée sur deux potences.
      const e = min(w / 5.3, h / 19), bouche = y - h / 2 + 9.7 * e, bois = 0x66412c, N = 16, A = ANNEAUX_DE_LA_CORNE;
      const point = (i: number, k: number, dr = 0, avance = 0): PointDeBati => {
        const [d, v, r] = A[i], [d1, v1] = A[min(i + 1, A.length - 1)], [d0, v0] = A[max(i - 1, 0)];
        const t = Math.atan2(v1 - v0, d1 - d0), b = (k * 2 * PI) / N, l = (r + dr) * cos(b);
        return [x + (r + dr) * sin(b) * e, bouche + (v + cos(t) * l + avance * sin(t)) * e, z + 0.5 * e + (d - sin(t) * l + avance * cos(t)) * e];
      };
      for (let i = 1; i < A.length; i++) for (let k = 0; k < N; k++) {
        const cercle = i === A.length - 1 ? 0xe0ac67 : 0x52382c;
        face('iron', i % 2 ? 0x996643 : 0x824e35, [point(i - 1, k), point(i - 1, k + 1), point(i, k + 1), point(i, k)]);
        face('iron', 0x251d1b, [point(i, k, -0.17), point(i, k + 1, -0.17), point(i - 1, k + 1, -0.17), point(i - 1, k, -0.17)]);
        face('iron', cercle, [point(i, k, 0.17, -0.2), point(i, k + 1, 0.17, -0.2), point(i, k + 1, 0.17, 0.1), point(i, k, 0.17, 0.1)]);
        face('iron', cercle, [point(i, k, 0.17, 0.1), point(i, k + 1, 0.17, 0.1), point(i, k + 1, -0.17, 0.11), point(i, k, -0.17, 0.11)]);
      }
      for (const s of [-1, 1]) {
        const u = x + s * 1.45 * e;
        rod([u, bouche - 9.4 * e, z], [u, bouche - 0.4 * e, z + 8 * e], 0.38 * e, 0.45 * e, bois, 'oak');
        rod([u, bouche - 2.5 * e, z], [u, bouche - 2.5 * e, z + 8 * e], 0.38 * e, 0.45 * e, bois, 'oak');
        rod([u, bouche - 2.6 * e, z + 7.9 * e], [u, bouche + 1.8 * e, z + 7.9 * e], 0.34 * e, 0.46 * e, bois, 'oak');
      }
      box(x, bouche - 0.15 * e, z + 7.9 * e, 3.7 * e, 0.43 * e, 0.54 * e, 'oak', patine(bois, 0.6));
    },
  };
  /** Un bois rond d'un bout à l'autre, de rayon `r` au pied et `s` à la tête. */
  function rondin(a: PointDeBati, b: PointDeBati, r: number, s: number, teinte: number, mat: string) {
    const PANS = 12, axe = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], long = Math.hypot(...axe), [ux, uy, uz] = axe.map((c) => c / long), plat = Math.hypot(ux, uz);
    const [vx, vz] = plat < 1e-3 ? [1, 0] : [-uz / plat, ux / plat], [wx, wy, wz] = [uy * vz, uz * vx - ux * vz, -uy * vx];
    const p = (c: PointDeBati, R: number, k: number): PointDeBati => {
      const t = (2 * PI * (k % PANS)) / PANS, [i, j] = [R * cos(t), R * sin(t)];
      return [c[0] + vx * i + wx * j, c[1] + wy * j, c[2] + vz * i + wz * j];
    };
    for (let k = 0; k < PANS; k++) face(mat, teinte, [p(a, r, k), p(a, r, k + 1), p(b, s, k + 1), p(b, s, k)], (2 * PI * r * 0.71) / PANS, long * 0.71);
    face(mat, teinte, Array.from({ length: PANS }, (_, k) => p(a, r, PANS - k)), r, r);
    face(mat, teinte, Array.from({ length: PANS }, (_, k) => p(b, s, k)), s, s);
  }
  /** Un étai du sol au mur, à `hauteurM` d'appui et à `portee` devant : sa semelle, son bois et la planche qu'il épaule ; son pied
   *  écarté de `glissement` le long du mur, c'est un tronc cerclé couché en travers de la façade. */
  function etai({ x, z, hauteurM: hauteur, portee, glissement }: { x: number; z: number; hauteurM: number; portee: number; glissement?: number }) {
    if (glissement) {
      const tronc = 0x54412f, tete: PointDeBati = [x, hauteur, z + 0.22], pied: PointDeBati = [x + glissement, 0, z + portee];
      const au = (t: number, dy = 0): PointDeBati => [pied[0] + (tete[0] - pied[0]) * t, pied[1] + (tete[1] - pied[1]) * t + dy, pied[2] + (tete[2] - pied[2]) * t];
      rondin(au(-0.03), au(0.56), 0.215, 0.195, tronc, 'worn');
      rondin(au(0.5, 0.03), au(1.05, 0.02), 0.19, 0.165, patine(tronc, 0.82), 'worn');
      for (const t of [0.51, 0.545, 0.2, 0.86]) rondin(au(t - 0.008), au(t + 0.008), 0.226, 0.226, FER, 'iron');
      rod(au(0.72, 0.1), [au(0.72)[0], au(0.72)[1] + 0.25, z], 0.17, 0.17, patine(tronc, 0.75), 'oak');
      box(pied[0], 0.08, pied[2], 0.75, 0.16, 0.55, 'oak', 0x3f3126);
      box(tete[0], hauteur, z + 0.05, 0.55, 1.1, 0.1, 'oak', 0x3f3126);
      return;
    }
    const bois = 0x6b5138, gros = min(0.42, 0.22 * max(1, hauteur / 5));
    box(x, 0.06, z + portee, gros + 0.2, 0.12, gros + 0.28, 'oak', 0x4a3728);
    rod([x, 0.1, z + portee], [x, hauteur, z + 0.1], gros, gros, bois, 'oak');
    box(x, hauteur, z + 0.05, 0.3, 0.9, 0.1, 'oak', 0x543f2c);
    rod([x, 0.14, z + portee * 0.92], [x, hauteur * 0.42, z + 0.08], 0.15, 0.15, bois, 'oak');
    box(x, hauteur * 0.42, z + 0.04, 0.24, 0.5, 0.08, 'oak', 0x543f2c);
  }
  /** Un logis accroché au mur où l'on entre par l'étage, son plancher en `y`, sur ses jambes de force : un pan de bois de travers, garni d'`enduit`, ou de planches à défaut. */
  function cabane({ x, y, z, w, h, d, graine, enduit }: Place & { d: number; enduit?: number }) {
    const de = seedStream(graine), noir = 0x5a4632, bois = () => patine(noir, 0.7 + 0.5 * de()), n = max(2, round(w / 0.95)), fenetre = Math.floor(n * de());
    const [gite, creve] = [0.05 * (de() - 0.5) * w, 0.12 * (de() - 0.5)], avant = z + d, linteau = h * 0.84, appui = h * 0.46, lisse = h * 0.46;
    /** Le point du devant à `u` du centre et `v` du plancher, qui penche et s'affaisse. */
    const au = (u: number, v: number, saillie = 0): PointDeBati => [x + u + creve * (v / h), y + v + (gite * u) / w, avant + saillie + 0.05 * (v / h)];
    const cote = (s: number, v: number, w1: number, saillie = 0): PointDeBati => { const [a, b, c] = au((s * w) / 2, v); return [a + s * saillie, b, z + (c - z) * w1]; };
    const garnir = (pts: PointDeBati[], l: number, m: number) => {
      if (enduit !== undefined) return face('torchis', patine(enduit, 0.9 + 0.1 * de()), pts, l / 2.8, m / 2.8);
      const lames = max(2, round(l / 0.21));
      for (let k = 0; k < lames; k++) {
        const [a, b] = [k / lames, (k + 0.94) / lames], entre = (p: PointDeBati, q: PointDeBati, s: number) => p.map((c, i) => c + (q[i] - c) * s) as PointDeBati;
        face('worn', patine(PLANCHE, 0.6 + 0.5 * de()), [entre(pts[0], pts[1], a), entre(pts[0], pts[1], b), entre(pts[3], pts[2], b), entre(pts[3], pts[2], a)], l / lames / 1.4, m / 2.8);
      }
    };
    box(x, y - 0.06, z + d / 2, w + 0.1, 0.12, d + 0.06, 'oak', bois());
    dessous(x, y - 0.12, z + d / 2, w + 0.1, d + 0.06, noir);
    // Les solives passent devant le plancher ; les jambes de force les portent.
    for (let k = 0; k <= 2 * n; k++) { const u = (w - 0.2) * (k / (2 * n) - 0.5); rod([x + u, y - 0.2, z], [x + u + 0.05 * (de() - 0.5), y - 0.2, avant + 0.14 + 0.12 * de()], 0.13, 0.13, bois(), 'oak'); }
    for (const s of [-1, 1]) rod([x + s * (w / 2 - 0.1), y - 0.95 * d, z + 0.05], [x + s * (w / 2 - 0.1), y - 0.2, z + d * 0.92], 0.16, 0.16, bois(), 'oak');
    for (let k = 0; k < n; k++) {
      const [a, b] = [w * (k / n - 0.5), w * ((k + 1) / n - 0.5)], l = b - a, pan = (bas: number, haut: number) => garnir([au(a, bas), au(b, bas), au(b, haut), au(a, haut)], l, haut - bas);
      if (k !== fenetre) {
        pan(0, h);
        const s = k < fenetre ? 1 : -1, [p, q] = s > 0 ? [a, b] : [b, a];
        rod(au(p, 0.05, 0.03), au(q, h * (0.7 + 0.2 * de()), 0.03), 0.13, 0.07, bois(), 'oak');
        continue;
      }
      pan(0, appui);
      pan(linteau, h);
      face('lattice', 0xffcb88, [au(a, appui, -0.03), au(b, appui, -0.03), au(b, linteau, -0.03), au(a, linteau, -0.03)]);
      rod(au(a, appui - 0.02, -0.13), au(b, appui - 0.02, -0.13), 0.03, 0.2, bois(), 'worn');
      const [p, q, c] = au((a + b) / 2, appui, -0.05);
      chandelle(p, q, c);
      for (let m = 1; m < 4; m++) rod(au(a + (l * m) / 4, appui, 0.01), au(a + (l * m) / 4, linteau, 0.01), 0.03, 0.03, FER, 'iron');
      for (let m = 1; m < 3; m++) { const v = appui + ((linteau - appui) * m) / 3; rod(au(a, v, 0.01), au(b, v, 0.01), 0.03, 0.03, FER, 'iron'); }
      for (const v of [appui, linteau]) rod(au(a - 0.06, v, 0.05), au(b + 0.06, v, 0.05), 0.12, 0.13, bois(), 'oak');
    }
    for (let k = 0; k <= n; k++) { const u = w * (k / n - 0.5), gros = k % n ? 0.13 : 0.18; rod(au(u, -0.06, 0.03), au(u + 0.05 * (de() - 0.5), h, 0.03), gros, gros, bois(), 'oak'); }
    for (const [v, gros] of [[0.02, 0.2], [lisse, 0.12], [h - 0.04, 0.18]]) rod(au(-w / 2 - 0.08, v, 0.04), au(w / 2 + 0.08, v, 0.04), gros, 0.14, bois(), 'oak');
    for (const s of [-1, 1]) {
      const pts = [cote(s, 0, 0), cote(s, 0, 1), cote(s, h, 1), cote(s, h, 0)];
      garnir(s > 0 ? [pts[1], pts[0], pts[3], pts[2]] : pts, d, h);
      for (const v of [0.02, lisse, h - 0.04]) rod(cote(s, v, 0, 0.03), cote(s, v, 1, 0.03), 0.14, 0.12, bois(), 'oak');
      rod(cote(s, 0.05, 1, 0.03), cote(s, lisse, 0.1, 0.03), 0.12, 0.06, bois(), 'oak');
    }
    bardeaux(x, y + h + 0.55 * d, z, w + 0.5, 0.55 * d + 0.12, d + 0.35, graine);
    for (const s of [-1, 1]) aplatDeCote(x + (s * w) / 2, y + h, z, d, 0.55 * d, s);
  }
  /** Le triangle de planches entre le mur d'une cabane et son toit. */
  const aplatDeCote = (x: number, y: number, z: number, d: number, montee: number, s: number) => {
    const t: PointDeBati[] = [[x, y, z], [x, y, z + d], [x, y + montee, z]];
    face('worn', patine(PLANCHE, 0.85), s < 0 ? t : t.reverse(), d / 2, montee / 2);
  };
  /** Ce qui traverse la rue d'un mur à celui d'en face, à `portee` : une poutre et ses semelles, une corde, ou une corde à linge. */
  function traverse({ modele, x, y, z, portee, graine }: { modele: ModeleDeTraverse; x: number; y: number; z: number; portee: number; graine: number }) {
    const de = seedStream(graine);
    if (modele === 'poutre') {
      const bois = 0x5d4632, gros = 0.24 + 0.1 * de(), bout = y + 0.7 * (de() - 0.4);
      rod([x, y, z], [x, bout, z + portee], gros, gros, bois, 'oak');
      for (const [d, v] of [[z + 0.05, y], [z + portee - 0.05, bout]]) box(x, v, d, 0.34, 0.75, 0.1, 'oak', 0x4a3728);
      return;
    }
    const fleche = 0.05 * portee + 0.12, n = max(6, round(portee / 0.4)), chanvre = 0xa58c62;
    const au = (t: number): PointDeBati => [x, y - 4 * fleche * t * (1 - t), z + portee * t];
    for (let i = 0; i < n; i++) rod(au(i / n), au((i + 1) / n), 0.03, 0.03, chanvre, 'worn');
    for (const t of [0, 1]) box(x, y, z + portee * t, 0.08, 0.08, 0.12, 'iron', FER);
    if (modele !== 'linge') return;
    for (let d = 0.35 + 0.3 * de(); d < portee - 0.7;) {
      const l = min(0.45 + 0.6 * de(), portee - d - 0.1);
      loque({ a: au(d / portee), b: au((d + l) / portee), chute: 0.55 + 0.75 * de(), teinte: LINGES[Math.floor(LINGES.length * de())], graine: hash32('linge', graine, round(d * 100)) });
      d += l + 0.12 + 0.35 * de();
    }
  }
  return { cabane, traverse, applique: (modele: ModeleDApplique, p: Place & OuvrageDePierre) => MODELES[modele](p), etai };
}
