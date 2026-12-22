/** Un paysage au cadre commun de ses couches (`CADRE_DES_PAYSAGES`, `src/data/schemas/paysages`), rogné à ce qui le
 *  porte ; `paysage.css` en tient les couleurs. #6504, MyEdO/game#7160 */
export const calque = (dessin: string): string =>
  `<svg aria-hidden="true" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">${dessin}</svg>`;
