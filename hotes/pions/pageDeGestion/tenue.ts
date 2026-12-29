/** Ce que la page de gestion tient d'une vue à l'autre, et le menu de la partie qui la voile. */
import type { TenueAuCommerce } from '../../../src/hote/commerce';
import type { Appel, Jeu } from '../../../src/hote/elements';
import type { TenueDeLaCarte } from '../../kit/carteDuMonde';
import type { TenueDeLaCompagnie } from '../../kit/compagnie';
import type { TenueDuCompendium } from '../../kit/compendium';
import type { RepitEnVue } from '../../kit/decision';
import { ajusterLaScene } from '../../kit/ecran';
import type { DessinsDeLHote } from '../../kit/elements';
import type { VoletDuLieu } from '../../kit/lieuOuvert';
import type { TenueDeLaNuit } from '../../kit/nuit';
import { decorPose, poserLesCouches } from '../../kit/pose';
import type { installerLaPage } from '../page';
import { poserLeMenu, repriseDuMenu, type Menu, type OptionsTenues } from '../pause';
import { ouvrirLaPauseDeScene, type PageDeLaPause } from '../pauseDeScene';
import type { NouvelleDuCarnet } from './nouvelles';
import type { PageDuLieu, Panneau, Vue, ZonesDuPanneau } from './vue';

/** Le commerce montré. */
export interface Negoce {
  vue: Panneau;
  auQuai: boolean;
  tenue: TenueAuCommerce;
  /** L'étal dont un jet décide. */
  etal?: ZonesDuPanneau;
  /** Les gestes à retenir avant de les jouer. */
  aRetenir: ReadonlySet<string>;
  /** Ce que le prochain dessin amène en vue sur une colonne. */
  montrer?: string;
}

export interface Gestion {
  readonly racine: HTMLElement;
  readonly vue: HTMLElement;
  /** Le menu de la partie, posé sur la vue qu'il voile. */
  readonly pause: HTMLElement;
  readonly combat: HTMLElement;
  readonly dessins: DessinsDeLHote;
  readonly poserLaVue: ReturnType<typeof installerLaPage>;
  readonly taille: ResizeObserver | null;
  montree?: Vue;
  menu?: Menu;
  /** Les options, que le menu ouvre sur la vue et que leur croix referme. */
  options?: OptionsTenues;
  /** La pause d'un jeu en scène. */
  enScene?: ReturnType<typeof ouvrirLaPauseDeScene>;
  /** Ce qui joue un geste de la page, et un réglage pressé dans ses options. */
  jouer?: (jeu: Jeu) => void;
  regler: (reglage: Appel) => void;
  negoce?: Negoce;
  /** La page du lieu ouverte, et ce qu'on y tient : elle se retrouve telle quelle après un jet. MyEdO/game#7672 */
  pageDuLieu?: { nom: PageDuLieu; tenue: TenueAuCommerce };
  escale?: Panneau;
  bord: { postes: boolean; membre: string; station: boolean };
  /** La disposition du dernier trajet, bord, nuit ou bataille dessiné, dont l'écran garde son défilement. */
  trajetMontre: string;
  /** Le décor du dernier lieu dessiné, que garde un Test ou un choix qui s'y ouvre. */
  decorDuLieu?: () => string;
  /** La Scène de la bataille de masse dont on règle les postes, ou son facteur à choisir. */
  scene: string;
  /** La carte du monde ouverte : sa vue, ce que l'on y a choisi. */
  surLeMonde?: { vue: Panneau; tenue: Pick<TenueDeLaCarte, 'choisi' | 'moyen' | 'classe'> };
  /** La table de jeu ouverte à la taverne et celui qui y joue. */
  tableDeJeu: TenueDeLaNuit;
  selection: { membre?: string; service?: string };
  /** Ce que la compagnie à composer tient ouvert. */
  salle: TenueDeLaCompagnie;
  /** L'interlude montré, que la fenêtre d'un jet ou d'une décision garde derrière elle. */
  repit?: RepitEnVue;
  /** La fiche montrée, sa section pressée, la chose qui y est ouverte et l'élément que tient pressé le dossier qu'elle montre. */
  fiche?: { vue: Vue; porteur: string; pressee: string; ouverte: string | undefined; presseeAuDossier: string };
  /** Le parcours montré, son étape ouverte et l'élément pressé. */
  parcours?: { vue: Vue; etape: string; pressee: string; tire: string };
  /** Le carnet d'enquête, que sa pastille ouvre et sa croix ferme, et l'affaire qu'il tient ouverte. */
  readonly carnet: { ouvert: boolean; pressee: string };
  /** Le tableau d'annonces ouvert en page du carnet : l'id de son service et l'annonce qu'il tient ouverte. MyEdO/game#7025 */
  tableau?: { service: string; pressee: string };
  /** Ce que montre le panneau de l'écran du lieu. */
  volet: VoletDuLieu;
  /** Le lieu et le volet au dernier dessin, dont le panneau garde son défilement. MyEdO/game#7392 */
  panneauDuLieu: string;
  /** Les nouvelles du carnet déjà dites, à leur clé, et celles que dit l'écran du lieu montré. */
  dites?: ReadonlySet<string>;
  neuves: NouvelleDuCarnet[];
  /** Le Compendium montré, ce que la page en tient, l'entrée lue et ce que la liste montre. */
  codex?: { vue: Vue; tenue: TenueDuCompendium; lue: string; liste: string };
}

/** Pose sur `racine` les couches de la page ; rien n'y est encore montré. */
export const ouvrirLaGestion = (racine: HTMLElement, dessins: DessinsDeLHote, poserLaVue: Gestion['poserLaVue']): Gestion => ({
  racine, dessins, poserLaVue,
  ...poserLesCouches(racine, { vue: { classes: 'vue' }, pause: { classes: 'pause', cachee: true }, combat: { classes: 'combat', cachee: true } }),
  taille: typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => ajusterLaScene(720)),
  regler: () => undefined,
  bord: { postes: false, membre: '', station: false },
  trajetMontre: '', scene: '', tableDeJeu: {}, selection: {}, salle: {},
  carnet: { ouvert: false, pressee: '' }, volet: 'surPlace', panneauDuLieu: '', neuves: [],
});

/** Pose la pause d'un jeu en scène à sa page `page`, ou, `null`, la retire. */
export const poserLaPauseDeScene = (g: Gestion, page: PageDeLaPause | null): void => {
  g.enScene?.clore();
  g.enScene = undefined;
  g.pause.hidden = !page;
  if (page) g.enScene = ouvrirLaPauseDeScene(g.pause, page, { menu: () => g.menu!.enScene!, dessins: g.dessins, regler: (r) => g.regler(r), fermer: () => poserLaPauseDeScene(g, null) });
};

export const poserLaPause = (g: Gestion, ouverte: boolean): void => {
  if (g.enScene || (ouverte && g.menu?.enScene)) return poserLaPauseDeScene(g, ouverte && g.menu?.enScene ? 'menu' : null);
  g.pause.hidden = !ouverte || !g.menu;
  if (g.pause.hidden || !g.menu) return g.pause.replaceChildren();
  poserLeMenu(g.pause, g.menu, g.dessins);
  g.taille?.observe(g.pause.querySelector('.ecran-plein')!);
  g.poserLaVue(g.pause, 720);
  repriseDuMenu(g.pause)?.focus();
};

export const retenirLeDecor = (g: Gestion): void => { [g.decorDuLieu, g.repit] = [decorPose(g.vue), undefined]; };
