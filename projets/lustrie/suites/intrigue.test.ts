/** L'intrigue du roi Adella (MyEdO/game#7489) : l'intrigant l'amène à lui confier la garde de la montée du Highholt.
 *  Lustria 18 l.49-53 ; Lustria 21 l.99 */
import { describe } from 'vitest';
import { composerLeJeu } from '../../../src/hote/catalogue';
import { verifierLIntrigueDuPaquet } from '../../../src/noyau/intrigueAuLieu.testkit';
import { contenu } from '../skeggi';

describe('la garde de la montée', () => {
  verifierLIntrigueDuPaquet({
    campagne: contenu.campagnes[0], profils: contenu.profilsDeCompagnie!, catalogue: composerLeJeu(contenu.composition), coeur: '5e', carriere: 'emissaire-5e', lieu: 'kings-hill', service: 'montee-du-highholt',
    taverne: { lieu: 'cast-away', service: 'cast-away' }, amorce: 'briguer-la-garde', objectif: 'garde-de-la-montee', paye: 480,
  });
});
