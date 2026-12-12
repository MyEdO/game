// MyEdO/game#5994, #5236
import { pageDeCampagne } from '../../hotes/pions/pageDeCampagne';
import { partie } from './partie';

export const demarrer = pageDeCampagne({ partie, titre: 'Ubersreik', adresse: import.meta.url });

if (import.meta.main) demarrer();
