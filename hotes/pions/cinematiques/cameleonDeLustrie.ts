/**
 * Ce qui suit les voyageurs du « Guide touristique de la Lustrie » (`guideDeLustrie.ts`) : un Skink caméléon, chasseur que sa peau
 * confond avec ce qui l'entoure, et dont chaque œil regarde de son côté. MyEdO/game#7981
 */
import { borne, hasard, melange } from '../../kit/peinture';
import type { Point } from '../../kit/animation/trace';
import { courbe, disque, place, type Toile } from './decorsDeLustrie';

/** Un œil en tourelle, large de `t`, tourné vers `regard`, `ouvert` de 0 à 1, sous une paupière de la `peau` qu'il imite. */
function oeil(ctx: Toile, x: number, y: number, t: number, [rx, ry]: Point, ouvert: number, peau: string, trait: string): void {
  place(ctx, x, y, () => {
    disque(ctx, 0, 0, t, peau); ctx.lineWidth = t * 0.07; ctx.strokeStyle = trait; ctx.beginPath(); ctx.arc(0, 0, t, 0, 7); ctx.stroke();
    ctx.lineWidth = t * 0.05; for (const u of [0.84, 0.68]) { ctx.beginPath(); ctx.arc(rx * t * 0.3 * (1 - u) * 2, ry * t * 0.3 * (1 - u) * 2, t * u, 0, 7); ctx.stroke(); }
    if (ouvert <= 0.02) return;
    place(ctx, rx * t * 0.36, ry * t * 0.36, () => {
      ctx.save(); ctx.beginPath(); ctx.ellipse(0, 0, t * 0.5, t * 0.5 * ouvert, 0, 0, 7); ctx.clip();
      disque(ctx, 0, 0, t * 0.5, '#f2c21c'); disque(ctx, 0, 0, t * 0.36, '#ffe26a'); ctx.fillStyle = '#0b0806'; ctx.beginPath(); ctx.ellipse(0, 0, t * 0.13, t * 0.4, 0, 0, 7); ctx.fill();
      disque(ctx, -t * 0.14, -t * 0.18, t * 0.07, '#fffbe6'); ctx.restore();
      ctx.lineWidth = t * 0.07; ctx.beginPath(); ctx.ellipse(0, 0, t * 0.5, t * 0.5 * ouvert, 0, 0, 7); ctx.stroke();
    });
  });
}
/** Où erre un œil livré à lui-même : d'un point à l'autre, par saccades, chacun à sa `graine`. */
const errance = (ms: number, graine: number): Point => { const q = hasard(graine * 97 + Math.floor((ms + graine * 410) / 830)); return [q() * 1.8 - 0.9, q() * 1.6 - 0.8]; };

/** Les deux yeux du chasseur, seuls visibles, sur un fond de la couleur `peau` ; ils s'ouvrent à l'instant `de` et clignent. */
export function peindreSesYeux(ctx: Toile, ms: number, [x, y]: Point, t: number, peau: string, de = 0): void {
  const c = (ms + 700) % 3700, ouvert = borne((ms - de) / 260) * (c < 160 ? Math.abs(c - 80) / 80 : 1), trait = melange(peau, '#1b120a', 0.55);
  oeil(ctx, x - t * 1.5, y, t, errance(ms, 1), ouvert, peau, trait); oeil(ctx, x + t * 1.5, y, t, errance(ms, 2), ouvert, peau, trait);
}

/** Sa patte refermée sur un bord, les doigts vers le bas, le milieu du bord à l'origine. */
export function peindreSaPatte(ctx: Toile, peau: string, trait: string): void {
  courbe(ctx, 'M-46,-150C-58,-90 -60,-40 -40,-8L40,-8C60,-40 58,-90 46,-150Z', peau, 4, trait);
  for (const [x, a, L] of [[-40, 0.16, 56], [-14, 0.05, 72], [14, -0.05, 72], [40, -0.16, 56]] as const) place(ctx, x, -12, () => {
    courbe(ctx, `M-13,-14C-17,${L * 0.4} -14,${L * 0.8} -9,${L}L9,${L}C14,${L * 0.8} 17,${L * 0.4} 13,-14Z`, peau, 4, trait);
    courbe(ctx, `M-8,${L - 4}Q-7,${L + 22} 2,${L + 36}Q9,${L + 18} 8,${L - 4}Z`, '#e9dcb4', 3, trait);
    ctx.lineWidth = 2; ctx.strokeStyle = trait; for (const u of [0.3, 0.55]) { ctx.beginPath(); ctx.moveTo(-8, L * u); ctx.quadraticCurveTo(0, L * u + 5, 8, L * u); ctx.stroke(); }
  }, a);
}

const ECAILLES = (() => { const q = hasard(58); return Array.from({ length: 90 }, () => { const a = q() * 7, d = Math.sqrt(q()); return [Math.cos(a) * d * 128, Math.sin(a) * d * 88 + 8, 3 + q() * 6] as const; }); })();
/** Sa tête, face à nous, le milieu du crâne à l'origine : `fixe` : à 1 ses deux yeux nous regardent ; `gueule` ouverte de 0 à 1. */
export function peindreSaTete(ctx: Toile, ms: number, { fixe, gueule, peau, trait }: { fixe: number; gueule: number; peau: string; trait: string }): void {
  const ombre = melange(peau, '#000000', 0.4), clair = melange(peau, '#fff2c0', 0.25);
  courbe(ctx, 'M-96,70C-190,130 -230,240 -240,420L240,420C230,240 190,130 96,70Z', ombre, 5, trait);
  for (let i = 0; i < 6; i++) courbe(ctx, `M${-60 + 3 * i},${120 + 34 * i}Q0,${150 + 36 * i} ${60 - 3 * i},${120 + 34 * i}`, null, 3, trait);
  courbe(ctx, 'M0,-190C34,-150 60,-122 98,-92C140,-60 150,-10 132,34C112,84 56,112 0,112C-56,112 -112,84 -132,34C-150,-10 -140,-60 -98,-92C-60,-122 -34,-150 0,-190Z', peau, 5, trait);
  courbe(ctx, 'M0,-190C16,-150 22,-110 22,-70L-22,-70C-22,-110 -16,-150 0,-190Z', clair, 3, trait);
  ctx.save(); ctx.globalAlpha = 0.5; for (const [x, y, t] of ECAILLES) { ctx.lineWidth = 1.6; ctx.strokeStyle = trait; ctx.beginPath(); ctx.arc(x, y - 10, t, 0.4, 3.4); ctx.stroke(); } ctx.restore();
  const g = 46 * gueule;
  if (gueule > 0.02) {
    courbe(ctx, `M-112,40Q0,${70 - g * 0.2} 112,40Q96,${64 + g} 0,${78 + g * 1.4}Q-96,${64 + g} -112,40Z`, '#3a0d12', 4, trait);
    for (let i = -7; i <= 7; i++) { const x = i * 13.5, y = 40 + (1 - (x / 112) ** 2) * (15 - g * 0.1); courbe(ctx, `M${x - 6},${y}L${x},${y + 8 + 14 * gueule}L${x + 6},${y}Z`, '#f3ead0', 2, trait); }
  } else { courbe(ctx, 'M-120,34Q-60,66 0,66Q60,66 120,34', null, 5, trait); courbe(ctx, 'M-120,34l-10,-8M120,34l10,-8', null, 4, trait); }
  for (const s of [-1, 1]) courbe(ctx, `M${s * 14},14q${s * 7},-5 ${s * 11},4`, null, 4, trait);
  for (const s of [-1, 1]) { const [ex, ey] = errance(ms, s + 4), v: Point = [ex * (1 - fixe) - s * 0.12 * fixe, ey * (1 - fixe) + 0.1 * fixe]; oeil(ctx, s * 104, -44, 54, v, 1, peau, trait); }
}
