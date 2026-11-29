/** LE CONTENU DU PROJET (`EtatDeJeu.contenuDuProjet`) : son seul écrivain, qui garde le format posé. MyEdO/game#5300 */
import { t } from '../i18n';
import type { Get, Set } from './flowTypes';
import type { FabriqueDuNoyau } from './machinerieDuNoyau';
import type { ContenuDuProjet, EtatDeJeu } from './etat';
import { refuserGesteDuSiege } from './refusVisible';

/** Le refus de poser `contenu` sur `etat` : un contenu d'un autre format y est déjà posé ; `null` s'il se pose. */
export function refusDuContenuDuProjet(etat: Pick<EtatDeJeu, 'contenuDuProjet'>, contenu: ContenuDuProjet): string | null {
  const pose = etat.contenuDuProjet;
  return pose && pose.format !== contenu.format ? t('contenuDuProjet.autreFormat', { format: pose.format }) : null;
}

export function creerActionsDuContenuDuProjet(get: Get, set: Set) {
  return {
    poserLeContenuDuProjet: (contenu) => {
      const refus = refusDuContenuDuProjet(get(), contenu);
      if (refus !== null) {
        refuserGesteDuSiege(get, set, refus);
        return;
      }
      set({ contenuDuProjet: JSON.parse(JSON.stringify(contenu)) as ContenuDuProjet });
    },
  } satisfies FabriqueDuNoyau;
}
