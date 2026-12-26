import type { FamilleDeCouches } from '../types';
import { n } from '../formes';

/**
 * La cité en ruine à contre-jour sous la comète : trois rangs de maisons éventrées, la fosse qui rougeoie, ses veines et
 * ses cristaux. Les tracés sont ceux de la maquette validée des écrans d'ouverture, tirés aux mêmes graines.
 * MyEdO/game#5215
 */
const ID = 'ruine-corrompue';

/** Le tirage à graine de la maquette, dont ses tracés dépendent. */
function alea(graine: number): () => number {
  let s = graine;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}
type P = [number, number];
const trace = (pts: P[]) => 'M' + pts.map(([a, b]) => `${n(a)} ${n(b)}`).join('L') + 'Z';
type Bat = { corps: string; trous: string; fils: string };
/** Un bâtiment en ruine de base `base`, penché, son toit crevé qui montre ses chevrons. */
function ruine(x: number, base: number, l: number, h: number, r: () => number): Bat {
  const sorte = r(), haut = base - h, pente = (r() - 0.5) * h * 0.13;
  const inc = (px: number, py: number): P => [px + pente * ((base - py) / h), py];
  let pts: P[]; let fils = ''; const mur = haut + h * (0.36 + r() * 0.12);
  const ligne = (a: P, b: P) => { const [p, q] = [inc(...a), inc(...b)]; fils += `M${n(p[0])} ${n(p[1])}L${n(q[0])} ${n(q[1])}`; };
  if (sorte < 0.44) { // maison à pignon, le toit crevé d'un côté
    const cx = x + l * (0.42 + r() * 0.16), g = r() < 0.5, d = l * 0.09;
    const plein: P[] = g ? [[x - d, mur + 6], [x - d * 0.4, mur - 6], [cx, haut]] : [[cx, haut], [x + l + d * 0.4, mur - 6], [x + l + d, mur + 6]];
    const creve: P[] = g ? [[cx + l * 0.07, haut + h * 0.09], [cx + l * 0.1, haut + h * 0.2], [cx + l * 0.17, haut + h * 0.19], [cx + l * 0.2, mur - h * 0.02], [cx + l * 0.32, mur - h * 0.05], [x + l, mur + h * 0.07]]
      : [[x, mur + h * 0.07], [cx - l * 0.32, mur - h * 0.05], [cx - l * 0.2, mur - h * 0.02], [cx - l * 0.17, haut + h * 0.19], [cx - l * 0.1, haut + h * 0.2], [cx - l * 0.07, haut + h * 0.09]];
    pts = g ? [[x, base], [x, mur + 6], ...plein, ...creve, [x + l, base]] : [[x, base], ...creve, ...plein, [x + l, mur + 6], [x + l, base]];
    for (const t of [0.3, 0.52, 0.76]) { const fx = g ? cx + (x + l - cx) * t : cx - (cx - x) * t; ligne([fx, haut + (mur - haut) * t], [fx, mur + 4]); }
    ligne([cx, haut], [g ? x + l + d : x - d, mur + 4]);
    if (r() < 0.6) { const ch = g ? x + l * 0.16 : x + l * 0.8; pts.splice(g ? 3 : pts.length - 4, 0, ...(g ? [[ch, mur - h * 0.12], [ch, haut - 4], [ch + 9, haut + 5], [ch + 9, mur - h * 0.2]] : [[ch - 9, mur - h * 0.2], [ch - 9, haut + 3], [ch, haut - 5], [ch, mur - h * 0.12]]) as P[]); }
  } else if (sorte < 0.76) { // pan de mur déchiqueté, ses baies ouvertes sur le ciel
    const k = 4 + Math.floor(l / 26); let y = haut + h * r() * 0.4; pts = [[x, base], [x, y]];
    for (let i = 1; i <= k; i++) { const t = i / k; const y2 = haut + h * (r() * r() * 0.8); pts.push([x + l * (t - 0.6 / k), y + h * 0.03], [x + l * (t - 0.45 / k), (y + y2) / 2], [x + l * t, y2]); y = y2; }
    pts.push([x + l, base]);
  } else { // clocher décapité
    const w = Math.min(l * 0.66, 62), a = x + l * 0.17, m = haut + h * 0.3;
    pts = [[a, base], [a, m + 12], [a - 6, m + 10], [a - 6, m], [a + w * 0.12, m - 4], [a + w * 0.3, haut + h * 0.1], [a + w * 0.4, haut + h * 0.13], [a + w * 0.47, haut], [a + w * 0.56, haut + h * 0.17], [a + w * 0.66, haut + h * 0.15], [a + w * 0.78, m - h * 0.05], [a + w + 6, m + 2], [a + w + 6, m + 12], [a + w, m + 12], [a + w, base]];
    ligne([a + w * 0.47, haut], [a + w * 0.5, haut - h * 0.09]); ligne([a + w * 0.41, haut - h * 0.045], [a + w * 0.57, haut - h * 0.055]);
  }
  let trous = '';
  const cols = Math.max(1, Math.floor(l / 30)), rangs = Math.max(1, Math.floor((base - mur) / 40)), e = Math.max(0.8, Math.min(1.7, l / 90));
  for (let i = 0; i < cols; i++) for (let j = 0; j < rangs; j++) if (r() < 0.6) {
    const [fx, fy] = inc(x + l * (0.24 + (0.52 * (i + 0.5)) / cols) - 3.5 * e, mur + 24 + j * 38);
    if (fy + 15 * e < base) trous += `M${n(fx)} ${n(fy + 15 * e)}V${n(fy + 4 * e)}L${n(fx + 3.5 * e)} ${n(fy - 3 * e)}L${n(fx + 7 * e)} ${n(fy + 4 * e)}V${n(fy + 15 * e - r() * 5)}Z`;
  }
  return { corps: trace(pts.map(([a, b]) => inc(a, b))), trous, fils };
}
function rangee(g: number, base: (x: number) => number, hMin: number, hMax: number, lMin: number, lMax: number, creux: (x: number) => number) {
  const r = alea(g); let x = -60; const v = { corps: '', trous: '', fils: '', gauche: '', droite: '' };
  while (x < 1650) {
    const l = lMin + r() * (lMax - lMin), c = creux(x + l / 2);
    if (c > 0.12) { const b = ruine(x, base(x + l / 2), l, (hMin + r() * (hMax - hMin)) * c, r); v.corps += b.corps; v.trous += b.trous; v.fils += b.fils; if (x + l / 2 < 800) v.gauche += b.corps; else v.droite += b.corps; }
    x += l * (0.8 + r() * 0.24);
  }
  return v;
}
const eboulis = (g: number, x0: number, x1: number, y: number, h: number) => {
  const r = alea(g); let s = '';
  for (let x = x0; x < x1; x += 12 + r() * 22) { const t = 8 + r() * h; s += trace([[x - t, y + 8], [x - t * 0.7, y - t * (0.2 + r() * 0.5)], [x - t * 0.1, y - t * (0.5 + r() * 0.5)], [x + t * 0.6, y - t * (0.2 + r() * 0.5)], [x + t, y + 8]]); }
  return s;
};
const cristal = (x: number, y: number, h: number, i: number) => {
  const l = h * 0.2, bx = x + h * i;
  return `<path d="M${n(x - l)} ${y}L${n(bx - l * 0.8)} ${n(y - h * 0.72)}L${n(bx)} ${n(y - h)}L${n(bx + l * 0.7)} ${n(y - h * 0.66)}L${n(x + l)} ${y}Z" fill="var(--malepierre-sombre)"/><path d="M${n(x - l)} ${y}L${n(bx - l * 0.8)} ${n(y - h * 0.72)}L${n(bx)} ${n(y - h)}L${n(x)} ${y}Z" fill="var(--malepierre-claire)"/>`;
};
const grappe = (x: number, y: number, k: number) => `<ellipse cx="${x}" cy="${y}" rx="${70 * k}" ry="${20 * k}" fill="url(#${ID}-fosse)" opacity=".8"/>${cristal(x - 15 * k, y, 34 * k, -0.35)}${cristal(x + 15 * k, y + 1, 40 * k, 0.34)}${cristal(x, y + 3, 62 * k, 0.06)}`;
function dessin(): string {
  const loin = rangee(7, () => 575, 120, 260, 46, 92, (x) => 0.62 + 0.5 * Math.abs(x - 800) / 800);
  const milieu = rangee(23, () => 640, 120, 300, 70, 140, (x) => 0.36 + 0.8 * Math.abs(x - 800) / 800);
  const pres = rangee(44, (x) => 720 + 30 * Math.abs(x - 800) / 800, 260, 520, 130, 220, (x) => Math.max(0, (Math.abs(x - 800) - 440) / 300));
  const r = alea(5);
  const etoiles = Array.from({ length: 80 }, () => `<circle cx="${n(r() * 1600)}" cy="${n(r() * 330)}" r="${n(0.5 + r())}" fill="var(--ruine-etoile)" opacity="${n(0.15 + r() * 0.5)}"/>`).join('');
  const nuees = Array.from({ length: 12 }, () => `<ellipse cx="${n(r() * 1600)}" cy="${n(70 + r() * 300)}" rx="${n(170 + r() * 260)}" ry="${n(10 + r() * 24)}" fill="${r() < 0.5 ? 'var(--ruine-nuee)' : 'var(--ruine-nuee-mauve)'}" opacity="${n(0.08 + r() * 0.16)}"/>`).join('');
  const brume = (y: number, o: number) => Array.from({ length: 8 }, (_, i) => `<ellipse cx="${n(60 + i * 210 + r() * 80)}" cy="${n(y + r() * 40)}" rx="${n(190 + r() * 120)}" ry="${n(18 + r() * 20)}" fill="var(--ruine-brume)" opacity="${n(o + r() * 0.07)}"/>`).join('');
  const veine = (x: number, y: number, dx: number) => { let d = `M${x} ${y}`; for (let i = 0; i < 8; i++) { x += dx * (0.3 + r() * 1.3) * (0.4 + i * 0.16); y += 10 + i * 5 + r() * 14; d += `L${n(x)} ${n(y)}`; if (r() < 0.45) d += `l${n(dx * 0.7 + (r() - 0.5) * 40)} ${n(8 + r() * 16)}M${n(x)} ${n(y)}`; } return d; };
  const veines = [[-46], [48], [-104], [112], [-12], [18]].map(([dx]) => veine(800 + dx * 0.5, 642, dx)).join('');
  const lisere = (v: { gauche: string; droite: string }, o: number, d: number) => `<path d="${v.gauche}" fill="var(--ruine-lisere)" opacity="${o}" transform="translate(${d} 0)"/><path d="${v.droite}" fill="var(--ruine-lisere)" opacity="${o}" transform="translate(${-d} 0)"/>`;
  return `<defs>
    <linearGradient id="${ID}-ciel" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--ruine-zenith)"/><stop offset=".3" stop-color="var(--ruine-nuit)"/><stop offset=".52" stop-color="var(--ruine-mauve)"/><stop offset=".68" stop-color="var(--ruine-horizon)"/><stop offset="1" stop-color="var(--ruine-bas)"/></linearGradient>
    <radialGradient id="${ID}-fosse" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="var(--malepierre-coeur)" stop-opacity=".95"/><stop offset=".25" stop-color="var(--malepierre)" stop-opacity=".6"/><stop offset="1" stop-color="var(--malepierre-sombre)" stop-opacity="0"/></radialGradient>
    <linearGradient id="${ID}-queue" x1="1" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--ruine-queue)" stop-opacity="0"/><stop offset="1" stop-color="var(--ruine-queue)" stop-opacity=".8"/></linearGradient>
    <linearGradient id="${ID}-rai" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="var(--ruine-rai)" stop-opacity=".5"/><stop offset="1" stop-color="var(--ruine-rai)" stop-opacity="0"/></linearGradient>
    <linearGradient id="${ID}-sol" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--ruine-sol)"/><stop offset=".25" stop-color="var(--ruine-sol-ombre)"/><stop offset="1" stop-color="var(--ruine-sol-nuit)"/></linearGradient>
    <filter id="${ID}-flou" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="8"/></filter></defs>
    <rect width="1600" height="900" fill="url(#${ID}-ciel)"/>${etoiles}<g filter="url(#${ID}-flou)">${nuees}</g>
    <circle cx="1106" cy="150" r="120" fill="url(#${ID}-fosse)" opacity=".5"/><path d="M1096 142L1480 -30L1116 162Z" fill="url(#${ID}-queue)"/><path d="M1100 146L1400 -40L1110 156Z" fill="url(#${ID}-queue)"/><circle cx="1106" cy="152" r="15" fill="var(--ruine-comete)"/>
    <ellipse cx="800" cy="600" rx="640" ry="300" fill="url(#${ID}-fosse)" opacity=".75"/>
    <path d="M770 640L640 120H760ZM800 640L820 60H930ZM820 640L980 200H1050Z" fill="url(#${ID}-rai)" opacity=".5" filter="url(#${ID}-flou)"/>
    <path d="${loin.corps}" fill="var(--ruine-loin)"/><path d="${loin.fils}" stroke="var(--ruine-loin)" stroke-width="3"/><path d="${loin.trous}" fill="var(--ruine-lueur-loin)" opacity=".4"/>
    <g filter="url(#${ID}-flou)">${brume(520, 0.1)}</g>
    ${lisere(milieu, 0.55, 2.5)}<path d="${milieu.corps}" fill="var(--ruine-milieu)"/><path d="${milieu.fils}" stroke="var(--ruine-milieu)" stroke-width="4"/><path d="${milieu.trous}" fill="var(--ruine-lueur)" opacity=".6"/>
    <path d="M0 636Q400 616 800 630T1600 636V900H0Z" fill="url(#${ID}-sol)"/><path d="${eboulis(9, -10, 1610, 638, 16)}" fill="var(--ruine-eboulis)"/>
    <g filter="url(#${ID}-flou)">${brume(630, 0.07)}</g>
    <ellipse cx="800" cy="650" rx="360" ry="44" fill="url(#${ID}-fosse)" opacity=".8"/>
    <path d="${veines}" fill="none" stroke="var(--ruine-veine)" stroke-width="8" opacity=".4" filter="url(#${ID}-flou)"/><path d="${veines}" fill="none" stroke="var(--malepierre-claire)" stroke-width="2.4" opacity=".85" stroke-linejoin="round"/>
    ${lisere(pres, 0.4, 3)}<path d="${pres.corps}" fill="var(--ruine-pres)"/><path d="${pres.fils}" stroke="var(--ruine-pres)" stroke-width="6"/><path d="${pres.trous}" fill="var(--ruine-trou)"/>
    <path d="${eboulis(12, -20, 430, 752, 34)}${eboulis(13, 1190, 1620, 752, 34)}" fill="var(--ruine-eboulis-pres)"/>
    ${grappe(452, 742, 1.1)}${grappe(1184, 726, 0.9)}${grappe(250, 800, 0.8)}${grappe(1390, 800, 1.2)}`;
}

export const couches: FamilleDeCouches = [
  {
    id: 'ruine-corrompue',
    label: 'La cité en ruine sous la comète',
    svg: dessin(),
  },
];
