/** LE CONTENU DU PROJET (`EtatDeJeu.contenuDuProjet`) : son seul écrivain, au format que le jeu déclare. MyEdO/game#5300 */
import type { Get, Set } from './flowTypes';
import type { FabriqueDuNoyau } from './machinerieDuNoyau';
import type { ValeurJson } from './etatDesCompagnies';
import { refuserGesteDuSiege } from './refusVisible';
import type { HorsDesignation } from './actionsDuNoyau';
import type { GestesDe } from './classesDesActions';

/** Les actions que `creerActionsDuContenuDuProjet` joue. */
export interface ActionsDuContenuDuProjet {
  /** Pose l'état propre du projet (`EtatDeJeu.contenuDuProjet`) : les `donnees`, au format que le jeu déclare
   *  (`formatDuContenu`) ; refusé, et dit, dans un jeu sans contenu de projet (`noyau/contenuDuProjet.ts`). MyEdO/game#5300 */
  poserLeContenuDuProjet: (donnees: HorsDesignation<ValeurJson>) => void;
}

/** La classe coop de chacun, le siège qui le joue et ce qu'il touche. */
export const gestes = {
  poserLeContenuDuProjet: { classe: 'hôte' },
} as const satisfies GestesDe<ActionsDuContenuDuProjet>;

export function creerActionsDuContenuDuProjet(get: Get, set: Set) {
  return {
    poserLeContenuDuProjet: (donnees) => {
      const format = get().formatDuContenu;
      if (format === null) {
        refuserGesteDuSiege(get, set, { motif: 'sansFormat' });
        return;
      }
      set({ contenuDuProjet: { format, donnees: JSON.parse(JSON.stringify(donnees)) as ValeurJson } });
    },
  } satisfies FabriqueDuNoyau;
}
