import type { FamilleDeMotifs } from '../types';
import { feuillu, sapin, variantes } from '../formes';

/* La végétation semée en zone (forêt, bosquet), posable aussi seule. */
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
];
