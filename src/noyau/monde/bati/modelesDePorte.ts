/**
 * Les modèles de porte du bâti (`MODELES_DE_PORTE`, `data/schemas/grammaire/bati.ts`), posés au repère d'un côté, la rue en +z : un
 * dormant et ses marches, qui restent au mur, puis un battant et l'emblème qu'on y a peint, que `portesDuBati` fait pivoter. MyEdO/game#7142
 */
import { patine, type AtelierDeBati, type PointDeBati } from './atelier';
import { NB_PANS_CINTRE } from './charniere';
import type { ModeleDePorte } from '../../../data/schemas/grammaire/bati';
import { couleur } from './lot';
import type { Emprise, Verrou } from '../scene';

/** Une porte à poser : son seuil en (`x`, `z`), son passage en mètres, les couleurs de sa pierre et de son bois. */
export interface PorteAPoser { x: number; z: number; largeur: number; hauteur: number; pierre: number; bois: number; embleme?: string; verrous?: readonly Verrou[]; ouverteAuDepart?: boolean; tracee?: true }

/** L'ajout `porte` d'une emprise, prêt à poser. */
export const porteAPoser = ({ x, z, largeurM: largeur, hauteurM: hauteur, couleur: pierre, teinte, embleme, verrous, ouverteAuDepart }: Extract<NonNullable<Emprise['ajouts']>[number], { type: 'porteDeFacade' }>): PorteAPoser =>
  ({ x, z, largeur, hauteur, tracee: true, pierre: couleur(pierre), bois: couleur(teinte), ...(embleme && { embleme: embleme.id }), ...(verrous && { verrous }), ...(ouverteAuDepart && { ouverteAuDepart }) });

const FER = 0x55493e, ANNEAU = 0x6e5a45, OR = 0x8f6b3c, SOMBRE = 0x523726, SEUIL = 0xc6ac88, BRONZE = 0xa97a3c;
/** Le plan (m) du parement des planches devant le point de pose, et celui de leur âme. */
const PLANCHES_M = 0.102, AME_M = 0.097;
const COTES = [-1, 1];
const { sin, cos, PI } = Math;

type Trace = (p: PorteAPoser) => void;
interface Trait { dormant: Trace; battant: Trace }

/** La menuiserie que partagent une porte et un vantail de portail (`portail.ts`). */
export function menuiserieDeVantail(atelier: AtelierDeBati) {
  const { box, cyl, face, hoop, rod } = atelier;

  /** `n` planches jointives de `bas` à `hautA(u)`, `u` compté du milieu. */
  function planches({ x, z, largeur, bois }: PorteAPoser, n: number, bas: number, hautA: (u: number) => number, usees = 0) {
    const pas = largeur / n;
    for (let j = 0; j < n; j++) {
      const a = j * pas - largeur / 2 + 0.005, b = a + pas - 0.01, ton = patine(bois, 0.9 + (0.17 + usees) * sin(j * 31.7));
      const p = (u: number, y: number): PointDeBati => [x + u, y, z + PLANCHES_M];
      face('ash', ton, [p(a, bas), p(b, bas), p(b, hautA(b)), p(a, hautA(a))], pas * 0.86, 1.35);
    }
  }

  /** Une penture : sa barre du gond vers la rive libre, son œil, ses clous, et sa fourche. */
  function penture({ x, z, largeur }: PorteAPoser, y: number, { part = 0.8, clous = 5, metal = FER, fourche = true } = {}) {
    const r = largeur / 2, gauche = x - r, longueur = largeur * part;
    box(gauche + longueur / 2, y, z + 0.139, longueur, 0.084, 0.057, 'iron', metal);
    cyl(gauche + 0.051, y - 0.096, z + 0.178, 0.038, 0.203, 'iron', metal);
    for (let u = 0; u < clous; u++) box(gauche + 0.118 + (u * (longueur - 0.16)) / clous, y, z + 0.177, 0.032, 0.036, 0.023, 'iron', patine(metal, 0.7));
    if (fourche) for (const s of COTES) rod([gauche + longueur * 0.76, y, z + 0.146], [gauche + longueur + 0.03, y + 0.148 * s, z + 0.146], 0.045, 0.044, metal, 'iron');
  }

  function anneau({ x, z, largeur }: PorteAPoser, y = 1.19) {
    const u = x + largeur * 0.275;
    box(u, y, z + 0.143, 0.166, 0.286, 0.067, 'iron', FER);
    hoop(u, y - 0.063, z + 0.206, 0.08, ANNEAU, 0.011);
    box(u, y + 0.022, z + 0.19, 0.045, 0.05, 0.08, 'iron', ANNEAU);
  }

  /** Un loquet : sa plaque, sa poignée en étrier et son pouce. */
  function loquet({ x, z, largeur }: PorteAPoser, y = 1.08, metal = FER) {
    const u = x + largeur / 2 - 0.13;
    box(u, y, z + 0.12, 0.075, 0.27, 0.03, 'iron', metal);
    rod([u, y - 0.09, z + 0.14], [u, y - 0.06, z + 0.2], 0.026, 0.026, metal, 'iron');
    rod([u, y + 0.09, z + 0.14], [u, y + 0.06, z + 0.2], 0.026, 0.026, metal, 'iron');
    rod([u, y - 0.07, z + 0.2], [u, y + 0.07, z + 0.2], 0.03, 0.03, metal, 'iron');
    box(u, y + 0.12, z + 0.16, 0.05, 0.02, 0.07, 'iron', metal);
  }

  /** Un panneau de menuiserie en relief dans son cadre : quatre chanfreins et une table. */
  function table(x: number, y: number, z: number, w: number, h: number, ton: number) {
    const b = Math.min(0.055, w * 0.2, h * 0.2), q = (u: number, v: number, d: number): PointDeBati => [x + u, y + v, z + d];
    const W = w / 2, H = h / 2, dehors = [[-W, -H], [W, -H], [W, H], [-W, H]], dedans = [[b - W, b - H], [W - b, b - H], [W - b, H - b], [b - W, H - b]];
    dehors.forEach(([u, v], i) => {
      const j = (i + 1) % 4;
      face('ash', patine(ton, i === 2 ? 1.12 : i === 0 ? 0.78 : 0.92), [q(u, v, 0), q(dehors[j][0], dehors[j][1], 0), q(dedans[j][0], dedans[j][1], 0.026), q(dedans[i][0], dedans[i][1], 0.026)], 0.2, 0.08);
    });
    face('ash', ton, dedans.map(([u, v]) => q(u, v, 0.026)), w * 0.4, h * 0.4);
  }

  /** Le bâti d'un battant de menuiserie : montants et traverses aux cotes `traverses`, un meneau s'il a deux colonnes. */
  function chassis({ x, z, largeur, bois }: PorteAPoser, traverses: readonly number[], colonnes: number) {
    const w = 0.12, d = 0.072, bas = traverses[0], haut = traverses[traverses.length - 1];
    for (const s of COTES) box(x + s * (largeur - w) / 2, (bas + haut) / 2, z + 0.061, w, haut - bas, d, 'ash', bois);
    if (colonnes === 2) box(x, (bas + haut) / 2, z + 0.061, 0.09, haut - bas, d - 0.004, 'ash', patine(bois, 0.94));
    traverses.forEach((y, i) => box(x, i === 0 ? y + w / 2 : i === traverses.length - 1 ? y - w / 2 : y, z + 0.061, largeur - 2 * w, w, d - 0.002, 'ash', patine(bois, 1.05)));
  }

  /** Un prisme debout de profil `contour` au plan du mur, de `fond` à `devant`. */
  function bloc(contour: readonly (readonly [number, number])[], fond: number, devant: number, mat: string, ton: number) {
    const [[u0, y0]] = contour, MOTIF_M = 1.9;
    face(mat, ton, contour.map(([u, y]): PointDeBati => [u, y, devant]), 1, 1, 0, 0, contour.map(([u, y]) => [(u - u0) / MOTIF_M, (y - y0) / MOTIF_M]));
    contour.forEach(([u, y], i) => {
      const [v, h] = contour[(i + 1) % contour.length];
      face(mat, patine(ton, h > y ? 0.94 : 0.86), [[u, y, devant], [u, y, fond], [v, h, fond], [v, h, devant]], (devant - fond) / MOTIF_M, Math.hypot(v - u, h - y) / MOTIF_M);
    });
  }

  return { planches, penture, anneau, loquet, table, chassis, bloc };
}

export function poseDesPortes(atelier: AtelierDeBati) {
  const { box, cyl, face, panel, hoop, rod } = atelier;
  const { planches, penture, anneau, loquet, table, chassis, bloc } = menuiserieDeVantail(atelier);

  const ame = ({ x, z, largeur }: PorteAPoser, bas: number, haut: number) => panel('ash', 0x38211b, x, bas, z + AME_M, largeur, haut - bas);

  function marches({ x, z, largeur }: PorteAPoser, n: number, debord = 0.57) {
    for (let i = 0; i < n; i++) {
      const talon = Math.max(0.054, z - 0.081 + i * 0.015), nez = z + 0.544 + (n - 1 - i) * 0.315;
      box(x, 0.039 + i * 0.091, (talon + nez) / 2, largeur + debord - i * 0.14, 0.094, nez - talon, 'stone', SEUIL, 1.87);
    }
  }

  function poteaux({ x, z, largeur, hauteur, bois }: PorteAPoser, w: number, d: number) {
    for (const s of COTES) box(x + s * (largeur + w) / 2, hauteur / 2, z + d / 2 - 0.03, w, hauteur, d, 'oak', bois);
  }

  const TRAITS: Readonly<Record<ModeleDePorte, Trait>> = {
    cintree: {
      dormant(porte) {
        const { x, z, largeur, hauteur, pierre } = porte, r = largeur / 2, naissance = hauteur - r, bord = 0.244, n = NB_PANS_CINTRE;
        const arc = (a: number, R: number, d: number): PointDeBati => [x + R * cos(a), naissance + R * sin(a), z + d];
        for (let j = 0; j < n; j++) {
          const a = (j * PI) / n, b = a + PI / n;
          const dessus = r + bord + (j === 7 ? 0.108 : 0.022 * sin(j * 7)), Z = 0.337 + 0.027 * sin(j * 13) + (j === 7 ? 0.072 : 0);
          const ton = patine(pierre, 0.87 + 0.16 * cos(j * 22.87));
          face('stone', 0x604e40, [arc(a, r - 0.032, 0.055), arc(b, r - 0.032, 0.055), arc(b, r + bord, 0.055), arc(a, r + bord, 0.055)], 0.13, 0.14);
          face('stone', ton, [arc(a + 0.005, r, Z), arc(b - 0.005, r, Z), arc(b - 0.005, dessus, Z), arc(a + 0.005, dessus, Z)], 0.14, 0.16);
          for (const R of [dessus, r]) face('stone', ton, [arc(a, R, 0.017), arc(b, R, 0.017), arc(b, R, Z), arc(a, R, Z)], 0.16, 0.19);
          for (const t of [a + 0.005, b - 0.005]) face('stone', ton, [arc(t, r, 0.018), arc(t, r, Z), arc(t, dessus, Z), arc(t, dessus, 0.018)], 0.156, 0.183);
        }
        for (const s of COTES) {
          for (let j = 0; j < 6; j++) {
            const h = naissance / 6, w = bord + 0.052 * (j % 2);
            box(x + s * (r + w * 0.5), h * (j + 0.5), z + 0.146, w, h - 0.014, 0.371 + 0.018 * sin(j * 4 + s), 'stone', pierre, 1.46);
          }
          for (const y of [0.23, naissance - 0.03]) box(x + s * (r + 0.138), y, z + 0.129, 0.364, 0.152, 0.531, 'stone', SEUIL);
        }
        marches(porte, 2);
      },
      battant(porte) {
        const { x, z, largeur, hauteur } = porte, r = largeur / 2, naissance = hauteur - r, n = NB_PANS_CINTRE;
        const arc = (a: number): PointDeBati => [x + r * cos(a), naissance + r * sin(a), z + AME_M];
        for (let j = 0; j < n; j++) face('ash', SOMBRE, [[x, naissance, z + AME_M], arc((j * PI) / n), arc(((j + 1) * PI) / n)]);
        ame(porte, 0, naissance);
        planches(porte, 11, 0, (u) => naissance + Math.sqrt(r * r - u * u));
        for (const y of [0.49, naissance - 0.22]) penture(porte, y);
        anneau(porte);
      },
    },
    linteau: {
      dormant(porte) {
        const { x, z, largeur, hauteur, bois } = porte, w = 0.19, noir = patine(bois, 0.72);
        poteaux({ ...porte, bois: noir }, w, 0.32);
        box(x, hauteur + 0.12, z + 0.15, largeur + 2 * w + 0.16, 0.24, 0.38, 'oak', noir);
        for (const s of COTES) {
          rod([x + s * (largeur / 2 + 0.02), hauteur - 0.34, z + 0.2], [x + s * (largeur / 2 - 0.26), hauteur + 0.03, z + 0.2], 0.1, 0.12, noir, 'oak');
          box(x + s * (largeur + w) / 2, 0.13, z + 0.13, w + 0.09, 0.26, 0.42, 'stone', porte.pierre, 1.46);
          for (const y of [hauteur + 0.12, hauteur - 0.16]) box(x + s * (largeur / 2 + 0.1), y, z + (y > hauteur ? 0.35 : 0.3), 0.045, 0.045, 0.04, 'oak', 0x9c7a55);
        }
        marches(porte, 1, 0.3);
      },
      battant(porte) {
        ame(porte, 0.02, porte.hauteur);
        planches(porte, 6, 0.02, () => porte.hauteur - 0.01, 0.05);
        for (const y of [0.4, porte.hauteur / 2 + 0.06, porte.hauteur - 0.3]) penture(porte, y, { part: 0.62, clous: 3, fourche: false });
        loquet(porte);
      },
    },
    coupee: {
      dormant(porte) {
        const { x, z, largeur, hauteur, bois } = porte, w = 0.13, clair = patine(bois, 1.12);
        poteaux({ ...porte, bois: clair }, w, 0.26);
        box(x, hauteur + 0.075, z + 0.12, largeur + 2 * w + 0.1, 0.15, 0.32, 'oak', clair);
        box(x, hauteur + 0.18, z + 0.2, largeur + 2 * w + 0.26, 0.045, 0.52, 'worn', patine(bois, 0.8));
        marches(porte, 1, 0.22);
      },
      battant(porte) {
        const { x, z, largeur, hauteur, bois } = porte, coupe = 1.12, clair = patine(bois, 1.16);
        ame(porte, 0.03, coupe - 0.02);
        ame(porte, coupe + 0.02, hauteur);
        planches(porte, 5, 0.03, () => coupe - 0.02);
        planches({ ...porte, bois: clair }, 5, coupe + 0.02, () => hauteur - 0.01);
        for (const [y, ton] of [[0.16, bois], [coupe - 0.12, bois], [coupe + 0.14, clair], [hauteur - 0.13, clair]]) box(x, y, z + 0.121, largeur - 0.05, 0.13, 0.042, 'ash', patine(ton, 0.82));
        for (const s of COTES) rod([x - s * (largeur / 2 - 0.09), 0.22, z + 0.12], [x + s * (largeur / 2 - 0.09), coupe - 0.18, z + 0.12], 0.1, 0.038, patine(bois, 0.78));
        box(x, coupe + 0.005, z + 0.16, largeur - 0.02, 0.04, 0.17, 'ash', patine(bois, 1.2));
        for (const y of [0.3, coupe - 0.24, coupe + 0.3, hauteur - 0.26]) penture(porte, y, { part: 0.34, clous: 2, fourche: false });
        loquet(porte, 0.86);
        loquet(porte, coupe + 0.42);
      },
    },
    vitree: {
      dormant(porte) {
        const { x, z, largeur, hauteur, bois } = porte, w = 0.15;
        poteaux(porte, w, 0.24);
        for (const s of COTES) box(x + s * (largeur + w) / 2, 0.24, z + 0.1, w + 0.05, 0.48, 0.3, 'ash', patine(bois, 0.84));
        box(x, hauteur + 0.08, z + 0.1, largeur + 2 * w, 0.16, 0.27, 'ash', bois);
        box(x, hauteur + 0.19, z + 0.14, largeur + 2 * w + 0.16, 0.06, 0.4, 'ash', patine(bois, 1.2));
        marches(porte, 1, 0.36);
      },
      battant(porte) {
        const { x, z, largeur, hauteur, bois } = porte, allege = 0.98, w = largeur - 0.24;
        chassis(porte, [0.02, allege, hauteur], 1);
        panel('ash', SOMBRE, x, 0.12, z + 0.07, w, allege - 0.16);
        for (const s of COTES) table(x + s * w / 4, (0.14 + allege - 0.06) / 2, z + 0.072, w / 2 - 0.05, allege - 0.24, bois);
        panel('lattice', 0xffcb88, x, allege + 0.05, z + 0.07, w, hauteur - allege - 0.15);
        box(x, (allege + hauteur) / 2, z + 0.074, 0.04, hauteur - allege - 0.1, 0.05, 'ash', bois);
        box(x, allege + (hauteur - allege) * 0.55, z + 0.074, w, 0.04, 0.05, 'ash', bois);
        for (const y of [0.34, hauteur - 0.3]) penture(porte, y, { part: 0.16, clous: 1, metal: ANNEAU, fourche: false });
        loquet(porte, 1.06, ANNEAU);
      },
    },
    panneaux: {
      dormant(porte) {
        const { x, z, largeur, hauteur, pierre, bois } = porte, w = 0.27, imposte = 0.42, tete = hauteur + imposte, clair = patine(pierre, 1.14);
        for (const s of COTES) {
          const u = x + s * (largeur + w) / 2;
          box(u, tete / 2, z + 0.12, w, tete, 0.3, 'stone', pierre, 1.9);
          box(u, tete / 2, z + 0.285, w - 0.12, tete - 0.7, 0.035, 'stone', clair, 1.9);
          box(u, 0.15, z + 0.16, w + 0.09, 0.3, 0.42, 'stone', clair);
          box(u, tete - 0.07, z + 0.16, w + 0.1, 0.14, 0.42, 'stone', clair);
        }
        const large = largeur + 2 * w;
        box(x, tete + 0.12, z + 0.13, large + 0.06, 0.24, 0.34, 'stone', pierre, 1.9);
        box(x, tete + 0.275, z + 0.2, large + 0.26, 0.07, 0.52, 'stone', clair);
        bloc([[x - large / 2 - 0.09, tete + 0.31], [x + large / 2 + 0.09, tete + 0.31], [x, tete + 0.62]], z + 0.02, z + 0.3, 'stone', pierre);
        for (const s of COTES) rod([x + s * (large / 2 + 0.15), tete + 0.325, z + 0.22], [x, tete + 0.65, z + 0.22], 0.07, 0.46, clair, 'stone');
        cyl(x, tete + 0.4, z + 0.31, 0.075, 0.02, 'iron', OR, 0.03, 8);
        panel('lattice', 0xffcb88, x, hauteur + 0.08, z + 0.08, largeur, imposte - 0.12);
        box(x, hauteur + 0.05, z + 0.1, largeur, 0.1, 0.16, 'ash', bois);
        box(x, tete - 0.025, z + 0.1, largeur, 0.05, 0.14, 'ash', bois);
        for (const t of [-0.25, 0, 0.25]) rod([x, hauteur + 0.1, z + 0.1], [x + t * 2 * largeur * 0.9, tete - 0.03, z + 0.1], 0.03, 0.04, bois);
        marches(porte, 3, 0.95);
      },
      battant(porte) {
        const { x, z, largeur, hauteur, bois } = porte, cotes = [0.02, 0.86, 1.24, hauteur], w = (largeur - 0.33) / 2;
        chassis(porte, cotes, 2);
        panel('ash', patine(bois, 0.6), x, 0.1, z + 0.066, largeur - 0.2, hauteur - 0.2);
        for (const s of COTES) for (let i = 0; i < 3; i++) {
          const bas = cotes[i] + (i ? 0.075 : 0.135), haut = cotes[i + 1] - (i < 2 ? 0.075 : 0.135);
          table(x + s * (w / 2 + 0.045), (bas + haut) / 2, z + 0.068, w - 0.02, haut - bas, patine(bois, 1.08));
        }
        box(x, 0.13, z + 0.103, largeur - 0.05, 0.2, 0.014, 'iron', OR);
        cyl(x + 0.02, 1.4, z + 0.12, 0.05, 0.05, 'iron', OR, 0.03, 8);
        hoop(x, 1.36, z + 0.15, 0.085, OR, 0.018);
        for (const u of [largeur / 2 - 0.06]) {
          box(x + u, 1.05, z + 0.105, 0.05, 0.24, 0.02, 'iron', OR);
          cyl(x + u, 1.03, z + 0.15, 0.035, 0.05, 'iron', OR, 0.035, 8);
        }
      },
    },
    cloutee: {
      dormant(porte) {
        const { x, z, largeur, hauteur, pierre } = porte;
        for (const s of COTES) for (let j = 0; j < 5; j++) {
          const h = hauteur / 5, w = j % 2 ? 0.22 : 0.36;
          box(x + s * (largeur + w) / 2, h * (j + 0.5), z + 0.13, w, h - 0.016, 0.38 + 0.02 * sin(j * 5 + s), 'stone', patine(pierre, 0.93 + 0.08 * cos(j * 9 + s)), 1.6);
        }
        box(x, hauteur + 0.2, z + 0.15, largeur + 0.74, 0.4, 0.43, 'stone', pierre, 1.8);
        marches(porte, 1, 0.44);
      },
      battant(porte) {
        const { x, z, largeur, hauteur } = porte, noir = 0x3a3531;
        ame(porte, 0.01, hauteur);
        planches({ ...porte, bois: patine(porte.bois, 0.78) }, 5, 0.01, () => hauteur - 0.01);
        const bandes = [0.22, hauteur * 0.38, hauteur * 0.66, hauteur - 0.2];
        for (const y of bandes) {
          box(x, y, z + 0.118, largeur - 0.02, 0.13, 0.034, 'iron', noir);
          for (let i = 0; i < 6; i++) box(x + (i - 2.5) * largeur * 0.165, y, z + 0.14, 0.05, 0.05, 0.03, 'iron', 0x7c6f62);
        }
        for (const s of COTES) box(x + s * (largeur / 2 - 0.045), hauteur / 2, z + 0.112, 0.08, hauteur - 0.04, 0.022, 'iron', noir);
        const judas = (bandes[2] + bandes[3]) / 2;
        box(x, judas, z + 0.115, 0.3, 0.2, 0.03, 'iron', 0x15120f);
        for (const t of [-0.09, 0, 0.09]) box(x + t, judas, z + 0.14, 0.024, 0.2, 0.024, 'iron', 0x7c6f62);
        const u = x + largeur / 2 - 0.2, serrure = (bandes[1] + bandes[2]) / 2;
        box(u, serrure, z + 0.125, 0.22, 0.26, 0.05, 'iron', FER);
        box(u - 0.03, serrure - 0.04, z + 0.153, 0.026, 0.07, 0.008, 'iron', 0x15120f);
        hoop(u, serrure - 0.02, z + 0.19, 0.095, FER, 0.017);
      },
    },
    naine: {
      dormant(porte) {
        const { x, z, largeur, hauteur, pierre } = porte, r = largeur / 2, clair = patine(pierre, 1.1);
        for (const s of COTES) {
          const montant = ([[0, 0], [0.36, 0], [0.26, hauteur], [0, hauteur]] as const).map(([u, y]) => [x + s * (r + u), y] as const);
          bloc(s > 0 ? montant : [...montant].reverse(), z - 0.02, z + 0.34, 'stone', pierre);
          box(x + s * (r + 0.17), 0.13, z + 0.16, 0.44, 0.26, 0.5, 'stone', clair);
          box(x + s * (r + 0.13), hauteur * 0.62, z + 0.35, 0.13, 0.13, 0.03, 'iron', BRONZE);
        }
        // Le linteau à pans coupés, sa clé et son losange de bronze.
        const b = hauteur, L = r + 0.38;
        bloc([[x - L, b], [x + L, b], [x + L, b + 0.17], [x + L * 0.56, b + 0.4], [x - L * 0.56, b + 0.4], [x - L, b + 0.17]], z - 0.02, z + 0.4, 'stone', clair);
        bloc([[x - 0.15, b - 0.002], [x + 0.15, b - 0.002], [x + 0.22, b + 0.42], [x - 0.22, b + 0.42]], z, z + 0.46, 'stone', pierre);
        bloc([[x, b + 0.08], [x + 0.1, b + 0.2], [x, b + 0.32], [x - 0.1, b + 0.2]], z + 0.44, z + 0.49, 'iron', BRONZE);
        marches(porte, 1, 0.86);
      },
      battant(porte) {
        const { x, z, largeur, hauteur } = porte, r = largeur / 2;
        ame(porte, 0.01, hauteur);
        planches(porte, 4, 0.01, () => hauteur - 0.01);
        for (const y of [0.13, hauteur - 0.13]) box(x, y, z + 0.121, largeur - 0.02, 0.17, 0.04, 'iron', BRONZE);
        for (const s of COTES) box(x + s * (r - 0.06), hauteur / 2, z + 0.118, 0.1, hauteur - 0.3, 0.034, 'iron', BRONZE);
        const milieu = hauteur / 2, pointe = Math.min(0.42, hauteur * 0.24);
        for (const s of COTES) for (const t of COTES) rod([x + s * (r - 0.1), milieu, z + 0.122], [x, milieu + t * pointe, z + 0.122], 0.09, 0.034, BRONZE, 'iron');
        for (const s of COTES) for (const y of [0.13, hauteur - 0.13]) for (const u of [0.12, r - 0.08]) cyl(x + s * u, y - 0.028, z + 0.142, 0.03, 0.056, 'iron', 0xd7a45a, 0.03, 6);
        hoop(x, milieu - 0.03, z + 0.175, 0.105, 0x9a7544, 0.022);
        box(x, milieu + 0.075, z + 0.15, 0.11, 0.11, 0.06, 'iron', FER);
      },
    },
    fortune: {
      dormant(porte) {
        const { x, z, largeur, hauteur, bois } = porte, r = largeur / 2, gris = patine(bois, 0.86);
        rod([x - r - 0.08, 0, z + 0.1], [x - r - 0.05, hauteur + 0.14, z + 0.1], 0.13, 0.17, gris, 'oak');
        rod([x + r + 0.05, 0, z + 0.1], [x + r + 0.1, hauteur + 0.08, z + 0.1], 0.11, 0.15, patine(bois, 1.05), 'oak');
        rod([x - r - 0.24, hauteur + 0.11, z + 0.13], [x + r + 0.2, hauteur + 0.05, z + 0.13], 0.13, 0.2, gris, 'oak');
        box(x + 0.05, 0.03, z + 0.33, largeur + 0.04, 0.07, 0.42, 'fieldstone', 0x8d857a, 1.6);
      },
      battant(porte) {
        const { x, z, largeur, hauteur, bois } = porte, r = largeur / 2, dessus = (u: number) => hauteur - 0.05 - 0.035 * sin(Math.round(u * 5) * 2.3);
        ame(porte, 0.04, hauteur - 0.09);
        planches(porte, 5, 0.03, dessus, 0.16);
        box(x + 0.02, 0.42, z + 0.12, largeur - 0.08, 0.14, 0.036, 'worn', patine(bois, 1.25));
        box(x - 0.02, hauteur - 0.4, z + 0.12, largeur - 0.12, 0.12, 0.036, 'worn', patine(bois, 0.8));
        rod([x - r + 0.12, 0.5, z + 0.12], [x + r - 0.12, hauteur - 0.46, z + 0.12], 0.12, 0.036, patine(bois, 1.1), 'worn');
        box(x + r * 0.32, 1.32, z + 0.146, 0.34, 0.24, 0.022, 'worn', patine(bois, 1.4));
        for (const y of [0.42, hauteur - 0.4]) box(x - r + 0.07, y, z + 0.15, 0.17, 0.09, 0.02, 'iron', 0x3a2a1e);
        hoop(x + r - 0.13, 1.0, z + 0.13, 0.06, ANNEAU, 0.014);
      },
    },
    defoncee: {
      dormant(porte) {
        const { x, z, largeur, hauteur, bois } = porte, r = largeur / 2, gris = patine(bois, 0.8);
        rod([x - r - 0.09, 0, z + 0.1], [x - r - 0.05, hauteur + 0.14, z + 0.1], 0.14, 0.18, gris, 'oak');
        // Le montant de la serrure, éclaté à hauteur de main.
        rod([x + r + 0.06, 0, z + 0.1], [x + r + 0.07, 0.86, z + 0.1], 0.13, 0.17, patine(bois, 0.95), 'oak');
        rod([x + r + 0.12, 0.8, z + 0.13], [x + r + 0.05, 1.32, z + 0.07], 0.06, 0.12, patine(bois, 1.3), 'worn');
        rod([x + r + 0.08, 1.2, z + 0.1], [x + r + 0.05, hauteur + 0.1, z + 0.1], 0.13, 0.17, patine(bois, 0.9), 'oak');
        rod([x - r - 0.28, hauteur + 0.12, z + 0.13], [x + r + 0.24, hauteur + 0.03, z + 0.13], 0.15, 0.22, gris, 'oak');
        box(x - 0.04, 0.02, z + 0.3, largeur + 0.1, 0.07, 0.4, 'worn', patine(bois, 0.7));
      },
      battant(porte) {
        const { x, z, largeur, hauteur, bois } = porte, r = largeur / 2, n = 6, pas = largeur / n, chute = 0.07;
        /** Le bas et le haut de ce qui reste de chaque planche : enfoncées du pied et du poing. */
        const restes: readonly (readonly [number, number])[][] = [[[0.05, 0.98]], [[0.03, 0.96]], [[0.3, 0.99]], [[0.02, 0.19], [0.62, 0.95]], [[0.04, 0.3], [0.71, 0.93]], [[0.02, 0.88]]];
        restes.forEach((parts, i) => parts.forEach(([a, b]) => {
          const u = x - r + pas * (i + 0.5), affaisse = (chute * i) / n, ton = patine(bois, 0.75 + 0.35 * Math.abs(sin(i * 5.1)));
          const [bas, haut] = [Math.max(0.02, hauteur * a - affaisse), hauteur * b - 0.03 - affaisse];
          rod([u, bas, z + PLANCHES_M], [u + 0.012 * sin(i * 3), haut, z + PLANCHES_M], pas - 0.014, 0.034, ton, 'worn');
          // Les éclats du bois rompu.
          for (const [v, vers] of [[bas, -1], [haut, 1]]) if (v > 0.2 && v < hauteur * 0.9) for (let k = 0; k < 3; k++) {
            const c = u - pas / 2 + 0.01 + ((pas - 0.02) * k) / 3, d = c + (pas - 0.02) / 3;
            face('worn', patine(ton, 1.35), [[c, v, z + PLANCHES_M + 0.016], [d, v, z + PLANCHES_M + 0.016], [(c + d) / 2 + 0.02 * sin(k * 9 + i), v + vers * (0.05 + 0.13 * Math.abs(sin(k * 4 + i * 2))), z + PLANCHES_M + 0.03]], 0.03, 0.1);
          }
        }));
        rod([x - r + 0.02, hauteur - 0.34, z + 0.138], [x + r - 0.05, hauteur - 0.34 - chute, z + 0.138], 0.13, 0.036, patine(bois, 0.7), 'worn');
        rod([x - r + 0.02, 0.4, z + 0.138], [x + 0.02, 0.4 - chute / 2, z + 0.138], 0.13, 0.036, patine(bois, 0.85), 'worn');
        rod([x + r * 0.2, 0.62, z + 0.15], [x + r * 0.55, 0.05, z + 0.24], 0.12, 0.03, patine(bois, 1.1), 'worn');
        for (const y of [0.4, hauteur - 0.34]) box(x - r + 0.07, y, z + 0.165, 0.2, 0.06, 0.02, 'iron', FER);
      },
    },
  };

  return function poser(modele: ModeleDePorte, porte: PorteAPoser) {
    const { x, z, largeur, hauteur } = porte, { pieces } = atelier, debut = pieces.length;
    TRAITS[modele].dormant(porte);
    const battant = pieces.length;
    TRAITS[modele].battant(porte);
    if (porte.embleme) {
      const r = 0.27 * largeur, y = 0.56 * hauteur, au = (u: number, v: number): PointDeBati => [x + u * r, y + v * r, z + PLANCHES_M + 0.006];
      face(`embleme:${porte.embleme}`, 0xffffff, [au(-1, -1), au(1, -1), au(1, 1), au(-1, 1)], 1, 1, 0, 0, [[0, 0], [1, 0], [1, 1], [0, 1]], 'exacts');
    }
    atelier.marquerSeuil(x, z, largeur, hauteur, debut, { naissance: modele === 'cintree' ? hauteur - largeur / 2 : hauteur, ...(porte.tracee && { tracee: true }), ...(porte.verrous && { verrous: porte.verrous }), ...(porte.ouverteAuDepart && { ouverteAuDepart: true }) });
    for (let i = battant; i < pieces.length; i++) pieces[i].vantail = true;
  };
}
