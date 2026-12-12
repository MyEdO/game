/** La côte de Lustrie sur la page commune de gestion. MyEdO/game#6497 */
import { pageDeColonie } from '../../../hotes/pions/partieDeGestion';
import { apresLeGeste, cycle, fonder, garderLaColonie, jeuDeLustrie, reprendreLaColonie } from './noyau';

export const demarrer = pageDeColonie({
  titre: 'Lustrie', anciennePartie: { page: 'grisefosse', titre: 'Ancien jeu · Grisefosse' }, jeu: jeuDeLustrie,
  introduction: 'Portez la Taille et la Richesse du comptoir à 2. Commencez par une semaine de travaux avant votre première expédition.',
  ouvrir: fonder, garder: garderLaColonie, reprendre: reprendreLaColonie, cycle, apres: apresLeGeste,
});

if (import.meta.main) demarrer();
