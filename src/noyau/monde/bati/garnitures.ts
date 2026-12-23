/**
 * Les garnitures de façade du bâti, au repère d'un côté, la rue en +z : `lantern` et `fascia` de `joinery` du POC d'Ubersreik
 * (`joinery.js`), leurs autres modèles, le petit toit de bardeaux et les piques d'un faîtage. MyEdO/game#7652
 */
import type { ModeleDeCadre, ModeleDeLanterne } from '../../../data/schemas/grammaire/bati';
import { patine, type AtelierDeBati, type PointDeBati } from './atelier';
import type { Comble } from './comble';

const BOIS = 0x875b3e, SOMBRE = 0x523726, FER = 0x55493e, BARDEAU = 0x6d5e50;
const COTES = [-1, 1];
const { PI, sin, cos, hypot, max, round } = Math;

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

export function poseDesLanternes({ box, cyl, face, hoop, rod }: AtelierDeBati) {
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
      cyl(x, y - 0.176, axe, 0.103, 0.285, 'glow', 0xffb358, 0.103, 8);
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
        face('glow', 0xffb358, [coin(i, r * 0.8, pied), coin(i + 1, r * 0.8, pied), coin(i + 1, r, tete), coin(i, r, tete)], 0.3, 0.4);
        rod(coin(i, r * 0.8 + 0.008, pied), coin(i, r + 0.008, tete), 0.03, 0.03, noir, 'iron');
        rod(coin(i, r * 0.9 + 0.012, y - 0.03), coin(i + 1, r * 0.9 + 0.012, y - 0.03), 0.02, 0.02, noir, 'iron');
      }
      box(x, tete, axe, 2 * r + 0.15, 0.03, 2 * r + 0.15, 'iron', noir);
      box(x, pied, axe, 2 * r, 0.045, 2 * r, 'iron', noir);
      cyl(x, pied - 0.1, axe, 0.02, 0.1, 'iron', 0xa57a42, 0.045, 8);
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
  };
  return (x: number, y: number, z: number, w: number, h: number, words: string, paint: number, cadre: ModeleDeCadre = 'moulure') => {
    MODELES[cadre](x, y, z, w, h, paint);
    panel(`enseigne-peinte:${words}`, 0xffffff, x, y - h / 2, z + 0.081, w, h);
  };
}

/** Les piques de fer d'un faîtage : une haute à chaque bout, de plus courtes entre elles. */
export function piquesDeFaitage({ cyl }: AtelierDeBati, lignes: ReturnType<Comble['lignes']>, graine: number) {
  const fer = 0x2f2a27;
  for (const { a, b } of lignes) {
    const longueur = hypot(b[0] - a[0], b[2] - a[2]);
    if (longueur < 0.9) continue;
    const n = max(1, round(longueur / 1.35));
    for (let i = 0; i <= n; i++) {
      const bout = i === 0 || i === n, t = (0.12 + (longueur - 0.24) * (i / n)) / longueur;
      const h = bout ? 1.15 + 0.2 * sin(graine + i) : 0.5 + 0.14 * sin(graine * 1.7 + i * 2.9);
      const x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t, z = a[2] + (b[2] - a[2]) * t;
      cyl(x, y + 0.05, z, bout ? 0.045 : 0.03, h, 'iron', fer, 0.006, 8);
      if (bout) cyl(x, y + 0.28, z, 0.09, 0.09, 'iron', fer, 0.05, 8);
    }
  }
}
