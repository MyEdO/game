import type { FamilleDeMotifs } from '../types';
import { butte, ligne, pic, pt, variantes } from '../formes';

/** Une colline, son pied centré en `(50, 86)`, sa largeur et sa hauteur tirées par `r`, deux touffes d'herbe au flanc. */
function colline(r: () => number): string {
  const l = 36 + r() * 10, h = 30 + r() * 12, x = 48 + r() * 4;
  const touffe = (tx: number, ty: number) => `M${pt(tx - 3, ty - 3)}L${pt(tx - 1.5, ty)}M${pt(tx, ty - 4.5)}L${pt(tx, ty)}M${pt(tx + 3, ty - 3)}L${pt(tx + 1.5, ty)}`;
  return butte(x, 86, l, h, 2.6) + ligne(touffe(x - l * 0.38, 86 - h * 0.42) + touffe(x - l * 0.05, 86 - h * 0.2), 'herbe-sombre', 1.8);
}

/* Le relief semé en chaîne, ou posé seul. */
export const motifs: FamilleDeMotifs = [
  {
    id: 'relief/montagne',
    nature: 'seme',
    label: 'Montagne',
    variantes: variantes(201, 4, (r) => { const h = 62 + r() * 24; return pic(50, 92, 36 + r() * 9, h, 2.6, r, h > 70); }),
    taille: 0.7,
    fond: 'fill="var(--carte-roche)" fill-opacity="0.7"',
  },
  {
    id: 'relief/colline',
    nature: 'seme',
    label: 'Colline',
    variantes: variantes(211, 4, colline),
    taille: 0.5,
    fond: 'fill="var(--carte-herbe-sombre)" fill-opacity="0.6"',
  },
];
