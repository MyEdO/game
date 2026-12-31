/**
 * LA CADENCE DE COMBAT DANS LES PIONS (#5209) : la préférence `combat-cadence` (manuel, rapide, auto), lue parmi les
 * préférences des réglages (`zonesDesReglages`). Aucune règle n'y entre.
 */
import { zonesDesReglages } from '../../src/hote/reglages';

/** L'id du choix de la cadence de combat parmi les préférences des réglages (`zonesDesReglages`). */
const CHOIX_DE_LA_CADENCE = 'preference/combat-cadence';

/** Seul le mode automatique se pilote comme la lecture d’un combat enregistré. */
export function combatAutomatique(): boolean {
  return zonesDesReglages(null, null, null)['reglages.preferences'].some((e) => e.id === CHOIX_DE_LA_CADENCE && e.type === 'choix' && e.valeurs.some((v) => v.presse && v.id === `${CHOIX_DE_LA_CADENCE}/auto`));
}
