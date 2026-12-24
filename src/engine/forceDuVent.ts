/** La force de l'échelle ORDONNÉE `forces` au terme de `sens`, un changement d'un cran par entrée, vrai quand le vent
 *  forcit ; un bout de l'échelle ne mène qu'à son voisin. MDG 13 l.272 ; MSRC 07 l.21 */
export const basculesDeForce = <T>(forces: readonly T[], courante: T, sens: readonly boolean[]): T => sens.reduce((force, forcit) => {
  const i = forces.indexOf(force);
  return forces[i === 0 ? 1 : i === forces.length - 1 ? forces.length - 2 : i + (forcit ? 1 : -1)];
}, courante);
