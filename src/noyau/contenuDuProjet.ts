/** LE CONTENU DU PROJET (`EtatDeJeu.contenuDuProjet`) : son seul écrivain, au format que le jeu déclare. MyEdO/game#5300 */
import { t } from '../i18n';
import type { Get, Set } from './flowTypes';
import type { FabriqueDuNoyau } from './machinerieDuNoyau';
import type { ValeurJson } from './etat';
import { refuserGesteDuSiege } from './refusVisible';

export function creerActionsDuContenuDuProjet(get: Get, set: Set) {
  return {
    poserLeContenuDuProjet: (donnees) => {
      const format = get().formatDuContenu;
      if (format === null) {
        refuserGesteDuSiege(get, set, t('contenuDuProjet.sansFormat'));
        return;
      }
      set({ contenuDuProjet: { format, donnees: JSON.parse(JSON.stringify(donnees)) as ValeurJson } });
    },
  } satisfies FabriqueDuNoyau;
}
