/** La partie de Skeggi et Pahuax sur la page de campagne. MyEdO/game#7024 */
import { pageDeCampagne } from '../../hotes/pions/pageDeCampagne';
import { contenu, partie } from './skeggi';

export const demarrer = pageDeCampagne({
  partie, joueur: contenu, titre: 'Lustrie', campagne: 'Skeggi, le port des Norses', depart: 'playa', theme: 'lustrie', enScene: { barre: ['carte', 'lieu', 'tenir', 'nuit'] }, decor: ['accueil-lustrie'], adresse: import.meta.url,
});

if (import.meta.main) demarrer();
