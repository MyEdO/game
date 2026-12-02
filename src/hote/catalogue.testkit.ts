/**
 * La remise de la bibliothèque de l'hôte (`src/hote/catalogue.ts`, #5081) pour les suites : une écriture confirmée du
 * Compendium (`confirmerLaTransaction`) la remplace, et `resetData` ne la remet pas.
 */
import { remplacerLaBibliotheque } from './catalogue';
import { BIBLIOTHEQUE } from '../data/_racines-vivantes.generated';
import { resetData } from '../data/overrides';

/** La bibliothèque de l'hôte remise à `BIBLIOTHEQUE`. */
export function remettreLaBibliotheque(): void {
  remplacerLaBibliotheque(BIBLIOTHEQUE);
}

/** La base vivante et la bibliothèque de l'hôte remises au départ, après un test qui confirme une écriture du
 *  Compendium. */
export function remettreLaDonnee(): void {
  resetData();
  remettreLaBibliotheque();
}
