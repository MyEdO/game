import { EMPTY_FLOW } from '../engine/flowCore';
import type { FlowDeScene } from './schemas/defs-scenes/effets';

/** Ce qu'un Test NEUF éprouve, à compléter. */
export const testANommer = () => ({ skill: { id: '' }, difficulty: 'intermediaire' as const });

/** Nœud `test` NEUF : la compétence est la seule saisie laissée à l'auteur (sentinelle vide). Un nœud de
 *  document de scène, donc une instance de tout Flow de feuille `Effect`. */
export const noeudTestNeuf = (): Extract<FlowDeScene, { kind: 'test' }> => ({ kind: 'test', test: testANommer(), reussite: EMPTY_FLOW, echec: EMPTY_FLOW });
