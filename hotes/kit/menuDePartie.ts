/** Menu de la partie au-dessus du jeu, fermé aussi par Échap. MyEdO/game#4411, #5236 */
import type { DessinsDeLHote } from './elements';
import { cadre, plaque, rond } from './kit';

export function menuDePartie(contenu: string, dessins: DessinsDeLHote): string {
  const ouvrir = rond(dessins.icone('interface/reglages'), 'Menu de la partie', 'popovertarget="menu-de-partie"');
  const retour = plaque('Reprendre', 'popovertarget="menu-de-partie" popovertargetaction="hide" autofocus', { armee: true });
  const choix = cadre(`<div class="choix-de-partie">${retour}${contenu}</div>`, { ruban: 'Menu de la partie', fond: 'bois' });
  return `<div class="coin-de-partie">${ouvrir}<div popover id="menu-de-partie" aria-label="Menu de la partie">${choix}</div></div>`;
}
