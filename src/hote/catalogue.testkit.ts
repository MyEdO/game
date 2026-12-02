/**
 * La remise de la bibliothèque de l'hôte (`src/hote/catalogue.ts`, #5081) pour les suites : une écriture confirmée du
 * Compendium (`confirmerLaTransaction`) la remplace, et `resetData` ne la remet pas.
 */
import { remplacerLaBibliotheque } from './catalogue';
import { BIBLIOTHEQUE } from '../data/_racines-vivantes.generated';
import { resetData } from '../data/overrides';
import type { Modifications } from '../data/schemas/catalogue/composition';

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

/** Le Groupe de fixture que modifient les suites de la composition d'un jeu (#5232). */
export const GROUPE_A_MODIFIER = 'groupe-a-modifier-de-la-composition';

/** La bibliothèque de l'hôte : `BIBLIOTHEQUE` et le Groupe de fixture `GROUPE_A_MODIFIER`, qu'une suite remet par
 *  `remettreLaBibliotheque`. */
export function poserLeGroupeAModifier(): void {
  remplacerLaBibliotheque({
    ...BIBLIOTHEQUE,
    'weaponGroups.json': [
      ...(BIBLIOTHEQUE['weaponGroups.json'] as readonly unknown[]),
      { id: GROUPE_A_MODIFIER, type: 'weaponGroups', label: 'Groupe à modifier', kind: 'inventory', source: { book: 'livre-de-base', page: 1 } },
    ],
  });
}

/** Les modifications qui renomment le Groupe de fixture en `label`, un objet neuf à chaque appel. */
export const renommerLeGroupe = (label: string): Modifications => ({ weaponGroups: { [GROUPE_A_MODIFIER]: { label } } });
