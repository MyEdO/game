/** L'emplacement automatique de Grisefosse, par le stockage de l'hôte. MyEdO/game#5306 */
import { stockageWeb } from '../../../src/hote/stockageWeb';
import { reprendreLaPartie, type PartieDuRoguelite } from './jeu';
import {
  AUTO_SLOT, cleDEmplacement, ecrireLaSauvegarde, JEU_DU_ROGUELITE, lireLaSauvegarde, mettreAuFormatCourant, retirerLaSauvegarde,
  sauvegarderLaPartieDuRoguelite,
} from './noyau';

/** Le stockage de l'hôte, où vivent l'emplacement et les préférences du joueur. */
export const stockage = () => stockageWeb('localStorage');
/** @internal */
export const CLE_DE_LA_SAUVEGARDE = cleDEmplacement(JEU_DU_ROGUELITE, AUTO_SLOT);

export function sauver(e: PartieDuRoguelite): boolean {
  const save = sauvegarderLaPartieDuRoguelite(e.session, new Date().toISOString());
  return ecrireLaSauvegarde(stockage(), JEU_DU_ROGUELITE, AUTO_SLOT, save);
}

/** Fait passer au format courant la partie d'une version précédente, avant de la charger ; `null` sans elle. MyEdO/game#7875 */
export const mettreAJour = (): Promise<void> | null => mettreAuFormatCourant(stockage(), JEU_DU_ROGUELITE);

export function charger(): PartieDuRoguelite | null {
  const save = lireLaSauvegarde(stockage(), JEU_DU_ROGUELITE, AUTO_SLOT);
  return save?.data.contenuDuProjet ? reprendreLaPartie(save) : null;
}

export function effacer(): void { retirerLaSauvegarde(stockage(), JEU_DU_ROGUELITE, AUTO_SLOT); }
