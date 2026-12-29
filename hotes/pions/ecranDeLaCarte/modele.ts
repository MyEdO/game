/** Ce que montre l'écran de la carte du monde, et ce qu'il tient ouvert. */
import type { Consultation, Registre } from '../../kit/domaines';
import type { DessinDIcone, GesteEnRond } from '../../kit/kit';
import type { DessinsDeLaCarte, MondeAMontrer, VueDeLaCarte } from '../carte';
import type { RencontreAMarquer } from '../compagnies';

/** Un panneau du projet, ouvert par son rond : son id, son nom, le dessin de son rond et son contenu (HTML du kit) ;
 *  `aGauche` : il se tient à gauche de la carte, ouvert dès l'arrivée sur un grand écran, et la fiche qu'on y ouvre
 *  s'affiche au panneau de droite. MyEdO/game#7320 */
export interface PanneauDeLaCarte { id: string; nom: string; icone: DessinDIcone; contenu: string | Registre; aGauche?: true }

/** Ce que le projet montre sur l'écran de la carte : le cartouche (son nom, sa ligne, son étiquette, le dessin de son
 *  médaillon), le
 *  plan et ses dessins, les rencontres à marquer, ses panneaux, son appel du coin (`fermee` : il ne se presse pas) et ce
 *  qui l'avertit (`null` : rien),
 *  les cartes de son socle (`socle`, HTML du kit ; sans elles, chaque compagnie du plan),
 *  et les dessins des gestes de l'écran (`DessinDIcone` : `interface/fermer`, `interface/zoom-avant`,
 *  `interface/zoom-arriere`, et celui qui centre la vue). */
export interface EcranDeLaCarte {
  titre: { nom: string; sous: string; marque?: string; icone: DessinDIcone };
  monde: MondeAMontrer;
  motifs: DessinsDeLaCarte;
  rencontres: readonly RencontreAMarquer[];
  panneaux: readonly PanneauDeLaCarte[];
  /** L'appel du coin ; absent : la carte se regarde. */
  appel?: { libelle: string; attrs: string; icone: DessinDIcone; fermee: boolean };
  /** le geste qui quitte la carte, au bout des ronds ; absent : aucun. */
  sortie?: GesteEnRond;
  /** Le geste local (`data-geste`) hors du jeu, avant sa sortie. */
  aide?: GesteEnRond;
  /** les autres vues que la page offre de ce que la carte montre, à côté du zoom. */
  vues?: readonly GesteEnRond[];
  avertissement: string | null;
  /** Ce que veulent dire les signes du plan ; absent : rien n'en est dit. */
  legende?: string;
  /** Le geste du groupe vers le lieu montré, en tête de son panneau ; absent : aucun. MyEdO/game#7827 */
  partir?: (lieu: string) => string;
  socle?: string[];
  icones: { fermer: DessinDIcone; zoomAvant: DessinDIcone; zoomArriere: DessinDIcone; centrer: DessinDIcone };
}

/** Le choix du joueur : une compagnie, un lieu, ou un panneau du projet. */
export type Choix = { compagnie: string } | { lieu: string } | { panneau: string; fiche?: Consultation; filtre?: string } | null;

export interface CarteOuverte {
  readonly racine: HTMLElement;
  readonly fond: HTMLElement;
  readonly hud: HTMLElement;
  readonly modele: () => EcranDeLaCarte;
  /** Le modèle montré, relu à chaque redessin. */
  m: EcranDeLaCarte;
  vue: VueDeLaCarte;
  choix: Choix;
  /** Le panneau de gauche : ouvert, et ce que sa recherche filtre. */
  readonly gauche: { ouvert: boolean; filtre: string };
  /** Le dessin posé de chaque couche de la carte, et celui de ce qui se pose dessus. */
  sol: string;
  lieux: string;
  pose: string;
  /** L'échelle des noms (`echelleDuFond`). */
  echelle: number;
  /** L'appui du pointeur tient-il la mini-carte, dont la vue le suit ; et la carte glisse-t-elle. */
  surLaMiniCarte: boolean;
  glisse: boolean;
  /** La vue que le dernier déplacement du pointeur demande, montrée à l'image suivante : une seule par image. */
  aMontrer: VueDeLaCarte | null;
}
