import type { FamilleDeMotifs } from '../types';
import { n } from '../../paysages/formes';
import { cerne, ligne, ombre, p, poly, pt, variantes } from '../formes';

/** La rose des vents centrée en `(50, 54)` : un anneau d'or, quatre pointes mineures, quatre pointes majeures au pan
 *  gauche clair et au pan droit d'encre, le nord rouge sous son N. */
function roseDesVents(): string {
  const [x, y] = [50, 54];
  const pointes = (longueur: number, large: number, biais: number, nord: boolean) => [0, 1, 2, 3].map((k) => {
    const a = biais + (k * Math.PI) / 2, [dx, dy] = [Math.sin(a), -Math.cos(a)];
    const bout = pt(x + dx * longueur, y + dy * longueur), g = pt(x - dy * -large, y + dx * -large), d = pt(x - dy * large, y + dx * large);
    return p(poly(pt(x, y), bout, g), nord && k === 0 ? 'toit-clair' : 'parchemin', 1.2) + p(poly(pt(x, y), bout, d), nord && k === 0 ? 'toit-sombre' : 'encre', 1.2);
  }).join('');
  return ombre(x + 2, y + 3, 30, 30, 0.12)
    + `<circle cx="${x}" cy="${y}" r="27" fill="none" stroke="var(--carte-encre)" stroke-width="6.4"/><circle cx="${x}" cy="${y}" r="27" fill="none" stroke="var(--carte-or)" stroke-width="4"/>`
    + pointes(24, 5, Math.PI / 4, false) + pointes(38, 6.5, 0, true)
    + `<circle cx="${x}" cy="${y}" r="3.2" fill="var(--carte-or)" ${cerne(1.2)}/>`
    + ligne(`M${n(x - 3.5)} 12.5v-9l7 9v-9`, 'encre', 1.8);
}

/* L'habillage que l'auteur pose sur la carte. */
export const motifs: FamilleDeMotifs = [
  {
    id: 'habillage/rose-des-vents',
    nature: 'symbole',
    label: 'Rose des vents',
    variantes: variantes(501, 1, roseDesVents),
  },
];
