/**
 * Ce que les façades du Reikland portent d'usé ou de cloué, au repère d'un côté, la rue en +z : ancres de fer, crânes,
 * barreaux, planches condamnant une ouverture, vitres brisées, toiles déchirées, cordages, lierre, enduit tombé, fissures, potences de levage,
 * volutes et piliers sculptés, guirlandes d'herbes, ailes de moulin et voiles de récupération, et la grande corne d'alarme d'une tour (`beffroi.js` du POC) ;
 * les étais qui épaulent un mur, et les cabanes qui s'y accrochent. MyEdO/game#7652
 */
import type { ModeleDApplique, ModeleDeTraverse } from '../../../data/schemas/grammaire/bati';
import { seedStream } from '../../../lib/hash';
import { BRIS, patine, trianglesDeLaFace, type AtelierDeBati, type PointDeBati } from './atelier';
import { poseDesBardeaux } from './garnitures';
import { tailleDePierre, type OuvrageDePierre, type PlaceAuMur } from './pierreDeTaille';

const { PI, sin, cos, max, min, round } = Math;
/** Les anneaux de la grande corne, de l'embouchure au pavillon, au seizième de sa longueur : avancée, montée et rayon. */
const ANNEAUX_DE_LA_CORNE = [[0, 0, 0.51], [2.3, -0.5, 0.76], [4.1, -0.57, 0.93], [5.62, 0.01, 1.07], [7.77, 1.46, 1.29], [10.81, 3.62, 1.54], [14, 5.92, 1.92], [15.97, 7.3, 2.42]] as const;
/** Du nu d'une fenêtre jusque devant son verre (m). */
const VERRE_M = 0.16;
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

  const bardeaux = poseDesBardeaux(atelier);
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
    ancre({ x, y, z, w, h, graine }) {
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
      const creux = (u: number, v: number, a: number, b: number, d = 0.56) => aplat('flat', NUIT, Array.from({ length: 6 }, (_, i): Coin => [a * cos((i * PI) / 3), b * sin((i * PI) / 3)]), x + u * large, bas + v * h, z + haut * d, 1);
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
        aplat('flat', NUIT, [[-0.13 * large, -0.05 * h], [0.13 * large, -0.05 * h], [0, 0.06 * h]], x, bas + 0.36 * h, z + haut * 0.55, 1);
        for (let i = -2; i <= 2; i++) box(x + i * large * 0.13, bas + 0.19 * h, z + haut * 0.46, large * 0.02, 0.12 * h, 0.02, 'flat', NUIT);
      }
      rod([x, bas + 0.86 * h, z], [x, bas + 0.95 * h, z + haut * 0.62], 0.035, 0.035, FER, 'iron');
    },
    barreaux({ x, y, z, w, h }) {
      const n = max(2, round(w / 0.17));
      for (let i = 0; i < n; i++) box(x + w * ((i + 0.5) / n - 0.5), y, z + 0.16, 0.03, h, 0.03, 'iron', FER);
      for (const s of [-1, 1]) {
        box(x, y + s * h * 0.34, z + 0.16, w + 0.12, 0.05, 0.045, 'iron', FER);
        for (const c of [-1, 1]) box(x + c * (w / 2 + 0.04), y + s * h * 0.34, z + 0.08, 0.05, 0.05, 0.18, 'iron', FER);
      }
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
      const de = seedStream(graine), n = max(5, round(w / 0.16)), teinte = [LIN, 0x7c4a3c, 0x59695f, 0x8b7a4c][graine % 4], haut = y + h / 2;
      rod([x - w / 2 - 0.12, haut + 0.02, z + 0.2], [x + w / 2 + 0.12, haut - 0.03, z + 0.2], 0.06, 0.06, 0x5d4632, 'worn');
      for (const s of [-1, 1]) rod([x + s * w * 0.44, haut - 0.02, z], [x + s * w * 0.44, haut - 0.02, z + 0.24], 0.05, 0.05, FER, 'iron');
      const chute = Array.from({ length: n + 1 }, (_, i) => h * (0.45 + 0.55 * de()) * (i === round(n * 0.4) ? 0.35 : 1));
      const p = (i: number, k: number): PointDeBati => [x + w * (i / n - 0.5), haut - chute[i] * k, z + 0.2 + 0.05 * sin(i * 1.9 + graine) * k];
      for (let i = 0; i < n; i++) for (const k of [0, 0.5]) {
        const pan = [p(i, k + 0.5), p(i + 1, k + 0.5), p(i + 1, k), p(i, k)];
        face('lime', patine(teinte, 0.8 + 0.25 * sin(i * 1.9)), pan, w / n / 2, h / 4);
        face('lime', patine(teinte, 0.6), [...pan].reverse(), w / n / 2, h / 4);
      }
    },
    lierre({ x, y, z, w, h, graine }) {
      const de = seedStream(graine), n = max(3, round(w * h / 0.55));
      for (let i = 0; i < n; i++) {
        const v = (i + 0.5) / n, du = (de() - 0.5) * (1 - 0.55 * v) * w, a = 0.34 + 0.3 * de(), b = a * 0.9;
        const tenu = (d: number, demi: number, rayon: number) => { const jeu = max(0, demi + 0.34 - rayon); return max(-jeu, min(jeu, d)); };
        aplat('ivy', patine(0xe2c893, 0.72 + 0.4 * de()), tache(8, a, b, de), x + tenu(du, w / 2, a), y + tenu((v - 0.5) * h, h / 2, b), z + 0.05 + 0.05 * de(), 2.4, [0.42 + 0.16 * de(), 0.38 + 0.2 * de()]);
      }
    },
    breche({ x, y, z, w, h, graine }) {
      const de = seedStream(graine), bord = tache(11, w / 2, h / 2, de);
      aplat('mortar', 0x6d5f4f, bord.map(([u, v]) => [u * 1.12, v * 1.1]), x, y, z + 0.018, 2.4);
      aplat('brick', patine(0xb98566, 0.85 + 0.25 * de()), bord, x, y, z + 0.026, 1.5);
    },
    fissure({ x, y, z, w, h, graine }) {
      const de = seedStream(graine), n = max(4, round(h / 0.28));
      const axe = Array.from({ length: n + 1 }, (_, i): Coin => [w * (i / n - 0.5) + 0.22 * w * (de() - 0.5), h * (0.5 - i / n)]);
      for (let i = 0; i < n; i++) {
        const [a, b] = [axe[i], axe[i + 1]], e0 = 0.022 * sin((PI * (i + 0.25)) / (n + 0.5)), e1 = 0.022 * sin((PI * (i + 1.25)) / (n + 0.5));
        aplat('flat', 0x2a211b, [[a[0] - e0, a[1]], [b[0] - e1, b[1]], [b[0] + e1, b[1]], [a[0] + e0, a[1]]], x, y, z + 0.022, 1);
      }
    },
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
  /** Un étai du sol au mur, à `hauteurM` d'appui et à `portee` devant : sa semelle, son bois et la planche qu'il épaule. */
  function etai({ x, z, hauteurM: hauteur, portee }: { x: number; z: number; hauteurM: number; portee: number }) {
    const bois = 0x6b5138, gros = min(0.42, 0.22 * max(1, hauteur / 5));
    box(x, 0.06, z + portee, gros + 0.2, 0.12, gros + 0.28, 'oak', 0x4a3728);
    rod([x, 0.1, z + portee], [x, hauteur, z + 0.1], gros, gros, bois, 'oak');
    box(x, hauteur, z + 0.05, 0.3, 0.9, 0.1, 'oak', 0x543f2c);
    rod([x, 0.14, z + portee * 0.92], [x, hauteur * 0.42, z + 0.08], 0.15, 0.15, bois, 'oak');
    box(x, hauteur * 0.42, z + 0.04, 0.24, 0.5, 0.08, 'oak', 0x543f2c);
  }
  /** Une cabane de planches accrochée au mur, son plancher en `y`, sur ses jambes de force. */
  function cabane({ x, y, z, w, h, d, graine }: Place & { d: number }) {
    const de = seedStream(graine), n = max(4, round(w / 0.24)), bois = 0x5d4632;
    box(x, y - 0.06, z + d / 2, w + 0.14, 0.12, d + 0.1, 'oak', bois);
    dessous(x, y - 0.12, z + d / 2, w + 0.14, d + 0.1, bois);
    for (const s of [-1, 1]) {
      rod([x + s * (w / 2 - 0.1), y - 0.95 * d, z + 0.05], [x + s * (w / 2 - 0.1), y - 0.1, z + d * 0.92], 0.14, 0.14, bois, 'oak');
      box(x + s * (w / 2), y + h / 2, z + d, 0.12, h, 0.12, 'oak', bois);
      const m = max(2, round(d / 0.24));
      for (let i = 0; i < m; i++) box(x + s * w / 2, y + h / 2, z + (d * (i + 0.5)) / m, 0.05, h, d / m - 0.01, 'worn', patine(PLANCHE, 0.7 + 0.4 * de()));
    }
    const baie = w * 0.22, bas = h * 0.42, haut = h * 0.8;
    for (let i = 0; i < n; i++) {
      const u = w * ((i + 0.5) / n - 0.5), ton = patine(PLANCHE, 0.7 + 0.4 * de());
      const parts: Coin[] = Math.abs(u) < baie ? [[0, bas], [haut, h]] : [[0, h - 0.06 * de()]];
      for (const [b, t] of parts) box(x + u, y + (b + t) / 2, z + d, w / n - 0.012, t - b, 0.05, 'worn', ton);
    }
    for (const v of [bas, haut]) box(x, y + v, z + d + 0.04, baie * 2 + 0.24, 0.08, 0.09, 'oak', bois);
    box(x, y + (bas + haut) / 2, z + d + 0.02, 0.05, haut - bas, 0.05, 'oak', bois);
    bardeaux(x, y + h + 0.55 * d, z, w + 0.36, 0.55 * d + 0.08, d + 0.25, graine);
    for (const s of [-1, 1]) aplatDeCote(x + s * w / 2, y + h, z, d, 0.55 * d, s);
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
      const bois = 0x5d4632;
      rod([x, y, z], [x, y + 0.12, z + portee], 0.22, 0.22, bois, 'oak');
      for (const [d, v] of [[z + 0.05, y], [z + portee - 0.05, y + 0.12]]) box(x, v, d, 0.34, 0.75, 0.1, 'oak', 0x4a3728);
      return;
    }
    const fleche = 0.05 * portee + 0.12, n = max(6, round(portee / 0.4)), chanvre = 0xa58c62;
    const au = (t: number): PointDeBati => [x, y - 4 * fleche * t * (1 - t), z + portee * t];
    for (let i = 0; i < n; i++) rod(au(i / n), au((i + 1) / n), 0.03, 0.03, chanvre, 'worn');
    for (const t of [0, 1]) box(x, y, z + portee * t, 0.08, 0.08, 0.12, 'iron', FER);
    if (modele !== 'linge') return;
    for (let d = 0.35 + 0.3 * de(); d < portee - 0.7;) {
      const l = min(0.4 + 0.5 * de(), portee - d - 0.1), h = 0.5 + 0.55 * de(), teinte = [0xc9bda2, 0xb5a78a, 0x8a5b48, 0x66705f, 0xa89a80][Math.floor(5 * de())];
      const bord = (u: number, v: number): PointDeBati => { const [, haut, p] = au((d + l * u) / portee); return [x + 0.05 * sin(u * 5 + graine) * v, haut - h * v * (0.92 + 0.16 * de()), p]; };
      const pan = [bord(0, 1), bord(0.5, 1), bord(1, 1), bord(1, 0), bord(0.5, 0), bord(0, 0)], uv = pan.map(([, b, p]): Coin => [p / 1.4, b / 1.4]);
      face('lime', teinte, pan, 1, 1, 0, 0, uv);
      face('lime', patine(teinte, 0.75), [...pan].reverse(), 1, 1, 0, 0, [...uv].reverse());
      d += l + 0.12 + 0.35 * de();
    }
  }
  return { cabane, traverse, applique: (modele: ModeleDApplique, p: Place & OuvrageDePierre) => MODELES[modele](p), etai };
}
