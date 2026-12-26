/** LA BATAILLE de deux bandes (MyEdO/game#5203) : son entrée, puis sa partie jouée par le combat commun en cadence `auto`
 *  (`jouerLeCombat`, `src/hote/combat.ts`) ; ses PX sont au réglage du tour (`REGLAGE_DU_TOUR`, `contenu.ts`). */
import { jouerLeCombat, type IssueDuCombat } from '../../src/hote/combat';
import type { PartieAuGroupe } from '../../src/hote/partie';
import type { EcouteDeLaRencontre } from '../../src/hote/rencontre';
import type { AdversaireDuCombat } from '../../src/noyau';
import { RENCONTRE_DE_LA_BATAILLE, sceneDuPaquet } from './contenu';

/** Le groupe de `o` entre dans les ruines contre la bande `adversaire` et l'y affronte jusqu'à l'issue, `ecoute` répondant
 *  aux choix et recevant les reprises de l'horloge (`jouerLeCombat`). */
export function livrerBataille(o: PartieAuGroupe, adversaire: AdversaireDuCombat, ecoute?: Omit<EcouteDeLaRencontre, 'ecouter'>): IssueDuCombat {
  const entree = o.partie.entrer({ scene: sceneDuPaquet('ruines'), combat: { rencontre: RENCONTRE_DE_LA_BATAILLE, camps: { adverses: [adversaire] } } });
  return jouerLeCombat(o, [entree], ecoute);
}
