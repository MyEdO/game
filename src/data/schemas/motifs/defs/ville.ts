import type { FamilleDeMotifs } from '../types';
import { n } from '../../paysages/formes';
import { cerne, ligne, p, poly, pt, variantes } from '../formes';

/** Une tour du rempart vue de haut, centrée en `(x, 50)`, de rayon `r` : son chemin de ronde cerné d'encre autour de sa
 *  plate-forme. */
const tourVueDeHaut = (x: number, r: number) =>
  `<circle cx="${n(x)}" cy="50" r="${n(r)}" fill="var(--carte-roche)" ${cerne(2.4)}/><circle cx="${n(x)}" cy="50" r="${n(r * 0.55)}" fill="var(--carte-roche-sombre)"/>`;

/** Un bouquet d'arbres vu de haut autour de `(50, 50)` : une à trois couronnes, leur place et leur taille tirées par `r`. */
function bouquet(r: () => number): string {
  const nombre = 1 + Math.floor(r() * 3);
  return Array.from({ length: nombre }, (_, i) => {
    const [x, y, rayon] = [50 + (i ? (r() - 0.5) * 34 : 0), 50 + (i ? (r() - 0.5) * 34 : 0), 13 + r() * 7];
    return `<circle cx="${n(x + 3)}" cy="${n(y + 4)}" r="${n(rayon)}" fill="var(--carte-encre)" opacity="0.25"/>`
      + `<circle cx="${n(x)}" cy="${n(y)}" r="${n(rayon)}" fill="var(--carte-feuillu-sombre)" ${cerne(2)}/>`
      + `<circle cx="${n(x - rayon * 0.25)}" cy="${n(y - rayon * 0.25)}" r="${n(rayon * 0.55)}" fill="var(--carte-feuillu-clair)"/>`;
  }).join('');
}

/** Une parcelle de champ vue de haut autour de `(50, 50)` : sa culture cernée d'encre, ses sillons en travers, sa
 *  taille, sa pente, sa culture et le nombre de ses sillons tirés par `r`. */
function parcelle(r: () => number): string {
  const [l, h, pente, culture, nombre] = [30 + r() * 10, 18 + r() * 8, (r() - 0.5) * 18, r() < 0.5 ? 'feuillu-clair' : 'mur-sombre', 4 + Math.floor(r() * 2)];
  const coin = (u: number, v: number) => pt(50 + u * l, 50 + v * h + u * pente);
  return p(poly(coin(-1, -1), coin(1, -1), coin(1, 1), coin(-1, 1)), culture, 1.6)
    + Array.from({ length: nombre }, (_, i) => ligne(`M${coin(-0.86, -1 + (2 * (i + 1)) / (nombre + 1))}L${coin(0.86, -1 + (2 * (i + 1)) / (nombre + 1))}`, 'bois-sombre', 1.8, 0.7)).join('');
}

/* La ville vue de près, sur son plan : le bâti d'un quartier en aplat de toits d'ardoise ou de bois, ses places
 * et ses jardins en aplat, les arbres de ses jardins et de ses abords et les parcelles de ses champs semés, ses rues, son
 * pont, son quai de planches, son rempart, son chemin de ronde et sa palissade de pieux tracés, les tours et les portes
 * du rempart posées. */
export const motifs: FamilleDeMotifs = [
  {
    id: 'ville/bati',
    label: 'Bâti',
    nature: 'aplat',
    style: 'fill="var(--carte-ardoise-sombre)" fill-opacity="0.85"',
  },
  {
    id: 'ville/bati-de-bois',
    label: 'Bâti de bois',
    nature: 'aplat',
    style: 'fill="var(--carte-bois-sombre)" fill-opacity="0.85"',
  },
  {
    id: 'ville/place',
    label: 'Place',
    nature: 'aplat',
    style: 'fill="var(--carte-mur-clair)"',
  },
  {
    id: 'ville/jardin',
    label: 'Jardin',
    nature: 'aplat',
    style: 'fill="var(--carte-herbe-sombre)" fill-opacity="0.85"',
  },
  {
    id: 'ville/arbres',
    nature: 'seme',
    label: 'Arbres',
    variantes: variantes(611, 4, bouquet),
    taille: 0.18,
    fond: 'fill="var(--carte-feuillu-sombre)" fill-opacity="0.55"',
  },
  {
    id: 'ville/champs',
    nature: 'seme',
    label: 'Champs',
    variantes: variantes(641, 4, parcelle),
    taille: 0.8,
    fond: 'fill="var(--carte-herbe-sombre)" fill-opacity="0.45"',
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
  {
    id: 'ville/chemin-de-ronde',
    label: 'Chemin de ronde',
    nature: 'trace',
    style: 'fill="none" stroke="var(--carte-roche-clair)" stroke-dasharray="0.4 0.25" stroke-linecap="butt" stroke-linejoin="round"',
  },
  {
    id: 'ville/palissade',
    label: 'Palissade',
    nature: 'trace',
    style: 'fill="none" stroke="var(--carte-bois-sombre)" stroke-dasharray="0.26 0.1" stroke-linecap="butt" stroke-linejoin="round"',
  },
  {
    id: 'ville/pont',
    label: 'Pont',
    nature: 'trace',
    style: 'fill="none" stroke="var(--carte-roche-clair)" stroke-linecap="butt" stroke-linejoin="round"',
  },
  {
    id: 'ville/quai',
    label: 'Quai',
    nature: 'trace',
    style: 'fill="none" stroke="var(--carte-bois-clair)" stroke-dasharray="0.34 0.07" stroke-linecap="butt" stroke-linejoin="round"',
  },
  {
    id: 'ville/tour',
    nature: 'symbole',
    label: 'Tour du rempart',
    variantes: variantes(621, 1, () => tourVueDeHaut(50, 9)),
  },
  {
    id: 'ville/porte',
    nature: 'symbole',
    label: 'Porte',
    variantes: variantes(631, 1, () => `<rect x="36" y="42" width="28" height="16" fill="var(--carte-roche)" ${cerne(2.4)}/>`
      + `<rect x="45" y="42" width="10" height="16" fill="var(--carte-roche-sombre)"/>${tourVueDeHaut(36, 9)}${tourVueDeHaut(64, 9)}`),
  },
];
