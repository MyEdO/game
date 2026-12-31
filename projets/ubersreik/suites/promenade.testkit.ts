/** Une partie d'Ubersreik dont les données changent. MyEdO/game#7254 */
import { partieDeCampagne } from '../../../src/hote/partieDeCampagne';
import { campagneDuPaquet } from '../../../src/noyau';
import { contenu } from '../contenu';
import ubersreikProjet from '../ubersreik-projet.json';

/** La partie d'Ubersreik, son paquet refait par `refaire`. */
export function partieRefaite(refaire: (paquet: typeof ubersreikProjet) => void) {
  const paquet = structuredClone(ubersreikProjet);
  refaire(paquet);
  return partieDeCampagne(campagneDuPaquet(paquet, 'le paquet refait'), contenu);
}
