/** La musique que joue la partie d'un hôte, d'une scène à son combat (`musiqueDeLaPartie`). MyEdO/game#3825 */
import { musiqueDeLaPartie } from '../noyau/index';
import type { PartieAuGroupe } from './partie';

export const musiqueDeLaTable = (o: Pick<PartieAuGroupe, 'partie'>) => musiqueDeLaPartie(o.partie.etat());
