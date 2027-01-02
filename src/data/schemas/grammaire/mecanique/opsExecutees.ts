/** La liste d'ops exécutée que porte un effet, sur toute op du jeu. */
import { gameOpSchema } from './declarationsRecursives';
import { executeesDe } from './opsPorteuses';

/** Une liste exécutée (`executeesDe`) d'ops du jeu (`gameOpSchema`). */
export const opsExecutees = () => executeesDe(gameOpSchema);
