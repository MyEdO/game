/**
 * La fin de séance (#4411), ouverte par le scénario (#5295) par-dessus le jeu assombri : un feuillet par héros, les deux
 * cases du groupe, « Terminer la séance » (`terminerLaSeance`, `src/noyau/partyFlow.ts`) (`../../accueil-et-systeme.md`, section
 * `fin-de-seance`).
 */
import { fermer, valider } from './dome.ts';
import { entite, ligne } from './elements.ts';
import type { Ecran } from './maquette.ts';
import { MAINTENANT, SEANCE, instantEnEntite } from './systeme.ts';

export default {
  etats: [
    {
      nom: 'fin-de-seance', gabarit: 'gestion', kit: 'seance', tenue: { enSaisie: true },
      zones: {
        'fenetre.titre': [ligne('titre', 'Fin de séance')],
        'partie.menu': [{ ...entite('menu', 'Menu de la partie', []), page: instantEnEntite('instant', MAINTENANT) }],
        ...SEANCE,
        'fenetre.gestes': [valider('finDeSeance', 'Terminer la séance'), fermer('finDeSeance', 'Continuer')],
      },
    },
  ],
} satisfies Ecran;
