/**
 * Les armes des pions, chacune dessinée debout : le poing qui la tient à l'origine, sa pointe vers le haut.
 */
import type { TeteDessinee } from '../../src/hote/projection';
import { assombrir, BRONZE, C, cerne, ENCRE, p, rond, trait } from './trace';

/** La facture des armes d'une race de rendu (`raceAppearance`), l'ordinaire sans elle. */
export type Facture = NonNullable<TeteDessinee['facture']>;

/** Un dessin d'arme : sa `forme` (la racine de son apparence), son `modele` (l'apparence elle-même), les mains qu'elle
 *  prend, et sa facture. */
interface Dessin { forme?: string; modele?: string; mains?: 1 | 2; facture?: Facture; accent?: string }

/** Le métal de chaque facture : sa face claire, sa face à l'ombre, et ce qui le tache. */
const METAUX = {
  ordinaire: { clair: '#e2e6ec', sombre: '#8e96a4', tache: '#6d7482' },
  brutale: { clair: '#c3bdb0', sombre: '#726c66', tache: '#7d4527' },
  rongee: { clair: '#aeb098', sombre: '#606450', tache: '#6f9a34' },
} as const;
const HAMPE = '#7a5430', CUIR = '#4a2f1c', FER = '#5c616b', CORDE = '#b99b6b', OS = '#e6dcc0';
/** Un aplat posé sans contour, dans la forme qu'un autre a cernée. */
const dedans = (d: string, fill: string) => p(d, fill, '');
/** Une lame à deux pans : son contour au pan clair, puis son pan à l'ombre. */
const lame = ({ facture }: Dessin, contour: string, pan: string) => {
  const { clair, sombre } = METAUX[facture ?? 'ordinaire'];
  return p(contour, clair) + dedans(pan, sombre) + p(contour, 'none');
};
const tache = (d: string, facture: Facture, e = 0.8) => trait(d, METAUX[facture].tache, e);
/** Une hampe de bois du bas `bas` au haut `haut`, éclairée à gauche. */
const hampe = (bas: number, haut: number, e = 2.2) => cerne(`M0,${bas}V${haut}`, HAMPE, e) + trait(`M${-e / 4},${bas}V${haut}`, '#a87b4a', e / 4);
/** Des tours de lien autour d'une hampe d'épaisseur `e`, à chaque hauteur. */
const liens = (e: number, couleur: string, ...ys: readonly number[]) => ys.map((y) => cerne(`M${-e},${y + 0.6}L${e},${y - 0.6}`, couleur, 0.9)).join('');
/** La poignée d'une arme à une main, de sa garde à son pommeau. */
const poignee = (haut = -3.6, bas = 4) => cerne(`M0,${haut}V${bas}`, CUIR, 2) + trait(`M-.9,${haut + 1.6}L.9,${haut + 0.8}M-.9,${bas - 1}L.9,${bas - 1.8}`, '#8a623e', 0.5);

/** L'une des deux lames rouges de Lokhir, à crocs. */
const LAME_ROUGE = (): string => p('M-2.4,-5L-3,-18L-5,-20L-2.6,-24C-2,-31 .6,-37 5,-42C5.4,-33 4.6,-25 3.6,-17L5.4,-14L3,-11L2.6,-5Z', '#c02a2a') + dedans('M.6,-5C1,-18 1.4,-30 5,-42C5.4,-33 4.6,-25 3.6,-17L5.4,-14L3,-11L2.6,-5Z', '#7a1418')
  + trait('M-1,-9L-1.2,-22', '#f08a7a', 0.7) + p('M-7,-7.4L-4.4,-3.6H4.4L7,-7.4L3,-5.6H-3Z', '#3a3540') + poignee() + rond(0, 5.6, 1.8, '#3a3540', C);

/** Les formes d'épée à lame fine. */
const FINES: ReadonlySet<string> = new Set(['rapiere', 'fleuret', 'epee_cour']);
/** L'épée d'une facture, au clair ou au fourreau. */
function epee(d: Dessin, auFourreau: boolean): string {
  if (d.modele === 'lame_rouge' && !auFourreau) return LAME_ROUGE();
  if (d.facture === 'brutale') {
    const contour = 'M-2.6,-4.4L-3.4,-19L-5.4,-24.6L-2.8,-24.4L-3.2,-33.4L3.4,-39C8.8,-36.6 11,-29.4 10,-22L6.6,-20.4L8.6,-17L6,-8.6L2.4,-4.4Z';
    return p(contour, METAUX.brutale.sombre) + dedans('M3.4,-39C8.8,-36.6 11,-29.4 10,-22L6.6,-20.4L8.6,-17L6,-8.6L2.4,-4.4L2.8,-9.6L4.6,-17L3.6,-20.6L6,-24.6C6.6,-30 5.6,-35 3.4,-39Z', METAUX.brutale.clair)
      + p(contour, 'none') + rond(0, -30, 1.1, ENCRE) + rond(0.2, -12, 0.9, ENCRE) + tache('M-1.4,-27l1.6,3.4M-1,-17.4l2,1.4M1.4,-34l1,2.6', 'brutale', 0.9)
      + cerne('M0,-4V6', CUIR, 2.8) + liens(1.7, CORDE, 5, -3.6) + cerne('M-4,-4.4H4.4', FER, 1.7);
  }
  if (d.facture === 'rongee') {
    return lame(d, 'M-2,-4.6L-2.8,-13L-5,-14.4L-2.8,-17L-3.2,-23L-5.4,-24.8L-2.6,-27.6C-1.6,-32.6 1.2,-36.8 5.8,-39.6C4.8,-32 4.6,-26 4,-19.6C3.6,-13.6 3,-9 2.4,-4.6Z',
      'M.6,-4.6C.8,-14 .8,-27 5.8,-39.6C4.8,-32 4.6,-26 4,-19.6C3.6,-13.6 3,-9 2.4,-4.6Z')
      + tache('M-1.2,-20l.6,4M-.6,-28l.6,3M1.6,-12v3.6', 'rongee', 1) + cerne('M-4.6,-6.4Q-3.6,-4 0,-4.2Q3.6,-4 5.2,-1.6', FER, 1.5) + poignee() + liens(1.3, '#6d6a4c', 2.6, -1) + rond(0, 5.4, 1.5, FER, C);
  }
  if (auFourreau) {
    return p('M-2.8,-5L-2.5,-33L0,-38.6L2.5,-33L2.8,-5Z', CUIR) + dedans('M.2,-5V-38L2.1,-33L2.4,-5Z', assombrir(CUIR, 0.7)) + p('M-2.5,-32.4L0,-38.6L2.5,-32.4Z', BRONZE) + trait('M-2.6,-8H2.6', BRONZE, 1.2) + garde(d) + poignee() + rond(0, 5.6, 1.8, BRONZE, C);
  }
  if (FINES.has(d.forme ?? '')) {
    return lame(d, 'M-1.3,-5L-1,-38L0,-43L1,-38L1.3,-5Z', 'M0,-5V-43L1,-38L1.3,-5Z') + trait('M-5.6,-6.4L5.6,-3.6', ENCRE, 2.4) + trait('M-5.6,-6.4L5.6,-3.6', BRONZE, 1.2)
      + trait('M-3.4,-5.8C-5,-1.4 -3.4,2.6 0,4.6M3.4,-4.2C4.4,-7.6 1.4,-9.4 -1.6,-8.2', ENCRE, 1.9) + trait('M-3.4,-5.8C-5,-1.4 -3.4,2.6 0,4.6M3.4,-4.2C4.4,-7.6 1.4,-9.4 -1.6,-8.2', BRONZE, 0.9) + poignee() + rond(0, 5.6, 1.6, BRONZE, C);
  }
  if (d.forme === 'sabre' || d.forme === 'cimeterre') {
    return lame(d, 'M-2,-5C-2.4,-17 -.6,-29 6.4,-38.4C6.6,-28 4.4,-16 2.2,-5Z', 'M.8,-5C2,-17 3.6,-28 6.4,-38.4C6.6,-28 4.4,-16 2.2,-5Z')
      + trait('M-4.4,-5H4.8Q6,1 .6,5', ENCRE, 2.4) + trait('M-4.4,-5H4.8Q6,1 .6,5', BRONZE, 1.2) + poignee();
  }
  return lame(d, 'M-2.5,-5L-2.1,-32L0,-38L2.1,-32L2.5,-5Z', 'M0,-5V-38L2.1,-32L2.5,-5Z') + trait('M0,-7V-25', METAUX.ordinaire.tache, 0.7) + garde(d) + poignee() + rond(0, 5.6, 1.9, BRONZE, C);
}
const garde = (d: Dessin) => (FINES.has(d.forme ?? '') ? trait('M-5,-4.6H5', BRONZE, 1.4) : p('M-6.8,-6.4Q-7.4,-4.4 -5.6,-4Q0,-2.8 5.6,-4Q7.4,-4.4 6.8,-6.4Q0,-4.6 -6.8,-6.4Z', BRONZE));

function dague(d: Dessin): string {
  if (d.facture === 'rongee') {
    return lame(d, 'M-1.6,-4C-3.4,-8 .2,-11 -1.4,-15C-1.6,-18 0,-20 2.6,-21.4C1.6,-17 3.4,-14 2,-10.4C1.2,-8 2.2,-6 1.8,-4Z', 'M.4,-4C-.4,-8 1.6,-13 2.6,-21.4C1.6,-17 3.4,-14 2,-10.4C1.2,-8 2.2,-6 1.8,-4Z')
      + tache('M-.6,-12l.6,-3', 'rongee') + cerne('M-3.4,-3.6H3.6', FER, 1.3) + poignee(-3, 3.4);
  }
  if (d.facture === 'brutale') return lame(d, 'M-2,-4L-2.6,-14L3.4,-20.4L2.6,-12L3.6,-10L2,-4Z', 'M.6,-4L.8,-12L3.4,-20.4L2.6,-12L3.6,-10L2,-4Z') + cerne('M0,-4V4', CUIR, 2.4) + liens(1.5, CORDE, 2.4, -3);
  return lame(d, 'M-1.8,-4L-1.6,-15L0,-19.4L1.6,-15L1.8,-4Z', 'M0,-4V-19.4L1.6,-15L1.8,-4Z') + cerne('M-4,-4H4', BRONZE, 1.3) + poignee(-3, 3.2) + rond(0, 4.4, 1.4, BRONZE, C);
}

/** L'épée à deux mains : une longue poignée, et des crocs sous la garde du zweihander. */
function grandeEpee(d: Dessin): string {
  const batarde = d.forme === 'epee_batarde', haut = batarde ? -9 : -13, bout = batarde ? -46 : -60, large = d.facture === 'brutale' ? 4.6 : batarde ? 2.6 : 3.1;
  return lame(d, `M${-large},${haut - 1}L${-large * 0.86},${bout + 8}L0,${bout}L${large * 0.86},${bout + 8}L${large},${haut - 1}Z`, `M0,${haut - 1}V${bout}L${large * 0.86},${bout + 8}L${large},${haut - 1}Z`)
    + (batarde ? '' : lame(d, `M${-large},${haut - 7}L-7.4,${haut - 10.6}L${-large},${haut - 11}ZM${large},${haut - 7}L7.4,${haut - 10.6}L${large},${haut - 11}Z`, ''))
    + (d.facture ? tache(`M-1.6,${haut - 14}l1.4,3M.6,${haut - 26}l1,3`, d.facture, 1) : trait(`M0,${haut - 3}V${bout + 16}`, METAUX.ordinaire.tache, 0.8))
    + cerne(`M0,${haut}V5.6`, CUIR, 2.2) + liens(1.4, '#8a623e', 2, -3, -8) + p(`M-9,${haut - 2.2}Q-9.8,${haut + 0.4} -7.4,${haut + 0.8}Q0,${haut + 2} 7.4,${haut + 0.8}Q9.8,${haut + 0.4} 9,${haut - 2.2}Q0,${haut} -9,${haut - 2.2}Z`, BRONZE) + rond(0, 7.2, 2.3, BRONZE, C);
}

/** Le fer d'une hache, son tranchant à droite, sa douille autour de la hampe à la hauteur `y` : barbu, ou taillé dans la tôle. */
function ferDeHache(d: Dessin, y: number, double = false): string {
  const { clair, sombre, tache: souille } = METAUX[d.facture ?? 'ordinaire'];
  const [fer, tranchant] = d.facture === 'brutale'
    ? ['M-2.6,-7L3.6,-7.6L7.4,-13.4L15,-10.6L13.4,-5L17,-2L13.8,2.2L15.6,8.6L7.8,11.4L4.4,5.4L-2.6,4.8Z', 'M10.6,-12.2L15,-10.6L13.4,-5L17,-2L13.8,2.2L15.6,8.6L10.8,10.4L11,3L12.6,-1.4L10,-5.4Z']
    : ['M-2,-4.4L3,-4.6C6.4,-5.6 9.4,-8 11.8,-10.4C14.4,-4.6 14.6,4 11.6,11C9.4,6.6 6.4,4.6 3,4.2L-2,4Z', 'M11.8,-10.4C14.4,-4.6 14.6,4 11.6,11C10.8,9.4 10,8.2 9,7.2C11,2 11,-4 9.2,-8Z'];
  return `<g transform="translate(0,${y})">${p(fer, sombre)}${dedans(tranchant, clair)}${p(fer, 'none')}${d.facture
    ? double ? rond(8.4, -1, 1.2, ENCRE) + trait('M6,-6l1.4,2.6M8.6,4.6l1.6,2.4', souille, 1) : p('M-2.6,-4L-8.8,-1.4L-2.6,1.6Z', sombre) + rond(6.4, -1, 1.2, ENCRE) + trait('M4,-5l1.4,2.6M8,4.6l1.6,2.4', souille, 1) + liens(2.2, CORDE, -5.4, 3)
    : p('M-2,-3.4L-4.8,-3V2.8L-2,3.2Z', sombre) + trait('M4.6,-2.4Q7.4,-3 8.6,-4.6M4.6,2Q7,2.4 8.2,4', clair, 0.6)}</g>`;
}

/** Le marteau du culte de Sigmar : une masse évasée cerclée d'or, la comète à deux queues en son milieu. LDB 53 l.71 */
const marteauDeSigmar = (): string => hampe(12, -33) + liens(1.6, CUIR, 9.4, 6.4, 3.4) + p('M-2.8,-17.6H2.8L2.2,-14.8H-2.2Z', BRONZE)
  + p('M-11.4,-31.2L-4.6,-29.8H4.6L11.4,-31.2V-18.2L4.6,-19.6H-4.6L-11.4,-18.2Z', METAUX.ordinaire.clair) + dedans('M-11,-22.4L-4.6,-22.8H4.6L11,-22.4V-18.8L4.6,-20.2H-4.6L-11,-18.8Z', METAUX.ordinaire.sombre)
  + [-1, 1].map((k) => p(`M${k * 12.2},-31.6L${k * 9.8},-31.1V-18.3L${k * 12.2},-17.8Z`, BRONZE)).join('')
  + p('M-3.8,-30.8H3.8V-18.6H-3.8Z', BRONZE) + trait('M0,-24.4L-2.2,-19.8M0,-24.4L2.2,-19.8', '#fff0b8', 1) + p('M0,-29.4L2.4,-25.8L0,-22.2L-2.4,-25.8Z', '#fff0b8', `stroke="${ENCRE}" stroke-width=".6"`);

/** Le marteau de forge : la table carrée d'un côté, la panne en coin de l'autre, le fer noirci. */
const marteauDeForge = (): string => hampe(12, -33, 2.4) + liens(1.7, CUIR, 6, 3, -4) + p('M-9.6,-33.6L-8.4,-34.8H3L11.6,-30.4V-28L3,-23.4H-8.4L-9.6,-24.6Z', METAUX.ordinaire.sombre)
  + dedans('M-9.4,-33.4L-8.4,-34.4H-6V-23.8H-8.4L-9.4,-24.8Z', METAUX.ordinaire.clair) + dedans('M-6,-34.4H2.8L10.4,-30.4L2.6,-31.6H-6Z', METAUX.ordinaire.clair) + trait('M-6,-34.8V-23.4M3,-34.6V-23.6', ENCRE, 0.5) + p('M-1.8,-36.2H1.8V-33.6H-1.8Z', HAMPE);

function marteau(d: Dessin): string {
  if (d.modele === 'marteau_de_sigmar') return marteauDeSigmar();
  if (d.modele === 'marteau_de_forge') return marteauDeForge();
  const { clair, sombre } = METAUX[d.facture ?? 'ordinaire'];
  if (d.mains === 1) {
    const tete = 'M-7.4,-31L-6.4,-32H4.6L5.6,-31V-23.6L4.6,-22.6H-6.4L-7.4,-23.6Z';
    return hampe(12, -33.4) + liens(1.6, CUIR, 9.4, 6.4, 3.4) + p(tete, sombre) + dedans('M-7.4,-31L-6.4,-32H-3.8V-22.6H-6.4L-7.4,-23.6Z', clair) + dedans('M-3.8,-32H4.6L5.2,-31.4L4.4,-30.2H-3.8Z', clair) + p(tete, 'none')
      + (d.facture ? trait('M-1,-29.4l1.6,2.4', METAUX[d.facture].tache, 1) : p('M-1.7,-32H1.7V-22.6H-1.7Z', BRONZE));
  }
  return hampe(12, -36, 2.4) + liens(1.7, CUIR, 6, 3, -4)
    + `<g transform="translate(0,-33) scale(-0.76,0.76) translate(0,33)">` + p('M-10,-38.4L-8.6,-39.6H5.6L7,-38.4V-27.4L5.6,-26.2H-8.6L-10,-27.4Z', sombre) + dedans('M-10,-38.4L-8.6,-39.6H-5.4V-26.2H-8.6L-10,-27.4Z', clair) + dedans('M-5.4,-39.6H5.6L6.4,-38.8L5.4,-37.4H-5.4Z', clair)
    + p('M-10,-38.4L-8.6,-39.6H5.6L7,-38.4V-27.4L5.6,-26.2H-8.6L-10,-27.4Z', 'none') + p('M7,-36L14.4,-32.6L7,-29.6Z', sombre) + p('M-2,-39.6L0,-44.6L2,-39.6Z', clair)
    + (d.facture ? trait('M-1,-36l2,3M2.6,-30l-1.4,2', METAUX[d.facture].tache, 1) : p('M-2.2,-39.6H2.2V-26.2H-2.2Z', BRONZE)) + '</g>';
}

/** Une massue faite d'un boulet de canon cerclé au bout d'un madrier. */
const massueAuBoulet = (): string => p('M-1.8,6.4L-2.2,-20H2.2L1.8,6.4Z', HAMPE) + dedans('M.6,6V-20H2L1.4,6Z', assombrir(HAMPE, 0.62)) + liens(1.9, CUIR, 4, 1, -2.4) + rond(0, -28, 9.2, '#3a3d45', C) + rond(-3, -31.4, 2.4, '#7d828c')
  + trait('M-3.4,-17.6C-9,-24 -7.6,-35 0,-37.6C7.6,-35 9,-24 3.4,-17.6', ENCRE, 2.8) + trait('M-3.4,-17.6C-9,-24 -7.6,-35 0,-37.6C7.6,-35 9,-24 3.4,-17.6', FER, 1.5) + cerne('M-3,-18H3', FER, 2.4) + rond(0, -37.6, 1.2, FER, C);

function massue(d: Dessin): string {
  if (d.modele === 'massue_au_boulet') return massueAuBoulet();
  if (d.forme === 'masse' && !d.facture) {
    return cerne('M0,6V-24', FER, 2) + liens(1.5, CUIR, 3.4, 0, -3.4) + p('M-1.6,-21.6L-6.6,-24.4L-7.4,-29.6L-2.4,-34.6L0,-37L2.4,-34.6L7.4,-29.6L6.6,-24.4L1.6,-21.6Z', METAUX.ordinaire.sombre)
      + dedans('M-1.6,-21.6L-6.6,-24.4L-7.4,-29.6L-2.4,-34.6L-3.4,-29Z', METAUX.ordinaire.clair) + trait('M-3,-33.6L-3.6,-29L-1.6,-22M3,-33.6L3.6,-29L1.6,-22M0,-36.6V-22', ENCRE, 0.7) + rond(0, 7, 1.8, BRONZE, C);
  }
  if (d.forme === 'gourdin') return p('M-1.7,6.4L-1.8,-8L-3.8,-24C-4.4,-30 -2,-31.6 .4,-31.4C3.4,-31.2 4.8,-29 4,-24L1.9,-8L1.7,6.4Z', HAMPE) + dedans('M.6,6L.7,-8L1.8,-30.6C3.8,-30 4.2,-27.6 3.5,-24L1.5,-8L1.3,6Z', assombrir(HAMPE, 0.62)) + trait('M-1.8,-14L-1,-20M-1.6,-24L-.4,-27', assombrir(HAMPE, 0.55), 0.7) + liens(1.7, CUIR, 4, 1, -2.4);
  const clous = ([[-4.6, -28, -9, -30], [4.8, -30, 9.2, -32.4], [-4.4, -21, -8.4, -21.4], [4.4, -23, 8.6, -23], [-2.4, -33, -4.6, -37], [2.6, -33.4, 4, -37.6]] as const)
    .map(([x, y, a, b]) => p(`M${x},${y - 1.9}L${a},${b}L${x},${y + 1.9}Z`, d.facture ? '#c0ad80' : '#a9b1bd', `stroke="${ENCRE}" stroke-width=".6" stroke-linejoin="round"`)).join('');
  return clous + p('M-1.6,6.4L-1.8,-6L-5.2,-25C-6,-34.6 -2.6,-36 .4,-35.6C4,-35.4 6.2,-33 5.2,-25L1.8,-6L1.6,6.4Z', HAMPE) + dedans('M.6,6L.6,-6L2,-34.8C5,-34.4 5.6,-31 4.7,-25L1.4,-6L1.2,6Z', assombrir(HAMPE, 0.62))
    + trait('M-2.6,-15L-1.6,-22M-2.4,-27C-1,-28.4 -.4,-30 -1.4,-31.6', assombrir(HAMPE, 0.55), 0.7) + cerne('M-4.2,-19L4.2,-19.6', FER, 1.7) + liens(1.7, CUIR, 4, 1, -2.4);
}

/** Le tranchant court d'un métier : couperet de boucher, serpe de cueilleur, crochet de débardeur. */
function couperet(d: Dessin): string {
  const { clair } = METAUX.ordinaire;
  if (d.forme === 'serpe') return lame(d, 'M-1.4,-5C-3,-12 -1,-20 8,-22C14,-22.6 17,-18 17,-13C14,-18 9.6,-19 6,-15.6C3,-12.6 2.4,-9 1.6,-5Z', 'M8,-22C14,-22.6 17,-18 17,-13C14.6,-19.6 10,-20.6 6.6,-18Z') + cerne('M0,-5V6', HAMPE, 2.4) + cerne('M-1.6,-5H1.6', FER, 1.4);
  if (d.forme === 'crochet') return trait('M0,-3V-14C0,-24 14,-24 13,-14C12.6,-11 10,-10 8.4,-11.6', ENCRE, 4) + trait('M0,-3V-14C0,-24 14,-24 13,-14C12.6,-11 10,-10 8.4,-11.6', METAUX.ordinaire.sombre, 2.4) + trait('M-.5,-4V-14C-.4,-22 11,-23.6 12.6,-15.6', clair, 0.7) + cerne('M-5,-1.6H5', HAMPE, 3);
  return lame(d, 'M-2,-6L-2.4,-25L9.6,-26.6Q11,-16 9.4,-7.4L2,-6.4Z', 'M7,-26.2L9.6,-26.6Q11,-16 9.4,-7.4L7.4,-7.2Q8.8,-16 7,-26.2Z') + rond(0.8, -22, 1.1, ENCRE) + trait('M-.6,-9V-18', METAUX.ordinaire.tache, 0.7) + cerne('M0,-5.4V6', HAMPE, 2.6) + rond(0, -1.6, 0.6, BRONZE) + rond(0, 2.6, 0.6, BRONZE);
}

/** Les outils à hampe : la fourche et le trident à dents, la pelle et sa lame, le harpon et sa corde. */
const OUTILS_A_HAMPE: Readonly<Partial<Record<string, (d: Dessin) => string>>> = {
  fourche: () => hampe(40, -40, 1.8) + ['M0,-38V-61', 'M0,-40C-5,-40 -6.4,-43 -6.4,-47V-60', 'M0,-40C5,-40 6.4,-43 6.4,-47V-60'].map((x) => cerne(x, FER, 1.4)).join('') + liens(1.5, FER, -38, -35.6),
  trident: () => hampe(40, -40) + cerne('M0,-39V-55M0,-42C-6.4,-42 -7,-46 -7,-52M0,-42C6.4,-42 7,-46 7,-52', BRONZE, 1.7) + [-7, 0, 7].map((x) => p(`M${x - 2.2},${x ? -51 : -54}L${x},${x ? -59 : -64}L${x + 2.2},${x ? -51 : -54}Z`, METAUX.ordinaire.clair)).join('') + liens(1.6, BRONZE, -39, -36.6),
  pelle: () => hampe(40, -38) + p('M-6,-40Q0,-37 6,-40L6.6,-54Q4,-61 0,-63Q-4,-61 -6.6,-54Z', METAUX.ordinaire.sombre) + dedans('M-6,-40Q-3.4,-38.6 -1.6,-38.6L-1.6,-61.8Q-4.6,-60 -6.6,-54Z', METAUX.ordinaire.clair) + trait('M0,-39V-52', ENCRE, 1) + trait('M2,-58l2,-2M3.4,-46l1.4,3', '#7d5a36', 1.3) + cerne('M0,-36V-42', FER, 2.4),
  gaffe: (d) => hampe(40, -46) + cerne('M0,-44V-52', FER, 1.8) + lame(d, 'M-1.4,-50L0,-65L1.8,-50Z', 'M0,-50V-65L1.8,-50Z') + trait('M1,-51C8,-51 10,-57 6,-61.4', ENCRE, 3) + trait('M1,-51C8,-51 10,-57 6,-61.4', METAUX.ordinaire.clair, 1.6) + liens(1.8, FER, -45, -42.6),
  boutefeu: () => hampe(40, -44) + cerne('M0,-43V-62', FER, 1.4) + p('M-1.7,-58L0,-68L1.7,-58Z', METAUX.ordinaire.clair) + cerne('M0,-50C-9,-50 -9,-56 -5,-60M0,-50C9,-50 9,-56 5,-60', FER, 1.4) + trait('M5,-60C7,-63 4,-65 6,-68', CORDE, 1.3) + rond(5.8, -68.4, 1.4, '#ff8a3a', C) + trait('M7,-71C9,-74 5,-76 7,-80', '#e8e4da', 0.8) + liens(1.6, BRONZE, -42, -39.6),
  ecouvillon: () => hampe(40, -34, 2) + [-38, -46, -54].map((y) => p(`M-3,${y + 5}L-6.6,${y + 3.4}L-5,${y + 1.4}L-7.6,${y - 0.6}L-4.6,${y - 1.6}L-4.6,${y - 4}L-1,${y - 3}L1,${y - 4.6}L3,${y - 2.8}L6.4,${y - 3.2}L5.2,${y - 0.4}L7.8,${y + 1.4}L5,${y + 2.6}L5.4,${y + 5}L1.6,${y + 4}Z`, '#b08a4e')).join('') + trait('M-2.6,-39L1,-37M-1,-48L3,-46M-2,-56L1.4,-54.6', '#6e4f2a', 0.8) + liens(1.8, FER, -31, -28.4),
  harpon: (d) => hampe(40, -40) + cerne('M0,-39V-54', FER, 1.4) + lame(d, 'M0,-66L4.6,-55L1.4,-56.4L1.4,-53H-1.4L-1.4,-56.4L-4.6,-55Z', 'M0,-66L4.6,-55L1.4,-56.4L0,-53Z') + liens(1.8, CORDE, -38, -35.6, -33.2) + trait('M1.6,-34C8,-28 2,-18 6,-10', ENCRE, 2) + trait('M1.6,-34C8,-28 2,-18 6,-10', CORDE, 1.1),
};

/** Le fer et la hampe d'une lance, d'une hallebarde. */
function lance(d: Dessin): string {
  const outil = OUTILS_A_HAMPE[d.forme ?? ''];
  if (outil) return outil(d);
  if (d.facture) {
    return hampe(40, -46, 2.2) + lame(d, 'M-1.8,-45L-6.6,-43.4L-4,-50L-4.6,-54.6L.8,-63.4L4,-54L6.6,-47.6L1.8,-45.6Z', 'M.2,-45L.8,-63.4L4,-54L6.6,-47.6L1.8,-45.6Z')
      + tache('M-1.8,-52l1,3M2,-55l.6,3', d.facture, 0.9) + p('M1.4,-42L7.6,-37.4L5.4,-36.4L6.6,-31.6L2.6,-34.4L1.2,-31Z', '#7c2a20') + liens(2, CORDE, -44, -41.6, -39.2);
  }
  return hampe(40, -46) + lame(d, 'M0,-62C3.8,-56 4.2,-51.4 1.8,-46.4H-1.8C-4.2,-51.4 -3.8,-56 0,-62Z', 'M0,-46.4V-62C3.8,-56 4.2,-51.4 1.8,-46.4Z') + p('M-1.7,-46.8H1.7L1.4,-41H-1.4Z', FER) + liens(1.5, CUIR, -38.6, -36.2);
}
const LAME_DE_FAUX = (d: Dessin) => lame(d, 'M-3,-56L3,-57C14,-60 24,-56 31,-46C23,-51 13,-52.6 3,-50.4L-3,-50Z', 'M3,-52.6C14,-55 24,-52 31,-46C23,-51 13,-52.6 3,-50.4Z');
function hallebarde(d: Dessin): string {
  const { sombre } = METAUX[d.facture ?? 'ordinaire'];
  if (d.forme === 'attrape_coquin') {
    const pince = 'M0,-46C-7,-48 -10.4,-53 -10.4,-59C-10.4,-64 -7.6,-68 -3.4,-70M0,-46C7,-48 10.4,-53 10.4,-59C10.4,-64 7.6,-68 3.4,-70';
    const pointes = ([[-8.6, -64, -4.4, -61.6], [8.6, -64, 4.4, -61.6], [-9.8, -57, -5.4, -57], [9.8, -57, 5.4, -57], [-6.4, -50, -3.4, -53], [6.4, -50, 3.4, -53]] as const)
      .map(([x, y, a, b]) => p(`M${x},${y - 1.4}L${a},${b}L${x},${y + 1.4}Z`, METAUX.ordinaire.clair, `stroke="${ENCRE}" stroke-width=".6" stroke-linejoin="round"`)).join('');
    return hampe(40, -44) + pointes + cerne(pince, sombre, 2) + liens(1.9, FER, -45, -42, -39);
  }
  if (d.forme === 'faux') return hampe(40, -54) + cerne('M.4,-8H6M.4,14H-5', HAMPE, 1.6) + LAME_DE_FAUX(d) + liens(1.7, CORDE, -50, -47.6);
  return hampe(40, -52) + lame(d, 'M-1.6,-53L0,-65L1.6,-53Z', 'M0,-53V-65L1.6,-53Z') + p('M-1.4,-52L-7.6,-49.4L-10.4,-44L-6,-45.4L-1.4,-45Z', sombre)
    + ferDeHache({ ...d, facture: d.facture }, -48.6) + trait('M-.7,-42V-34M.7,-42V-34', FER, 0.7) + liens(1.5, CUIR, -32, -29.6);
}

const lueur = (y: number, r: number, c: string) => rond(0, y, r, c, 'opacity=".18"');
/** Les bâtons des Vents de magie et des cultes. */
const BATONS: Readonly<Partial<Record<string, string>>> = {
  baton_a_l_aigle: cerne('M0,40V-42', '#c39a35', 2.4) + trait('M-.7,38V-40', '#f1d67c', 0.7) + rond(0, -36, 4.4, '#6fa544', C) + rond(-1.4, -37.4, 1.3, '#cfe9a0') + liens(2.2, '#8a6a26', -41, -31, 6, -8)
    + p('M-1.6,-46C-8,-46 -14,-52 -17,-66L-12.6,-62L-12.4,-68L-8.6,-62.6L-7,-67L-4.4,-58L-1.6,-54Z', '#e0bb4c') + p('M1.6,-46C8,-46 14,-52 17,-66L12.6,-62L12.4,-68L8.6,-62.6L7,-67L4.4,-58L1.6,-54Z', '#b98f30') + trait('M-14,-60L-6,-50M-10,-61L-4,-52M14,-60L6,-50M10,-61L4,-52', '#7a5a1e', 0.7)
    + p('M-3,-42L-4,-50Q-3.4,-57 -1.6,-59.4Q0,-62.4 2.6,-61L5.6,-58.4L2.6,-57.6Q4,-53 3,-42L0,-39.6Z', '#e0bb4c') + p('M2.6,-61L5.6,-58.4L2.6,-57.6Z', '#8a6a26', '') + rond(1.2, -59.4, 0.7, ENCRE) + trait('M-1.6,-50L0,-48.6L1.6,-50M-1.4,-46L0,-44.6L1.4,-46', '#8a6a26', 0.6),
  baton_a_l_astre: cerne('M0,40V-44', '#cfd6dc', 2.2) + trait('M-.7,38V-42', '#ffffff', 0.6) + liens(2, '#c9a14a', -42, -30, 4, -6) + cerne('M-6,-36Q-7,-44 0,-44Q7,-44 6,-36', '#c9a14a', 1.4) + lueur(-54, 12, '#7fd0ff')
    + p([0, 1, 2, 3, 4, 5, 6, 7].map((i) => { const a = i * Math.PI / 4, b = a + Math.PI / 8, r = i % 2 ? 9 : 11.4; return `${i ? 'L' : 'M'}${(r * Math.sin(a)).toFixed(1)},${(-54 - r * Math.cos(a)).toFixed(1)}L${(5.4 * Math.sin(b)).toFixed(1)},${(-54 - 5.4 * Math.cos(b)).toFixed(1)}`; }).join('') + 'Z', '#e0bb4c') + rond(0, -54, 3.8, '#4a9ee0', C) + rond(-1.2, -55.2, 1.1, '#e4f5ff'),
  baton_de_flammes: cerne('M0,40V-44', '#4a2320', 2.4) + liens(2, '#c9a14a', -42, -38, 4, -6) + p('M-6,-45H6L4.4,-39.6H-4.4Z', '#c9a14a') + lueur(-54, 13, '#ff8a3a') + p('M-5.6,-45C-10,-52 -5.6,-55 -5.4,-62C-1.6,-58.6 -.8,-60 0,-68C5.4,-61 4.6,-58.6 5.6,-57.6C6.6,-58.8 6.8,-60 6.6,-61.4C10.6,-55 9,-49 5.6,-45Z', '#ee7a22') + dedans('M-3.4,-45.6C-6,-51 -2,-54 -1,-58.6C3,-54 5.4,-50 3,-45.6Z', '#ffdc6a'),
  baton_de_lumiere: cerne('M0,40V-46', '#efe7d0', 2.2) + liens(2, '#c9a14a', -44, -34, 4, -6) + lueur(-55, 13, '#fff3b8') + cerne('M-7,-46Q-10,-56 0,-65Q10,-56 7,-46', '#c9a14a', 1.6) + p('M0,-62L4.4,-54L0,-46L-4.4,-54Z', '#fffbe6') + dedans('M0,-61L3.8,-54L0,-47Z', '#e8d79a'),
  baton_aux_plumes: cerne('M0,40L.6,20L-.8,2L.6,-18L-.2,-52', '#5a3f28', 2.4) + p('M.4,-46C7,-47 11,-41 11.6,-31C8,-35 4,-38 .6,-41Z', '#c08a34') + p('M.2,-43C5,-42 8,-35 7.4,-24C4.6,-30 2.4,-35 -.2,-38Z', '#4d8a83') + p('M-.4,-46C-6,-46 -9.4,-39 -9.4,-29C-6.4,-34 -3,-37 -.2,-41Z', '#8a5f2a') + trait('M1.4,-44Q8,-41 10.6,-34M.8,-41Q5,-36 6.6,-28M-1,-44Q-6.6,-40 -8.4,-33', ENCRE, 0.45) + liens(2, '#c9b48a', -48, -38, 5, -4) + p('M-3.4,-52Q0,-61 3.4,-52Q0,-49.6 -3.4,-52Z', OS),
  baton_vivant: cerne('M0,40L.8,22L-.6,4L.8,-14L-.4,-32L0,-46', '#6a4a2b', 2.6) + cerne('M-.4,-36C-6,-40 -9,-46 -7.4,-54M.2,-40C6,-43 9,-50 6.6,-58M0,-45C-1,-52 1,-58 0,-62', '#6a4a2b', 1.5)
    + ([[-8, -53, -30], [-10, -46, -70], [7, -58, 20], [9.4, -50, 60], [0, -63, 0], [-1.4, -56, -40], [2, -53, 50], [1.6, -20, 60], [-2, 2, -60]] as const).map(([x, y, a]) => `<g transform="translate(${x},${y}) rotate(${a})">${p('M0,2.6Q-3.4,-1.4 0,-5.4Q3.4,-1.4 0,2.6Z', '#6f9a34', `stroke="${ENCRE}" stroke-width=".5"`)}</g>`).join(''),
  baton_aux_bois: cerne('M0,40L.6,18L-.4,-6L.4,-40', '#5b3d24', 2.6) + cerne('M0,-40C-9,-42 -12,-50 -10,-60M-9.6,-49L-15,-54M-10.6,-55L-6,-60M0,-40C9,-42 12,-50 10,-60M9.6,-49L15,-54M10.6,-55L6,-60', OS, 1.5) + p('M-4,-46Q0,-50 4,-46L2.4,-37.4L0,-34.6L-2.4,-37.4Z', OS) + rond(-1.6, -43.6, 1, ENCRE) + rond(1.6, -43.6, 1, ENCRE)
    + cerne('M1.6,-33C6,-30 4,-24 6.4,-20', CUIR, 0.7) + p('M4.8,-20L7.4,-20.6L9,-12L6,-14Z', '#a7473a') + liens(1.7, CUIR, 3, 0, -3, -30, -27),
  baton_ombreux: cerne('M0,40V-46', '#3c424c', 2.2) + trait('M-.7,38V-44', '#7a8494', 0.6) + lueur(-54, 12, '#9aa7bd') + cerne('M0,-45C-9,-46 -10,-60 1,-63C-3,-58 -2.6,-51.6 5,-50.4C3.4,-47.4 1.8,-46 0,-45Z', '#aeb8c6', 0.6) + rond(1.6, -56, 1.7, '#dfe7f2', C) + liens(1.7, CUIR, 3, 0, -3),
  baton_au_serpent: cerne('M0,40V-44', '#5a8fa8', 2.2) + trait('M-2.6,34Q3.6,30 2.6,24Q-3.6,20 -2.6,14Q3.6,10 2.6,4Q-3.6,0 -2.6,-6Q3.6,-11 2.6,-18Q-3.6,-24 -2.6,-31Q3.6,-37 2.4,-44', ENCRE, 3.4) + trait('M-2.6,34Q3.6,30 2.6,24Q-3.6,20 -2.6,14Q3.6,10 2.6,4Q-3.6,0 -2.6,-6Q3.6,-11 2.6,-18Q-3.6,-24 -2.6,-31Q3.6,-37 2.4,-44', '#d9b64e', 2)
    + cerne('M2.4,-43C-4,-48 -6,-56 0,-60', '#d9b64e', 2.6) + p('M-3,-58C-3,-64 5,-66 11,-61.6L9.6,-59.6L4,-59L9,-57.6L6.4,-55.4Q0,-54.4 -3,-58Z', '#d9b64e') + rond(3.2, -61.2, 0.9, '#a02c26', C) + trait('M10.4,-60.4L14,-60.8M14,-60.8L15.6,-62M14,-60.8L15.6,-59.6', '#a02c26', 0.6),
  baton_au_bucrane: cerne('M0,40L.6,18L-.6,-4L.4,-40', '#4a3524', 2.5) + cerne('M-4,-55C-12,-54 -17,-59 -16,-68M4,-55C12,-54 17,-59 16,-68', OS, 2.4) + p('M-5.4,-57Q0,-60.4 5.4,-57L4,-50L2.6,-40.6Q0,-38.6 -2.6,-40.6L-4,-50Z', OS) + dedans('M1.6,-58.8L5.4,-57L4,-50L2.6,-40.6L1,-39.8Z', '#b7ab8b') + rond(-2.4, -53, 1.4, ENCRE) + rond(2.4, -53, 1.4, ENCRE) + trait('M-.9,-43.4V-45M.9,-43.4V-45', ENCRE, 0.8)
    + p('M2,-37C6,-34 6.4,-28 5,-21C2.6,-26 1.6,-31 2,-37ZM-1.6,-36C-5,-32 -5.4,-27 -4,-20C-2,-25 -1.2,-30 -1.6,-36Z', '#3c424c') + liens(1.9, CUIR, -38, -35.4),
  baton_au_corbeau: cerne('M0,40V-48', '#4a4038', 2.3) + p('M-3,-47C-7,-49 -8,-55 -4,-58.6C-1,-61.6 4,-60.6 5.4,-57.4L14,-53.6L5.4,-53.4C4.6,-50 2,-47.4 -.6,-47Z', '#2f343c') + trait('M5.4,-55.4L12,-53.8', '#8d95a2', 0.6) + rond(1.8, -56.4, 0.9, '#d9b64e', C) + p('M-3.4,-49C-10,-49 -15,-54 -19,-63C-12,-60 -6,-60 -3.4,-56Z', '#2f343c') + trait('M-15,-58.6L-5,-51.4M-10.6,-58L-4,-53', '#6a7280', 0.7) + liens(2, '#8d95a2', -46, -43.4),
  baton_a_la_lune: cerne('M0,40L.8,20L-.8,2L.8,-18L-.4,-44', '#5b4326', 2.3) + p('M8,-73C-6,-73 -11,-62 -9,-53.6C-7,-45.6 1,-42 9,-45.4C4.4,-46.6 2,-49 2.2,-52.4L4.2,-53.6L2.6,-55.4L7.6,-58.2L3,-61.6C2.6,-66 4.4,-70.4 8,-73Z', '#e2c14a') + dedans('M8,-73C-6,-73 -11,-62 -9,-53.6C-7,-45.6 1,-42 9,-45.4C1,-44 -5,-48.6 -5.8,-55C-6.4,-62.6 -2,-70 8,-73Z', '#b08f2c')
    + rond(-0.6, -61.4, 1.3, ENCRE) + trait('M-3.6,-65L1,-63.6M-2.4,-50.4Q0,-49.6 2.2,-52.4M-2.8,-57.4Q-3.4,-54 -1.6,-52', ENCRE, 0.8) + cerne('M1.4,-40Q7,-38 6,-31', CORDE, 0.7) + p('M4.4,-31.6Q6,-34.6 7.8,-31.6L7.4,-27.4H4.8Z', OS) + rond(5.4, -30.4, 0.6, ENCRE) + rond(7, -30.4, 0.6, ENCRE) + liens(1.8, CUIR, -42, -39.4, 3, 0, -3),
  baton_aux_champignons: cerne('M0,40L.8,22L-.8,4L1,-14L-.6,-32L0,-46', '#6a5236', 2.6) + ([[0, -45, 1.7, -4], [-0.6, -34, 1, -62], [0.4, -24, 0.9, 58], [0, -40, 0.8, 48], [0.4, -13, 0.7, -56]] as const).map(([x, y, k, a]) => `<g transform="translate(${x},${y}) rotate(${a}) scale(${k})">${p('M-1.6,1L-1.2,-5H1.2L1.6,1Z', '#efe4cc')}${p('M-6,-4.4C-6,-10 -2.6,-13 0,-13C2.6,-13 6,-10 6,-4.4Q0,-2.8 -6,-4.4Z', '#b8372a')}${rond(-2.4, -8, 1, '#f4ead2')}${rond(1.6, -10, 0.9, '#f4ead2')}${rond(3, -6.4, 0.8, '#f4ead2')}</g>`).join('') + liens(1.8, CUIR, 3, 0, -3),
  baton_du_rat: cerne('M0,40L-.6,20L.6,0L-.4,-22L0,-46', '#4a3a28', 2.4) + rond(0, -58, 13, '#7dff6a', 'opacity=".18"') + trait('M0,-73L11.4,-50H-11.4Z', ENCRE, 3.4) + trait('M0,-73L11.4,-50H-11.4Z', BRONZE, 1.8) + trait('M0,-73V-50M-6,-59.6H6', ENCRE, 2.6) + trait('M0,-73V-50M-6,-59.6H6', BRONZE, 1.2) + p('M0,-62.4L3.8,-57L0,-51.6L-3.8,-57Z', '#7ee05a') + dedans('M0,-61.4L1.6,-57L0,-52.6Z', '#d6ffc4')
    + ([-9, 9] as const).map((x) => cerne(`M${x},-49.6V-46`, BRONZE, 0.7) + p(`M${x - 2.4},-41.4L${x - 1.6},-46.4H${x + 1.6}L${x + 2.4},-41.4Z`, '#b98f3c') + rond(x, -40.8, 0.8, ENCRE)).join('') + liens(1.8, CORDE, -47, -44.4, 3, 0, -3),
  baton_a_la_faux: cerne('M0,40L.6,20L-.6,0L.4,-24L0,-54', '#3b2f2a', 2.4) + LAME_DE_FAUX({}) + trait('M-3,-46H3M-2.6,-42.6H2.6', ENCRE, 2.4) + trait('M-3,-46H3M-2.6,-42.6H2.6', OS, 1.2) + liens(1.7, '#6a3f8a', -50, 4, 1, -2),
};

/** Un bâton de sorcier : il se tient d'une main, dressé à son côté. */
export const estUnBatonDArcane = (modele: string | undefined): boolean => modele !== undefined && (modele in BATONS || modele === 'baton_au_crane' || modele === 'baton_du_chaos');

/** Le bâton : noueux, sa pierre au creux de la crosse ; au crâne d'un nécromancien ; à l'étoile du Chaos. */
function baton({ modele, accent = '#ffc861' }: Dessin): string {
  if (modele === 'baton_au_crane') {
    return cerne('M0,40L-.6,20L.6,0L-.4,-22L0,-44', '#3b2f2a', 2.2) + p('M1.6,-41C6.6,-39 6,-31 9,-25.4L5,-27.4L4.4,-21L1.6,-29Z', '#4b5a4a')
      + trait('M-2.6,-30.6H2.6M-2.2,-34H2.2M-2.6,-37.4H2.6M-2.2,-40.6H2.2', ENCRE, 2.4) + trait('M-2.6,-30.6H2.6M-2.2,-34H2.2M-2.6,-37.4H2.6M-2.2,-40.6H2.2', OS, 1.2)
      + p('M-4,-60L-9.6,-66.6L-6.4,-57ZM4,-60L9.6,-66.6L6.4,-57Z', OS) + rond(0, -53, 11, '#7dff6a', 'opacity=".16"')
      + p('M-6.6,-54C-6.8,-61.6 6.8,-61.6 6.6,-54C6.6,-50.6 4.8,-49.6 3.8,-48.6L3.6,-44H-3.6L-3.8,-48.6C-4.8,-49.6 -6.6,-50.6 -6.6,-54Z', OS)
      + dedans('M2,-59.4C5.4,-58.6 6.4,-56 6.2,-53.6C6.2,-51 4.4,-50 3.4,-48.8L3.2,-44.4H1.4C2.6,-50 3.4,-55 2,-59.4Z', '#b7ab8b')
      + rond(-2.7, -53, 1.9, ENCRE) + rond(2.7, -53, 1.9, ENCRE) + rond(-2.7, -53, 0.9, '#8cff74') + rond(2.7, -53, 0.9, '#8cff74') + p('M0,-51L-1,-48.8H1Z', ENCRE, '') + trait('M-1.6,-46.8V-44.2M0,-46.8V-44.2M1.6,-46.8V-44.2', ENCRE, 0.6);
  }
  const dArcane = BATONS[modele ?? ''];
  if (dArcane) return dArcane;
  if (modele === 'baton_du_chaos') {
    const rayons = [0, 45, 90, 135, 180, 225, 270, 315].map((a) => `<g transform="translate(0,-54) rotate(${a})">${cerne('M0,-4V-9', BRONZE, 1.3)}${p('M-2.6,-8.6L0,-13.4L2.6,-8.6L0,-9.6Z', BRONZE)}</g>`).join('');
    return cerne('M0,40V-44', '#2c2630', 2.4) + trait('M-1.4,34L1.4,28L-1.4,22L1.4,16L-1.4,10M-1.4,-10L1.4,-16L-1.4,-22L1.4,-28L-1.4,-34L1.4,-40', '#8e3a4e', 0.8) + rond(0, -54, 13, '#c050ff', 'opacity=".16"') + rayons
      + rond(0, -54, 5, '#3a1430', `stroke="${BRONZE}" stroke-width="1.5"`) + p('M-3.8,-54Q0,-58 3.8,-54Q0,-50 -3.8,-54Z', '#ff8a4a', '') + p('M0,-56.6L1,-54L0,-51.4L-1,-54Z', ENCRE, '');
  }
  return cerne('M0,40L.8,22L-.6,4L.8,-14L-.4,-32L.4,-42C.6,-47 -5.6,-49 -4.4,-55C-3.2,-60.4 4.8,-60.6 5.6,-55.4C6,-52.4 4,-50.6 2,-51', '#6a4a2b', 2.4) + trait('M-.4,30L.2,18M-.8,-6L0,-20', '#97704a', 0.7)
    + liens(1.6, CUIR, 3, 0, -3) + rond(0.6, -55, 6.6, accent, 'opacity=".24"') + p('M.4,-58.2L2.8,-55.6L.8,-51.8L-1.6,-54.8Z', accent) + dedans('M.4,-57L1.4,-55.4L.6,-53.6L-.6,-55Z', '#fff6d8');
}

function arc({ forme }: Dessin): string {
  const elfe = forme === 'arc_elfique', bois = elfe ? '#a9834f' : '#7a5230';
  const branches = 'M-7.6,-29.8C-3.8,-29.4 -4.6,-24.8 -3,-20.6Q1.4,-10 0,0Q1.4,10 -3,20.6C-4.6,24.8 -3.8,29.4 -7.6,29.8';
  return `<g transform="scale(1,${forme === 'arc_court' ? 0.74 : forme === 'arc_long' || elfe ? 1.2 : 1})">${trait('M-6.4,-29V29', '#efe6cd', 0.6, 'data-arme="corde"')}${cerne(branches, bois, 2.2)}${trait('M-3.4,-21.6Q.8,-10 -.4,0', '#c79a62', 0.6)}${elfe ? trait('M-7.6,-29.8C-3.8,-29.4 -4.6,-24.8 -3,-20.6M-3,20.6C-4.6,24.8 -3.8,29.4 -7.6,29.8', BRONZE, 1.1) : ''}</g>${cerne('M.1,-4V4', CUIR, 2.4)}`;
}
/** Les branches d'une arbalète, en travers de son fût : de côté, le studio les montre par la tranche, et sa corde `tendue` revient à elles quand le tir part. */
const BRANCHES = 'data-arme="branches"';
/** Son carreau, qui part avec le tir. */
const CARREAU = 'data-arme="carreau"';
function arbalete({ forme }: Dessin): string {
  const dessin = p('M-1.8,-19H1.8L2.2,2L3.4,13H-3L-2.2,2Z', HAMPE, `${C} data-arme="crosse"`) + dedans('M.4,-19H1.5L1.8,2L2.9,12.6H.8Z', assombrir(HAMPE, 0.62)) + trait('M-14.4,-9.6L0,-4.4L14.4,-9.6', '#efe6cd', 0.7, 'data-arme="tendue"')
    + cerne('M-14.4,-9.6Q-9,-17.4 0,-17.8Q9,-17.4 14.4,-9.6', FER, 2.2, BRANCHES) + trait('M-13,-11Q-8,-17.4 0,-18.2', '#a9b0bc', 0.6, BRANCHES) + cerne('M-1.8,-18.2L-4.2,-20.2V-24.6H4.2V-20.2L1.8,-18.2', FER, 1.1, BRANCHES) + trait('M0,-4V-19', '#d8c39a', 1, CARREAU) + p('M0,-10.4L-1.5,-9V-5.2L0,-6.1L1.5,-5.2V-9Z', '#d9d0bd', `stroke="${ENCRE}" stroke-width=".6" stroke-linejoin="round" ${CARREAU}`) + p('M-1.5,-18.6L0,-22.4L1.5,-18.6Z', METAUX.ordinaire.clair, `${C} ${CARREAU}`) + liens(2.2, CORDE, -16.6) + rond(0, -4, 1.3, BRONZE, C);
  return `<g transform="scale(${forme === 'arbalete_poing' ? 0.7 : 1.28})">${dessin}</g>`;
}
/** Le poing à sa crosse, sous la platine. */
const pistolet = () => `<g transform="translate(-1.4,-3)">${[p('M-5.4,-11L-5.2,2.4C-4.8,5.6 -2,6.4 .8,6L4.6,7.6L6,3.6L1.8,1.6C-.4,.6 -1.4,-.6 -1.4,-2.6V-11Z', HAMPE), p('M-5,1H-2.2V-17.6H-5Z', FER, `${C} data-arme="canon"`), dedans('M-4.7,1H-4V-17H-4.7Z', '#a9b0bc'), p('M-5.6,-18.6H-1.6V-16.4H-5.6Z', BRONZE), cerne('M-4.4,1.2L-7,-1.6L-6,-4.8', FER, 1.2), trait('M-1.4,-2.4C1.4,-3.4 3,-.6 1.6,1.8', BRONZE, 0.9), rond(5.2, 5.6, 1.6, BRONZE, C)].join('')}</g>`;
const fusil = () => p('M-2.3,-32H2.1L2.2,-2L3.4,5L4.6,19H-3.6L-2.2,5L-2.4,-2Z', HAMPE, `${C} data-arme="crosse"`) + dedans('M.9,-31.6H1.7L1.8,-2L3,5L4.1,18.6H1.6Z', assombrir(HAMPE, 0.62)) + p('M-1.3,-6H.9V-41H-1.3Z', FER) + dedans('M-1,-6H-.4V-40.6H-1Z', '#a9b0bc')
  + p('M-1.6,-41.8H1.2V-39.8H-1.6Z', FER) + trait('M-2.4,-28H2.2M-2.4,-17H2.2', BRONZE, 1) + cerne('M-2,-9.4H-4.6V-5.6H-2', FER, 1) + cerne('M-2.4,1.6L-5,-3.4L-3.4,-4.8', FER, 1) + cerne('M-5,-3.4C-9,-1 -8,6 -4,9', CORDE, 0.8);
const fronde = () => cerne('M0,0C-2.9,7 -1.9,13 1.9,17.4M0,0C3.9,7 5.9,12 4.9,17.4', '#d8c39a', 0.9) + rond(3.4, 17.2, 2.7, '#a8a294', C) + p('M-.4,16.6Q3.4,19.8 7,16.4Q6.2,22.6 3.2,22.8Q.2,22.4 -.4,16.6Z', CUIR);
/** Un fouet : sa lanière qui claque, ou lovée sous le manche quand il pend à la ceinture. */
const fouet = (_: Dessin, auFourreau: boolean) => (auFourreau
  ? cerne('M0,-5C-9,-8 -10,-26 0,-27C10,-26 9,-8 0,-5M0,-6C-6,-10 -7,-23 1,-24C8,-23 7,-10 0,-6M2,-25C5,-28 3,-31 5,-34', '#8a623e', 1.4)
  : cerne('M0,-6C3,-20 19,-27 24,-16C27.4,-7 17,-1.6 12.4,-7C9.4,-11.4 14,-15.6 18,-12.6', '#8a623e', 1.4)) + cerne('M0,5V-6', CUIR, 2.4) + liens(1.5, BRONZE, 4.4, -5);
/** Ce qui pend d'un fléau, que le studio balance : sa chaîne depuis son attache, et ce qu'elle porte. */
const enChaine = (dessin: string) => `<g data-arme="chaine">${dessin}</g>`, enBoule = (dessin: string) => `<g data-arme="boule">${dessin}</g>`;
/** Une chaîne de `points` en maillons. */
const chaine = (points: readonly (readonly [number, number])[], r = 1.7) => points.map(([x, y]) => rond(x, y, r, 'none', `stroke="${ENCRE}" stroke-width="1.8"`) + rond(x, y, r, 'none', `stroke="${METAUX.ordinaire.clair}" stroke-width=".8"`)).join('');
/** Le boulet d'un fanatique : une boule de fonte à pointes, aussi grosse que lui, au bout de sa chaîne. */
const bouletEtChaine = () => cerne('M0,8V-10', FER, 2.4) + liens(1.8, CUIR, 5, 1, -3, -7) + enChaine(chaine([[0.6, -12.6], [1.8, -15.4], [3, -18.2], [3.8, -21.2], [4.2, -24.2]]))
  + enBoule([0, 45, 90, 135, 180, 225, 270, 315].map((a) => `<g transform="translate(4.6,-39) rotate(${a})">${p('M-2.6,-11L0,-18.4L2.6,-11Z', METAUX.ordinaire.clair)}</g>`).join('') + rond(4.6, -39, 12.4, METAUX.ordinaire.sombre, C) + dedans('M12,-46A11 11 0 0 1 6,-28.4A14 14 0 0 0 12,-46Z', ENCRE) + rond(0.6, -43.6, 2.6, METAUX.ordinaire.clair) + cerne('M1.6,-26.6H7', FER, 1.6));
/** L'encensoir d'un moine de la peste : une boule de laiton ajourée à pointes, d'où fument les pestilences. */
const encensoirDeLaPeste = () => hampe(12, -34, 2.2) + liens(1.7, CORDE, 6, 3, 0) + cerne('M-2.4,-34H2.4', BRONZE, 2) + enChaine(chaine([[2.2, -36.6], [5, -37.8], [8, -37.2], [10.4, -35.2], [11.8, -32.4]], 1.5))
  + enBoule(trait('M7,-28C1,-33 4,-40 -2,-45C-4,-49 0,-52 -2,-56M17,-27C23,-32 19,-39 25,-44C27,-48 24,-51 26,-55', '#86c25a', 2.6) + trait('M7,-28C1,-33 4,-40 -2,-45C-4,-49 0,-52 -2,-56M17,-27C23,-32 19,-39 25,-44C27,-48 24,-51 26,-55', '#c6ec9c', 1)
  + [90, 180, 270, 45, 135, 225, 315].map((a) => `<g transform="translate(12,-23.4) rotate(${a})">${p('M-1.7,-6.4L0,-11L1.7,-6.4Z', METAUX.ordinaire.clair)}</g>`).join('') + rond(12, -23.4, 7.2, '#8d7a3c', C) + ([[-3, -2], [2.6, -2.8], [0, 2.4], [4.4, 1.8], [-4, 2.6]] as const).map(([x, y]) => rond(12 + x, -23.4 + y, 1.3, '#a8f06a', C)).join('') + cerne('M5,-24.6Q12,-21.6 19,-24.6', BRONZE, 1));
/** Le fléau d'une main et sa boule à pointes ; celui des deux mains, son battoir de bois ferré au bout de deux maillons. */
const fleau = (d: Dessin) => {
  if (d.modele === 'boulet_et_chaine') return bouletEtChaine();
  if (d.modele === 'encensoir_de_la_peste') return encensoirDeLaPeste();
  if (d.mains === 2 || d.forme === 'fleau_grain') {
    const { clair, sombre } = METAUX[d.facture ?? 'ordinaire'];
    const pointes = [-20, -12, -4].map((y) => p(`M-2.6,${y + 1.4}L-6.4,${y}L-2.6,${y - 1.4}ZM2.6,${y + 1.4}L6.4,${y}L2.6,${y - 1.4}Z`, clair, `stroke="${ENCRE}" stroke-width=".6" stroke-linejoin="round"`)).join('');
    const battoir = pointes + p('M-2.6,0L-3.2,-23.4Q0,-26 3.2,-23.4L2.6,0Q0,1.6 -2.6,0Z', HAMPE) + dedans('M.6,.6L.8,-24.4L2.8,-23.2L2.2,-.2Z', assombrir(HAMPE, 0.62)) + [-1.6, -8, -16, -22].map((y) => cerne(`M-2.8,${y}H2.8`, sombre, 1.4)).join('');
    return hampe(16, -40, 2.4) + liens(1.7, CUIR, 10, 3, -3) + cerne('M0,-37V-41', FER, 2.8) + enBoule(`<g transform="translate(5.4,-42) rotate(152)">${battoir}</g>`)
      + enChaine(([[1.4, -43.6], [4, -43.8]] as const).map(([x, y]) => rond(x, y, 1.6, 'none', `stroke="${ENCRE}" stroke-width="1.6"`) + rond(x, y, 1.6, 'none', `stroke="${clair}" stroke-width=".7"`)).join(''));
  }
  const { clair, sombre } = METAUX[d.facture ?? 'ordinaire'], boule = [0, 60, 120, 180, 240, 300].map((a) => `<g transform="translate(10.4,-14.6) rotate(${a})">${p('M-1.5,-3.6L0,-8L1.5,-3.6Z', clair)}</g>`).join('');
  return hampe(8, -23, 2.4) + liens(1.7, CUIR, 5, 2, -4) + cerne('M-1.4,-23.6H1.4', FER, 1.8) + enChaine(trait('M0,-24.6C3,-30.4 9.6,-29 10.2,-19.4', ENCRE, 2.6) + trait('M0,-24.6C3,-30.4 9.6,-29 10.2,-19.4', '#a9b0bc', 1.4, 'stroke-dasharray="1.7 1.5"')) + enBoule(boule + rond(10.4, -14.6, 4.4, sombre, C) + rond(9.2, -16, 1.6, clair));
};

/** Des lames courbes sanglées au poing. */
const griffes = (d: Dessin) => [-3.4, 0, 3.4].map((x) => lame(d, `M${x - 1.3},-2C${x - 1.6},-9 ${x - 0.6},-14 ${x + 2},-18C${x + 1.6},-12 ${x + 1.8},-7 ${x + 1.3},-2Z`, `M${x + 0.2},-2C${x + 0.2},-9 ${x + 0.8},-14 ${x + 2},-18C${x + 1.6},-12 ${x + 1.8},-7 ${x + 1.3},-2Z`)).join('') + p('M-5.4,-4.2H5.4V-1.4H-5.4Z', CUIR);
const pioche = (d: Dessin) => {
  const { clair, sombre } = METAUX[d.facture ?? 'ordinaire'];
  return hampe(12, -36, 2.4) + p('M-15,-27.4C-9,-36.4 9,-36.4 15,-27.4C8,-31.6 -8,-31.6 -15,-27.4Z', sombre) + trait('M-12.4,-29.6C-7,-34.4 7,-34.4 12.4,-29.6', clair, 0.8) + p('M-2.2,-36H2.2V-30H-2.2Z', FER) + liens(1.7, CUIR, 6, 3, -4);
};
const bombe = () => cerne('M0,-8.6Q1,-12.4 4.4,-12.6', CORDE, 1) + rond(5, -12.8, 2.8, '#ffb347', 'opacity=".4"') + rond(5, -12.8, 1.2, '#ffe9a8') + rond(0, -3.4, 5, '#33363d', C) + rond(-1.6, -5.2, 1.3, '#7d828c') + p('M-1.6,-9.6H1.6V-7.6H-1.6Z', FER);

/** Ce que chaque arme fait de sa poignée à son bout, ce que son manche dépasse sous elle, où deux mains la serrent sous sa
 *  garde (la plus basse, puis la plus haute, depuis la poignée), et son dessin. */
const ARMES = {
  epee: { longueur: 38, deuxMains: [5.4, -0.6], dessin: (d: Dessin, auFourreau: boolean) => epee(d, auFourreau) },
  dague: { longueur: 19.4, dessin: dague },
  'grande-epee': { longueur: 60, deuxMains: [3.8, -5.2], dessin: grandeEpee },
  hache: { longueur: 35, manche: 10, dessin: (d: Dessin) => (d.forme === 'grande_hache' || d.forme === 'hache_armes'
    ? hampe(14, -47, 2.4) + `<g transform="scale(-1,1)">${ferDeHache(d, -40, true)}</g>` + ferDeHache(d, -40, true) + (d.facture ? liens(2.4, CORDE, -45.4, -35.4, 5, -1) : '') + p('M-1.8,-46L0,-52L1.8,-46Z', METAUX[d.facture ?? 'ordinaire'].clair) + liens(1.7, CUIR, 9, 3, -3)
    : hampe(11, -27.6, 2.2) + `<g transform="translate(0,-21.4) scale(.8)">${ferDeHache(d, 0)}</g>` + liens(1.6, CUIR, 8, 5, 2.2)) },
  marteau: { longueur: 33.4, manche: 10, dessin: marteau },
  pioche: { longueur: 36, manche: 10, dessin: pioche },
  griffes: { longueur: 18, dessin: griffes },
  bombe: { longueur: 13, dessin: bombe },
  massue: { longueur: 36, manche: 4, dessin: massue },
  couperet: { longueur: 26, manche: 6, dessin: couperet },
  lance: { longueur: 62, dessin: lance },
  hallebarde: { longueur: 65, dessin: hallebarde },
  baton: { longueur: 60, dessin: baton },
  arc: { longueur: 30, dessin: arc },
  arbalete: { longueur: 32, dessin: arbalete },
  fronde: { longueur: 0, dessin: fronde },
  pistolet: { longueur: 23, dessin: pistolet },
  fusil: { longueur: 40, dessin: fusil },
  fouet: { longueur: 24, dessin: fouet },
  fleau: { longueur: 29, dessin: fleau },
} as const;
export type Arme = keyof typeof ARMES;

/** L'arme `arme` dessinée debout, le poing à l'origine ; `auFourreau` : une épée rangée dans son fourreau. */
export const dessinDArme = (arme: Arme, d: Dessin, auFourreau = false): string => ARMES[arme].dessin(d, auFourreau);
/** Ce que le manche de l'arme `arme` dépasse sous sa poignée. */
export const mancheSousLaMain = (arme: Arme): number => { const a = ARMES[arme]; return 'manche' in a ? a.manche : 0; };
/** Où deux mains serrent l'arme `arme` sous sa garde, la plus basse puis la plus haute, si elle en a une. */
export const poigneeADeuxMains = (arme: Arme): readonly [number, number] | undefined => { const a = ARMES[arme]; return 'deuxMains' in a ? a.deuxMains : undefined; };
/** Ce que l'arme `arme` mesure de sa poignée à son bout. */
export const longueurDe = (arme: Arme): number => ARMES[arme].longueur;

/** Le carquois au dos et ses flèches empennées, son ouverture à l'épaule. */
export const CARQUOIS = [[-13.4, -61.4, -12], [-10.6, -62.6, -8], [-7.6, -61, -3]].map(([x, y, a]) => `<g transform="translate(${x},${y}) rotate(${a})">${cerne('M0,3V-7', '#d8c39a', 0.9)}${p('M0,-2L-2.2,-4.4V-9.6L0,-7.4L2.2,-9.6V-4.4Z', '#d9d0bd', `stroke="${ENCRE}" stroke-width=".6" stroke-linejoin="round"`)}</g>`).join('')
  + p('M-15,-60.6L-6.4,-62.4L-2.6,-41.4L-8.6,-39.6Z', '#6a452a') + dedans('M-9,-61.6L-6.8,-62L-3,-41.6L-6,-40.6Z', '#46301e') + trait('M-14.4,-57.6L-6,-59.4M-10.2,-45L-3.4,-46.6', BRONZE, 1.1);
