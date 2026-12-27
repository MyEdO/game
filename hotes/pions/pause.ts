/**
 * LA PAUSE D'UNE PARTIE DANS LES PIONS (MyEdO/game#7160) : le menu de la partie (`monterLeGabarit('menu')`) et les options
 * qu'il ouvre (`monterLeGabarit('options')`), sur les zones de l'hôte. Un seul code pour la page de gestion
 * (`pageDeGestion.ts`) et l'écran de combat (`ecranDeCombat.ts`). Aucune règle n'y entre.
 */
import { t } from '../../src/i18n';
import type { Jeu } from '../../src/hote/elements';
import { zonesDeLaPartie, zonesDuMenuDeLaPartie } from '../../src/hote/groupe';
import { reglagesEnScene, zonesDeLaPageDesReglages, zonesDesReglages } from '../../src/hote/reglages';
import { reglesDuStockage } from '../../src/hote/reglesMaison';
import { zonesDeLaPause, type JeuQuiRelitSesSauvegardes } from '../../src/hote/sauvegardes';
import type { Stockage } from '../../src/lib/stockage';
import type { DessinsDeLHote, GesteDePage } from '../kit/elements';
import { monterLeGabarit } from '../kit/gabarits';
import { CHOISIR_LE_THEME, choisirLeTheme, reglageDuTheme } from './page';
import { entreeDuSignalement, SIGNALER } from './signalement';
import { feuilletDuClic, pageDuClic, repartirLesRegles } from '../kit/options';
import type { MenuEnScene, PartieEnPause } from './pauseDeScene';

/** Le menu de la partie d'une vue : ses zones (`monterLeGabarit('menu')`), la sauvegarde que dit la pause lue à son ouverture, les gestes de la page qu'il offre après
 *  ceux de la partie, et les zones des options qu'il ouvre (`monterLeGabarit('options')`), composées à leur ouverture ; `enScene` :
 *  d'un jeu qui se joue en scène, ce que montre sa pause à leur place (`ouvrirLaPauseDeScene`). */
export type Menu = { enScene: MenuEnScene | null; zones: Parameters<typeof monterLeGabarit<'menu'>>[1]; raccourcis: GesteDePage[]; reglages: Parameters<typeof monterLeGabarit<'options'>>[1] };

/** Le menu de la partie `etat` du jeu `jeu` sur `stockage` : les options, que la page ouvre elle-même, et les gestes de
 *  la partie que son projet sert (`sert`), puis ses `raccourcis`. `etat` vaut `null` sans partie à lire (un combat
 *  rejoué), `jeu` là où aucune sauvegarde ne se lit. `enScene` : d'un jeu en scène, ce que sa partie dit à son menu, `null` sans partie. */
export function menuDeLaPage(stockage: Stockage | null, jeu: JeuQuiRelitSesSauvegardes | null, etat: (Parameters<typeof zonesDeLaPartie>[0] & NonNullable<Parameters<typeof zonesDesReglages>[2]>) | null, sert: (jeu: Jeu) => boolean, raccourcis: GesteDePage[] = [], enScene?: PartieEnPause | null): Menu {
  const partie = etat ? zonesDeLaPartie(etat, null, []) : zonesDuMenuDeLaPartie();
  return {
    zones: { 'partie.menu': partie['partie.menu'], 'partie.gestes': partie['partie.gestes'].filter((b) => 'reglages' in b.jeu || sert(b.jeu)), get 'partie.pause'() { return zonesDeLaPause(stockage, jeu)['partie.pause']; } }, raccourcis,
    enScene: enScene === undefined ? null : { partie: enScene, raccourcis, reglages: () => reglagesEnScene(stockage, reglesDuStockage(stockage), etat, enScene?.reglesDuJeu ?? jeu?.composition.regles ?? {}) },
    get reglages() { return { ...zonesDesReglages(stockage, reglesDuStockage(stockage), etat), ...zonesDeLaPageDesReglages() }; },
  };
}

/** Le geste local qui referme le menu de la partie, que la page écoute. */
export const REPRENDRE = 'reprendre';

/** Un geste local du menu qui le referme : il reprend, ou ouvre le signalement sur la page. */
export const refermeLeMenu = (geste: string | undefined): boolean => geste === REPRENDRE || geste === SIGNALER;

/** Pose dans `place` le menu de la partie `menu`, son geste qui reprend (`REPRENDRE`) en focus. */
export function poserLeMenu(place: HTMLElement, menu: Menu, dessins: DessinsDeLHote): void {
  place.innerHTML = monterLeGabarit('menu', menu.zones, dessins, {
    geste: { id: REPRENDRE, libelle: t('ecran.partie.reprendre'), refus: null, icone: 'interface/jouer' }, raccourcis: menu.raccourcis,
    aide: entreeDuSignalement(),
  });
}

/** Le geste qui reprend, dans le menu posé sous `place`, où porter le focus une fois sa scène posée à l'écran. */
export const repriseDuMenu = (place: ParentNode): HTMLElement | null => place.querySelector<HTMLElement>(`[data-piece="entrees"] [data-geste="${REPRENDRE}"]`);

/** Ce que la page tient des options ouvertes : le domaine du registre ouvert (l'id de son premier feuillet), et le rang
 *  de la première règle de chaque page tournée, la montrée en dernier. */
export interface OptionsTenues { domaine?: string; rangs: number[] }

/** Ce qui se règle au clavier sous l'élément d'id `id`. */
const prises = (place: ParentNode, id: string) =>
  [...[...place.querySelectorAll<HTMLElement>('[data-id]')].find((e) => e.dataset.id === id)?.querySelectorAll<HTMLElement>(':is(button, input):enabled') ?? []];

/** Pose dans `place` les options du menu `menu`, telles que la page les tient (`tenues`), leur scène ajustée à l'écran
 *  (`ajuster`) puis leurs règles réparties (`repartirLesRegles`) ; le réglage que tenait le clavier le garde. */
export function poserLesOptions(place: HTMLElement, menu: Menu, tenues: OptionsTenues, dessins: DessinsDeLHote, ajuster: () => void): void {
  const tenu = document.activeElement;
  const id = tenu instanceof HTMLElement && place.contains(tenu) ? tenu.parentElement?.closest<HTMLElement>('[data-id]')?.dataset.id : undefined;
  const rang = id === undefined ? -1 : prises(place, id).indexOf(tenu as HTMLElement);
  place.innerHTML = monterLeGabarit('options', menu.reglages, dessins, { pressee: tenues.domaine, rang: tenues.rangs[tenues.rangs.length - 1], page: reglageDuTheme() });
  ajuster();
  repartirLesRegles(place);
  if (id !== undefined) {
    const apres = prises(place, id);
    (apres[rang] ?? apres[0])?.focus({ preventScroll: true });
  }
}

/** Ce qu'un clic change aux options tenues `tenues` : ce que la page en tient ensuite (un signet ouvre son domaine, un
 *  rond du pied tourne la page, un thème choisi se pose), ou `null`. */
export function clicAuxOptions(tenues: OptionsTenues, ev: MouseEvent): OptionsTenues | null {
  const domaine = feuilletDuClic(ev.target);
  if (domaine) return { domaine, rangs: [0] };
  const theme = (ev.target as Element).closest<HTMLElement>(`[data-a="${CHOISIR_LE_THEME}"]`)?.dataset.k;
  if (theme) {
    choisirLeTheme(theme);
    return tenues;
  }
  const page = pageDuClic(ev.target);
  if (page === 'avant') return { ...tenues, rangs: tenues.rangs.slice(0, -1) };
  return page === null ? null : { ...tenues, rangs: [...tenues.rangs, page] };
}
