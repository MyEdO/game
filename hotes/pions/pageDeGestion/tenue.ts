/** Ce que la page de gestion tient d'une vue à l'autre, et le menu de la partie qui la voile. */
import type { TenueAuCommerce } from '../../../src/hote/commerce';
import type { Appel, Jeu } from '../../../src/hote/elements';
import type { TenueDeLaCarte } from '../../kit/carteDuMonde';
import type { TenueDuCompendium } from '../../kit/compendiumDeScene';
import type { RepitEnVue } from '../../kit/decision';
import { ajusterLaScene } from '../../kit/ecran';
import type { DessinsDeLHote } from '../../kit/elements';
import type { VoletDuLieu } from '../../kit/lieuOuvert';
import type { TenueDeLaNuit } from '../../kit/nuit';
import { decorPose, poserLesCouches } from '../../kit/pose';
import type { installerLaPage } from '../page';
import { ouvrirLaPauseDeScene, type MenuEnScene, type PageDeLaPause } from '../pauseDeScene';
import type { NouvelleDuCarnet } from './nouvelles';
import type { Panneau, Vue, ZonesDuPanneau } from './vue';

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
  menu?: MenuEnScene;
  /** Le menu ouvert, ou ses options. */
  menuOuvert?: ReturnType<typeof ouvrirLaPauseDeScene>;
  /** Ce qui joue un geste de la page, et un réglage pressé dans ses options. */
  jouer?: (jeu: Jeu) => void;
  regler: (reglage: Appel) => void;
  negoce?: Negoce;
  /** La page du lieu ouverte, et ce qu'on y tient : elle se retrouve telle quelle après un jet. MyEdO/game#7672 */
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
  /** Le Compendium montré, ce que la page en tient et l'entrée lue. */
  codex?: { vue: Vue; tenue: TenueDuCompendium; lue: string };
}

/** Pose sur `racine` les couches de la page ; rien n'y est encore montré. */
export const ouvrirLaGestion = (racine: HTMLElement, dessins: DessinsDeLHote, poserLaVue: Gestion['poserLaVue']): Gestion => ({
  racine, dessins, poserLaVue,
  ...poserLesCouches(racine, { vue: { classes: 'vue' }, pause: { classes: 'pause', cachee: true }, combat: { classes: 'combat', cachee: true } }),
  taille: typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => ajusterLaScene(720)),
  regler: () => undefined,
  bord: { postes: false, membre: '', station: false },
  trajetMontre: '', scene: '', tableDeJeu: {}, selection: {},
  carnet: { ouvert: false, pressee: '' }, volet: 'surPlace', panneauDuLieu: '', neuves: [],
});

/** Ouvre le menu de la partie à sa page `page`, ou, `null`, le referme. */
export const poserLaPause = (g: Gestion, page: PageDeLaPause | null): void => {
  g.menuOuvert?.clore();
  g.menuOuvert = undefined;
  g.pause.hidden = !page || !g.menu;
  if (page && g.menu) g.menuOuvert = ouvrirLaPauseDeScene(g.pause, page, { menu: () => g.menu!, dessins: g.dessins, regler: (r) => g.regler(r), fermer: () => poserLaPause(g, null) });
};

export const retenirLeDecor = (g: Gestion): void => { [g.decorDuLieu, g.repit] = [decorPose(g.vue), undefined]; };
