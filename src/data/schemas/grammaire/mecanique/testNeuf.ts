import { EMPTY_FLOW } from '../../../../engine/flowCore';

/** Ce qu'un Test NEUF éprouve, à compléter. */
export const testANommer = () => ({ skill: { id: '' }, difficulty: 'intermediaire' as const });

/** Nœud `test` NEUF : la compétence est la seule saisie laissée à l'auteur (sentinelle vide). Un nœud de
 *  document de scène, donc une instance de tout Flow de feuille `Effect`. */
export const noeudTestNeuf = () => ({ kind: 'test' as const, test: testANommer(), reussite: EMPTY_FLOW, echec: EMPTY_FLOW });
