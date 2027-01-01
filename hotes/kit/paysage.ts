import type { Paysage } from '../../src/hote/elements';

/** Un paysage au cadre commun de ses couches (`CADRE_DES_PAYSAGES`, `src/data/schemas/paysages`), rogné à ce qui le
 *  porte ; `paysage.css` en tient les couleurs. #6504, MyEdO/game#7160 */
export const calque = (dessin: string): string =>
  `<svg aria-hidden="true" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">${dessin}</svg>`;

/** La constellation que trace `dessin` au milieu de son ciel, seule dans un carré. */
export const constellation = (dessin: string): string => `<svg aria-hidden="true" viewBox="690 10 720 720">${dessin}</svg>`;

/** Le paysage d'un écran que rien ne situe : le soir sur les collines, sans date ni météo. */
export const PAYSAGE_DU_SOIR: readonly Paysage['paysage'][number][] = ['ciel-soir', 'relief-montagnes-ombre', 'relief-collines-ombre', 'avant-foret-ombre', 'voile-coins'];
