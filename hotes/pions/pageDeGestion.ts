/** La page de gestion d'une compagnie, son panneau et la place du combat. MyEdO/game#5236 */
import { zonesDeLAccueil, zonesDeLEcranTitre, type TitreDuJeu } from '../../src/hote/accueil';
import type { Appel, EntreeDeLAccueil, Jeu } from '../../src/hote/elements';
import type { JeuQuiRelitSesSauvegardes } from '../../src/hote/sauvegardes';
import type { Stockage } from '../../src/lib/stockage';
import { brancherLesElements, type DessinsDeLHote } from '../kit/elements';
import { OUVRIR_LE_MENU } from '../kit/rondDuMenu';
import { combatOuvert } from './combatALEcran';
import { afficher } from './pageDeGestion/dessin';
import { cliquerSurLaVue, jouerSurLaPage } from './pageDeGestion/gestes';
import { ouvrirLaGestion, poserLaPause, type Gestion } from './pageDeGestion/tenue';
import type { Vue } from './pageDeGestion/vue';
import { installerLaPage } from './page';
import { menuDeLaPage } from './pauseDeScene';
import { presserDevant } from './touches';

/** La vue de l'accueil du jeu `jeu` sur `stockage`, à son titre `titre` : l'écran titre, « Continuer » sur sa sauvegarde
 *  la plus récente, les entrées que la page sert et les options, que la page ouvre elle-même. */
export const vueDeLAccueil = (stockage: Stockage | null, jeu: JeuQuiRelitSesSauvegardes, titre: TitreDuJeu, entrees: readonly EntreeDeLAccueil[] = ['jouer']) => ({
  type: 'accueil' as const, menu: menuDeLaPage(stockage, jeu, null, null),
  zones: { ...zonesDeLEcranTitre(stockage, jeu, titre), ...zonesDeLAccueil(stockage, jeu, entrees) },
});

/** Une touche joue le geste de l'écran en scène ; Échap ferme sinon le premier panneau que la page montre. */
function presser(g: Gestion, ev: KeyboardEvent): void {
  if (!g.racine.isConnected || g.racine.hidden || combatOuvert() || presserDevant(g.vue, ev)) return;
  if (ev.key !== 'Escape') return;
  if ((ev.target as Element).closest('input, textarea, select')) return;
  const visible = (motif: string) => [...g.racine.querySelectorAll<HTMLElement>(motif)].find((b) => !b.closest('[hidden]'));
  const fermer = visible('[data-a="fermer-panneau"], [data-piece="fermer"]') ?? visible('[data-geste="scene"]');
  if (!fermer) return;
  ev.preventDefault();
  fermer.click();
}

/** Une seule installation des gestes et des survols pour toutes les vues de la page, dont les écoutes finissent avec `vie`. */
export function monterLaGestion(racine: HTMLElement, dessins: DessinsDeLHote, vie: AbortSignal, poserLaVue = installerLaPage()) {
  const g = ouvrirLaGestion(racine, dessins, poserLaVue);
  // Le rond du coin ouvre le menu de la partie ; « Reprendre », son rond et Échap le referment, comme tout geste qui s'y joue.
  racine.addEventListener('click', (ev) => {
    if (combatOuvert()) return;
    const geste = (ev.target as Element).closest<HTMLButtonElement>(`[data-geste="${OUVRIR_LE_MENU}"], .pause :is([data-geste], [data-jeu])`);
    if (geste && !geste.disabled) poserLaPause(g, geste.dataset.geste === OUVRIR_LE_MENU ? 'menu' : null);
  });
  document.addEventListener('keydown', (ev) => presser(g, ev), { signal: vie });
  vie.addEventListener('abort', () => g.taille?.disconnect(), { once: true });
  g.vue.addEventListener('click', (ev) => cliquerSurLaVue(g, ev));
  return {
    combat: g.combat,
    afficher: (v: Vue, suite?: () => void): void => afficher(g, v, suite),
    /** `jouer` joue un geste de la partie ; `regler`, celui d'une page qui montre un menu de la partie, un geste des
     *  réglages (`jouerUnReglage`) pressé dans les options, que la page ouvre et ferme elle-même. */
    brancher: (jouer: (jeu: Jeu) => void, regler: (reglage: Appel) => void = jouer): void => {
      g.regler = regler;
      g.jouer = (jeu) => jouerSurLaPage(g, jeu, jouer);
      brancherLesElements(racine, g.jouer);
    },
  };
}
