/** Le rond au coin de l'écran, qui ouvre le menu de la partie. MyEdO/game#7160 */
import { COMMANDES } from './commandes';
import type { DessinsDeLHote } from './elements';
import { esc, gesteEnRond, rond, type GesteEnRond } from './kit';

/** Le geste local qui ouvre le menu de la partie, que la page écoute. */
export const OUVRIR_LE_MENU = 'menu';

/** Le rond du menu, son icône peinte ; à sa gauche, les `pages` que l'écran ouvre. */
export function rondDuMenu(d: Pick<DessinsDeLHote, 'icone' | 'objet'>, pages: readonly GesteEnRond[] = []): string {
  const { icone, nom } = COMMANDES.menu, peint = d.objet?.(icone);
  return `<div class="coin-de-partie">${pages.map((g) => gesteEnRond(g)).join('')}${rond(peint ? { svg: peint } : d.icone(icone), esc(nom), `data-geste="${OUVRIR_LE_MENU}"`)}</div>`;
}
