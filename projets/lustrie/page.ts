/** La côte de Lustrie sur la page commune de gestion. MyEdO/game#6497, MyEdO/game#7006 */
import { pageDeColonie } from '../../hotes/pions/partieDeGestion';
import { apres, cycle } from './cycle';
import { garder, JEU, ouvrir, reprendre } from './partie';

export const demarrer = pageDeColonie({
  titre: 'Lustrie', jeu: JEU,
  accueil: { sur: 'Warhammer Fantasy', nom: 'Lustrie', campagne: 'La colonie' },
  introduction: 'Portez la Taille et la Richesse du comptoir à 2. Commencez par une semaine de travaux avant votre première expédition.',
  ouvrir, garder, reprendre, cycle, apres,
});

if (import.meta.main) await demarrer();
