import type { FamilleDeMotifs } from '../types';
import { ARDOISE, CREPI, iso, maison, TUILE, variantes } from '../formes';

/** Le trait des maisons. */
const W = 1.6;

/** Un îlot de trois maisons serrées autour de `(50, 70)`, leurs hauteurs, leurs faîtes et leurs toits tirés par `r`. */
function ilot(r: () => number): string {
  const P = iso(50, 70, 2.6);
  const toits = () => (r() < 0.3 ? ARDOISE : TUILE);
  const h = () => 4 + r() * 1.6;
  return [
    maison(P, -8, -9, -2, -4, h(), 3.8, r() < 0.5 ? 'u' : 'v', W, CREPI, toits()),
    maison(P, 0, -8, 6, -2, h(), 3.8, r() < 0.5 ? 'u' : 'v', W, CREPI, toits()),
    maison(P, -6, -1, 1, 5, h(), 4, r() < 0.5 ? 'u' : 'v', W, CREPI, toits()),
  ].join('');
}

/* La ville vue de près : le bâti d'un quartier en aplat de toits, ses îlots de maisons semés, ses rues et son rempart
 * tracés. */
export const motifs: FamilleDeMotifs = [
  {
    id: 'ville/maisons',
    nature: 'seme',
    label: 'Maisons',
    variantes: variantes(601, 4, ilot),
    taille: 0.42,
    fond: 'fill="var(--carte-terre)" fill-opacity="0.55"',
  },
  {
    id: 'ville/bati',
    label: 'Bâti',
    nature: 'aplat',
    style: 'fill="var(--carte-ardoise-sombre)" fill-opacity="0.85"',
  },
  {
    id: 'ville/rue',
    label: 'Rue',
    nature: 'trace',
    style: 'fill="none" stroke="var(--carte-mur-clair)" stroke-linecap="round" stroke-linejoin="round"',
  },
  {
    id: 'ville/rempart',
    label: 'Rempart',
    nature: 'trace',
    style: 'fill="none" stroke="var(--carte-roche-sombre)" stroke-linecap="square" stroke-linejoin="miter"',
  },
];
