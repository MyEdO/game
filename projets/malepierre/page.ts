// MyEdO/game#5215, #5236
import { pageDeCampagne } from '../../hotes/pions/pageDeCampagne';
import { JEU, partie } from './partie';

export const demarrer = pageDeCampagne({ partie, joueur: JEU, titre: 'Malepierre', theme: 'malepierre', decor: ['ruine-corrompue'], adresse: import.meta.url });

if (import.meta.main) demarrer();
