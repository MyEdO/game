/**
 * Le rejeu d'un combat du roguelite, joué par l'écran des pions (`hotes/pions/rejeu.ts`) : le roguelite lui donne la
 * scène `#combat` de sa page, l'habillage de la destination (`./habillage`), ses pictogrammes, ses libellés d'État et de
 * sort, et son glossaire.
 */
import { refLabel, texteDeLEtat, type IssueDuCombat } from '../noyau';
import { ouvrirLeRejeu as ouvrirLeRejeuDesPions } from '../../../../hotes/pions/rejeu';
import { gloserDans } from './bulles';
import { icone } from './pieces';
import { habillageDe } from './habillage';

/** Ouvre le rejeu de `issue`, habillé de la destination `destination` ; `suite` dit ce que l'issue laisse (le butin),
 *  sous sa bannière ; `fin` rend la main. */
export const ouvrirLeRejeu = (issue: IssueDuCombat, suite: string, fin: () => void, destination: string) =>
  ouvrirLeRejeuDesPions(document.querySelector<HTMLElement>('#combat')!, {
    issue, suite, fin, habillage: habillageDe(destination),
    icones: { combat: icone('action/attaquer'), journal: icone('navigation/compendium') },
    libelleDEtat: texteDeLEtat, nomDeSort: (id) => refLabel('spells', { id }), gloser: gloserDans,
  });
