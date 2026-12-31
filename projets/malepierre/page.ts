// MyEdO/game#5215, #5236
import { pageDeCampagne } from '../../hotes/pions/pageDeCampagne';
import type { PartieDeCampagne } from '../../src/hote/partieDeCampagne';
import { JEU, partie } from './partie';

/** La page du projet, où se joue la campagne `partie`. */
export const pageDe = (partie: PartieDeCampagne) => pageDeCampagne({
  partie, joueur: JEU, titre: 'Malepierre', theme: 'malepierre', decor: ['ruine-corrompue'], adresse: import.meta.url,
  enScene: { carte: { nom: 'La cité', revenir: 'Le camp' }, compagnie: { touche: 'B', nom: 'La bande' }, barre: ['lieu', 'tenir', 'reserve', 'compagnie'] },
});
export const demarrer = pageDe(partie);

if (import.meta.main) demarrer();
