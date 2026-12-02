import type { FamilleDeMotifs } from '../types';
import { n } from '../../paysages/formes';
import { montagne, variantes } from '../formes';

/** Une colline, son pied centré en `(50, 80)`, sa largeur et sa hauteur tirées par `r`. */
function colline(r: () => number): string {
  const s = 3, x = 50, y = 80;
  const w = (11 + r() * 5) * s, h = (6 + r() * 3) * s;
  return `<path d="M${n(x - w)} ${n(y)}Q${n(x)} ${n(y - h * 2)} ${n(x + w)} ${n(y)}Z" fill="var(--carte-terre)"/>`
    + `<path d="M${n(x + w * 0.2)} ${n(y - h * 0.8)}q${n(w * 0.4)} ${n(h * 0.1)} ${n(w * 0.6)} ${n(h * 0.8)}" fill="none" stroke="var(--carte-encre)" stroke-width="${n(0.5 * s)}" opacity="0.6"/>`
    + `<path d="M${n(x - w)} ${n(y)}Q${n(x)} ${n(y - h * 2)} ${n(x + w)} ${n(y)}" fill="none" stroke="var(--carte-encre)" stroke-width="${n(0.8 * s)}"/>`;
}

/* Le relief semé en chaîne, ou posé seul. */
export const motifs: FamilleDeMotifs = [
  {
    id: 'relief/montagne',
    label: 'Montagne',
    variantes: variantes(201, 4, (r) => montagne(50, 92, 2.5, r)),
  },
  {
    id: 'relief/colline',
    label: 'Colline',
    variantes: variantes(211, 4, colline),
  },
];
