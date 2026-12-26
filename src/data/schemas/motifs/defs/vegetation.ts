import type { FamilleDeMotifs } from '../types';
import { n } from '../../paysages/formes';
import { cerne, feuillu, ligne, ombre, p, pt, sapin, variantes } from '../formes';

/** Un pied de jungle, au sol en `(50, 92)` : un sous-bois sombre, un palmier au stipe penché sous sa couronne de palmes
 *  retombantes, les palmes de gauche éclairées, et deux touffes de fougères au pied ; la hauteur, le penchant et le port
 *  des palmes tirés par `r`. */
function jungle(r: () => number): string {
  const x = 46 + r() * 8, y = 92, penche = (r() - 0.5) * 16, cx = x + penche, cy = 34 + r() * 10, w = 2.6;
  const disque = (dx: number, dy: number, rayon: number, teinte: string, trait: number) =>
    `<circle cx="${n(dx)}" cy="${n(dy)}" r="${n(rayon)}" fill="var(--carte-${teinte})" ${cerne(trait)}/>`;
  const feuille = (ox: number, oy: number, a: number, l: number, teinte: string, trait: number): string => {
    const dx = Math.cos(a), dy = Math.sin(a);
    const bout = pt(ox + dx * l, oy - dy * l * 0.5 + l * 0.3);
    return p(`M${pt(ox, oy)}Q${pt(ox + dx * l * 0.45, oy - dy * l * 0.9 - l * 0.28)} ${bout}Q${pt(ox + dx * l * 0.6, oy - dy * l * 0.3 + l * 0.22)} ${pt(ox, oy)}Z`, teinte, trait);
  };
  const fougere = (fx: number, fy: number, l: number): string =>
    [0.12, 0.88, 0.3, 0.7, 0.5].map((k, i) => feuille(fx, fy, Math.PI * (k + (r() - 0.5) * 0.08), l * (0.8 + r() * 0.3), i % 2 ? 'feuillu-clair' : 'pin-clair', 1.6)).join('');
  const sousBois = [[-21, 8, 13], [19, 9, 14], [-3, 13, 15]]
    .map(([dx, dy, rayon]) => disque(x + dx, y - dy, rayon, 'pin-sombre', w)).join('');
  const stipe = p(`M${pt(x - 4, y)}Q${pt(x + penche * 0.2 - 3, (y + cy) / 2)} ${pt(cx - 2.4, cy)}H${n(cx + 2.4)}Q${pt(x + penche * 0.2 + 3.6, (y + cy) / 2)} ${pt(x + 4.2, y)}Z`, 'bois-clair', w)
    + ligne([0.25, 0.45, 0.65, 0.82].map((k) => `M${pt(x + penche * k * (0.4 + 0.6 * k) - 2.7, y + (cy - y) * k)}h5.4`).join(''), 'bois-sombre', 1.6);
  const palmes = [0.42, 0.6, 0.28, 0.74, 0.14, 0.88, 0.02, 0.98]
    .map((k) => { const a = Math.PI * (k + (r() - 0.5) * 0.07); return feuille(cx, cy, a, 32 + r() * 8, k > 0.5 ? 'feuillu-clair' : 'feuillu-sombre', w); }).join('');
  return ombre(x + 6, y + 1, 30, 7, 0.25) + sousBois + stipe + palmes + disque(cx, cy, 3.4, 'bois-sombre', 1.6)
    + fougere(x - 15 - r() * 6, y - 2, 20) + fougere(x + 14 + r() * 6, y, 18);
}

/** Un arbre mort, au sol en `(50, 92)` : un tronc nu et tordu, ses branches cassées, sans une feuille, sur sa terre ; sa
 *  hauteur, son penchant et le port de ses branches tirés par `r`. */
function arbreMort(r: () => number): string {
  const x = 46 + r() * 8, y = 92, h = 58 + r() * 18, penche = (r() - 0.5) * 14, sx = x + penche, sy = y - h;
  const tronc = `M${pt(x, y)}Q${pt(x - penche * 0.6, y - h * 0.5)} ${pt(sx, sy)}`;
  const branches = [0.38, 0.55, 0.7, 0.86].map((k, i) => {
    const cote = i % 2 ? 1 : -1, bx = x + penche * k * k - penche * 0.6 * 2 * k * (1 - k), by = y - h * k, l = h * (0.34 - k * 0.16 + r() * 0.08);
    const ex = bx + cote * l, ey = by - l * (0.5 + r() * 0.5);
    return `M${pt(bx, by)}Q${pt(bx + cote * l * 0.6, by - l * 0.1)} ${pt(ex, ey)}M${pt(bx + cote * l * 0.55, by - l * 0.22)}L${pt(bx + cote * l * 0.75, by - l * 0.75)}`;
  }).join('');
  return ombre(x + 5, y + 1, 16, 4.5, 0.25) + ligne(tronc, 'encre', 8.6) + ligne(branches, 'encre', 5) + ligne(tronc, 'cendre', 4.6) + ligne(branches, 'cendre', 2);
}

/* La végétation semée en zone (forêt, bosquet, jungle, bois mort), posable aussi seule. */
export const motifs: FamilleDeMotifs = [
  {
    id: 'vegetation/sapin',
    nature: 'seme',
    label: 'Sapin',
    variantes: variantes(101, 4, (r) => sapin(48 + r() * 4, 92, 74 + r() * 14, 0.24 + r() * 0.05, 3)),
    taille: 0.34,
    fond: 'fill="var(--carte-pin-sombre)" fill-opacity="0.8"',
  },
  {
    id: 'vegetation/feuillu',
    nature: 'seme',
    label: 'Feuillu',
    variantes: variantes(111, 4, (r) => feuillu(48 + r() * 4, 92, 70 + r() * 12, 3, r)),
    taille: 0.34,
    fond: 'fill="var(--carte-feuillu-sombre)" fill-opacity="0.75"',
  },
  {
    id: 'vegetation/jungle',
    nature: 'seme',
    label: 'Jungle',
    variantes: variantes(121, 4, jungle),
    taille: 0.38,
    fond: 'fill="var(--carte-pin-clair)" fill-opacity="0.85"',
  },
  {
    id: 'vegetation/bois-mort',
    nature: 'seme',
    label: 'Bois mort',
    variantes: variantes(131, 4, arbreMort),
    taille: 0.3,
    fond: 'fill="var(--carte-cendre-sombre)" fill-opacity="0.45"',
  },
];
