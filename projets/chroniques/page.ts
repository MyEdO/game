// MyEdO/game#5585, #5994, #5236
import { pageDeCampagne } from '../../hotes/pions/pageDeCampagne';
import { contenu } from './contenu';
import { partie } from './partie';

export const demarrer = pageDeCampagne({ partie, joueur: contenu, titre: 'Le Reikland', depart: 'altdorf', adresse: import.meta.url, enScene: { barre: ['carte', 'lieu', 'interlude'] } });

if (import.meta.main) demarrer();
