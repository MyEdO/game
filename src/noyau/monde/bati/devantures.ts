/**
 * Devantures du POC d'Ubersreik (`city.js`), portées sur l'atelier injecté (conception V2a-1 § 3.1, rôle `habillage`) :
 * le corps par côté de `dressLanes` au niveau proche (`verge`, `narrow`, `bay`, `streetFront`, garnitures de villa, pans de
 * bois), `streetFront`, `oriel`, `canvasRoof`, `awning` et `shutter`, les bannières murales (`poserBanniere`), les parties de `site(48)` (`guilds.js`)
 * et leur linteau, et `habillerAiles` (`ailes-etroites.js`) pour l'annexe `aile`. Chaque côté lit l'emprise relevée :
 * `cotesAveugles`, `devantsLibres` (`open()` aux rayons de `narrow` et de `bay`), `sansAuvent`, l'annexe, la `graine` et
 * ses `ajouts`, posés au repère du côté (conception V2a-1 E3-D § 3.1, § 3.2, § 3.5). La menuiserie est `joinery`, à qui
 * `canvasRoof` est injecté.
 */
import type { Emprise, Scene } from '../scene';
import type { AtelierDeBati, PointDeBati } from './atelier';
import { couleur, F, G, lotDe, N, type Plan, W } from './lot';
import { poserAbri } from './abri';
import { baiesDeTaudis } from './baiesDeTaudis';
import { delabrer } from './delabrement';
import { poserEchafaudage } from './echafaudage';
import { poserPasserelle } from './passerelle';
import { poserPassageCouvert } from './passageCouvert';
import { joinery, type InjectionDeMenuiserie, type Menuiserie, type Onglet } from './menuiserie';
import { poserMascaron } from './mascaron';
import { fenetreDuRez } from './modelesDeFenetre';
import { porteAPoser } from './modelesDePorte';
import { poserBanniere } from './bannieres';
import { poserPortail } from './portail';
import { poserPorteDeCharge } from './porteDeCharge';
import { poserGuichet } from './guichet';
import { poseDesAppliques } from './appliques';
import { poserLesAppuis } from './encorbellement';
import { encombrementDHabillage, estHabillageDeMur, niveauDeLaCabane } from '../../../data/schemas/grammaire/encombrementDesAjouts';
import type { MaisonMarchande } from './comble';

type SceneDuReleve = Pick<Scene, 'metresPerTile' | 'origineDuReleve'>;

function ongletsDeRive(anneau: Plan[], aveugles: Set<number>): Onglet[] {
  const n = anneau.length;
  const angles = anneau.map(([x, z], i) => {
    const precedent = (i + n - 1) % n;
    if (aveugles.has(precedent) || aveugles.has(i)) return 0;
    const [a, b] = anneau[precedent], [c, d] = anneau[(i + 1) % n];
    const ux = x - a, uz = z - b, vx = c - x, vz = d - z;
    return Math.tan(Math.atan2(ux * vz - uz * vx, ux * vx + uz * vz) / 2);
  });
  // Aux rentrants, les deux coupes d'un côté doivent rester dans le même ordre au bord du débord.
  const profondeurs = anneau.map(([x, z], i) => {
    const j = (i + 1) % n, [X, Z] = anneau[j];
    const rentrant = Math.max(0, -angles[i], -angles[j]);
    return rentrant ? Math.min(0.32, 0.42 * Math.hypot(X - x, Z - z) / rentrant) : 0.32;
  });
  return angles.map((angle, i) => {
    const precedent = (i + n - 1) % n;
    const profondeur = Math.min(profondeurs[precedent], profondeurs[i], 0.56 / Math.max(1, Math.abs(angle)));
    return { profondeur, avance: profondeur * angle, bout: aveugles.has(precedent) || aveugles.has(i) };
  });
}

/** Les parties de `site(48)` qu'un ajout `partiesDuChantier` pose. */
type PartiesDuChantier = Extract<NonNullable<Emprise['ajouts']>[number], { type: 'partiesDuChantier' }>['parties'];

/** L'étendue en x de chaque partie au repère de `house` du POC (`site(48)` de `guilds.js`), demi-largeurs comprises : `etude`
 *  des poteaux intérieurs ±1,209 et de la lanterne (−1,332, verre de rayon 0,103), centrée sur la porte qui porte la
 *  balance ; les accès de leurs planches (±2,825, largeur 3,436) ; `etageNeuf` de sa poutre (−1,509, largeur 6,156) ;
 *  `echafaudage` du plancher le plus large (2,857, largeur 3,163 + 0,287) et de ses planches de pied (2,825 − 1,718). */
const ETENDUE_DES_PARTIES: Readonly<Record<PartiesDuChantier[number], Plan>> = {
  etude: [-1.435, 1.435],
  accesGauche: [-4.543, -1.107],
  accesDroit: [1.107, 4.543],
  etageNeuf: [-4.587, 1.569],
  echafaudage: [1.132, 4.582],
};

export interface Devantures {
  /** Le corps par côté de `dressLanes` pour une maison marchande sans annexe, au niveau proche. */
  dressLanes(emprise: Emprise, scene: SceneDuReleve, entreeTracee: boolean): void;
  /** Les ajouts d'une tour à vis extérieure, posés à l'aplomb du rez : la tour les resserre avec son fût. */
  habillerTour(emprise: Emprise, scene: SceneDuReleve): void;
  /** `habillerAiles` pour une maison marchande d'annexe `aile`. */
  habillerAiles(emprise: Emprise, scene: SceneDuReleve): void;
  readonly menuiserie: Menuiserie;
}

/** `delabrementDe` : l'usure de l'emprise que porte l'atelier. */
export function devantures(atelier: AtelierDeBati, delabrementDe: InjectionDeMenuiserie['delabrementDe']): Devantures {
  const { base, pt, face, box, cyl, panel } = atelier;
  const PI = Math.PI, { sin, cos, abs, floor, hypot } = Math;

  function canvasRoof(x: number, y: number, z: number, w: number, drop: number, reach: number, stripes: number, tint: number) {
    const s = Math.sign(reach);
    const at = (u: number, v: number): PointDeBati => {
      const scallop = 0.5 + 0.5 * cos(u * stripes * 2 * PI);
      return [x + w * (u - 0.5), y - drop * v - 0.145 * sin(PI * v) - 0.125 * sin(PI * u) + (0.028 * scallop - 0.014) * v, z + v * reach];
    };
    const cut = (u: number): PointDeBati => {
      const p = at(u, 1);
      p[1] -= 0.139 + 0.089 * (0.5 - 0.5 * cos(u * stripes * 2 * PI)) + 0.017 * sin(17 * u);
      p[2] += s * (0.026 * sin(23 * u) + 0.033);
      return p;
    };
    for (let i = 0; i < stripes * 4; i++) {
      const u = i / (stripes * 4), v = (i + 1) / (stripes * 4);
      const c = floor(i / 4) % 2 === 0 ? tint : drop > 1.5 ? 0x729686 : 0xd9c298;
      for (let j = 0; j < 5; j++) {
        const a = j / 5, b = (j + 1) / 5;
        face('lime', c, [at(u, b), at(v, b), at(v, a), at(u, a)], w * (v - u) * 0.36, 0.15, u * w * 0.36, (1 - b) * 0.75);
      }
      face('lime', c, [cut(u), cut(v), at(v, 1), at(u, 1)], w * (v - u) * 0.36, 0.09, u * w * 0.36, 0.91);
    }
  }

  let grilles: readonly { x: number; y: number; w: number; h: number }[] = [];
  const estGrillee = (x: number, y: number) => grilles.some((g) => Math.abs(g.x - x) < g.w / 2 && Math.abs(g.y - y) < g.h / 2);
  const menuiserie = joinery(atelier, { canvasRoof, delabrementDe, estGrillee });
  const detail = menuiserie;
  const appliques = poseDesAppliques(atelier);

  function oriel(x: number, y: number, span: number, paint: number) {
    const w = span * 0.5, t = w * 0.63;
    const plan: Plan[] = [[-w, 0.14], [-t, 0.78], [t, 0.78], [w, 0.14]];
    function band(lo: number, hi: number, mat: string, colour: number, out = 0) {
      for (let i = 0; i < 3; i++) {
        const p = (j: number, h: number): PointDeBati => [x + plan[j][0] * (1 + out), y + h, plan[j][1] + out];
        face(mat, colour, [p(i, lo), p(i + 1, lo), p(i + 1, hi), p(i, hi)], 0.62, 0.76);
      }
    }
    band(-0.1, 0.12, 'oak', 0x60432f, 0.048);
    band(0.12, 0.42, 'lime', paint);
    band(0.42, 1.58, 'lattice', 0x8e795a);
    band(1.58, 1.76, 'oak', W, 0.042);
    band(0.39, 0.49, 'oak', 0x876142, 0.045);
    for (const [u, v] of plan) box(x + u, y + 0.87, v, 0.093, 1.69, 0.097, 'oak', W);
    for (const s of [-1, 1]) {
      box(x + s * t * 0.34, y + 1.04, 0.8, 0.047, 1.17, 0.064, 'oak', W);
      box(x + s * t, y - 0.14, 0.355, 0.175, 0.21, 0.804, 'oak', 0x835837);
      box(x + s * t, y - 0.34, 0.28, 0.147, 0.31, 0.52, 'oak', W);
      box(x + s * t, y - 0.53, 0.19, 0.121, 0.22, 0.38, 'oak', W);
    }
    box(x, y + 1.27, 0.8, t * 2, 0.056, 0.073, 'oak', W);
    face('roof', 0x4a514f, [[x - w - 0.16, y + 1.71, 0.94], [x + w + 0.16, y + 1.71, 0.94], [x + w + 0.16, y + 2.21, 0], [x - w - 0.16, y + 2.21, 0]], 1, 0.5);
    box(x, y + 1.7, 0.91, span + 0.27, 0.12, 0.17, 'oak', 0x795335);
  }

  function streetFront(type: string, len: number, story: number, h: number, seed: number, etageEnRetrait = false) {
    if (len < 5 || h < 5.1) return;
    if (type === 'marchand' || type === 'place') {
      if (seed % 3 === 0) oriel(-0.15 * len, story + 0.16, Math.min(3.21, len * 0.39), seed % 2 ? 0xa57442 : 0x833e28);
    } else if (type === 'villas' && len > 6) {
      const w = Math.min(len * 0.73, 5.6);
      box(0, story + 0.19, 0.48, w, 0.196, 1.12, 'stone', 0xd1c1a8);
      for (const y of [0.31, 1.12, 1.19]) box(0, story + y, 0.98, w, 0.054, 0.064, 'flat', N);
      const n = Math.round(w / 0.24);
      for (let k = 0; k <= n; k++) {
        const x = w * (k / n - 0.5);
        box(x, story + 0.74, 0.98, 0.038, 1, 0.038, 'flat', N);
        if (k % 2 === 0) cyl(x, story + 1.17, 0.98, 0.061, 0.14, 'flat', G, 0.008, 6);
      }
      for (const s of [-1, 1]) {
        box((s * w) / 2, story + 1.16, 0.54, 0.07, 0.07, 1, 'flat', N);
        box(s * w * 0.36, story - 0.04, 0.32, 0.38, 0.35, 0.72, 'brick', F);
      }
    } else if (type === 'dawi') {
      const y = etageEnRetrait ? story - 0.22 : story + 0.17;
      const ancrage = etageEnRetrait ? 0.06 : 0;
      for (const s of [-1, 1]) {
        const x = s * (len / 2 - 0.28);
        box(x, y * 0.49, 0.26 - ancrage, 0.38, y, 0.43 + 2 * ancrage, 'stone', 0x8c8275);
        for (let i = 0; i < 3; i++) box(x - s * i * 0.11, y - (etageEnRetrait ? 0.44 : 0.46) + i * 0.18, 0.24, 0.46 + i * 0.23, 0.176, 0.52, 'brick', 0x948878);
        for (const j of [0.48, y - 0.62]) box(x, j, 0.279, 0.48, 0.083, 0.46, 'flat', 0xab793b);
      }
      box(0, y + 0.11, 0.23 - ancrage, len, 0.21, 0.45 + 2 * ancrage, 'oak', 0x5d4834);
      const z = etageEnRetrait ? 0.456 : 0.468;
      for (let x = -len / 2 + 0.34; x < len / 2 - 0.32; x += 0.64)
        face('flat', 0xac7b42, [[x - 0.117, y + 0.11, z], [x, y + 0.199, z], [x + 0.117, y + 0.11, z], [x, y + 0.022, z]]);
    } else if (type === 'quais') {
      for (const x of [-0.38, 0.38]) {
        box(x * len, h * 0.5, 0.135, 0.21, h, 0.39, 'oak', 0x634831);
        for (let i = 0; i < 3; i++) box(x * len, 0.46 + i * 0.21, 0.156, 0.23, 0.093, 0.438, 'flat', 0x493d32);
      }
      for (const k of [-1, 1]) box(k * 0.65, story + 1.21, 0.19, 1.27, 2.2, 0.19, 'oak', k < 0 ? 0x62412d : 0x725440);
      for (const y of [0.45, 2]) box(0, story + y, 0.32, 2.74, 0.117, 0.13, 'flat', N);
      box(0, story + 0.13, 0.34, 3.01, 0.22, 0.89, 'oak', W);
    } else if (type === 'artisan' && seed % 3 === 1) {
      canvasRoof(-len * 0.18, story - 0.15, 0.19, Math.min(3.42, len * 0.54), 0.49, 1.35, 5, seed % 2 ? 0x54604c : 0x895543);
      for (const s of [-1, 1]) box(-len * 0.18 + s * Math.min(1.57, len * 0.245), story - 0.68, 0.83, 0.079, 0.119, 1.54, 'oak', W);
    } else if (type === 'taudis') {
      for (let j = 0; j < 4; j++) {
        const x = -len * 0.32 + j * 0.67, y = story + 1.04 + 0.09 * sin(j * 8 + seed);
        face('lime', [0xbba68c, 0x714939, 0x5b6258, 0x867b64][j], [[x, y - 0.86, 1.04], [x + 0.54, y - 0.81, 1.07], [x + 0.57, y, 0.97], [x, y, 0.97]], 0.46, 0.39);
      }
    }
  }

  function shutter(x: number, y: number, z: number, w: number, h: number) {
    const [ox, , oz] = pt(0, 0, 0);
    detail.windowAt(x, y, z, w, h, 0x76513b, Math.floor(ox + oz + x + y), undefined);
  }

  function awning(x: number, y: number, z: number, w: number, color: number, modele?: MaisonMarchande['auvents']) {
    if (modele === 'bardeaux') return detail.auvent(x, y, z, w, 0.55, 1.4);
    canvasRoof(x, y, z, w, 0.45, 1.91, 9, color);
    box(x, y - 0.54, z + 1.846, w, 0.084, 0.093, 'oak', W);
    for (const s of [-1, 1]) box(x + s * (w / 2 - 0.06), (y - 0.5) / 2, z + 1.85, 0.093, y - 0.42, 0.093, 'oak', W);
  }

  /** `dark` de `guilds.js`, le bois sombre du linteau et de la poutre d'étage. */
  const sombre = 0x513627;

  /** Les `parties` de `site(48)`, un point (x, y, z) du POC posé en (xk + s·(x − xP), y, z − f) : s met à l'échelle les
   *  positions et les largeurs en x, ni les rayons ni les hauteurs. */
  function partiesDuChantier(parties: PartiesDuChantier, xk: number, xP: number, s: number, f: number, sansFenetres?: boolean) {
    const { rod, hoop } = atelier;
    const oak = 0x90613e, pine = 0xc99a67, tar = 0x382c23, brass = 0xe9b657, sides = [-1, 1];
    const X = (x: number) => xk + s * (x - xP), L = (w: number) => s * w, Z = (z: number) => z - f;
    const P = (x: number, y: number, z: number): PointDeBati => [X(x), y, Z(z)];
    const boards = (x: number, y: number, z: number, w: number, h: number, n: number, paint: number) => {
      box(X(x), y, Z(z - 0.05), L(w), h, 0.084, 'ash', tar);
      for (let i = 0; i < n; i++) box(X(x), y - h / 2 + (h * (i + 0.5)) / n, Z(z + 0.008 * sin(i * 12.7)), L(w), h / n - 0.011, 0.083, 'worn', paint, 1.7);
    };
    const poteau = (u: number) => {
      box(X(u), 1.614, Z(4.799), L(0.19), 3.226, 0.527, 'oak', oak);
      box(X(u), 1.617, Z(5.107), L(0.194), 3.234, 0.23, 'ash', sombre);
      box(X(u), 0.19, Z(5.107), L(0.262), 0.381, 0.31, 'stone', 0xb7a586);
    };
    const acces = (sens: number) => {
      boards(sens * 2.825, 1.625, 5.003, 3.436, 3.217, 15, 0x885738);
      detail.porteDeFacade('coupee', { x: X(sens * 2.729), z: Z(5.076), largeur: 1.136, hauteur: 2.1, pierre: 0xcbbc9e, bois: sens < 0 ? 0x604231 : 0x42554b });
      poteau(sens * 4.381);
    };
    for (const partie of parties) {
      if (partie === 'accesGauche') acces(-1);
      else if (partie === 'accesDroit') acces(1);
      else if (partie === 'etude') {
        for (const sens of sides) poteau(sens * 1.209);
        detail.lantern(X(-1.332), 2.342, Z(5.133));
        const debut = atelier.pieces.length;
        const plate = 4.797;
        cyl(X(0), 1.832, Z(plate), 0.025, 0.609, 'iron', brass);
        cyl(X(0), 1.835, Z(plate), 0.149, 0.063, 'iron', brass, 0.086);
        hoop(X(0), 2.348, Z(plate), 0.082, brass, 0.015);
        for (const sens of sides) {
          rod(P(0, 2.273, plate), P(sens * 0.337, 2.205, plate), 0.039, 0.042, brass, 'iron');
          for (const k of sides) rod(P(sens * 0.321, 2.207, plate), P(sens * 0.321 + k * 0.139, 1.956, plate), 0.012, 0.013, brass, 'iron');
          cyl(X(sens * 0.321), 1.87, Z(plate), 0.036, 0.087, 'iron', brass, 0.153);
          cyl(X(sens * 0.321), 1.954, Z(plate), 0.161, 0.015, 'iron', brass);
        }
        for (let i = debut; i < atelier.pieces.length; i++) atelier.pieces[i].ornement = true;
      } else if (partie === 'etageNeuf') {
        boards(-1.549, 4.642, 4.946, 5.975, 2.122, 12, 0x9b6946);
        if (!sansFenetres) for (const x of [-3.02, 0]) detail.windowAt(X(x), 4.69, Z(5.021), L(1.95), 1.543, 0x46584b, 6, undefined);
        for (const x of [-4.354, -1.519, 1.4]) box(X(x), 4.617, Z(5.039), L(0.213), 2.283, 0.251, 'oak', oak);
        box(X(-1.509), 5.811, Z(4.886), L(6.156), 0.22, 1.146, 'oak', sombre);
      } else {
        for (const x of [1.526, 2.744, 4.18]) box(X(x), 5.539, Z(5.082), L(0.159), 4.382, 0.213, 'ash', pine);
        for (const y of [5.801, 7.743]) box(X(2.823), y, Z(5.082), L(3.084), 0.178, 0.227, 'ash', pine);
        rod(P(1.62, 5.91, 5.06), P(2.665, 7.655, 5.06), 0.14, 0.176, pine);
        for (const x of [1.67, 3.988]) {
          cyl(X(x), 0, Z(6.358), 0.088, 7.137 + 0.082 * x, 'ash', pine, 0.074);
          for (const y of [2.83, 5.18]) {
            rod(P(x, y - 1.02, 6.358), P(x, y, 5.444), 0.116, 0.143, oak);
            box(X(x), y, Z(5.671), L(0.151), 0.137, 1.928, 'ash', pine);
            for (let j = 0; j < 4; j++) cyl(X(x), y - 0.062 + j * 0.048, Z(6.358), 0.117, 0.031, 'worn', 0xab875c);
          }
        }
        for (const y of [2.963, 5.313]) {
          for (let j = 0; j < 6; j++) box(X(2.857), y, Z(5.267 + j * 0.207), L(3.163 + cos(j * 2.43) * 0.287), 0.087, 0.201, 'worn', pine);
          box(X(2.856), y + 0.87, Z(6.355), L(3.172), 0.092, 0.123, 'ash', oak);
          rod(P(1.634, y, 6.328), P(4.042, y + 2.172, 6.328), 0.124, 0.122, pine);
        }
        for (const sens of sides) rod(P(2.033 + sens * 0.24, 0, 7.116), P(2.033 + sens * 0.24, 3.676, 6.319), 0.083, 0.076, oak);
        for (let i = 1; i <= 11; i++) box(X(2.033), i * 0.303, Z(7.107 - i * 0.0657), L(0.568), 0.055, 0.094, 'ash', pine);
        for (let j = 0; j < 4; j++) box(X(2.789), 5.421 + j * 0.112, Z(5.558), L(2.372 + 0.13 * j), 0.104, 0.343, 'worn', pine);
      }
    }
  }

  function linteau(xk: number, w: number, f: number) {
    box(xk, 3.289, 4.917 - f, w, 0.27, 1.062, 'ash', sombre);
  }

  /** Les `ajouts` du côté, posés à son repère ; un `partiesDuChantier` pose ses parties à l'échelle et au centre de leur
   *  union au POC, sur sa longueur utile `longueurM` centrée en `x`, puis leur linteau (conception V2a-1 E3-D § 3.1). */
  function poserLesAjouts(ajouts: readonly NonNullable<Emprise['ajouts']>[number][], h: number, maison: MaisonMarchande, placer?: (y: number, niveau?: number) => void) {
    const { sansFenetres, fenetres, auvents } = maison;
    for (const ajout of ajouts) {
      placer?.('y' in ajout ? ajout.y : 0, ajout.type === 'boite' ? ajout.acces?.niveau : ajout.type === 'passerelle' ? ajout.niveau : undefined);
      if (ajout.type === 'boite') box(ajout.x, ajout.y, ajout.z, ajout.w, ajout.h, ajout.d, ajout.matiere, couleur(ajout.couleur));
      else if (ajout.type === 'porteDeFacade') detail.porteDeFacade(ajout.modele, porteAPoser(ajout));
      else if (ajout.type === 'portail') poserPortail(atelier, ajout, h);
      else if (ajout.type === 'mascaron') poserMascaron(atelier, ajout);
      else if (ajout.type === 'applique') appliques.applique(ajout.modele, { ...ajout, pierre: couleur(maison.pierre), toit: couleur(maison.couleurDuToit), enduit: couleur(maison.enduit) });
      else if (ajout.type === 'etai') appliques.etai(ajout);
      else if (ajout.type === 'cabane') atelier.horsDuMur(() => appliques.cabane({ ...ajout, y: niveauDeLaCabane(ajout, maison.story) * maison.story, ...(maison.ossatureBois === 'mortar' && { enduit: couleur(maison.enduit) }) }));
      else if (ajout.type === 'traverse') appliques.traverse(ajout);
      else if (ajout.type === 'echafaudage') atelier.horsDuMur(() => poserEchafaudage(atelier, ajout));
      else if (ajout.type === 'abri') atelier.horsDuMur(() => poserAbri(atelier, ajout));
      else if (ajout.type === 'passerelle') atelier.horsDuMur(() => poserPasserelle(atelier, ajout, ajout.niveau * maison.story + (ajout.sureleveM ?? 0), maison.delabrement));
      else if (ajout.type === 'porteDeCharge') poserPorteDeCharge(atelier, ajout);
      else if (ajout.type === 'guichet') poserGuichet(atelier, ajout);
      else if (ajout.type === 'passageCouvert') atelier.horsDuMur(() => poserPassageCouvert(atelier, detail, maison, ajout));
      else if (ajout.type === 'fenetre') {
        if (sansFenetres) continue;
        if (ajout.vitrail) {
          detail.vitrail(ajout.vitrail, ajout.x, ajout.y, ajout.z, ajout.w, ajout.h);
          continue;
        }
        const poser = ajout.cintree ? detail.fenetreCintree : detail.windowAt;
        poser(ajout.x, ajout.y, ajout.z, ajout.w, ajout.h, couleur(ajout.couleur), ajout.graine, ajout.volets, fenetres);
      } else if (ajout.type === 'lanterne') detail.lantern(ajout.x, ajout.y, ajout.z, ajout.modele);
      else if (ajout.type === 'volet') shutter(ajout.x, ajout.y, ajout.z, ajout.w, ajout.h);
      else if (ajout.type === 'auvent') awning(ajout.x, ajout.y, ajout.z, ajout.w, couleur(ajout.couleur), auvents);
      else if (ajout.type === 'enseignePeinte') detail.fascia(ajout.x, ajout.y, ajout.z, ajout.w, ajout.h, ajout.texte, couleur(ajout.couleur), ajout.cadre);
      else if (ajout.type === 'enseigneSuspendue') {
        const { x, y, z, w, h, image, montage } = ajout;
        const matiere = 'enseigne-image:enseignes/' + image;
        const haut = y + h, fer = 0x443d37;
        const epaisseur = 0.09 * h, traverse = haut - epaisseur / 2;
        const consoleEnFer = (u: number, portee: number) => {
          const levee = Math.min(0.42, 0.4 * Math.max(0, portee));
          box(u, traverse + levee / 2, 0.015, 0.125, levee + 0.16, 0.085, 'iron', fer);
          atelier.rod([u, traverse, -0.055], [u, traverse, portee], 0.06, montage === 'applique' ? 0.05 : epaisseur, fer, 'iron');
          if (portee > 0.12) atelier.rod([u, traverse + levee, 0.035], [u, traverse, portee * 0.73], 0.043, 0.043, fer, 'iron');
        };
        if (montage === 'applique') {
          panel(matiere, 0xffffff, x, y, z, w, h);
          box(x, traverse, z - 0.032, w + 0.08, epaisseur, 0.06, 'iron', fer);
          for (const sens of [-1, 1]) consoleEnFer(x + sens * 0.36 * w, z - 0.025);
        } else {
          const bout = z + (montage === 'potence' ? w : 0.85 * w);
          const fond = montage === 'potence' ? z : bout - w;
          for (const [de, a] of [[bout, fond], [fond, bout]]) face(matiere, 0xffffff, [[x, y, de], [x, y, a], [x, haut, a], [x, haut, de]]);
          if (montage === 'potence') consoleEnFer(x - 0.032, bout + 0.045);
        }
      } else if (ajout.type === 'banniereMurale') poserBanniere(atelier, ajout);
      else {
        const de = Math.min(...ajout.parties.map((p) => ETENDUE_DES_PARTIES[p][0])), a = Math.max(...ajout.parties.map((p) => ETENDUE_DES_PARTIES[p][1]));
        const s = Math.min(1, ajout.longueurM / (a - de));
        // f = 4,5 : la façade +z de `house` au POC, où `site(48)` est posé ; 9,265 : la largeur du linteau au POC
        partiesDuChantier(ajout.parties, ajout.x, (de + a) / 2, s, 4.5, sansFenetres);
        linteau(ajout.x, Math.min(ajout.longueurM, s * 9.265), 4.5);
      }
    }
  }

  /** Pose l'atelier au milieu du côté `j` d'un `anneau` du lot, la rue en +z ; rend la longueur du côté. */
  function auCote({ x, z, a }: NonNullable<Emprise['repere']>, anneau: readonly Plan[], j: number) {
    const [u, v] = anneau[j], [U, V] = anneau[(j + 1) % anneau.length];
    base(x, z, a);
    const [cx, , cz] = pt((u + U) / 2, 0, (v + V) / 2);
    base(cx, cz, a + Math.atan2(v - V, u - U));
    return hypot(U - u, V - v);
  }

  function habillerTour(emprise: Emprise, scene: SceneDuReleve) {
    const { maison, repere, ring } = lotDe(emprise, scene);
    for (let j = 0; j < ring.length; j++) {
      atelier.rattacher(emprise.id, j, 'habillage');
      auCote(repere, ring, j);
      poserLesAjouts((emprise.ajouts ?? []).filter((ajout) => ajout.cote === j), maison.h, maison);
    }
  }

  function dressLanes(emprise: Emprise, scene: SceneDuReleve, entreeTracee: boolean) {
    const { maison, repere, ring, niveaux, color, comble } = lotDe(emprise, scene);
    const annexe = maison.aile || maison.gabarit;
    if (annexe && !niveaux && !emprise.ajouts?.some((p) => p.type === 'portail' || p.type === 'enseigneSuspendue')) return;
    const { x: X, z: Z } = repere;
    const { genre: type, floors, h, style: st } = maison;
    const seed = emprise.graine;
    const aveugles = new Set(emprise.cotesAveugles), sansAuvent = new Set(emprise.sansAuvent);
    const etroite = new Set(emprise.devantsLibres?.etroite), baie = new Set(emprise.devantsLibres?.baie);
    const enRue = type === 'artisan' || type === 'marchand' || type === 'place';
    const militaire = type === 'roc' || type === 'bastion';
    const onglets = maison.toit && maison.fenetresManuelles && !militaire && !annexe ? ongletsDeRive(ring, aveugles) : undefined;
    for (let j = 0; j < ring.length; j++) {
      const [u, v] = ring[j], [U, V] = ring[(j + 1) % ring.length];
      const len = hypot(U - u, V - v);
      const ajouts = (emprise.ajouts ?? []).filter((ajout) => ajout.cote === j);
      grilles = ajouts.flatMap((a) => (a.type === 'applique' && a.modele === 'barreaux' ? [a] : []));
      const court = len < 1.53 && !ajouts.length;
      if (aveugles.has(j) || (court && !onglets)) continue;
      atelier.rattacher(emprise.id, j, 'habillage');
      const placer = (anneau: Plan[]) => auCote(repere, anneau, j);
      const ancrer = niveaux ? (y: number, niveau?: number) =>
        placer((niveau === undefined ? niveaux.find((n) => y >= n.bas && y < n.haut) : niveaux[niveau])?.anneau ?? ring) : undefined;
      placer(ring);
      if (onglets) {
        detail.verge(len, comble.profil([u, v], [U, V]), h, color, seed, {
          debut: onglets[j], fin: onglets[(j + 1) % ring.length], planches: maison.couverture === 'planchesARecouvrement',
        });
        if (court) continue;
      }
      if (annexe && !niveaux) {
        poserLesAjouts(ajouts.filter((p) => p.type === 'portail' || p.type === 'enseigneSuspendue'), h, maison);
        continue;
      }
      poserLesAjouts(ajouts, h, maison, ancrer);
      if (annexe) continue;
      if (maison.delabrement) for (let f = 0; f < floors; f++) {
        const mur = niveaux?.[f].mur?.ossatureBois ?? maison.ossatureBois, planches = mur === 'worn', pied = maison.soubassementM ?? (maison.ossatureBois ? 0.57 : 0.74);
        if ((!planches && mur !== 'mortar') || (!f && baie.has(j))) continue;
        const longueur = niveaux ? placer(niveaux[f].anneau) : len, travees = Math.max(1, Math.round(longueur / 5.3)), pas = longueur / travees, bas = f * maison.story;
        delabrer(atelier, maison, {
          degre: maison.delabrement, longueur, bas: Math.max(pied, bas) + 0.1, haut: f === floors - 1 ? h : bas + maison.story, enduit: !planches, teinte: couleur((niveaux?.[f].mur ?? maison).enduit), ajouts, graine: seed, cote: j,
          baies: !f && etroite.has(j) ? [{ x: 0, demi: 1.4, bas: 0, haut: maison.story }] : maison.sansFenetres || maison.fenetresManuelles ? [] 
            : type === 'taudis' ? baiesDeTaudis(maison, longueur, j, seed, ajouts).map((o) => ({ ...o, demi: o.demi + 0.35, bas: o.bas - 0.3, haut: o.haut + 0.35 }))
            : Array.from({ length: travees }, (_, k) => ({ x: longueur / 2 - (k + 0.5) * pas, demi: 0.85, bas: bas + 0.85, haut: bas + 2.4 })),
        });
      }
      if (niveaux) placer(ring);
      /** Le retrait du niveau `n` de ce côté, en son milieu. */
      const retrait = (n: number) => maison.retraitsDeNiveau?.reduce((somme, r) => r.niveau === n && r.cote === j ? somme + r.retraitM + (r.biaisM ?? 0) / 2 : somme, 0) ?? 0;
      if (maison.appuis) {
        const prises = ajouts.filter(estHabillageDeMur).map((p) => ({ p, e: encombrementDHabillage(p, maison) }));
        const pris = (x: number, demi: number, bas: number, haut: number) => prises.some(({ p, e }) =>
          Math.abs(p.x + (e.decalage ?? 0) - x) < e.demi + demi && e.bas < haut && e.haut > bas);
        for (let f = 1; f < floors; f++) {
          poserLesAppuis(atelier, maison.appuis, niveaux ? placer(niveaux[f - 1].anneau) : len, f * maison.story, retrait(f - 1) - retrait(f), pris, seed + 7 * j + f, maison.delabrement);
        }
      }
      if (niveaux) placer(ring);
      const compose = ajouts.some((ajout) => ajout.type === 'porteDeFacade' || ajout.type === 'portail' || ajout.type === 'partiesDuChantier');
      const toile = !ajouts.some((ajout) => ajout.type === 'auvent');
      const travees = () => {
        const count = Math.max(1, Math.round(len / 8.35)), span = len / count;
        for (let k = 0; k < count; k++)
          detail.bay(-len / 2 + span * (k + 0.5), span, story, floors, h, type, (abs(floor(X * 71 + Z * 547 + j * 113)) + k * 11) % 337, sansAuvent.has(j), toile, maison);
      };
      const story = niveaux ? maison.story : (h - 0.32) / floors;
      if (maison.ossatureBois) {
        if (!onglets && len > 2.74) detail.verge(len, comble.profil([u, v], [U, V]), h, color, seed, maison.delabrement ? 0.62 : 0.46, maison.sansFenetres, true);
        if (compose || maison.sansFenetres) continue;
        if (baie.has(j)) travees();
        else if (etroite.has(j)) detail.narrow(len, story, floors, h, seed + j, maison, !baie.size && j === Math.min(...etroite));
        continue;
      }
      // G1 : un côté composé ne garde que sa rive ; G1' : un côté à `auvent` n'a pas d'autre auvent (§ 3.5)
      const O = 0x8a674e;
      if (len <= 4.5 && floors > 1 && enRue) {
        if (etroite.has(j) && !compose && !maison.sansFenetres) detail.narrow(len, story, floors, h, seed + j, maison);
        continue;
      }
      if (len < 2.74) continue;
      if (!onglets && !maison.couronne && len > (militaire ? 2.74 : 3.1)) detail.verge(len, comble.profil([u, v], [U, V]), h, color, seed,
        militaire ? 0.46 : 0.823, maison.sansFenetres || maison.fenetresManuelles, militaire, maison.fenetres);
      if (compose || maison.parement) continue;
      if (len > 4.5 && floors > 1 && enRue && baie.has(j) && !maison.sansFenetres) {
        travees();
        continue;
      }
      const longueur = (f: number) => niveaux ? placer(niveaux[f].anneau) : len;
      if (floors > 1 && !maison.sansFenetres) {
        streetFront(type, longueur(type === 'artisan' || type === 'dawi' ? 0 : 1), story, h, Math.abs(Math.floor(X + Z + j)),
          type === 'dawi' && retrait(1) > retrait(0));
      }
      const montants = (poser: (longueur: number, y: number, hauteur: number) => void) => {
        if (!niveaux) return poser(len, h / 2, h);
        for (const { anneau, bas, haut } of niveaux) poser(placer(anneau), (bas + haut) / 2, haut - bas);
      };
      if (militaire || type === 'villas' || type === 'dawi') {
        const villa = type === 'villas', dwarf = type === 'dawi', tint = villa ? 0xebd4b0 : dwarf ? 0x888684 : couleur(maison.pierre);
        const [appareil, moulure] = villa ? ['ashlar', 'ashlar'] : ['stone', 'brick'];
        box(0, 0.27, 0, longueur(0) + 0.13, 0.53, 0.42, appareil, tint);
        box(0, h - 0.19, 0.0225, longueur(floors - 1) + 0.32, 0.37, 0.525, moulure, tint);
        montants((l, y, hauteur) => box(l / 2, y, 0.016, 0.41, hauteur, 0.47, appareil, tint));
        for (let f = 1; f < floors; f++) box(0, story * f, 0.087, longueur(f) + 0.21, 0.184, 0.31, moulure, tint);
        const travees = (l: number) => {
          const count = Math.max(1, Math.round(l / 8.6)), span = l / count, bays = Math.max(1, Math.round(span / (villa || dwarf ? 2.87 : 3.67)));
          return { count, span, bays };
        };
        const pied = longueur(0);
        if (!entreeTracee && pied > 3.1 && floors > 1) {
          const { span, bays } = travees(pied);
          const doorX = pied / 2 - (span * (Math.floor(bays / 2) + 0.5)) / bays;
          const debut = atelier.pieces.length;
          const largeur = dwarf ? 2.08 : 1.68, hauteur = dwarf ? 2.285 : 2.795;
          for (const s of [-1, 1]) box(doorX + s * (largeur / 2 + 0.09), hauteur / 2, 0.107, 0.18, hauteur, 0.29, moulure, tint);
          box(doorX, hauteur + 0.115, 0.132, dwarf ? 2.63 : 2.31, 0.23, 0.46, appareil, tint);
          if (dwarf) {
            box(doorX, 2.905, 0.315, 0.82, 0.83, 0.31, 'stone', 0x726150);
            panel('docks', 0xf3c278, doorX, 2.53, 0.49, 0.73, 0.75, 0.49, 0.49, 0.505, 0.505);
          }
          atelier.marquerSeuil(doorX, 0, largeur, hauteur, debut, { maconnerie: true });
        }
        if (!maison.fenetresManuelles) for (let f = 1; f < floors; f++) {
          const l = longueur(f);
          if (l > 3.1) {
            const { count, span, bays } = travees(l);
            for (let k = 0; k < count * bays; k++) {
              const mid = l / 2 - (span * (k + 0.5)) / bays;
              box(mid, story * f + 0.94, 0.11, villa ? 1.73 : 1.26, 0.15, 0.41, moulure, tint);
              if (villa) box(mid, story * (f + 1) - 0.29, 0.11, 1.59, 0.195, 0.43, moulure, tint);
            }
          }
        }
        continue;
      }
      const slum = type === 'taudis', warehouse = type === 'quais';
      montants((l, y, hauteur) => box(l * 0.5, y, 0.02, 0.168, hauteur, 0.19, 'oak', W));
      for (let f = 1; f < floors; f++) {
        const len = longueur(f);
        const y = f * story + (slum || warehouse ? 0 : 0.23);
        box(0, y, 0.048, len + 0.14, 0.19, 0.3, 'oak', W);
        if (slum && len > 4 && f % 2 === 1) {
          const width = Math.min(len - 0.15, 5.63);
          box(0, y, 0.46, width, 0.17, 0.99, 'oak', O);
          box(0, y + 0.87, 0.91, width, 0.11, 0.14, 'oak', W);
          for (let k = -3; k <= 3; k++) box((width * k) / 6, y + 0.43, 0.9, 0.09, 0.91, 0.103, 'oak', O);
        }
      }
      const pied = longueur(0);
      if (pied < 4.2 || floors === 1) continue;
      if (warehouse) {
        if (niveaux) placer(ring);
        box(0, h - 0.53, 0.76, 0.26, 0.31, 2.07, 'oak', W);
        box(0, h - 1.42, 1.65, 0.042, 1.72, 0.042, 'flat', N);
        if (niveaux) placer(niveaux[0].anneau);
        box(0, 1.63, 0.092, 2.79, 3.26, 0.24, 'oak', O);
        for (const b of [-1, 1]) box(0.66 * b, 1.6, 0.245, 1.24, 3.15, 0.11, 'oak', W);
        for (const b of [0.53, 2.84]) box(0, b, 0.332, 2.76, 0.154, 0.134, 'flat', N);
        continue;
      }
      if (slum) continue;
      if (toile && type === 'marchand' && pied > 6 && j % 2 === 0) awning(-pied * 0.167, 2.94, 0.13, Math.min(4.5, pied * 0.49), st % 2 ? 0x4e6864 : 0x96402d, maison.auvents);
      if (j % 2 === 0) panel('ivy', 0xe2c893, -0.397 * pied, 0.012, 0.157, 1.29, h * 0.31);
    }
  }

  function habillerAiles(emprise: Emprise, scene: SceneDuReleve) {
    const { maison, repere, ring, niveaux } = lotDe(emprise, scene);
    const spec = maison.aile;
    if (!spec) return;
    const { x, z, a } = repere;
    const { h, genre: type, floors, story } = maison;
    const id = emprise.graine;
    const { rod } = atelier, { windowAt, porteTiree: poserPorte } = detail;
    const bois = 0x5c3927, chene = 0x916441, bronze = 0xbd8b42, fer = 0x4c423b;
    function vantaux(u: number, y: number, b: number, h: number, c: number) {
      box(u, y + h / 2, 0.046, b + 0.19, h + 0.14, 0.147, 'ash', bois);
      atelier.marquerSeuil(u, 0.046, b, y + h);
      for (const s of [-1, 1]) {
        const x = u + (s * b) / 4;
        for (let j = 0; j < 5; j++) box(x + ((j - 2) * b) / 10, y + h / 2, 0.119, b / 10 - 0.009, h, 0.082, 'worn', c, 1.56);
        for (const q of [-1, 1]) {
          const v = y + h * (0.5 + q * 0.339);
          box(x + s * 0.032, v, 0.174, b * 0.47, 0.081, 0.039, 'iron', fer);
          for (let l = -1; l <= 1; l++) box(x + l * 0.146 * b, v, 0.198, 0.029, 0.031, 0.015, 'iron', bronze);
        }
        rod([x + s * b * 0.204, y + 0.17 * h, 0.167], [x - s * b * 0.204, y + 0.83 * h, 0.167], 0.085, 0.047, bois);
        box(x - s * b * 0.188, y + h * 0.49, 0.184, 0.073, 0.154, 0.054, 'iron', fer);
      }
      box(u, y + h + 0.092, 0.079, b + 0.36, 0.163, 0.311, 'ash', bois);
      box(u, y - 0.023, 0.064, b + 0.28, 0.082, 0.347, 'stone', 0xbba685);
    }
    const { faces, porte } = spec;
    const nain = type === 'dawi', riche = type === 'villas', quai = type === 'quais';
    const teinte = [0x395650, 0x71402d, 0x584536, 0x5d4935, 0x73402b][id % 5];
    const pierre = nain ? 0x998e7c : 0xd9c49b;
    for (const j of faces) for (const { anneau, bas, haut } of niveaux ?? [{ anneau: ring, bas: 0, haut: h }]) {
      if (emprise.ajouts?.some((p) => p.cote === j && p.type === 'portail')) continue;
      const [u, v] = anneau[j], [U, V] = anneau[(j + 1) % anneau.length], l = Math.hypot(U - u, V - v);
      atelier.rattacher(emprise.id, j, 'habillage');
      base(x, z, a);
      const [cx, , cz] = pt((u + U) / 2, 0, (v + V) / 2);
      base(cx, cz, a + Math.atan2(v - V, u - U));
      const n = Math.max(1, Math.round(l / (quai ? 3.16 : 2.86))), pas = l / n;
      const pierreTaille = nain || riche, mat = pierreTaille ? 'stone' : 'ash';
      for (let f = 1; f <= floors; f++) {
        const H = f === floors ? h - 0.125 : story * f + 0.13;
        if (H < bas || H >= haut) continue;
        box(0, H, 0.034, l + 0.05, 0.206, 0.232, mat, pierreTaille ? pierre : bois, 1.66);
        if (riche || nain) box(0, H - 0.145, 0.064, l, 0.077, 0.297, 'stone', 0xb29c7b);
      }
      for (let k = 0; k <= n; k++) {
        const b = (l - 0.179) * (k / n - 0.5);
        box(b, (bas + haut) / 2, 0.022, 0.169, haut - bas, 0.172, mat, pierreTaille ? pierre : bois, 1.56);
        if (bas === 0) box(b, 0.286, 0.076, 0.25, 0.572, 0.251, 'stone', pierre, 1.65);
        if (haut < h) continue;
        if (nain) {
          box(b, h - 0.449, 0.084, 0.307, 0.277, 0.234, 'stone', pierre);
          box(b, h - 0.429, 0.206, 0.123, 0.119, 0.03, 'iron', bronze);
        } else if (!riche && pas > 1.92) {
          for (const s of [-1, 1]) if ((k > 0 || s > 0) && (k < n || s < 0)) rod([b, h - 0.836, 0.068], [b + s * 0.575, h - 0.175, 0.068], 0.135, 0.12, chene);
        }
      }
      for (let k = 0; k < n; k++) {
        const b = pas * (k + 0.5) - l / 2;
        if (bas === 0) {
          const entree = j === porte && k === Math.floor(n / 2);
          if (!entree && (maison.sansFenetres || maison.fenetresManuelles)) continue;
          if (entree) {
            if (quai || nain) {
              const w = Math.min(pas - 0.55, nain ? 1.38 : 1.98);
              vantaux(b, 0.09, w, nain ? 1.87 : 2.31, teinte);
              if (nain) {
                for (const s of [-1, 1]) box(b + s * (w / 2 + 0.116), 1.04, 0.111, 0.168, 2.08, 0.246, 'stone', pierre);
                box(b, 2.087, 0.13, w + 0.488, 0.181, 0.355, 'stone', pierre);
                box(b, 2.091, 0.319, 0.364, 0.088, 0.028, 'iron', bronze);
              }
            } else poserPorte(riche ? 'panneaux' : (['linteau', 'cintree', 'coupee'] as const)[id % 3], { x: b, z: -0.021, largeur: 1.13, hauteur: 2.1, pierre, bois: teinte });
          } else if ((quai || nain) && pas > 1.87) {
            const largeur = Math.min(1.71, pas - 0.67);
            box(b, 1.61, 0.043, largeur, 0.872, 0.128, 'oak', 0x2d251e);
            for (let t = -3; t <= 3; t++) {
              if (nain) box(b + (t * largeur) / 8, 1.61, 0.137, 0.041, 0.818, 0.046, 'iron', fer);
              else box(b, 1.61 + t * 0.107, 0.119, largeur - 0.081, 0.068, 0.109, 'ash', chene);
            }
            for (const s of [-1, 1]) box(b, 1.61 + s * 0.458, 0.119, largeur + 0.179, 0.118, 0.218, mat, nain ? pierre : bois);
          } else if (pas > 1.4) windowAt(b, 1.59, 0, Math.min(pas - 0.79, 1.29), riche ? 1.36 : 0.97, teinte, id + k, undefined, fenetreDuRez(maison.fenetres));
        }
        if (maison.sansFenetres || maison.fenetresManuelles) continue;
        for (let f = 1; f < floors; f++) {
          const y = story * f + 0.35;
          if (y < bas || y >= haut) continue;
          if (pas > 1.43) {
            const w = Math.min(pas - 0.84, riche ? 1.41 : 1.14);
            windowAt(b, y + 1.29, 0, w, riche ? 1.59 : 1.17, teinte, id + j + k + f, pas > 2 * w + 0.42 && !quai ? 'ouverts' : undefined, maison.fenetres);
          }
        }
      }
    }
  }

  return { dressLanes, habillerTour, habillerAiles, menuiserie };
}
