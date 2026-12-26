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

/** Les gravats d'un îlot effondré vus de haut autour de `(50, 50)` : deux ou trois pans de mur en équerre restés debout,
 *  des pierres éparses, leur place, leur tour et leur taille tirés par `r`. */
function gravats(r: () => number): string {
  const pan = () => {
    const [x, y, a, l, e] = [30 + r() * 40, 30 + r() * 40, r() * Math.PI, 14 + r() * 14, 9 + r() * 10];
    const [c, s] = [Math.cos(a), Math.sin(a)];
    return ligne(`M${pt(x + c * l, y + s * l)}L${pt(x, y)}L${pt(x - s * e, y + c * e)}`, 'encre', 7.4) + ligne(`M${pt(x + c * l, y + s * l)}L${pt(x, y)}L${pt(x - s * e, y + c * e)}`, 'cendre-sombre', 4.2);
  };
  const pierre = () => `<circle cx="${n(18 + r() * 64)}" cy="${n(18 + r() * 64)}" r="${n(2.2 + r() * 2.6)}" fill="var(--carte-cendre-sombre)" ${cerne(1.4)}/>`;
  return Array.from({ length: 2 + Math.floor(r() * 2) }, pan).join('') + Array.from({ length: 4 + Math.floor(r() * 4) }, pierre).join('');
}

/** Des éclats de malepierre vus de haut autour de `(50, 50)` : leur lueur, puis un à trois cristaux à facettes, leur
 *  place, leur tour et leur taille tirés par `r`. */
function eclats(r: () => number): string {
  const cristal = (x: number, y: number, t: number, a: number) => {
    const q = (u: number, v: number) => pt(x + (u * Math.cos(a) - v * Math.sin(a)) * t, y + (u * Math.sin(a) + v * Math.cos(a)) * t);
    return p(poly(q(0, -1.5), q(0.62, -0.2), q(0.4, 1), q(-0.45, 0.9), q(-0.6, -0.3)), 'malepierre', 0) + p(poly(q(0, -1.5), q(0.62, -0.2), q(0, 0.1), q(-0.6, -0.3)), 'malepierre-clair', 0)
      + `<path d="${poly(q(0, -1.5), q(0.62, -0.2), q(0.4, 1), q(-0.45, 0.9), q(-0.6, -0.3))}" fill="none" stroke="var(--carte-malepierre-sombre)" stroke-width="2" stroke-linejoin="round"/>`;
  };
  const nombre = 1 + Math.floor(r() * 3);
  return `<circle cx="50" cy="50" r="40" fill="var(--carte-malepierre)" opacity="0.22"/><circle cx="50" cy="50" r="24" fill="var(--carte-malepierre-clair)" opacity="0.22"/>`
    + Array.from({ length: nombre }, (_, i) => cristal(50 + (i ? (r() - 0.5) * 34 : 0), 50 + (i ? (r() - 0.5) * 34 : 0), (i ? 7 : 11) + r() * 4, r() * Math.PI)).join('');
}

/** Une nappe de brume de malepierre vue de haut autour de `(50, 50)` : sept voiles translucides, du plus large au plus
 *  étroit, qui se fondent sans bord, leur glissement et leur épaisseur tirés par `r`. */
function brume(r: () => number): string {
  const [dx, dy, plat] = [(r() - 0.5) * 3, (r() - 0.5) * 1.6, 0.34 + r() * 0.14];
  return Array.from({ length: 7 }, (_, i) => `<ellipse cx="${n(50 + dx * i)}" cy="${n(50 + dy * i)}" rx="${n(46 - i * 6)}" ry="${n((46 - i * 6) * plat)}" fill="var(--carte-malepierre)" opacity="0.028"/>`).join('');
}

/** Un gibet planté en `(50, 58)` : son ombre, son poteau et sa potence, la cage pendue au bout. */
function gibet(): string {
  const bois = 'M50 58V34H61M50 40L55 34';
  return `<ellipse cx="53" cy="59" rx="8" ry="2.4" fill="var(--carte-encre)" opacity="0.3"/>` + ligne(bois, 'encre', 4.4) + ligne(bois, 'bois-clair', 2)
    + ligne('M61 34V39', 'encre', 1.2) + `<rect x="58.6" y="39" width="4.8" height="8" rx="1.6" fill="var(--carte-cendre-clair)" ${cerne(1.4)}/>` + ligne('M61 39V47M58.6 43H63.4', 'encre', 0.8);
}

/** Une statue colossale sur son socle, au pied en `(50, 62)` : son ombre, le socle, la figure drapée au bras levé. */
function statue(): string {
  return `<ellipse cx="55" cy="63" rx="12" ry="3.4" fill="var(--carte-encre)" opacity="0.3"/>`
    + p(poly(pt(42, 62), pt(58, 62), pt(56, 54), pt(44, 54)), 'roche', 1.8)
    + p(`M45 54L46.5 38Q47 33 50 33Q53 33 53.5 38L55 54Z`, 'roche-clair', 1.8) + p('M53 39L60 30L61.6 31.4L54.6 42Z', 'roche-clair', 1.6)
    + `<circle cx="50" cy="29.4" r="3.4" fill="var(--carte-roche-clair)" ${cerne(1.6)}/>` + ligne('M60.8 30.6L63 22', 'encre', 1.6);
}

/** Une idole cornue de pierre, au pied en `(50, 62)` : son ombre, le bloc de son corps, sa tête aux deux cornes, ses
 *  yeux de malepierre. */
function idole(): string {
  return `<ellipse cx="55" cy="63" rx="12" ry="3.4" fill="var(--carte-encre)" opacity="0.3"/>`
    + p(poly(pt(41, 62), pt(59, 62), pt(57, 44), pt(43, 44)), 'roche-sombre', 1.8) + p(poly(pt(44, 45), pt(56, 45), pt(54.5, 34), pt(45.5, 34)), 'roche', 1.8)
    + p('M45.6 36Q38 33 38.5 24Q42 31 47 32Z', 'cendre-clair', 1.6) + p('M54.4 36Q62 33 61.5 24Q58 31 53 32Z', 'cendre-clair', 1.6)
    + `<circle cx="47.6" cy="39" r="1.5" fill="var(--carte-malepierre-clair)"/><circle cx="52.4" cy="39" r="1.5" fill="var(--carte-malepierre-clair)"/>` + ligne('M46.5 42.5H53.5', 'encre', 1.2);
}

/** Des corbeaux vus de haut autour de `(50, 50)` : un à trois oiseaux noirs, ailes ouvertes, leur place et leur tour
 *  tirés par `r`. */
function corbeaux(r: () => number): string {
  return Array.from({ length: 1 + Math.floor(r() * 3) }, () => {
    const [x, y, a, t] = [22 + r() * 56, 22 + r() * 56, r() * Math.PI * 2, 9 + r() * 5];
    const q = (u: number, v: number) => pt(x + (u * Math.cos(a) - v * Math.sin(a)) * t, y + (u * Math.sin(a) + v * Math.cos(a)) * t);
    return p(`M${q(0, -0.5)}Q${q(0.7, -1.1)} ${q(1.5, -0.3)}Q${q(0.7, -0.4)} ${q(0.2, 0.2)}L${q(0, 0.9)}L${q(-0.2, 0.2)}Q${q(-0.7, -0.4)} ${q(-1.5, -0.3)}Q${q(-0.7, -1.1)} ${q(0, -0.5)}Z`, 'encre', 0);
  }).join('');
}

/* La ville vue de près, sur son plan : le bâti d'un quartier en aplat de toits d'ardoise ou de bois, ses places
 * et ses jardins en aplat, les arbres de ses jardins et de ses abords et les parcelles de ses champs semés, ses rues, son
 * pont, son quai de planches, son rempart, son chemin de ronde et sa palissade de pieux tracés, les tours et les portes
 * du rempart posées ; la ville ruinée : le bâti brûlé, le bâti sous la cendre, les gravats semés d'un îlot effondré, le monument au toit clair
 * cerné d'encre, la terre nue, le pavé et la rue de cendre ; la malepierre : sa masse et son cœur vif en aplat, sa veine
 * et sa lueur tracées, ses éclats et sa brume semés ; le gibet, la statue colossale et l'idole cornue posés, les corbeaux semés. */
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
  {
    id: 'ville/gibet',
    nature: 'symbole',
    label: 'Gibet',
    variantes: variantes(681, 1, gibet),
  },
  {
    id: 'ville/statue',
    nature: 'symbole',
    label: 'Statue',
    variantes: variantes(691, 1, statue),
  },
  {
    id: 'ville/idole',
    nature: 'symbole',
    label: 'Idole cornue',
    variantes: variantes(701, 1, idole),
  },
  {
    id: 'ville/corbeaux',
    nature: 'seme',
    label: 'Corbeaux',
    variantes: variantes(711, 4, corbeaux),
    taille: 0.16,
    fond: 'fill="var(--carte-encre)" fill-opacity="0.03"',
  },
  {
    id: 'ville/bati-brule',
    label: 'Bâti brûlé',
    nature: 'aplat',
    style: 'fill="var(--carte-suie)" fill-opacity="0.9"',
  },
  {
    id: 'ville/bati-de-cendre',
    label: 'Bâti de cendre',
    nature: 'aplat',
    style: 'fill="var(--carte-cendre-sombre)"',
  },
  {
    id: 'ville/gravats',
    nature: 'seme',
    label: 'Gravats',
    variantes: variantes(651, 5, gravats),
    taille: 0.17,
    fond: 'fill="var(--carte-cendre)"',
  },
  {
    id: 'ville/monument',
    label: 'Monument',
    nature: 'aplat',
    style: 'fill="var(--carte-parchemin)" stroke="var(--carte-encre)" stroke-width="0.2" stroke-linejoin="round"',
  },
  {
    id: 'ville/terre-nue',
    label: 'Terre nue',
    nature: 'aplat',
    style: 'fill="var(--carte-cendre)"',
  },
  {
    id: 'ville/pave-de-cendre',
    label: 'Pavé de cendre',
    nature: 'aplat',
    style: 'fill="var(--carte-cendre-clair)"',
  },
  {
    id: 'ville/rue-de-cendre',
    label: 'Rue de cendre',
    nature: 'trace',
    style: 'fill="none" stroke="var(--carte-cendre-clair)" stroke-linecap="round" stroke-linejoin="round"',
  },
  {
    id: 'ville/malepierre',
    label: 'Malepierre',
    nature: 'aplat',
    style: 'fill="var(--carte-malepierre)"',
  },
  {
    id: 'ville/malepierre-vive',
    label: 'Malepierre vive',
    nature: 'aplat',
    style: 'fill="var(--carte-malepierre-clair)"',
  },
  {
    id: 'ville/lueur-de-malepierre',
    label: 'Lueur de malepierre',
    nature: 'trace',
    style: 'fill="none" stroke="var(--carte-malepierre)" stroke-opacity="0.3" stroke-linecap="round" stroke-linejoin="round"',
  },
  {
    id: 'ville/veine-de-malepierre',
    label: 'Veine de malepierre',
    nature: 'trace',
    style: 'fill="none" stroke="var(--carte-malepierre-clair)" stroke-linecap="round" stroke-linejoin="round"',
  },
  {
    id: 'ville/eclats-de-malepierre',
    nature: 'seme',
    label: 'Éclats de malepierre',
    variantes: variantes(661, 5, eclats),
    taille: 0.2,
    fond: 'fill="var(--carte-malepierre)" fill-opacity="0.12"',
  },
  {
    id: 'ville/brume-de-malepierre',
    nature: 'seme',
    label: 'Brume de malepierre',
    variantes: variantes(671, 4, brume),
    taille: 3,
    fond: 'fill="var(--carte-malepierre)" fill-opacity="0.05"',
  },
];
