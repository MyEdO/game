import type { Emprise } from '../scene';
import { atelierDeBati, flush, patine, type AtelierDeBati } from './atelier';
import { couleur } from './lot';

type Portail = Extract<NonNullable<Emprise['ajouts']>[number], { type: 'portail' }>;
const fer = 0x433c33, chene = 0x795335, sombre = 0x4a3728;

/** warehouses.js — huisserie et potence, au repère du côté. */
export function poserPortail(a: AtelierDeBati, portail: Portail, egout: number) {
  const { x, largeur, hauteur, treuil, teinte } = portail;
  const { box, rod, hoop, cyl } = a;
  const debut = a.pieces.length;
  for (const s of [-1, 1]) {
    const bord = x + s * largeur / 2;
    box(bord + s * 0.105, hauteur / 2, 0.137, 0.21, hauteur, 0.29, 'oak', sombre);
    box(bord + s * 0.141, 0.31, 0.137, 0.282, 0.59, 0.37, 'brick', 0xa18b70);
  }
  box(x, hauteur + 0.1215, 0.084, largeur + 0.58, 0.243, 0.47, 'oak', sombre);
  a.marquerSeuil(x, 0, largeur, hauteur, debut, {
    deuxVantaux: true, teinte: couleur(teinte), ...(portail.ouverteAuDepart && { ouverteAuDepart: true as const }),
  });
  if (!treuil) return;
  box(x, egout + 0.743, 0.726, 0.193, 0.219, 1.99, 'oak', 0x6e5038);
  rod([x, egout + 0.073, 0.191], [x, egout + 0.725, 1.27], 0.148, 0.154, chene, 'oak');
  box(x, egout + 0.741, 1.602, 0.216, 0.23, 0.087, 'iron', fer);
  hoop(x, egout + 0.487, 1.594, 0.147, 0x937455, 0.036);
  for (const s of [-1, 1]) {
    box(x + s * 0.064, egout + 0.547, 1.594, 0.028, 0.294, 0.083, 'iron', fer);
    cyl(x + s * 0.137, egout - 0.022, 1.577, 0.014, 0.58, 'oak', 0xb9986c, 0.014, 7);
  }
  hoop(x - 0.137, egout - 0.077, 1.577, 0.056, 0x826245, 0.013);
}

export function vantailDeGrille(largeur: number, hauteur: number, teinte: number) {
  const a = atelierDeBati(), { box, cyl, hoop, rod } = a;
  const k = Math.min(1, largeur / 0.62, hauteur / 1.5), demi = largeur / 2;
  const bord = demi - 0.042 * k, bas = 0.09 * k, haut = hauteur - 0.27 * k;
  const bronze = 0x997855, acier = 0x685f55;
  const intervalles = Math.max(2, Math.round(2 * bord / 0.16)), pas = 2 * bord / intervalles;
  for (let i = 0; i <= intervalles; i++) {
    const x = i * pas - bord, montant = i === 0 || i === intervalles;
    const section = (montant ? 0.071 : 0.031) * k;
    const pointe = hauteur - (montant ? 0 : 0.046) * k;
    const col = pointe - 0.174 * k;
    box(x, (bas + col) / 2, 0, section, col - bas, section, 'iron', teinte);
    cyl(x, col - 0.025 * k, 0, section * 0.82, 0.034 * k, 'iron', bronze, section * 0.82, 8);
    const r = (montant ? 0.063 : 0.049) * k;
    cyl(x, col, 0, section * 0.4, 0.055 * k, 'iron', acier, r, 4);
    cyl(x, col + 0.055 * k, 0, r, 0.119 * k, 'iron', acier, 0, 4);
  }
  for (const y of [bas + 0.095 * k, haut - 0.29 * k, haut]) {
    box(0, y, 0, 2 * bord, 0.062 * k, 0.074 * k, 'iron', teinte);
    if (y === haut - 0.29 * k) continue;
    cyl(-demi, y - 0.1 * k, 0, 0.054 * k, 0.2 * k, 'iron', fer);
    for (const s of [-1, 1]) box(-bord + 0.145 * k, y, s * 0.045 * k, 0.3 * k, 0.082 * k, 0.021 * k, 'iron', acier);
  }
  for (let i = 1; i < intervalles; i += 2) {
    const x = i * pas - bord, y = haut - 0.145 * k;
    for (const s of [-1, 1]) for (const t of [-1, 1])
      rod([x, y + s * 0.126 * k, 0], [x + t * pas, y, 0], 0.02 * k, 0.023 * k, acier, 'iron');
  }
  const prise = Math.min(1.13, hauteur * 0.48);
  for (const s of [-1, 1]) {
    box(bord - pas / 2, prise, s * 0.043 * k, pas + 0.05 * k, 0.13 * k, 0.04 * k, 'iron', fer);
    box(bord - pas / 2, prise, s * 0.078 * k, 0.045 * k, 0.045 * k, 0.074 * k, 'iron', bronze);
    hoop(bord - pas / 2, prise - 0.076 * k, s * 0.105 * k, 0.078 * k, bronze, 0.012 * k);
  }
  return flush(a.pieces, { x: 0, z: 0 });
}

/** Vantail gauche centré, axe des gonds en −largeur/2 et rue en +Z. */
export function vantailDuPortail(largeur: number, hauteur: number, teinte: number) {
  const a = atelierDeBati(), { box, rod, cyl, face, hoop } = a;
  const demi = largeur / 2, pas = largeur / 7, jeu = Math.min(0.009, pas * 0.1);
  const bas = Math.min(0.037, hauteur * 0.03), h = hauteur - bas - jeu;
  const milieu = bas + h / 2;
  box(0, milieu, 0, largeur - jeu, h, 0.048, 'oak', sombre);
  for (let n = 0; n < 7; n++) {
    const k = 0.89 + 0.175 * Math.sin(n * 32 - 1);
    const ton = patine(teinte, k);
    box((n - 3) * pas, milieu, 0, pas - jeu, h - jeu, 0.072, 'ash', ton, 1.56);
  }
  const chant = demi - 0.037;
  box(chant, milieu, 0.055, 0.061, h, 0.062, 'oak', chene);
  const pentures = [Math.min(0.42, hauteur * 0.15), hauteur * 0.53, hauteur - Math.min(0.187, hauteur * 0.1)];
  for (const y of pentures) {
    box(-largeur * 0.038, y, 0.065, largeur * 0.874, 0.086, 0.06, 'iron', fer);
    cyl(-demi, y - 0.094, 0.088, 0.032, 0.21, 'iron', fer);
    for (const m of [0.91, 0.63, 0.24])
      box(demi - largeur * m, y, 0.104, 0.034, 0.034, 0.024, 'iron', 0xa38965);
    const u = largeur * 0.34;
    face('iron', fer, [[u - 0.095, y, 0.098], [u, y - 0.096, 0.098], [u + 0.095, y, 0.098], [u, y + 0.096, 0.098]]);
    box(0, y, -0.07, largeur - 2 * jeu, 0.135, 0.07, 'oak', chene);
  }
  for (const s of [-1, 1]) {
    rod([-demi + 0.068, pentures[1 + s] - s * 0.062, -0.061],
      [demi - 0.077, pentures[1] + s * 0.07, -0.061], 0.109, 0.056, chene, 'oak');
    const x = demi - 0.154, y = Math.min(1.19, hauteur * 0.4);
    box(x, y, s * 0.072, 0.116, 0.184, 0.073, 'iron', fer);
    hoop(x, y - 0.074, s * 0.121, 0.092, 0x937853, 0.017);
  }
  return flush(a.pieces, { x: 0, z: 0 });
}
