/**
 * Les décors du « Guide touristique de la Lustrie » (`guideDeLustrie.ts`), lus dans le livre de Lustrie : le port norse de Skeggi,
 * une plage, la jungle, la Citadelle du Crépuscule sous ses brumes, le Château Noir, la cité-temple de Tlaxtlan et ses salles, la
 * nuit. L'horizon est à 0, le sol va jusqu'au bas de l'image. Tout s'y peint d'une graine. MyEdO/game#7981
 */
import { adoucie, borne, brisee, ENCRE, flamme, hasard, melange, polygone, trace } from '../../kit/peinture';
import type { Vue } from '../../kit/animation/scene';
import type { Point } from '../../kit/animation/trace';
import { lueur } from './campOrc';

export type Toile = CanvasRenderingContext2D;
export const plein = (ctx: Toile, pts: readonly Point[], fond: string, trait = 2.2, encre = ENCRE) => {
  polygone(ctx, pts); ctx.fillStyle = fond; ctx.fill();
  if (trait) { ctx.lineWidth = trait; ctx.lineJoin = 'round'; ctx.strokeStyle = encre; ctx.stroke(); }
};
export const courbe = (ctx: Toile, d: string, fond: string | null, trait = 2.2, encre = ENCRE) => {
  const p = new Path2D(d);
  if (fond) { ctx.fillStyle = fond; ctx.fill(p); }
  if (trait) { ctx.lineWidth = trait; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.strokeStyle = encre; ctx.stroke(p); }
};
export const disque = (ctx: Toile, x: number, y: number, r: number, fond: string, trait = 0) => { ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fillStyle = fond; ctx.fill(); if (trait) { ctx.lineWidth = trait; ctx.strokeStyle = ENCRE; ctx.stroke(); } };
/** Ce que peint `f` à la place (`x`, `y`), à l'`echelle`, penché de `angle`. */
export const place = (ctx: Toile, x: number, y: number, f: () => void, angle = 0, echelle: number | Point = 1) => {
  const [a, b] = typeof echelle === 'number' ? [echelle, echelle] : echelle;
  ctx.save(); ctx.translate(x, y); if (angle) ctx.rotate(angle); if (a !== 1 || b !== 1) ctx.scale(a, b); f(); ctx.restore();
};
/** Un dégradé de haut en bas sur toute la vue, de `y0` à `y1`. */
const bande = (ctx: Toile, vue: Vue, y0: number, y1: number, arrets: readonly (readonly [number, string])[]) => {
  const d = ctx.createLinearGradient(0, y0, 0, y1);
  for (const [u, c] of arrets) d.addColorStop(u, c);
  ctx.fillStyle = d; ctx.fillRect(vue.x - 80, y0, vue.largeur + 160, y1 - y0);
};
const ciel = (ctx: Toile, vue: Vue, arrets: readonly (readonly [number, string])[]) => { ctx.fillStyle = arrets[0][1]; ctx.fillRect(vue.x - 80, vue.y - 80, vue.largeur + 160, vue.hauteur + 160); bande(ctx, vue, -620, 6, arrets); };
const sol = (ctx: Toile, vue: Vue, y: number, haut: string, bas: string) => bande(ctx, vue, y, vue.y + vue.hauteur + 80, [[0, haut], [1, bas]]);

const r = hasard(1492);
const nuages = Array.from({ length: 9 }, (_, i) => ({ x: -620 + i * 160 + r() * 60, y: -470 + r() * 330, l: 60 + r() * 80, b: Array.from({ length: 5 }, () => 0.55 + r() * 0.5) }));
/** Des nuages plats dessous, ronds dessus, qui dérivent. */
export function peindreLesNuages(ctx: Toile, ms: number, clair: string, ombre: string): void {
  for (const { x, y, l, b } of nuages) place(ctx, x + ms * 0.0035, y, () => {
    for (const [fond, dy] of [[ombre, 5], [clair, 0]] as const) {
      ctx.fillStyle = fond; ctx.beginPath(); ctx.moveTo(-l, dy);
      b.forEach((h, i) => { const x0 = -l + (2 * l * i) / 5, x1 = x0 + (2 * l) / 5; ctx.bezierCurveTo(x0 - 6, dy - l * 0.42 * h, x1 + 6, dy - l * 0.42 * h, x1, dy); });
      ctx.closePath(); ctx.fill();
    }
  });
}
/** Une ligne de crêtes de jungle, ronde comme des cimes, au pied de `y`. */
const cimes = (graine: number, y: number, h: number, pas: number): Point[] => { const q = hasard(graine), pts: Point[] = []; for (let x = -760; x <= 760; x += pas) { const s = h * (0.55 + 0.45 * Math.sin(x / 130 + graine)) + q() * h * 0.35; pts.push([x, y - s * 0.72], [x + pas * 0.3, y - s], [x + pas * 0.7, y - s * 0.96]); } return [[-780, y + 60], ...pts, [780, y + 60]]; };
const CIMES_LOIN = cimes(3, 0, 74, 34), CIMES_PRES = cimes(8, 6, 46, 26);
const VOLCANS: Point[][] = [[[180, 4], [276, -132], [292, -128], [308, -136], [420, 4]], [[-460, 4], [-330, -112], [-300, -110], [-150, 4]]];
/** Les volcans de l'Épine de Sotek et leur fumée, derrière la jungle. */
function peindreLArrierePays(ctx: Toile, ms: number, loin: string, pres: string, volcan: string): void {
  for (const [i, v] of VOLCANS.entries()) {
    plein(ctx, v, volcan, 1.6, melange(volcan, ENCRE, 0.5));
    const [x, y] = v[2]; for (let k = 0; k < 6; k++) { const u = ((ms / 9000 + k / 6 + i * 0.3) % 1); disque(ctx, x + 40 * u + 6 * Math.sin(k * 3 + ms / 900), y - 8 - 120 * u, 8 + 26 * u, `rgba(90,84,96,${0.34 * (1 - u)})`); }
  }
  plein(ctx, CIMES_LOIN, loin, 1.4, melange(loin, ENCRE, 0.45));
  plein(ctx, CIMES_PRES, pres, 1.8, melange(pres, ENCRE, 0.55));
}
/** Un palmier au pied (`x`, `y`), haut de `h`, penché de `penche`, que le vent balance. */
export function peindreLePalmier(ctx: Toile, x: number, y: number, h: number, penche: number, ms: number, nuit = 0): void {
  const vent = Math.sin(ms / 1300 + x) * 0.03, X = x + h * (penche + vent), Y = y - h, teinte = (c: string) => melange(c, '#0d1322', nuit);
  courbe(ctx, `M${x - 9},${y}Q${x + h * penche * 0.2 - 4},${y - h * 0.55} ${X - 4},${Y}L${X + 4},${Y}Q${x + h * penche * 0.2 + 9},${y - h * 0.5} ${x + 10},${y}Z`, teinte('#8a6a43'));
  for (let i = 1; i < 9; i++) { const u = i / 9, cx = x + (X - x) * u ** 1.6, cy = y - h * u; ctx.lineWidth = 1.2; ctx.strokeStyle = teinte('#4d3820'); ctx.beginPath(); ctx.moveTo(cx - 7 + 4 * u, cy); ctx.quadraticCurveTo(cx, cy + 4, cx + 7 - 4 * u, cy - 1); ctx.stroke(); }
  for (const [i, a] of [-2.75, -0.4, -2.2, -0.95, 2.95, 0.15, -1.6].entries()) place(ctx, X, Y, () => {
    const L = h * (0.42 + 0.05 * (i % 3));
    courbe(ctx, `M0,0Q${L * 0.45},${-L * 0.2} ${L},${L * 0.22}Q${L * 0.8},${L * 0.14} ${L * 0.72},${L * 0.22}Q${L * 0.6},${L * 0.08} ${L * 0.5},${L * 0.17}Q${L * 0.4},${L * 0.03} ${L * 0.28},${L * 0.12}Q${L * 0.2},${L * 0.02} 0,0Z`, teinte(i % 2 ? '#4f8a3c' : '#3c7433'), 1.6);
  }, a > 1.6 || a < -1.6 ? a + vent * 2 : a + vent * 2, a > 1.6 || a < -1.6 ? [1, -1] : 1);
  for (const [dx, dy] of [[-5, 4], [4, 5], [0, 8]]) disque(ctx, X + dx, Y + dy, 4.6, teinte('#6d4a26'), 1.2);
}
/** Des vagues de la mer, de l'horizon à `bas`. */
function peindreLaMer(ctx: Toile, vue: Vue, ms: number, bas: number, loin: string, pres: string, ecume = 'rgba(255,255,255,.5)'): void {
  bande(ctx, vue, 0, bas, [[0, loin], [1, pres]]);
  const q = hasard(77); ctx.lineCap = 'round';
  for (let i = 0; i < 46; i++) {
    const u = q() ** 1.5, y = 5 + (bas - 10) * u, x = ((q() * 1500 + ms * (0.004 + 0.012 * u)) % 1500) - 750, l = 10 + 34 * u;
    ctx.lineWidth = 0.8 + 1.6 * u; ctx.strokeStyle = ecume; ctx.beginPath(); ctx.moveTo(x - l, y); ctx.quadraticCurveTo(x, y - 5 * u - 1, x + l, y); ctx.stroke();
  }
}

// Skeggi ------------------------------------------------------------------------------------------------------------------
/** Une halle norse au pied (`x`, `y`) : pignons à têtes de dragon, chaume et boucliers. */
function peindreLaHalle(ctx: Toile, x: number, y: number, k: number): void {
  place(ctx, x, y, () => {
    plein(ctx, [[-96, 0], [-96, -46], [96, -46], [96, 0]], '#7d5a36');
    for (let i = -88; i < 96; i += 14) { ctx.lineWidth = 1; ctx.strokeStyle = '#4b3219'; ctx.beginPath(); ctx.moveTo(i, -44); ctx.lineTo(i, 0); ctx.stroke(); }
    plein(ctx, [[-20, 0], [-20, -34], [0, -42], [20, -34], [20, 0]], '#2a1a10');
    courbe(ctx, 'M-116,-38Q-92,-74 -84,-112Q0,-98 84,-112Q92,-74 116,-38Q0,-54 -116,-38Z', '#b08a4c');
    for (let i = -100; i <= 100; i += 13) { ctx.lineWidth = 0.9; ctx.strokeStyle = '#7b5c2c'; ctx.beginPath(); ctx.moveTo(i * 0.8, -104); ctx.lineTo(i * 1.06, -46); ctx.stroke(); }
    for (const s of [-1, 1]) place(ctx, 0, 0, () => courbe(ctx, 'M78,-108Q92,-124 108,-128Q120,-128 122,-120L112,-119Q118,-114 112,-112Q100,-112 90,-100Z', '#8e3427'), 0, [s, 1]);
    for (const [i, c] of [[-70, '#a83a2c'], [-44, '#d8c08a'], [44, '#35566e'], [70, '#a83a2c']] as const) { disque(ctx, i, -26, 11, c, 1.8); disque(ctx, i, -26, 3.4, '#a8a295', 1.2); }
  }, 0, k);
}
/** Un drakkar à l'ancre, sa voile rayée, qui roule. */
export function peindreLeDrakkar(ctx: Toile, x: number, y: number, k: number, ms: number): void {
  place(ctx, x, y + 2 * Math.sin(ms / 900), () => {
    ctx.lineWidth = 4; ctx.strokeStyle = '#4b3219'; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -128); ctx.stroke();
    courbe(ctx, 'M-52,-120Q0,-126 52,-120Q62,-84 50,-50Q0,-38 -50,-50Q-42,-84 -52,-120Z', '#e8dcc0');
    ctx.save(); ctx.clip(new Path2D('M-52,-120Q0,-126 52,-120Q62,-84 50,-50Q0,-38 -50,-50Q-42,-84 -52,-120Z')); ctx.fillStyle = '#a83a2c'; for (const i of [-40, -8, 24]) ctx.fillRect(i, -130, 16, 100); ctx.restore();
    courbe(ctx, 'M-96,-34Q-92,-48 -104,-56Q-116,-58 -120,-50L-110,-48Q-116,-42 -108,-40Q-104,8 -60,14L64,14Q102,8 104,-34Q92,-14 60,-12L-58,-12Q-92,-14 -96,-34Z', '#6b4526');
    for (let i = -52; i < 64; i += 19) disque(ctx, i, -8, 8, i % 2 ? '#a83a2c' : '#d8c08a', 1.5);
  }, 0.02 * Math.sin(ms / 1100), k);
}
export function peindreSkeggi(ctx: Toile, vue: Vue, ms: number): void {
  ciel(ctx, vue, [[0, '#4f9ac6'], [0.6, '#9fd0dc'], [1, '#f3e7bd']]);
  peindreLesNuages(ctx, ms, '#fffaf0', '#d5dfe0');
  peindreLArrierePays(ctx, ms, '#5f9270', '#3f7650', '#8a8ea6');
  peindreLaMer(ctx, vue, ms, 40, '#4e93a8', '#5fb0b4');
  peindreLeDrakkar(ctx, 330, 30, 0.95, ms);
  sol(ctx, vue, 34, '#dcc08a', '#b38e57');
  ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.beginPath(); for (let x = -720; x <= 720; x += 16) ctx.lineTo(x, 35 + 3 * Math.sin(x / 38 + ms / 700)); ctx.stroke();
  peindreLaHalle(ctx, -300, 46, 1.12); peindreLaHalle(ctx, 76, 44, 0.86);
  for (const [x, h] of [[-420, 190], [208, 170]]) peindreLePalmier(ctx, x, 50, h, x < 0 ? 0.18 : -0.12, ms);
}

/** L'idole de Skeggi : un pieu, des crânes et l'étoile à huit branches. */
export function peindreLIdole(ctx: Toile, x: number, y: number, ms: number): void {
  place(ctx, x, y, () => {
    courbe(ctx, 'M-7,0L-5,-84H5L7,0Z', '#4b3219');
    place(ctx, 0, -100, () => { for (let i = 0; i < 8; i++) place(ctx, 0, 0, () => courbe(ctx, 'M-2,0V-20L-6,-19L0,-31L6,-19L2,-20V0Z', '#8e2a20', 1.4), (i * Math.PI) / 4); disque(ctx, 0, 0, 7, '#8e2a20', 1.8); disque(ctx, 0, 0, 3, '#1b120a'); });
    for (const [dx, dy] of [[0, -56], [-1, -36]]) { courbe(ctx, `M${dx - 7},${dy - 6}Q${dx},${dy - 16} ${dx + 7},${dy - 6}L${dx + 5},${dy + 1}H${dx + 3}V${dy + 6}H${dx - 3}V${dy + 1}H${dx - 5}Z`, '#e6dcc0', 1.4); disque(ctx, dx - 3, dy - 4, 1.7, '#1b120a'); disque(ctx, dx + 3, dy - 4, 1.7, '#1b120a'); }
    for (const s of [-1, 1]) { courbe(ctx, `M${s * 26},4L${s * 23},-14H${s * 33}L${s * 30},4Z`, '#5b4a3a', 1.6); flamme(ctx, s * 28, -14, 17, 8, 0.08 * Math.sin(ms / 160 + s), '#ff8a3a'); }
  });
}

// Port Reaver -------------------------------------------------------------------------------------------------------------
/** Un pavillon noir à tête de mort, sa hampe à l'origine, que le vent bat. */
const pavillon = (ctx: Toile, ms: number, k: number) => place(ctx, 0, 0, () => {
  const v = 3 * Math.sin(ms / 210); courbe(ctx, `M0,0Q14,${-4 + v} 26,${v}T52,${-v}L50,${28 - v}Q36,${30 + v} 25,${28 + v}T0,28Z`, '#17131a', 1.6);
  disque(ctx, 25, 12 + v * 0.6, 6, '#efe8d6'); ctx.fillStyle = '#efe8d6'; ctx.fillRect(22, 16 + v * 0.6, 6, 4); disque(ctx, 22.8, 12 + v * 0.6, 1.5, '#17131a'); disque(ctx, 27.2, 12 + v * 0.6, 1.5, '#17131a');
  ctx.lineWidth = 2; ctx.strokeStyle = '#efe8d6'; ctx.beginPath(); ctx.moveTo(15, 19); ctx.lineTo(35, 25); ctx.moveTo(35, 19); ctx.lineTo(15, 25); ctx.stroke();
}, 0, k);
/** Une cabane de planches sur pilotis. */
const cabane = (ctx: Toile, l: number, h: number, bois: string, toit: string) => {
  for (const x of [-l * 0.42, 0, l * 0.42]) { ctx.lineWidth = 5; ctx.strokeStyle = '#3a2716'; ctx.beginPath(); ctx.moveTo(x, -h * 0.3); ctx.lineTo(x * 1.06, 14); ctx.stroke(); }
  plein(ctx, [[-l / 2, -h * 0.26], [-l / 2 + 3, -h], [l / 2 - 5, -h - 4], [l / 2, -h * 0.26]], bois);
  for (let i = 1; i < 6; i++) { ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(30,16,6,.6)'; ctx.beginPath(); ctx.moveTo(-l / 2 + 2, -h * (0.26 + 0.125 * i)); ctx.lineTo(l / 2 - 3, -h * (0.26 + 0.13 * i)); ctx.stroke(); }
  plein(ctx, [[-l * 0.6, -h + 4], [-l * 0.3, -h * 1.5], [l * 0.36, -h * 1.54], [l * 0.62, -h]], toit);
  plein(ctx, [[-l * 0.3, -h * 0.26], [-l * 0.3, -h * 0.74], [-l * 0.06, -h * 0.74], [-l * 0.06, -h * 0.26]], '#1b120c', 1.6); plein(ctx, [[l * 0.12, -h * 0.5], [l * 0.12, -h * 0.76], [l * 0.34, -h * 0.76], [l * 0.34, -h * 0.5]], '#ffc766', 1.6);
};
/** La baie de Port Reaver ; `coule` : de 0 à 1, le navire qui a amené le groupe. */
export function peindrePortReaver(ctx: Toile, vue: Vue, ms: number, coule: number): void {
  ciel(ctx, vue, [[0, '#4a86a8'], [0.62, '#d9a878'], [1, '#ffe0a0']]);
  peindreLesNuages(ctx, ms, '#ffeed6', '#d0a48e');
  peindreLArrierePays(ctx, ms, '#6b7f6a', '#46604a', '#8a7a90');
  peindreLaMer(ctx, vue, ms, 44, '#3f7f92', '#5a9fa0');
  if (coule < 1) { ctx.save(); ctx.beginPath(); ctx.rect(-900, -900, 1800, 928); ctx.clip(); place(ctx, 232, 24 + 150 * coule, () => {
    for (const [x, h] of [[-26, 104], [20, 122]]) { ctx.lineWidth = 3.6; ctx.strokeStyle = '#4b3219'; ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, -h); ctx.stroke(); for (const u of [0.46, 0.84]) courbe(ctx, `M${x - 22 + 6 * u},${-h * u - 14}H${x + 22 - 6 * u}Q${x + 30 - 6 * u},${-h * u + 4} ${x + 23 - 4 * u},${-h * u + 20}H${x - 23 + 4 * u}Q${x - 15},${-h * u + 4} ${x - 22 + 6 * u},${-h * u - 14}Z`, '#f3ead2', 1.8); }
    courbe(ctx, 'M-68,-26H-44V-16H44L72,-30Q66,4 48,12H-50Q-66,2 -68,-26Z', '#7a4f2a'); courbe(ctx, 'M-64,-10Q0,-2 66,-14', null, 2, '#d8b45a');
  }, 0.03 * Math.sin(ms / 1000) + 0.75 * coule); ctx.restore(); }
  place(ctx, -330, 34, () => { ctx.lineWidth = 4; ctx.strokeStyle = '#2f2013'; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -150); ctx.stroke(); courbe(ctx, 'M-40,-128H40Q50,-92 42,-60H-42Q-30,-92 -40,-128Z', '#2a2326', 2); courbe(ctx, 'M-78,-26H78Q74,6 52,14H-54Q-74,2 -78,-26Z', '#4b3219'); place(ctx, 0, -178, () => pavillon(ctx, ms, 0.8)); }, 0.02 * Math.sin(ms / 1200));
  /** Le fort, sur son rocher, et son canon. */
  courbe(ctx, 'M-60,50L-44,-20Q-10,-48 40,-46L88,-44Q112,-10 128,50Z', '#7d6a52', 2.2);
  plein(ctx, [[-30, -34], [-30, -112], [-16, -112], [-16, -102], [2, -102], [2, -112], [18, -112], [18, -102], [38, -102], [38, -112], [56, -112], [56, -34]], '#a08a6a', 2.2);
  courbe(ctx, 'M44,-98L74,-98Q79,-92 74,-86L44,-84Z', '#2b2a2e', 1.8); ctx.lineWidth = 3; ctx.strokeStyle = '#3a2716'; ctx.beginPath(); ctx.moveTo(4, -106); ctx.lineTo(4, -172); ctx.stroke(); place(ctx, 4, -170, () => pavillon(ctx, ms + 500, 1));
  sol(ctx, vue, 38, '#c9a873', '#8f6d42');
  for (const [x, y, l, h, b, c] of [[-236, 40, 96, 74, '#8a6238', '#5b4630'], [-140, 46, 78, 58, '#76522e', '#6f5a3a'], [330, 50, 104, 78, '#7f5a34', '#57432d']] as const) place(ctx, x, y, () => cabane(ctx, l, h, b, c));
  for (const [x, y] of [[-70, 76], [-48, 82], [306, 96]]) { courbe(ctx, `M${x - 11},${y}Q${x - 15},${y - 14} ${x - 11},${y - 28}H${x + 11}Q${x + 15},${y - 14} ${x + 11},${y}Z`, '#8a5a30', 1.8); ctx.lineWidth = 2; ctx.strokeStyle = '#3c3a3a'; ctx.beginPath(); ctx.moveTo(x - 13, y - 8); ctx.lineTo(x + 13, y - 8); ctx.moveTo(x - 13, y - 20); ctx.lineTo(x + 13, y - 20); ctx.stroke(); }
}

// L'anse des corsaires ----------------------------------------------------------------------------------------------------
/** Une cage de fer pendue au bordé, et des doigts à ses barreaux. */
const cage = (ctx: Toile, x: number, y: number, ms: number, pleine: boolean) => place(ctx, x, y, () => {
  ctx.lineWidth = 1.6; ctx.strokeStyle = '#0d0b10'; ctx.beginPath(); ctx.moveTo(0, -10); ctx.lineTo(0, 0); ctx.stroke();
  courbe(ctx, 'M-8,4Q0,-6 8,4V26H-8Z', '#26202c', 1.6); if (pleine) { disque(ctx, -2.4, 11, 1.2, '#f2e8cf'); disque(ctx, 2.4, 11, 1.2, '#f2e8cf'); }
  ctx.lineWidth = 1.5; ctx.strokeStyle = '#8b8894'; for (const d of [-7, -3.5, 0, 3.5, 7]) { ctx.beginPath(); ctx.moveTo(d, 3); ctx.lineTo(d, 26); ctx.stroke(); }
}, 0.07 * Math.sin(ms / 640 + x));
/** Le navire des corsaires au pied (`x`, `y`) : une lame noire, des voiles en dents, des cages au bordé, et sur son pont ce que peint `pont`. */
export function peindreLeCorsaire(ctx: Toile, x: number, y: number, k: number, ms: number, pont: () => void = () => {}): void {
  place(ctx, x, y, () => {
    for (const [mx, h] of [[-54, 168], [22, 206], [84, 140]]) {
      ctx.lineWidth = 4.4; ctx.strokeStyle = '#17131a'; ctx.beginPath(); ctx.moveTo(mx, -20); ctx.lineTo(mx + 4, -h); ctx.stroke();
      const v = 2.5 * Math.sin(ms / 500 + mx);
      courbe(ctx, `M${mx + 5},${-h + 6}Q${mx - 26 + v},${-h * 0.62} ${mx - 58 + v},${-h * 0.36}L${mx - 40 + v},${-h * 0.38}L${mx - 34 + v},${-h * 0.27}L${mx - 18},${-h * 0.35}L${mx - 6},${-h * 0.24}L${mx + 2},${-h * 0.3}Z`, '#4c1f52', 2);
      for (const u of [0.72, 0.52]) courbe(ctx, `M${mx + 4},${-h * u}L${mx - 40 * (1.14 - u) - 8 + v},${-h * u + 12}`, null, 1.6, '#2a0f30');
      courbe(ctx, `M${mx + 4},${-h - 12}L${mx + 20},${-h - 4 + v}L${mx + 4},${-h + 3}Z`, '#8e1a3a', 1.4);
    }
    pont();
    courbe(ctx, 'M-128,-66L-104,-42L-96,-62L-82,-32L70,-30L92,-48L98,-34L176,-58Q128,-10 96,12H-84Q-116,-8 -128,-66Z', '#211c28', 2.2);
    courbe(ctx, 'M-104,-22Q0,-6 128,-28', null, 2.2, '#a88a3e');
    for (const [i, c] of [-66, -38, -10, 18, 46].entries()) cage(ctx, c, -12, ms, i % 2 === 0);
    for (const [lx, ly] of [[-122, -72], [92, -54]]) { lueur(ctx, lx, ly, 26, '#b86bff', 0.6); disque(ctx, lx, ly, 4, '#e2c2ff', 1.4); }
  }, 0.015 * Math.sin(ms / 1200), k);
}
/** L'anse où ils ont mouillé : au loin, leur arche noire, une ville qui flotte. */
export function peindreLAnse(ctx: Toile, vue: Vue, ms: number): void {
  ciel(ctx, vue, [[0, '#4b4a7a'], [0.55, '#a07a9a'], [1, '#f3c39a']]);
  peindreLesNuages(ctx, ms, '#d8b9c4', '#93789a');
  place(ctx, -30, 4, () => { plein(ctx, [[-120, 0], [-104, -26], [-78, -22], [-70, -62], [-60, -24], [-44, -28], [-32, -92], [-20, -30], [-8, -26], [6, -128], [20, -28], [36, -30], [46, -84], [56, -26], [78, -24], [86, -52], [96, -20], [116, -14], [130, 0]], '#6f5a80', 1.4, '#54426a'); for (const [x, y] of [[-32, -52], [6, -78], [6, -52], [46, -48], [-70, -38]]) disque(ctx, x, y, 1.5, '#ffd9a0'); }, 0, 0.8);
  peindreLaMer(ctx, vue, ms, 46, '#6a6590', '#8a86a0');
}
export function peindreLeSableDeLAnse(ctx: Toile, vue: Vue, ms: number): void {
  sol(ctx, vue, 40, '#c4a58c', '#7d6258');
  ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(255,245,240,.7)'; ctx.beginPath(); for (let x = -720; x <= 720; x += 16) ctx.lineTo(x, 41 + 3 * Math.sin(x / 38 + ms / 700)); ctx.stroke();
  courbe(ctx, 'M-34,56Q-32,20 -6,8Q28,-4 44,20Q60,34 60,58Z', '#7b6e76', 2.2);
}

// La plage ----------------------------------------------------------------------------------------------------------------
/** Où la mer lèche le sable de la plage. */
export const GREVE = 118;
export function peindreLaPlage(ctx: Toile, vue: Vue, ms: number): void {
  ciel(ctx, vue, [[0, '#2f8fd0'], [0.6, '#86cfe6'], [1, '#e8f6e6']]);
  disque(ctx, 270, -150, 30, '#fff6cf'); lueur(ctx, 270, -150, 170, '#fff2b8', 0.6);
  peindreLesNuages(ctx, ms, '#ffffff', '#dcebf0');
  plein(ctx, CIMES_LOIN.map(([x, y]): Point => [x * 0.5 - 420, y * 0.5 + 2]), '#5d9a78', 1.2, '#2c5a45');
}
export function peindreLEau(ctx: Toile, vue: Vue, ms: number): void {
  peindreLaMer(ctx, vue, ms, GREVE, '#1f86ad', '#5cc9c4');
  /** L'épave de ceux d'avant. */
  place(ctx, 372, 44, () => { courbe(ctx, 'M-70,8Q-60,-26 -30,-34L-16,6ZM-6,8L4,-44L16,-42L14,8ZM30,8L46,-38L56,-34L48,8Z', '#6b5138'); ctx.lineWidth = 4; ctx.strokeStyle = '#4b3219'; ctx.beginPath(); ctx.moveTo(10, 4); ctx.lineTo(40, -92); ctx.moveTo(20, -66); ctx.lineTo(56, -56); ctx.stroke(); }, 0.06);
}
export function peindreLeSable(ctx: Toile, vue: Vue, ms: number): void {
  sol(ctx, vue, GREVE, '#f3dca2', '#d9b26a');
  const flux = 7 * Math.sin(ms / 1400);
  for (const [dy, c] of [[4, 'rgba(120,205,200,.55)'], [0, 'rgba(255,255,255,.85)']] as const) { ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(-800, GREVE - 8); for (let x = -760; x <= 760; x += 20) ctx.lineTo(x, GREVE + flux + dy + 4 * Math.sin(x / 47) + 2 * Math.sin(x / 19 + ms / 600)); ctx.lineTo(800, GREVE - 8); ctx.fill(); }
  peindreLePalmier(ctx, -330, 190, 330, 0.22, ms);
}

// La jungle ---------------------------------------------------------------------------------------------------------------
const FEUILLES = Array.from({ length: 26 }, (_, i) => ({ x: -620 + i * 50 + r() * 30, y: -90 + r() * 80, l: 70 + r() * 90, a: -2.6 + r() * 2.1, c: r() }));
const TRONCS = Array.from({ length: 11 }, (_, i) => ({ x: -560 + i * 112 + r() * 40, l: 22 + r() * 26, c: r() }));
/** Une grande feuille à nervures, sa queue à l'origine, vers la droite. */
const feuille = (ctx: Toile, L: number, fond: string) => {
  courbe(ctx, `M0,0Q${L * 0.3},${-L * 0.28} ${L},0Q${L * 0.3},${L * 0.28} 0,0Z`, fond, 1.8);
  ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(12,30,18,.55)'; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(L * 0.94, 0);
  for (const u of [0.25, 0.42, 0.6, 0.76]) { ctx.moveTo(L * u, 0); ctx.lineTo(L * (u + 0.12), -L * 0.11 * (1.2 - u)); ctx.moveTo(L * u, 0); ctx.lineTo(L * (u + 0.12), L * 0.11 * (1.2 - u)); } ctx.stroke();
};
export function peindreLaJungle(ctx: Toile, vue: Vue, ms: number, nuit = 0): void {
  const T = (c: string) => melange(c, '#060a12', nuit);
  ciel(ctx, vue, [[0, T('#1d5a3a')], [0.7, T('#3f8a50')], [1, T('#a5cf7a')]]);
  plein(ctx, CIMES_LOIN.map(([x, y]): Point => [x, y * 2.4 + 10]), T('#4f9458'), 0);
  for (const { x, l, c } of TRONCS) { const X = x, pied = 40 + 30 * c; courbe(ctx, `M${X - l * 0.9},${pied}Q${X - l * 0.4},${pied - 90} ${X - l * 0.42},-700L${X + l * 0.42},-700Q${X + l * 0.4},${pied - 90} ${X + l},${pied}Z`, T(melange('#4b3b28', '#2e5a3a', c))); }
  if (nuit < 0.5) for (const [x, l] of [[-210, 60], [60, 90], [300, 50]]) { ctx.fillStyle = 'rgba(255,250,190,.13)'; polygone(ctx, [[x + 120, -700], [x + 120 + l, -700], [x + l * 1.7, 80], [x, 80]]); ctx.fill(); }
  sol(ctx, vue, 26, T('#4d7a3a'), T('#2a4423'));
  for (const { x, y, l, a, c } of FEUILLES) place(ctx, x, 40 + y * 0.3, () => feuille(ctx, l, T(melange('#3c8a45', '#7ab648', c))), a + 0.04 * Math.sin(ms / 1100 + x));
  for (const [x, dy] of [[-250, 0], [-60, 60], [180, 20], [330, 80]]) { ctx.lineWidth = 5; ctx.strokeStyle = T('#35542a'); ctx.beginPath(); ctx.moveTo(x - 90, -640); ctx.quadraticCurveTo(x + 10 * Math.sin(ms / 1500 + x), -260 + dy, x + 80, -640); ctx.stroke(); }
}
/** Le feuillage du premier plan, aux deux bords de l'image. */
export function peindreLePremierPlan(ctx: Toile, vue: Vue, ms: number, nuit = 0): void {
  const T = (c: string) => melange(c, '#060a12', nuit), bas = vue.y + vue.hauteur, droite = vue.x + vue.largeur;
  for (const [x, y, L, a, c] of [[droite + 20, bas + 10, 210, -2.5, '#2c6b3a'], [droite + 26, bas - 110, 190, -2.9, '#3c8a45'], [droite + 20, vue.y - 10, 230, 2.5, '#255c34'], [vue.x - 20, vue.y - 14, 240, 0.6, '#2c6b3a'], [vue.x - 26, bas - 40, 130, -0.8, '#3c8a45']] as const)
    place(ctx, x, y, () => feuille(ctx, L, T(c)), a + 0.03 * Math.sin(ms / 900 + L));
}
/** La plante gloutonne : ses fruits, sa lèvre du bas, puis, par-dessus qui s'y penche, celle du haut, `ouverte` de 0 à 1 ; `plein_` : son
 *  ventre rebondi. Son pied à l'origine. */
export function peindreLaPlante(ctx: Toile, ouverte: number, gros: number, dessus: boolean): void {
  const charniere: Point = [34, -58];
  if (!dessus) {
    for (const [a, L] of [[-2.9, 74], [-0.3, 66], [-2.5, 60], [-0.7, 54]]) place(ctx, 0, -2, () => feuille(ctx, L, '#3f8a3c'), a);
    courbe(ctx, `M-8,0C-14,-16 ${-26 - 14 * gros},-24 ${-28 - 16 * gros},-42C${-28 - 16 * gros},-56 -20,-62 0,-62L34,-60C${46 + 12 * gros},-46 ${36 + 14 * gros},-22 12,-10L10,0Z`, '#6fae4a', 2.6);
    for (const [x, y] of [[-14, -34], [6, -24], [16, -42], [-4, -46]]) disque(ctx, x * (1 + 0.4 * gros), y, 3.4, '#a83e6a');
  }
  const lobe = (angle: number, fond: string, dedans: string) => place(ctx, ...charniere, () => {
    courbe(ctx, 'M0,0C-18,-26 -66,-30 -92,-4C-70,8 -24,14 0,0Z', fond, 2.6);
    courbe(ctx, 'M-6,-3C-24,-18 -62,-20 -82,-5C-62,3 -24,7 -6,-3Z', dedans, 1.2);
    for (let i = 0; i < 7; i++) { const u = i / 6, x = -90 + 70 * u, y = -5 + 9 * Math.sin(Math.PI * u) * 0.9; courbe(ctx, `M${x - 4},${y}L${x - 3 - 4 * (1 - u)},${y + 15}L${x + 4},${y + 1}Z`, '#fbf3d2', 1.2); }
  }, angle);
  if (dessus) lobe(-0.02 + 0.95 * ouverte, '#8fc552', '#d2476e');
  else {
    place(ctx, ...charniere, () => { courbe(ctx, 'M0,0C-18,20 -66,24 -92,4C-70,-8 -24,-12 0,0Z', '#5b9a3f', 2.6); courbe(ctx, 'M-6,1C-24,13 -62,14 -82,4C-62,-5 -24,-7 -6,1Z', '#b8375c', 1.2); });
    if (ouverte > 0.25) for (const [x, y, c] of [[-24, -63, '#ffb52e'], [-10, -67, '#ff8a2a'], [2, -63, '#ffcf4a'], [-14, -57, '#ffb52e']] as const) { disque(ctx, x, y, 6.4, c, 1.5); disque(ctx, x - 2, y - 2, 1.7, '#fff3c4'); }
  }
}

// La Citadelle du Crépuscule ------------------------------------------------------------------------------------------------
/** Le créneau d'où tirent les balistes de la Citadelle. */
export const CRENEAU: Point = [150, -196];
export function peindreLeCap(ctx: Toile, vue: Vue, ms: number, parait: number): void {
  ciel(ctx, vue, [[0, '#5a6f94'], [0.6, '#a5b4c4'], [1, '#e3dccb']]);
  peindreLesNuages(ctx, ms, '#dfe5ea', '#b4bfcb');
  peindreLaMer(ctx, vue, ms, 60, '#46657e', '#5f8697', 'rgba(255,255,255,.35)');
  if (parait > 0.01) {
    ctx.save(); ctx.globalAlpha = parait;
    place(ctx, 160, -92, () => {
      ctx.scale(0.76, 0.76); const blanc = '#f4f2ea', ombre = '#c3cbd6', or = '#d9b352', bleu = '#3f6ea6';
      for (const [x, l, h] of [[-78, 15, 118], [76, 16, 138], [-42, 17, 190], [40, 18, 214], [0, 25, 330]] as const) {
        plein(ctx, [[x - l, 6], [x - l * 0.72, -h], [x + l * 0.72, -h], [x + l, 6]], blanc, 1.8);
        plein(ctx, [[x + l * 0.1, 6], [x + l * 0.1, -h], [x + l * 0.72, -h], [x + l, 6]], ombre, 0);
        plein(ctx, [[x - l * 1.05, -h], [x, -h - l * 4.2], [x + l * 1.05, -h]], bleu, 1.8);
        ctx.lineWidth = 1.6; ctx.strokeStyle = or; ctx.beginPath(); ctx.moveTo(x - l * 0.8, -h + 6); ctx.lineTo(x + l * 0.8, -h + 6); ctx.moveTo(x, -h - l * 4.2); ctx.lineTo(x, -h - l * 5); ctx.stroke();
        courbe(ctx, `M${x - 3.4},${-h * 0.66}Q${x},${-h * 0.66 - 12} ${x + 3.4},${-h * 0.66}V${-h * 0.66 + 14}H${x - 3.4}Z`, '#3a4c68', 1);
      }
      plein(ctx, [[-112, 8], [-112, -96], [-96, -96], [-96, -104], [-76, -104], [-76, -96], [-52, -96], [-52, -104], [-30, -104], [-30, -96], [-10, -96], [-10, -104], [12, -104], [12, -96], [34, -96], [34, -104], [56, -104], [56, -96], [80, -96], [80, -104], [104, -104], [104, 8]], '#e6e4da', 2);
      for (const x of [-84, -40, 2, 46, 90]) { ctx.lineWidth = 2.2; ctx.strokeStyle = '#7c4d22'; ctx.beginPath(); ctx.moveTo(x - 9, -112); ctx.quadraticCurveTo(x - 14, -118, x - 3, -124); ctx.moveTo(x - 9, -112); ctx.quadraticCurveTo(x - 6, -104, x + 5, -104); ctx.moveTo(x + 4, -118); ctx.lineTo(x - 14, -108); ctx.stroke(); disque(ctx, x + 8, -115, 4, '#dfe7ee', 1.1); disque(ctx, x + 8, -120, 2.6, or, 0.8); }
    });
    ctx.restore();
  }
  courbe(ctx, 'M20,66L34,-44Q60,-92 130,-96L236,-94Q300,-84 330,-30L372,66Z', '#6d6a67', 2.4);
  courbe(ctx, 'M150,66L170,-92L236,-94Q300,-84 330,-30L372,66Z', '#55534f', 0);
  courbe(ctx, 'M34,-44Q60,-92 130,-96L236,-94Q290,-88 312,-62Q220,-84 150,-76Q80,-74 34,-44Z', '#6f8a52', 1.6);
  sol(ctx, vue, 58, '#8c9462', '#5f6a40');
  ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(45,56,30,.5)'; const q = hasard(5); for (let i = 0; i < 60; i++) { const x = -560 + q() * 1120, y = 72 + q() * 210; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 3 + 2 * Math.sin(ms / 700 + x), y - 8 - q() * 8); ctx.stroke(); }
}
/** La brume qui cache la Citadelle, `ouverte` de 0 à 1. */
export function peindreLaBrume(ctx: Toile, ms: number, ouverte: number): void {
  const q = hasard(9);
  for (let i = 0; i < 26; i++) {
    const x0 = -30 + q() * 380, y = -330 + q() * 380, t = 46 + q() * 50, cote = x0 > 160 ? 1 : -1;
    const x = x0 + 16 * Math.sin(ms / 2200 + i) + cote * 230 * adoucie(ouverte);
    lueur(ctx, x, y, t * 2, '#dfe4e6', 0.42 * (1 - 0.75 * ouverte));
  }
}

// La Côte des Vampires ------------------------------------------------------------------------------------------------------
export function peindreLeChateauNoir(ctx: Toile, vue: Vue, ms: number): void {
  ciel(ctx, vue, [[0, '#0b0d22'], [0.6, '#28204a'], [1, '#6b3a5c']]);
  const q = hasard(13); for (let i = 0; i < 80; i++) { ctx.fillStyle = `rgba(240,236,255,${0.35 + 0.35 * Math.sin(ms / 600 + i)})`; ctx.fillRect(-600 + q() * 1200, -640 + q() * 560, 1.8, 1.8); }
  disque(ctx, 258, -140, 50, '#f2e9c8'); lueur(ctx, 258, -140, 200, '#f2dfb0', 0.4); disque(ctx, 240, -156, 10, '#ddd1a8'); disque(ctx, 276, -126, 14, '#ddd1a8'); disque(ctx, 270, -166, 6, '#ddd1a8');
  place(ctx, 128, 10, () => {
    const noir = '#17131f', bord = '#4a3f62';
    for (const [x, l, h, a] of [[-128, 20, 120, -0.09], [128, 22, 140, 0.11], [-62, 24, 200, 0.07], [70, 22, 176, -0.08], [6, 32, 262, 0.03]] as const) place(ctx, x, 0, () => {
      plein(ctx, [[-l, 4], [-l * 0.8, -h], [-l * 1.2, -h - 8], [l * 1.2, -h - 8], [l * 0.8, -h], [l, 4]], noir, 2, bord);
      plein(ctx, [[-l * 1.25, -h - 8], [l * 0.15, -h - l * 3.6], [l * 1.25, -h - 8]], '#211a2e', 2, bord);
      for (const [dx, u] of [[-0.3, 0.8], [0.28, 0.62], [-0.2, 0.42]]) { const f = 0.75 + 0.25 * Math.sin(ms / 240 + x + u * 9); courbe(ctx, `M${dx * l - 4},${-h * u}Q${dx * l},${-h * u - 13} ${dx * l + 4},${-h * u}V${-h * u + 12}H${dx * l - 4}Z`, melange('#5a1420', '#ff5a3a', f), 0); }
    }, a);
    plein(ctx, [[-170, 10], [-166, -52], [-140, -52], [-140, -64], [-112, -64], [-112, -52], [-70, -52], [-70, -64], [-40, -64], [-40, -52], [40, -52], [40, -64], [72, -64], [72, -52], [116, -52], [116, -64], [144, -64], [144, -52], [170, -52], [174, 10]], '#1c1726', 2, bord);
  }, 0, 0.62);
  sol(ctx, vue, 8, '#3a2c44', '#17121f');
  for (let i = 0; i < 9; i++) { const u = (ms / 14000 + i / 9) % 1; lueur(ctx, -500 + 1000 * ((i * 0.37 + u * 0.4) % 1), 30 + (i % 3) * 16, 120, '#9a86b8', 0.16); }
}
/** Le bout de table dressé au premier plan : nappe, chandelier, coupe. `allume` : de 1 à 0, les chandelles. */
export function peindreLaTable(ctx: Toile, ms: number, allume: number): void {
  courbe(ctx, 'M20,150Q150,140 330,150L340,330H16Z', '#e6dcc8', 2.4);
  for (const x of [58, 104, 160, 212, 262, 300]) courbe(ctx, `M${x},150Q${x - 6},230 ${x + 4},330`, null, 1.4, '#a99c84');
  place(ctx, 258, 152, () => {
    courbe(ctx, 'M-4,0L-3,-40H3L4,0ZM-26,-40Q-26,-22 0,-22Q26,-22 26,-40L21,-40Q20,-29 0,-29Q-20,-29 -21,-40Z', '#c39a45', 1.8);
    for (const x of [-23, 0, 23]) { courbe(ctx, `M${x - 3.4},-40V${x ? -58 : -64}H${x + 3.4}V-40Z`, '#f2ead6', 1.4); if (allume > 0.05) { const h = 17 * allume; lueur(ctx, x, -70, 70 * allume, '#ffb45a', 0.4); flamme(ctx, x, x ? -58 : -64, h, h * 0.42, 0.08 * Math.sin(ms / 130 + x), '#ffb347'); } }
  });
  place(ctx, 60, 156, () => { courbe(ctx, 'M-22,0Q0,-7 22,0Q18,12 0,13Q-18,12 -22,0Z', '#b9b2a5', 1.8); courbe(ctx, 'M-13,-2Q-12,-18 2,-18Q16,-16 14,-2Q0,4 -13,-2Z', '#8e4a26', 1.6); });
}

// Tlaxtlan ------------------------------------------------------------------------------------------------------------------
/** Le haut de la volée, son pied, et combien elle a de marches. */
export const HAUT_DU_TEMPLE: Point = [118, -286], PIED_DU_TEMPLE: Point = [118, 40];
export function peindreTlaxtlan(ctx: Toile, vue: Vue, ms: number, soir: number): void {
  const T = (jour: string, crepuscule: string) => melange(jour, crepuscule, soir);
  ciel(ctx, vue, [[0, T('#3f9ad0', '#3b1b4a')], [0.55, T('#9ad8de', '#b13c3a')], [1, T('#fbeebc', '#ffb25a')]]);
  disque(ctx, 118, -372 + 40 * soir, 58, T('#fff3bf', '#ff7a3c')); lueur(ctx, 118, -372 + 40 * soir, 300, T('#fff0b0', '#ff7a3c'), 0.55);
  peindreLesNuages(ctx, ms, T('#ffffff', '#d2605a'), T('#dcebf0', '#8d3a52'));
  peindreLArrierePays(ctx, ms, T('#5f9a72', '#4a2f45'), T('#3f7a50', '#33233a'), T('#8a8ea6', '#5a3550'));
  const pierre = T('#cdb98c', '#8a5a52'), ombre = T('#a08d62', '#5c3a42'), or = T('#e8b83c', '#f09a3a');
  for (let i = 0; i < 6; i++) {
    const y = 40 - i * 52, l = 238 - i * 32, l2 = l - 14;
    plein(ctx, [[118 - l, y], [118 - l2, y - 52], [118 + l2, y - 52], [118 + l, y]], pierre, 2.2);
    plein(ctx, [[118 + l * 0.45, y], [118 + l2 * 0.45, y - 52], [118 + l2, y - 52], [118 + l, y]], ombre, 0);
    ctx.fillStyle = or; ctx.fillRect(118 - l2, y - 52, 2 * l2, 5); ctx.lineWidth = 1.4; ctx.strokeStyle = ENCRE; ctx.strokeRect(118 - l2, y - 52, 2 * l2, 5);
    for (let k = -3; k <= 3; k++) if (k) { const x = 118 + (k * l2) / 3.6; ctx.strokeStyle = 'rgba(60,40,20,.55)'; ctx.lineWidth = 1.8; ctx.strokeRect(x - 9, y - 36, 18, 18); ctx.strokeRect(x - 4, y - 31, 8, 8); }
  }
  plein(ctx, [[118 - 40, -272], [118 - 40, -322], [118 - 50, -322], [118 - 50, -334], [118 + 50, -334], [118 + 50, -322], [118 + 40, -322], [118 + 40, -272]], pierre, 2.2);
  plein(ctx, [[118 - 14, -272], [118 - 14, -308], [118 + 14, -308], [118 + 14, -272]], '#1b1014', 1.6);
  plein(ctx, [[118 - 46, 44], [118 - 22, -272], [118 + 22, -272], [118 + 46, 44]], T('#e2d0a2', '#a06a5a'), 2.2);
  for (let i = 1; i < 34; i++) { const u = i / 34, l = 46 - 24 * u; ctx.lineWidth = 1.2; ctx.strokeStyle = 'rgba(70,46,24,.6)'; ctx.beginPath(); ctx.moveTo(118 - l, 44 - 316 * u); ctx.lineTo(118 + l, 44 - 316 * u); ctx.stroke(); }
  sol(ctx, vue, 40, T('#d3bd88', '#7d4d48'), T('#a68b58', '#3e2430'));
  ctx.lineWidth = 1.3; ctx.strokeStyle = 'rgba(70,46,24,.4)'; for (let i = 0; i < 6; i++) { const y = 52 + i * i * 9; ctx.beginPath(); ctx.moveTo(-760, y); ctx.lineTo(760, y); ctx.stroke(); }
  for (const x of [-6, 242]) place(ctx, x, 66, () => { courbe(ctx, 'M-10,0L-7,-52H7L10,0ZM-15,-52H15L11,-64H-11Z', ombre, 2); lueur(ctx, 0, -76, 90, '#ff9a3a', 0.25 + 0.5 * soir); flamme(ctx, 0, -62, 38, 17, 0.08 * Math.sin(ms / 170 + x), '#ff9a3a'); });
}

// La nuit et la salle ---------------------------------------------------------------------------------------------------------
/** Une course dans la jungle, l'œil dans la lanterne : des troncs et des feuilles qui viennent sur nous, `avance` en pas. */
export function peindreLaCourse(ctx: Toile, vue: Vue, avance: number): void {
  ctx.fillStyle = '#04060a'; ctx.fillRect(vue.x - 80, vue.y - 80, vue.largeur + 160, vue.hauteur + 160);
  const q = hasard(31), n = 46, profondeur = 12;
  const choses = Array.from({ length: n }, (_, i) => ({ z: ((q() * profondeur - avance) % profondeur + profondeur) % profondeur + 0.35, x: (q() * 2 - 1) * 900, c: q(), i })).sort((a, b) => b.z - a.z);
  lueur(ctx, 0, 70, 420, '#c98a3a', 0.2);
  for (const { z, x, c, i } of choses) {
    const k = 1 / z, X = (x + (x > 0 ? 120 : -120)) * k, eclat = borne(1.5 / z) * borne((z - 0.35) * 2.5), T = (a: string) => melange('#04060a', a, 0.85 * eclat);
    if (i % 3) courbe(ctx, `M${X - 60 * k},${240 * k}Q${X - 30 * k},0 ${X - 26 * k},${-900 * k}H${X + 26 * k}Q${X + 30 * k},0 ${X + 64 * k},${240 * k}Z`, T(melange('#5b4327', '#3f6a35', c)), 2, T('#1b120a'));
    else place(ctx, X, (c * 300 - 60) * k, () => feuille(ctx, 260, T('#4d8a3c')), x > 0 ? Math.PI + 0.3 : -0.3, k);
  }
}
/** Le couloir de pierre du temple, `avance` en pas ; ses dalles défilent. */
export function peindreLeCouloir(ctx: Toile, vue: Vue, avance: number, lumiere: number): void {
  ctx.fillStyle = '#050406'; ctx.fillRect(vue.x - 80, vue.y - 80, vue.largeur + 160, vue.hauteur + 160);
  const L = 330, H = 300;
  for (let i = 11; i >= 0; i--) {
    const z0 = i + 1 - (avance % 1) + 0.12, z1 = Math.max(0.14, z0 - 1), k0 = 1 / z0, k1 = 1 / z1, e = borne(1.9 / (z0 + 0.6)) * lumiere, T = (c: string) => melange('#050406', c, 0.9 * e);
    const [a, b, c, d]: Point[] = [[-L * k0, -H * k0], [L * k0, -H * k0], [L * k0, H * 0.7 * k0], [-L * k0, H * 0.7 * k0]], [A, B, C, D]: Point[] = [[-L * k1, -H * k1], [L * k1, -H * k1], [L * k1, H * 0.7 * k1], [-L * k1, H * 0.7 * k1]], ton = (i + Math.floor(avance)) % 2;
    const encre = T('#2a1c12');
    plein(ctx, [d, c, C, D], T(ton ? '#8a7650' : '#7b6947'), 1.6, encre); plein(ctx, [a, d, D, A], T(ton ? '#9c875c' : '#8d7a52'), 1.6, encre); plein(ctx, [b, c, C, B], T(ton ? '#85724c' : '#776643'), 1.6, encre); plein(ctx, [a, b, B, A], T('#4d412b'), 1.6, encre);
  }
}
/** Le coin de la salle où finit le couloir : deux murs gravés qui se joignent en `x` 40. */
export function peindreLeCoin(ctx: Toile, vue: Vue, lumiere: number): void {
  const T = (c: string) => melange('#050406', c, lumiere);
  ctx.fillStyle = T('#1c1610'); ctx.fillRect(vue.x - 200, vue.y - 200, vue.largeur + 400, vue.hauteur + 400);
  plein(ctx, [[-900, -760], [40, -430], [40, 96], [-900, 420]], T('#8a7650'), 2.4, T('#1b120a')); plein(ctx, [[900, -760], [40, -430], [40, 96], [900, 420]], T('#6b5a3a'), 2.4, T('#1b120a'));
  plein(ctx, [[-900, 420], [40, 96], [900, 420], [900, 900], [-900, 900]], T('#57482e'), 2.4, T('#1b120a'));
  ctx.lineWidth = 2; ctx.strokeStyle = T('#33261a');
  for (let i = 1; i < 6; i++) { const y = -430 + i * 88; ctx.beginPath(); ctx.moveTo(-900, -760 + i * 197); ctx.lineTo(40, y); ctx.lineTo(900, -760 + i * 197); ctx.stroke(); }
  for (const [x, s] of [[-190, 1.5], [270, 1.3]]) for (const k of [1, 0.55]) { ctx.lineWidth = 3; ctx.strokeRect(x - 34 * s * k, -190 - 34 * s * k, 68 * s * k, 68 * s * k); }
}
/** Des griffures et des rubans rouges : rien d'autre ne dit ce qui s'est passé. */
export const griffures = brisee(hasard(4), [0, 0], [10, 90], 6, 5);
export const peindreLesGriffures = (ctx: Toile, x: number, y: number, couleur: string) => { for (const i of [0, 1, 2]) place(ctx, x + i * 17, y + i * 6, () => trace(ctx, griffures, 5, couleur)); };
