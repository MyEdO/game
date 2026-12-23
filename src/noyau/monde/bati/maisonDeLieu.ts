/**
 * `house` du POC d'Ubersreik (`city.js`), porté sur l'emprise relevée (conception V2a-1 § 3.1, § 3.3) : murs et bandeaux,
 * `houseRoof`, `roof`, `carpentry`, l'habillage `fronts` (`buildTrim`) et les ajouts de l'emprise ; `site(48)`, le
 * chantier du n° 48 de `guilds.js`, sur la maison qui porte `chantierDesGuildes`. Le contour d'une maison de lieu est le rectangle de `house` relevé dans l'ordre
 * `[-w/2, -d/2]`, `[w/2, -d/2]`, `[w/2, d/2]`, `[-w/2, d/2]` (VO3) : le côté de rang 0 regarde -z, 1 +x, 2 +z, 3 -x.
 * La menuiserie, la toiture, `awning`, `shutter`, les parties du chantier et leur linteau sont injectés.
 */
import type { Emprise } from '../scene';
import type { AtelierDeBati, PointDeBati } from './atelier';
import type { Devantures } from './devantures';
import { couleur, F, N, W } from './lot';
import type { Menuiserie } from './menuiserie';
import type { Toiture } from './toiture';

/** `awning` et `shutter` de `city.js`, aux signatures du POC, et les parties de `site(48)` et leur linteau. */
export type InjectionDeMaisonDeLieu = Pick<Devantures, 'awning' | 'shutter' | 'partiesDuChantier' | 'linteau'>;

/** Rang du côté du rectangle de `house` qui regarde la direction locale (`nx`, `nz`), un axe signé. */
const coteVers = (nx: number, nz: number) => (nz < 0 ? 0 : nx > 0 ? 1 : nz > 0 ? 2 : 3);

/** Les émissions qui suivent sont de la masse de `emprise`, versants si `versant`. */
const masse = (atelier: AtelierDeBati, emprise: string, versant?: true) => atelier.rattacher(emprise, null, 'masse', versant);

function roof(atelier: AtelierDeBati, emprise: string, x0: number, z0: number, w: number, d: number, h: number, r: number, col: number) {
  const { face, box } = atelier;
  carpentry(atelier, emprise, x0, z0, w, d, h, r);
  for (const s of [-1, 1]) {
    const a = s * (w / 2 + 0.38), b = d / 2 + 0.38;
    masse(atelier, emprise, true);
    face('roof', col, [[a, h - 0.26, -b], [a, h - 0.26, b], [0, h + r, b], [0, h + r, -b]], d / 4, Math.hypot(w / 2, r) / 4);
    masse(atelier, emprise);
    face('lime', F, [[-w / 2, h, (s * d) / 2], [w / 2, h, (s * d) / 2], [0, h + r, (s * d) / 2]], 1, 1, 0, 0, [[0, 0], [w / 4, 0], [w / 8, r / 4]]);
    box(0, h + r * 0.49, s * (d / 2 + 0.03), 0.17, r, 0.17, 'oak', W);
    box(0, h + 0.04, (s * d) / 2, w + 0.42, 0.24, 0.31, 'oak', W);
    box(s * (w / 2 + 0.16), h - 0.27, 0, 0.42, 0.3, d + 0.72, 'oak', W);
    for (const j of [-1, 1]) face('oak', W, [[0, h + r, s * b], [j * a, h - 0.26, s * b], [j * a, h - 0.54, s * b], [0, h + r - 0.32, s * b]], w / 2, 0.2);
    if (w > 5) {
      box(0, h + r * 0.34, s * (d / 2 + 0.08), 0.86, 1.23, 0.1, 'flat', N);
      box(0, h + r * 0.34, s * (d / 2 + 0.15), 0.065, 1.23, 0.1, 'flat', W);
    }
  }
}

/** `carpentry` de `city.js` ; `ox`, `oz` sont l'origine de la `base` courante du POC. */
function carpentry(atelier: AtelierDeBati, emprise: string, ox: number, oz: number, w: number, d: number, h: number, r: number) {
  const { face, box, cyl } = atelier;
  const { PI, sin, cos } = Math;
  const rw = w / 2, rd = d / 2, aged = 0x947257;
  if (w < 4.4) return;
  for (const s of [-1, 1]) {
    const z = s * (rd + 0.106);
    for (const j of [-1, 1]) {
      const x = j * rw * 0.72;
      face('oak', aged, [[j * (w > 5 ? 0.46 : 0), h + 0.15, z], [j * (w > 5 ? 0.46 : 0), h + 0.39, z], [x, h + r * 0.222, z], [x, h + r * 0.222 - 0.22, z]], w * 0.28, 0.14);
      face('oak', W, [[x * 0.67 - 0.095, h, z], [x * 0.67 + 0.095, h, z], [x * 0.67 + 0.095, h + r * 0.5, z], [x * 0.67 - 0.095, h + r * 0.5, z]], 0.115, r * 0.37);
      face('oak', 0x88664f, [[j * (w > 5 ? 0.46 : 0), h + r * 0.5, z], [j * (w > 5 ? 0.46 : 0), h + r * 0.5 + 0.24, z], [x * 0.67, h + r * 0.24 + 0.24, z], [x * 0.67, h + r * 0.24, z]], 0.95, 0.09);
    }
    const Y = h + r * 0.34;
    if (w > 5) {
      face('facades', 0xffe6bc, [[-0.46, Y - 0.61, z + s * 0.038], [0.46, Y - 0.61, z + s * 0.038], [0.46, Y + 0.61, z + s * 0.038], [-0.46, Y + 0.61, z + s * 0.038]], 0.064, 0.079, 0.094, 0.762);
      box(0, Y - 0.66, z, 1.31, 0.119, 0.45, 'oak', aged);
      face('oak', aged, [[-rw * 0.499, h + r * 0.5, z], [rw * 0.499, h + r * 0.5, z], [rw * 0.477, h + r * 0.5 + 0.156, z], [-rw * 0.477, h + r * 0.5 + 0.156, z]], w / 5, 0.09);
    }
  }
  masse(atelier, emprise, true);
  box(0, h + r, 0.01, 0.217, 0.177, d + 0.91, 'roof', 0x695547);
  masse(atelier, emprise);
  if (w > 7.5 && cos(ox * 8.83 + oz * 4.82) > 0.58) {
    const x = rw * 0.74, z = rd * 0.77, H = h + r * 0.31;
    cyl(x, H - 1.45, z, 1.03, 1.59, 'oak', 0x93724f, 1.44, 8);
    cyl(x, H + 0.13, z, 1.44, 2.42, 'lime', 0xb69a78, 1.51, 8);
    for (let k = 0; k < 8; k++) {
      const a = (k * PI) / 4;
      const at = (t: number, y: number): PointDeBati => [x + sin(a) * 1.49 + t * cos(a), y, z + cos(a) * 1.49 - t * sin(a)];
      face('facades', 0xe8cda3, [at(-0.52, H + 0.39), at(0.52, H + 0.39), at(0.52, H + 2.18), at(-0.52, H + 2.18)], 0.073, 0.089, 0.092, 0.762);
    }
    cyl(x, H + 2.39, z, 1.69, 0.27, 'oak', 0x59402b, 1.74, 8);
    masse(atelier, emprise, true);
    cyl(x, H + 2.66, z, 1.95, 1.66, 'roof', 0x494656, 1.02, 8);
    cyl(x, H + 4.32, z, 1.05, 3.31, 'roof', 0x484557, 0.036, 8);
    masse(atelier, emprise);
    cyl(x, H + 7.61, z, 0.086, 1.25, 'flat', 0xa48456, 0.018, 6);
  }
  if (w < 6.6 || d < 5.6 || sin(ox * 8.01 + oz) < -0.35) return;
  const s = sin(ox * 1.17) > 0 ? 1 : -1;
  const x = s * rw * 0.694, y = h + 0.3 * r, z = -rd * 0.31;
  for (const j of [-1, 1]) {
    const b = z + 0.92 * j;
    masse(atelier, emprise, true);
    face('roof', 0x59535a, [[x + s * 0.2, y + 1.07, b], [x * 0.28, y + 1.07, b], [x * 0.28, y + 2.03, z], [x + s * 0.2, y + 2.03, z]], 1.2, 0.51);
    masse(atelier, emprise);
    face('oak', aged, [[x, y - 0.25, b], [x * 0.36, y + 0.6, b], [x * 0.36, y + 1.1, b], [x, y + 1.1, b]], 1.3, 0.57);
  }
  face('facades', 0xe8cda3, [[x, y - 0.17, z - 0.92], [x, y - 0.17, z + 0.92], [x, y + 1.08, z + 0.92], [x, y + 1.08, z - 0.92]], 0.131, 0.125, 0.061, 0.745);
  face('lime', F, [[x, y + 1.06, z - 0.92], [x, y + 1.06, z + 0.92], [x, y + 2, z]], 1, 1, 0, 0, [[0, 0], [0.55, 0], [0.275, 0.5]]);
  box(x, y + 1.07, z, 0.26, 0.12, 2.1, 'oak', W);
}

/** L'habillage `fronts` d'une maison (`buildTrim`, `city.js`), chaque pièce rattachée au côté qu'elle regarde. */
function fronts(atelier: AtelierDeBati, emprise: string, x: number, z: number, w: number, d: number, h: number, style: number, boutique: boolean) {
  const { face, box } = atelier;
  const cote = (k: number) => atelier.rattacher(emprise, k, 'habillage');
  for (const s of [-1, 1]) {
    const rd = s * (d * 0.5 + 0.068), rw = w * 0.5, oak = 0x926b49;
    cote(coteVers(0, s));
    box(0, h * 0.732, rd, w + 0.29, 0.146, 0.26, 'oak', oak);
    cote(coteVers(s, 0));
    box(s * rw, h * 0.732, 0, 0.26, 0.144, d + 0.28, 'oak', oak);
    cote(coteVers(0, s));
    for (const j of [-1, 1]) {
      box(rw * j, h * 0.5, rd, 0.19, h, 0.21, 'oak', 0x735642);
      box(rw * j * 0.85, h * 0.414, rd, 0.21, 0.46, 0.39, 'oak', oak);
    }
    for (const j of [-1, 0, 1]) {
      const u = w * (j * 0.276 + 0.026);
      for (const k of [0.537, 0.811]) {
        const Y = h * k;
        box(u, Y, rd, w * 0.166, 0.096, 0.37, 'oak', 0x996c49);
        if (k === 0.537 && w > 7.2 && Math.sin(x + z * j + s) > 0) {
          for (const b of [-1, 1]) {
            const xx = u + w * 0.11 * b;
            box(xx, Y + h * 0.074, rd, w * 0.055, h * 0.149, 0.106, 'oak', style === 1 ? 0x884735 : 0x736047);
            for (const t of [0.017, 0.116]) box(xx, Y + h * t, rd + s * 0.063, w * 0.062, 0.078, 0.057, 'oak', 0x46342a);
          }
        }
      }
    }
    if (boutique && s === 1) continue;
    const u = -w * 0.237;
    for (const k of [-1, 1]) box(u + k * w * 0.097, h * 0.154, rd, w * 0.025, h * 0.31, 0.254, 'brick', 0x897967);
    for (let k = 0; k < 11; k++) {
      const point = (t: number, R: number): PointDeBati => [u + Math.cos(t) * w * R, h * 0.304 + Math.sin(t) * h * R, rd + s * 0.129];
      const t = (k * Math.PI) / 11, b = t + 0.277;
      face('brick', 0xb69c80, [point(t, 0.084), point(b, 0.084), point(b, 0.119), point(t, 0.119)], 0.11, 0.16);
    }
    box(0.178 * w, h * 0.165, rd, 0.349 * w, 0.14, 0.55, 'stone', 0xb8a690);
    box(u, 0.068, rd, w * 0.24, 0.15, 0.65, 'stone', 0xb09980);
    for (const j of [-1, 1]) {
      const u = j * w * 0.415;
      for (let k = 0; k < 3; k++) {
        const v = u + 0.18 * Math.sin(k * 7.1 + x);
        face('ivy', 0xb3a47e, [[v - 0.43, 0.016, rd + s * 0.106], [v + 0.43, 0.016, rd + s * 0.106], [v + 0.58, 1.07 + k * 0.65, rd + s * 0.102], [v - 0.58, 1.07 + k * 0.65, rd + s * 0.102]], 1, 1);
      }
    }
  }
}

/** `house` du POC sur une emprise relevée `maisonDeLieu` : murs, bandeaux, `houseRoof`, `fronts` et ajouts. Les ajouts
 *  regardent tous le +z local du repère (`archedDoor`, `shutter`, `awning`) ; `boite` est de la masse sans côté. `chantierDesGuildes`
 *  y pose `site(48)` (`guilds.js`) : ses cinq parties à leur place du POC, puis son linteau entier, habillage du côté +z. */
export function house(emprise: Emprise, atelier: AtelierDeBati, toiture: Pick<Toiture, 'flue'>, menuiserie: Pick<Menuiserie, 'archedDoor'>, devantures: InjectionDeMaisonDeLieu): void {
  const { repere, batisseur: maison } = emprise;
  if (maison?.type !== 'maisonDeLieu' || !repere) throw new Error(`house : ${emprise.id} n'est pas une maison de lieu relevée`);
  const { x, z, a, w, d } = repere;
  const { h, style: sh, boutique, rise: r } = maison;
  const { face, box } = atelier;
  const rw = w / 2, rd = d / 2, col = couleur(maison.enduit);

  atelier.base(x, z, a);
  atelier.rattacher(emprise.id, null, 'masse');
  for (const s of [-1, 1]) {
    for (const p of [
      [[-rw, 0, s * rd], [rw, 0, s * rd], [rw, h, s * rd], [-rw, h, s * rd]],
      [[s * rw, 0, rd], [s * rw, 0, -rd], [s * rw, h, -rd], [s * rw, h, rd]],
    ] as PointDeBati[][]) face('facades', col, p, 0.494, 0.494, (sh % 2) * 0.5 + 0.003, (sh < 2 ? 0.5 : 0) + 0.003);
    box(0, h * 0.433, s * rd, w + 0.16, 0.17, 0.22, 'oak', W);
    box(s * rw, h * 0.433, 0, 0.22, 0.17, d + 0.16, 'oak', W);
  }
  // houseRoof
  roof(atelier, emprise.id, x, z, w, d, h, r, couleur(maison.couleurDuToit));
  if (maison.cheminee) {
    // le pignon de la souche de `house` : faîte u = 0 à `h − 0,26 + r + 0,26`, demi-portée `rw + 0,38`
    const H = h - 0.26, R = r + 0.26, pignon = {
      hauteur: (u: number) => H + Math.max(0, R - Math.abs(u) * (R / (rw + 0.38))),
      lignes: () => [{ a: [0, H + R, -rd] as PointDeBati, b: [0, H + R, rd] as PointDeBati, sorte: 'faitage' as const }],
    };
    toiture.flue(emprise.id, x, z, a, w * 0.19, rd * 0.54, H, R, pignon, Math.floor(x * 41 + z * 359), 'place');
  }

  for (const ajout of emprise.ajouts ?? []) {
    atelier.base(x, z, a);
    if (ajout.type === 'boite') {
      atelier.rattacher(emprise.id, null, 'masse');
      box(ajout.x, ajout.y, ajout.z, ajout.w, ajout.h, ajout.d, ajout.matiere, couleur(ajout.couleur));
      continue;
    }
    atelier.rattacher(emprise.id, coteVers(0, 1), 'habillage');
    if (ajout.type === 'porteCintree') menuiserie.archedDoor(ajout.x, ajout.z, ajout.r, ajout.naissance, couleur(ajout.couleur), couleur(ajout.teinte));
    else if (ajout.type === 'volet') devantures.shutter(ajout.x, ajout.y, ajout.z, ajout.w, ajout.h);
    else if (ajout.type === 'auvent') devantures.awning(ajout.x, ajout.y, ajout.z, ajout.w, couleur(ajout.couleur));
  }

  atelier.base(x, z, a);
  fronts(atelier, emprise.id, x, z, w, d, h, sh, boutique);
  if (!maison.chantierDesGuildes) return;
  // au repère de `house`, celui du POC : xk = xP, s = 1 et f = 0 ; le linteau de 9,265 m au centre
  atelier.rattacher(emprise.id, coteVers(0, 1), 'habillage');
  devantures.partiesDuChantier(['accesGauche', 'accesDroit', 'etude', 'etageNeuf', 'echafaudage'], 0, 0, 1, 0);
  devantures.linteau(0, 9.265, 0);
}
