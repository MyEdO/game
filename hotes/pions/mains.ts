/** Les mains des figurines, chacune au repère de sa main : le poing serré, la main ouverte, celle qui pince, et leurs os. */
import type { piecesDessineesPortees } from '../../src/hote/figurinesEnVue';
import { ENCRE, p } from './trace';

/** Ce que prend une main libre de l'objet qu'elle tient. */
export type PriseEnMain = NonNullable<ReturnType<typeof piecesDessineesPortees>[number]['prise']>;

/** Un poing serré, au repère de la main, le pouce en haut : vu de dos, ses doigts partent derrière ce qu'il tient ; vu
 *  côté paume, ils reviennent devant lui et le pouce se ferme sur eux. */
export const POING = {
  dos: {
    pouce: 'M-1.9,-2.8C-1.6,-4.8 -.3,-6 1.3,-5.8C2.8,-5.6 2.9,-4 1.8,-3.5Z',
    doigts: 'Q-2.6,-3.8 .4,-4.1L2.7,-4C4.7,-3.9 5.1,-2.4 4.3,-2C5.7,-1.8 5.7,-.2 4.7,0C5.6,.2 5.6,1.7 4.4,1.9C5.2,2.3 4.7,3.8 3,3.8L.4,3.9Q-1.8,3.7 ',
    ombre: 'M2.6,-3.6C3.6,-3.4 3.7,-2.4 3,-2C3.9,-1.4 3.9,-.5 3.3,0C3.9,.6 3.8,1.5 3,1.9C3.6,2.5 3.5,3.2 2.6,3.5L3,3.8C4.7,3.8 5.2,2.3 4.4,1.9C5.6,1.7 5.6,.2 4.7,0C5.7,-.2 5.7,-1.8 4.3,-2C5.1,-2.4 4.7,-3.9 2.7,-4Z',
    joints: 'M4.3,-2L2.2,-2M4.7,0L2.3,0M4.4,1.9L2.2,1.9',
  },
  paume: {
    doigts: 'M-1.4,-3.7C-.4,-4.1 1.6,-4.1 2.9,-3.8C4.2,-3.5 4.3,-2.2 3.5,-1.9C4.7,-1.7 4.7,-.2 3.8,0C4.7,.2 4.6,1.7 3.5,1.9C4.3,2.2 4,3.6 2.7,3.8C1.4,4 -.2,3.9 -1.3,3.7C-2.4,3.5 -2.4,2.2 -1.6,1.9C-2.7,1.7 -2.7,.2 -1.9,0C-2.7,-.3 -2.7,-1.6 -1.9,-1.9C-2.5,-2.3 -2.4,-3.4 -1.4,-3.7Z',
    joints: 'M3.5,-1.9L-1.9,-1.9M3.8,0L-1.9,0M3.5,1.9L-1.6,1.9',
    pouce: 'M-4.2,-.6C-3.8,-2 -2.8,-3 -1.4,-3.3L.6,-3.4C1.8,-3.4 1.9,-1.9 .8,-1.6L-.9,-1.2C-1.8,-.9 -2.2,.1 -2.6,1.2Z',
    plis: 'M.9,-3.1Q.3,-2.6 .7,-1.9',
  },
} as const;
/** Une griffe au bout de chaque doigt d'une main, dans son repère : tendu quand elle est ouverte, replié sur ce qu'elle tient. */
export const griffes = (d: string) => p(d, '#d9cfae', `stroke="${ENCRE}" stroke-width=".5" stroke-linejoin="round"`);
export const GRIFFES_TENDUES = griffes('M4.4,-2.2Q6.8,-2.4 8,-.9Q6.2,-1.2 4.6,-.8ZM5,-.5Q7.4,-.4 8.4,1.2Q6.8,.6 5,.8ZM4.2,1Q6.6,1.4 7.2,2.9Q5.8,2.2 4,2.4Z');
export const GRIFFES_REPLIEES = griffes('M3.3,-3.6Q5.2,-3.7 5.8,-2.4Q4.6,-2.7 3.5,-2.6ZM3.8,-1.7Q5.7,-1.7 6.2,-.4Q5,-.8 3.9,-.7ZM3.8,.3Q5.6,.4 6,1.7Q4.9,1.2 3.8,1.3ZM3.4,2.2Q5,2.4 5.3,3.6Q4.3,3.2 3.3,3.2Z');

/** Une main ouverte vue de dos, au repère de la main, le poignet à gauche et le pouce en haut, derrière elle ; ses plis : ses doigts et leurs jointures. */
export const MAIN_VIDE = {
  paume: 'M-4.4,-1.8C-2.9,-2 -1.4,-2.8 .3,-2.9L3.7,-2.8C5,-2.7 5.1,-1.4 4.2,-1.3C6,-1.3 6.2,.1 4.9,.2C6,.4 5.7,1.6 4.5,1.6C4.9,1.9 4.6,2.9 3.3,2.9L.2,2.9C-1.4,2.8 -2.9,2 -4.4,1.8Z',
  ombre: 'M-4.4,.9L4.9,.2C6,.4 5.7,1.6 4.5,1.6C4.9,1.9 4.6,2.9 3.3,2.9L.2,2.9C-1.4,2.8 -2.9,2 -4.4,1.8Z',
  plis: 'M4.2,-1.3L2.2,-1.4M4.9,.2L2.2,.1M4.5,1.6L2.2,1.6M1.1,-2.1Q1.6,-1.7 1.2,-1.2M.9,-.5Q1.4,-.1 1,.4M1,1Q1.4,1.4 1,1.9',
  pouce: 'M-3.6,-1C-2.8,-2.6 -2,-3.7 -.6,-4.4C.9,-5.2 2.4,-4.7 2.2,-3.5C2.1,-2.7 1.2,-2.3 .4,-1.6Z',
} as const;

/** Les os d'une main sans chair, du poignet au bout des doigts : ouverte, au repère de `MAIN_VIDE` ; serrée sur un manche, au repère
 *  de `POING`, ses phalanges seules. */
export const MAIN_D_OS = {
  vide: 'M-4,0L-.6,-1.9L4.6,-2.7M-4,0L-.2,-.6L5.8,-.9M-4,0L-.2,.7L5.4,1M-4,0L-.8,1.9L4.2,2.7M-3.4,-.6L-1.2,-3.6L1.4,-4.8',
  phalanges: [[-1.4, -2.9, 3.3], [-1.8, -1, 4.1], [-1.8, .9, 4], [-1.4, 2.8, 3.1]],
  pouce: 'M-1.4,-2.9L.6,-5',
} as const;

/** La main libre selon sa prise, le creux de la prise à l'origine : le contour de chaque partie d'elle, de la plus lointaine à la plus proche, ses
 *  plis, et ses griffes si elle en a. */
export const MAINS_LIBRES: Readonly<Record<Exclude<PriseEnMain, 'poing' | 'pouce' | 'moignon'>, { formes: readonly string[]; plis: string; griffes: string }>> = {
  anse: {
    formes: [
      'M1.6,-3.6C3.6,-3.8 4.6,-2.4 4.5,-.6C4.4,.8 3.6,1.8 2.6,1.6Z',
      'M-3.4,1.2C-3.7,-.6 -3.8,-2.4 -3.2,-4C-2.6,-5.5 -1.2,-5.9 .2,-5.8C2,-5.8 3,-4.9 3.3,-3.4C3.6,-1.8 3.5,-.2 3.2,1.6C3,2.8 1.9,2.8 1.6,2C1.5,3.2 .1,3.3 -.1,2.2C-.4,3.3 -1.7,3.1 -1.8,2C-2.1,2.8 -3.2,2.5 -3.4,1.2Z',
    ],
    plis: 'M1.6,1.8L1.5,-1.4M-.1,2L-.2,-1.7M-1.8,1.8L-1.8,-1.4M-3,-2.4Q-.4,-3.3 2.9,-2.2',
    griffes: 'M-3.2,1.8L-2.6,4L-1.9,1.9ZM-1.6,2.3L-1,4.5L-.3,2.4ZM.1,2.4L.8,4.5L1.4,2.3ZM1.8,2.1L2.5,4.1L3,1.9Z',
  },
  paume: {
    formes: ['M-5.2,-1.6C-5.4,-2.9 -4,-3.2 -3.6,-2.1C-3.3,-1.2 -2.8,-.5 -2.1,-.2L-1.9,-1.8C-1.7,-3 -.3,-2.9 -.1,-1.9C.2,-3.1 1.6,-3 1.8,-1.8C2.1,-2.9 3.5,-2.7 3.6,-1.5C4.1,-2.4 5.4,-1.8 5.4,-.6C5.6,2.5 3.8,4.2 1.2,4.2C-1.2,4.2 -2.8,3.5 -3.8,1.9C-4.5,1 -5,-.4 -5.2,-1.6Z'],
    plis: 'M-2.1,-.1Q-1.7,.9 -2,2M-.1,-1.6L.1,1.5M1.8,-1.5L1.8,1.6M3.6,-1.2L3.4,1.4',
    griffes: 'M-1.9,-2.2L-1.3,-4.4L-.4,-2.3ZM0,-2.4L.7,-4.6L1.5,-2.3ZM1.9,-2.3L2.7,-4.4L3.4,-2ZM-5.2,-2.2L-5.6,-4.3L-3.9,-2.7Z',
  },
};

/** Une main qui pince un objet plat, au repère de `MAIN_VIDE` : la paume et les doigts derrière lui, le pouce et le talon de la main devant ; le
 *  poignet reste ouvert sur l'avant-bras. */
export const MAIN_QUI_PINCE = {
  doigts: 'M-4.6,-1.9C-3,-2.2 -1.4,-3.2 .4,-3.4L4.6,-3.7C6,-3.7 6.2,-2.2 5.1,-1.9L6,-1.8C7.4,-1.6 7.3,-.1 6.1,0L6.2,.1C7.4,.4 7.1,1.8 5.9,1.8C6.4,2.3 5.8,3.5 4.6,3.5L.4,3.6C-1.4,3.4 -3,2.2 -4.6,1.9',
  ombre: 'M-4.6,1.1C-2.6,1.4 -1,2.4 .6,2.4L5.4,2.3Q6,2.1 5.9,1.8C6.4,2.3 5.8,3.5 4.6,3.5L.4,3.6C-1.4,3.4 -3,2.2 -4.6,1.9Z',
  plis: 'M5.1,-1.9L1.6,-1.8M6.1,0L1.6,0M5.9,1.8L1.6,1.8',
  talon: 'M-4.7,-1.6L-2.8,-2.4L-.4,-1.6C0,-.1 -.6,1.7 -2.2,2.7C-3,2.2 -3.8,1.8 -4.7,1.5Z',
  repli: 'M-.3,.2C-.6,1.3 -1.2,2.1 -2.2,2.8',
  pouce: 'M-4.6,-1.9C-3.8,-2.1 -3.3,-2.4 -2.8,-2.9L-1.2,-4.8C-.4,-5.7 1,-5 .5,-3.7L-.4,-1.6Q-.2,-.7 -.3,.2',
  poignet: 'M-4.6,-1.7V1.7',
  griffe: 'M-1.1,-4.8L.9,-7.2L.7,-4.2Z',
  ongle: 'M-.6,-4.6Q.2,-4.8 .1,-3.9L-.2,-3.3Q-.9,-3.6 -1,-4.1Z',
} as const;
