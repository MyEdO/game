/** Le travail long que le noyau joue par reprises de l'horloge, l'hôte vivant entre deux. MyEdO/game#5982 */
import type { Get } from './flowTypes';
import { enAttente, programmer, type Jeton } from './plateforme';

/** Le jeton de la prochaine reprise du travail en cours, par partie. */
const repriseArmee = new WeakMap<Get, Jeton>();

/** La partie de `get` a-t-elle un travail cédé avant sa fin ? Ce qui se constate à la fin d'un appel attend la sienne. */
export const travailEnCours = (get: Get): boolean => {
  const jeton = repriseArmee.get(get);
  return jeton !== undefined && enAttente(jeton);
};

/** Joue `travail`, une reprise programmée (`programmer`) à chaque pas qu'il cède, puis `suite` à la dernière. La reprise
 *  suivante s'arme avant le pas : `travailEnCours` est vrai pendant chacun, faux dès `suite`. */
export function parReprise(get: Get, travail: Iterator<void, void>, suite: () => void): void {
  let fini = false;
  const armer = (): void => void repriseArmee.set(get, programmer(() => {
    if (fini) return suite();
    armer();
    fini = travail.next().done === true;
  }, 0));
  armer();
}
