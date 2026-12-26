import { draineEtapes } from './cascade.testkit';
import type { Jeu } from './etat';
import type { LaissezPasser } from '../engine/actesReconnus';

/** Le laissez-passer d'un coup ou d'un port que le test joue sans la porte d'infraction. */
// eslint-disable-next-line murs/marques -- #7680 : l'unique cast des harnais — un test joue le coup sans sa porte.
export const PASSE = 'franchie' as LaissezPasser;

/** La Fuite, l'adversaire joué choisissant de porter son coup. LDB 15 l.63 */
export function fuirSousLeCoup(get: () => Jeu): void {
  get().jetRegler('desengagement', 'fuir', true);
  if (get().pendingCascade?.participants.some((e) => e.kind === 'frapperLesFuyards')) draineEtapes(get, 1, undefined, () => 'frapper');
}
