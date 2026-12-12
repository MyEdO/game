// MyEdO/game#5585, #5994, #5236
import { pageDeCampagne } from '../../hotes/pions/pageDeCampagne';
import { partie } from './partie';

export const demarrer = pageDeCampagne({ partie, titre: 'Le Reikland', adresse: import.meta.url });

if (import.meta.main) demarrer();
