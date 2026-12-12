/** Menu de la partie au-dessus du jeu, fermé aussi par Échap. MyEdO/game#4411, #5236 */
import type { DessinsDeLHote } from './elements';
import { cadre, plaque, rond } from './kit';

export function menuDePartie(contenu: string, dessins: Pick<DessinsDeLHote, 'icone'>, id: 'menu-de-partie' | 'menu-du-combat' = 'menu-de-partie'): string {
  const ouvrir = rond(dessins.icone('interface/reglages'), 'Menu de la partie', `popovertarget="${id}"`);
  const retour = plaque('Reprendre', `popovertarget="${id}" popovertargetaction="hide" autofocus`, { armee: true });
  const choix = cadre(`<div class="choix-de-partie">${retour}${contenu}</div>`, { ruban: 'Menu de la partie', fond: 'bois' });
  return `<div class="coin-de-partie">${ouvrir}<div popover class="menu-de-partie" id="${id}" aria-label="Menu de la partie">${choix}</div></div>`;
}
