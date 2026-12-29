/**
 * Le décor du « Sauvetage du roi nain » (`sauvetageDuRoi.ts`) : un col des Montagnes du Bord du Monde, un camp orc une nuit,
 * et la même place à l'aube. Tout s'y peint d'une graine, au trait et à l'aplat du kit. MyEdO/game#7981
 */
import { brisee, ENCRE, flamme, hasard, melange, polygone, tache } from '../../kit/peinture';
import { chaine } from '../../kit/animation/objets';
import type { Objet } from '../../kit/animation/pose';
import type { Point } from '../../kit/animation/trace';

type Toile = CanvasRenderingContext2D;
type Vue = { x: number; y: number; largeur: number; hauteur: number };
/** L'ordonnée de l'horizon, et la place de chaque chose du camp. */
export const HORIZON = 560, SOLEIL = 674;
export const FEU: Point = [300, 652], PIEU: Point = [800, 668], BUTIN: Point = [640, 664];
const ROUE: Point = [1190, 636];
const FLAMME = '#ff9a3a';

const plein = (ctx: Toile, pts: readonly Point[], fond: string, trait = 2.4) => {
  polygone(ctx, pts); ctx.fillStyle = fond; ctx.fill();
  if (trait) { ctx.lineWidth = trait; ctx.lineJoin = 'round'; ctx.strokeStyle = ENCRE; ctx.stroke(); }
};
const disque = (ctx: Toile, x: number, y: number, r: number, fond: string, trait = 0) => { ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fillStyle = fond; ctx.fill(); if (trait) { ctx.lineWidth = trait; ctx.strokeStyle = ENCRE; ctx.stroke(); } };
/** Une lueur ronde, d'opacité `force` en son cœur. */
export function lueur(ctx: Toile, x: number, y: number, r: number, couleur: string, force: number): void {
  if (force <= 0) return;
  const d = ctx.createRadialGradient(x, y, 0, x, y, r);
  d.addColorStop(0, melange(couleur, couleur, 0, force)); d.addColorStop(1, melange(couleur, couleur, 0, 0));
  ctx.fillStyle = d; ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
}
/** La couleur `jour` d'une chose sous la nuit du camp, `aube` de 0 à 1. */
export const sousLaNuit = (jour: string, aube: number, part = 0.62) => melange(jour, '#151233', part * (1 - aube));

// Le ciel et les montagnes ----------------------------------------------------------------------------------------------
const r = hasard(7981);
const ETOILES = Array.from({ length: 90 }, () => [r() * 2600 - 500, r() * 560 - 260, 0.6 + r() * 1.3, r() * 7] as const);
/** Une chaîne de sommets [x, y] ; chacun porte sa neige et son versant à l'ombre. */
const chaineDeMonts = (sommets: readonly Point[], base: number) => sommets.map(([x, y], i) => {
  const [gx, dx] = [(x + (sommets[i - 1]?.[0] ?? x - 420)) / 2 - 60, (x + (sommets[i + 1]?.[0] ?? x + 420)) / 2 + 60];
  const gauche = brisee(r, [gx, base], [x, y], 7, 34), droite = brisee(r, [x, y], [dx, base], 7, 34), arete = brisee(r, [x, y], [x + 26, base], 6, 40);
  const ligne = brisee(r, [gauche[5][0], gauche[5][1]], [droite[2][0], droite[2][1]], 6, 26);
  return { corps: [...gauche, ...droite.slice(1)], ombre: [...arete, ...[...droite].reverse()], neige: [...gauche.slice(5), ...droite.slice(1, 3), ...[...ligne].reverse()] };
});
const LOIN = chaineDeMonts([[-300, 250], [60, 170], [250, 300], [430, 140], [930, 320], [1130, 90], [1470, 210], [1820, 140], [2100, 260]], 600);
const PRES = chaineDeMonts([[-420, 380], [-80, 300], [240, 430], [1420, 420], [1700, 290], [2050, 340]], 620);
const SAPINS = [...Array.from({ length: 15 }, () => [-420 + r() * 640, 566 + r() * 40, 90 + r() * 120] as const), ...Array.from({ length: 9 }, () => [1500 + r() * 560, 566 + r() * 36, 90 + r() * 110] as const)].sort((a, b) => a[1] - b[1]);
const sapin = (ctx: Toile, x: number, y: number, h: number, fond: string) => {
  ctx.fillStyle = fond;
  for (const [de, a, l] of [[1, 0.5, 0.17], [0.7, 0.3, 0.22], [0.45, 0.1, 0.27]] as const) { polygone(ctx, [[x, y - h * de], [x + h * l, y - h * a], [x - h * l, y - h * a]]); ctx.fill(); }
  ctx.fillRect(x - h * 0.025, y - h * 0.14, h * 0.05, h * 0.14);
};

/** Le ciel, les montagnes et la forêt, la nuit et à l'`aube` ; `soleil` : de combien il est monté derrière les monts. */
export function peindreLeFond(ctx: Toile, vue: Vue, aube: number, ms: number): void {
  const ciel = ctx.createLinearGradient(0, Math.min(vue.y, -40), 0, HORIZON + 20);
  for (const [u, nuit, jour] of [[0, '#0a0b22', '#3d5486'], [0.55, '#1d1c46', '#c98a86'], [1, '#3a2f5c', '#ffd58a']] as const) ciel.addColorStop(u, melange(nuit, jour, aube));
  ctx.fillStyle = ciel; ctx.fillRect(vue.x - 20, vue.y - 20, vue.largeur + 40, vue.hauteur + 40);
  for (const [x, y, t, p] of ETOILES) { ctx.fillStyle = `rgba(255,244,214,${(0.75 - 0.35 * Math.sin(ms / 700 + p)) * (1 - aube) ** 2})`; ctx.fillRect(x, y, t * 1.6, t * 1.6); }
  if (aube > 0.02) { lueur(ctx, SOLEIL, 560 - 120 * aube, 620, '#ffcf7a', 0.75 * aube); disque(ctx, SOLEIL, 560 - 120 * aube, 66, melange('#ffb25a', '#fff3cf', aube)); }
  for (const { corps, ombre, neige } of LOIN) {
    plein(ctx, corps, melange('#2b2a50', '#8a7f9e', aube), 0);
    ctx.save(); polygone(ctx, corps); ctx.clip();
    plein(ctx, neige, melange('#5a5f8c', '#fbe6cf', aube), 0); plein(ctx, ombre, melange('#1c1b3b', '#5f5a80', aube * 0.9), 0); ctx.restore();
    ctx.lineWidth = 2; ctx.strokeStyle = melange('#100f26', '#4a4364', aube); polygone(ctx, corps); ctx.stroke();
  }
  for (const { corps, ombre } of PRES) { plein(ctx, corps, melange('#1a1836', '#5c5872', aube), 0); ctx.save(); polygone(ctx, corps); ctx.clip(); plein(ctx, ombre, melange('#100f26', '#454259', aube), 0); ctx.restore(); }
  for (const [x, y, h] of SAPINS) sapin(ctx, x, y, h, melange('#0f1026', '#2f3b35', aube));
}

// Le sol ----------------------------------------------------------------------------------------------------------------
const PIERRES = Array.from({ length: 70 }, () => [-400 + r() * 2400, 585 + r() ** 1.4 * 330, 3 + r() * 9, r() * 3] as const);
const TOUFFES = Array.from({ length: 60 }, () => [-400 + r() * 2400, 590 + r() * 320, 7 + r() * 12] as const);
/** Le sol du col, éclairé par le feu. */
export function peindreLeSol(ctx: Toile, vue: Vue, aube: number, feu: number): void {
  const haut = HORIZON + 4, terre = ctx.createLinearGradient(0, haut, 0, 900);
  terre.addColorStop(0, melange('#262040', '#8d7a66', aube)); terre.addColorStop(1, melange('#120f22', '#54483f', aube));
  ctx.fillStyle = terre; ctx.fillRect(vue.x - 20, haut, vue.largeur + 40, vue.y + vue.hauteur - haut + 20);
  ctx.save(); ctx.translate(FEU[0], FEU[1]); ctx.scale(1, 0.3); lueur(ctx, 0, 0, 620, FLAMME, 0.55 * feu); ctx.restore();
  for (const [x, y, t, a] of PIERRES) tache(ctx, x, y, t, [1, 0.8, 1.1, 0.9, 1.05, 0.85], sousLaNuit('#8b8178', aube), melange(ENCRE, ENCRE, 0, 0.5), a, 0.55);
  ctx.strokeStyle = sousLaNuit('#6d7048', aube); ctx.lineWidth = 2;
  ctx.beginPath(); for (const [x, y, h] of TOUFFES) for (const d of [-0.5, 0, 0.45]) { ctx.moveTo(x, y); ctx.quadraticCurveTo(x + d * h * 0.4, y - h * 0.6, x + d * h, y - h); } ctx.stroke();
}

// Le camp ---------------------------------------------------------------------------------------------------------------
const bois = (ctx: Toile, de: Point, vers: Point, l: number, fond: string) => {
  const a = Math.atan2(vers[1] - de[1], vers[0] - de[0]), [s, k] = [Math.sin(a) * l / 2, Math.cos(a) * l / 2];
  plein(ctx, [[de[0] + s, de[1] - k], [vers[0] + s, vers[1] - k], [vers[0] - s, vers[1] + k], [de[0] - s, de[1] + k]], fond);
};
/** Une tente de peaux, ses perches croisées. */
const tente = (ctx: Toile, x: number, y: number, e: number, aube: number) => {
  for (const s of [-1, 1]) bois(ctx, [x + s * 20 * e, y - 118 * e], [x - s * 6 * e, y - 88 * e], 5 * e, sousLaNuit('#6b4a2e', aube));
  plein(ctx, [[x - 86 * e, y], [x - 34 * e, y - 62 * e], [x, y - 100 * e], [x + 40 * e, y - 58 * e], [x + 92 * e, y], [x + 34 * e, y + 5 * e], [x - 30 * e, y + 5 * e]], sousLaNuit('#7a5b40', aube));
  plein(ctx, [[x + 2 * e, y - 98 * e], [x + 40 * e, y - 58 * e], [x + 92 * e, y], [x + 34 * e, y + 5 * e]], sousLaNuit('#553c2b', aube), 0);
  plein(ctx, [[x - 4 * e, y - 62 * e], [x + 14 * e, y + 3 * e], [x - 26 * e, y + 3 * e]], '#0e0a12', 0);
  ctx.strokeStyle = ENCRE; ctx.lineWidth = 1.6; ctx.beginPath(); for (const u of [0.25, 0.5, 0.75]) { ctx.moveTo(x - 60 * e + u * 50 * e, y - 40 * e + u * 8 * e); ctx.lineTo(x - 54 * e + u * 50 * e, y - 30 * e + u * 8 * e); } ctx.stroke();
};
/** Un totem : un pieu, un crâne à cornes, des chiffons rouges. */
const totem = (ctx: Toile, x: number, y: number, h: number, aube: number) => {
  bois(ctx, [x, y], [x + 4, y - h], 11, sousLaNuit('#6b4a2e', aube));
  bois(ctx, [x - 32, y - h * 0.74], [x + 38, y - h * 0.8], 7, sousLaNuit('#6b4a2e', aube));
  for (const [dx, l] of [[-28, 44], [-14, 30], [24, 48], [35, 28]] as const) plein(ctx, [[x + dx - 6, y - h * 0.76], [x + dx + 7, y - h * 0.77], [x + dx + 3, y - h * 0.76 + l], [x + dx - 4, y - h * 0.76 + l * 0.8]], sousLaNuit('#8f2a20', aube), 1.6);
  const os = sousLaNuit('#d9cfae', aube, 0.45), Y = y - h - 6;
  for (const s of [-1, 1]) plein(ctx, [[x + 4 + s * 12, Y - 4], [x + 4 + s * 34, Y - 12], [x + 4 + s * 40, Y - 32], [x + 4 + s * 28, Y - 20], [x + 4 + s * 10, Y - 14]], os, 1.8);
  plein(ctx, [[x - 12, Y - 14], [x + 20, Y - 14], [x + 18, Y + 6], [x + 12, Y + 24], [x - 4, Y + 24], [x - 10, Y + 6]], os, 2);
  for (const s of [-1, 1]) disque(ctx, x + 4 + s * 8, Y, 4, '#16101a');
};
/** Le fond du camp : ses tentes et ses totems, derrière tout le monde. */
export function peindreLeCamp(ctx: Toile, aube: number): void {
  tente(ctx, 1030, 604, 1.1, aube); tente(ctx, 250, 602, 1, aube); totem(ctx, 566, 618, 172, aube); totem(ctx, 1420, 618, 150, aube);
}

/** Le feu du camp, de force `feu`, à l'instant `ms`. */
export function peindreLeFeu(ctx: Toile, feu: number, ms: number, aube: number): void {
  const [x, y] = FEU, vif = feu * (0.92 + 0.08 * Math.sin(ms / 57) * Math.sin(ms / 38));
  for (const [dx, dy, a] of [[-40, 4, 0], [-22, 12, 0.4], [18, 13, 1], [40, 5, 2]] as const) tache(ctx, x + dx, y + dy, 13, [1, 0.86, 1.05, 0.9, 1, 0.84], sousLaNuit('#7d7670', aube), ENCRE, a, 0.7);
  for (const [a, b] of [[[-34, 6], [24, -10]], [[34, 6], [-22, -12]], [[-10, 10], [6, -18]]] as const) bois(ctx, [x + a[0], y + a[1]], [x + b[0], y + b[1]], 11, '#3a2418');
  if (feu > 0.05) {
    for (const [dx, h, l, p] of [[-20, 62, 17, 0], [19, 70, 18, 2], [0, 104, 27, 4], [-9, 48, 14, 5], [11, 44, 13, 1]] as const) flamme(ctx, x + dx, y + 4, h * vif * (0.85 + 0.15 * Math.sin(ms / 90 + p)), l * feu, 9 * Math.sin(ms / 170 + p), FLAMME);
    lueur(ctx, x, y - 50, 240, FLAMME, 0.13 * vif);
    for (let i = 0; i < 9; i++) { const u = ((ms / 1700 + i / 9) % 1), X = x + Math.sin(i * 9 + u * 4) * 30, Y = y - 40 - u * 190; ctx.fillStyle = `rgba(255,190,90,${(1 - u) * feu})`; ctx.fillRect(X, Y, 3.4, 3.4); }
  }
  for (let i = 0; i < 6; i++) { const u = (ms / 6200 + i / 6) % 1; lueur(ctx, x + 12 * Math.sin(i * 3 + u * 3) + u * 50, y - 60 - u * 240, 22 + 46 * u, melange('#5a5470', '#b8aaa2', aube), 0.1 * Math.sin(Math.PI * u)); }
}

/** Une roue du chariot, debout. */
const roue = (ctx: Toile, x: number, y: number, rayon: number, aube: number, a = 0) => {
  const b = sousLaNuit('#80583a', aube, 0.5);
  for (const [l, t] of [[17, ENCRE], [11, b]] as const) { ctx.beginPath(); ctx.arc(x, y, rayon, 0, 7); ctx.lineWidth = l; ctx.strokeStyle = t; ctx.stroke(); }
  for (let i = 0; i < 8; i++) { const t = a + (i * Math.PI) / 4; bois(ctx, [x + Math.cos(t) * 8, y + Math.sin(t) * 8], [x + Math.cos(t) * (rayon - 5), y + Math.sin(t) * (rayon - 5)], 7, b); }
  disque(ctx, x, y, 12, sousLaNuit('#a8803e', aube, 0.4), 2.4);
};
const tonneau = (ctx: Toile, x: number, y: number, e: number, aube: number) => {
  plein(ctx, [[x - 21 * e, y], [x - 26 * e, y - 28 * e], [x - 21 * e, y - 56 * e], [x + 21 * e, y - 56 * e], [x + 26 * e, y - 28 * e], [x + 21 * e, y]], sousLaNuit('#8a5f3a', aube, 0.5));
  for (const d of [12, 42]) plein(ctx, [[x - 24.5 * e, y - d * e], [x + 24.5 * e, y - d * e], [x + 24.5 * e, y - (d + 6) * e], [x - 24.5 * e, y - (d + 6) * e]], sousLaNuit('#5d6067', aube, 0.4), 1.2);
};
/** Le chariot renversé des nains et sa roue, posés au sol derrière la file : `ROUE` est le bas de la roue. */
export function peindreLeChariot(ctx: Toile, aube: number): void {
  const x = 0, y = -68, b = sousLaNuit('#74503a', aube, 0.5), f = sousLaNuit('#573a2b', aube, 0.5);
  ctx.save(); ctx.translate(...ROUE); ctx.scale(0.88, 0.88);
  ctx.fillStyle = 'rgba(12,8,16,.4)'; ctx.beginPath(); ctx.ellipse(130, -4, 200, 13, 0, 0, 7); ctx.fill();
  roue(ctx, x + 236, y + 14, 48, aube, 0.3);
  plein(ctx, [[x + 24, y - 84], [x + 292, y - 118], [x + 304, y - 24], [x + 34, y + 18]], b);
  plein(ctx, [[x + 24, y - 84], [x + 292, y - 118], [x + 286, y - 134], [x + 14, y - 100]], f);
  ctx.strokeStyle = melange(ENCRE, ENCRE, 0, 0.7); ctx.lineWidth = 2; ctx.beginPath(); for (const u of [0.33, 0.66]) { ctx.moveTo(x + 24 + 10 * u, y - 84 + 102 * u); ctx.lineTo(x + 292 + 12 * u, y - 118 + 94 * u); } ctx.stroke();
  for (const u of [0.2, 0.55, 0.9]) bois(ctx, [x + 24 + 268 * u, y - 92 - 32 * u], [x + 34 + 270 * u, y + 20 - 40 * u], 9, f);
  roue(ctx, x, y, 62, aube);
  ctx.restore();
}
/** Le butin pris aux nains : coffres, tonneaux, écus et pièces d'or. */
export function peindreLeButin(ctx: Toile, aube: number): void {
  const [x, y] = BUTIN, or = sousLaNuit('#e0ae42', aube, 0.3);
  tonneau(ctx, x + 46, y - 6, 1, aube); tonneau(ctx, x + 4, y - 14, 0.86, aube);
  plein(ctx, [[x - 66, y + 4], [x - 66, y - 34], [x - 4, y - 34], [x - 4, y + 4]], sousLaNuit('#7b4f32', aube, 0.45));
  plein(ctx, [[x - 70, y - 34], [x - 62, y - 56], [x - 8, y - 56], [x, y - 34]], sousLaNuit('#8f6040', aube, 0.45));
  for (const d of [-56, -20]) plein(ctx, [[x + d, y + 4], [x + d, y - 56], [x + d + 8, y - 56], [x + d + 8, y + 4]], sousLaNuit('#a8803e', aube, 0.35), 1.4);
  plein(ctx, [[x - 80, y + 14], [x - 40, y - 4], [x + 8, y + 2], [x + 44, y - 8], [x + 78, y + 14]], or);
  for (let i = 0; i < 26; i++) { const u = (i * 0.618) % 1, v = (i * 0.383) % 1; disque(ctx, x - 74 + 146 * u, y + 12 - v * 15 * Math.sin(Math.PI * u), 4.4, i % 3 ? or : sousLaNuit('#fff0b0', aube, 0.25), 1.1); }
  disque(ctx, x + 66, y - 2, 25, sousLaNuit('#4a6a86', aube, 0.45), 2.6); disque(ctx, x + 66, y - 2, 17, sousLaNuit('#87a3b4', aube, 0.45), 1.6); disque(ctx, x + 66, y - 2, 6, or, 1.6);
}
/** Le pieu où la file des captifs est enchaînée, et la hauteur de son anneau. */
export const ANNEAU: Point = [PIEU[0] + 8, PIEU[1] - 62];
export const peindreLePieu = (ctx: Toile, aube: number): void => {
  const [x, y] = PIEU;
  bois(ctx, [x, y + 2], [x + 2, y - 78], 17, sousLaNuit('#6b4a2e', aube, 0.5)); plein(ctx, [[x - 7, y - 78], [x + 2, y - 94], [x + 11, y - 78]], sousLaNuit('#8a6440', aube, 0.5));
  for (const [l, t] of [[6, ENCRE], [3, sousLaNuit('#8d929b', aube, 0.35)]] as const) { ctx.beginPath(); ctx.arc(...ANNEAU, 7, 0, 7); ctx.lineWidth = l; ctx.strokeStyle = t; ctx.stroke(); }
};
/** Un maillon de la file, d'un captif à l'autre ; `tombe`, de 0 à 1 : la chaîne lâchée descend jusqu'au sol. */
export function peindreLaChaine(ctx: Toile, de: Point, vers: Point, tombe: number, aube: number): void {
  const au = ([x, y]: Point): Point => [x, y + (PIEU[1] + 4 - y) * tombe ** 2];
  chaine(ctx, au(de), au(vers), 13 * (1 - tombe), 8.5, sousLaNuit('#8d929b', aube, 0.35));
}
/** Le fer d'un captif à ses poignets, en `ou`. */
export function peindreLeFer(ctx: Toile, [x, y]: Point, aube: number): void {
  for (const [l, t] of [[8, ENCRE], [4.6, sousLaNuit('#777c85', aube, 0.35)]] as const) { ctx.beginPath(); ctx.moveTo(x, y - 7); ctx.lineTo(x, y + 7); ctx.lineWidth = l; ctx.lineCap = 'round'; ctx.strokeStyle = t; ctx.stroke(); }
}

/** Ce qui dépasse de Ghal-Maraz au-dessus de la main, et du bout du manche en dessous, la main à sa prise. */
export const TETE = 31, BOUT = 13;
const RUNES = 'M-8.6,-27.6V-21.4M-8.6,-27.6L-5.8,-25.6L-8.6,-23.9M8.6,-27.6V-21.4M8.6,-24.6L5.8,-27M8.6,-24.6L5.8,-22.2';
/** Le marteau du roi : une masse d'acier cerclée d'or, une comète à deux queues en son milieu, ses runes de l'éclat `runes`,
 *  de 0 à 1 ; `plusHaut` : de combien la main remonte vers la tête. */
export const ghalMaraz = (aube: number, runes: number, plusHaut = 0): Objet => (ctx) => {
  const t = (jour: string) => melange(jour, '#17123a', 0.16 * (1 - aube)), forme = (d: string, fond: string, trait = 1) => { const p = new Path2D(d); ctx.fillStyle = t(fond); ctx.fill(p); if (trait) { ctx.lineWidth = trait; ctx.strokeStyle = '#15100c'; ctx.lineJoin = 'round'; ctx.stroke(p); } };
  ctx.save(); ctx.translate(0, plusHaut);
  forme('M-1.6,11V-19H1.6V11Z', '#6b4327'); forme('M-2.1,9V-4H2.1V9Z', '#33231b', 0.8);
  ctx.beginPath(); for (const y of [-2, 1, 4, 7]) { ctx.moveTo(-2, y + 1.2); ctx.lineTo(2, y - 1.2); } ctx.lineWidth = 0.7; ctx.strokeStyle = t('#8a6a4a'); ctx.stroke();
  forme('M-2.8,9H2.8L2.2,13H-2.2Z', '#d9a441');
  forme('M-3,-17.4H3L2.4,-14.6H-2.4Z', '#d9a441');
  forme('M-12.6,-31L-5,-29.4H5L12.6,-31V-18L5,-19.6H-5L-12.6,-18Z', '#aab4c2', 1.2);
  forme('M-12,-22L-5,-22.6H5L12,-22V-18.6L5,-20.2H-5L-12,-18.6Z', '#7c8797', 0);
  forme('M-13.2,-31.4L-10.8,-30.9V-18.1L-13.2,-17.6Z', '#d9a441'); forme('M13.2,-31.4L10.8,-30.9V-18.1L13.2,-17.6Z', '#d9a441');
  forme('M-4,-30.4H4V-18.6H-4Z', '#d9a441'); forme('M0,-28.8L3,-24.5L0,-20.2L-3,-24.5Z', '#fff0b8', 0.7); forme('M0,-26.4L1.4,-24.5L0,-22.6L-1.4,-24.5Z', '#b8752c', 0.4);
  const p = new Path2D(RUNES); ctx.lineCap = 'round';
  if (runes > 0.02) { ctx.lineWidth = 2.6; ctx.strokeStyle = melange('#7fd0ff', '#7fd0ff', 0, 0.55 * runes); ctx.stroke(p); }
  ctx.lineWidth = 1.1; ctx.strokeStyle = melange('#4a5566', '#e6f8ff', runes); ctx.stroke(p);
  ctx.restore();
};
