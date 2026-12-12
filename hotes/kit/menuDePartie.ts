/** Menu de la partie au-dessus du jeu, fermé aussi par Échap. MyEdO/game#4411, #5236 */
import type { DessinsDeLHote } from './elements';
import { cadre, plaque, rond } from './kit';

/** Dans un lieu, l’accès est rangé au fil des services, loin du bouton de fiche du visiteur. */
export const ACCES_AU_MENU_DU_LIEU = plaque('Menu de la partie', 'popovertarget="menu-de-partie"', { taille: 'petite' });

export function menuDePartie(contenu: string, dessins: Pick<DessinsDeLHote, 'icone'>, emplacement: 'coin' | 'lieu' | 'combat' = 'coin'): string {
  const id = emplacement === 'combat' ? 'menu-du-combat' : 'menu-de-partie';
  const retour = plaque('Reprendre', `popovertarget="${id}" popovertargetaction="hide" autofocus`, { armee: true });
  const choix = cadre(`<div class="choix-de-partie">${retour}${contenu}</div>`, { ruban: 'Menu de la partie', fond: 'bois' });
  const menu = `<div popover class="menu-de-partie" id="${id}" aria-label="Menu de la partie">${choix}</div>`;
  if (emplacement === 'lieu') return menu;
  const ouvrir = rond(dessins.icone('interface/reglages'), 'Menu de la partie', `popovertarget="${id}"`);
  return `<div class="coin-de-partie">${ouvrir}${menu}</div>`;
}
