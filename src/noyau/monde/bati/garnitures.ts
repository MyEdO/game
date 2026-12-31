/**
 * Les garnitures de façade du bâti, au repère d'un côté, la rue en +z : `lantern` et `fascia` de `joinery` du POC d'Ubersreik
 * (`joinery.js`), leurs autres modèles, le petit toit de bardeaux et les fers d'un faîtage. MyEdO/game#7652
 */
import type { ModeleDeCadre, ModeleDeLanterne } from '../../../data/schemas/grammaire/bati';
import { patine, type AtelierDeBati, type PointDeBati } from './atelier';
import type { Comble, MaisonMarchande } from './comble';

const BOIS = 0x875b3e, SOMBRE = 0x523726, FER = 0x55493e, BARDEAU = 0x6d5e50;
const COTES = [-1, 1];
const { PI, sin, cos, hypot, max, min, round } = Math;

/** Un petit toit de bardeaux de largeur `w`, du mur en (`y`, `z`) à `portee` devant et `chute` plus bas. */
export function poseDesBardeaux({ box, face, rod }: AtelierDeBati) {
  return (x: number, y: number, z: number, w: number, chute: number, portee: number, seed: number) => {
    const n = max(3, round(w / 0.27)), pas = w / n;
    face('worn', SOMBRE, [[x - w / 2, y - 0.03, z], [x + w / 2, y - 0.03, z], [x + w / 2, y - chute - 0.03, z + portee], [x - w / 2, y - chute - 0.03, z + portee]], w / 2, portee / 2);
    for (let i = 0; i < n; i++) {
      const u = x - w / 2 + pas * (i + 0.5), k = 1 + 0.09 * sin(seed * 3.7 + i * 2.3);
      rod([u, y, z], [u, y - chute * k, z + portee * k], pas * 0.95, 0.045, patine(BARDEAU, 0.92 + 0.16 * sin(seed + i * 5.1)), 'worn');
    }
    rod([x - w / 2 - 0.02, y - chute * 0.42 + 0.035, z + portee * 0.42], [x + w / 2 + 0.02, y - chute * 0.42 + 0.035, z + portee * 0.42], 0.05, 0.07, patine(BARDEAU, 0.7), 'worn');
    box(x, y - 0.01, z + 0.03, w + 0.06, 0.09, 0.09, 'ash', SOMBRE);
  };
}

/** Un bout de chandelle haut de `h`, son pied en (`x`, `y`, `z`). */
export const poserLaCire = ({ cyl }: Pick<AtelierDeBati, 'cyl'>, x: number, y: number, z: number, h: number) => cyl(x, y, z, 0.026, h, 'platre', 0xb9a06c, 0.022, 7);
/** Une chandelle qui brûle dans sa coupelle, du côté du dedans, sur l'appui d'une fenêtre dont le verre commence en `y`. */
export function poseDesChandelles(atelier: AtelierDeBati) {
  return (x: number, y: number, z: number) => atelier.horsDuMur(() => {
    const axe = z - 0.08;
    atelier.cyl(x, y + 0.004, axe, 0.05, 0.018, 'iron', FER, 0.07, 9);
    poserLaCire(atelier, x, y + 0.02, axe, 0.13);
    atelier.feu(x, y + 0.19, axe, 'chandelle');
  });
}

/** Un auvent de bardeaux : son toit, sa lisse et ses liens, sans poteau. */
export function poseDesAuvents(atelier: AtelierDeBati) {
  const { box, rod } = atelier, bardeaux = poseDesBardeaux(atelier);
  return (x: number, y: number, z: number, w: number, chute: number, portee: number) => {
    bardeaux(x, y, z, w, chute, portee, round(17 * w + 5 * x));
    box(x, y - chute * 0.86 - 0.1, z + portee * 0.86, w - 0.06, 0.11, 0.1, 'ash', SOMBRE);
    const n = max(1, round(w / 2.4));
    for (let i = 0; i <= n; i++) {
      const u = x + (w - 0.3) * (i / n - 0.5);
      rod([u, y - chute - 0.52, z + 0.05], [u, y - chute * 0.86 - 0.13, z + portee * 0.8], 0.1, 0.11, BOIS);
      box(u, y - chute - 0.3, z + 0.05, 0.12, 0.85, 0.1, 'ash', SOMBRE);
    }
  };
}

/** La mèche d'une lanterne, en (`x`, `y`, `z`) : sa chandelle depuis le fond `pied` de son verre, et ce qu'elle éclaire. */
export const poseDesMeches = (atelier: Pick<AtelierDeBati, 'cyl' | 'feu'>) => (x: number, y: number, z: number, pied: number) => {
  poserLaCire(atelier, x, pied, z, y - 0.045 - pied);
  atelier.feu(x, y, z, 'lanterne');
};

export function poseDesLanternes(atelier: AtelierDeBati) {
  const { box, cyl, face, hoop, rod } = atelier, eclairer = poseDesMeches(atelier);
  const MODELES: Readonly<Record<ModeleDeLanterne, (x: number, y: number, z: number) => void>> = {
    ronde(x, y, z) {
      rod([x, y + 0.56, z], [x, y + 0.56, z + 0.72], 0.055, 0.066, FER, 'iron');
      rod([x, y + 0.17, z], [x, y + 0.56, z + 0.46], 0.046, 0.048, FER, 'iron');
      const axe = z + 0.619, noir = 0x312c29, laiton = 0xa57a42;
      cyl(x, y + 0.295, axe, 0.014, 0.272, 'iron', FER);
      hoop(x, y + 0.264, axe, 0.043, laiton, 0.01);
      cyl(x, y + 0.196, axe, 0.031, 0.04, 'iron', noir, 0.02);
      cyl(x, y + 0.12, axe, 0.15, 0.08, 'iron', noir, 0.045, 8);
      cyl(x, y + 0.101, axe, 0.133, 0.023, 'iron', laiton, 0.14, 8);
      cyl(x, y - 0.176, axe, 0.103, 0.285, 'verreDeLanterne', 0xffffff, 0.103, 8);
      eclairer(x, y - 0.05, axe, y - 0.176);
      for (let i = 0; i < 8; i++) {
        const angle = i * PI / 4;
        cyl(x + 0.105 * cos(angle), y - 0.18, axe + 0.105 * sin(angle), 0.009, 0.288, 'iron', noir, 0.009, 6);
      }
      cyl(x, y - 0.197, axe, 0.122, 0.026, 'iron', laiton, 0.128, 8);
      cyl(x, y - 0.245, axe, 0.04, 0.052, 'iron', noir, 0.125, 8);
      cyl(x, y - 0.27, axe, 0.018, 0.029, 'iron', noir, 0.036, 8);
    },
    cage(x, y, z) {
      const noir = 0x2e2a28, axe = z + 0.86, haut = y + 0.62, r = 0.17, tete = y + 0.2, pied = y - 0.27;
      box(x, haut - 0.12, z + 0.02, 0.11, 0.62, 0.05, 'iron', noir);
      rod([x, haut, z], [x, haut, axe + 0.1], 0.05, 0.05, noir, 'iron');
      const volute = Array.from({ length: 6 }, (_, i): PointDeBati => [x, haut - 0.36 * cos((i * PI) / 10), z + 0.04 + 0.6 * sin((i * PI) / 10)]);
      for (let i = 1; i < volute.length; i++) rod(volute[i - 1], volute[i], 0.035, 0.04, noir, 'iron');
      cyl(x, tete + 0.2, axe, 0.014, haut - tete - 0.2, 'iron', noir);
      hoop(x, tete + 0.21, axe, 0.05, 0xa57a42, 0.012);
      const coin = (i: number, k: number, h: number): PointDeBati => [x + (i % 4 === 0 || i % 4 === 3 ? -k : k), h, axe + (i % 4 < 2 ? k : -k)];
      for (let i = 0; i < 4; i++) {
        face('iron', noir, [coin(i, r + 0.07, tete), coin(i + 1, r + 0.07, tete), coin(i + 1, 0.03, tete + 0.2), coin(i, 0.03, tete + 0.2)], 0.3, 0.2);
        face('verreDeLanterne', 0xffffff, [coin(i, r * 0.8, pied), coin(i + 1, r * 0.8, pied), coin(i + 1, r, tete), coin(i, r, tete)], 0.3, 0.4);
        rod(coin(i, r * 0.8 + 0.008, pied), coin(i, r + 0.008, tete), 0.03, 0.03, noir, 'iron');
        rod(coin(i, r * 0.9 + 0.012, y - 0.03), coin(i + 1, r * 0.9 + 0.012, y - 0.03), 0.02, 0.02, noir, 'iron');
      }
      eclairer(x, y - 0.05, axe, pied);
      box(x, tete, axe, 2 * r + 0.15, 0.03, 2 * r + 0.15, 'iron', noir);
      box(x, pied, axe, 2 * r, 0.045, 2 * r, 'iron', noir);
      cyl(x, pied - 0.1, axe, 0.02, 0.1, 'iron', 0xa57a42, 0.045, 8);
    },
    fleuron(x, y, z) {
      const noir = 0x2b2f2d, laiton = 0xb88a48, axe = z + 0.66, r = 0.17, tete = y + 0.16, pied = y - 0.26;
      box(x, y + 0.08, z + 0.02, 0.1, 0.5, 0.05, 'iron', noir);
      rod([x, pied - 0.05, z], [x, pied - 0.05, axe], 0.05, 0.05, noir, 'iron');
      const contre = Array.from({ length: 7 }, (_, i): PointDeBati => [x, pied + 0.34 - 0.36 * sin((i * PI) / 12), z + 0.03 + 0.42 * (1 - cos((i * PI) / 12))]);
      for (let i = 1; i < contre.length; i++) rod(contre[i - 1], contre[i], 0.03, 0.035, noir, 'iron');
      cyl(x, pied - 0.07, axe, 0.05, 0.07, 'iron', noir, r * 0.8, 6);
      cyl(x, pied, axe, r * 0.78, tete - pied, 'verreDeLanterne', 0xffffff, r * 0.95, 6);
      eclairer(x, y - 0.05, axe, pied);
      cyl(x, tete, axe, r + 0.05, 0.03, 'iron', noir, r + 0.05, 6);
      cyl(x, tete + 0.03, axe, r + 0.03, 0.22, 'iron', noir, 0.05, 6);
      cyl(x, tete + 0.25, axe, 0.055, 0.06, 'iron', laiton, 0.055, 8);
      cyl(x, tete + 0.31, axe, 0.03, 0.24, 'iron', laiton, 0.004, 8);
      for (let i = 0; i < 6; i++) {
        const angle = (i * PI) / 3, c = cos(angle), s = sin(angle), au = (k: number, h: number): PointDeBati => [x + k * c, h, axe + k * s];
        rod(au(r * 0.78 + 0.01, pied), au(r * 0.95 + 0.01, tete), 0.022, 0.022, noir, 'iron');
        rod(au(r + 0.02, tete + 0.02), au(r + 0.05, tete + 0.14), 0.025, 0.025, laiton, 'iron');
      }
    },
    falot(x, y, z) {
      const tole = 0x2a2019, axe = z + 0.27, r = 0.088, tete = y + 0.1, pied = y - 0.17, bosse = 0.012;
      // Le clou, tordu sous le poids, et l'anse qu'il porte.
      rod([x, y + 0.36, z], [x + 0.006, y + 0.4, z + 0.16], 0.026, 0.026, tole, 'iron');
      rod([x + 0.006, y + 0.4, z + 0.16], [x, y + 0.355, axe + 0.02], 0.022, 0.022, tole, 'iron');
      const anse = Array.from({ length: 9 }, (_, i): PointDeBati => [x - 0.098 * cos((i * PI) / 8), tete + 0.03 + 0.225 * sin((i * PI) / 8), axe]);
      for (let i = 1; i < anse.length; i++) rod(anse[i - 1], anse[i], 0.01, 0.01, tole, 'iron');
      // Le chapeau de tôle cabossé, sa cheminée, et la cuvette.
      cyl(x, tete, axe, r + 0.036, 0.022, 'iron', tole, r + 0.026, 9);
      cyl(x + bosse / 2, tete + 0.02, axe, r + 0.024, 0.075, 'iron', tole, 0.04, 9);
      cyl(x + bosse, tete + 0.09, axe, 0.036, 0.035, 'iron', tole, 0.034, 8);
      cyl(x + bosse, tete + 0.125, axe, 0.052, 0.014, 'iron', tole, 0.03, 8);
      cyl(x, pied - 0.035, axe, r + 0.008, 0.05, 'iron', tole, r + 0.022, 9);
      const montant = (i: number, h: number, k = r + 0.008): PointDeBati => [x + k * cos((i * PI) / 3 + 0.2), h, axe + k * sin((i * PI) / 3 + 0.2)];
      for (let i = 0; i < 6; i++) {
        rod(montant(i, pied), montant(i, tete), 0.01, 0.01, tole, 'iron');
        for (const h of [pied + 0.09, pied + 0.19]) rod(montant(i, h, r + 0.014), montant(i + 1, h, r + 0.014), 0.008, 0.01, tole, 'iron');
      }
      eclairer(x, y - 0.05, axe, pied);
    },
  };
  return (x: number, y: number, z: number, modele: ModeleDeLanterne = 'ronde') => MODELES[modele](x, y, z);
}

/** Une enseigne peinte, sa toile en matière `enseigne-peinte:<words>`, que l'hôte peint. */
export function poseDesEnseignesPeintes(atelier: AtelierDeBati) {
  const { box, cyl, face, panel, rod } = atelier;
  const MODELES: Readonly<Record<ModeleDeCadre, (x: number, y: number, z: number, w: number, h: number, paint: number) => void>> = {
    moulure(x, y, z, w, h, paint) {
      box(x, y, z, w + 0.096, h + 0.083, 0.152, 'ash', paint, 1.7);
      for (const s of COTES) box(x, y + s * (h * 0.5 + 0.053), z, w + 0.184, 0.072, 0.237, 'ash', SOMBRE);
    },
    fronton(x, y, z, w, h, paint) {
      const haut = y + h / 2 + 0.05, L = w / 2 + 0.14, pointe = Math.min(0.55, w * 0.2), devant = z + 0.1, clair = patine(paint, 1.25);
      box(x, y, z, w + 0.1, h + 0.1, 0.15, 'ash', paint, 1.7);
      for (const s of COTES) {
        box(x + s * (w / 2 + 0.09), y, z + 0.02, 0.13, h + 0.24, 0.24, 'ash', SOMBRE);
        cyl(x + s * (w / 2 + 0.09), y - h / 2 - 0.24, z + 0.03, 0.03, 0.12, 'ash', clair, 0.075, 8);
        rod([x + s * (L + 0.07), haut + 0.03, z + 0.05], [x, haut + pointe + 0.08, z + 0.05], 0.1, 0.32, SOMBRE);
        box(x + s * w * 0.3, haut + 0.02, z - 0.04, 0.07, 0.07, 0.3, 'iron', FER);
      }
      box(x, y - h / 2 - 0.07, z + 0.03, w + 0.3, 0.09, 0.26, 'ash', SOMBRE);
      box(x, haut + 0.02, z + 0.03, w + 0.3, 0.08, 0.24, 'ash', clair);
      face('ash', paint, [[x - L, haut, devant], [x + L, haut, devant], [x, haut + pointe, devant]], w / 2, pointe / 2);
      cyl(x, haut + pointe * 0.36 - 0.05, devant, 0.09, 0.1, 'iron', 0xc28b46, 0.09, 8);
      cyl(x, haut + pointe + 0.1, z + 0.05, 0.05, 0.26, 'ash', clair, 0.01, 8);
    },
    volutes(x, y, z, w, h, paint) {
      const haut = y + h / 2 + 0.05, soleil = haut + 0.35, devant = z + 0.05, or = 0xd0a047;
      box(x, y, z, w + 0.1, h + 0.1, 0.13, 'ash', paint, 1.7);
      for (const s of COTES) {
        box(x, y + s * (h / 2 + 0.05), z + 0.01, w + 0.12, 0.05, 0.17, 'iron', FER);
        const enroule = (cx: number, cy: number, r: number, depart: number, sens: number) => {
          const p = (i: number): PointDeBati => { const a = depart + sens * i * 0.62, k = r * (1 - 0.075 * i); return [x + s * (cx + k * cos(a)), cy + k * sin(a), devant]; };
          for (let i = 0; i < 9; i++) rod(p(i), p(i + 1), 0.035, 0.045, FER, 'iron');
        };
        enroule(w / 2 + 0.17, y, 0.17, PI, -1);
        enroule(w * 0.26, haut + 0.16, 0.16, -PI / 2, 1);
        rod([x + s * w * 0.26, haut + 0.02, devant], [x + s * 0.2, soleil - 0.12, devant], 0.035, 0.045, FER, 'iron');
      }
      const N = 12;
      for (let i = 0; i < N; i++) {
        const a = (i * 2 * PI) / N, r = i % 2 ? 0.25 : 0.32, d = PI / N, p = (k: number, t: number, e: number): PointDeBati => [x + k * cos(t), soleil + k * sin(t), devant + e];
        face('iron', or, [p(0.13, a - d, 0.05), p(r, a, 0.02), p(0.13, a + d, 0.05)], 0.1, 0.1);
        face('iron', or, [p(0.13, a + d, -0.03), p(r, a, 0), p(0.13, a - d, -0.03)], 0.1, 0.1);
      }
      const disque = (e: number, sens: number) => Array.from({ length: N }, (_, i): PointDeBati => [x + 0.15 * cos((sens * i * 2 * PI) / N), soleil + 0.15 * sin((sens * i * 2 * PI) / N), devant + e]);
      face('iron', patine(or, 1.12), disque(0.07, 1), 0.15, 0.15);
      face('iron', or, disque(-0.05, -1), 0.15, 0.15);
      cyl(x, haut, devant, 0.025, 0.24, 'iron', FER);
    },
  };
  return (x: number, y: number, z: number, w: number, h: number, words: string, paint: number, cadre: ModeleDeCadre = 'moulure') => {
    MODELES[cadre](x, y, z, w, h, paint);
    panel(`enseigne-peinte:${words}`, 0xffffff, x, y - h / 2, z + 0.081, w, h);
  };
}

type Faitages = ReturnType<Comble['lignes']>;
type OrnementDeFaitage = NonNullable<MaisonMarchande['faitage']>;

/** L'ornement d'un faîtage : des piques droites, une haute à chaque bout, une crête de pointes tordues sur leur lisse, une
 *  croix à chaque bout, ou un moulinet au bout du plus long. */
export function ornerLeFaitage({ box, cyl, face, rod }: AtelierDeBati, ornement: OrnementDeFaitage, lignes: Faitages, graine: number) {
  if (ornement === 'moulinet') {
    const [l] = [...lignes].sort((p, q) => hypot(q.b[0] - q.a[0], q.b[2] - q.a[2]) - hypot(p.b[0] - p.a[0], p.b[2] - p.a[2]));
    if (!l) return;
    const longueur = hypot(l.b[0] - l.a[0], l.b[2] - l.a[2]), t = min(0.45, 0.5 / max(longueur, 1)), bois = 0x5d4632;
    const [x, y, z] = [l.a[0] + (l.b[0] - l.a[0]) * t, l.a[1], l.a[2] + (l.b[2] - l.a[2]) * t], haut = y + 1.75;
    cyl(x, y - 0.1, z, 0.06, 1.95, 'oak', bois, 0.045, 8);
    for (const s of COTES) rod([x + s * 0.5, y - 0.1, z], [x, y + 0.9, z], 0.05, 0.05, bois, 'oak');
    box(x, haut, z + 0.02, 0.12, 0.14, 0.34, 'oak', bois);
    for (let i = 0; i < 6; i++) {
      const a = (i * PI) / 3 + graine, d = z + 0.17, au = (r: number, o: number, e: number): PointDeBati => [x + r * cos(a) - o * sin(a), haut + r * sin(a) + o * cos(a), d + e];
      rod(au(0, 0, 0), au(0.85, 0, 0), 0.03, 0.03, bois, 'oak');
      const pale = [au(0.22, 0.02, 0.02), au(0.84, 0.02, 0.02), au(0.84, 0.27, -0.08), au(0.22, 0.2, -0.08)];
      face('lime', 0xa3957c, pale, 0.4, 0.15);
      face('lime', 0x857860, [...pale].reverse(), 0.4, 0.15);
    }
    return;
  }
  if (ornement === 'epis') {
    const plomb = 0x4b4a48;
    for (const { a, b } of lignes) for (const [p, q] of [[a, b], [b, a]]) {
      const l = hypot(q[0] - p[0], q[2] - p[2]);
      if (l < 0.9) continue;
      const [x, y, z] = [p[0] + ((q[0] - p[0]) * 0.14) / l, p[1] + 0.02, p[2] + ((q[2] - p[2]) * 0.14) / l], h = 1.25;
      cyl(x, y, z, 0.09, 0.22, 'iron', plomb, 0.05, 8);
      cyl(x, y + 0.2, z, 0.035, h, 'iron', plomb, 0.016, 8);
      cyl(x, y + 0.42, z, 0.03, 0.09, 'iron', plomb, 0.095, 8);
      cyl(x, y + 0.51, z, 0.095, 0.09, 'iron', plomb, 0.03, 8);
      const [ux, uz] = [(q[0] - p[0]) / l, (q[2] - p[2]) / l], bras = 0.23, c = y + 0.2 + h * 0.72;
      rod([x - ux * bras, c, z - uz * bras], [x + ux * bras, c, z + uz * bras], 0.045, 0.045, plomb, 'iron');
      for (const s of COTES) box(x + s * ux * bras, c, z + s * uz * bras, 0.08, 0.1, 0.08, 'iron', plomb);
    }
    return;
  }
  const fer = 0x2f2a27, pas = ornement === 'piques' ? 1.35 : 0.62;
  for (const { a, b } of lignes) {
    const longueur = hypot(b[0] - a[0], b[2] - a[2]);
    if (longueur < 0.9) continue;
    const n = max(1, round(longueur / pas));
    const au = (d: number, h: number): PointDeBati => { const t = d / longueur; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t + h, a[2] + (b[2] - a[2]) * t]; };
    const pique = (d: number, bout: boolean, i: number) => {
      const h = bout ? 1.15 + 0.2 * sin(graine + i) : 0.5 + 0.14 * sin(graine * 1.7 + i * 2.9), [x, y, z] = au(d, 0.05);
      cyl(x, y, z, bout ? 0.045 : 0.03, h, 'iron', fer, 0.006, 8);
      if (bout) cyl(x, y + 0.23, z, 0.09, 0.09, 'iron', fer, 0.05, 8);
    };
    const pointe = (d: number, bout: boolean, i: number) => {
      const h = bout ? 1.05 + 0.15 * sin(graine + i) : 0.62 + 0.2 * sin(graine * 1.3 + i * 4.1), penche = (bout ? (i ? 1 : -1) : sin(graine + i * 2.3)) * 0.34 * h, e = bout ? 0.065 : 0.045;
      rod(au(d, 0), au(d + penche * 0.35, h * 0.55), e, e, fer, 'iron');
      rod(au(d + penche * 0.35, h * 0.55), au(d + penche, h), e * 0.6, e * 0.6, fer, 'iron');
    };
    if (ornement === 'crete') rod(au(0.06, 0.24), au(longueur - 0.06, 0.24), 0.04, 0.05, fer, 'iron');
    for (let i = 0; i <= n; i++) (ornement === 'piques' ? pique : pointe)(0.12 + (longueur - 0.24) * (i / n), i === 0 || i === n, i);
  }
}
