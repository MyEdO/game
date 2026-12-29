/**
 * LES OBJETS QU'UNE MAIN TIENT dans une scène, la prise à l'origine et la flamme toujours debout. MyEdO/game#7981
 */
import { flamme, melange, polygone } from '../peinture';
import type { Objet } from './pose';
import type { Point } from './trace';

const TRAIT = '#15100c', LAITON = '#c98f35', CORDON = '#e6d9b4', FEU = '#ff9a3a';
const plein = (ctx: CanvasRenderingContext2D, points: readonly Point[], fond: string) => {
  polygone(ctx, points); ctx.fillStyle = fond; ctx.fill(); ctx.strokeStyle = TRAIT; ctx.lineWidth = 1; ctx.lineJoin = 'round'; ctx.stroke();
};
/** Peint `f` en (`x`, `y`), droit quel que soit l'angle de ce qui le porte. */
function dresse(ctx: CanvasRenderingContext2D, x: number, y: number, f: () => void): void {
  const { a, b, c, d, e, f: g } = ctx.getTransform(), k = Math.sqrt(Math.abs(a * d - b * c));
  ctx.save(); ctx.setTransform(k, 0, 0, k, a * x + c * y + e, b * x + d * y + g); f(); ctx.restore();
}
const vacille = (ms: number) => 0.92 + 0.08 * Math.sin(ms / 53) * Math.sin(ms / 31);
/** Une flamme en (`x`, `y`), haute de `h`, à l'instant `ms`. */
const feu = (ctx: CanvasRenderingContext2D, x: number, y: number, h: number, ms: number) => dresse(ctx, x, y, () => flamme(ctx, 0, 0, h * vacille(ms), h * 0.42, h * 0.12 * Math.sin(ms / 140), FEU));
/** La lueur de cette flamme, de rayon `r`. */
const lueurDe = (ctx: CanvasRenderingContext2D, x: number, y: number, h: number, r: number, ms: number) => dresse(ctx, x, y, () => {
  const lueur = ctx.createRadialGradient(0, -h / 3, 0, 0, -h / 3, r);
  lueur.addColorStop(0, melange(FEU, FEU, 0, 0.45 * vacille(ms))); lueur.addColorStop(1, melange(FEU, FEU, 0, 0));
  ctx.fillStyle = lueur; ctx.fillRect(-r, -h / 3 - r, 2 * r, 2 * r);
});

/** Une torche levée, à l'instant `ms` ; `vif`, de 0 à 1 : ce qui en brûle. */
export const torche = (ms: number, vif = 1): Objet => Object.assign((ctx: CanvasRenderingContext2D) => {
  plein(ctx, [[-1.1, 8.5], [-1.4, -10], [1.4, -10], [1.1, 8.5]], '#5b3d24');
  plein(ctx, [[-2.2, -9.4], [-2.6, -15.6], [2.6, -15.6], [2.2, -9.4]], '#2c1c12');
  if (vif > 0) feu(ctx, 0, -14.4, 13 * vif, ms);
}, vif > 0 ? { lueur: (ctx: CanvasRenderingContext2D) => lueurDe(ctx, 0, -14.4, 13 * vif, 32 * vif, ms) } : {});

/** Une flèche, son encoche dans la main, sa pointe en haut. */
export const fleche: Objet = (ctx) => {
  for (const [largeur, couleur] of [[2.3, TRAIT], [1, '#d8c39a']] as const) { ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -27); ctx.strokeStyle = couleur; ctx.lineWidth = largeur; ctx.stroke(); }
  plein(ctx, [[0, -31], [-1.4, -26.6], [1.4, -26.6]], '#c3c9d2');
  for (const cote of [-1, 1]) plein(ctx, [[0, -7.5], [2.4 * cote, -5], [2.4 * cote, 0.6], [0, -1.6]], '#d9d0bd');
};

/** La même, à moitié au carquois : on n'en voit que `sortie` unités depuis l'encoche. */
export const flecheTiree = (sortie: number): Objet => (ctx) => { ctx.beginPath(); ctx.rect(-6, -sortie, 12, sortie + 6); ctx.clip(); fleche(ctx); };
/** Rien que la corde de son arme, qu'elle dessine elle-même : les doigts s'y ferment. */
export const laCordeSeule: Objet = () => {};
/** Le carreau d'une arbalète, tenu par le milieu, sa pointe en haut. */
export const carreau: Objet = (ctx) => {
  plein(ctx, [[-0.8, 7], [-0.8, -6], [0.8, -6], [0.8, 7]], '#d8c39a');
  plein(ctx, [[0, -10], [-1.7, -5.6], [1.7, -5.6]], '#c3c9d2');
  for (const cote of [-1, 1]) plein(ctx, [[0, 2.6], [2 * cote, 4.4], [2 * cote, 8], [0, 7]], '#d9d0bd');
};

/** Le même, tiré de l'étui de la ceinture : `sorti`, de 0 à 1, ce qu'on en voit de part et d'autre du poing. */
export const carreauPris = (sorti: number): Objet => (ctx) => { ctx.beginPath(); ctx.rect(-4, -12 * sorti, 8, 22 * sorti); ctx.clip(); carreau(ctx); };

/** Une pelle, la prise au milieu du manche, le fer en haut. */
export const pelle: Objet = (ctx) => {
  plein(ctx, [[-1.3, 24], [-1.3, -22], [1.3, -22], [1.3, 24]], '#6b4a2c');
  plein(ctx, [[-4.4, 23], [4.4, 23], [4.4, 26], [-4.4, 26]], '#6b4a2c');
  plein(ctx, [[-5.6, -20], [-5.9, -31], [0, -38], [5.9, -31], [5.6, -20]], '#8e97a6');
  plein(ctx, [[-1.9, -17], [-1.9, -26], [1.9, -26], [1.9, -17]], '#6f7785');
};

/** Une lanterne pendue à son anse, à l'instant `ms` ; éteinte quand `vif` est à 0. */
export const lanterne = (ms: number, vif = 1): Objet => Object.assign((ctx: CanvasRenderingContext2D) => {
  ctx.scale(0.82, 0.82);
  for (const [largeur, couleur] of [[2.2, TRAIT], [1.1, LAITON]] as const) { ctx.beginPath(); ctx.moveTo(-5.4, 13); ctx.quadraticCurveTo(-5, 0, 0, 0); ctx.quadraticCurveTo(5, 0, 5.4, 13); ctx.strokeStyle = couleur; ctx.lineWidth = largeur; ctx.stroke(); }
  ctx.translate(0, 4.6);
  plein(ctx, [[-4.6, 8], [-4, 17.6], [4, 17.6], [4.6, 8]], melange('#39343c', '#ffdf94', vif));
  if (vif > 0) feu(ctx, 0, 16.6, 8 * vif, ms);
  plein(ctx, [[-6.4, 8.4], [0, 3.6], [6.4, 8.4]], LAITON);
  plein(ctx, [[-5.8, 17], [5.8, 17], [5.8, 20], [-5.8, 20]], LAITON);
  ctx.beginPath(); ctx.moveTo(0, 8); ctx.lineTo(0, 17); ctx.strokeStyle = TRAIT; ctx.lineWidth = 0.7; ctx.stroke();
}, vif > 0 ? { lueur: (ctx: CanvasRenderingContext2D) => lueurDe(ctx, 0, 17.4, 6.6 * vif, 33 * vif, ms) } : {});

/** La couronne d'un roi, du haut d'un crâne large de 10 unités. */
export const couronne: Objet = (ctx) => {
  ctx.save(); ctx.translate(0, -3.4);
  plein(ctx, [[-6, 3.4], [-6.8, -3.4], [-3.4, -0.6], [0, -5.4], [3.4, -0.6], [6.8, -3.4], [6, 3.4]], '#d9a441');
  plein(ctx, [[-6.2, 1.2], [6.2, 1.2], [6, 3.8], [-6, 3.8]], LAITON);
  for (const [x, couleur] of [[-3.4, '#b3271e'], [0, '#5f93b8'], [3.4, '#b3271e']] as const) { ctx.beginPath(); ctx.arc(x, 2.5, 0.8, 0, 7); ctx.fillStyle = couleur; ctx.fill(); }
  ctx.restore();
};

/** Une bourse pleine, pendue par son cordon. */
export const bourse: Objet = Object.assign((ctx: CanvasRenderingContext2D) => {
  ctx.scale(0.65, 0.65);
  ctx.beginPath(); ctx.moveTo(-1.2, 0.4); ctx.lineTo(0, 4); ctx.lineTo(1.4, 0.4); ctx.strokeStyle = CORDON; ctx.lineWidth = 0.9; ctx.stroke();
  plein(ctx, [[-1.6, 4.4], [-4.4, 7.4], [-5.4, 11.4], [-3.6, 14.2], [0, 15], [3.6, 14.2], [5.4, 11.4], [4.4, 7.4], [1.6, 4.4], [3, 2.2], [-3, 2.2]], '#7a4b2c');
  ctx.beginPath(); ctx.moveTo(-2, 4.3); ctx.lineTo(2, 4.3); ctx.strokeStyle = CORDON; ctx.lineWidth = 1.3; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-1.2, 6); ctx.quadraticCurveTo(-3.2, 9, -2.6, 12); ctx.moveTo(1, 6); ctx.quadraticCurveTo(2.4, 9, 1.6, 12.6); ctx.strokeStyle = '#4c2d18'; ctx.lineWidth = 0.7; ctx.stroke();
}, { pend: true as const });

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
