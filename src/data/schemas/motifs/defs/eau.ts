import type { FamilleDeMotifs } from '../types';
import { n } from '../../paysages/formes';
import { variantes } from '../formes';

/** Une touffe de marais sur son eau, centrée en `(50, 72)`, ses brins tirés par `r`. */
function marais(r: () => number): string {
  const s = 6, x = 50, y = 72;
  const eau = `M${n(x - 6 * s)} ${n(y + 1)}h${n(12 * s)}M${n(x - 3 * s + (r() - 0.5) * 2 * s)} ${n(y + 3 * s)}h${n(7 * s)}`;
  const nombre = 3 + Math.floor(r() * 3);
  const brins = Array.from({ length: nombre }, (_, i) => {
    const k = i - (nombre - 1) / 2;
    return `M${n(x + k * 1.6 * s)} ${n(y)}l${n(k * 1.2 * s)} ${n(-(4.5 + r() * 2.5) * s)}`;
  }).join('');
  return `<path d="${eau}" fill="none" stroke="var(--carte-eau-ombre)" stroke-width="${n(0.5 * s)}" stroke-linecap="round"/>`
    + `<path d="${brins}" fill="none" stroke="var(--carte-encre)" stroke-width="${n(0.45 * s)}" stroke-linecap="round"/>`;
}

/* Les eaux semées en zone. */
export const motifs: FamilleDeMotifs = [
  {
    id: 'eau/marais',
    label: 'Marais',
    variantes: variantes(301, 4, marais),
  },
];
