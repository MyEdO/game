/**
 * LE CHOIX DE LA CADENCE DE COMBAT DANS LES PIONS (#5209) : la préférence `combat-cadence` (manuel, rapide, auto), seule
 * parmi les préférences des réglages (`zonesDesReglages`), dessinée par les éléments communs (`dessinerLesElements`) et
 * jouée par le geste des réglages (`jouerUnReglage`). Un seul code pour le menu de l'écran de combat en source vivante (`ecranDeCombat.ts`)
 * et la page d'un projet, qui la montre hors combat. Aucune règle n'y entre.
 */
import { jouerUnReglage, zonesDesReglages } from '../../src/hote/reglages';
import type { PartieReglee } from '../../src/hote/reglesMaison';
import type { Stockage } from '../../src/lib/stockage';
import { dessinerLesElements, jeuDuClic, type DessinsDeLHote } from '../kit/elements';

/** L'id du choix de la cadence de combat parmi les préférences des réglages (`zonesDesReglages`). */
const CHOIX_DE_LA_CADENCE = 'preference/combat-cadence';

const choixDeCadence = () => zonesDesReglages(null, {}, null)['reglages.preferences'].filter((e) => e.id === CHOIX_DE_LA_CADENCE);

/** Seul le mode automatique se pilote comme la lecture d’un combat enregistré. */
export function combatAutomatique(): boolean {
  return choixDeCadence().some((e) => e.type === 'choix' && e.valeurs.some((v) => v.presse && v.id === `${CHOIX_DE_LA_CADENCE}/auto`));
}

/** Le choix de la cadence de combat, sa valeur tenue pressée, dessiné par `dessins`. Les préférences ne dépendent ni
 *  du stockage ni de la partie : aucun n'est lu, et le témoin des règles maison retirées reste à ses réglages. */
export const dessinerLaCadence = (dessins: DessinsDeLHote): string =>
  dessinerLesElements(choixDeCadence(), dessins);

/**
 * Branche sur `place`, où `dessinerLaCadence` a dessiné le choix, le clic de chacune de ses valeurs : le clic ne remonte
 * pas aux éléments qui l'entourent, et `jouer` reçoit le réglage à jouer, qui persiste la cadence dans `stockage` et
 * rend la reprise de la rencontre ouverte de `partie` (`jouerUnReglage`) ; `partie` vaut `null` hors rencontre, où la
 * reprise rendue est `null`.
 */
export function brancherLaCadence<R>(
  place: HTMLElement,
  stockage: Stockage | null,
  partie: (PartieReglee & { reprendreLaCadence: () => R }) | null,
  jouer: (regler: () => R | null) => void,
): void {
  place.addEventListener('click', (ev) => {
    ev.stopPropagation();
    const jeu = jeuDuClic(ev.target);
    if (!jeu || !('type' in jeu)) return;
    ev.preventDefault();
    jouer(() => jouerUnReglage(stockage, {}, jeu, partie).reprise);
  });
}
