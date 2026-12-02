import type { FamilleDeMotifs } from '../types';
import { n } from '../../paysages/formes';
import { variantes } from '../formes';

/** La rose des vents centrée en `(50, 56)` : quatre pointes mi-encre mi-parchemin, son cercle, son N. */
function roseDesVents(): string {
  const [x, y, s] = [50, 56, 1.3];
  const L = 26 * s, w = 5 * s;
  const pointes = [[0, -1], [1, 0], [0, 1], [-1, 0]].map(([dx, dy]) => {
    const [tx, ty, px, py] = [x + dx * L, y + dy * L, -dy * w, dx * w];
    return `<path d="M${n(x)} ${n(y)}L${n(tx)} ${n(ty)}L${n(x + px)} ${n(y + py)}Z" fill="var(--carte-encre)"/>`
      + `<path d="M${n(x)} ${n(y)}L${n(tx)} ${n(ty)}L${n(x - px)} ${n(y - py)}Z" fill="var(--carte-parchemin)" stroke="var(--carte-encre)" stroke-width="${n(0.6 * s)}"/>`;
  }).join('');
  const pied = y - L - 3 * s;
  return `<circle cx="${n(x)}" cy="${n(y)}" r="${n(17 * s)}" fill="none" stroke="var(--carte-encre)" stroke-width="${n(0.7 * s)}"/>${pointes}`
    + `<path d="M${n(x - 3 * s)} ${n(pied)}v${n(-8 * s)}L${n(x + 3 * s)} ${n(pied)}v${n(-8 * s)}" fill="none" stroke="var(--carte-encre)" stroke-width="${n(1.1 * s)}" stroke-linejoin="round"/>`;
}

/* L'habillage que l'auteur pose sur la carte. */
export const motifs: FamilleDeMotifs = [
  {
    id: 'habillage/rose-des-vents',
    label: 'Rose des vents',
    variantes: variantes(501, 1, roseDesVents),
  },
];
