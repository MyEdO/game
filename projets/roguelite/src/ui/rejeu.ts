/**
 * Le rejeu d'un combat du roguelite, joué par l'écran des pions (`hotes/pions/rejeu.ts`) : le roguelite lui donne la
 * scène `#combat` de sa page et l'habillage de la destination (`./habillage`).
 */
import type { IssueDuCombat } from '../noyau';
import { ouvrirLeRejeu as ouvrirLeRejeuDesPions } from '../../../../hotes/pions/rejeu';
import { habillageDe } from './habillage';

/** Ouvre le rejeu de `issue`, habillé de la destination `destination` ; `suite` dit ce que l'issue laisse (le butin),
 *  sous sa bannière ; `fin` rend la main. */
export const ouvrirLeRejeu = (issue: IssueDuCombat, suite: string, fin: () => void, destination: string) =>
  ouvrirLeRejeuDesPions(document.querySelector<HTMLElement>('#combat')!, {
    issue, suite, fin, habillage: habillageDe(destination),
  });
