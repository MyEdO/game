import type { FamilleDeMotifs } from '../types';
import { n } from '../../paysages/formes';
import { cerne, ligne, pt, rocher, variantes } from '../formes';

/** Une mare de marais centrée en `(50, 74)` : l'eau et son reflet, des touffes de roseaux aux massettes brunes, leur
 *  nombre et leur port tirés par `r`. */
function marais(r: () => number): string {
  const x = 50, y = 74, rx = 36 + r() * 6;
  const mare = `<ellipse cx="${x}" cy="${y}" rx="${n(rx)}" ry="13" fill="var(--carte-eau-sombre)" ${cerne(2.4)}/>`
    + ligne(`M${pt(x - rx * 0.62, y - 3)}h${n(rx * 0.5)}M${pt(x - rx * 0.2, y + 5)}h${n(rx * 0.7)}`, 'eau-clair', 2.6);
  const touffe = (tx: number, ty: number, h: number): string => {
    const nombre = 3 + Math.floor(r() * 2);
    return Array.from({ length: nombre }, (_, i) => {
      const k = i - (nombre - 1) / 2, bx = tx + k * 3.2, sx = bx + k * 3.4 + (r() - 0.5) * 2, sy = ty - h * (0.75 + r() * 0.3);
      return ligne(`M${pt(bx, ty)}L${pt(sx, sy)}`, 'encre', 4.6) + ligne(`M${pt(bx, ty)}L${pt(sx, sy)}`, i % 2 ? 'pin-clair' : 'pin-sombre', 2.2)
        + (i % 2 ? '' : ligne(`M${pt(sx, sy)}L${pt(sx + (sx - bx) * 0.25, sy - 7)}`, 'encre', 6.4) + ligne(`M${pt(sx, sy)}L${pt(sx + (sx - bx) * 0.25, sy - 7)}`, 'bois-sombre', 4));
    }).join('');
  };
  return mare + touffe(x - rx * (0.45 + r() * 0.2), y - 4, 26) + touffe(x + rx * (0.3 + r() * 0.3), y - 1, 30) + touffe(x - 4 + r() * 8, y + 8, 22);
}

/** Un écueil autour de `(50, 60)` : un à trois rochers, chacun dans son écume, leur place et leur taille tirées par `r`. */
function ecueil(r: () => number): string {
  return Array.from({ length: 1 + Math.floor(r() * 3) }, (_, i) => [50 + (i ? (r() - 0.5) * 56 : 0), 60 + (i ? (r() - 0.5) * 40 : 0), 0.7 + r() * 0.5])
    .sort((a, b) => a[1] - b[1])
    .map(([x, y, e]) => `<ellipse cx="${n(x)}" cy="${n(y)}" rx="${n(26 * e)}" ry="${n(11 * e)}" fill="var(--carte-eau-clair)" opacity="0.8"/>` + rocher(x, y - 2 * e, e, 2))
    .join('');
}

/* Les eaux : le marais et le récif semés en zone, le lac, la mer et le fleuve vu de près en aplat découpé par leur contour (ses
 * rives), la rivière en tracé. */
export const motifs: FamilleDeMotifs = [
  {
    id: 'eau/marais',
    nature: 'seme',
    label: 'Marais',
    variantes: variantes(301, 4, marais),
    taille: 0.45,
    fond: 'fill="var(--carte-eau-clair)" fill-opacity="0.6"',
  },
  {
    id: 'eau/recif',
    nature: 'seme',
    label: 'Récif',
    variantes: variantes(311, 4, ecueil),
    taille: 0.9,
    fond: 'fill="var(--carte-eau-clair)" fill-opacity="0.35"',
  },
  {
    id: 'eau/lac',
    label: 'Lac',
    nature: 'aplat',
    style: `fill="var(--carte-eau-clair)" ${cerne(0.3)}`,
  },
  {
    id: 'eau/mer',
    label: 'Mer',
    nature: 'aplat',
    style: `fill="var(--carte-eau-sombre)" ${cerne(0.3)}`,
  },
  {
    id: 'eau/fleuve',
    label: 'Fleuve',
    nature: 'aplat',
    style: 'fill="var(--carte-eau-sombre)"',
  },
  {
    id: 'eau/riviere',
    label: 'Rivière',
    nature: 'trace',
    style: 'fill="none" stroke="var(--carte-eau-sombre)" stroke-linecap="round" stroke-linejoin="round"',
  },
];
