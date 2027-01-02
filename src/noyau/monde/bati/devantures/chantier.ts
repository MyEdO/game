/** Les parties de `site(48)` (`guilds.js`) et leur linteau. */
import type { Emprise } from '../../scene';
import type { AtelierDeBati, PointDeBati } from '../atelier';
import type { Plan } from '../lot';
import type { PosteDesDevantures } from './poste';

/** Les parties de `site(48)` qu'un ajout `partiesDuChantier` pose. */
type PartiesDuChantier = Extract<NonNullable<Emprise['ajouts']>[number], { type: 'partiesDuChantier' }>['parties'];

/** L'étendue en x de chaque partie au repère de `house` du POC (`site(48)` de `guilds.js`), demi-largeurs comprises : `etude`
 *  des poteaux intérieurs ±1,209 et de la lanterne (−1,332, verre de rayon 0,103), centrée sur la porte qui porte la
 *  balance ; les accès de leurs planches (±2,825, largeur 3,436) ; `etageNeuf` de sa poutre (−1,509, largeur 6,156) ;
 *  `echafaudage` du plancher le plus large (2,857, largeur 3,163 + 0,287) et de ses planches de pied (2,825 − 1,718). */
export const ETENDUE_DES_PARTIES: Readonly<Record<PartiesDuChantier[number], Plan>> = {
  etude: [-1.435, 1.435],
  accesGauche: [-4.543, -1.107],
  accesDroit: [1.107, 4.543],
  etageNeuf: [-4.587, 1.569],
  echafaudage: [1.132, 4.582],
};

/** `dark` de `guilds.js`, le bois sombre du linteau et de la poutre d'étage. */
const sombre = 0x513627;

/** Les `parties` de `site(48)`, un point (x, y, z) du POC posé en (xk + s·(x − xP), y, z − f) : s met à l'échelle les
 *  positions et les largeurs en x, ni les rayons ni les hauteurs. */
export function partiesDuChantier(poste: PosteDesDevantures, parties: PartiesDuChantier, xk: number, xP: number, s: number, f: number, sansFenetres?: boolean) {
  const { atelier, menuiserie } = poste;
  const { box, cyl, rod, hoop } = atelier;
  const oak = 0x90613e, pine = 0xc99a67, tar = 0x382c23, brass = 0xe9b657, sides = [-1, 1];
  const X = (x: number) => xk + s * (x - xP), L = (w: number) => s * w, Z = (z: number) => z - f;
  const P = (x: number, y: number, z: number): PointDeBati => [X(x), y, Z(z)];
  const boards = (x: number, y: number, z: number, w: number, h: number, n: number, paint: number) => {
    box(X(x), y, Z(z - 0.05), L(w), h, 0.084, 'ash', tar);
    for (let i = 0; i < n; i++) box(X(x), y - h / 2 + (h * (i + 0.5)) / n, Z(z + 0.008 * Math.sin(i * 12.7)), L(w), h / n - 0.011, 0.083, 'worn', paint, 1.7);
  };
  const poteau = (u: number) => {
    box(X(u), 1.614, Z(4.799), L(0.19), 3.226, 0.527, 'oak', oak);
    box(X(u), 1.617, Z(5.107), L(0.194), 3.234, 0.23, 'ash', sombre);
    box(X(u), 0.19, Z(5.107), L(0.262), 0.381, 0.31, 'stone', 0xb7a586);
  };
  const acces = (sens: number) => {
    boards(sens * 2.825, 1.625, 5.003, 3.436, 3.217, 15, 0x885738);
    menuiserie.porteDeFacade('coupee', { x: X(sens * 2.729), z: Z(5.076), largeur: 1.136, hauteur: 2.1, tracee: true, pierre: 0xcbbc9e, bois: sens < 0 ? 0x604231 : 0x42554b });
    poteau(sens * 4.381);
  };
  for (const partie of parties) {
    if (partie === 'accesGauche') acces(-1);
    else if (partie === 'accesDroit') acces(1);
    else if (partie === 'etude') {
      for (const sens of sides) poteau(sens * 1.209);
      menuiserie.lantern(X(-1.332), 2.342, Z(5.133));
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
      if (!sansFenetres) for (const x of [-3.02, 0]) menuiserie.windowAt(X(x), 4.69, Z(5.021), L(1.95), 1.543, 0x46584b, 6, undefined);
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
        for (let j = 0; j < 6; j++) box(X(2.857), y, Z(5.267 + j * 0.207), L(3.163 + Math.cos(j * 2.43) * 0.287), 0.087, 0.201, 'worn', pine);
        box(X(2.856), y + 0.87, Z(6.355), L(3.172), 0.092, 0.123, 'ash', oak);
        rod(P(1.634, y, 6.328), P(4.042, y + 2.172, 6.328), 0.124, 0.122, pine);
      }
      for (const sens of sides) rod(P(2.033 + sens * 0.24, 0, 7.116), P(2.033 + sens * 0.24, 3.676, 6.319), 0.083, 0.076, oak);
      for (let i = 1; i <= 11; i++) box(X(2.033), i * 0.303, Z(7.107 - i * 0.0657), L(0.568), 0.055, 0.094, 'ash', pine);
      for (let j = 0; j < 4; j++) box(X(2.789), 5.421 + j * 0.112, Z(5.558), L(2.372 + 0.13 * j), 0.104, 0.343, 'worn', pine);
    }
  }
}

export function linteau(atelier: AtelierDeBati, xk: number, w: number, f: number) {
  const { box } = atelier;
  box(xk, 3.289, 4.917 - f, w, 0.27, 1.062, 'ash', sombre);
}
