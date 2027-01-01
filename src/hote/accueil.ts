/**
 * L'ACCUEIL d'un hôte (#3009) : ses entrées en zone, avant toute partie.
 */
import { t, type MsgKey } from '../i18n';
import type { IconId, IdDeCouche } from '../noyau/index';
import type { Stockage } from '../lib/stockage';
import { composerLeJeu } from './catalogue';
import { bouton, entite, instantDeJeu, ligne, type Bouton, type Entite, type EntreeDeLAccueil } from './elements';
import { AUTO_SLOT, SAVE_SLOTS, lireLaSauvegarde, type JeuQuiRelitSesSauvegardes } from './sauvegardes';

/**
 * La zone de l'accueil, que la méthode `accueil` rend.
 */
export interface ZonesDeLAccueil {
  /**
   * « Jouer », « Reprendre », « Jouer en ligne », « Combat », « Atelier », « Éditeur » et « Compendium », dont le `jeu` `{ accueil }`
   * nomme l'entrée que l'hôte suit (`EntreeDeLAccueil`), puis « Options », dont le `jeu` `{ reglages: true }` ouvre le
   * panneau des réglages, chacun avec son dessin (`icone`). « Reprendre » est refusé quand aucun emplacement du stockage ne porte de sauvegarde.
   * Les outils (« Combat », « Atelier », « Éditeur », « Compendium », « Options ») le disent par leur `place` `outils`.
   */
  'accueil.gestes': Bouton[];
}

/** Le titre d'un jeu à son écran titre : son sur-titre, son nom, sa campagne, les couches du paysage de son décor (le bois du kit sans elles). */
export interface TitreDuJeu { sur: string; nom: string; campagne: string; decor?: IdDeCouche[] }

/** Les zones de l'écran titre, que le kit monte devant les entrées de l'accueil (`GABARITS.accueil`). */
export interface ZonesDeLEcranTitre {
  /** le jeu en entité, nommée de son nom : son sur-titre (`sur`) et sa campagne (`campagne`) en lignes, son `decor` en paysage. */
  'accueil.titre': Entite[];
  /** « Continuer », quand un emplacement du stockage porte une sauvegarde : son `jeu` `{ charger }` porte l'emplacement
   *  de la plus récente, sa `page` l'instant de jeu de celle-ci (`instantDeJeu`). */
  'accueil.reprise': Bouton[];
}

const LIBELLES = {
  jouer: 'ecran.accueil.jouer',
  observer: 'ecran.accueil.observer',
  visiter: 'ecran.accueil.visiter',
  reprendre: 'ecran.accueil.reprendre',
  salon: 'coop.title.local',
  combat: 'ecran.accueil.combat',
  atelier: 'ecran.accueil.atelier',
  editeur: 'ecran.accueil.editeur',
  compendium: 'ecran.accueil.compendium',
} as const satisfies Record<EntreeDeLAccueil, MsgKey>;

/** Le dessin de chaque entrée, celui d'« Options » et celui de « Continuer » (`src/data/schemas/icons`). */
export const ICONES_DE_L_ACCUEIL = {
  jouer: 'navigation/nouvelle-partie',
  observer: 'expedition/cartographie',
  visiter: 'interface/oeil',
  reprendre: 'navigation/charger',
  salon: 'navigation/en-ligne',
  combat: 'navigation/scenarios-de-test',
  atelier: 'navigation/atelier',
  editeur: 'navigation/editeur',
  compendium: 'navigation/compendium',
  reglages: 'interface/reglages',
  continuer: 'voyage/a-pied',
} as const satisfies Record<EntreeDeLAccueil | 'reglages' | 'continuer', IconId>;

/** Les entrées que l'accueil range parmi ses outils. */
const OUTILS: ReadonlySet<EntreeDeLAccueil> = new Set(['combat', 'atelier', 'editeur', 'compendium']);

/** Les zones de l'écran titre du jeu `jeu`, à son titre `titre`, sur les sauvegardes de `stockage`. */
export function zonesDeLEcranTitre(stockage: Stockage | null, jeu: JeuQuiRelitSesSauvegardes, titre: TitreDuJeu): ZonesDeLEcranTitre {
  const [recente] = [AUTO_SLOT, ...SAVE_SLOTS].flatMap((slot) => { const save = lireLaSauvegarde(stockage, jeu, slot); return save ? [{ slot, save }] : []; })
    .sort((a, b) => b.save.savedAt.localeCompare(a.save.savedAt));
  return {
    'accueil.titre': [entite('titre', titre.nom, [ligne('sur', titre.sur), ligne('campagne', titre.campagne), ...(titre.decor ? [{ type: 'paysage' as const, id: 'decor', paysage: titre.decor }] : [])])],
    'accueil.reprise': recente ? [{
      ...bouton('continuer', t('ecran.accueil.continuer'), { charger: recente.slot }), icone: ICONES_DE_L_ACCUEIL.continuer,
      page: instantDeJeu('reprise', recente.save.sceneLabel, recente.save.gameTime, composerLeJeu(jeu.composition)),
    }] : [],
  };
}

/** Les entrées d'un accueil qui n'en choisit pas : « Observer le monde » et « Visiter en 3D » ne sont qu'aux jeux de campagne. MyEdO/game#7541, #7254 */
const ENTREES = (Object.keys(LIBELLES) as EntreeDeLAccueil[]).filter((e) => e !== 'observer' && e !== 'visiter');

/** La zone de l'accueil sur `stockage`, ses `entrees`, que « Reprendre » lit aux sauvegardes du jeu `jeu`. */
export function zonesDeLAccueil(stockage: Stockage | null, jeu: JeuQuiRelitSesSauvegardes, entrees: readonly EntreeDeLAccueil[] = ENTREES): ZonesDeLAccueil {
  const aReprendre = [AUTO_SLOT, ...SAVE_SLOTS].some((slot) => lireLaSauvegarde(stockage, jeu, slot) !== null);
  const refus: Partial<Record<EntreeDeLAccueil, string>> = aReprendre ? {} : { reprendre: t('ecran.accueil.reprendre.aucune') };
  return {
    'accueil.gestes': [
      ...entrees.map((entree): Bouton => ({ type: 'bouton', id: entree, libelle: t(LIBELLES[entree]), jeu: { accueil: entree }, presse: false, focus: false, detail: null, touche: null, refus: refus[entree] ?? null, icone: ICONES_DE_L_ACCUEIL[entree], ...(OUTILS.has(entree) ? { place: 'outils' as const } : {}) })),
      { type: 'bouton', id: 'reglages', libelle: t('ecran.partie.reglages'), jeu: { reglages: true }, presse: false, focus: false, detail: null, touche: null, refus: null, icone: ICONES_DE_L_ACCUEIL.reglages, place: 'outils' },
    ],
  };
}
