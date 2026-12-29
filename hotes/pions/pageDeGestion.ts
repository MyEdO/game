/** La page de gestion d'une compagnie, son panneau et la place du combat. MyEdO/game#5236 */
import { zonesDeLAccueil, zonesDeLEcranTitre, type TitreDuJeu } from '../../src/hote/accueil';
import type { Appel, EntreeDeLAccueil, Jeu } from '../../src/hote/elements';
import { zonesDeLaPartie, zonesDuMenuDeLaPartie } from '../../src/hote/groupe';
import { zonesDesSauvegardes, type JeuQuiRelitSesSauvegardes } from '../../src/hote/sauvegardes';
import type { Stockage } from '../../src/lib/stockage';
import { brancherLesElements, type DessinsDeLHote } from '../kit/elements';
import { OUVRIR_LE_MENU } from '../kit/ouverture';
import { combatOuvert, fermerLeCombat } from './ecranDeCombat';
import { afficher } from './pageDeGestion/dessin';
import { cliquerAuxOptions, cliquerSurLaVue, jouerSurLaPage } from './pageDeGestion/gestes';
import { ouvrirLaGestion, poserLaPause, type Gestion } from './pageDeGestion/tenue';
import type { Vue } from './pageDeGestion/vue';
import { installerLaPage } from './page';
import { menuDeLaPage } from './pause';

/** La vue des sauvegardes du jeu `jeu` sur `stockage`, la partie `etat` ouverte (`null` : depuis l'accueil, sans partie) :
 *  ses emplacements, et l'instant de la partie à son cartouche. */
export const vueDesSauvegardes = (stockage: Stockage | null, jeu: JeuQuiRelitSesSauvegardes, etat: (Parameters<typeof zonesDeLaPartie>[0] & NonNullable<Parameters<typeof zonesDesSauvegardes>[2]>) | null) =>
  ({ type: 'sauvegardes' as const, zones: { ...zonesDesSauvegardes(stockage, jeu, etat), 'partie.menu': etat ? zonesDeLaPartie(etat, null, [])['partie.menu'] : [] } });

/** La vue de l'accueil du jeu `jeu` sur `stockage`, à son titre `titre` : l'écran titre, « Continuer » sur sa sauvegarde
 *  la plus récente, les entrées que la page sert (« Jouer », les sauvegardes de la partie) et les options, que la page
 *  ouvre elle-même, celles d'un jeu qui se joue `enScene`. */
export const vueDeLAccueil = (stockage: Stockage | null, jeu: JeuQuiRelitSesSauvegardes, titre: TitreDuJeu, entrees: readonly EntreeDeLAccueil[] = ['jouer'], enScene = false) => ({
  type: 'accueil' as const, menu: menuDeLaPage(stockage, jeu, null, () => false, [], enScene ? null : undefined),
  zones: {
    ...zonesDeLEcranTitre(stockage, jeu, titre),
    ...zonesDeLAccueil(stockage, jeu, entrees),
    'partie.gestes': zonesDuMenuDeLaPartie()['partie.gestes'].filter((b) => 'sauvegardes' in b.jeu),
  },
});

/** Échap ferme le combat, la pause, puis le premier panneau que la page montre. */
function echapper(g: Gestion, ev: KeyboardEvent): void {
  if (ev.key !== 'Escape' || !g.racine.isConnected) return;
  if (combatOuvert()) return fermerLeCombat();
  if (!g.pause.hidden) return void (ev.preventDefault(), poserLaPause(g, false));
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
    if (geste && !geste.disabled) poserLaPause(g, geste.dataset.geste === OUVRIR_LE_MENU);
  });
  document.addEventListener('keydown', (ev) => echapper(g, ev), { signal: vie });
  vie.addEventListener('abort', () => g.taille?.disconnect(), { once: true });
  g.vue.addEventListener('click', (ev) => cliquerSurLaVue(g, ev));
  racine.addEventListener('click', (ev) => cliquerAuxOptions(g, ev));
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
