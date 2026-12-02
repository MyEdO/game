import type { FamilleDeMotifs } from '../types';
import { n } from '../../paysages/formes';
import { bati, clocher, maison, montagne, tourelle, variantes } from '../formes';

/** Une enceinte crénelée de trois merlons, son pied centré en `(x, y)`, à l'échelle `s`. */
const enceinte = (x: number, y: number, s: number) =>
  `<path d="M${n(x - 6 * s)} ${n(y)}v${n(-8 * s)}${Array.from({ length: 3 }, () => `h${n(2 * s)}v${n(1.5 * s)}h${n(2 * s)}v${n(-1.5 * s)}`).join('')}V${n(y)}Z" fill="var(--carte-mur)" ${bati(s)}/>`;

/** Un tertre et sa porte d'encre, son pied centré en `(x, y)`, à l'échelle `s`. */
const tertre = (x: number, y: number, s: number) =>
  `<path d="M${n(x - 8 * s)} ${n(y)}Q${n(x)} ${n(y - 11 * s)} ${n(x + 8 * s)} ${n(y)}Z" fill="var(--carte-terre)" ${bati(s)}/>`
  + `<path d="M${n(x - 2 * s)} ${n(y)}v${n(-3 * s)}a${n(2 * s)} ${n(2 * s)} 0 0 1 ${n(4 * s)} 0v${n(3 * s)}Z" fill="var(--carte-encre)"/>`;

/** Un cercle de neuf pierres levées, centré en `(x, y)`, à l'échelle `s`. */
const cercle = (x: number, y: number, s: number) => Array.from({ length: 9 }, (_, i) => {
  const a = (i / 9) * 2 * Math.PI;
  return `<rect x="${n(x + Math.cos(a) * 8 * s - 1.2 * s)}" y="${n(y + Math.sin(a) * 4 * s - 3.5 * s)}" width="${n(2.4 * s)}" height="${n(3.5 * s)}" rx="${n(0.6 * s)}" fill="var(--carte-roche)" ${bati(s)}/>`;
}).join('');

/* Les symboles des lieux : les lieux habités, du hameau à la grande ville, puis les bâtis isolés ; l'ancre du port. */
export const motifs: FamilleDeMotifs = [
  {
    id: 'lieu/hameau',
    label: 'Hameau',
    variantes: variantes(401, 1, () => maison(50, 76, 8)),
  },
  {
    id: 'lieu/village',
    label: 'Village',
    variantes: variantes(402, 1, () => { const s = 5.5; return maison(50 - 4 * s, 78, s) + maison(50 + 4 * s, 78 + s, s) + maison(50, 78 - 2 * s, s); }),
  },
  {
    id: 'lieu/ville',
    label: 'Ville',
    variantes: variantes(403, 1, () => {
      const [x, y, s] = [50, 78, 4.5];
      return maison(x - 6 * s, y, s) + clocher(x, y - s, s) + maison(x + 6 * s, y, s) + maison(x - 3 * s, y + 3 * s, s) + maison(x + 3 * s, y + 3 * s, s);
    }),
  },
  {
    id: 'lieu/grande-ville',
    label: 'Grande ville',
    variantes: variantes(404, 1, () => {
      const [x, y, s] = [50, 62, 3];
      return `<ellipse cx="${n(x)}" cy="${n(y)}" rx="${n(15 * s)}" ry="${n(7 * s)}" fill="var(--carte-terre)" stroke="var(--carte-encre)" stroke-width="${n(0.6 * s)}"/>`
        + tourelle(x - 14 * s, y + s, s * 0.8, 9) + tourelle(x + 14 * s, y + s, s * 0.8, 9)
        + maison(x - 8 * s, y + s, s) + maison(x + 8 * s, y + s, s) + maison(x - 4 * s, y + 4 * s, s) + maison(x + 4 * s, y + 4 * s, s)
        + clocher(x, y + 2 * s, s * 1.3);
    }),
  },
  {
    id: 'lieu/chateau',
    label: 'Château',
    variantes: variantes(405, 1, () => {
      const [x, y, s] = [50, 88, 3.4];
      return enceinte(x, y, s) + tourelle(x - 7 * s, y, s, 11) + tourelle(x + 7 * s, y, s, 11)
        + `<path d="M${n(x + 7 * s)} ${n(y - 16 * s)}v${n(-5 * s)}l${n(4 * s)} ${n(1.5 * s)}l${n(-4 * s)} ${n(1.5 * s)}" fill="var(--carte-rouge)" ${bati(s)}/>`;
    }),
  },
  {
    id: 'lieu/tour',
    label: 'Tour',
    variantes: variantes(406, 1, () => tourelle(50, 90, 4.1, 14)),
  },
  {
    id: 'lieu/monastere',
    label: 'Monastère',
    variantes: variantes(407, 1, () => {
      const [x, y, s] = [53, 82, 4.2];
      return `<rect x="${n(x - 8 * s)}" y="${n(y - 4 * s)}" width="${n(10 * s)}" height="${n(4 * s)}" fill="var(--carte-mur)" ${bati(s)}/>` + clocher(x + 4 * s, y, s * 1.2);
    }),
  },
  {
    id: 'lieu/ruine',
    label: 'Ruine',
    variantes: variantes(408, 1, () => {
      const [x, y, s] = [53, 80, 6];
      return `<path d="M${n(x - 7 * s)} ${n(y)}v${n(-7 * s)}l${n(2 * s)} ${n(2 * s)}v${n(-3 * s)}l${n(2 * s)} ${n(3 * s)}v${n(5 * s)}Z`
        + `M${n(x + s)} ${n(y)}v${n(-4 * s)}l${n(2 * s)} ${n(-3 * s)}l${n(s)} ${n(4 * s)}l${n(2 * s)} ${n(-s)}v${n(4 * s)}Z" fill="var(--carte-roche)" ${bati(s)}/>`;
    }),
  },
  {
    id: 'lieu/forteresse-naine',
    label: 'Forteresse naine',
    variantes: variantes(409, 1, (r) => {
      const [x, y, s] = [50, 92, 1.9];
      return montagne(x, y, 1.3 * s, r) + `<path d="M${n(x - 3 * s)} ${n(y)}v${n(-4 * s)}a${n(3 * s)} ${n(3 * s)} 0 0 1 ${n(6 * s)} 0v${n(4 * s)}Z" fill="var(--carte-encre)"/>`;
    }),
  },
  {
    id: 'lieu/auberge',
    label: 'Auberge',
    variantes: variantes(410, 1, () => {
      const [x, y, s] = [37, 76, 4.6];
      return maison(x, y, s * 1.3)
        + `<path d="M${n(x + 3.5 * s)} ${n(y - 5 * s)}h${n(4 * s)}v${n(s)}" fill="none" ${bati(s)}/>`
        + `<rect x="${n(x + 5.6 * s)}" y="${n(y - 4 * s)}" width="${n(3 * s)}" height="${n(2.4 * s)}" fill="var(--carte-or)" ${bati(s)}/>`;
    }),
  },
  {
    id: 'lieu/port',
    label: 'Port',
    variantes: variantes(411, 1, () => {
      const [x, y, s] = [50, 70, 4.5];
      return `<path d="M${n(x - 9 * s)} ${n(y + 3 * s)}q${n(3 * s)} ${n(-1.2 * s)} ${n(6 * s)} 0t${n(6 * s)} 0t${n(6 * s)} 0" fill="none" stroke="var(--carte-eau-ombre)" stroke-width="${n(0.5 * s)}" stroke-linecap="round"/>`
        + `<circle cx="${n(x)}" cy="${n(y - 6 * s)}" r="${n(1.5 * s)}" fill="none" stroke="var(--carte-encre)" stroke-width="${n(0.8 * s)}"/>`
        + `<path d="M${n(x)} ${n(y - 4.5 * s)}v${n(9.5 * s)}M${n(x - 3 * s)} ${n(y - 2.5 * s)}h${n(6 * s)}M${n(x - 5 * s)} ${n(y + 2 * s)}Q${n(x - 4 * s)} ${n(y + 5 * s)} ${n(x)} ${n(y + 5 * s)}Q${n(x + 4 * s)} ${n(y + 5 * s)} ${n(x + 5 * s)} ${n(y + 2 * s)}" fill="none" stroke="var(--carte-encre)" stroke-width="${n(0.8 * s)}" stroke-linecap="round"/>`;
    }),
  },
  {
    id: 'lieu/tombe',
    label: 'Tombe',
    variantes: variantes(412, 1, () => tertre(50, 72, 5.5)),
  },
  {
    id: 'lieu/cercle',
    label: 'Cercle de pierres',
    variantes: variantes(413, 1, () => cercle(50, 58, 5)),
  },
];
