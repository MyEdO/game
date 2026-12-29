/**
 * LES OBJETS QU'UNE MAIN TIENT dans une scène, la prise à l'origine et la flamme toujours debout. MyEdO/game#7981
 */
import { flamme, melange, polygone } from '../peinture';
import type { Objet } from './pose';
import type { Point } from './trace';

const TRAIT = '#15100c', LAITON = '#c98f35', FEU = '#ff9a3a';
const plein = (ctx: CanvasRenderingContext2D, points: readonly Point[], fond: string) => {
  polygone(ctx, points); ctx.fillStyle = fond; ctx.fill(); ctx.strokeStyle = TRAIT; ctx.lineWidth = 1; ctx.lineJoin = 'round'; ctx.stroke();
};
/** Une flamme en (`x`, `y`), haute de `h`, droite quel que soit l'angle de ce qui la porte, à l'instant `ms` ; sa lueur de rayon `r`. */
function feu(ctx: CanvasRenderingContext2D, x: number, y: number, h: number, r: number, ms: number): void {
  const { a, b, c, d, e, f } = ctx.getTransform(), k = Math.sqrt(Math.abs(a * d - b * c)), vacille = 0.92 + 0.08 * Math.sin(ms / 53) * Math.sin(ms / 31);
  ctx.save();
  ctx.setTransform(k, 0, 0, k, a * x + c * y + e, b * x + d * y + f);
  const lueur = ctx.createRadialGradient(0, -h / 3, 0, 0, -h / 3, r);
  lueur.addColorStop(0, melange(FEU, FEU, 0, 0.45 * vacille)); lueur.addColorStop(1, melange(FEU, FEU, 0, 0));
  ctx.fillStyle = lueur; ctx.fillRect(-r, -h / 3 - r, 2 * r, 2 * r);
  flamme(ctx, 0, 0, h * vacille, h * 0.42, h * 0.12 * Math.sin(ms / 140), FEU);
  ctx.restore();
}

/** Une torche levée, à l'instant `ms`. */
export const torche = (ms: number): Objet => (ctx) => {
  plein(ctx, [[-1.5, 12], [-2.1, -17], [2.1, -17], [1.5, 12]], '#5b3d24');
  plein(ctx, [[-3.4, -16], [-4, -25], [4, -25], [3.4, -16]], '#2c1c12');
  feu(ctx, 0, -23, 26, 46, ms);
};

/** Une lanterne pendue à son anneau, à l'instant `ms`. */
export const lanterne = (ms: number): Objet => (ctx) => {
  for (const [largeur, couleur] of [[1.9, TRAIT], [0.9, LAITON]] as const) { ctx.beginPath(); ctx.arc(0, 3.4, 3.2, 0, 7); ctx.strokeStyle = couleur; ctx.lineWidth = largeur; ctx.stroke(); }
  plein(ctx, [[-4.6, 8], [-4, 17.6], [4, 17.6], [4.6, 8]], '#ffdf94');
  feu(ctx, 0, 16.6, 8, 40, ms);
  plein(ctx, [[-6.4, 8.4], [0, 3.6], [6.4, 8.4]], LAITON);
  plein(ctx, [[-5.8, 17], [5.8, 17], [5.8, 20], [-5.8, 20]], LAITON);
  ctx.beginPath(); ctx.moveTo(0, 8); ctx.lineTo(0, 17); ctx.strokeStyle = TRAIT; ctx.lineWidth = 0.7; ctx.stroke();
};

/** La couronne d'un roi, du haut d'un crâne large de 10 unités. */
export const couronne: Objet = (ctx) => {
  ctx.save(); ctx.translate(0, -3.4);
  plein(ctx, [[-6, 3.4], [-6.8, -3.4], [-3.4, -0.6], [0, -5.4], [3.4, -0.6], [6.8, -3.4], [6, 3.4]], '#d9a441');
  plein(ctx, [[-6.2, 1.2], [6.2, 1.2], [6, 3.8], [-6, 3.8]], LAITON);
  for (const [x, couleur] of [[-3.4, '#b3271e'], [0, '#5f93b8'], [3.4, '#b3271e']] as const) { ctx.beginPath(); ctx.arc(x, 2.5, 0.8, 0, 7); ctx.fillStyle = couleur; ctx.fill(); }
  ctx.restore();
};

/** Une chaîne de `de` à `vers`, qui pend de `mou` en son milieu, d'anneaux longs de `anneau`. */
export function chaine(ctx: CanvasRenderingContext2D, de: Point, vers: Point, mou: number, anneau: number, couleur = '#6f737b'): void {
  const n = Math.max(2, Math.round((Math.hypot(vers[0] - de[0], vers[1] - de[1]) + mou) / anneau));
  const en = (u: number): Point => [de[0] + (vers[0] - de[0]) * u, de[1] + (vers[1] - de[1]) * u + 4 * mou * u * (1 - u)];
  for (let i = 0; i < n; i++) {
    const [x1, y1] = en(i / n), [x2, y2] = en((i + 1) / n), l = Math.hypot(x2 - x1, y2 - y1);
    ctx.save();
    ctx.translate((x1 + x2) / 2, (y1 + y2) / 2); ctx.rotate(Math.atan2(y2 - y1, x2 - x1));
    for (const [largeur, teinte] of [[anneau * 0.5, TRAIT], [anneau * 0.24, couleur]] as const) { ctx.beginPath(); ctx.ellipse(0, 0, l * 0.58, i % 2 ? anneau * 0.12 : anneau * 0.3, 0, 0, 7); ctx.strokeStyle = teinte; ctx.lineWidth = largeur; ctx.stroke(); }
    ctx.restore();
  }
}
