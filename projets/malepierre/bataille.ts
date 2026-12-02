/** LA BATAILLE de deux bandes (MyEdO/game#5203), jouée par le combat commun (`jouerLeCombat`, `src/hote/combat.ts`). */
import { jouerLeCombat, type IssueDuCombat } from '../../src/hote/combat';
import type { PartieAuGroupe } from '../../src/hote/partie';
import type { EcouteDeLaRencontre } from '../../src/hote/rencontre';
import type { AdversaireDuCombat } from '../../src/noyau';
import { RENCONTRE_DE_LA_BATAILLE, ruines } from './ruines';

/** Le groupe de `o` entre dans les ruines et y affronte la bande `adversaire` jusqu'à l'issue, `ecoute` répondant aux
 *  choix et recevant les reprises de l'horloge (`jouerLeCombat`). */
export function livrerBataille(o: PartieAuGroupe, adversaire: AdversaireDuCombat, ecoute?: Omit<EcouteDeLaRencontre, 'ecouter'>): IssueDuCombat {
  const entree = o.partie.entrer({ scene: ruines(), combat: { rencontre: RENCONTRE_DE_LA_BATAILLE, adversaire } });
  return jouerLeCombat(o, [entree], ecoute);
}
