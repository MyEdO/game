import type { FamilleDeMotifs } from '../types';
import { feuillu, n, sapin } from '../../paysages/formes';
import { cerne, variantes } from '../formes';

/** Un feuillu cerné d'encre, son pied en `(50, 94)`, sa ramure tirée par `r` ; son fût d'encre sous la ramure. */
function arbreFeuillu(r: () => number): string {
  const h = 58 + r() * 8;
  return cerne(feuillu(50, 94, h, r), 'feuillu', 1.6) + `<path d="M${n(50 - h * 0.03)} 94v${n(-h * 0.3)}h${n(h * 0.06)}v${n(h * 0.3)}Z" fill="var(--carte-encre)"/>`;
}

/* La végétation semée en zone (forêt, bosquet), posable aussi seule. */
export const motifs: FamilleDeMotifs = [
  {
    id: 'vegetation/sapin',
    label: 'Sapin',
    variantes: variantes(101, 4, (r) => cerne(sapin(50, 94, 72 + r() * 14, r), 'pin', 1.6)),
  },
  {
    id: 'vegetation/feuillu',
    label: 'Feuillu',
    variantes: variantes(111, 4, arbreFeuillu),
  },
];
