// MyEdO/game#5994, #5236
import { pageDeCampagne } from '../../hotes/pions/pageDeCampagne';
import { contenu } from './contenu';
import { partie } from './partie';

export const demarrer = pageDeCampagne({ partie, joueur: contenu, titre: 'Ubersreik', adresse: import.meta.url });

if (import.meta.main) demarrer();
